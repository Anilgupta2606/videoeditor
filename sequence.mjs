export const newShot=(asset,start,end)=>({asset,start,end,speed:1,zoomIn:1,zoomOut:1,x:.5,y:.5,exposure:0,temperature:0,saturation:1,strength:1,gain:1,musicGain:1,fadeIn:0,fadeOut:0,musicFadeIn:0,musicFadeOut:0});
export const seconds=shot=>(shot.end-shot.start)/shot.speed;
export const lengthOf=shots=>shots.reduce((sum,shot)=>sum+seconds(shot),0);
export function slice(shots,from,to){
  const result=[];let offset=0;
  for(const shot of shots){
    const d=seconds(shot),a=Math.max(0,from-offset),b=Math.min(d,to-offset);
    if(b-a>.001){
      const zoom=t=>shot.zoomIn+(shot.zoomOut-shot.zoomIn)*t/d;
      result.push({...shot,start:shot.start+a*shot.speed,end:shot.start+b*shot.speed,zoomIn:zoom(a),zoomOut:zoom(b),
        cutawayStart:(shot.cutawayStart||0)+a*shot.speed,fadeIn:Math.max(0,shot.fadeIn-a),fadeOut:Math.max(0,shot.fadeOut-(d-b)),musicFadeIn:Math.max(0,(shot.musicFadeIn||0)-a),musicFadeOut:Math.max(0,(shot.musicFadeOut||0)-(d-b))});
    }
    offset+=d;
  }
  return result;
}
export function mappedCues(shots,tracks){
  let offset=0;const cues=[];
  for(const shot of shots){
    for(const cue of tracks[shot.asset]||[]){
      const a=Math.max(shot.start,cue.at),b=Math.min(shot.end,cue.end);
      if(b-a>.025)cues.push({...cue,at:offset+(a-shot.start)/shot.speed,end:offset+(b-shot.start)/shot.speed,source:cue,asset:shot.asset});
    }
    offset+=seconds(shot);
  }
  return cues;
}
export function srt(cues,from=0,to=Infinity){
  function time(value){const ms=Math.round(value*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0');}
  return cues.filter(c=>c.end>from && c.at<to && c.end>c.at && c.text?.trim()).map((c,i)=>(i+1)+'\n'+time(Math.max(0,c.at-from))+' --> '+time(Math.min(c.end,to)-from)+'\n'+[c.text,c.translation].filter(Boolean).join('\n')+'\n').join('\n');
}

export function trimFrames(shots,index,frames,fps,mode,media){
  if(!Number.isInteger(frames)||!Number.isFinite(fps)||fps<=0)throw Error('Choose a valid frame adjustment.');
  const result=structuredClone(shots),left=result[index],right=result[index+1],delta=frames/fps;
  if(!left||mode==='roll'&&!right)throw Error('Select a shot with a following cut.');
  if(mode==='roll'){left.end+=delta*left.speed;right.start+=delta*right.speed;if(right.cutaway)right.cutawayStart=(right.cutawayStart||0)+delta*right.speed;}
  else if(mode==='slip'){left.start+=delta*left.speed;left.end+=delta*left.speed;if(left.cutaway)left.cutawayStart=(left.cutawayStart||0)+delta*left.speed;}
  else throw Error('Unknown trim mode.');
  for(const s of result){
    if(s.start<-.000001||s.end>media[s.asset].duration+.000001||seconds(s)<1/fps-.000001||s.cutaway&&(s.cutawayStart<0||s.cutawayStart+s.end-s.start>media[s.cutaway].duration+.000001))throw Error('No source frames available for this trim.');
    s.start=Math.max(0,s.start);s.end=Math.min(s.end,media[s.asset].duration);
  }
  return result;
}
