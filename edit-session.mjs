// Defaults for version 1 web projects, including options added after their release.
const defaults={
  hookFont:"Classic",bannerFont:"Classic",hookBold:true,bannerBold:true,hookItalic:false,bannerItalic:false,hookColor:"#ffffff",bannerColor:"#ffffff",
  hook:'',banner:'',watermark:'',grade:'Original',framing:'Original',resolution:'Source',
  captionEngine:'auto',captionPreset:'classic',captionPosition:'low',hostSide:'left',subscribeStyle:'off',stickerSize:100,badgeSize:100,
  trimIn:0,trimOut:0,hookSeconds:3,removalStart:0,removalEnd:0,musicVolume:.35,position:0,
  mute:false,replaceMusic:false,sharpen:false,aiFill:false,captions:false,muteVoice:false,
  smartCrop:false,duckMusic:false,bannerLow:false,watermarkOpacity:.32,removalEnabled:false,
  useDefaultHost:false,hookEnabled:true,bannerEnabled:true,hookScale:1,bannerScale:1,hookX:-1,hookY:-1,bannerX:-1,bannerY:-1,
  extraHooks:[],extraBanners:[],titleTransition:'slide',postText:'',topic:'',profile:'',market:'us'
};
export function restoreEdit(saved={}){
  const edit={...defaults};
  for(const key of Object.keys(edit))if(typeof saved[key]===typeof edit[key])edit[key]=saved[key];
  for(const name of ['extraHooks','extraBanners'])edit[name]=titleRows(edit[name]);
  return edit;
}
export function brandSettings(edit){
  const keys=['useDefaultHost','watermark','watermarkOpacity','hostSide','captions','captionEngine','captionPreset','captionPosition','bannerLow','subscribeStyle','stickerSize','badgeSize'];
  return Object.fromEntries(keys.map(key=>[key,edit[key]]));
}
export function withinTrim(at,start,end){return Number.isFinite(at) && at>=start && at+.35<=end;}
export const focusLimit=48;
export function focusCorrection(points,point){
  const others=points.filter(p=>Math.abs(p.at-point.at)>.15);
  if(others.length>=focusLimit)throw Error('All 48 tracking corrections are in use. Adjust an existing position.');
  return [...others,point];
}
export function overlaySpans(edit,duration){
  const start=edit.trimIn,end=Math.min(duration,edit.trimOut||duration),length=end-start,rows=[];
  function add(label,from,to){
    from=Math.max(start,from);to=Math.min(end,to);
    if(to>from)rows.push({label,start:from,end:to});
  }
  const hasHook=edit.hook.trim()||edit.extraHooks?.some(row=>row.text.trim());
  const hasBanner=edit.banner.trim()||edit.extraBanners?.some(row=>row.text.trim());
  const handoff=start+((edit.hookEnabled!==false && hasHook)?edit.hookSeconds:0);
  if((edit.hookEnabled!==false && hasHook))add('Hook',start,handoff);
  if(edit.bannerEnabled!==false && hasBanner)add('Banner',handoff,end);
  if(['brandvideo','both','sticker'].includes(edit.subscribeStyle) && length>=9){
    const at=start+Math.round(100*(length>90?Math.max(30,Math.min(length*.3,length-20)):Math.max(3,Math.min(length*.62,length-4.7))))/100;
    add('Subscribe sticker',at,at+(length>90?3.5:2.8)+.4);
  }
  if(['brandvideo','both','copyshort'].includes(edit.subscribeStyle) && length>0)add('Closing badge',end-1.8,end);
  if(edit.removalEnabled && edit.removal)add('Watermark removal',edit.removalStart,edit.removalEnd||duration);
  return rows;
}


// A closing badge follows the end of the cut, including after a ripple edit.
export function closingRange(layer, edit, duration){
  if(!layer)return layer;
  const end=Math.min(duration,edit.trimOut||duration);
  const gap=layer.endGap??Math.max(0,duration-layer.end);
  const stop=Math.max(edit.trimIn,end-gap);
  return {...layer,start:Math.max(edit.trimIn,stop-(layer.end-layer.start)),end:stop};
}

export function titleRows(rows){
  if(!Array.isArray(rows))return [];
  return rows.slice(0,11).map(row=>({
    text:typeof row?.text==='string'?row.text.slice(0,500):'',
    at:Number.isFinite(row?.at)?row.at:null
  }));
}

// Explicit switch times anchor the sequence. Distribute other titles between anchors.
export function titleSequence(edit,duration,layers={}){
  const result=[],end=Math.min(duration,edit.trimOut||duration);
  let handoff=edit.trimIn;
  for(const kind of ['hook','banner']){
    if(edit[kind+'Enabled']===false)continue;
    const extra=titleRows(kind==='hook'?edit.extraHooks:edit.extraBanners);
    const rows=[{text:edit[kind]||''},...extra].filter(row=>row.text.trim());
    if(!rows.length)continue;
    const range=layers[kind];
    const start=Math.max(edit.trimIn,range?.start??handoff);
    const stop=Math.min(end,range?.end??(kind==='hook'?edit.trimIn+edit.hookSeconds:end));
    if(stop<=start)continue;
    if(kind==='hook')handoff=stop;
    const times=[start];
    for(let i=1;i<=rows.length;i++){
      const anchor=i===rows.length?stop:rows[i].at;
      if(anchor==null)continue;
      const previous=times.at(-1),count=i-times.length+1;
      if(anchor<=previous||anchor>stop||(i<rows.length&&anchor===stop))
        throw Error('Choose increasing '+kind+' switch times between '+start.toFixed(2)+' and '+stop.toFixed(2)+' seconds.');
      for(let j=1;j<=count;j++)times.push(previous+(anchor-previous)*j/count);
    }
    rows.forEach((row,i)=>result.push({kind,text:row.text,from:times[i],until:times[i+1],index:i,
      transition:['slide','rise'].includes(edit.titleTransition)?edit.titleTransition:'cut',
      enter:i>0,exit:i<rows.length-1}));
  }
  return result;
}
