const ms=t=>Math.round(t*1000)/1000;
const spread=(rows,limit)=>rows.length<=limit?rows:Array.from({length:limit},(_,i)=>rows[Math.round(i*(rows.length-1)/(limit-1))]);
const overlap=(a,b)=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
export function checkTarget(seconds,duration){
  if(!Number.isFinite(seconds)||seconds<1||seconds>180||seconds>duration)throw Error('Choose 1–180 seconds within the original video length.');
}
function excerpt(data,start,end){
  const speech=data.transcript.filter(c=>c.end>start&&c.at<end);
  const frames=data.frames.filter(f=>f.at>=start&&f.at<end);
  const cues=spread(speech,3).map(c=>c.text).join(' … ').slice(0,260);
  const visual=[...new Set(frames.flatMap(f=>[...f.text.map(t=>t.value),...f.labels]))].slice(0,4).join(', ').slice(0,180);
  const cuts=data.cuts.filter(t=>t>start&&t<end);
  const quiet=data.quiet.reduce((n,q)=>n+overlap({start,end},{start:q.at,end:q.end}),0);
  const length=end-start;
  const splitSpeech=speech.some(c=>c.at<start-.1&&c.end>start+.1)||speech.some(c=>c.at<end-.1&&c.end>end+.1);
  const score=(cues?3:0)+(visual?1.5:0)+Math.min(1,cuts.length/3)+Math.min(1,frames.filter(f=>f.faces.length).length*.25)-Math.min(1,quiet/length)*4-(splitSpeech?1.5:0);
  return {start,end,score,detail:[cues&&'Speech: '+cues,visual&&'Picture: '+visual].filter(Boolean).join(' · ')||(cuts.length?'Scene change at '+cuts[0].toFixed(1)+' s.':'Timing-based selection; review the footage.')};
}
function windows(data,length){
  const last=Math.max(0,Math.floor((data.media.duration-length)*1000)/1000);
  const starts=[0,last,...spread(data.cuts,48),...spread(data.transcript,64).flatMap(c=>[c.at,c.end-length]),...data.frames.map(f=>f.at),...Array.from({length:17},(_,i)=>last*i/16)];
  return [...new Set(starts.map(t=>ms(Math.min(last,Math.max(0,t)))))].map(t=>excerpt(data,t,ms(t+length))).sort((a,b)=>b.score-a.score||a.start-b.start);
}
export async function planShorts(data,target,count,mode,rank){
  checkTarget(target,data.media.duration);
  if(!Number.isInteger(count)||count<1||count>5||!['continuous','highlights'].includes(mode))throw Error('Choose a valid number of Shorts and selection mode.');
  const parts=mode==='highlights'&&target>=3?3:1;
  const unit=Math.floor(target*1000/parts)/1000,sorted=windows(data,unit);
  const shortlist=[];
  for(const w of sorted)if(shortlist.every(p=>overlap(w,p)<unit*.55)&&shortlist.length<12)shortlist.push(w);
  let usedAI=false;
  if(rank&&shortlist.length>1){
    const ids=await rank(shortlist.map(({start,end,detail},id)=>({id,start,end,detail})));
    const ordered=[...new Set(ids)].filter(i=>Number.isInteger(i)&&shortlist[i]).map(i=>shortlist[i]);
    if(ordered.length){shortlist.splice(0,shortlist.length,...ordered,...shortlist.filter(w=>!ordered.includes(w)));usedAI=true;}
  }
  const drafts=[],used=[];
  for(let k=0;k<count;k++){
    const selected=[];
    for(let j=0;j<parts;j++){
      const len=j===parts-1?ms(target-unit*j):unit;
      const options=[...shortlist,...sorted].map(w=>{
        const start=ms(Math.min(w.start,Math.max(0,data.media.duration-len)));
        return {...w,start,end:ms(start+len)};
      });
      const next=options.find(w=>[...used,...selected].every(p=>overlap(w,p)<.0001));
      if(!next)break;
      selected.push(next);
    }
    if(selected.length!==parts){
      // A crowded source can still supply a continuous cut of the requested duration.
      const fallback=windows(data,target).find(w=>used.every(p=>overlap(w,p)<.0001));
      if(!fallback)break;
      selected.splice(0,selected.length,fallback);
    }
    used.push(...selected);
    const shots=[];
    for(const w of selected.sort((a,b)=>a.start-b.start)){
      const boundaries=parts===1?spread(data.cuts.filter(t=>t>w.start+.5&&t<w.end-.5),5):[];
      let start=w.start;
      for(const end of [...boundaries,w.end]){
        if(end-start<.1)continue;
        shots.push({start:ms(start),end:ms(end),detail:excerpt(data,start,end).detail});start=end;
      }
    }
    drafts.push({name:'Short '+(drafts.length+1),shots});
  }
  return {drafts,usedAI,notes:data.notes};
}
