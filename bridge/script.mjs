import {heartWrite} from './heart-write.mjs';

export function schedule(seconds){
  if(![30,40,50,60].includes(seconds))throw Error('Choose 30, 40, 50 or 60 seconds.');
  const n=seconds/10;
  const beats=['The hook',...(n>3?['The buildup']:[]),...(n>4?['The complication']:[]),
    ...(n>5?['The turning point']:[]),n===3?'The buildup & clutch moment':'The clutch moment','The payoff & CTA'];
  return Array.from({length:n},(_,i)=>{
    return {beat:beats[i],start:i*10,end:i*10+10,words:i===0?16:i===n-1?9:23};
  });
}

export async function publicResults(topic,signal){
  try{
    const response=await fetch('http://127.0.0.1:8899/studio/public-search',{method:'POST',redirect:'error',
      headers:{'content-type':'application/json','x-studio-request':'1'},body:JSON.stringify({topic}),
      signal:AbortSignal.any([signal,AbortSignal.timeout(35000)])});
    if(response.ok)return (await response.json()).results||[];
  }catch{signal.throwIfAborted();}
  return [];
}
export function trustedLinks(text=''){
  const urls=String(text).trim().split(/\s+/).filter(Boolean);
  if(urls.length>4||urls.some(raw=>{
    try{const u=new URL(raw);return u.protocol!=='https:'||u.port||u.username||u.password||raw.length>1500;}
    catch{return true;}
  }))throw Error('Use up to four public HTTPS article links.');
  return urls;
}
export async function research(topic,signal,{search,read,extra=[],links=[]},now=Date.now()){
  const since=new Date(now-31*86400000).toISOString().slice(0,10);
  const searches=[
    ['Reels','site:instagram.com/reel/',/^https:\/\/(?:www\.)?instagram\.com\/reel\/[\w-]+/i],
    ['Shorts','site:youtube.com/shorts/',/^https:\/\/(?:www\.|m\.)?youtube\.com\/shorts\/[\w-]+/i],
    ['Web','',/^https?:\/\//i]
  ];
  const groups=await Promise.all(searches.map(async([kind,site,pattern])=>{
    const queries=site?[site+' '+topic+' after:'+since,site+' '+topic]:
      [topic,topic+' research facts',topic+' after:'+since];
    const keys=terms(topic);
    const rows=new Map();
    for(const query of [null,...queries]){
      signal.throwIfAborted();
      const results=query===null?[...links.map(url=>({url,title:topic,provided:true})),...extra]:(await search(query.trim(),12).catch(()=>({results:[]}))).results;
      for(const row of results){
        if(!pattern.test(row.url)||typeof row.title!=='string'||!URL.canParse(row.url))continue;
        const dest=new URL(row.url);
        if(dest.username||dest.password||dest.port||(!row.provided&&keys.length&&!matches(keys,row.title+' '+row.snippet)))continue;
        if(!site&&/instagram\.com|youtube\.com|youtu\.be/i.test(row.url))continue;
        const date=Date.parse(row.date);
        if(site&&Number.isFinite(date)&&date<Date.parse(since))continue;
        const url=row.url.split('#')[0];
        if(!rows.has(url))rows.set(url,{kind,url,provided:!!row.provided,title:row.title.slice(0,160),date:row.date||'',excerpt:row.snippet||''});
      }
      if(rows.size>=(site?4:8))break;
    }
    const quality=s=>(s.provided?100:0)+matches(keys,s.title)*4+matches(keys,s.excerpt)+(/\.(gov|edu|ac\.uk)$/i.test(siteName(s.url))?2:0);
    const ranked=[...rows.values()].sort((a,b)=>quality(b)-quality(a)||(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
    const best=site?ranked.slice(0,5):ranked.filter((item,i)=>ranked.findIndex(other=>siteName(other.url)===siteName(item.url))===i).slice(0,8);
    if(!site)await Promise.all(best.map(async item=>{
      signal.throwIfAborted();
      const page=await read(item.url,false).catch(()=>null);
      if(!page?.content)return;
      const words=keys;
      const score=s=>words.filter(w=>s.toLowerCase().includes(w)).length;
      const chunks=page.content.replace(/\s+/g,' ').match(/.{1,560}(?:\s|$)/g)||[];
      if(keys.length&&matches(keys,page.content)<Math.min(2,keys.length))return;
      if(page.url)item.url=page.url;
      if(page.title)item.title=page.title.slice(0,160);
      item.excerpt=chunks.sort((a,b)=>score(b)-score(a)).slice(0,2).join(' ');
      item.date=page.published||item.date;item.read=true;
    }));
    return best;
  }));
  signal.throwIfAborted();
  return groups.flat();
}

export function continuation(hook,voice){
  const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
  const opening=words(hook),spoken=words(voice);
  if(!opening.length||!opening.every((w,i)=>spoken[i]===w))return voice.trim();
  const next=[...voice.matchAll(/[\p{L}\p{N}]+/gu)][opening.length];
  return next?voice.slice(next.index).trim():'';
}

export function topicOf(value){
  const topic=String(value||'').replace(/\s+/g,' ').trim();
  if(!topic||topic.length>180)throw Error('Enter a public topic up to 180 characters.');
  return topic;
}
const norm=value=>String(value||'').replace(/\s+/g,' ').trim().toLowerCase();
const siteName=url=>{
  const host=new URL(url).hostname.toLowerCase().split('.');
  return host.slice(/^(ac|co|org|com|gov|edu)$/.test(host.at(-2))&&host.at(-1).length===2?-3:-2).join('.');
};
const terms=text=>[...new Set(norm(text).match(/[\p{L}\p{N}]{3,}/gu)||[])].filter(w=>!['the','and','how','why','what','for','with','from','this','are','does'].includes(w));
const matches=(keys,text)=>keys.filter(w=>norm(text).includes(w)).length;

export function rankVideos(sources,topic,seconds){
  const keys=terms(topic);
  return sources.filter(s=>s.kind!=='Web'&&(!s.duration||s.duration>=seconds)&&(!Date.parse(s.date)||Date.now()-Date.parse(s.date)<=31*86400000))
    .map(s=>({...s,relevance:matches(keys,s.title+' '+s.excerpt)}))
    .filter(s=>s.relevance||!keys.length)
    .sort((a,b)=>b.relevance-a.relevance||Math.log10(1+(b.views||0))-Math.log10(1+(a.views||0))||(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
}

// Choose a continuous passage without splitting it into unrelated highlights.
export function startOf(data,seconds,topic){
  const last=Math.floor(data.media.duration-seconds);
  if(last<0)throw Error('The original footage is too short. Choose a shorter script or longer footage.');
  const keys=terms(topic);
  const events=[...data.transcript.map(c=>[c.at,c.text]),...data.frames.map(f=>[f.at,[...f.labels,...f.text.map(t=>t.value)].join(' ')])];
  const scores=Array(last+1).fill(0);
  for(const [at,text] of events){
    const value=matches(keys,text)*20+(text?1:0);
    for(let i=Math.max(0,Math.floor(at-seconds)+1);i<=Math.min(last,Math.floor(at));i++)scores[i]+=value;
  }
  return scores.indexOf(Math.max(...scores));
}

export function windows(plan,data,start,frames,seen){
  return plan.map(({start:a,end:b},i)=>{
    const from=start+a,to=start+b;
    const visuals=frames.filter(f=>f.at>=from&&f.at<to).map(f=>({at:f.at,labels:f.labels.slice(0,10),text:f.text.map(t=>t.value).join(' ').slice(0,150)})).filter(f=>f.labels.length||f.text);
    const speech=data.transcript.filter(c=>c.at>=from&&c.end<=to).slice(0,8).map(c=>({at:c.at,text:c.text.slice(0,180)}));
    if(!visuals.length&&!seen?.[i])throw Error('No usable visual evidence at '+from+'–'+to+'s. Select a clearer passage.');
    return {from,to,visuals,speech,...(seen?.[i]?{seen:seen[i]}:{}),cuts:data.cuts.filter(t=>t>from&&t<to).slice(0,8)};
  });
}

export async function script(opts,signal,{sources,footage,sourceURL,write=heartWrite}){
  const topic=topicOf(opts.topic),plan=schedule(opts.seconds);
  const mode=opts.mode==='recreation'?'recreation':'real';
  if(footage?.length!==plan.length)throw Error('Import real footage before writing.');
  const articles=sources.flatMap((s,i)=>s.kind==='Web'&&s.read&&s.excerpt?[{number:i+1,...s}]:[]);
  if(new Set(articles.map(s=>siteName(s.url))).size<2)throw Error('Need readable articles from two distinct sites. Try a more specific public topic.');
  const input={topic,plan,footage,articles,angles:sources.filter(s=>s.kind!=='Web').map(s=>s.title)};
  const {hook,parts,question}=await write('script',input,signal);
  const missing=value=>typeof value!=='string'||!value.trim();
  if(missing(hook)||missing(question)||!Array.isArray(parts)||parts.length!==plan.length)
    throw Error('HEART could not substantiate a complete script. Check the topic, passage and sources.');
  const result=plan.map((p,i)=>{
    const part=parts[i],fail=()=>{throw Error('Clip '+(i+1)+' lacks two matching article excerpts. Try a clearer source or different topic.');};
    if(!part||[part.voice,part.visual,part.tone,part.reaction].some(missing))fail();
    const refs=[['source','quote'],['support','supportQuote']].map(([key,field])=>{
      const article=articles.find(a=>a.number===part[key]),quote=part[field];
      if(!article||typeof quote!=='string'||norm(quote).length<16||!norm(article.excerpt).includes(norm(quote)))fail();
      return {number:article.number,url:article.url,quote};
    });
    if(siteName(refs[0].url)===siteName(refs[1].url)||norm(refs[0].quote)===norm(refs[1].quote))fail();
    const voice=i?part.voice:continuation(hook,part.voice);
    if(!voice)throw Error('The opening repeated itself. Please regenerate.');
    const cta=i===plan.length-1?{cta:question.trim().replace(/[.?!]+$/,'')+'? Comment below and subscribe for more!'}:{};
    return {...p,...(!i?{hook:hook.trim()}:{}),...cta,voice,visual:part.visual,tone:part.tone,reaction:part.reaction,source:part.source,refs,mode,footage:footage[i]};
  });
  const audit=await write('verify',{topic,parts:result},signal);
  if(audit.approved!==true||!Array.isArray(audit.checked)||result.some((_,i)=>!audit.checked.includes(i+1)))
    throw Error('HEART could not verify every clip. '+String(audit.reason||'Choose better evidence.').slice(0,300));
  return {topic,sources,parts:result,sourceURL,mode};
}
