const $=id=>document.getElementById(id);
const api='http://127.0.0.1:8937';
let session='',loaded=false,busy=false,mode='',sourceName='',resultURL='',frameURL='',anchor;
let exportURL="",exportEdit=null,focusOverrides=[];
let duration=0;
function timecode(seconds){
  const tenths=Math.floor(Math.max(0,seconds)*10);
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}
function updateTimeline(){
  const track=document.querySelector('.timeline-track');
  const percent=value=>Math.max(0,Math.min(100,duration?100*value/duration:0))+'%';
  const at=Number($('position').value);
  $('clock').textContent=timecode(at);
  track.style.setProperty('--cursor',percent(at));
  track.style.setProperty('--start',percent(Number($('trimIn').value)));
  track.style.setProperty('--end',percent(Number($('trimOut').value)||duration));
}
let regions={},removalApplied=false;
const status=msg=>{$('status').textContent=msg;};
function lock(value){
  busy=value;document.body.classList.toggle('busy',busy);$('cancel').hidden=!value;
  for(const id of ['controls','export','preview','position']) $(id).disabled=busy || !loaded;
  $('source').disabled=busy || !session;$('importLink').disabled=busy || !session;
}
async function request(route,options={}){
  const res=await fetch(api+route,{...options,headers:{'x-studio-request':'1','x-studio-session':session,...options.headers}});
  if(!res.ok) throw Error((await res.json()).error || 'Request failed.');
  return res;
}
function post(route,value){return request(route,{method:'POST',body:JSON.stringify(value),headers:{'content-type':'application/json'}});}
async function act(fn){
  if(busy)return;
  lock(true);
  try{await fn();}catch(e){status(e.message);}finally{lock(false);}
}
function settings(){
  const s={...regions,focusOverrides:[...focusOverrides]};
  for(const id of ['hook','banner','watermark','grade','framing','resolution','captionEngine','captionPreset','captionPosition','hostSide','subscribeStyle'])s[id]=$(id).value;
  for(const id of ['trimIn','trimOut','hookSeconds','removalStart','removalEnd','musicVolume','position'])s[id]=Number($(id).value);
  for(const id of ['mute','replaceMusic','sharpen','aiFill','captions','muteVoice','smartCrop','duckMusic','bannerLow'])s[id]=$(id).checked;
  s.watermarkOpacity=Number($('watermarkOpacity').value);s.removalEnabled=removalApplied;
  return s;
}
async function showFrame(){
  updateTimeline();
  const frame=await (await post('/frame',settings())).blob();
  $('player').pause();$('player').hidden=true;$('empty').hidden=true;
  if(frameURL)URL.revokeObjectURL(frameURL);frameURL=URL.createObjectURL(frame);
  $('frame').src=frameURL;await $('frame').decode();$('surface').hidden=false;fit();
}
function fit(){
  const img=$('frame'),monitor=document.querySelector('.monitor');
  if(!img.naturalWidth)return;
  const scale=Math.min(monitor.clientWidth/img.naturalWidth,monitor.clientHeight/img.naturalHeight);
  $('surface').style.width=(img.naturalWidth*scale)+'px';$('surface').style.height=(img.naturalHeight*scale)+'px';
}
new ResizeObserver(fit).observe(document.querySelector('.monitor'));
for(const panel of document.querySelectorAll('[data-panel]')){
  const b=document.createElement('button');b.textContent=panel.dataset.panel;b.dataset.tool=panel.dataset.panel;
  panel.id='panel-'+panel.dataset.panel;b.setAttribute('aria-controls',panel.id);b.setAttribute('aria-pressed',String(!panel.hidden));b.classList.toggle('active',!panel.hidden);
  b.onclick=()=>{for(const el of document.querySelectorAll('[data-panel]'))el.hidden=el!==panel;for(const el of document.querySelectorAll('nav button')){el.classList.toggle('active',el===b);el.setAttribute('aria-pressed',String(el===b));}
    if(matchMedia('(max-width:740px)').matches)panel.scrollIntoView({block:'start'});
  };
  document.querySelector('nav').append(b);
}
for(const val of ['Original','Vivid','Warm','Cool','Brighten','Contrast','Monochrome','Vignette','Denoise'])$('grade').add(new Option(val));
async function installSource(info,name){
    for(const url of new Set([resultURL,exportURL]))if(url)URL.revokeObjectURL(url);
    resultURL=exportURL='';exportEdit=null;focusOverrides=[];$('findings').replaceChildren();$('analysisInfo').textContent='';$('postText').value='';$('feedback').textContent='';$('channelInfo').textContent='';
    loaded=true;duration=info.duration;document.body.classList.add('has-source');
    $('mediaInfo').textContent=info.width+' × '+info.height+' px  ·  '+timecode(duration);
    $('clipName').textContent=name;$('duration').textContent=timecode(duration);
    sourceName=name;$('title').textContent=name;
    $('position').max=Math.max(0,info.duration-.1);$('position').value=0;
    regions={};removalApplied=false;mode='';$('rectangle').hidden=true;$('trimIn').value=0;$('trimOut').value='';
    $('download').hidden=true;await showFrame();
}
$('importLink').onclick=()=>act(async()=>{
  status('Importing the public video on this Mac…');
  const info=await(await post('/import-link',{link:$('videoURL').value.trim()})).json();
  await installSource(info,info.name);status(info.name+' ready.');
});
for(const role of ['source','music','host']) $(role).onchange=()=>act(async()=>{
  const file=$(role).files[0];if(!file)return;
  status('Importing '+file.name+' on this Mac…');
  const res=await request('/file?'+new URLSearchParams({role,ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file});
  if(role==='source'){
    await installSource(await res.json(),file.name);
  }
  if(role==='host' && /\.(png|jpe?g|webp)$/i.test(file.name)){
    try{await rememberHost(file);}catch{status('Host applied. Browser storage could not save this suggestion.');return;}
  }
  status(file.name+' ready.');
});
for(const b of document.querySelectorAll('[data-detach]'))b.onclick=()=>act(async()=>{const role=b.dataset.detach;await post('/clear',{role});$(role).value='';status(role+' removed.');});
$('position').oninput=updateTimeline;
for(const id of ['trimIn','trimOut'])$(id).addEventListener('input',updateTimeline);
new MutationObserver(()=>{
  $('monitorView').textContent=!$('player').hidden?($('player').src===exportURL?'Export':'Edited preview'):loaded?'Source frame':'Empty';
}).observe(document.querySelector('.monitor'),{subtree:true,attributes:true,attributeFilter:['hidden','src']});
$('position').onchange=()=>act(showFrame);
for(const b of document.querySelectorAll('[data-draw]'))b.onclick=()=>act(async()=>{await showFrame();mode=b.dataset.draw;$('rectangle').hidden=true;status('Drag a rectangle on the source frame.');});
for(const b of document.querySelectorAll('[data-clear]'))b.onclick=()=>{delete regions[b.dataset.clear];mode='';$('rectangle').hidden=true;status('Selection cleared.');};
const surface=$('surface');
function point(e){const r=surface.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
function region(e){const [x,y]=point(e);return {x:Math.min(anchor[0],x),y:Math.min(anchor[1],y),w:Math.abs(x-anchor[0]),h:Math.abs(y-anchor[1])};}
surface.onpointerdown=e=>{if(mode==='focus' && !busy){const [x,y]=point(e),at=Number($('position').value);
  focusOverrides=focusOverrides.filter(p=>Math.abs(p.at-at)>.15);focusOverrides.push({at,x,y});$('smartCrop').checked=true;$('framing').value='9:16 fill';mode='';status('Subject position saved at '+at+' s.');return;}
  if(mode && !busy){e.preventDefault();anchor=point(e);surface.setPointerCapture(e.pointerId);}};
surface.onpointermove=e=>{if(!anchor)return;const r=region(e);Object.assign($('rectangle').style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'});$('rectangle').hidden=false;};
surface.onpointerup=e=>{if(!anchor)return;const r=region(e);anchor=null;if(r.w<.005 || r.h<.005)return;regions[mode]=r;if(mode==='removal')removalApplied=false;status('Selected '+(mode==='crop'?'crop':'watermark area. Set times and press Apply')+'.');mode='';};
surface.onpointercancel=()=>{anchor=null;};
$('suggest').onclick=()=>act(async()=>{const topic=$('topic').value.trim() || sourceName.replace(/\.[^.]+$/,'');status('Writing on this Mac…');const s=await(await post('/suggest',{topic})).json();$('hook').value=s.hook;$('banner').value=s.banner;status('Suggested titles are ready to edit.');});
$('focus').onclick=()=>act(async()=>{await showFrame();mode='focus';status('Click the subject on the source frame. Clear any drawn crop to use tracking.');});
$('smartCrop').onchange=()=>{if($('smartCrop').checked)$('framing').value='9:16 fill';};
$('previewSubscribe').onclick=()=>act(async()=>{
  const edit=settings(),total=Math.min(edit.trimOut||duration,duration)-edit.trimIn;
  if(edit.subscribeStyle==='off')throw Error('Choose a like and subscribe style first.');
  if(total<6)throw Error('The closing badge needs at least 6 seconds of trimmed footage.');
  let at=total-1.8;
  if(edit.subscribeStyle==='brandvideo' && total>=9)at=total>90?Math.max(30,Math.min(total*.3,total-20)):Math.max(3,Math.min(total*.62,total-4.7));
  await renderEdit('preview',{...edit,position:edit.trimIn+Math.max(0,at-.35)});
});
for(const name of ['preview','export'])$(name).onclick=()=>act(()=>renderEdit(name,settings()));
async function renderEdit(name,edit){
  status('Rendering on your Mac…');await post('/'+name,edit);
  let captionNote='';
  for(;;){
    await new Promise(r=>setTimeout(r,750));const job=await(await request('/status')).json();
    if(job.state==='cancelled')throw Error('Render cancelled.');
    if(job.state==='error')throw Error(job.message);
    if(job.state==='done'){captionNote=job.captionSource?' '+job.captionSource+'.':'';break;}status(job.message);
  }
  const blob=await(await request('/result')).blob();if(resultURL && resultURL!==exportURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(blob);
  $('surface').hidden=true;$('player').src=resultURL;$('player').hidden=false;
  if(name==='preview'){await $('player').play().catch(()=>{});status('Edited preview ready.'+captionNote);}
  else{$('findings').replaceChildren();$('analysisInfo').textContent='';if(exportURL)URL.revokeObjectURL(exportURL);exportURL=resultURL;exportEdit=structuredClone(edit);const a=$('download');a.href=resultURL;a.download=sourceName.replace(/\.[^.]+$/,'')+'.edited.mp4';a.hidden=false;status('Export ready to save.'+captionNote);}
}
$('cancel').onclick=async()=>{try{await post('/cancel',{});status('Cancellation requested.');}catch(e){status(e.message);}};
for(const id of ['removalStart','removalEnd'])$(id).oninput=()=>{removalApplied=false;status('Press Apply to use the new range.');};
$('applyArea').onclick=()=>{
  const {removalStart,removalEnd}=settings();
  if(!regions.removal)return status('Draw the watermark area first.');
  if(removalStart<0 || (removalEnd && removalEnd<=removalStart))return status('End time must follow the start.');
  removalApplied=true;status(removalEnd?'Watermark removal applied to the selected interval.':'Watermark removal applied through the end of the clip.');
};
function saveFile(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('short').onclick=()=>{const at=Number($('position').value);$('framing').value='9:16 fill';$('trimIn').value=at;$('trimOut').value=Math.min(at+180,Number($('position').max)+.1);updateTimeline();status('Vertical Short ready to preview.');};
$('thumbnail').onclick=()=>act(async()=>{saveFile(await(await post('/frame',settings())).blob(),'thumbnail.jpg');status('Source thumbnail saved.');});
$('postDraft').onclick=()=>act(async()=>{status('Drafting metadata on this Mac…');const topic=[$('topic').value || sourceName,$('hook').value,$('banner').value].filter(Boolean).join(' / ');const d=await(await post('/post',{topic,profile:$('profile').value})).json();$('postText').value='# '+d.title+'\n\n'+d.description+'\n\n## Tags\n'+d.tags;$('channelInfo').textContent='Based on '+d.which+' footage. '+(d.channel?.note || '')+' '+(d.channel?.videos || []).map(v=>v.title+' ('+v.views+' views)').join(' · ');status('Publishing draft ready to edit.');});
$('savePost').onclick=()=>{if(!$('postText').value.trim())return status('Write or generate a publishing draft first.');saveFile(new Blob([$('postText').value],{type:'text/markdown'}),'post.md');};
$('review').onclick=()=>act(async()=>{status('Reviewing the last exported MP4 with HEART…');const edit=settings(),duration=Number($('position').max)+.1;const review=await(await post('/review',{...edit,topic:$('topic').value || sourceName,seconds:(edit.trimOut||duration)-edit.trimIn})).json();$('feedback').textContent=review.text;status('HEART review ready.');});
for(const [id,which] of [['inspectSource','source'],['inspectExport','export']])$(id).onclick=()=>act(async()=>{
  status('Checking scenes, lettering and audio on this Mac…');
  const base=which==='export'?exportEdit:settings();
  const data=await(await post('/inspect',{...base,which})).json();
  const list=$('findings');list.replaceChildren();
  $('analysisInfo').textContent=data.frames+' sampled frames · '+data.which+' timestamps. '+data.notes.join(' ');
  for(const item of data.items){
    const row=document.createElement('article'),heading=document.createElement('strong'),detail=document.createElement('p');
    heading.textContent=item.at.toFixed(1)+' s · '+item.title;detail.textContent=item.reason;row.append(heading,detail);
    const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>act(fn);row.append(b);return b;};
    button('Play moment',async()=>{
      if(which==='source')return renderEdit('preview',{position:item.at});
      const player=$('player');$('surface').hidden=true;player.hidden=false;
      if(player.src!==exportURL){player.src=exportURL;await new Promise((ok,fail)=>{player.onloadedmetadata=ok;player.onerror=fail;});player.onloadedmetadata=player.onerror=null;}
      player.currentTime=item.at;await player.play();
    });
    if(item.changes){
      let approved='';
      button('Preview change',async()=>{
        const edit=settings();if(item.changes.smartCrop && edit.crop)throw Error('Clear the drawn crop to preview subject tracking.');
        await renderEdit('preview',{...edit,...item.changes,position:item.at+data.offset});
        approved=JSON.stringify(edit);apply.disabled=false;
      });
      const apply=button('Apply change',async()=>{
        if(approved!==JSON.stringify(settings()))throw Error('Edit settings changed. Preview this suggestion again.');
        for(const [key,value] of Object.entries(item.changes)){const input=$(key);if(!input)continue;if(typeof value==='boolean')input.checked=value;else input.value=value;}
        updateTimeline();apply.disabled=true;status('Change applied to your current edit.');
      });apply.disabled=true;
    }
    list.append(row);
  }
  status(data.items.length+' findings ready.');
});
const db=new Promise((resolve,reject)=>{
  const open=indexedDB.open('heart-studio-host',1);open.onupgradeneeded=()=>open.result.createObjectStore('pictures');
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
});
let hostPictures=[];
function showHosts(){
  const list=$('recentHosts');list.replaceChildren();
  if(!hostPictures.length)return;
  const label=document.createElement('h3');label.textContent='Suggested hosts';list.append(label);
  for(const file of hostPictures){
    const b=document.createElement('button');b.type='button';b.textContent=file.name;
    const image=new Image(44,44),url=URL.createObjectURL(file);
    image.style.objectFit='contain';image.alt='';image.onload=image.onerror=()=>URL.revokeObjectURL(url);image.src=url;b.prepend(image);
    b.onclick=()=>act(async()=>{await request('/file?'+new URLSearchParams({role:'host',ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file});status('Host selected: '+file.name);});
    list.append(b);
  }
}
const hostsReady=db.then(d=>new Promise((resolve,reject)=>{
  const store=d.transaction('pictures').objectStore('pictures');
  const batch=store.get('recent'),legacy=store.get('last');
  store.transaction.oncomplete=()=>{hostPictures=batch.result || (legacy.result?[legacy.result]:[]);showHosts();resolve();};
  store.transaction.onerror=()=>reject(store.transaction.error);
})).catch(()=>{});
async function rememberHost(file){
  await hostsReady;
  hostPictures=[file,...hostPictures.filter(f=>!(f.name===file.name && f.size===file.size && f.lastModified===file.lastModified))].slice(0,6);
  showHosts();
  const d=await db;
  await new Promise((resolve,reject)=>{
    const tx=d.transaction('pictures','readwrite'),store=tx.objectStore('pictures');
    store.put(hostPictures,'recent');store.delete('last');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
}
$('musicPick').onclick=()=>act(async()=>{
  const market=$('market');
  status('Checking the music chart and matching a song to your video…');
  const data=await(await post('/music-pick',{topic:$('topic').value || $('hook').value || sourceName,country:market.value})).json();
  const link=document.createElement('a');link.href=data.song.link;link.target='_blank';link.rel='noopener';
  link.textContent=data.song.title+' — '+data.song.artist;
  $('songResult').replaceChildren(link,document.createElement('br'),document.createTextNode('Apple chart #'+data.song.rank+' · '+market.selectedOptions[0].text+' · '+data.date.slice(0,10)+'. '+data.why));
  status('Suggestion ready. Choose a music file to use in the edit.');
});
$('saveEdit').onclick=()=>saveFile(new Blob([JSON.stringify({version:1,sourceName,edit:settings()},null,2)],{type:'application/json'}),'Studio.heartedit');
$('loadEdit').onchange=()=>act(async()=>{
  const file=$('loadEdit').files[0];if(!file)return;
  const doc=JSON.parse(await file.text());if(doc.version!==1 || !doc.edit)throw Error('Choose a web Studio project.');
  $('subscribeStyle').value='off';
  const edit=doc.edit;for(const [id,v] of Object.entries(settings())){
    if(!$(id) || edit[id]==null)continue;
    if(typeof v==='boolean')$(id).checked=edit[id]===true;else $(id).value=edit[id];
  }
  focusOverrides=Array.isArray(edit.focusOverrides)?edit.focusOverrides:[];regions={};for(const k of ['removal','crop'])if(edit[k])regions[k]=edit[k];
  removalApplied=edit.removalEnabled===true;await showFrame();status('Edit settings loaded. Check the selected source, host and music before exporting.');
});
lock(false);
try{session=(await(await post('/session',{})).json()).id;status('Connected to your Mac.');lock(false);}
catch{status('Studio could not reach the Mac bridge. Allow local network access, or open the local editor.');$('localEditor').hidden=location.origin===api;}
