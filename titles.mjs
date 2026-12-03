import {titleFace} from './title-fonts.mjs';
export function readTitles(markdown){
  const fields=new Map();
  for(const match of markdown.matchAll(/^\*\*([^*\n]+)\*\*[ \t]*\r?\n```[^\n]*\n([\s\S]*?)\r?\n```/gm))fields.set(match[1].toLowerCase(),match[2].trim());
  return {hook:fields.get('opening hook')||fields.get('suggested opening hook')||'',banner:fields.get('banner')||fields.get('suggested on-screen banner')||''};
}

export function titleLayout($,record,layer){
  const surface=$('surface'),box=$('titleBox'),label=$('layoutText'),handle=$('sizeTitle');
  let active='',drag=null;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function draw(){
    if(!active||surface.hidden)return;
    const width=surface.clientWidth,height=surface.clientHeight;
    const value=$(active).value||active,range=layer(active);
    label.textContent=value;
    const scale=Number($(active+'Scale').value),fraction=active==='hook'?.065:.052;
    const ctx=document.createElement('canvas').getContext('2d');const weight=$(active+'Bold').checked?'bold':'normal',style=$(active+'Italic').checked?'italic':'normal';box.style.fontFamily=JSON.stringify(titleFace($(active+'Font').value,active));ctx.font=style+' '+weight+' 100px '+box.style.fontFamily;box.style.fontWeight=weight;box.style.fontStyle=style;box.style.color=$(active+'Color').value;
    const longest=Math.max(1,...value.split('\n').map(v=>ctx.measureText(v).width));
    box.style.fontSize=Math.max(2,Math.min(width*fraction*scale,width*(scale===1?.87:.98)*100/longest))+'px';
    const x=Number($(active+'X').value),y=Number($(active+'Y').value);
    box.style.left=(width-box.offsetWidth)*(x<0?(range?.x??.5):x)+'px';
    const fallback=active==='banner'&&$('bannerLow').checked?.72:active==='hook'?.12:.1;
    box.style.top=(y<0 && !range?height*fallback:(height-box.offsetHeight)*(y<0?range.y:y))+'px';
  }
  box.onpointerdown=e=>{
    if(!active)return;
    e.preventDefault();e.stopPropagation();box.setPointerCapture(e.pointerId);
    drag={resize:e.target===handle,x:e.clientX,y:e.clientY,left:box.offsetLeft,top:box.offsetTop,width:box.offsetWidth,scale:Number($(active+'Scale').value)};
  };
  window.addEventListener('pointermove',e=>{
    if(!drag)return;e.stopPropagation();
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.resize)$(active+'Scale').value=clamp(drag.scale*(1+dx/Math.max(12,drag.width)),.35,3);
    else{
      $(active+'X').value=clamp((drag.left+dx)/Math.max(1,surface.clientWidth-box.offsetWidth),0,1);
      $(active+'Y').value=clamp((drag.top+dy)/Math.max(1,surface.clientHeight-box.offsetHeight),0,1);
    }
    draw();
  });
  function finish(){if(drag){drag=null;record();}}
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  new ResizeObserver(draw).observe(surface);
  for(const key of ['hook','banner'])for(const suffix of ['','Scale'])$(key+suffix).addEventListener('input',draw);
  return {open(key){active=key;box.hidden=false;draw();},close(){active='';box.hidden=true;drag=null;}};
}
