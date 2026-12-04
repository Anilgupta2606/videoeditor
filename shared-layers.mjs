// A main-editor change updates only fields it owns. Independent Finishing edits survive.
export function reconcileLayers(current,previous,incoming){
  const old=new Map(previous.map(l=>[l.link,l]));
  const next=new Map(incoming.map(l=>[l.link,l]));
  const result=[];
  for(const l of current){
    if(!l.link){result.push(l);continue;}
    const fields=next.get(l.link);if(!fields)continue;
    const before=old.get(l.link)||{};
    const merged={...l};
    for(const key of Object.keys(fields))if(JSON.stringify(before[key])!==JSON.stringify(fields[key]))merged[key]=fields[key];
    result.push(merged);next.delete(l.link);
  }
  // A layer removed inside Finishing stays removed until it is removed and re-added in the main edit.
  for(const [key,fields] of next)if(!old.has(key))result.push(fields);
  return result;
}
