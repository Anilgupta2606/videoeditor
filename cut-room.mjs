import {closingRange} from './edit-session.mjs';
import {trimFrames,newShot,seconds,lengthOf,slice,mappedCues,srt} from './sequence.mjs';

export function cutRoom({ephemeralPost,$,act,post,request,status,settings,seek,setRemoval,draftMeter,restoreControls,refresh,preview,saveFile,attachments,relinkAttachment}){
  let project=null,selected=0,rows=[],row=null,placing=false,pending=null,last='',recoveryKey='',replaying=false;
  let past=[],future=[],known=new Map(),held=new Map();
  const clock=()=>Number($('position').value);
  const shot=()=>project.shots[selected];
  const offset=i=>lengthOf(project.shots.slice(0,i));
  const json=async(route,data)=>(await post(route,data)).json();
  const button=(id,fn)=>$(id).onclick=()=>act(fn);
  const label=id=>project.media[id]?.name||id;
  const fileRef=f=>f?{name:f.name,size:f.size,modified:f.lastModified}:null;
  const key=r=>r && JSON.stringify([r.name,r.size,r.modified]);
  const shotFields=['start','end','speed','zoomIn','zoomOut','x','y','exposure','temperature','saturation','strength','gain','musicGain','fadeIn','fadeOut','musicFadeIn','musicFadeOut'];
  const input=k=>$('shot'+k[0].toUpperCase()+k.slice(1));
  function begin(info,name,file){
    project={shots:[newShot('base',0,info.duration)],media:{base:{name,duration:info.duration,ref:fileRef(file),rate:info.rate}},tracks:{},quiet:{},layers:{},edited:false,language:''};
    project.shots[0].linkId='first';
    recoveryKey='studio-cut:'+JSON.stringify([name,info.width,info.height,info.duration,file?.size||0]);
    selected=0;past=[];future=[];pending=null;held.clear();known=new Map([['base',project.media.base]]);
    $('missingMedia').textContent='';$('waveform').hidden=true;$('mixReading').textContent='';show();
    last=JSON.stringify(snapshot());historyButtons();
  }
  function snapshot(){
    const files=attachments(),refs={};
    for(const [role,file] of Object.entries(files))if(file){refs[role]=fileRef(file);held.set(key(refs[role]),file);}
    return {version:2,sourceName:project.media.base.name,edit:settings(),sequence:project,attachments:refs};
  }
  function persistentSnapshot(serialized){
    const doc=JSON.parse(serialized);
    if(ephemeralPost())delete doc.edit.postText;
    return JSON.stringify(doc);
  }
  function historyButtons(){
    $('cancelRestore').hidden=!pending;
    $('undoEdit').disabled=!past.length;$('redoEdit').disabled=!future.length;
    $('recoverCut').disabled=!localStorage.getItem(recoveryKey);
  }
  function record(){
    if(!project||replaying||pending)return;
    const snap=snapshot(),serialized=JSON.stringify(snap);
    if(serialized===last)return;
    if(last){
      const old=JSON.parse(last);old.edit.position=snap.edit.position;
      if(JSON.stringify(old)===serialized)return;
      past.push(last);if(past.length>40)past.shift();
    }
    future=[];last=serialized;
    try{localStorage.setItem(recoveryKey,persistentSnapshot(serialized));}catch{status('Autosave storage is full. Save the project to a file.');}
    historyButtons();
  }
  function pickShot(){
    selected=Math.max(0,Math.min(selected,project.shots.length-1));
    $('shotList').selectedIndex=selected;$('uncover').hidden=!shot().cutaway;
    for(const [i,b] of Array.from($('shotStrip').children).entries())b.setAttribute('aria-pressed',String(i===selected));
    for(const k of shotFields)input(k).value=shot()[k]??0;
    $('clearShotCrop').hidden=!shot().crop;
    syncFades();
  }
  function show(){
    $('shotList').replaceChildren(...project.shots.map((s,i)=>new Option((i+1)+'. '+label(s.asset)+' · '+seconds(s).toFixed(2)+' s'+(s.cutaway?' + cutaway':''),i)));
    const strip=$('shotStrip');strip.replaceChildren();
    for(const [i,s] of project.shots.entries()){
      const b=document.createElement('button');b.draggable=true;b.style.flexGrow=seconds(s);b.textContent=(i+1)+' · '+label(s.cutaway||s.asset);b.title=b.textContent+' · '+seconds(s).toFixed(2)+' s';
      b.onclick=()=>act(async()=>{selected=i;pickShot();await seek(offset(i));});
      b.ondragstart=e=>e.dataTransfer.setData('text/shot-index',String(i));
      b.ondragover=e=>e.preventDefault();
      b.ondrop=e=>{e.preventDefault();const data=e.dataTransfer.getData('text/shot-index');if(!/^\d+$/.test(data))return;
        act(async()=>{const from=Number(data);if(from===i||from>=project.shots.length)return;const shots=[...project.shots];shots.splice(i,0,shots.splice(from,1)[0]);selected=i;await changeShots(shots,0);});
      };
      strip.append(b);
    }
    pickShot();showCues();showLayer();$('cueLanguage').value=project.language||'';
    $('dictWords').value=localStorage.getItem('studio-terms:'+$('dictChannel').value)||'';
  }
  function cues(){return mappedCues(project.shots,project.tracks);}
  function showCues(){
    rows=[...cues(),...mappedCues(project.shots,project.quiet).map(c=>({...c,pause:true}))].sort((a,b)=>a.at-b.at);
    $('cueList').replaceChildren(...rows.map((c,i)=>new Option(c.at.toFixed(2)+' s · '+(c.pause?'Pause':c.text),i)));
    pickCue();
  }
  function pickCue(){
    row=rows[$('cueList').selectedIndex];$('cueText').value=row?.text||'';$('cueTranslation').value=row?.translation||'';
    $('cueAt').value=row?.at??'';$('cueEnd').value=row?.end??'';
  }
  function editTrack(){if(!row||row.pause)throw Error('Select a caption first.');return project.tracks[row.asset];}
  function locate(at){
    let t=0;
    for(const [i,s] of project.shots.entries()){
      if(at<t+seconds(s)-.00001 || i===project.shots.length-1)return {i,s,offset:t,source:s.start+(at-t)*s.speed};
      t+=seconds(s);
    }
  }
  async function changeShots(shots,at=clock(),preserveClock=false){
    if(!shots.length)throw Error('Keep at least one shot in the sequence.');
    const info=await json('/compose',{shots});
    // Keep custom overlay endpoints attached to the same source frames after ripple edits.
    for(const [key,r] of Object.entries(preserveClock?{}:project.layers)){
      if(key==='badge'){r.endGap??=Math.max(0,lengthOf(project.shots)-r.end);continue;}
      const a=locate(r.start+.00001),b=locate(Math.max(r.start,r.end-.00001));
      const remap=p=>{
        let t=0;
        for(const s of shots){
          if(s.asset===p.s.asset && p.source>=s.start && p.source<=s.end)return t+(p.source-s.start)/s.speed;
          t+=seconds(s);
        }
        return null;
      };
      const start=remap(a),end=remap(b);
      if(start!==null && end!==null && end>start)project.layers[key]={...r,start,end};
      else project.layers[key]={...r,start:Math.min(r.start,info.duration),end:Math.min(r.end,info.duration)};
    }
    const ids=new Set();
    for(const shot of shots){if(!shot.linkId||ids.has(shot.linkId))shot.linkId=crypto.randomUUID();ids.add(shot.linkId);}
    project.shots=shots;show();
    await refresh(info,Math.min(at,info.duration-.1),!preserveClock);
  }
  async function restore(doc){
    if(!doc?.sequence?.shots?.length||doc.version!==2)throw Error('Choose a Studio sequence project.');
    const wanted=doc.sequence.media;
    if(wanted.base.name!==project.media.base.name || Math.abs(wanted.base.duration-project.media.base.duration)>.1 || (wanted.base.ref&&wanted.base.ref.size!==project.media.base.ref?.size))throw Error('Import the original source '+wanted.base.name+' before restoring this project.');
    const missing=Object.entries(wanted).filter(([id,m])=>id!=='base'&&key(known.get(id)?.ref)!==key(m.ref)).map(([,m])=>m.name);
    for(const ref of Object.values(doc.attachments||{}))if(!held.has(key(ref)))missing.push(ref.name);
    if(missing.length){
      pending=structuredClone(doc);$('cancelRestore').hidden=false;$('missingMedia').textContent='Relink: '+missing.join(', ');throw Error('Choose the missing files in Sequence → Relink media.');
    }
    const info=await json('/compose',{shots:doc.sequence.shots});
    for(const role of ['host','music','logo']){
      const desired=doc.attachments?.[role],current=attachments()[role];
      if(key(fileRef(current))!==key(desired)||(!desired&&current))await relinkAttachment(role,held.get(key(desired))||null);
    }
    project=structuredClone(doc.sequence);pending=null;selected=0;$('missingMedia').textContent='';
    restoreControls(doc.edit);show();await refresh(info,doc.edit.position||0,false);
  }
  async function travel(undo){
    const from=undo?past:future,to=undo?future:past;if(!from.length)return;
    replaying=true;
    try{const next=from.at(-1);await restore(JSON.parse(next));to.push(last);from.pop();last=next;localStorage.setItem(recoveryKey,persistentSnapshot(next));}
    finally{replaying=false;historyButtons();}
  }
  button('undoEdit',()=>travel(true));button('redoEdit',()=>travel(false));
  button('saveVersion',async()=>{localStorage.setItem(recoveryKey+':'+$('versionSlot').value,persistentSnapshot(JSON.stringify(snapshot())));status('Opening version saved.');});
  button('openVersion',async()=>{const saved=localStorage.getItem(recoveryKey+':'+$('versionSlot').value);if(!saved)throw Error('Save this version first.');await restore(JSON.parse(saved));await preview(settings().trimIn);});
  button('recoverCut',async()=>{const raw=localStorage.getItem(recoveryKey);if(raw)await restore(JSON.parse(raw));});
  $('relinkCut').onchange=()=>act(async()=>{
    if(!pending)throw Error('Open a saved project or recover an autosave first.');
    for(const f of $('relinkCut').files){
      for(const [id,m] of Object.entries(pending.sequence.media)){
        if(id!=='base'&&f.name===m.ref?.name&&f.size===m.ref.size){await upload(id,f);known.set(id,m);}
      }
      for(const ref of Object.values(pending.attachments||{}))if(ref.name===f.name&&ref.size===f.size)held.set(key(ref),f);
    }
    $('relinkCut').value='';await restore(pending);
  });
  button('cancelRestore',async()=>{pending=null;$('missingMedia').textContent='';historyButtons();});
  const upload=async(id,file)=>(await request('/file?'+new URLSearchParams({role:'cutaway',key:id,ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file})).json();
  $('extraClip').onchange=()=>act(async()=>{
    const f=$('extraClip').files[0];if(!f)return;
    const id='clip-'+crypto.randomUUID(),info=await upload(id,f),m={name:f.name,duration:info.duration,ref:fileRef(f)};
    known.set(id,m);project.media[id]=m;
    const originalSelection=selected,shots=structuredClone(project.shots);
    if($('insertMode').value==='cover'){shots[selected].cutaway=id;shots[selected].cutawayStart=0;}
    else {shots.splice(selected+1,0,newShot(id,0,info.duration));selected++;}
    $('extraClip').value='';try{await changeShots(shots,0);}catch(e){if(project.shots!==shots){selected=originalSelection;delete project.media[id];show();}throw e;}
  });
  $('shotList').onchange=()=>{selected=$('shotList').selectedIndex;pickShot();};
  button('applyShot',async()=>{
    const shots=structuredClone(project.shots);
    for(const k of shotFields)shots[selected][k]=Number(input(k).value);
    await changeShots(shots,offset(selected));status('Shot settings applied.');
  });
  button('splitShot',async()=>{
    const at=clock(),p=locate(at);if(at-p.offset<.05||seconds(p.s)-(at-p.offset)<.05)throw Error('Place the playhead inside a shot to split it.');
    selected=p.i;await changeShots([...slice(project.shots,0,at),...slice(project.shots,at,Infinity)]);
  });
  for(const mode of ['roll','slip'])for(const [suffix,frames] of [['Back',-1],['Forward',1]]){
    button(mode+suffix,async()=>{
      const [n,d=1]=String(project.media.base.rate||30).split('/').map(Number);
      await changeShots(trimFrames(project.shots,selected,frames,n/d,mode,project.media),clock(),true);
      status((mode==='roll'?'Rolled cut':'Slipped source')+' one frame.');
    });
  }
  button('uncover',async()=>{const shots=structuredClone(project.shots);delete shots[selected].cutaway;delete shots[selected].cutawayStart;await changeShots(shots);});
  button('deleteShot',()=>changeShots(project.shots.filter((_,i)=>i!==selected),offset(selected)));
  for(const [id,delta] of [['earlierShot',-1],['laterShot',1]])button(id,async()=>{
    const dest=selected+delta,shots=[...project.shots];if(dest<0||dest>=shots.length)return;
    [shots[selected],shots[dest]]=[shots[dest],shots[selected]];selected=dest;await changeShots(shots,0);
  });
  async function coldOpen(at,until=at+2){
    const end=Math.min(until,lengthOf(project.shots));
    if(end-at<.05)throw Error('Select a longer opening.');
    await changeShots([...slice(project.shots,at,end),...slice(project.shots,0,at),...slice(project.shots,end,Infinity)],0);
  }
  button('coldAt',()=>coldOpen(clock()));
  button('gradeShot',async()=>{
    const s=shot(),r=await json('/shot-grade',{asset:s.cutaway||s.asset,at:s.cutaway?(s.cutawayStart||0):(s.start+s.end)/2});
    for(const k of ['exposure','temperature','saturation','strength'])input(k).value=r[k];status(r.reason+' Apply shot settings, then Compare at playhead.');
  });
  function corrected(text,raw){
    for(const line of raw.split('\n')){
      const [a,b]=line.split('=').map(word=>word.trim());
      if(a&&b)text=text.split(a).join(b);
    }
    return text;
  }
  button('readSpeech',async()=>{
    const id=shot().asset;
    if(project.tracks[id]?.length)throw Error('This source already has caption cues. Select a cue to edit it.');
    const data=await json('/transcript',{asset:id});
    project.tracks[id]=data.cues.map(c=>({...c,text:corrected(c.text,localStorage.getItem('studio-terms:'+$('dictChannel').value)||'')}));project.quiet[id]=data.quiet;project.edited=true;$('captions').checked=true;showCues();
    status(data.cues.length+' caption cues and '+data.quiet.length+' pauses.');
  });
  $('cueList').onchange=()=>{pickCue();if(row)act(()=>preview(Math.max(0,row.at)));};
  button('playCue',async()=>{if(!row)throw Error('Select a cue.');await preview(Math.max(0,row.at-.6));});
  for(const [id,keep] of [['removeCue',0],['shortPause',.2]])button(id,async()=>{
    if(!row || (keep&&!row.pause))throw Error('Choose a matching sentence or pause.');
    const end=row.end,context=Math.max(0,row.at-.6);if(end-row.at<=keep)return;
    await changeShots([...slice(project.shots,0,row.at+keep),...slice(project.shots,end,Infinity)],Math.max(0,row.at-.6));
    await preview(context);
  });
  button('frontCue',async()=>{editTrack();await coldOpen(row.at,row.end);await preview(0);});
  button('hideCue',async()=>{const track=editTrack();track.splice(track.indexOf(row.source),1);project.edited=true;showCues();});
  button('newCue',async()=>{
    const p=locate(clock());(project.tracks[p.s.asset]||=[]).push({at:p.source,end:Math.min(p.s.end,p.source+1),text:'New caption'});
    project.edited=true;$('captions').checked=true;showCues();const index=rows.findIndex(c=>Math.abs(c.at-clock())<.005 && c.text==='New caption');$('cueList').selectedIndex=index;pickCue();
  });
  button('writeCue',async()=>{
    editTrack();const at=Number($('cueAt').value),end=Number($('cueEnd').value),p=locate(row.at+.0001);
    if(at<p.offset||end>p.offset+seconds(p.s)+.001||end-at<.02||!$('cueText').value.trim())throw Error('Enter text and a valid cue interval inside this shot.');
    Object.assign(row.source,{at:p.s.start+(at-p.offset)*p.s.speed,end:p.s.start+(end-p.offset)*p.s.speed,text:$('cueText').value.trim(),translation:$('cueTranslation').value.trim()});
    project.edited=true;$('captions').checked=true;showCues();
  });
  button('splitCue',async()=>{
    const track=editTrack(),at=clock();if(at<=row.at+.02||at>=row.end-.02)throw Error('Place the playhead inside this caption.');
    const original=row.source,point=locate(at).source,words=original.text.split(/\s+/);
    if(words.length<2)throw Error('Enter at least two words before splitting a cue.');
    const n=Math.max(1,Math.min(words.length-1,Math.round(words.length*(at-row.at)/(row.end-row.at))));
    track.splice(track.indexOf(original),1,{...original,end:point,text:words.slice(0,n).join(' '),translation:''},{...original,at:point,text:words.slice(n).join(' '),translation:''});
    project.edited=true;$('captions').checked=true;showCues();
  });
  button('translateCues',async()=>{
    const language=$('cueLanguage').value.trim();if(!language||!cues().length)throw Error('Add captions and a target language.');
    const translated=[];
    for(const cue of new Set(cues().map(c=>c.source))){
      if(!cue.text.trim())continue;
      const r=await json('/translate-cue',{text:cue.text,language});translated.push([cue,r.translation]);
    }
    for(const [cue,text] of translated)cue.translation=text;project.language=language;
    project.edited=true;$('captions').checked=true;showCues();
  });
  $('dictChannel').onchange=()=>{$('dictWords').value=localStorage.getItem('studio-terms:'+$('dictChannel').value)||'';};
  button('applyDict',async()=>{
    const raw=$('dictWords').value,terms=raw.split('\n').filter(l=>l.trim()).map(l=>l.split('=').map(t=>t.trim()));
    if(terms.some(pair=>pair.length!==2||!pair.every(Boolean)))throw Error('Use one misheard name = corrected name per line.');
    localStorage.setItem('studio-terms:'+$('dictChannel').value,raw);
    for(const track of Object.values(project.tracks))for(const cue of track)for(const [a,b] of terms)cue.text=cue.text.split(a).join(b);
    showCues();status('Channel dictionary saved.');
  });
  button('downloadSrt',async()=>{
    const edit=settings(),text=srt(cues(),edit.trimIn,edit.trimOut||Infinity);
    if(!text)throw Error('Add caption cues inside the current trim.');
    saveFile(new Blob([text],{type:'text/plain'}),'captions.srt');
  });
  function syncFades(){
    const music=$('meterTrack').value==='music',supported=music||['voice','source'].includes($('meterTrack').value);
    $('fadeControls').hidden=!supported||$('waveform').hidden;
    for(const edge of ['In','Out']){
      const el=$('waveFade'+edge),key=(music?'musicFade':'fade')+edge;
      el.max=Math.min(60,seconds(shot()));el.value=shot()[key]||0;
    }
  }
  $('meterTrack').onchange=()=>{$('waveform').hidden=true;$('mixReading').textContent='';syncFades();};
  button('applyWaveFades',async()=>{
    const shots=structuredClone(project.shots),prefix=$('meterTrack').value==='music'?'musicFade':'fade';
    for(const edge of ['In','Out'])shots[selected][prefix+edge]=Number($('waveFade'+edge).value);
    await changeShots(shots);
  });
  button('meterAudio',async()=>{
    const m=$('meterTrack').value==='draft'?await draftMeter():await json('/levels',{track:$('meterTrack').value}),canvas=$('waveform'),ctx=canvas.getContext('2d');
    canvas.hidden=false;syncFades();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#d6b7ff';
    for(const [i,db] of m.levels.entries()){
      const h=Math.max(1,(60+db)/60*canvas.height);ctx.fillRect(i*canvas.width/m.levels.length,(canvas.height-h)/2,Math.max(1,canvas.width/m.levels.length-1),h);
    }
    $('mixReading').textContent=(m.lufs??'—')+' LUFS integrated · '+(m.peak??'—')+' dBTP peak';
  });
  function showLayer(){
    const name=$('layerName').value,edit=settings(),end=edit.trimOut||lengthOf(project.shots);
    const fallback={start:edit.trimIn,end,x:.5,y:.1};
    if(name==='hook')fallback.end=Math.min(end,edit.trimIn+edit.hookSeconds);
    if(name==='banner'){fallback.start=edit.trimIn+(edit.hook?edit.hookSeconds:0);fallback.y=edit.bannerLow?.72:.1;}
    if(name==='badge'){fallback.start=Math.max(edit.trimIn,end-1.8);fallback.y=.772;}
    if(name==='sticker'){const d=end-edit.trimIn;fallback.start=edit.trimIn+(d>90?Math.max(30,Math.min(.3*d,d-20)):Math.max(3,Math.min(.62*d,d-4.7)));fallback.end=Math.min(end,fallback.start+(d>90?3.9:3.2));fallback.y=.26;}
    if(name==='host'||name==='watermark'){fallback.x=name==='host'&&edit.hostSide==='left'?.04:.96;fallback.y=.93;}
    if(name==='removal'){fallback.start=edit.removalStart;fallback.end=edit.removalEnd||end;}
    const r=resolvedLayers()[name]||fallback;$('layerRotation').value=r.rotation||0;
    for(const k of ['start','end','x','y'])$('layer'+k[0].toUpperCase()+k.slice(1)).value=r[k];
  }
  $('layerName').onchange=showLayer;
  function range(name,start,end,x,y,rotation=project.layers[name]?.rotation||0){
    if(start<0||end<=start||end>lengthOf(project.shots)+.1)throw Error('Choose layer times inside the sequence.');
    if(name==='removal'){
      if(!settings().removal)throw Error('Draw a removal region in Brand first.');setRemoval(start,end);
    }else {project.layers[name]={start,end,x,y,rotation};if(name==='badge')project.layers[name].endGap=Math.max(0,Math.min(lengthOf(project.shots),settings().trimOut||Infinity)-end);if(name==='hook'||name==='banner'){ $(name+'X').value=x;$(name+'Y').value=y; }}
    showLayer();
  }
  button('saveLayer',async()=>range($('layerName').value,...['Start','End','X','Y','Rotation'].map(k=>Number($('layer'+k).value))));
  button('resetLayer',async()=>{delete project.layers[$('layerName').value];if(['hook','banner'].includes($('layerName').value)){for(const k of ['X','Y'])$($('layerName').value+k).value=-1;}if($('layerName').value==='removal'){setRemoval(0,0);}showLayer();});
  function resolvedLayers(){
    if(!project?.layers.badge)return project?.layers||{};
    return {...project.layers,badge:closingRange(project.layers.badge,settings(),lengthOf(project.shots))};
  }
  function renderFields(){
    if(!project)return {};
    let t=0;const musicAutomation=[];
    for(const s of project.shots){const end=t+seconds(s);if(s.musicGain!==1||s.musicFadeIn||s.musicFadeOut)musicAutomation.push({start:t,end,gain:s.musicGain,fadeIn:s.musicFadeIn||0,fadeOut:s.musicFadeOut||0});t=end;}
    return {layers:resolvedLayers(),musicAutomation,...(project.edited?{editedCues:cues().map(({at,end,text,translation})=>({at,end,text,translation}))}:{})};
  }
  function rawAt(at){
    const p=locate(at),asset=p.s.cutaway||p.s.asset;
    return {asset,sourceTime:p.s.cutaway?((p.s.cutawayStart||0)+(at-p.offset)*p.s.speed)%project.media[asset].duration:p.source};
  }
  async function legacy(edit){
    const p=project.media.base,shots=[newShot('base',0,p.duration)],info=await json('/compose',{shots});
    project={shots,media:{base:p},tracks:{},quiet:{},layers:{},edited:false,language:''};
    selected=0;pending=null;restoreControls(edit);show();await refresh(info,edit.position||0,false);
  }
  function selectedFrame(){
    const start=offset(selected),end=start+seconds(shot()),at=clock();
    return at>=start && at<end-.00001 ? at : start;
  }
  async function cropShot(rect, target){
    if(target!==shot())throw Error('Select the shot again before cropping.');
    const shots=structuredClone(project.shots);
    if(rect)shots[selected].crop=rect;
    else delete shots[selected].crop;
    await changeShots(shots,selectedFrame(),true);
  }
  async function applyFaceCover(file,target){
    if(target!==shot())throw Error('The selected shot has changed. Find its face again.');
    const id='clip-'+crypto.randomUUID(),info=await upload(id,file);
    const media={name:file.name,duration:info.duration,ref:fileRef(file)};
    const shots=structuredClone(project.shots);
    shots[selected].cutaway=id;shots[selected].cutawayStart=0;
    known.set(id,media);project.media[id]=media;
    try{await changeShots(shots,selectedFrame(),true);}
    catch(e){if(project.shots!==shots){known.delete(id);delete project.media[id];}throw e;}
  }
  async function restoreMedia(doc,files){
    for(const [id,m] of Object.entries(doc.sequence.media)){
      if(id==='base')continue;
      const file=files.get('media:'+id);if(!file)throw Error('Missing clip '+m.name);
      await upload(id,file);known.set(id,m);
    }
    for(const [role,ref] of Object.entries(doc.attachments||{})){
      const file=files.get(role);if(!file)throw Error('Missing '+role);held.set(key(ref),file);
    }
    await restore(doc);
  }
  async function appendParts(files,progress){
    const shots=structuredClone(project.shots),added=[];
    try{
      for(const file of files){
        progress('Importing part '+(added.length+2)+' of '+(files.length+1)+'…');
        const id='clip-'+crypto.randomUUID(),info=await upload(id,file);
        const media={name:file.name,duration:info.duration,ref:fileRef(file)};
        known.set(id,media);project.media[id]=media;added.push(id);
        shots.push(newShot(id,0,info.duration));
      }
      progress('Joining shots and matching audio…');
      await changeShots(shots,0);
    }catch(error){
      if(project.shots!==shots)for(const id of added){known.delete(id);delete project.media[id];}
      throw error;
    }
  }
  async function openEvidence(parts){
    const shots=parts.map(({footage})=>newShot('base',footage.from,footage.to));
    selected=0;
    await changeShots(shots,0);
  }
  return {openEvidence,appendParts,restoreMedia,selectedOffset:()=>offset(selected),seek,resolvedLayers,applyFaceCover,selectedShot:shot,selectedFrame,cropShot,legacy,rawAt,begin,record,restore,snapshot,coldOpen,renderFields,range,showLayer,project:()=>project};
}
