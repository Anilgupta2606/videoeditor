export function commentaryTab({$,act,post,request,saveFile,open}){
  const files=[],player=$('commentPlayer'),note=t=>$('commentStatus').textContent=t;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  let duration=0,lines=[],blob,url;
  const range=()=>({start:Number($('commentStart').value),end:Number($('commentEnd').value)});
  function discard(){
    if(url){player.pause();player.removeAttribute('src');player.load();URL.revokeObjectURL(url);}
    url=blob=null;player.hidden=$('commentDownload').hidden=$('commentOpen').hidden=true;
  }
  function order(){
    discard();
    const {start,end}=range(),count=Math.ceil((end-start-.001)/10);
    const valid=start>=0&&end<=duration+.001&&end-start>=.1&&end-start<=3600;
    $('commentCount').textContent=valid?files.length+' / '+count+' clips. Supply 10 seconds each. The last clip ends with the original.':'Choose a valid range up to one hour.';
    $('commentAnalyze').disabled=!valid;
    $('commentRender').disabled=!valid||files.length!==count;
    $('commentOrder').replaceChildren();
    files.forEach((file,i)=>{
      const row=node('div',(i+1)+'. '+file.name+' · '+(start+i*10)+'s');
      row.append(node('br',''));
      for(const [label,d] of [['Earlier',-1],['Later',1],['Remove',0]]){
        const button=node('button',label);button.disabled=!!d&&!files[i+d];
        button.onclick=()=>{files.splice(i,1);if(d)files.splice(i+d,0,file);order();note('Order changed. Build a new preview.');};
        row.append(button);
      }
      $('commentOrder').append(row);
    });
  }
  function clearLines(){
    lines=[];$('commentLines').replaceChildren();$('commentSave').hidden=true;
    order();note('');
  }
  function prompt(p,i){
    return 'Clip '+(i+1)+' · '+p.from+'–'+p.to+'s of the original. Generate a 10-second presenter-only video. Centre the face and shoulders for a 9:8 crop. No original footage, captions or music. '+$('commentLook').value+
      '. Keep the same person, framing and voice. '+p.reaction+' Speak in a '+p.tone+' tone. Finish within '+(p.to-p.from).toFixed(2)+' seconds, then stay silent. Exact dialogue: “'+p.voice+'”';
  }
  function renderLines(){
    $('commentLines').replaceChildren();
    lines.forEach((p,i)=>{
      const card=node('article','Clip '+(i+1)+' · '+p.from+'–'+p.to+'s');
      const speech=node('textarea',p.voice),hint=node('small','');
      speech.setAttribute('aria-label','Dialogue for clip '+(i+1));
      speech.oninput=()=>{
        p.voice=speech.value;
        const words=p.voice.trim().split(/\s+/).filter(Boolean).length;
        hint.textContent=words+' / '+p.words+' words'+(words>p.words?' · Shorten this line':'');
      };
      speech.oninput();
      const copy=node('button','Copy presenter prompt');
      copy.onclick=async()=>{try{await navigator.clipboard.writeText(prompt(p,i));note('Prompt copied.');}
        catch{note('Download the prompts below to copy your lines.');}};
      card.append(node('p',p.tone+' · '+p.reaction),speech,hint,copy);$('commentLines').append(card);
    });
    $('commentSave').hidden=!lines.length;
  }
  const run=fn=>act(async()=>{try{await fn();}catch(e){note(e.message);throw e;}});
  $('commentStart').oninput=$('commentEnd').oninput=clearLines;
  $('commentGain').oninput=()=>{$('commentVolume').textContent=$('commentGain').value+'%';discard();};
  $('commentAnalyze').onclick=()=>run(async()=>{
    note('Analyzing original frames, cuts and speech with HEART…');
    const data=await(await post('/commentary-lines',range())).json();
    lines=data.parts;renderLines();note('Check the lines against the original, then generate one presenter clip per prompt. '+data.notes.join(' '));
  });
  $('commentSave').onclick=()=>saveFile(new Blob([lines.map(prompt).join('\n\n---\n\n')],{type:'text/markdown'}),'presenter-prompts.md');
  $('commentFiles').onchange=e=>{
    files.push(...e.target.files);e.target.value='';order();note('Check clip order before building.');
  };
  $('commentRender').onclick=()=>run(async()=>{
    discard();
    for(const [i,file] of files.entries()){
      note('Uploading presenter '+(i+1)+' of '+files.length+'…');
      const query=new URLSearchParams({role:'presenter',key:'part-'+i,ext:file.name.split('.').pop().toLowerCase()});
      await request('/file?'+query,{method:'POST',body:file});
    }
    note('Rendering the original and presenter together…');
    blob=await(await post('/commentary-render',{...range(),count:files.length,gain:Number($('commentGain').value)/100})).blob();
    player.src=$('commentDownload').href=url=URL.createObjectURL(blob);
    player.hidden=$('commentDownload').hidden=$('commentOpen').hidden=false;
    note('Preview ready. Download this MP4 or open it for more editing.');
  });
  $('commentOpen').onclick=()=>run(async()=>{
    if(confirm('Open the combined MP4 as a new edit? Save your current project first.'))await open(new File([blob],'commentary.mp4',{type:'video/mp4'}));
  });
  return {reset(name,info){
    duration=info.duration;files.length=0;
    $('commentStart').value=0;$('commentEnd').value=Math.min(duration,3600);
    $('commentSource').textContent=name+' · '+duration.toFixed(2)+'s · '+(info.publicSource?'HEART writer sequence':'HEART private mode');
    clearLines();
  }};
}
