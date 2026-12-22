import {commentaryTab} from './commentary-tab.mjs';
import {logoWatermark} from './logo-watermark.mjs?v=brand-preview-2';
import {scriptTab} from './script-tab.mjs?v=factual19';
import {shortsTab} from './shorts-tab.mjs';
import {packStudio,unpackStudio} from './portable.mjs';
import {faceTab} from './face-tab.mjs';
import {seconds} from './sequence.mjs';
import {fontOptions,titleFace} from './title-fonts.mjs';
import {readTitles,titleLayout} from './titles.mjs';
import {cutRoom} from './cut-room.mjs?v=factual19';
import {restoreEdit,brandSettings,overlaySpans,focusCorrection,titleSequence} from './edit-session.mjs?v=preview22';
const $=id=>document.getElementById(id);
let macFonts=[],brandLogo=null,logoFile=null,logoImage=null;
for(const role of ['hook','banner'])fontOptions($(role+'Font'),[],true);
const api=location.protocol==='https:' && location.hostname.endsWith('.ts.net') ? location.origin : 'http://127.0.0.1:8937';
let session='',loaded=false,busy=false,mode='',sourceName='',resultURL='',frameURL='',anchor;
let bundleURL="",exportURL="",exportEdit=null,focusOverrides=[];
let room,currentMusic=null;const previewCache=new Map();
let duration=0,currentHost=null,previousBrand=null,assetRevision=0,compareState=null;
let suggestedPairs=[],internalDraft='';
const layout=titleLayout($,()=>{room.record();showTracks();},key=>room?.project()?.layers[key]);
function resetComparison(){
  compareState=null;$('player').controls=true;
  $('compare').textContent='Compare at playhead';
}
const groups={hook:'extraHooks',banner:'extraBanners'};
function drawTitleRows(kind,rows){
  const list=$(kind+'Rows'),add=$(kind==='hook'?'addHook':'addBanner');
  list.replaceChildren();
  rows.forEach((row,index)=>{
    const item=document.createElement('fieldset'),label=document.createElement('label');
    label.textContent=(kind==='hook'?'Hook ':'Banner ')+(index+2);
    const words=document.createElement('textarea');words.rows=2;words.maxLength=500;words.value=row.text;
    label.append(words);
    const when=document.createElement('label'),at=document.createElement('input');
    when.textContent='Switch at (s)';at.type='number';at.min=0;at.step=.05;at.placeholder='Automatic';at.value=row.at??'';
    when.append(at);
    const remove=document.createElement('button');remove.type='button';remove.textContent='Remove '+kind+' '+(index+2);
    remove.onclick=()=>{
      const current=readTitleRows(kind);current.splice(index,1);drawTitleRows(kind,current);
      showTracks();room.record();
    };
    item.append(label,when,remove);list.append(item);
  });
  add.disabled=rows.length>=11;
}
function readTitleRows(kind){
  return [...$(kind+'Rows').children].map(item=>{
    const at=item.querySelector('input').valueAsNumber;
    return {text:item.querySelector('textarea').value,at:Number.isFinite(at)?at:null};
  });
}
for(const kind of Object.keys(groups)){
  $(kind==='hook'?'addHook':'addBanner').onclick=()=>{
    drawTitleRows(kind,[...readTitleRows(kind),{text:'',at:null}]);
    $(kind+'Enabled').checked=true;$(kind+'Rows').lastElementChild.querySelector('textarea').focus();
    showTracks();room.record();
  };
}
function fillControls(values){
  for(const [kind,key] of Object.entries(groups))if(Array.isArray(values[key]))drawTitleRows(kind,values[key]);
  for(const [id,value] of Object.entries(values)){
    const el=$(id);if(!el)continue;
    if(el.type==='checkbox')el.checked=value;
    else el.value=id==='subscribeStyle'&&value==='brandvideo'?'both':value;
  }
  updateSubscribeSizes();
}
function updateSubscribeSizes(){
  for(const id of ['stickerSize','badgeSize'])$(id+'Value').value=$(id).value+'%';
}
function showTracks(){
  $('timelineClearCrop').hidden=!regions.crop;
  markFilter();
  const list=$('overlayTracks');list.replaceChildren();
  if(!loaded)return;
  const edit=settings(),names={'Hook':'hook','Banner':'banner','Watermark':'watermark','Host':'host','Subscribe sticker':'sticker','Closing badge':'badge','Watermark removal':'removal'};
  const spans=overlaySpans(edit,duration),end=edit.trimOut||duration;
  const multiple=edit.extraHooks.length||edit.extraBanners.length;
  $('titleSchedule').textContent='';$('playSwitch').hidden=!multiple;
  if(multiple){
    try{
      const cues=titleSequence(edit,duration,room?.resolvedLayers());
      $('titleSchedule').textContent=cues.map(c=>c.kind+' '+(c.index+1)+' · '+timecode(c.from)+' – '+timecode(c.until)).join('  /  ');
      $('playSwitch').disabled=!cues.some(c=>c.enter);
    }catch(error){$('titleSchedule').textContent=error.message;$('playSwitch').disabled=true;}
  }
  if(currentHost||edit.useDefaultHost)spans.push({label:'Host',start:edit.trimIn,end});
  if(edit.brandLogo)spans.push({label:'Image watermark',
    start:Math.min(end,Math.max(edit.trimIn,edit.brandLogo.from??edit.trimIn)),
    end:Math.max(edit.trimIn,Math.min(end,edit.brandLogo.until??end))});
  if(edit.watermark.trim())spans.push({label:'Watermark',start:edit.trimIn,end});
  for(const span of spans){
    const layer=names[span.label],custom=room?.resolvedLayers()[layer];
    if(custom){span.start=Math.max(edit.trimIn,custom.start);span.end=Math.min(end,custom.end);}
    const imageMark=span.label==='Image watermark';
    if(span.end<=span.start&&!imageMark)continue;
    const row=document.createElement('button'),bar=document.createElement('i');
    row.className='overlay-row';row.textContent=span.label+' · '+timecode(span.start)+' – '+timecode(span.end);
    bar.style.setProperty('--from',100*span.start/duration+'%');bar.style.setProperty('--to',100*(1-span.end/duration)+'%');
    if(imageMark){
      const label=document.createElement('span'),thumb=document.createElement('canvas');
      thumb.width=thumb.height=32;
      const factor=32/Math.max(logoImage.width,logoImage.height);
      const w=logoImage.width*factor,h=logoImage.height*factor;
      thumb.getContext('2d').drawImage(logoImage,(32-w)/2,(32-h)/2,w,h);
      label.append(thumb,row.textContent);row.replaceChildren(label,bar);row.title=edit.brandLogo.name;
      row.onclick=()=>{
        $('position').value=span.start;
        document.querySelector('nav [data-tool="Brand"]').click();
        $('logoPlacement').scrollIntoView({block:'nearest'});
      };
    }else{
      row.append(bar);row.onclick=()=>act(async()=>{
        $('position').value=span.start;updateTimeline();
        await renderEdit('preview',{...settings(),position:span.start});
      });
    }
    list.append(row);
    const handles=document.createElement('div');handles.className='range-handles';
    for(const edge of ['start','end']){
      const input=document.createElement('input');input.type='range';input.min=edit.trimIn;input.max=end;input.step='.05';input.value=span[edge];input.setAttribute('aria-label',span.label+' '+edge);input.title=span.label+' '+edge;
      input.onchange=()=>act(async()=>{
        if(imageMark){
          const from=edge==='start'?+input.value:span.start;
          const until=edge==='end'?+input.value:span.end;
          if(until<=from)throw Error('Set the watermark end after its start.');
          brandLogo.from=from<=edit.trimIn?undefined:from;
          brandLogo.until=until>=end-.025?undefined:until;
          $('position').value=edge==='start'?from:Math.max(from,until-1/filmRate);
          await showFrame();
          return;
        }
        $('layerName').value=layer;room.showLayer();
        room.range(layer,edge==='start'?+input.value:span.start,edge==='end'?+input.value:span.end,+$('layerX').value,+$('layerY').value);
      });
      handles.append(input);
    }
    list.append(handles);
  }
}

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
  showTracks();
  $('trimTools').hidden=!loaded;
  if(loaded){
    faceControls.clearStale();
    $('title').textContent=room?.project()?.shortName?sourceName+' · '+room.project().shortName:sourceName;
    const edit=settings(),end=Math.min(edit.trimOut||duration,duration);
    const badge=overlaySpans(edit,duration).find(row=>row.label==='Closing badge');
    const range=badge&&(room?.resolvedLayers().badge||badge);
    const mark=$('rulerBadge');mark.hidden=!range||range.end<=range.start;
    if(!mark.hidden){mark.style.left=percent(range.start);mark.style.width=percent(range.end-range.start);}
    $('keptRange').textContent=end<=edit.trimIn?'End must follow start.':
      'Keeping '+timecode(edit.trimIn)+'–'+timecode(end)+' · Export length '+timecode(end-edit.trimIn)+(mark.hidden?'':' · Closing badge '+timecode(range.start)+'–'+timecode(range.end));
  }
}
let regions={},removalApplied=false;
let operation, operationId, stopRequest;
const status=msg=>{if(!stopRequest)$('status').textContent=msg;};
function lock(value){
  $('cancel').textContent='Cancel';$('cancel').disabled=false;busy=value;document.body.classList.toggle('busy',busy);$('cancel').hidden=!value;
  for(const id of ['controls','phoneReview','export','preview','position','compare','timelineCrop','timelineClearCrop','shotCrop','clearShotCrop']) $(id).disabled=busy || !loaded;
  if(!busy && loaded){updateTimeline();room?.record();}
  $('commentControls').disabled=busy||!loaded;
  $('scriptControls').disabled=busy||!session;
  $('shortControls').disabled=busy||!session;
  $('openPortable').disabled=busy||!session;
  $('source').disabled=busy || !session;$('importLink').disabled=busy || !session;
}
async function request(route,options={}){
  const res=await fetch(api+route,{signal:operation?.signal,...options,headers:{'x-studio-request':'1','x-studio-session':session,...(operationId?{'x-studio-operation':operationId}:{}),...options.headers}});
  if(!res.ok) throw Error((await res.json()).error || 'Request failed.');
  return res;
}
function post(route,value){const {postText,...payload}=value||{};return request(route,{method:'POST',body:JSON.stringify(payload),headers:{'content-type':'application/json'}});}
function importStage(message){
  $('importFeedback').hidden=false;
  $('importBar').hidden=false;
  $('importStage').textContent=message;
}
async function act(fn,importMessage=''){
  if(busy)return;
  operation=new AbortController();operationId=crypto.randomUUID();
  lock(true);
  if(importMessage)importStage(importMessage);
  try{await fn();}catch(e){status(e.message);}finally{
    if(stopRequest){
      const message=await stopRequest;
      stopRequest=null;status(message);
    }
    if(importMessage){
      $('importBar').hidden=true;
      $('importStage').textContent=$('status').textContent;
    }
    operation=null;operationId=null;lock(false);
  }
}
function settings(){
  const s={...regions,focusOverrides:[...focusOverrides]};
  for(const id of ['hook','banner','watermark','grade','framing','resolution','captionEngine','captionPreset','captionPosition','hostSide','subscribeStyle','topic','profile','market'])s[id]=$(id).value;
  for(const id of ['stickerSize','badgeSize','trimIn','trimOut','hookSeconds','removalStart','removalEnd','musicVolume','musicStartOffset','position'])s[id]=Number($(id).value);
  for(const id of ['mute','replaceMusic','sharpen','aiFill','captions','muteVoice','smartCrop','duckMusic','bannerLow'])s[id]=$(id).checked;
  for(const key of ['hook','banner']){
    s[key+'Enabled']=$(key+'Enabled').checked;for(const style of ['Bold','Italic'])s[key+style]=$(key+style).checked;s[key+'Font']=$(key+'Font').value;s[key+'Color']=$(key+'Color').value;
    for(const suffix of ['Scale','X','Y'])s[key+suffix]=Number($(key+suffix).value);
  }
  s.useDefaultHost=$('useDefaultHost').checked && !$('useDefaultHost').disabled;s.postText=$('postText').value;
  s.titleTransition=$('titleTransition').value;
  for(const [kind,key] of Object.entries(groups))s[key]=readTitleRows(kind);
  if(brandLogo)s.brandLogo={...brandLogo};
  s.watermarkOpacity=Number($('watermarkOpacity').value);s.removalEnabled=removalApplied;
  return s;
}
let cleanFrameKey='',cleanFrameURL='',logoRevision=0;
async function showFrame(at=Number($('position').value),raw=false,source=false){
  if(mode==='shotCrop'){mode='';anchor=null;$('rectangle').hidden=true;}
  $('logoHandle').hidden=true;$('logoLive').hidden=true;$('layerHandle').hidden=true;layout.close();resetComparison();
  updateTimeline();
  const shared=!raw&&!source&&linked();
  if(shared)await syncTimeline();
  const edit={...settings(),...room?.renderFields(),brandLogo:null,position:at,...(raw?room.rawAt(at):{})};
  delete edit.postText;delete edit.brandLogo;
  // The watermark is a separate canvas. Reuse the underlying edited still while positioning it.
  const key=shared||raw||source?'':JSON.stringify([assetRevision,edit]);
  if(!key||key!==cleanFrameKey||cleanFrameURL!==frameURL||$('frame').src!==frameURL){
    const frame=shared?await shared.frame(at-edit.trimIn):await (await post(raw?'/raw-frame':source?'/frame':'/layout-frame',edit)).blob();
    if(frameURL)URL.revokeObjectURL(frameURL);
    frameURL=URL.createObjectURL(frame);
    $('frame').src=frameURL;await $('frame').decode();
    cleanFrameKey=key;cleanFrameURL=frameURL;
  }
  $('player').pause();$('player').hidden=true;$('empty').hidden=true;
  $('frame').dataset.view=raw||source?'Source frame':'Edited frame';
  $('surface').hidden=false;fit();
  if(!raw&&!source){
    const visible=brandLogo&&at>=(brandLogo.from??0)&&at<(brandLogo.until??Infinity);
    if(!shared&&visible)drawBrandLogo(brandLogo);
    paintLogoHandle(visible?brandLogo:shared?.logoInfo?.());
  }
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
    if(panel.dataset.panel==='Brand'&&session)void logosReady.then(refreshLogos).catch(e=>{$('logoMessage').textContent=e.message;});
    if(panel.dataset.panel==='Brand'&&loaded&&!busy&&(brandLogo||linked()?.logoInfo?.()))act(()=>showFrame());else $('logoHandle').hidden=true;
    if(matchMedia('(max-width:920px)').matches)panel.scrollIntoView({block:'start'});
  };
  document.querySelector('nav').append(b);
}
for(const val of ['Original','Vivid','Warm','Cool','Brighten','Contrast','Monochrome','Vignette','Denoise',"Golden Hour", "Porcelain", "Blue Hour", "Amber Film", "Neon Night", "Silver Noir", "Teal & Copper", "Rose Mist", "Forest Green", "Desert Dust", "Lavender Dusk", "Anime Pop", "Pastel Bloom", "Deep Ocean", "Midnight Thriller", "Retro Sepia", "Faded Print", "Graphic Ink"])$('grade').add(new Option(val));
function markFilter(){
  for(const button of $('filterGallery').children)button.setAttribute('aria-pressed',String(button.value===$('grade').value));
}
$('grade').addEventListener('change',markFilter);
$('browseFilters').onclick=()=>act(async()=>{
  status('Preparing filter previews on your Mac…');
  const {names,jpeg}=await (await post('/filter-sheet',room.rawAt(Number($('position').value)))).json();
  const gallery=$('filterGallery');
  gallery.style.setProperty('--sheet','url(data:image/jpeg;base64,'+jpeg+')');
  gallery.style.setProperty('--tiles',names.length);
  gallery.replaceChildren(...names.map((name,index)=>{
    const button=document.createElement('button');
    button.type='button';button.value=name;button.textContent=name;
    button.style.setProperty('--tile-position',(100*index/(names.length-1))+'%');
    button.onclick=()=>{
      $('grade').value=name;
      $('grade').dispatchEvent(new Event('change',{bubbles:true}));
    };
    return button;
  }));
  markFilter();status('Choose a filter to apply it to the entire video.');
});
let titleGeneration=0,draftSession='';
const editedTitleFields=new Set();
for(const key of ['hook','banner','postText'])$(key).addEventListener('input',()=>editedTitleFields.add(key));
function draftRequest(id,route,data={}){
  return fetch(api+route,{method:'POST',headers:{'x-studio-request':'1','x-studio-session':id,'content-type':'application/json'},body:JSON.stringify(data)}).then(async r=>{
    const value=await r.json();if(!r.ok)throw Error(value.error||'Title suggestions unavailable.');return value;
  });
}
function stopDraft(){
  titleGeneration++;const id=draftSession;draftSession='';
  if(id)void draftRequest(id,'/release-draft').catch(()=>{});
}
async function backgroundTitles(generation,markdown){
  let id;
  try{
    ({id}=await draftRequest(session,'/draft-session'));
    if(generation!==titleGeneration)return;
    draftSession=id;
    const saved=readTitles(markdown);
    if(saved.hook||saved.banner){
      const translated=await draftRequest(id,'/english-titles',saved);
      if(generation!==titleGeneration)return;
      for(const k of ['hook','banner'])if(!editedTitleFields.has(k)&&!$(k).value)$(k).value=translated[k]||'';
      if(translated.hook&&translated.banner){$('titleNote').textContent='Titles loaded from the publishing document.';return;}
    }
    const draft=await draftRequest(id,'/suggest',{profile:$('profile').value,previous:[]});
    if(generation===titleGeneration)applyTitles(draft,true);
  }catch(e){if(generation===titleGeneration)$('titleNote').textContent=e.message;}
  finally{if(id&&generation===titleGeneration)draftSession='';if(id)await draftRequest(id,'/release-draft').catch(()=>{});}
}
async function installSource(info,name,file=null,autoTitles=true){
    stopDraft();editedTitleFields.clear();
    brandLogo=null;logoFile=null;logoImage?.close();logoImage=null;
    $('logoMessage').textContent='';$('logoProgress').hidden=true;$('logoPercent').textContent='';
    commentary.reset(name,info);shorts.reset(info);story.sourceChanged(name,info.duration);
    if(autoTitles)importStage('Preparing the timeline…');
    $('exportFeedback').hidden=true;faceControls.reset();clearCover();
    if(linked())await linked().flush();
    $('finishFrame').removeAttribute('src');finishingData=null;finishingKey='';linkReady=false;baseKey=bedKey='';baseVideo=bedFile=null;brandLogoFields();
    $('filterGallery').replaceChildren();$('filterGallery').removeAttribute('style');
    previewCache.clear();currentMusic=null;internalDraft='';suggestedPairs=[];$('titleChoices').replaceChildren();$('titleNote').textContent='';

    for(const url of new Set([resultURL,exportURL,bundleURL]))if(url)URL.revokeObjectURL(url);
    bundleURL=resultURL=exportURL='';$('downloadBundle').hidden=true;exportEdit=null;focusOverrides=[];$('findings').replaceChildren();$('analysisInfo').textContent='';$('postText').value='';$('feedback').textContent='';$('channelInfo').textContent='';
    if(loaded)previousBrand={fields:brandSettings(settings()),host:currentHost};
    currentHost=null;assetRevision++;fillControls(restoreEdit());
    for(const id of ['host','music','loadEdit','videoURL'])$(id).value='';
    $('reuseBrand').hidden=!previousBrand;$('hostName').textContent='';$('songResult').replaceChildren();
    $('useDefaultHost').disabled=!info.hasDefaultHost;$('useDefaultHost').checked=!!info.hasDefaultHost;$('useDefaultHost').parentElement.title=info.hasDefaultHost?'Default HEART host available':'No HEART host picture found. Choose a custom host in Brand.';
    loaded=true;duration=info.duration;document.body.classList.add('has-source');
    $('mediaInfo').textContent=info.width+' × '+info.height+' px  ·  '+timecode(duration);
    $('clipName').textContent=name;$('duration').textContent=timecode(duration);
    sourceName=name;$('title').textContent=name;
    $('position').max=Math.max(0,info.duration-.1);$('position').value=0;
    regions={};removalApplied=false;mode='';$('rectangle').hidden=true;$('trimIn').value=0;$('trimOut').value='';
    $('postText').value=info.post?.text||'';$('postFile').value='';
    $('postOrigin').textContent=info.post?'Imported '+info.post.name:'Select post.md with the video or open the file here.';
    $('hook').value='';$('banner').value='';$('titleNote').textContent='';
    $('download').hidden=true;$('player').pause();$('player').hidden=true;$('surface').hidden=true;
    if(autoTitles)importStage('Loading the first frame…');
    room.begin(info,name,file);await showFrame();startFilmstrip(info);
    if(autoTitles){$('titleNote').textContent='Preparing title suggestions in the background…';void backgroundTitles(titleGeneration,$('postText').value);}

}
function takePublic(id){
  const value=$(id).checked;$(id).checked=false;return value;
}
$('importLink').onclick=()=>act(async()=>{
  status('Importing the public video on this Mac…');
  const info=await(await post('/import-link',{link:$('videoURL').value.trim(),publicSource:takePublic('nextPublic')})).json();
  await installSource(info,info.name);status(info.name+' ready.');
},'Downloading the linked video on this Mac…');
for(const role of ['source','music','host']) $(role).onchange=()=>act(async()=>{
  const files=Array.from($(role).files);
  if(role==='source')$(role).value='';
  const videos=files.filter(f=>/\.(mp4|mov|m4v|mkv|webm)$/i.test(f.name));
  if(role==='source' && videos.length!==1)throw Error('Choose one video and, optionally, its post.md.');
  const file=role==='source'?videos[0]:files[0];if(!file)return;
  const docs=role==='source'?files.filter(f=>/\.md$/i.test(f.name)):[];
  if(docs.length>1)throw Error('Select a single publishing document.');
  const sidecar=docs.length?{name:docs[0].name,text:await docs[0].text()}:null;
  status('Importing '+file.name+' on this Mac…');
  const res=await request('/file?'+new URLSearchParams({role,ext:file.name.split('.').pop().toLowerCase(),...(role==='source'?{public:takePublic('nextPublic')?'1':'0'}:{}),...(role==='source'&&!sidecar?{name:file.name}:{})}),{method:'POST',body:file});
  if(role==='source'){
    const info=await res.json();if(sidecar)info.post=sidecar;await installSource(info,file.name,file);
  }
  if(role==='music')currentMusic=file;
  if(role!=='source'){assetRevision++;resetComparison();}
  if(role==='host'){currentHost=file;$('hostName').textContent=file.name;await showFrame();}
  if(role==='host' && /\.(png|jpe?g|webp)$/i.test(file.name)){
    try{await rememberHost(file);}catch{status('Host applied. Browser storage could not save this suggestion.');return;}
  }
  status(file.name+' ready.'+(role==='source' && $('postText').value?' Publishing details loaded in the YouTube tab.':''));
},role==='source'?'Importing the video on this Mac…':'');
for(const b of document.querySelectorAll('[data-detach]'))b.onclick=()=>act(async()=>{const role=b.dataset.detach;await post('/clear',{role});$(role).value='';if(role==='music')currentMusic=null;assetRevision++;resetComparison();if(role==='host'){$('useDefaultHost').checked=false;currentHost=null;$('hostName').textContent='';await showFrame();}status(role+' removed.');});
let filmRate=30,filmPage=0,filmRequest;
function startFilmstrip(info){
  const [n,d=1]=String(info.rate||30).split('/').map(Number);filmRate=n>0&&d>0?n/d:30;
  filmPage=0;$('filmTools').hidden=false;
  $('position').max=Math.max(0,(Math.ceil(info.duration*filmRate-1e-6)-1)/filmRate);
  void loadFilmstrip();
}
async function loadFilmstrip(){
  filmRequest?.abort();const control=new AbortController();filmRequest=control;
  const fine=$('filmScale').value==='frames',last=Math.max(0,Math.ceil(duration*filmRate/12-1e-6)-1);
  filmPage=Math.max(0,filmPage);
  $('filmPrev').hidden=$('filmNext').hidden=!fine;
  $('filmPrev').disabled=filmPage===0;$('filmNext').disabled=filmPage>=last;
  const row=$('filmImages');row.textContent='Loading timeline frames…';
  try{
    const data=await(await request('/filmstrip?page='+(fine?filmPage:-1),{signal:control.signal})).json();
    if(control.signal.aborted)return;
    if(fine)$('filmNext').disabled=!data.hasNext;
    row.replaceChildren(...data.frames.map(({index,at,jpeg})=>{
      const button=document.createElement('button'),img=new Image();
      button.title='Frame '+(index+1)+' · '+at.toFixed(3)+' s';button.setAttribute('aria-label',button.title);
      img.alt='';img.src='data:image/jpeg;base64,'+jpeg;button.append(img);
      button.onclick=()=>act(async()=>{$('position').max=Math.max(Number($('position').max),at);$('position').value=at;await showFrame(at);});
      return button;
    }));
    if(!data.frames.length)throw Error('No thumbnail frames in this interval.');
  }catch(e){if(!control.signal.aborted){row.textContent=e.message+' ';const retry=document.createElement('button');retry.textContent='Retry thumbnails';retry.onclick=loadFilmstrip;row.append(retry);}}
}
$('filmPrev').onclick=()=>{filmPage--;void loadFilmstrip();};
$('filmNext').onclick=()=>{filmPage++;void loadFilmstrip();};
$('filmScale').onchange=()=>{filmPage=Math.floor(Number($('position').value)*filmRate/12);void loadFilmstrip();};
$('position').oninput=updateTimeline;
for(const id of ['trimIn','trimOut'])$(id).addEventListener('input',()=>{updateTimeline();if(loaded)room.showLayer();});
for(const [button,field] of [['markIn','trimIn'],['markOut','trimOut']]){
  $(button).onclick=()=>act(async()=>{
    const at=Number($('position').value),edit=settings();
    if(field==='trimIn'?at>(edit.trimOut||duration)-.1:at<edit.trimIn+.1)throw Error('Keep at least 0.1 seconds between start and end.');
    $(field).value=at;updateTimeline();room.showLayer();await showFrame(at);
  });
}
$('timelineTrim').onclick=()=>{document.querySelector('nav [data-tool="Picture"]').click();$('trimIn').focus();};
new MutationObserver(()=>{
  $('monitorView').textContent=!$('player').hidden?($('player').src===exportURL?'Export':$('player').dataset.original==='true'?'Original preview':'Edited preview'):loaded?($('frame').dataset.view||'Source frame'):'Empty';
}).observe(document.querySelector('.monitor'),{subtree:true,attributes:true,attributeFilter:['hidden','src']});
$('position').onchange=()=>act(async()=>{
  if($('filmScale').value==='frames'){
    filmPage=Math.floor(Number($('position').value)*filmRate/12);void loadFilmstrip();
  }
  await showFrame();
});
for(const b of document.querySelectorAll('[data-draw]'))b.onclick=()=>act(async()=>{await showFrame(undefined,false,true);mode=b.dataset.draw;$('rectangle').hidden=true;status('Drag a rectangle on the source frame.');});
for(const b of document.querySelectorAll('[data-clear]'))b.onclick=()=>{delete regions[b.dataset.clear];mode='';$('rectangle').hidden=true;status('Selection cleared.');showTracks();room?.record();};
let cropTarget;
$('shotCrop').onclick=()=>act(async()=>{
  cropTarget=room.selectedShot();
  const at=room.selectedFrame();
  $('position').value=at;
  await showFrame(at,true);
  mode='shotCrop';$('rectangle').hidden=true;
  status('Drag around the part of this shot you want to keep.');
});
$('clearShotCrop').onclick=()=>act(async()=>{
  await room.cropShot(null,room.selectedShot());status('Shot crop cleared.');
});
const surface=$('surface');
function point(e){const r=surface.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
function region(e){const [x,y]=point(e);return {x:Math.min(anchor[0],x),y:Math.min(anchor[1],y),w:Math.abs(x-anchor[0]),h:Math.abs(y-anchor[1])};}
surface.onpointerdown=e=>{if(mode==='focus' && !busy){const [x,y]=point(e),at=Number($('position').value);
  try{focusOverrides=focusCorrection(focusOverrides,{at,x,y});}catch(e){status(e.message);return;}$('smartCrop').checked=true;$('framing').value='9:16 fill';mode='';status('Subject position saved at '+at+' s.');return;}
  if(mode && !busy){e.preventDefault();anchor=point(e);surface.setPointerCapture(e.pointerId);}};
surface.onpointermove=e=>{if(!anchor)return;const r=region(e);Object.assign($('rectangle').style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'});$('rectangle').hidden=false;};
surface.onpointerup=e=>{if(!anchor)return;const r=region(e);anchor=null;if(r.w<.005 || r.h<.005)return;
  if(mode==='shotCrop'){
    mode='';$('rectangle').hidden=true;
    return act(async()=>{await room.cropShot(r,cropTarget);status('Selected shot cropped.');});
  }
  regions[mode]=r;if(mode==='removal')removalApplied=false;status('Selected '+(mode==='crop'?'crop':'watermark area. Set times and press Apply')+'.');mode='';showTracks();room?.record();};
surface.onpointercancel=()=>{anchor=null;};
async function englishTitles(markdown){
  const titles=readTitles(markdown);
  if(!titles.hook&&!titles.banner)return titles;
  return (await post('/english-titles',titles)).json();
}
async function suggestTitles(onImport){
  status('Reading frames, on-screen text and speech on this Mac…');
  const draft=await(await post('/suggest',{profile:$('profile').value,previous:suggestedPairs})).json();
  applyTitles(draft,onImport);
}
function applyTitles(draft,onImport){
  if(onImport && !editedTitleFields.has('postText') && !$('postText').value){internalDraft=draft.markdown;$('postText').value=internalDraft;$('postOrigin').textContent='Draft from imported footage';}
  const first=draft.options[0];
  if(onImport && first){for(const key of ['hook','banner'])if(!editedTitleFields.has(key)&&!$(key).value)$(key).value=first[key];}
  suggestedPairs.push(...draft.options);
  for(const pair of draft.options){
    const choice=document.createElement('button');choice.textContent=pair.hook+' · '+pair.banner;
    choice.onclick=()=>act(async()=>{for(const key of ['hook','banner'])$(key).value=pair[key];layout.close();room.record();await showFrame();});
    $('titleChoices').append(choice);
  }
  $('titleNote').textContent=first?'Choose a pair or edit either line.':'No additional grounded title pairs were found.';
}
$('suggest').onclick=()=>act(async()=>{stopDraft();await suggestTitles(false);status($('titleNote').textContent);});
for(const key of ['hook','banner']){
  $('place'+key[0].toUpperCase()+key.slice(1)).onclick=()=>act(async()=>{
    if(!$(key).value.trim())throw Error('Enter '+key+' text first.');
    mode='';anchor=null;$('rectangle').hidden=true;
    const image=await(await post('/layout-frame',{...settings(),hook:'',banner:'',extraHooks:[],extraBanners:[],position:Number($('position').value)})).blob();
    $('player').pause();$('player').hidden=true;
    if(frameURL)URL.revokeObjectURL(frameURL);frameURL=URL.createObjectURL(image);$('frame').src=frameURL;
    await $('frame').decode();$('surface').hidden=false;fit();layout.open(key);
    status('Drag the '+key+' to move it. Drag its arrow to resize.');
  });
}
$('focus').onclick=()=>act(async()=>{await showFrame(undefined,false,true);mode='focus';status('Click the subject on the source frame. Clear any drawn crop to use tracking.');});
$('smartCrop').onchange=()=>{if($('smartCrop').checked)$('framing').value='9:16 fill';};
$('playSwitch').onclick=()=>act(async()=>{
  const edit=settings(),cuts=titleSequence(edit,duration,room.resolvedLayers()).filter(c=>c.enter);
  const next=cuts.find(c=>c.from>edit.position+.01)||cuts[0];if(!next)return;
  const position=Math.max(edit.trimIn,next.from-1);
  $('position').value=next.from;await renderEdit('preview',{...edit,position});
});
for(const [id,key,label] of [['stickerSize','sticker','Subscribe sticker'],['badgeSize','badge','Closing badge']]){
  $(id).oninput=updateSubscribeSizes;
  $(id).onchange=()=>act(async()=>{
    const span=overlaySpans(settings(),duration).find(item=>item.label===label);
    if(!span){status(label+' size saved. Enable the overlay to preview it.');return;}
    const range=room.resolvedLayers()[key]||span;
    $('position').value=range.start+Math.min(1.4,(range.end-range.start)/2);
    await showFrame();
  });
}
$('previewSubscribe').onclick=()=>act(async()=>{
  const edit=settings(),total=Math.min(edit.trimOut||duration,duration)-edit.trimIn;
  if(edit.subscribeStyle==='off')throw Error('Choose a like and subscribe style first.');
  if(edit.subscribeStyle==='sticker'&&total<9)throw Error('The animated sticker needs 9 seconds of trimmed footage.');
  if(total<=0)throw Error('Set the trim end after the start.');
  const span=overlaySpans(edit,duration).find(row=>['Subscribe sticker','Closing badge'].includes(row.label));
  const layer=room.resolvedLayers()[span.label==='Closing badge'?'badge':'sticker'];
  const at=Math.max(edit.trimIn,layer?.start??span.start)-edit.trimIn;
  await renderEdit('preview',{...edit,position:edit.trimIn+Math.max(0,at-.35)});
});
function exportStage(label,fraction){
  $('exportFeedback').hidden=false;const bar=$('exportBar');
  bar.hidden=false;if(Number.isFinite(fraction))bar.value=fraction;else bar.removeAttribute('value');
  $('exportStage').textContent=label+(Number.isFinite(fraction)?' · '+Math.floor(100*fraction)+'%':'');
}
$('preview').onclick=()=>act(()=>renderEdit('preview',settings()));
$('export').onclick=()=>act(async()=>{
  exportStage('Preparing MP4');
  try{await renderEdit('export',settings());exportStage('MP4 ready',1);}
  catch(e){exportStage(operation.signal.aborted?'Export stopped':'Export failed · '+e.message);$('exportBar').hidden=true;throw e;}
});
async function renderEdit(name,edit,autoplay=true,playWhenReady=autoplay){
  if(name!=='preview')return renderMedia(name,edit,autoplay,playWhenReady);
  const bar=$('previewProgress'),label=$('previewStage'),started=performance.now();
  function progress(stage,fraction){
    if(Number.isFinite(fraction))bar.value=fraction;else bar.removeAttribute('value');
    label.textContent=stage+(Number.isFinite(fraction)?' · '+Math.floor(fraction*100)+'%':'');
  }
  progress(edit.fullTimeline?'Preparing finishing timeline':'Preparing preview');
  $('previewFeedback').hidden=false;
  const tick=setInterval(()=>{$('previewElapsed').textContent=Math.floor((performance.now()-started)/1000)+'s';},1000);
  try{return await renderMedia(name,edit,autoplay,playWhenReady,progress);}
  finally{clearInterval(tick);$('previewElapsed').textContent='';$('previewFeedback').hidden=true;}
}
$('stopPreview').onclick=()=>$('cancel').click();
async function renderMedia(name,edit,autoplay,playWhenReady,progress){
  layout.close();resetComparison();mode='';anchor=null;
  edit={...edit,...(edit.original?{}:room.renderFields()),proxy:name==='preview' && autoplay && !edit.original};
  const markdown=edit.postText;
  delete edit.postText;
  const cacheKey=JSON.stringify([assetRevision,logoRevision,edit]);
  const shared=!edit.fullTimeline&&!edit.original&&['preview','export'].includes(name)&&linked();
  let blob=name==='preview'&&!shared?previewCache.get(cacheKey):null;
  let captionNote='';
  if(shared){
    await syncTimeline();$('previewFeedback').hidden=name!=='preview';status('Rendering the shared timeline…');
    blob=await shared.render(session,name==='preview'?Math.max(0,edit.position-edit.trimIn):0,name==='preview'?6:0,name==='export'?exportStage:progress);
    if(name==='export')await post('/adopt-finish-export',edit);
  }
  if(!blob){status('Rendering on your Mac…');await post('/'+name,edit);

  for(;;){
    await new Promise(r=>setTimeout(r,750));const job=await(await request('/status',{signal:AbortSignal.any([operation.signal,AbortSignal.timeout(15000)])})).json();
    if(job.state==='idle')throw Error('The render stopped. Please retry.');
    if(progress){
      const end=edit.trimOut||duration,start=Math.max(edit.trimIn||0,Math.min(edit.position||0,end-.1));
      const fraction=Number.isFinite(job.fraction)&&!edit.fullTimeline?Math.min(.99,job.fraction*(end-(edit.trimIn||0))/Math.min(6,end-start)):job.fraction;
      progress(edit.fullTimeline?'Preparing finishing timeline':job.message,fraction);
    }
    if(job.state==='cancelled')throw Error('Render cancelled.');
    if(job.state==='error')throw Error(job.message);
    if(job.state==='done'){if(name==='mix-check')return job.meter;captionNote=job.captionSource?' '+job.captionSource+'.':'';break;}status(job.message);if(name==='export')exportStage(job.message,job.fraction);
  }
  if(name==='export')exportStage('Loading encoded MP4');
  blob=await(await request('/result')).blob();
  if(name==='preview' && blob.size<32*1024*1024){previewCache.set(cacheKey,blob);if(previewCache.size>5)previewCache.delete(previewCache.keys().next().value);}
  }
  if(edit.fullTimeline)return blob;
  if(resultURL && resultURL!==exportURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(blob);
  $('surface').hidden=true;$('player').dataset.original=String(edit.original===true);$('player').src=resultURL;$('player').hidden=false;
  $('player').dataset.start=name==='preview'?Math.max(edit.trimIn||0,Math.min(edit.position||0,(edit.trimOut||duration)-.1)):(edit.trimIn||0);
  if(name==='preview'){if(playWhenReady){
    const player=$('player'),url=resultURL;
    // Browser playback can stay pending while the tab is hidden. Release the edit lock immediately.
    player.play().catch(e=>{
      if(player.src===url&&!player.hidden&&!busy&&e.name!=='AbortError')status(player.error?'Preview could not play. Try rendering again.':'Preview ready. Press Play in the monitor.');
    });
  }status((edit.original?'Original preview ready.':shared?'Edited shared timeline preview ready.':'Edited playback ready · proxy up to 640 px. Export uses your selected resolution.')+captionNote);}
  else{$('findings').replaceChildren();$('analysisInfo').textContent='';if(exportURL)URL.revokeObjectURL(exportURL);exportURL=resultURL;exportEdit=structuredClone(edit);const a=$('download');a.href=resultURL;a.download=sourceName.replace(/\.[^.]+$/,'')+(room.project().shortName?'.'+room.project().shortName:'.edited')+'.mp4';a.hidden=false;
    const bundle=$('downloadBundle');bundle.hidden=true;
    if(bundleURL){URL.revokeObjectURL(bundleURL);bundleURL='';}
    if(markdown?.trim()){
      exportStage('Packaging video and post.md');status('Packaging the video and post.md…');
      const response=await post('/export-package',{markdown});
      bundleURL=URL.createObjectURL(await response.blob());bundle.href=bundleURL;
      bundle.download=a.download.replace(/\.mp4$/i,'.zip');bundle.hidden=false;
      status('Video and post.md ready to download.'+captionNote);
    }else status('MP4 ready. Add publishing text in YouTube and export again to include post.md.'+captionNote);
  }
}
$('cancel').onclick=()=>{
  if(!operation || stopRequest)return;
  if(!$('importBar').hidden && !$('importFeedback').hidden)importStage('Stopping the import…');
  status('Stopping this operation…');$('cancel').textContent='Stopping…';$('cancel').disabled=true;
  stopRequest=request('/cancel',{method:'POST',body:'{}',signal:AbortSignal.timeout(30000)})
    .then(()=>'Operation cancelled.',e=>'Could not confirm the stop on your Mac. '+e.message);
  operation.abort();
  linked()?.cancel();
};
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
$('short').onclick=()=>{const at=Number($('position').value);$('framing').value='9:16 fill';$('trimIn').value=at;$('trimOut').value=Math.min(at+180,duration);updateTimeline();status('Vertical Short ready to preview.');};
let coverCapture,coverURL;
function clearCover(){
  coverCapture=null;if(coverURL)URL.revokeObjectURL(coverURL);coverURL='';
  $('coverImage').removeAttribute('src');$('coverStill').hidden=true;$('downloadCover').disabled=true;
}
$('coverMode').onchange=()=>{$('coverLayers').disabled=$('coverMode').value==='source';clearCover();};
$('coverLayers').onchange=clearCover;
$('thumbnail').onclick=()=>act(async()=>{
  clearCover();
  const edit=settings(),source=$('coverMode').value==='source',layers=!source&&$('coverLayers').checked;
  const at=source?edit.position:Math.max(edit.trimIn,Math.min(edit.position,(edit.trimOut||duration)-1/filmRate));
  let blob;
  if(source)blob=await(await post('/frame',{...edit,position:at})).blob();
  else if(linked()||layers&&edit.captions){
    await ensureFinishing();blob=await linked().frame(at-edit.trimIn,!layers);
  }else blob=await(await post('/layout-frame',{...edit,...room.renderFields(),position:at,finishBase:!layers})).blob();
  coverURL=URL.createObjectURL(blob);$('coverImage').src=coverURL;await $('coverImage').decode();
  coverCapture=blob;$('coverStill').hidden=false;$('downloadCover').disabled=false;
  $('coverDetails').textContent=timecode(at)+' · '+(source?'Source picture':layers?'Edited picture with layers':'Edited picture without layers');
  status('Thumbnail captured.');
});
$('downloadCover').onclick=()=>{if(coverCapture)saveFile(coverCapture,'thumbnail.jpg');};

$('postFile').onchange=()=>act(async()=>{const file=$('postFile').files[0];if(!file)return;const text=await file.text();
  if($('postText').value.trim()&&!confirm('Replace the current publishing document?'))return;
  internalDraft='';$('postText').value=text;const titles=await englishTitles(text);for(const key of ['hook','banner'])if(titles[key])$(key).value=titles[key];$('postOrigin').textContent='Imported '+file.name;status('Publishing document ready.');});
$('copyPost').onclick=()=>act(async()=>{if(!$('postText').value.trim())throw Error('Open or generate a publishing document first.');await navigator.clipboard.writeText($('postText').value);status('Publishing details copied.');});
$('postDraft').onclick=()=>act(async()=>{if($('postText').value.trim()&&!confirm('Replace the current publishing document with a generated draft?'))return;status('Drafting metadata on this Mac…');const d=await(await post('/post',{profile:$('profile').value})).json();internalDraft=d.markdown;$('postText').value=internalDraft;$('channelInfo').textContent='Based on '+d.which+' footage. '+(d.channel?.note || '')+' '+(d.channel?.videos || []).map(v=>v.title+' ('+v.views+' views)').join(' · ');$('postOrigin').textContent='Generated draft';status('Publishing draft ready to edit.');});
$('savePost').onclick=()=>{if(!$('postText').value.trim())return status('Write or generate a publishing draft first.');saveFile(new Blob([$('postText').value],{type:'text/markdown'}),'post.md');};
$('review').onclick=()=>act(async()=>{status('Reviewing the last exported MP4 with HEART…');const edit=settings();const review=await(await post('/review',{...edit,topic:$('topic').value || sourceName,seconds:(edit.trimOut||duration)-edit.trimIn})).json();$('feedback').textContent=review.text;status('HEART review ready.');});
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
      if(which==='source')return renderEdit('preview',{position:item.at,original:true});
      resetComparison();const player=$('player');$('surface').hidden=true;player.hidden=false;
      if(player.src!==exportURL){player.src=exportURL;await new Promise((ok,fail)=>{player.onloadedmetadata=ok;player.onerror=fail;});player.onloadedmetadata=player.onerror=null;}
      player.currentTime=item.at;await player.play();
    });
    if(which==='source' && /opening|suggested hook/i.test(item.title))button('Use as cold open',()=>room.coldOpen(item.at));
    if(item.changes){
      let approved='';
      button('Preview change',async()=>{
        const edit=settings();
        if(item.changes.trimIn!=null && (item.changes.trimIn<edit.trimIn || item.changes.trimIn+.1>Math.min(edit.trimOut||duration,duration)))throw Error('This suggestion is outside the current trim. Analyze the current edit again.');
        if(item.changes.smartCrop && edit.crop)throw Error('Clear the drawn crop to preview subject tracking.');
        await renderEdit('preview',{...edit,...item.changes,position:item.at+data.offset});
        approved=JSON.stringify([edit,assetRevision]);apply.disabled=false;
      });
      const apply=button('Apply change',async()=>{
        if(approved!==JSON.stringify([settings(),assetRevision]))throw Error('Edit settings changed. Preview this suggestion again.');
        for(const [key,value] of Object.entries(item.changes)){const input=$(key);if(!input)continue;if(typeof value==='boolean')input.checked=value;else input.value=value;}
        updateTimeline();apply.disabled=true;status('Change applied to your current edit.');
      });apply.disabled=true;
    }
    list.append(row);
  }
  status(data.items.length+' findings ready.');
});
const db=new Promise((resolve,reject)=>{
  const open=indexedDB.open('heart-studio-host');open.onupgradeneeded=()=>open.result.createObjectStore('pictures');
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
    b.onclick=()=>act(async()=>{await request('/file?'+new URLSearchParams({role:'host',ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file});currentHost=file;assetRevision++;resetComparison();$('hostName').textContent=file.name;await showFrame();status('Host selected: '+file.name);});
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
$('savePortable').onclick=()=>act(async()=>{
  status('Collecting project media…');
  if(linked())await syncTimeline();
  const doc=structuredClone(room.snapshot()),files=[];
  for(const [id,m] of Object.entries(doc.sequence.media)){
    if(id==='base'&&!$('includeOriginal').checked)continue;
    const r=await request('/project-media?asset='+encodeURIComponent(id)),ext=r.headers.get('x-media-extension');
    files.push(['media:'+id,new File([await r.blob()],m.ref?.name||m.name+'.'+ext,{lastModified:m.ref?.modified})]);
  }
  if(currentHost)files.push(['host',currentHost]);
  else if(doc.edit.useDefaultHost){
    const blob=await(await post('/finish-host',{defaultHost:true})).blob(),file=new File([blob],'Studio host.png',{type:blob.type});
    files.push(['host',file]);doc.attachments.host={name:file.name,size:file.size,modified:file.lastModified};doc.edit.useDefaultHost=false;
  }
  if(logoFile)files.push(['logo',logoFile]);
  if(currentMusic)files.push(['music',currentMusic]);
  if(faceControls.getPortrait())files.push(['portrait',faceControls.getPortrait()]);
  const finish=linked()?.portable();
  if(finish)files.push(...finish.files);
  saveFile(packStudio({doc,finish:finish?.data,preset:faceControls.getPreset()},files),'Studio.heartstudio');
  status('Portable project saved.');
});
$('openPortable').onchange=()=>act(async()=>{
  const archive=$('openPortable').files[0];$('openPortable').value='';if(!archive)return;
  const {project,files}=await unpackStudio(archive),doc=project.doc,base=files.get('media:base');
  if(base){
    const ext=base.name.split('.').pop().toLowerCase();
    const info=await(await request('/file?role=source&ext='+encodeURIComponent(ext),{method:'POST',body:base})).json();
    await installSource(info,doc.sourceName,base,false);
  }else if(!loaded||room.project().media.base.name!==doc.sourceName)throw Error('Import the original '+doc.sourceName+' first, then reopen this project.');
  stopDraft();await room.restoreMedia(doc,files);faceControls.restore(files.get('portrait'),project.preset);
  if(project.finish){
    await ensureFinishing();await linked().restorePortable(project.finish,files);sharedFields();
  }
  status('Portable project restored.');
});
async function ensureFinishing(){
  await syncTimeline();if(linked())return;
  if(!$('finishFrame').getAttribute('src'))$('finishFrame').src='./finishing.html?v=preview22';
  const limit=Date.now()+120000;
  while(!linked()){
    operation?.signal.throwIfAborted();
    if(!$('finishFrame').getAttribute('src'))throw Error($('status').textContent);
    if(Date.now()>limit){finishingKey='';$('finishFrame').removeAttribute('src');throw Error('Finishing timeline did not open.');}
    await new Promise(ok=>setTimeout(ok,100));
  }
}
$('saveEdit').onclick=()=>saveFile(new Blob([JSON.stringify(room.snapshot(),null,2)],{type:'application/json'}),'Studio.heartedit');
$('loadEdit').onchange=()=>act(async()=>{
  const file=$('loadEdit').files[0];if(!file)return;
  const doc=JSON.parse(await file.text());if(doc.version===2){await room.restore(doc);status('Sequence project restored.');return;}if(doc.version!==1 || !doc.edit)throw Error('Choose a web Studio project.');
  if((doc.edit.focusOverrides?.length||0)>48)throw Error('This project exceeds the 48 tracking-correction limit.');
  await post('/clear-assets',{});currentHost=null;currentMusic=null;assetRevision++;
  $('music').value='';$('host').value='';$('hostName').textContent='';
  await room.legacy(doc.edit);status('Edit settings loaded. Check the selected source, host and music before exporting.');
});
async function applyBrand(preset){
  if(!preset)throw Error('Save branding for this channel first.');
  if(preset.host){
    const file=preset.host;
    await request('/file?'+new URLSearchParams({role:'host',ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file});
  }else await post('/clear',{role:'host'});
  currentHost=preset.host;assetRevision++;$('host').value='';$('hostName').textContent=currentHost?.name||'';
  fillControls(preset.fields);await showFrame();showTracks();
}
async function brandStore(channel,preset){
  const database=await db;
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('pictures',preset?'readwrite':'readonly'),store=tx.objectStore('pictures');
    const key='brand:'+channel,op=preset?store.put(preset,key):store.get(key);
    tx.oncomplete=()=>resolve(op.result);
    tx.onerror=tx.onabort=()=>reject(tx.error||Error('Browser could not store this channel preset.'));
  });
}
$('saveBrand').onclick=()=>act(async()=>{
  await brandStore($('brandChannel').value,{fields:brandSettings(settings()),host:currentHost});
  status('Channel branding saved in this browser.');
});
$('applyBrand').onclick=()=>act(async()=>{
  await applyBrand(await brandStore($('brandChannel').value));$('profile').value=$('brandChannel').value;
  status('Channel branding applied.');
});
$('reuseBrand').onclick=()=>act(async()=>{await applyBrand(previousBrand);status('Previous branding applied.');});
$('controls').addEventListener('input',()=>{resetComparison();showTracks();});
$('controls').addEventListener('click',event=>{
  if(event.target.closest('[data-clear],#applyArea')){resetComparison();showTracks();}
});
$('compare').onclick=()=>act(async()=>{
  const player=$('player');
  if(!compareState){
    const edit=settings(),end=Math.min(edit.trimOut||duration,duration);
    const at=Math.min(Math.max(edit.position,edit.trimIn),Math.max(edit.trimIn,end-.1));
    $('position').value=at;updateTimeline();
    await showFrame(at,true);
    await renderEdit('preview',{...edit,position:at},false);
    if(player.readyState<2)await new Promise((resolve,reject)=>{
      function cleanup(){player.removeEventListener('loadeddata',ready);player.removeEventListener('error',failed);}
      function ready(){cleanup();resolve();}
      function failed(){cleanup();reject(Error('The edited frame could not be decoded.'));}
      player.addEventListener('loadeddata',ready);player.addEventListener('error',failed);
      if(player.error)failed();
    });
    player.pause();compareState={original:false};
  }else compareState.original=!compareState.original;
  player.pause();player.currentTime=0;
  player.controls=false;player.hidden=compareState.original;$('surface').hidden=!compareState.original;
  if(compareState.original)fit();
  $('compare').textContent=compareState.original?'Show edited frame':'Show original frame';
  status((compareState.original?'Original':'Edited')+' frame at '+timecode(Number($('position').value))+'.');
});
room=cutRoom({ephemeralPost:()=>internalDraft,$,act,post,request,status,settings,saveFile,
  setRemoval(start,end){$('removalStart').value=start;$('removalEnd').value=end;removalApplied=!!regions.removal;},
  seek:async at=>{$('position').value=at;await showFrame(at);},
  draftMeter:()=>renderEdit('mix-check',settings(),false),
  restoreControls(edit){
    stopDraft();
    brandLogo=logoFile&&edit.brandLogo?{...edit.brandLogo,aspect:logoImage.width/logoImage.height}:null;brandLogoFields();
    fillControls(restoreEdit({...edit,postText:edit.postText??internalDraft}));focusOverrides=edit.focusOverrides||[];regions={};
    for(const k of ['crop','removal'])if(edit[k])regions[k]=edit[k];
    removalApplied=edit.removalEnabled===true;
  },
  attachments:()=>({host:currentHost,music:currentMusic,logo:logoFile}),
  async relinkAttachment(role,file){
    if(file)await request('/file?'+new URLSearchParams({role,ext:file.name.split('.').pop().toLowerCase()}),{method:'POST',body:file});
    else await post('/clear',{role});
    if(role==='logo'){logoFile=file;logoImage?.close();logoImage=file?await createImageBitmap(file):null;logoRevision++;return;}
    $(role).value='';
    if(role==='host'){currentHost=file;$('hostName').textContent=file?.name||'';}else currentMusic=file;
    assetRevision++;
  },
  async refresh(info,at,resetTrim){
    duration=info.duration;assetRevision++;previewCache.clear();$('findings').replaceChildren();$('analysisInfo').textContent='';
    if(resetTrim){$('trimIn').value=0;$('trimOut').value=0;}
    $('position').max=Math.max(0,duration-.1);$('position').value=Math.max(0,at);
    $('duration').textContent=timecode(duration);$('mediaInfo').textContent=info.width+' × '+info.height+' px · '+timecode(duration);
    await showFrame();startFilmstrip(info);
  },
  preview:at=>renderEdit('preview',{...settings(),position:at})
});
let autosaveTimer;
$('controls').addEventListener('input',()=>{clearTimeout(autosaveTimer);autosaveTimer=setTimeout(()=>{if(!busy && loaded)room.record();},600);});
$('controls').addEventListener('change',()=>{if(!busy && loaded)room.record();});
const shorts=shortsTab({$,act,post,status,room,
  async importVideo(link){
    const info=await(await post('/import-link',{link})).json();
    await installSource(info,info.name,null,false);
  },
  async remember(){
    const doc=structuredClone(room.snapshot());
    if(linked())await syncTimeline();
    return {doc,finish:linked()?.portable()};
  },
  async open({doc,finish,generate=false,refreshFrame=false}){
    stopDraft();clearCover();editedTitleFields.clear();
    if(linked())await linked().flush();
    $('finishFrame').removeAttribute('src');linkReady=false;finishingData=null;finishingKey='';baseKey=bedKey='';baseVideo=bedFile=null;brandLogoFields();
    await room.restore(doc);
    const bundle=$('downloadBundle');bundle.hidden=true;$('download').hidden=true;
    exportEdit=null;await post('/clear-short-export',{});
    $('titleChoices').replaceChildren();suggestedPairs=[];internalDraft='';
    $('postOrigin').textContent=$('postText').value?'Publishing details for this edit.':'No publishing draft for this edit yet.';
    $('titleNote').textContent='';
    if(generate){$('titleNote').textContent='Preparing suggestions from the selected Short…';void backgroundTitles(titleGeneration,'');}
    if(finish){await ensureFinishing();await linked().restorePortable(finish.data,new Map(finish.files));
      if(refreshFrame){finishingKey='';await syncTimeline();}
      sharedFields();}
  }
});
const commentary=commentaryTab({$,act,post,request,saveFile,async open(file){
  const info=await(await request('/file?role=source&ext=mp4',{method:'POST',body:file})).json();
  await installSource(info,file.name,file,false);
  document.querySelector('nav [data-tool="Picture"]').click();
  status('Combined commentary opened in the editor.');
}});
const story=scriptTab({$,act,post,saveFile,
  async importReference(link,file){
    const publicSource=takePublic('referencePublic');
    if(!file)return (await post('/import-link',{link,reference:true,publicSource})).json();
    const ext=file.name.split('.').pop().toLowerCase();
    const response=await request('/file?role=source&reference=1&public='+(publicSource?'1':'0')+'&ext='+encodeURIComponent(ext),{method:'POST',body:file});
    return {...await response.json(),name:file.name};
  },
  async openCuts(parts,reference){
    if(loaded&&!confirm('Replace the current edit with the original ranges in this script? Save your project first.'))return;
    if(reference){
      const info=await(await post('/script-use',{referenceId:reference.id})).json();
      await installSource(info,reference.name,reference.file||null,false);
    }
    await room.openEvidence(parts);
    document.querySelector('nav [data-tool="Sequence"]').click();
    status('Original footage opened. Review each shot and add your own narration or presenter separately.');
  },
  async assemble(files,progress){
  if(loaded&&!confirm('Replace the current timeline with these parts? Save any edits first.'))return;
  const first=files[0];
  progress('Importing part 1…');
  const info=await (await request('/file?role=source&ext='+encodeURIComponent(first.name.split('.').pop().toLowerCase()),{method:'POST',body:first})).json();
  await installSource(info,first.name,first,false);
  await room.appendParts(files.slice(1),progress);
  document.querySelector('nav [data-tool="Sequence"]').click();
  const message=files.length+' parts joined · '+duration.toFixed(1)+' seconds. Trim or reorder shots in Sequence.';
  status(message);
  return message;
}});
const faceControls=faceTab({$,act,post,request,room,status});
lock(false);
const privateStudio=api===location.origin && location.protocol==='https:';
const heartLink=document.querySelector('a[href="http://127.0.0.1:8899/"]');
if(privateStudio)heartLink.href='https://'+location.hostname+':8443/';
$('retryMac').onclick=()=>location.reload();
$('connectForm').onsubmit=e=>{
  e.preventDefault();
  const field=$('macURL');
  let url;
  try{url=new URL(field.value);}catch{}
  if(url?.protocol==='https:' && url.hostname.endsWith('.ts.net') && url.port==='9443' && !url.username && !url.password){
    try{localStorage.setItem('studioMac',url.origin);}catch{}
    location.assign(url.origin+'/');
  }else{field.setCustomValidity('Use the private HTTPS Studio link ending in .ts.net:9443/');field.reportValidity();}
};
$('macURL').oninput=e=>e.target.setCustomValidity('');
try{const connected=await(await post('/session',{})).json();
if(connected.mobileURL&&!privateStudio){
  $('phoneURL').href=$('phoneURL').textContent=connected.mobileURL;
  $('phoneAccess').hidden=false;
}
session=connected.id;macFonts=connected.fonts||[];for(const role of ['hook','banner'])fontOptions($(role+'Font'),macFonts,true);status('Connected to your Mac.');lock(false);}
catch{
  status('Mac disconnected. Check the connection above to enable imports.');
  $('connectMac').hidden=false;
  $('connectForm').hidden=privateStudio;
  try{$('macURL').value=localStorage.getItem('studioMac')||'';}catch{}
  $('localEditor').hidden=location.origin===api||matchMedia('(pointer:coarse)').matches;
}

let finishingData,finishingKey,linkReady=false,baseKey='',baseVideo,bedKey='',bedFile;
function linked(){return linkReady ? $('finishFrame').contentWindow?.studioTimeline : null;}
$('finishDialog').addEventListener('cancel',e=>{e.preventDefault();$('finishFrame').contentWindow?.postMessage({type:'finish-leave'},location.origin)});
$('phoneReview').onclick=()=>act(async()=>{await ensureFinishing();$('finishDialog').showModal();linked().showPhone();});
$('finish').onclick=()=>act(async()=>{
  await syncTimeline();$('finishDialog').showModal();
  if(!$('finishFrame').getAttribute('src'))$('finishFrame').src='./finishing.html?v=preview22';
});
async function syncTimeline(){
  const snapshot=settings();delete snapshot.position;
  const key=JSON.stringify([assetRevision,logoRevision,snapshot,room.project()]);
  if(key===finishingKey)return;
  const titles=[],visuals=[],shots=[];let video=null,music=null;
  if(loaded){
    const edit=settings(),end=edit.trimOut||duration,proj=room.project();
    for(const cue of titleSequence(edit,duration,proj.layers)){
      const key=cue.kind,r=proj.layers[key];
      const name=cue.index?key+' '+(cue.index+1):key;
      titles.push({name,words:cue.text,transition:cue.transition,enter:cue.enter,exit:cue.exit,
        font:titleFace(edit[key+'Font'],key),bold:edit[key+'Bold'],italic:edit[key+'Italic'],fill:edit[key+'Color'],
        rotation:r?.rotation||0,at:cue.from-edit.trimIn,length:cue.until-cue.from,size:(key==='hook'?6.5:5.2)*edit[key+'Scale'],
        x:edit[key+'X']>=0?edit[key+'X']:r?.x??.5,y:edit[key+'Y']>=0?edit[key+'Y']:r?.y??(key==='banner'&&edit.bannerLow?.72:.14)});
    }
    let cues=room.renderFields().editedCues;
    if(edit.captions&&!cues)cues=(await (await post('/finish-cues',edit)).json()).cues;
    if(edit.captions&&cues)for(const c of cues){
      const from=Math.max(edit.trimIn,c.at),to=Math.min(end,c.end);
      if(to>from)titles.push({name:'Caption',cueKey:c.at.toFixed(4),preset:edit.captionPreset,highlights:c.highlights||[],cueOffset:from-c.at,words:[c.text,c.translation].filter(Boolean).join('\n'),at:from-edit.trimIn,length:to-from,size:5,y:edit.captionPosition==='high'?.16:edit.captionPosition==='middle'?.5:.8});
    }
    let cursor=0;
    for(const [i,shot] of proj.shots.entries()){
      const stop=cursor+seconds(shot),from=Math.max(cursor,edit.trimIn),to=Math.min(stop,end);
      if(to>from)shots.push({link:'shot:'+(shot.linkId||i),name:proj.media[shot.asset]?.name||'Shot '+(i+1),at:from-edit.trimIn,offset:from-edit.trimIn,length:to-from,role:'Voice'});
      cursor=stop;
    }
    const picture={};
    for(const k of ['framing','resolution','grade','sharpen','crop','removal','removalEnabled','removalStart','removalEnd','aiFill','smartCrop','focusOverrides','mute','replaceMusic','muteVoice','trimIn','trimOut'])picture[k]=edit[k];
    const signature=JSON.stringify([sourceName,proj.shots,picture,!!currentMusic]);
    if(baseKey!==signature||!baseVideo){
      baseVideo=await renderEdit('preview',{...edit,captions:false,finishBase:true,fullTimeline:true,position:edit.trimIn},false);
      baseKey=signature;
    }
    video=baseVideo;
    if(currentMusic){
      const signature=JSON.stringify([assetRevision,edit.trimIn,end,edit.duckMusic,edit.mute,edit.replaceMusic,edit.musicVolume,proj.shots]);
      if(bedKey!==signature){
        const clip=await renderEdit('preview',{...edit,captions:false,finishBed:true,fullTimeline:true,position:edit.trimIn},false);
        const response=await request('/finish-audio',{method:'POST',body:clip});
        if(response.status===204)throw Error('Music layer has no audio.');
        bedFile=await response.blob();bedKey=signature;
      }
      music=bedFile;
    }
    function visual(key,name,from,to,fields){
      const r=room.resolvedLayers()[key],start=Math.max(edit.trimIn,r?.start??from),stop=Math.min(end,r?.end??to);
      if(stop>start)visuals.push({link:key,name,at:start-edit.trimIn,length:stop-start,...fields,...(r?{x:r.x,y:r.y,rotation:r.rotation||0}:{})});
    }
    if(currentHost||edit.useDefaultHost){
      const blob=currentHost||await(await post('/finish-host',{defaultHost:true})).blob();
      visual('host','Host',edit.trimIn,end,{file:blob,assetKey:'host:'+assetRevision,shape:'host',gain:0,x:edit.hostSide==='right'?.96:.04,y:.93});
    }
    if(brandLogo&&logoFile)visual('brandLogo',logoFile.name,brandLogo.from??edit.trimIn,brandLogo.until??end,{...brandLogo,file:logoFile,assetKey:'brandLogo:'+logoRevision});
    if(edit.watermark.trim())visual('watermark','Watermark',edit.trimIn,end,{words:edit.watermark,size:4.2,x:.87,y:.93,opacity:edit.watermarkOpacity,stroke:0,shadow:0});
    for(const span of overlaySpans(edit,duration)){
      const sticker=span.label==='Subscribe sticker',badge=span.label==='Closing badge';if(!sticker&&!badge)continue;
      visual(sticker?'sticker':'badge',span.label,span.start,span.end,{shape:sticker?'sticker':'badge',brandScale:(sticker?edit.stickerSize:edit.badgeSize)/100,x:.5,y:sticker?.26:.772});
    }
  }
  const base=loaded&&room.project().media.base;
  const owner=base?JSON.stringify([base.name,base.duration,base.ref?.size]):'';
  const data={type:'finish-open',owner,fonts:macFonts,video,baseKey,shots,music,bedKey,visuals,titles,markdown:$('postText').value,name:sourceName||'Untitled edit'};
  if(linked())await linked().update(data);else finishingData=data;
  finishingKey=key;
}
function sharedFields(){
  brandLogoFields();
  const menu=$('sharedSelect'),api=linked();if(!api)return;
  const rows=api.list(),selected=menu.value;
  menu.replaceChildren(...rows.map(l=>new Option(l.name,l.id)));if(rows.some(l=>l.id===selected))menu.value=selected;
  const l=rows.find(l=>l.id===menu.value);if(!l)return;
  for(const k of ['at','length','x','y','gain','words'])$('shared'+k[0].toUpperCase()+k.slice(1)).value=l[k]??'';
  $('sharedWords').disabled=l.kind!=='text'||!!l.shape;$('sharedGain').disabled=!['video','audio'].includes(l.kind);
}
const logoProps={X:'x',Y:'y',Scale:'scale',Opacity:'opacity'};
const savedLogos=new Map();
function rememberPlacement(record){
  if(record.placement)localStorage.setItem('studio.mark.position:'+record.id,JSON.stringify(record.placement));
}
async function saveToFolder(file,placement){
  const response=await request('/watermarks?'+new URLSearchParams({name:file.name}),{method:'POST',body:file});
  const {name}=await response.json();
  const record={id:name,file:new File([file],name,{type:'image/png'}),normalized:true,placement};
  savedLogos.set(name,record);
  if(placement)rememberPlacement(record);
  return record;
}
async function folderRecord(id){
  const record=savedLogos.get(id);
  if(!record||record.file)return record;
  const source=await (await request('/watermarks?'+new URLSearchParams({name:id}))).blob();
  const file=await logoWatermark(new File([source],id,{type:source.type}),false);
  record.file=new File([file],id.replace(/\.[^.]+$/,'.png'),{type:'image/png'});
  return record;
}
async function showLogoSample(){
  const sample=$('logoSample'),id=$('savedLogo').value;
  sample.hidden=true;
  if(sample.src)URL.revokeObjectURL(sample.src);
  if(!id)return;
  try{
    const record=await folderRecord(id);
    if($('savedLogo').value!==id)return;
    sample.src=URL.createObjectURL(record.file);sample.hidden=false;
  }catch(e){$('logoMessage').textContent=e.message;}
}
$('savedLogo').onchange=showLogoSample;
function logoMenu(selected){
  const menu=$('savedLogo');
  menu.replaceChildren(...[...savedLogos.keys()].map(name=>new Option(name,name)));
  if(savedLogos.has(selected))menu.value=selected;
  $('logoApply').disabled=!savedLogos.size;void showLogoSample();
}
async function refreshLogos(){
  const selected=$('savedLogo').value;
  const {names}=await (await request('/watermarks')).json();
  savedLogos.clear();
  for(const id of names){
    let placement;
    try{placement=JSON.parse(localStorage.getItem('studio.mark.position:'+id)||'null');}catch{}
    savedLogos.set(id,{id,placement});
  }
  logoMenu(selected);
}
async function migrateLogos(){
  const legacy=new Map();
  try{
    const database=await db;
    const records=await new Promise((ok,no)=>{
      const req=database.transaction('pictures').objectStore('pictures').getAll(IDBKeyRange.bound('logo:','logo:￿'));
      req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);
    });
    for(const record of records)legacy.set(record.id,record);
  }catch{}
  try{
    for(const key of Object.keys(localStorage).filter(key=>key.startsWith('heart-studio.logo.'))){
      const {id,name,placement,data}=JSON.parse(localStorage.getItem(key));
      const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));
      legacy.set(id,{id,placement,file:new File([bytes],name,{type:'image/png'})});
    }
  }catch{}
  for(const record of legacy.values()){
    const key='studio.mark.migrated:'+record.id;
    if(localStorage.getItem(key))continue;
    const file=await logoWatermark(record.file,false);
    const stored=await saveToFolder(new File([file],record.file.name,{type:'image/png'}),record.placement);
    localStorage.setItem(key,stored.id);
  }
}
const logosReady=session?migrateLogos().catch(e=>{$('logoMessage').textContent='Logo migration failed. '+e.message;})
  .then(refreshLogos).catch(e=>{$('logoMessage').textContent=e.message;}):Promise.resolve();
$('refreshLogos').onclick=()=>act(async()=>{await logosReady;await refreshLogos();$('logoMessage').textContent=savedLogos.size+' saved logos in the watermarks folder.';});
function brandLogoFields(){
  const l=brandLogo||linked()?.logoInfo?.();
  $('logoPlacement').disabled=!l;
  $('logoActive').textContent=l?'On this edit · '+l.name:'No logo on this edit.';
  if(!l){$('logoHandle').hidden=true;return;}
  for(const [suffix,key] of Object.entries(logoProps)){
    const percent=Math.round(l[key]*100);
    $('logo'+suffix).value=percent;$('logo'+suffix+'Value').value=percent+'%';
  }
}
function clearLogoProgress(){
  $('logoProgress').hidden=true;$('logoPercent').textContent='';
}
function logoProgress(value,message){
  $('logoProgress').hidden=false;$('logoProgress').value=value;
  $('logoPercent').textContent=value+'%';$('logoMessage').textContent=message;
}
function drawBrandLogo(info){
  const canvas=$('logoLive'),frame=$('frame');
  const ratio=Math.min(1,1280/Math.max(frame.naturalWidth,frame.naturalHeight));
  const width=Math.round(frame.naturalWidth*ratio),height=Math.round(frame.naturalHeight*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const context=canvas.getContext('2d');
  context.clearRect(0,0,width,height);
  const scale=info.scale*Math.min(canvas.width/logoImage.width,canvas.height/logoImage.height);
  const w=logoImage.width*scale,h=logoImage.height*scale;
  context.globalAlpha=info.opacity;
  context.drawImage(logoImage,canvas.width*info.x-w/2,canvas.height*info.y-h/2,w,h);
  canvas.hidden=false;
}
async function applyBrandLogo(record){
  logoProgress(40,'Reading saved logo…');
  const image=await createImageBitmap(record.file);
  logoProgress(60,'Adding logo to the video…');
  try{await request('/file?role=logo&ext=png',{method:'POST',body:record.file});}
  catch(e){image.close();throw e;}
  linked()?.removeLogo?.();
  logoImage?.close();logoImage=image;logoFile=record.file;
  brandLogo={from:brandLogo?.from,until:brandLogo?.until,name:record.file.name,libraryId:record.id,aspect:image.width/image.height,x:.88,y:.9,scale:.16,opacity:.34,...record.placement};
  logoRevision++;mode='';sharedFields();
  logoProgress(80,'Rendering the edited frame…');
  await showFrame();
  clearLogoProgress();
}
async function saveSelectedLogo(){
  const original=$('logoFile').files[0];if(!original)return;
  const message=$('logoMessage'),retry=$('logoRetry');
  retry.hidden=false;
  if(busy){message.textContent='Studio is busy. Retry the selected logo when the current operation finishes.';return;}
  await act(async()=>{
    let saved=false;
    try{
      logoProgress(5,'Converting '+original.name+'…');
      await logosReady;
      const file=await logoWatermark(original,$('logoClear').checked);
      logoProgress(25,'Saving to the watermarks folder…');
      const record=await saveToFolder(file);
      try{record.placement=JSON.parse(localStorage.getItem('studio.mark.position:'+record.id)||'null');}catch{}
      saved=true;logoMenu(record.id);$('logoFile').value='';retry.hidden=true;
      message.textContent='Logo saved. Preparing the preview…';
      await applyBrandLogo(record);message.textContent='Logo saved. Drag it on the preview or pull its corner to resize.';
    }catch(e){clearLogoProgress();message.textContent=(saved?'Logo saved. Click Use saved logo to retry the preview. ':'Logo could not be saved. ')+e.message;}
  });
}
$('logoFile').onchange=saveSelectedLogo;$('logoRetry').onclick=saveSelectedLogo;
$('logoApply').onclick=()=>act(async()=>{
  try{const record=await folderRecord($('savedLogo').value);if(!record)return;await applyBrandLogo(record);$('logoMessage').textContent='Saved logo added to this edit.';}
  catch(e){clearLogoProgress();$('logoMessage').textContent='Could not apply saved logo: '+e.message;}
});
async function commitLogoPlacement(fields){
  const api=linked(),l=brandLogo||api?.logoInfo();if(!l)return;
  if(brandLogo)Object.assign(brandLogo,fields);else api.edit(l.id,fields);sharedFields();
  const record=savedLogos.get(l.libraryId);
  try{
    if(record){const info=brandLogo||api.logoInfo();record.placement=Object.fromEntries(Object.values(logoProps).map(k=>[k,info[k]]));rememberPlacement(record);}
    $('logoMessage').textContent=record?'Placement saved for this logo.':'Placement updated for this edit.';
  }catch(e){$('logoMessage').textContent='Placement applied to this edit, but saving for reuse failed: '+e.message;}
  await showFrame();
}
function paintLogoHandle(l){
  const box=$('logoHandle'),r=surface.getBoundingClientRect();
  box.hidden=!l||$('panel-Brand').hidden||!r.width||!r.height||mode!=='';if(box.hidden)return;
  const ratio=r.width/r.height,aspect=l.aspect||1;
  Object.assign(box.style,{left:l.x*100+'%',top:l.y*100+'%',width:100*l.scale*Math.min(1,aspect/ratio)+'%',height:100*l.scale*Math.min(1,ratio/aspect)+'%',transform:'translate(-50%,-50%) rotate('+(l.rotation||0)+'deg)'});
}
$('logoPlace').onclick=()=>act(async()=>{
  mode='';
  if(brandLogo)$('position').value=Math.max(settings().trimIn,brandLogo.from??0);
  await showFrame();surface.scrollIntoView({block:'nearest'});
});
$('logoHandle').onpointerdown=e=>{
  if(busy||e.button!==0||!e.isPrimary)return;
  const api=linked(),l=brandLogo||api?.logoInfo();if(!l)return;
  e.stopPropagation();e.preventDefault();
  const box=$('logoHandle'),r=surface.getBoundingClientRect(),canvas=$('logoLive'),resize=e.target===$('logoGrip');
  const cx=r.left+l.x*r.width,cy=r.top+l.y*r.height,initial=Math.max(1,Math.hypot(e.clientX-cx,e.clientY-cy));
  if(api){
    canvas.width=Math.max(1,Math.round(r.width*devicePixelRatio));
    canvas.height=Math.max(1,Math.round(r.height*devicePixelRatio));
  }
  let fields={},paintRequest;
  const move=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    fields=resize?{scale:clamp(l.scale*Math.hypot(ev.clientX-cx,ev.clientY-cy)/initial,.05,4)}:
      {x:clamp(l.x+(ev.clientX-e.clientX)/r.width,0,1),y:clamp(l.y+(ev.clientY-e.clientY)/r.height,0,1)};
    if(paintRequest)return;
    paintRequest=requestAnimationFrame(()=>{
      paintRequest=null;
      if(brandLogo&&!api)drawBrandLogo({...l,...fields});
      else api.drawLogoPlacement(canvas,brandLogo?api.list().find(row=>row.name===brandLogo.name)?.id:l.id,fields);
      canvas.hidden=false;paintLogoHandle({...l,...fields});
    });
  };
  function end(ev){
    if(ev.pointerId!==e.pointerId)return;
    window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",end);window.removeEventListener("pointercancel",end);
    cancelAnimationFrame(paintRequest);
    canvas.hidden=true;if(brandLogo&&!api)drawBrandLogo(l);paintLogoHandle(l);
    if(ev.type==='pointerup'&&Object.keys(fields).length)act(()=>commitLogoPlacement(fields));
  }
  window.addEventListener("pointermove",move);window.addEventListener("pointerup",end);window.addEventListener("pointercancel",end);
};
for(const [suffix,key] of Object.entries(logoProps)){
  const input=$('logo'+suffix);
  input.oninput=()=>{$('logo'+suffix+'Value').value=input.value+'%';};
  input.onchange=()=>act(()=>commitLogoPlacement({[key]:Number(input.value)/100}));
}
$('logoRemove').onclick=()=>act(async()=>{
  if(brandLogo){await post('/clear',{role:'logo'});brandLogo=null;logoFile=null;logoImage?.close();logoImage=null;logoRevision++;}
  else linked()?.removeLogo();
  $('logoProgress').hidden=true;$('logoPercent').textContent='';$('logoMessage').textContent='Logo removed from this edit.';sharedFields();await showFrame();status('Logo removed from this edit. It is still saved in Brand.');
});
$('sharedSelect').onchange=sharedFields;
$('loadShared').onclick=()=>act(async()=>{
  await syncTimeline();
  if(!linked()&&!$('finishFrame').getAttribute('src'))$('finishFrame').src='./finishing.html?v=preview22';
  if(linked())sharedFields();
});
$('applyShared').onclick=()=>act(async()=>{
  const api=linked();if(!api)throw Error('Load the shared timeline first.');
  const fields={};for(const k of ['at','length','x','y','gain','words']){
    const el=$('shared'+k[0].toUpperCase()+k.slice(1));if(!el.disabled)fields[k]=k==='words'?el.value:Number(el.value);
  }
  api.edit($('sharedSelect').value,fields);await importFinishingChanges();
});
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('finishFrame').contentWindow)return;
  if(e.data.type==='finish-error'){finishingKey='';linkReady=false;$('finishFrame').removeAttribute('src');status(e.data.message);}
  if(e.data.type==='finish-ready'&&finishingData){e.source.postMessage(finishingData,e.origin);finishingData=null;}
  if(e.data.type==='finish-linked'){linkReady=true;sharedFields();status('Shared timeline ready.');}
  if(e.data.type==='finish-close'){
    $('finishDialog').close();
    if(loaded)act(importFinishingChanges);
  }
});
async function importFinishingChanges(){
      for(const change of linked()?.mainEdits()||[]){
        const key=change.key,title=['hook','banner'].includes(key);
        if(change.removed){
          if(title)$(key+'Enabled').checked=false;
          if(key==='watermark')$('watermark').value='';
          if(key==='host'){$('useDefaultHost').checked=false;currentHost=null;await post('/clear',{role:'host'});}
          if(key==='sticker'||key==='badge'){const other=key==='badge'?'sticker':'badge',style=$('subscribeStyle').value;
            $('subscribeStyle').value=style==='both'?(other==='badge'?'copyshort':'sticker'):'off';}
          continue;
        }
        if(['at','length','x','y','rotation'].some(k=>k in change)){
          const r=change.range,trim=settings().trimIn,a=r.at+trim,b=Math.min(duration,a+r.length);
          if(b>a)room.range(key,a,b,r.x,r.y,r.rotation);
        }
        if(change.words!==undefined)$(key).value=change.words;
        if(title){
          if(change.fill)$(key+'Color').value=change.fill;
          if(change.font&&[...$(key+'Font').options].some(o=>o.value===change.font))$(key+'Font').value=change.font;
          if(change.size)$(key+'Scale').value=change.size/(key==='hook'?6.5:5.2);
          for(const prop of ['bold','italic'])if(prop in change)$(key+prop[0].toUpperCase()+prop.slice(1)).checked=change[prop];
        }
        if(key==='watermark'&&'opacity' in change)$('watermarkOpacity').value=change.opacity;
      }
      room.record();await showFrame();sharedFields();
}

for(const id of ['grade','sharpen','resolution','framing','smartCrop']){
  $(id).addEventListener('change',()=>act(async()=>{
    const player=$('player');
    if(player.hidden){await showFrame();}
    else{
      const resume=!player.paused,at=(Number(player.dataset.start)||0)+player.currentTime;player.pause();
      $('position').value=at;await renderEdit('preview',settings(),true,resume);
    }
    status('Picture applied · '+$('grade').value+' · '+$('resolution').value+($('sharpen').checked?' · sharpened':''));
  }));
}
for(const id of ['hostSide','useDefaultHost','subscribeStyle','hookFont','bannerFont','hookBold','hookItalic','hookColor','bannerBold','bannerItalic','bannerColor']){
  $(id).addEventListener('change',()=>act(async()=>{await showFrame();if(id==='grade'){status($('grade').value==='Original'?'Whole-video filter cleared.':$('grade').value+' applied to the entire video.');return;}status('Picture and overlays applied · '+$('resolution').value+' resolution'+($('sharpen').checked?' · sharpened':''));}));
}
$('saveLayer').addEventListener('click',()=>setTimeout(()=>{if(!busy)act(()=>showFrame());},0));
$('placeLayer').onclick=()=>act(async()=>{
  const name=$('layerName').value;
  if(name==='removal')throw Error('Draw the removal region in Brand on the source frame.');
  room.showLayer();
  const start=Number($('layerStart').value),end=Number($('layerEnd').value);
  if(end<=start)throw Error('Choose a visible layer interval first.');
  const at=start+Math.min((end-start)/2,0.85);$('position').value=at;
  await showFrame(at);
  const box=$('layerHandle'),surface=$('surface');
  function paint(){box.style.left=(100*Number($('layerX').value))+'%';box.style.top=(100*Number($('layerY').value))+'%';box.style.transform='translate(-50%,-50%) rotate('+$('layerRotation').value+'deg)';}
  $('layerLabel').textContent=$('layerName').selectedOptions[0].textContent;box.hidden=false;paint();
  box.onpointerdown=e=>{
    e.preventDefault();e.stopPropagation();box.setPointerCapture(e.pointerId);
    const rect=surface.getBoundingClientRect(),x=Number($('layerX').value),y=Number($('layerY').value),angle=Number($('layerRotation').value),turn=e.target===$('turnLayer');
    const direction=ev=>Math.atan2(ev.clientY-rect.top-y*rect.height,ev.clientX-rect.left-x*rect.width)*180/Math.PI;
    const initial=direction(e);
    const move=ev=>{if(turn)$('layerRotation').value=Math.round((angle+direction(ev)-initial+540)%360-180);else{
      $('layerX').value=Math.max(0,Math.min(1,x+(ev.clientX-e.clientX)/rect.width));$('layerY').value=Math.max(0,Math.min(1,y+(ev.clientY-e.clientY)/rect.height));}paint()};
    const done=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',done);window.removeEventListener('pointercancel',done);act(async()=>{
      room.range(name,start,end,Number($('layerX').value),Number($('layerY').value),Number($('layerRotation').value));
      await showFrame(at);box.hidden=false;paint();
    })};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',done);window.addEventListener('pointercancel',done);
  };
  status('Drag the label to move the overlay. Drag ↻ to rotate it.');
});
