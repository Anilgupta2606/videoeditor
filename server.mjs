import {prepareAudio,chart} from './bridge/audio.mjs';
import {importLink} from './import-link.mjs';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const run=promisify(execFile);
const root=path.dirname(fileURLToPath(import.meta.url));
const worker=path.join(root,'.build/StudioWorker.app/Contents/MacOS/StudioWorker');
const port=8937, local='http://127.0.0.1:'+port;
const allowed=new Set([local,'https://anilgupta2606.github.io']);
const assets={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/studio.css':'studio.css'};
const types={html:'text/html',css:'text/css',js:'text/javascript'};
const base=fs.mkdtempSync(path.join(os.tmpdir(),'heart-web-studio-'));
const sessions=new Map();
let rendering=false;
const defaults={source:'',host:'',music:'',hook:'',banner:'',watermark:'',hookSeconds:3,trimIn:0,trimOut:0,musicVolume:.35,mute:false,replaceMusic:false,sharpen:false,grade:'Original',framing:'Original',resolution:'Source',removalStart:0,removalEnd:0,removalEnabled:false,watermarkOpacity:.32};
const roles={source:['mp4','mov','m4v','mkv','webm'],host:['png','jpg','jpeg','webp','mp4','mov'],music:['wav','mp3','m4a','aac','flac','ogg']};
const mime='application/json';
const invocation=(s,...args)=>{const pending=run(worker,args,{encoding:'buffer',maxBuffer:16*1024*1024,env:{...process.env,STUDIO_WEB:'1'}});
  s.process=pending.child;
  return pending.catch(e=>{throw Error(s.cancelled?'Cancelled.':String(e.stderr || 'Renderer unavailable').slice(-500));}).finally(()=>{if(s.process===pending.child)s.process=null;});
};
async function json(req){
  let text='';
  for await(const chunk of req){text+=chunk;if(text.length>24000) throw Error('Settings too large.');}
  return JSON.parse(text || '{}');
}
function settings(s,opts){
  const result={...defaults};
  for(const [key,value] of Object.entries(defaults)){
    if(Object.hasOwn(roles,key)){result[key]=s.files[key] || '';continue;}
    if(typeof opts[key]===typeof value) result[key]=opts[key];
  }
  for(const key of ['crop','removal']) if(opts[key]){
    const r=opts[key];
    if(!['x','y','w','h'].every(k=>Number.isFinite(r[k]) && r[k]>=0 && r[k]<=1)) throw Error('Invalid selection.');
    result[key]=r;
  }
  result.aiFill=opts.aiFill===true;
  if(!result.source) throw Error('Choose a source video.');
  return result;
}
function dispose(s){sessions.delete(s.id);fs.rmSync(s.dir,{recursive:true,force:true});}
setInterval(()=>{for(const s of sessions.values()) if(!s.busy && Date.now()-s.used>3600000) dispose(s);},60000).unref();
process.on('exit',()=>fs.rmSync(base,{recursive:true,force:true}));
process.on('SIGTERM',()=>process.exit(0));
http.createServer(async(req,res)=>{
  const origin=req.headers.origin;
  const reply=(code,body)=>{res.writeHead(code,{'content-type':mime});res.end(JSON.stringify(body));};
  try{
    const url=new URL(req.url,local), route=url.pathname;
    if(req.headers.host!==new URL(local).host || (origin && !allowed.has(origin))) return reply(403,{error:'Unsupported origin.'});
    res.setHeader('cache-control','no-store');
    res.setHeader('x-content-type-options','nosniff');
    if(origin){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'access-control-allow-methods':'POST, GET','access-control-allow-headers':'content-type,x-studio-session,x-studio-request','access-control-allow-private-network':'true'});return res.end();
    }
    if(req.method==='GET' && Object.hasOwn(assets,route)){
      const file=assets[route];res.writeHead(200,{'content-type':types[file.split('.').pop()]});return fs.createReadStream(path.join(root,file)).pipe(res);
    }
    if(req.method==='GET' && route==='/health') return reply(200,{ok:fs.existsSync(worker)});
    if(req.headers['x-studio-request']!=='1') return reply(403,{error:'Studio request required.'});
    if(req.method==='POST' && route==='/session'){
      if(sessions.size>=64) return reply(429,{error:'Too many open sessions.'});
      const id=randomUUID(),dir=path.join(base,id);fs.mkdirSync(dir);
      sessions.set(id,{id,dir,files:{},used:Date.now()});return reply(200,{id});
    }
    const s=sessions.get(req.headers['x-studio-session']);
    if(!s) return reply(401,{error:'Session expired. Reload and choose your files again.'});
    s.used=Date.now();
    if(req.method==='GET' && route==='/status') return reply(200,{state:s.state || 'idle',captionSource:s.captionSource,message:s.error || (fs.existsSync(path.join(s.dir,'progress'))?fs.readFileSync(path.join(s.dir,'progress'),'utf8'):'Rendering on your Mac…')});
    if(req.method==='GET' && route==='/result' && s.state==='done'){
      const result=path.join(s.dir,'result.mp4');
      res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(result).size});
      return fs.createReadStream(result).on('error',()=>res.destroy()).pipe(res);
    }
    if(req.method!=='POST') return reply(404,{error:'Unknown operation.'});
    if(route==='/cancel'){
      if(s.busy){s.cancelled=true;s.abort?.abort();if(s.process?.pid)await run('/bin/sh',[path.join(root,'bridge/cancel.sh'),String(s.process.pid)]);}
      return reply(200,{});
    }
    if(s.busy) return reply(409,{error:'The current operation is still running.'});
    s.busy=true;s.cancelled=false;s.abort=new AbortController();
    let background=false;
    try{
      if(route==='/file'){
        const role=url.searchParams.get('role'), ext=url.searchParams.get('ext');
        if(!Object.hasOwn(roles,role) || !roles[role].includes(ext)) throw Error('Unsupported media format.');
        const dest=path.join(s.dir,randomUUID()+'.'+ext);
        let size=0;
        try{
          await pipeline(req,new Transform({transform(chunk,enc,cb){size+=chunk.length;cb(size>4*1024**3?Error('Maximum file size is 4 GB.'):null,chunk);}}),fs.createWriteStream(dest,{flags:'wx'}),{signal:s.abort.signal});
          const draft={...defaults,source:dest};
          let info={};
          if(role==='source'){
            const cfg=path.join(s.dir,'probe.json');fs.writeFileSync(cfg,JSON.stringify(draft));
            info=JSON.parse((await invocation(s,'info',cfg)).stdout);
          }
          if(s.cancelled)throw Error('Import cancelled.');
          if(s.files[role]) fs.rmSync(s.files[role],{force:true});
          if(role==='source')s.media=info;
          s.files[role]=dest;s.state='idle';return reply(200,info);
        }catch(e){fs.rmSync(dest,{force:true});throw e;}
      }
      const opts=await json(req);
      if(route==='/import-link' || route==='/youtube'){
        const link=importLink(String(opts.link || ''));
        const bin=[path.join(root,'.build/tools/bin/yt-dlp'),'/opt/homebrew/bin/yt-dlp','/usr/local/bin/yt-dlp'].find(file=>fs.existsSync(file));
        if(!bin)throw Error('Install yt-dlp on the Mac to import video links.');
        const dest=path.join(s.dir,randomUUID()+'.mkv');
        try{
          const job=run(bin,['--ignore-config','--js-runtimes','node:'+process.execPath,'--no-playlist','--no-progress','--no-cache-dir','--max-filesize','1G','--match-filter','!is_live & duration <=? 3600','-f','bv*+ba/b','--remux-video','mkv','--merge-output-format','mkv','--ffmpeg-location',fs.existsSync('/opt/homebrew/bin/ffmpeg')?'/opt/homebrew/bin':'/usr/local/bin','-o',dest.slice(0,-3)+'%(ext)s',link.url],{timeout:900000,maxBuffer:1024*1024});
          s.process=job.child;
          await job;
          if(!fs.existsSync(dest))throw Error('The video is unavailable or exceeds the import limit.');
          const cfg=path.join(s.dir,'probe.json');fs.writeFileSync(cfg,JSON.stringify({...defaults,source:dest}));
          const info=JSON.parse((await invocation(s,'info',cfg)).stdout);
          if(info.duration>3600)throw Error('The video exceeds the one-hour import limit.');
          if(s.files.source)fs.rmSync(s.files.source,{force:true});s.files.source=dest;s.media=info;s.state='idle';
          return reply(200,{...info,name:link.name});
        }catch(e){
          fs.rmSync(dest,{force:true});
          if(s.cancelled)throw Error('Import cancelled.');
          const detail=String(e.stderr || e.message);
          if(link.platform==='Instagram' && /login|sign.in|rate.limit|private|not available|unavailable|requested content/i.test(detail))
            throw Error('Instagram restricted this Reel. If you have the video file, choose Import video.');
          throw Error(detail.slice(-300));
        }
        finally{s.process=null;}
      }
      if(route==='/clear' && ['host','music'].includes(opts.role)){if(s.files[opts.role])fs.rmSync(s.files[opts.role],{force:true});delete s.files[opts.role];return reply(200,{});}
      if(route==='/music-pick'){
        const {songs,date}=await chart(opts.country,s.abort.signal);
        let song=songs[0],why='Top song on this chart.';
        try{
          const prompt=JSON.stringify({topic:String(opts.topic || '').slice(0,400),songs:songs.map(({rank,title,artist})=>({rank,title,artist}))});
          const picked=JSON.parse((await invocation(s,'music-pick',prompt)).stdout);
          const match=songs.find(row=>row.rank===Number(picked.rank));
          if(match){song=match;why=picked.why;}
        }catch(e){if(s.cancelled)throw e;}
        return reply(200,{song,why,date});
      }
      if(route==='/review'){
        const response=await fetch('http://127.0.0.1:8899/studio/review',{method:'POST',signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(80000)]),headers:{'content-type':'application/json','x-studio-request':'1'},body:JSON.stringify({topic:String(opts.topic || '').slice(0,500),hook:String(opts.hook || '').slice(0,500),banner:String(opts.banner || '').slice(0,500),seconds:Number(opts.seconds)||0})});
        if(!response.ok)throw Error('HEART review is unavailable. Use the local post draft below.');
        return reply(200,await response.json());
      }
      if(route==='/suggest' || route==='/post') return reply(200,JSON.parse((await invocation(s,route.slice(1),String(opts.topic || '').slice(0,500))).stdout));
      if(!['/frame','/preview','/export'].includes(route)) return reply(404,{error:'Unknown operation.'});
      const edit=settings(s,opts),cfg=path.join(s.dir,'edit.json');
      fs.writeFileSync(cfg,JSON.stringify(edit));
      const at=String(Math.max(0,Number(opts.position)||0));
      if(route==='/frame'){const {stdout}=await invocation(s,'frame',cfg,at);res.writeHead(200,{'content-type':'image/jpeg'});return res.end(stdout);}
      if(rendering) return reply(409,{error:'Another Studio render is running.'});
      const dest=path.join(s.dir,'result.mp4'),progress=path.join(s.dir,'progress');
      for(const f of [dest,progress]) fs.rmSync(f,{force:true});
      s.captionSource='';rendering=true;background=true;s.state='running';s.error='';
      (async()=>{
        await prepareAudio(root,s,edit,opts,progress);
        fs.writeFileSync(cfg,JSON.stringify(edit));
        fs.writeFileSync(progress,'Rendering edited video…');
        await invocation(s,route.slice(1),cfg,at,dest,progress);
      })().then(()=>{s.state=s.cancelled?'cancelled':'done';},e=>{s.state=s.cancelled?'cancelled':'error';s.error=e.message;}).finally(()=>{rendering=false;s.busy=false;s.used=Date.now();});
      return reply(202,{});
    }finally{if(!background)s.busy=false;}
  }catch(e){if(!res.headersSent && !res.destroyed) reply(400,{error:e.message});}
}).listen(port,'127.0.0.1');
