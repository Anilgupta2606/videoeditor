import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const heartModule=name=>pathToFileURL(path.join(process.env.HEART_AI_DIR||path.join(os.homedir(),'AI'),'cli',name)).href;

export async function publishingDraft(observations,invoke,previous=[],channelExamples=[]){
  if(!observations.visuals.length&&!observations.speech.length)throw Error('No recognizable speech, on-screen text or visual subject was found. Open a post.md or write titles manually.');
  const {cleanPost,postMd,POST_RULES}=await import(heartModule('postkit.mjs'));
  function samples(rows,limit){
    const seen=new Set(),unique=rows.filter(({at,...detail})=>{
      const key=JSON.stringify(detail);if(seen.has(key))return false;seen.add(key);return true;
    });
    if(unique.length<=limit)return unique;
    return Array.from({length:limit},(_,i)=>unique[Math.round(i*(unique.length-1)/(limit-1))]);
  }
  const context={observations:{visuals:samples(observations.visuals,10),speech:samples(observations.speech,14)},previous:previous.slice(-6),channelExamples:channelExamples.slice(0,3)};
  const draft=await invoke(POST_RULES('short')+'\nWrite every field in English, overriding any source-language instruction. Use sampled observations as evidence. Write openingHook (under 64 characters), banner and two alternative hook/banner pairs using different supported angles. Never imply a catch, reveal, outcome, species or action unless observed. Generic color, scenery or texture alone cannot identify a subject. Return empty strings if the observations do not identify a subject. Previously offered pairs are for avoiding repetition.\n'+JSON.stringify(context));
  const latin=text=>!Array.from(String(text)).some(c=>/\p{L}/u.test(c)&&! /\p{Script=Latin}/u.test(c));
  for(const k of Object.keys(draft))if(!latin(draft[k]))draft[k]='';
  const lines=[...observations.speech.map(s=>s.text),...observations.visuals.flatMap(s=>[s.text,...s.labels.map(v=>v.replaceAll('_',' '))])].filter(line=>line&&latin(line));
  const words=text=>String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  const stem=word=>word.length>4?word.replace(/(?:ing|es|s)$/,''):word;
  const anchors=new Set(words(lines.join(' ')).map(stem));
  const editorial=new Set(words('a an the these those that this is are be can do does how what why which where when who it its they their them in on from to by for into at of or and as with without has have watch look see notice spot count follow closely here there you your many again up close').map(stem));
  const grounded=text=>{
    const terms=words(text).map(stem);
    return terms.some(t=>anchors.has(t)&&!editorial.has(t)) && terms.every(t=>anchors.has(t)||editorial.has(t));
  };
  const repeated=line=>/\b([a-z-]+ [a-z-]+)(?: and| or)? \1\b/i.test(line);
  const excerpt=lines.filter(line=>!repeated(line)).find(line=>words(line).length>=3);
  if(!grounded(draft.title)){
    if(!excerpt)throw Error('The sampled footage could not support a specific title. Add a post.md or enter your own text.');
    Object.assign(draft,{title:excerpt,description:excerpt,alternateTitle:'',tags:'',hashtags:'',phrase:'',summary:'',pinned:'',audience:'',instagramCaption:''});
  }
  const post=cleanPost(draft,{spoken:observations.speech.map(v=>v.text).join(' ')});
  if(!post.title)throw Error('The footage did not provide enough evidence for a publishing draft.');
  const pairKey=(hook,banner)=>JSON.stringify([hook,banner].map(s=>words(s).join(' ')));
  const options=[],seen=new Set(previous.map(p=>pairKey(p.hook,p.banner)));
  const candidates=[[post.openingHook,post.banner],[draft.hook2,draft.banner2],[draft.hook3,draft.banner3]];
  for(const line of lines){
    const fragments=line.split(/(?<=[.!?])\s+|[,;]\s*/);
    for(const fragment of fragments){
      const phrase=fragment.trim().replace(/[.!?]+$/,'');
      if(phrase.length<5||phrase.length>63||words(phrase).length<2)continue;
      if(repeated(phrase))continue;
      const content=words(phrase).filter(w=>!editorial.has(stem(w))&&w.length>2);
      const banner=content.slice(-3).join(' ').toUpperCase();
      candidates.push([fragment.trim(),banner]);
      const object=phrase.match(/\b(?:uses?|using|with|shows?|reveals?)\s+(.{3,34})$/i)?.[1];
      if(object)candidates.push(['Can you spot '+object+'?',phrase.length<=44?phrase:object]);
    }
  }
  for(const [hook,banner] of candidates){
    if(!grounded(hook)||!grounded(banner)||repeated(hook)||repeated(banner)||words(hook).join(' ')===words(banner).join(' '))continue;
    const p=cleanPost({openingHook:hook,banner}),key=pairKey(p.openingHook,p.banner);
    if(p.openingHook&&p.banner&&!seen.has(key)){seen.add(key);options.push({hook:p.openingHook,banner:p.banner});if(options.length===3)break;}
  }
  post.openingHook=options[0]?.hook||'';post.banner=options[0]?.banner||'';
  return {markdown:postMd(post,{suggestHook:true}),options};
}
