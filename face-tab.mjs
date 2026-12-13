export function faceTab({$,act,post,request,room,status}){
  let selected, detection, index, portrait, portraitUrl, previewUrl, savedUrl, previewed=false;
  const message=text=>{$('faceMessage').textContent=text;status(text);};
  function invalidate(){
    previewed=false;$('faceApply').disabled=true;
    const player=$('faceSample');player.pause();player.removeAttribute('src');player.hidden=true;
    if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;
  }
  function updatePortrait(file){
    invalidate();portrait=file;
    if(portraitUrl)URL.revokeObjectURL(portraitUrl);
    portraitUrl=file?URL.createObjectURL(file):null;
    if(file){$('facePreset').querySelector('[value=custom]').disabled=false;$('facePreset').value='custom';}
    $('facePortrait').src=portraitUrl||'./artwork/faces/'+$('facePreset').value+'.jpg';
  }
  $('facePreset').onchange=()=>{
    invalidate();$('facePortrait').src=$('facePreset').value==='custom'?portraitUrl:'./artwork/faces/'+$('facePreset').value+'.jpg';
  };
  $('faceUpload').onchange=()=>{const file=$('faceUpload').files[0];if(file)updatePortrait(file);};
  const action=(id,fn)=>$(id).onclick=()=>act(async()=>{try{await fn();}catch(e){$('faceMessage').textContent=e.message;throw e;}});
  action('faceGenerate',async()=>{
    message('Drawing your portrait with Draw Things…');
    const blob=await(await post('/face-generate',{text:$('faceDescription').value,style:$('faceStyle').value})).blob();
    updatePortrait(new File([blob],'generated.png',{type:'image/png'}));message('Portrait ready. Preview it on your commentator.');
  });
  action('faceFind',async()=>{
    clearReport();invalidate();index=null;$('faceCandidates').replaceChildren();
    selected=room.selectedShot();
    const at=room.selectedFrame(),raw=room.rawAt(at);
    detection={asset:raw.asset,at:raw.sourceTime};
    const {faces}=await(await post('/face-find',detection)).json();
    for(const [i,jpg] of faces.entries()){
      const button=document.createElement('button'),image=new Image();image.src='data:image/jpeg;base64,'+jpg;
      image.alt='Commentator '+(i+1);button.append(image);button.setAttribute('aria-pressed','false');
      button.onclick=()=>{clearReport();invalidate();index=i;for(const b of $('faceCandidates').children)b.setAttribute('aria-pressed',String(b===button));};
      $('faceCandidates').append(button);
    }
    if(faces.length===1)$('faceCandidates').firstChild.click();
    message(faces.length===1?'One face selected.':faces.length?'Click the face you want to replace.':'No face found. Choose a clearer frame in this shot.');
  });
  function payload(sample){
    if(selected!==room.selectedShot() || index==null)throw Error('Find faces in the selected shot and pick the commentator.');
    const media=room.project().media[detection.asset],start=selected.cutaway?(selected.cutawayStart||0):selected.start;
    const duration=selected.end-selected.start;
    const offset=sample?Math.max(0,Math.min((detection.at-start+media.duration)%media.duration,duration-3)):0;
    return {...detection,index,preset:$('facePreset').value,audioAsset:selected.asset,
      start:(start+offset)%media.duration,audioStart:selected.start+offset,length:duration-offset};
  }
  let reportShot;
  function clearReport(){reportShot=null;$('faceGaps').replaceChildren();$('trackMisses').replaceChildren();}
  action('faceScan',async()=>{
    const shot=selected,cfg=payload(false);clearReport();message('Checking every frame for the selected commentator…');
    const {missing}=await(await post('/face-scan',cfg)).json();
    showReport(shot,missing);
    message(missing.length?'Tracking gaps are marked on the ruler. Review a gap, then find the face at a clearer frame to change your reference.':'The commentator matched in every frame.');
  });
  function showReport(shot,missing){
    clearReport();reportShot=shot;
    const offset=room.selectedOffset(),total=room.project().shots.reduce((n,s)=>n+(s.end-s.start)/s.speed,0);
    for(const [a,b] of missing){
      const start=offset+a/shot.speed,end=offset+b/shot.speed;
      const button=document.createElement('button');button.textContent='Review '+start.toFixed(2)+'–'+end.toFixed(2)+' s';
      button.onclick=()=>act(async()=>{if(room.selectedShot()!==shot)throw Error('Scan the selected shot again.');await room.seek(start);});
      $('faceGaps').append(button);
      const mark=document.createElement('i');mark.style.left=(100*start/total)+'%';mark.style.width=(100*(end-start)/total)+'%';$('trackMisses').append(mark);
    }
  }
  action('facePreview',async()=>{
    const cfg=payload(true);invalidate();
    if(cfg.preset==='custom'){
      if(!portrait || portrait.size>16*1024**2)throw Error('Choose a portrait under 16 MB.');
      const ext=portrait.type==='image/jpeg'?'jpg':portrait.type==='image/webp'?'webp':'png';
      await request('/file?role=portrait&ext='+ext,{method:'POST',body:portrait});
    }
    message('Building a short face preview with the original commentary…');
    const blob=await(await post('/face-preview',cfg)).blob();
    const player=$('faceSample');previewUrl=URL.createObjectURL(blob);player.src=previewUrl;player.hidden=false;
    previewed=true;$('faceApply').disabled=false;message('Play the sample. Apply it when you like the result.');
  });
  action('faceApply',async()=>{
    if(!previewed)throw Error('Preview this portrait first.');
    message('Replacing the selected commentator throughout the shot…');
    const blob=await(await post('/face-apply',payload(false))).blob();
    const file=new File([blob],'face-'+crypto.randomUUID()+'.mp4',{type:'video/mp4'});
    const {missing}=await(await request('/face-gaps')).json();
    await room.applyFaceCover(file,selected);
    if(savedUrl)URL.revokeObjectURL(savedUrl);savedUrl=URL.createObjectURL(file);
    const link=$('faceSave');link.href=savedUrl;link.download=file.name;link.hidden=false;
    clearReport();invalidate();index=null;$('faceCandidates').replaceChildren();
    showReport(room.selectedShot(),missing);
    message(missing.length?'Face applied with tracking gaps. Review the marked times. Use Undo to choose another reference.':'Face applied. The commentator matched throughout the shot.');
  });
  function resetFace(){
    if(portraitUrl)URL.revokeObjectURL(portraitUrl);portrait=null;portraitUrl=null;
    $('faceUpload').value='';$('facePreset').value='man';$('facePreset').querySelector('[value=custom]').disabled=true;$('facePortrait').src='./artwork/faces/man.jpg';
    clearReport();invalidate();selected=null;index=null;detection=null;
    $('faceCandidates').replaceChildren();$('faceMessage').textContent='';
    $('faceSave').hidden=true;if(savedUrl)URL.revokeObjectURL(savedUrl);savedUrl=null;
  };
  return {clearStale(){if(reportShot&&room.selectedShot()!==reportShot)clearReport();},reset:resetFace,getPortrait:()=>portrait,getPreset:()=>$('facePreset').value,restore(file,preset){
    if(file)updatePortrait(file);
    if(['man','woman'].includes(preset)){$('facePreset').value=preset;$('facePreset').onchange();}
  }};
}
