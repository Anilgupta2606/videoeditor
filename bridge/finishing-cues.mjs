// Read the two subtitle formats produced by Studio's existing caption engines.
const seconds=text=>text.replace(',','.').split(':').reduce((t,v)=>t*60+Number(v),0);
export function finishingCues(contents,ass){
  const cues=[];
  if(!ass){
    for(const group of contents.trim().split(/\r?\n\s*\r?\n/)){
      const lines=group.split(/\r?\n/),i=lines.findIndex(line=>line.includes(' --> '));if(i<0)continue;
      const [a,b]=lines[i].split(' --> ');
      cues.push({at:seconds(a),end:seconds(b),text:lines.slice(i+1).join('\n')});
    }
    return cues;
  }
  for(const m of contents.matchAll(/^Dialogue: [^,]*,([^,]+),([^,]+),(?:[^,]*,){6}(.*)$/gm)){
    const at=seconds(m[1]),end=seconds(m[2]),text=m[3].replace(/\{[^}]*\}/g,'').replace(/\\N/g,'\n').trim();
    if(!text||end<=at)continue;
    const highlighted=/\{\\c&H([\da-f]{6})&\}([^{}]+)\{\\c/i.exec(m[3]);
    let cue=cues.at(-1);
    if(!cue||cue.text!==text||Math.abs(cue.end-at)>.021){cue={at,end,text,highlights:[]};cues.push(cue);}
    cue.end=end;
    if(highlighted){
      const color=highlighted[1];
      cue.highlights.push({at:at-cue.at,end:end-cue.at,word:highlighted[2],color:'#'+color.slice(4)+color.slice(2,4)+color.slice(0,2)});
    }
  }
  return cues;
}
