// Defaults for version 1 web projects, including options added after their release.
const defaults={
  hookFont:"Classic",bannerFont:"Classic",hookBold:true,bannerBold:true,hookItalic:false,bannerItalic:false,hookColor:"#ffffff",bannerColor:"#ffffff",
  hook:'',banner:'',watermark:'',grade:'Original',framing:'Original',resolution:'Source',
  captionEngine:'auto',captionPreset:'classic',captionPosition:'low',hostSide:'left',subscribeStyle:'off',
  trimIn:0,trimOut:0,hookSeconds:3,removalStart:0,removalEnd:0,musicVolume:.35,position:0,
  mute:false,replaceMusic:false,sharpen:false,aiFill:false,captions:false,muteVoice:false,
  smartCrop:false,duckMusic:false,bannerLow:false,watermarkOpacity:.32,removalEnabled:false,
  useDefaultHost:false,hookEnabled:true,bannerEnabled:true,hookScale:1,bannerScale:1,hookX:-1,hookY:-1,bannerX:-1,bannerY:-1,
  postText:'',topic:'',profile:'',market:'us'
};
export function restoreEdit(saved={}){
  const edit={...defaults};
  for(const key of Object.keys(edit))if(typeof saved[key]===typeof edit[key])edit[key]=saved[key];
  return edit;
}
export function brandSettings(edit){
  const keys=['useDefaultHost','watermark','watermarkOpacity','hostSide','captions','captionEngine','captionPreset','captionPosition','bannerLow','subscribeStyle'];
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
  const handoff=start+((edit.hookEnabled!==false && edit.hook.trim())?edit.hookSeconds:0);
  if((edit.hookEnabled!==false && edit.hook.trim()))add('Hook',start,handoff);
  if(edit.bannerEnabled!==false && edit.banner.trim())add('Banner',handoff,end);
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
