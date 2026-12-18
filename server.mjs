import {intervals,commentaryLines,combine,describePublic} from './bridge/commentary.mjs';
import {heartWrite} from './bridge/heart-write.mjs';
import {script,publicResults,trustedLinks,schedule,topicOf,research,rankVideos,startOf,windows} from './bridge/script.mjs';
import {listMarks,readMark,saveMark} from './bridge/watermarks.mjs';
import {checkTarget,planShorts} from './bridge/short-planner.mjs';
import {filmstrip} from './bridge/filmstrip.mjs';
import {faceRoute} from './bridge/face.mjs';
import {finishingCues} from './bridge/finishing-cues.mjs';
import {frameDelivery,demuxAudio} from './bridge/frame-delivery.mjs';
import {publishingDraft,heartModule} from './bridge/import-post.mjs';
import {accompanyingPost} from './bridge/post-file.mjs';
import {conform,soundMetrics,shotGrade} from './bridge/sequence.mjs';
import {srt} from './sequence.mjs';
import {withinTrim,focusLimit,titleSequence} from './edit-session.mjs';
import {analyze,report,evidence,speechWindows,openingSuggestions,transcriptFor} from './bridge/footage.mjs';
import {task,trackJob,prepareAudio,chart,correctedCaptions} from './bridge/audio.mjs';
import {youtubeID} from './youtube.mjs';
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
import {allowStudio} from './bridge/mobile.mjs';
let mobile;
try{mobile=JSON.parse(fs.readFileSync(path.join(root,'.build/mobile.json'),'utf8'));}
catch(e){if(e.code!=='ENOENT')console.warn('Mobile configuration unavailable.');}
const assets={'/':'index.html','/index.html':'index.html','/edit-session.mjs':'edit-session.mjs','/app.js':'app.js','/studio.css':'studio.css','/feature-help.css':'feature-help.css','/feature-help.mjs':'feature-help.mjs'};
for(const ext of ['html','css','mjs'])assets['/finishing.'+ext]='finishing.'+ext;
for(const name of ['commentary-tab','script-tab','sequence','cut-room','titles','title-fonts','offline-mix','shared-layers','portable','phone-guides','shorts-tab','logo-watermark'])assets['/'+name+'.mjs']=name+'.mjs';
for(const name of fs.readdirSync(path.join(root,'fonts')).filter(name=>name.endsWith('.ttf')))assets['/fonts/'+name]='fonts/'+name;
let fontCatalog;
for(const name of ['subscribe','thumb','closing-badge'])assets['/artwork/'+name+'.png']='artwork/'+name+'.png';
assets['/artwork/studio-logo.svg']='artwork/studio-logo.svg';
for(const style of ['man','woman'])assets['/artwork/faces/'+style+'.jpg']='artwork/faces/'+style+'.jpg';
assets['/face-tab.mjs']='face-tab.mjs';
const types={jpg:'image/jpeg',svg:'image/svg+xml',png:'image/png',ttf:'font/ttf',html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript'};
const base=fs.mkdtempSync(path.join(os.tmpdir(),'heart-web-studio-'));
const sessions=new Map();
let rendering=false;
const defaults={hookFont:"Classic",bannerFont:"Classic",hookBold:true,bannerBold:true,hookItalic:false,bannerItalic:false,hookColor:"#ffffff",bannerColor:"#ffffff",subscribeStyle:"off",smartCrop:false,duckMusic:false,hostSide:'left',bannerLow:false,source:'',host:'',music:'',hook:'',banner:'',watermark:'',hookSeconds:3,trimIn:0,trimOut:0,musicVolume:.35,musicStartOffset:0,mute:false,replaceMusic:false,sharpen:false,grade:'Original',framing:'Original',resolution:'Source',removalStart:0,removalEnd:0,removalEnabled:false,watermarkOpacity:.32};
const roles={presenter:['mp4','mov','m4v','mkv','webm'],logo:['png'],portrait:['jpg','jpeg','png','webp'],cutaway:['mp4','mov','m4v','mkv','webm'],source:['mp4','mov','m4v','mkv','webm'],host:['png','jpg','jpeg','webp','mp4','mov'],music:['wav','mp3','m4a','aac','flac','ogg']};
const mime='application/json';
const invocation=async(s,...args)=>{s.abort.signal.throwIfAborted();const pending=run(worker,args,{encoding:'buffer',maxBuffer:16*1024*1024,env:{...process.env,STUDIO_WEB:'1'}});
  return trackJob(s,pending).catch(e=>{throw Error(s.cancelled?'Cancelled.':String(e.stderr || 'Renderer unavailable').slice(-500));});
};
const nonLatin=text=>Array.from(text).some(c=>/\p{L}/u.test(c)&&!/\p{Script=Latin}/u.test(c));
async function translateEnglish(s,text,share=false){
  const result=await heartWrite('translate',{text},s.abort.signal,share);
  if(!result.text?.trim()||nonLatin(result.text))throw Error('HEART could not translate this passage.');
  return result.text.trim();
}
const downloader=[path.join(root,'.build/tools/bin/yt-dlp'),'/opt/homebrew/bin/yt-dlp','/usr/local/bin/yt-dlp'].find(file=>fs.existsSync(file));
async function scriptResearch(s,topic,articles){
  const links=trustedLinks(articles),key=JSON.stringify([topic,links]);
  if(s.research?.key===key&&Date.now()-s.research.at<900000)return s.research.sources;
  const sources=await research(topic,s.abort.signal,{...await import(heartModule('local.mjs')),extra:await publicResults(topic,s.abort.signal),links});
  if(downloader){
    const {parseIgMeta}=await import(heartModule('reelideas.mjs'));
    const videos=sources.filter(item=>item.kind!=='Web');
    for(let i=0;i<videos.length;i+=3){
      s.abort.signal.throwIfAborted();
      await Promise.all(videos.slice(i,i+3).map(async item=>{
        try{
          const {url}=importLink(item.url);
          const job=run(downloader,['--ignore-config','--no-playlist','--no-cache-dir','--skip-download','--socket-timeout','5','--retries','0','--print','%(id)s|%(duration)s|%(view_count)s|%(like_count)s|%(comment_count)s|%(upload_date)s',url],{timeout:15000});
          const meta=parseIgMeta((await trackJob(s,job)).stdout);
          if(meta)Object.assign(item,{duration:meta.seconds,views:meta.views,date:meta.date||item.date});
        }catch{s.abort.signal.throwIfAborted();}
      }));
    }
  }
  s.abort.signal.throwIfAborted();
  s.research={key,sources,at:Date.now()};
  return sources;
}
async function json(req){
  let text='';
  for await(const chunk of req){text+=chunk;if(text.length>2000000) throw Error('Settings too large.');}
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
  for(const key of ['hook','banner']){
    if(opts[key+'Enabled']===false)result[key]='';
    for(const [suffix,min,max] of [['Scale',.35,3],['X',0,1],['Y',0,1]]){
      const value=opts[key+suffix];
      if(Number.isFinite(value)&&value>=min&&value<=max)result[key+suffix]=value;
    }
  }
  for(const [key,max] of [['stickerSize',125],['badgeSize',160]]){
    result[key]=Number.isFinite(opts[key])?Math.max(50,Math.min(max,opts[key])):100;
  }
  if(!result.host && opts.useDefaultHost===true)result.host=s.defaultHost||'';
  if(opts.brandLogo&&s.files.logo){
    result.logo=s.files.logo;
    const {from,until}=opts.brandLogo;
    if(Number.isFinite(from)&&from>=0)result.logoFrom=from;
    if(Number.isFinite(until)&&until>=0)result.logoUntil=until;
    for(const [key,min,max] of [['X',0,1],['Y',0,1],['Scale',.05,4],['Opacity',0,1]]){
      const value=opts.brandLogo[key.toLowerCase()];
      if(Number.isFinite(value))result['logo'+key]=Math.max(min,Math.min(max,value));
    }
  }
  result.aiFill=opts.aiFill===true;
  if(!result.source) throw Error('Choose a source video.');
  return result;
}
async function defaultHost(s){
  try{
    const {HOST_FILE}=await import(heartModule('commentary.mjs'));
    const file=HOST_FILE();
    s.defaultHost=fs.existsSync(file)?file:'';
  }catch{s.defaultHost='';}
  return !!s.defaultHost;
}
async function inspectMedia(s,which){
  if(which==='export' && !s.lastExport)throw Error('Export an MP4 first to review the finished footage.');
  const file=which==='export'?s.lastExport.file:s.files.source;
  if(!file)throw Error('Import a video first.');
  s.analyses ||= {};
  if(s.analyses[which]?.file===file)return s.analyses[which].data;
  const media=which==='export'?s.lastExport.media:s.media;
  const data=await analyze(root,s,file,media,invocation);
  s.analyses[which]={file,data};
  return data;
}
async function channelReference(profile,signal){
  if(!['anime','mystery'].includes(profile))return null;
  try{
    const r=await fetch('http://127.0.0.1:8899/studio/channel-reference',{method:'POST',headers:{'content-type':'application/json','x-studio-request':'1'},body:JSON.stringify({profile}),signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
    if(r.ok)return await r.json();
  }catch(e){if(signal.aborted)throw e;}
  return {videos:[],note:'Channel comparison unavailable.'};
}
function clearAssets(s){
  for(const role of ['host','music','logo']){
    if(s.files[role])fs.rmSync(s.files[role],{force:true});
    delete s.files[role];
  }
}
function rememberReference(s,file,info,url=''){
  if(!Number.isFinite(info.duration)||info.duration>3600)throw Error('Use a reference up to one hour long.');
  if(s.reference)fs.rmSync(s.reference.file,{force:true});
  s.reference={file,info,url,publicSource:info.publicSource,id:randomUUID()};
  return {id:s.reference.id,duration:info.duration};
}
function publicOriginal(s){
  if(s.draftOnly)return s.publicSource===true;
  const base=s.library?.get('base');
  return base?.file===s.files.source&&base?.publicSource===true;
}
function resetAnalysis(s){
  for(const clip of s.presenters?.values()||[])fs.rmSync(clip.file,{force:true});
  s.presenters=new Map();
  for(const item of s.library?.values()||[])fs.rmSync(item.file,{force:true});
  fs.rmSync(path.join(s.dir,'shot-cache'),{recursive:true,force:true});s.library=new Map();s.sequenceKey=null;
  clearAssets(s);
  if(s.files.source)fs.rmSync(s.files.source+'.audio',{recursive:true,force:true});
  if(s.lastExport)fs.rmSync(s.lastExport.file,{force:true});
  s.lastExport=null;s.analyses={};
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
    if(!allowStudio(req.headers,mobile)) return reply(403,{error:'Unsupported origin.'});
    res.setHeader('cache-control','no-store');
    res.setHeader('x-content-type-options','nosniff');
    if(origin){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
    if(req.method==='OPTIONS'){
      res.writeHead(204,{'access-control-allow-methods':'POST, GET','access-control-allow-headers':'content-type,x-studio-session,x-studio-request,x-studio-operation','access-control-allow-private-network':'true'});return res.end();
    }
    if(req.method==='GET' && Object.hasOwn(assets,route)){
      const file=assets[route];res.writeHead(200,{'content-type':types[file.split('.').pop()]});return fs.createReadStream(path.join(root,file)).pipe(res);
    }
    if(req.method==='GET' && route==='/health') return reply(200,{ok:fs.existsSync(worker)});
    if(req.headers['x-studio-request']!=='1') return reply(403,{error:'Studio request required.'});
    if(req.method==='POST' && route==='/session'){
      if(sessions.size>=64) return reply(429,{error:'Too many open sessions.'});
      const id=randomUUID(),dir=path.join(base,id);fs.mkdirSync(dir);
      sessions.set(id,{id,dir,files:{},used:Date.now()});fontCatalog ||= run(worker,['fonts']).then(r=>JSON.parse(r.stdout)).catch(()=>{fontCatalog=null;return [];});return reply(200,{id,fonts:await fontCatalog,mobileURL:mobile?'https://'+mobile.host+'/':null});
    }
    const s=sessions.get(req.headers['x-studio-session']);
    if(!s) return reply(401,{error:'Session expired. Reload and choose your files again.'});
    s.used=Date.now();
    if(req.method==='POST' && route==='/draft-session'){
      if(!s.files.source||sessions.size>=64||s.draftOnly)return reply(409,{error:'Background suggestions unavailable.'});
      const id=randomUUID(),dir=path.join(base,id);
      fs.mkdirSync(dir);const file=path.join(dir,'source'+path.extname(s.files.source));
      try{fs.linkSync(s.files.source,file);}catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e;}
      sessions.set(id,{id,dir,files:{source:file},media:s.media,used:Date.now(),draftOnly:true,publicSource:publicOriginal(s)});
      return reply(200,{id});
    }
    if(s.draftOnly&&route==='/release-draft'&&req.method==='POST'){
      if(s.busy){s.cancelled=true;s.abort.abort();await s.finished;}
      dispose(s);return reply(200,{});
    }
    if(s.draftOnly&&!['/english-titles','/suggest'].includes(route))return reply(403,{error:'Unavailable in a title session.'});
    if(route==='/watermarks'){
      const name=url.searchParams.get('name');
      if(req.method==='POST')return reply(200,{name:await saveMark(root,name,req)});
      if(req.method==='GET'){
        if(!name)return reply(200,{names:listMarks(root)});
        const {data,type}=readMark(root,name);
        res.writeHead(200,{'content-type':type});return res.end(data);
      }
    }
    if(req.method==='GET'&&route==='/face-gaps')return reply(200,{missing:s.faceGaps||[]});
    if(req.method==='GET'&&route==='/project-media'){
      const asset=s.library?.get(url.searchParams.get('asset'));
      if(!asset)return reply(404,{error:'Project media is missing.'});
      res.writeHead(200,{'content-type':'application/octet-stream','content-length':fs.statSync(asset.file).size,
        'x-media-extension':path.extname(asset.file).slice(1),'access-control-expose-headers':'x-media-extension'});
      return fs.createReadStream(asset.file).on('error',()=>res.destroy()).pipe(res);
    }
    if(req.method==='GET'&&route==='/filmstrip'){
      const page=Number(url.searchParams.get('page')??-1);
      if(!s.files.source||!Number.isSafeInteger(page)||page< -1)return reply(400,{error:'Invalid filmstrip range.'});
      s.stripAbort?.abort();const control=new AbortController();s.stripAbort=control;
      res.once('close',()=>control.abort());
      try{return reply(200,await filmstrip(s.files.source,s.media,page,control.signal));}
      finally{if(s.stripAbort===control)delete s.stripAbort;}
    }
    if(req.method==='GET' && route==='/status'){
      const progress=path.join(s.dir,'progress'),stats=progress+'.encoding';
      let fraction=null;
      if(s.renderSeconds>0&&fs.existsSync(stats)){
        const time=[...fs.readFileSync(stats,'utf8').matchAll(/^out_time_us=(\d+)/gm)].at(-1);
        if(time)fraction=Math.min(.99,Number(time[1])/1e6/s.renderSeconds);
      }
      return reply(200,{state:s.state||'idle',captionSource:s.captionSource,meter:s.mixMeter,fraction,message:s.error||(fs.existsSync(progress)?fs.readFileSync(progress,'utf8'):'Rendering on your Mac…')});
    }
    if(req.method==='GET' && route==='/result' && s.state==='done'){
      const result=path.join(s.dir,'result.mp4');
      res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(result).size});
      return fs.createReadStream(result).on('error',()=>res.destroy()).pipe(res);
    }
    if(req.method!=='POST') return reply(404,{error:'Unknown operation.'});
    const operation=req.headers['x-studio-operation'];
    if(route==='/cancel'){
      if(operation)s.lastCancelled=operation;
      if(s.busy && (!operation || !s.operation || operation===s.operation)){s.cancelled=true;s.abort.abort();await s.finished;}
      return reply(200,{});
    }
    if(operation && operation===s.lastCancelled)return reply(409,{error:'Operation cancelled.'});
    if(s.busy) return reply(409,{error:'The current operation is still running.'});
    s.operation=operation;s.busy=true;s.cancelled=false;s.abort=new AbortController();
    let finish; s.finished=new Promise(resolve=>{finish=resolve;});
    let background=false;
    try{
      if(route==='/finish-audio'){await demuxAudio(s,req,res);return;}
      if(['/frames-start','/frames-add','/frames-end','/frames-drop'].includes(route)){
        const file=await frameDelivery(s,route,url,req);
        if(!file)return reply(200,{ok:true});
        res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(file).size});
        await pipeline(fs.createReadStream(file),res);return;
      }
      if(route==='/finish-delivery'){
        const input=path.join(s.dir,randomUUID()+'.capture'),dest=path.join(s.dir,randomUUID()+'.mp4');
        let size=0,complete=false;
        try{
          await pipeline(req,new Transform({transform(chunk,enc,cb){size+=chunk.length;cb(size>4*1024**3?Error('Maximum capture is 4 GB.'):null,chunk);}}),fs.createWriteStream(input,{flags:'wx'}),{signal:s.abort.signal});
          const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(f=>fs.existsSync(f));
          const args=['-v','error','-nostdin','-protocol_whitelist','file,pipe','-format_whitelist','mov,webm,matroska','-i',input,'-map','0:v:0','-map','0:a:0?','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-c:a','aac'];
          if(url.searchParams.get('normalize')==='1')args.push('-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000');
          await task(s,ff,[...args,'-movflags','+faststart',dest]);
          res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(dest).size});
          await pipeline(fs.createReadStream(dest),res,{signal:s.abort.signal});
          if(s.finishingExport)fs.rmSync(s.finishingExport,{force:true});
          s.finishingExport=dest;complete=true;
        }finally{fs.rmSync(input,{force:true});if(!complete)fs.rmSync(dest,{force:true});}
        return;
      }
      if(route==='/file'){
        const role=url.searchParams.get('role'), ext=url.searchParams.get('ext');
        if(!Object.hasOwn(roles,role) || !roles[role].includes(ext)) throw Error('Unsupported media format.');
        const dest=path.join(s.dir,randomUUID()+'.'+ext);
        let size=0;
        try{
          await pipeline(req,new Transform({transform(chunk,enc,cb){size+=chunk.length;cb(size>(['portrait','logo'].includes(role)?16*1024**2:4*1024**3)?Error('File exceeds the upload limit.'):null,chunk);}}),fs.createWriteStream(dest,{flags:'wx'}),{signal:s.abort.signal});
          const draft={...defaults,source:dest};
          let info={};
          if(role==='source'||role==='cutaway'||role==='presenter'){
            const cfg=path.join(s.dir,'probe.json');fs.writeFileSync(cfg,JSON.stringify(draft));
            info=JSON.parse((await invocation(s,'info',cfg)).stdout);
          }
          if(role==='presenter'){
            const key=url.searchParams.get('key');
            if(!s.presenters||!/^part-\d{1,3}$/.test(key)||!info.audio)throw Error('Choose a presenter video with recorded commentary audio.');
            const old=s.presenters.get(key);
            s.presenters.set(key,{file:dest,info});
            if(old)fs.rmSync(old.file,{force:true});
            return reply(200,info);
          }
          if(role==='source')info.publicSource=url.searchParams.get('public')==='1';
          if(role==='source'&&url.searchParams.get('reference')==='1'){
            s.abort.signal.throwIfAborted();
            return reply(200,rememberReference(s,dest,info));
          }
          if(role==='source' && url.searchParams.has('name')){
            try{info.post=await accompanyingPost(dest,url.searchParams.get('name'),path.join(os.homedir(),'Movies','AI Videos'),path.join(os.homedir(),'Downloads'),s.abort.signal);}
            catch(e){if(s.cancelled)throw e;}
          }
          if(s.cancelled)throw Error('Import cancelled.');
          if(role==='cutaway'){
            const key=url.searchParams.get('key');
            if(!s.library||!/^clip-[a-zA-Z0-9-]{1,80}$/.test(key||''))throw Error('Invalid media reference.');
            const old=s.library.get(key);s.library.set(key,{file:dest,info});
            if(old)fs.rmSync(old.file,{force:true});
            return reply(200,info);
          }
          if(s.files[role]) fs.rmSync(s.files[role],{force:true});
          if(role==='source'){info.hasDefaultHost=await defaultHost(s);resetAnalysis(s);s.library.set('base',{file:dest,info,publicSource:info.publicSource});s.media=info;}
          s.files[role]=dest;s.state='idle';return reply(200,info);
        }catch(e){fs.rmSync(dest,{force:true});throw e;}
      }
      const opts=await json(req);s.abort.signal.throwIfAborted();
      if(route==='/commentary-lines'||route==='/commentary-render'){
        const base=s.library?.get('base');
        if(!base)throw Error('Import the original video first.');
        const ranges=intervals(base.info.duration,opts.start,opts.end);
        if(route==='/commentary-lines'){
          if(!base.shortAnalysis)base.shortAnalysis=base.file===s.files.source?await inspectMedia(s,'source'):await analyze(root,s,base.file,base.info,invocation);
          return reply(200,await commentaryLines(s,base,base.shortAnalysis,ranges,invocation));
        }
        if(opts.count!==ranges.length)throw Error('Match the number of presenter clips to the selected range.');
        const clips=ranges.map((_,i)=>s.presenters.get('part-'+i));
        const dir=fs.mkdtempSync(path.join(s.dir,'commentary-'));
        try{
          const output=await combine(s,base,ranges,clips,opts.gain,dir);
          res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(output).size});
          await pipeline(fs.createReadStream(output),res,{signal:s.abort.signal});
        }finally{fs.rmSync(dir,{recursive:true,force:true});}
        return;
      }
      if(route==='/script-clear'){
        if(s.reference?.id===opts.referenceId){
          fs.rmSync(s.reference.file,{force:true});
          s.reference=null;
        }
        return reply(200,{ok:true});
      }
      if(route==='/script-use'){
        const ref=s.reference;
        if(!ref||ref.id!==opts.referenceId)throw Error('Reference changed. Import it again.');
        const file=path.join(s.dir,randomUUID()+path.extname(ref.file));
        const hasDefaultHost=await defaultHost(s);
        fs.linkSync(ref.file,file);
        if(s.files.source)fs.rmSync(s.files.source,{force:true});
        resetAnalysis(s);s.library.set('base',{...ref,file});s.files.source=file;s.media=ref.info;s.state='idle';
        return reply(200,{...ref.info,hasDefaultHost});
      }
      if(route==='/script-search'||route==='/script'){
        const topic=topicOf(opts.topic),plan=schedule(opts.seconds);
        const base=opts.referenceId?s.reference:s.library?.get('base');
        if(opts.referenceId&&base?.id!==opts.referenceId)throw Error('Reference changed. Import it again.');
        if(route==='/script'&&!base)throw Error('Import the reference footage first.');
        if(route==='/script'&&base.info.duration<opts.seconds)
          throw Error('This reference is '+base.info.duration.toFixed(1)+' seconds. Choose a shorter script or a longer reference. Studio will not invent or loop missing footage.');
        const sources=await scriptResearch(s,topic,opts.articles);
        if(route==='/script-search')return reply(200,{sources,videos:rankVideos(sources,topic,opts.seconds)});
        checkTarget(opts.seconds,base.info.duration);
        if(!base.shortAnalysis)base.shortAnalysis=base.file===s.files.source?await inspectMedia(s,'source'):await analyze(root,s,base.file,base.info,invocation);
        const data=base.shortAnalysis;
        const start=opts.start??startOf(data,opts.seconds,topic);
        if(!Number.isFinite(start)||start<0||start+opts.seconds>base.info.duration)throw Error('Choose a start that leaves enough source footage.');
        const times=plan.flatMap(p=>[.3,2.5,5,7.5,9.6].map(t=>start+p.start+t));
        const frames=JSON.parse((await invocation(s,'vision',base.file,JSON.stringify(times))).stdout);
        const seen=opts.publicWatch===true?null:await describePublic(s,base,intervals(base.info.duration,start,start+opts.seconds));
        const footage=windows(plan,data,start,frames,seen);
        if(opts.publicWatch===true){
          if(!base.url||!base.url.startsWith('https://www.youtube.com/'))throw Error('Extra visual check requires an imported public YouTube link. Uncheck it for other footage.');
          const response=await fetch('http://127.0.0.1:8899/studio/watch-public',{method:'POST',redirect:'error',
            signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(160000)]),
            headers:{'content-type':'application/json','x-studio-request':'1'},
            body:JSON.stringify({id:youtubeID(base.url),start,count:plan.length})});
          if(!response.ok)throw Error('HEART could not watch the YouTube reference. Retry or uncheck the extra visual check.');
          const {scenes}=await response.json();
          footage.forEach((window,i)=>window.seen=scenes[i]);
        }
        const draft=await script(opts,s.abort.signal,{sources,footage,sourceURL:base.url||'',write:(task,input,signal)=>heartWrite(task,input,signal,base.publicSource)});
        return reply(200,{...draft,notes:base.publicSource&&!seen&&!opts.publicWatch?[...data.notes,'Cloud vision unavailable. Used sampled labels, OCR and speech.']:data.notes});
      }
      if(['/face-find','/face-scan','/face-preview','/face-apply','/face-generate'].includes(route)){
        const draw=async(...args)=>(await import(heartModule('sdapi.mjs'))).draw(...args);
        return await faceRoute(route,s,opts,{root,res,reply,draw});
      }
      if(route==='/adopt-finish-export'){
        if(!s.finishingExport)throw Error('No finished render.');
        const saved=path.join(s.dir,randomUUID()+'.mp4'),cfg=path.join(s.dir,'finish-probe.json');
        fs.writeFileSync(cfg,JSON.stringify({...defaults,source:s.finishingExport}));
        const media=JSON.parse((await invocation(s,'info',cfg)).stdout);
        fs.linkSync(s.finishingExport,saved);if(s.lastExport)fs.rmSync(s.lastExport.file,{force:true});
        s.lastExport={file:saved,media,edit:settings(s,opts)};delete s.analyses?.export;return reply(200,{ok:true});
      }
      if(route==='/finish-host'){
        const file=s.files.host||(opts.defaultHost?s.defaultHost:null);
        if(!file)throw Error('No host selected.');
        const ext=path.extname(file).slice(1).toLowerCase();
        res.writeHead(200,{'content-type':({mov:'video/quicktime',mp4:'video/mp4',png:'image/png',webp:'image/webp'})[ext]||'image/jpeg'});
        await pipeline(fs.createReadStream(file),res);return;
      }
      if(route==='/finish-cues'){
        const edit=settings(s,opts);
        if(!s.media.audio)return reply(200,{cues:[]});
        await prepareAudio(root,s,edit,{...opts,captions:true,muteVoice:false},path.join(s.dir,'progress'));
        if(!edit.captionFile)throw Error('Caption timing is unavailable.');
        const ass=edit.captionFile.endsWith('.ass');
        return reply(200,{cues:finishingCues(fs.readFileSync(edit.captionFile,'utf8'),ass),styled:ass});

      }
      if(route==='/export-package'){
        const exported=opts.finishing===true?s.finishingExport:s.lastExport?.file;
        if(!exported || typeof opts.markdown!=='string' || !opts.markdown.trim())throw Error('Export a video and provide its publishing document.');
        const dir=fs.mkdtempSync(path.join(s.dir,'package-'));
        try{
          fs.linkSync(exported,path.join(dir,'edited.mp4'));
          fs.writeFileSync(path.join(dir,'post.md'),opts.markdown,'utf8');
          await run('/usr/bin/zip',['-q','-0','bundle.zip','edited.mp4','post.md'],{cwd:dir,signal:s.abort.signal});
          const archive=path.join(dir,'bundle.zip');
          res.writeHead(200,{'content-type':'application/zip','content-length':fs.statSync(archive).size});
          await pipeline(fs.createReadStream(archive),res,{signal:s.abort.signal});
        }finally{fs.rmSync(dir,{recursive:true,force:true});}
        return;
      }
      if(route==='/import-link' || route==='/youtube'){
        const link=importLink(String(opts.link || ''));
        const bin=downloader;
        if(!bin)throw Error('Install yt-dlp on the Mac to import video links.');
        const dest=path.join(s.dir,randomUUID()+'.mkv');
        try{
          const job=run(bin,['--ignore-config','--js-runtimes','node:'+process.execPath,'--no-playlist','--no-progress','--no-cache-dir','--no-simulate','--print','after_move:%(availability)s','--max-filesize','1G','--match-filter','!is_live & duration <=? 3600','-f','bv*+ba/b','--remux-video','mkv','--merge-output-format','mkv','--ffmpeg-location',fs.existsSync('/opt/homebrew/bin/ffmpeg')?'/opt/homebrew/bin':'/usr/local/bin','-o',dest.slice(0,-3)+'%(ext)s',link.url],{timeout:900000,maxBuffer:1024*1024});
          const download=await trackJob(s,job);
          if(!fs.existsSync(dest))throw Error('The video is unavailable or exceeds the import limit.');
          const cfg=path.join(s.dir,'probe.json');fs.writeFileSync(cfg,JSON.stringify({...defaults,source:dest}));
          const info=JSON.parse((await invocation(s,'info',cfg)).stdout);
          if(info.duration>3600)throw Error('The video exceeds the one-hour import limit.');
          info.publicSource=download.stdout.trim()==='public'||opts.publicSource===true;
          if(opts.reference===true)return reply(200,{...rememberReference(s,dest,info,link.url),name:link.name});
          if(s.files.source)fs.rmSync(s.files.source,{force:true});resetAnalysis(s);s.library.set('base',{file:dest,info,url:link.url,publicSource:info.publicSource});s.files.source=dest;s.media=info;s.state='idle';
          return reply(200,{...info,hasDefaultHost:await defaultHost(s),name:link.name});
        }catch(e){
          fs.rmSync(dest,{force:true});
          if(s.cancelled)throw Error('Import cancelled.');
          const detail=String(e.stderr || e.message);
          if(link.platform==='Instagram' && /login|sign.in|rate.limit|private|not available|unavailable|requested content/i.test(detail))
            throw Error('Instagram restricted this Reel. If you have the video file, choose Import video.');
          throw Error(detail.slice(-300));
        }

      }
      if(route==='/compose'){
        const info=await conform(s,opts.shots,async source=>{
          const cfg=path.join(s.dir,'sequence-probe.json');fs.writeFileSync(cfg,JSON.stringify({...defaults,source}));
          return JSON.parse((await invocation(s,'info',cfg)).stdout);
        });
        return reply(200,info);
      }
      if(route==='/raw-frame'||route==='/filter-sheet'){
        const item=s.library?.get(opts.asset);if(!item||!Number.isFinite(opts.sourceTime))throw Error('Unknown source frame.');
        const cfg=path.join(s.dir,'raw-frame.json');fs.writeFileSync(cfg,JSON.stringify({...defaults,source:item.file}));
        if(route==='/filter-sheet'){
          const sheet=await invocation(s,'filter-sheet',cfg,String(opts.sourceTime));
          return reply(200,JSON.parse(sheet.stdout));
        }
        const {stdout}=await invocation(s,'frame',cfg,String(Math.max(0,opts.sourceTime)));
        res.writeHead(200,{'content-type':'image/jpeg'});return res.end(stdout);
      }
      if(route==='/transcript'||route==='/shot-grade'){
        const item=s.library?.get(opts.asset);
        if(!item)throw Error('Relink the media first.');
        if(route==='/shot-grade'){
          const measured=await shotGrade(s,item.file,opts.at);
          try{
            const ai=await heartWrite('grade',{measured,fields:'exposure -1 to 1, temperature -0.4 to 0.4, saturation 0.75 to 1.25, strength 0 to 1, reason'},s.abort.signal,item.publicSource);
            const bounds={exposure:[-1,1],temperature:[-.4,.4],saturation:[.75,1.25],strength:[0,1]};
            for(const [field,[min,max]] of Object.entries(bounds)){
              const value=Number(ai[field]);if(!String(ai[field]??'').trim()||!Number.isFinite(value)||value<min||value>max)throw Error('Invalid suggestion');
              ai[field]=value;
            }
            return reply(200,{...ai,reason:'HEART suggestion: '+String(ai.reason).slice(0,300)});
          }catch(e){if(s.cancelled)throw e;return reply(200,measured);}
        }
        if(!item.transcript)item.transcript=await transcriptFor(root,s,item);
        return reply(200,item.transcript);
      }
      if(route==='/english-titles'){
        const titles={hook:String(opts.hook||'').slice(0,500),banner:String(opts.banner||'').slice(0,500)};
        const lang=JSON.parse((await invocation(s,'language',JSON.stringify([titles.hook+' '+titles.banner]))).stdout)[0];
        if(nonLatin(titles.hook+titles.banner)||(lang!=='en'&&lang!=='und'))for(const k of ['hook','banner']){
          if(titles[k])titles[k]=await translateEnglish(s,titles[k]);
        }
        return reply(200,titles);
      }
      if(route==='/translate-cue'){
        const text=String(opts.text||'').slice(0,1000),language=String(opts.language||'').slice(0,60);
        if(!text||!language)throw Error('Enter caption text and a target language.');
        const r=await invocation(s,'translation',JSON.stringify({language,text}));
        return reply(200,JSON.parse(r.stdout));
      }
      if(route==='/levels'){
        const file=opts.track==='mix'?s.lastExport?.file:opts.track==='music'?s.files.music:s.files.source;
        if(opts.track==='voice'){
          if(!s.media?.audio)throw Error('This sequence has no audio.');
          const e=settings(s,{}),progress=path.join(s.dir,'progress');
          await prepareAudio(root,s,e,{muteVoice:true},progress);
          return reply(200,await soundMetrics(s,e.source,e.instrumentalFile));
        }
        if(!file)throw Error(opts.track==='mix'?'Export a mix to measure it.':'Choose a track first.');
        return reply(200,await soundMetrics(s,file));
      }
      if(route==='/clear-assets'){
        clearAssets(s);
        return reply(200,{});
      }
      if(route==='/clear' && ['host','music','logo'].includes(opts.role)){if(s.files[opts.role])fs.rmSync(s.files[opts.role],{force:true});delete s.files[opts.role];return reply(200,{});}
      if(route==='/music-pick'){
        const {songs,date}=await chart(opts.country,s.abort.signal);
        let song=songs[0],why='Top song on this chart.';
        try{
          const prompt=JSON.stringify({topic:String(opts.topic || '').slice(0,400),songs:songs.map(({rank,title,artist})=>({rank,title,artist}))});
          const picked=await heartWrite('music',{prompt,schema:'rank (number), why (string)'},s.abort.signal);
          const match=songs.find(row=>row.rank===Number(picked.rank));
          if(match){song=match;why=picked.why;}
        }catch(e){if(s.cancelled)throw e;}
        return reply(200,{song,why,date});
      }
      if(route==='/clear-short-export'){
        if(s.lastExport)fs.rmSync(s.lastExport.file,{force:true});s.lastExport=null;delete s.analyses?.export;return reply(200,{});
      }
      if(route==='/shorts-plan'||route==='/shorts-shot'){
        const base=s.library?.get('base');if(!base)throw Error('Import a source video first.');
        if(route==='/shorts-shot'){
          const {start,end}=opts;
          if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>base.info.duration+.001||end-start<.015||end-start>180.001)throw Error('Choose a source range of up to 180 seconds.');
          const file=path.join(s.dir,randomUUID()+'.mp4');
          try{
            const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
            await task(s,ff,['-v','error','-nostdin','-ss',start.toFixed(6),'-protocol_whitelist','file,pipe','-i',base.file,'-t',(end-start).toFixed(6),'-map','0:v:0','-map','0:a:0?','-vf','scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',file]);
            res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(file).size});await pipeline(fs.createReadStream(file),res,{signal:s.abort.signal});return;
          }finally{fs.rmSync(file,{force:true});}
        }
        checkTarget(opts.seconds,base.info.duration);
        if(!base.shortAnalysis)base.shortAnalysis=await analyze(root,s,base.file,base.info,invocation);
        const result=await planShorts(base.shortAnalysis,opts.seconds,opts.count,opts.mode,async candidates=>{
          try{
            const {order}=await heartWrite('rank',{candidates},s.abort.signal,base.publicSource);
            if(Array.isArray(order))return order;
            return typeof order==='string'?order.split(',').map(x=>x.trim()).filter(x=>/^\d+$/.test(x)).map(Number):[];
          }catch(e){if(s.abort.signal.aborted)throw e;return [];}
        });
        return reply(200,result);
      }
      if(route==='/inspect'){
        const which=opts.which==='export'?'export':'source';
        const data=await inspectMedia(s,which),isExport=which==='export';
        const edit=isExport?s.lastExport.edit:{...settings(s,opts),captions:opts.captions,captionPosition:opts.captionPosition};
        const items=report(data,edit,isExport?edit.trimIn:0,isExport);
        try{
          const start=isExport?0:edit.trimIn,end=isExport?data.media.duration:Math.min(edit.trimOut||data.media.duration,data.media.duration);
          const inside=row=>withinTrim(row.at,start,end);
          const observed=evidence({...data,frames:data.frames.filter(inside),transcript:data.transcript.filter(inside)});
          if(observed.visuals.length || observed.speech.length){
            const ai=await heartWrite('opening',{observed},s.abort.signal,!isExport&&publicOriginal(s));
            items.push(...openingSuggestions(ai,observed,start,end,isExport?edit.trimIn:0));
          }
        }catch(e){if(s.cancelled)throw e;}
        return reply(200,{which,items:items.sort((a,b)=>a.at-b.at),frames:data.frames.length,notes:data.notes,offset:isExport?edit.trimIn:0});
      }
      if(route==='/review'){
        const data=await inspectMedia(s,'export');
        const response=await fetch('http://127.0.0.1:8899/studio/review',{method:'POST',signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(80000)]),headers:{'content-type':'application/json','x-studio-request':'1'},body:JSON.stringify({topic:String(opts.topic || '').slice(0,500),hook:String(s.lastExport.edit.hook || '').slice(0,500),banner:String(s.lastExport.edit.banner || '').slice(0,500),seconds:data.media.duration,observations:evidence(data),findings:report(data,s.lastExport.edit,s.lastExport.edit.trimIn,true).slice(0,20).map(({at,title,reason})=>({at,title,reason}))})});
        if(!response.ok)throw Error('HEART review is unavailable. Use the local post draft below.');
        return reply(200,await response.json());
      }
      if(route==='/suggest'||route==='/post'){
        const which=route==='/post'&&s.lastExport?'export':'source';
        const data=await inspectMedia(s,which);
        const observed=evidence(data);
        const rows=[...observed.speech,...observed.visuals].filter(row=>row.text);
        if(rows.length){
          const text=rows.map(row=>row.text).join(' ');
          const [lang]=JSON.parse((await invocation(s,'language',JSON.stringify([text]))).stdout);
          if(nonLatin(text)||!['en','und'].includes(lang)){
            const english=await translateEnglish(s,text,which==='source'&&publicOriginal(s));
            observed.speech=[{at:rows[0].at,text:english}];
            for(const row of observed.visuals)row.text='';
          }
        }
        const channel=await channelReference(opts.profile,s.abort.signal);
        const share=which==='source'&&publicOriginal(s);
        const draft=await publishingDraft(observed,(_,context)=>heartWrite('titles',share?{observations:context.observations}:context,s.abort.signal,share),Array.isArray(opts.previous)?opts.previous:[],channel?.videos||[]);
        return reply(200,{...draft,which,channel});
      }
      if(!['/layout-frame','/frame','/preview','/export','/mix-check'].includes(route)) return reply(404,{error:'Unknown operation.'});
      if(Array.isArray(opts.focusOverrides) && opts.focusOverrides.length>focusLimit)throw Error('A project can have at most 48 tracking corrections.');
      const original=route==='/preview' && opts.original===true;
      const edit=original?{...defaults,source:s.files.source}:settings(s,opts),cfg=path.join(s.dir,'edit.json');
      if(opts.finishBase||opts.finishBed){
        edit.logo='';edit.host='';edit.hook='';edit.banner='';edit.watermark='';edit.subscribeStyle='off';
        if(opts.finishBase){if(edit.music&&edit.replaceMusic)edit.mute=true;edit.music='';}
        else edit.bedOnly=true;
      }
      const ranges=original?{}:opts.layers||{};
          edit.layers={};
          for(const key of ['hook','banner','watermark','host','sticker','badge']){
            const r=ranges[key];
            if(r && [r.start,r.end,r.x,r.y].every(Number.isFinite) && r.start>=0 && r.end>r.start && r.x>=0 && r.x<=1 && r.y>=0 && r.y<=1)edit.layers[key]={start:r.start,end:r.end,x:r.x,y:r.y,rotation:Number.isFinite(r.rotation)?r.rotation%360:0};
          }
      if(!original&&!opts.finishBase&&!opts.finishBed&&[opts.extraHooks,opts.extraBanners].some(rows=>Array.isArray(rows)&&rows.some(row=>row?.text?.trim?.()))){
        edit.titleCues=titleSequence({...edit,hookEnabled:opts.hookEnabled,bannerEnabled:opts.bannerEnabled,extraHooks:opts.extraHooks,extraBanners:opts.extraBanners,titleTransition:opts.titleTransition},s.media.duration,edit.layers);
      }
      fs.writeFileSync(cfg,JSON.stringify(edit));
      const at=String(Math.max(0,Number(opts.position)||0));
      if(route==='/frame'||route==='/layout-frame'){const {stdout}=await invocation(s,route.slice(1),cfg,at);res.writeHead(200,{'content-type':'image/jpeg'});return res.end(stdout);}
      if(rendering) return reply(409,{error:'Another Studio render is running.'});
      const dest=path.join(s.dir,'result.mp4'),progress=path.join(s.dir,'progress');
      s.renderSeconds=Math.min(edit.trimOut||s.media.duration,s.media.duration)-edit.trimIn;
      for(const f of [dest,progress,progress+'.encoding']) fs.rmSync(f,{force:true});
      s.mixMeter=null;s.captionSource='';rendering=true;background=true;s.state='running';s.error='';
      (async()=>{
        const track=edit.smartCrop && !edit.crop && edit.framing==='9:16 fill';
        const duck=edit.duckMusic && edit.music && !edit.mute && !edit.replaceMusic && !opts.muteVoice;
        if(track || duck){
          fs.writeFileSync(progress,'Analyzing the source for framing and speech…');
          const data=await inspectMedia(s,'source');
          if(track){
            edit.focusPoints=data.frames.filter(f=>f.subject).map(f=>({at:f.at,x:f.subject.x+f.subject.w/2,y:f.subject.y+f.subject.h/2}));
            for(const p of (Array.isArray(opts.focusOverrides)?opts.focusOverrides:[])){
              if(![p?.at,p?.x,p?.y].every(Number.isFinite) || p.at<0 || p.at>s.media.duration || p.x<0 || p.x>1 || p.y<0 || p.y>1)continue;
              edit.focusPoints=edit.focusPoints.filter(q=>Math.abs(q.at-p.at)>.15);
              edit.focusPoints.push({at:p.at,x:p.x,y:p.y});
            }
            edit.focusPoints.sort((a,b)=>a.at-b.at);
            if(!edit.focusPoints.length)throw Error('No visual subject found for automatic framing. Choose 9:16 fill or draw a crop.');
          }
          if(duck){
            edit.speechSpans=speechWindows(data.transcript);
            if(!edit.speechSpans.length)throw Error('No transcribed speech found for ducking. Clear music ducking to render at a fixed level.');
          }
        }
        if(!original){
          const custom=opts.captions && Array.isArray(opts.editedCues);
          await prepareAudio(root,s,edit,custom?{...opts,captions:false}:opts,progress);
          if(custom && opts.editedCues.length){
            const cues=opts.editedCues.filter(c=>Number.isFinite(c?.at)&&Number.isFinite(c?.end)&&typeof c.text==='string'&&c.text.trim()&&c.end>c.at).sort((a,b)=>a.at-b.at);
            const contents=srt(cues);
            if(contents){edit.captionFile=await correctedCaptions(s.dir,cues,opts,edit,s.media,contents);s.captionSource='Edited captions';}
          }
          edit.captionPlacement=['low','middle','high'].includes(opts.captionPosition)?opts.captionPosition:'low';
          const automation=opts.musicAutomation;
          if(Array.isArray(automation))edit.musicAutomation=automation.slice(0,200).filter(r=>[r.start,r.end,r.gain,r.fadeIn,r.fadeOut].every(Number.isFinite)&&r.start>=0&&r.end>r.start&&r.gain>=0&&r.gain<=2&&r.fadeIn>=0&&r.fadeOut>=0);
        }
        edit.proxy=route==='/preview'&&opts.proxy===true;
        fs.writeFileSync(cfg,JSON.stringify(edit));
        fs.writeFileSync(progress,'Rendering edited video…');
        await invocation(s,route==='/mix-check'||(route==='/preview'&&opts.fullTimeline===true)?'export':route.slice(1),cfg,at,dest,progress);
        if(route==='/mix-check')s.mixMeter=await soundMetrics(s,dest);
        if(route==='/export' && !s.cancelled){
          const probe=path.join(s.dir,'export-probe.json');
          fs.writeFileSync(probe,JSON.stringify({...defaults,source:dest}));
          const media=JSON.parse((await invocation(s,'info',probe)).stdout);
          const saved=path.join(s.dir,randomUUID()+'.mp4');
          fs.linkSync(dest,saved);
          if(s.lastExport)fs.rmSync(s.lastExport.file,{force:true});
          s.lastExport={file:saved,media,edit:{...edit,captions:opts.captions,captionPosition:opts.captionPosition}};
        }
      })().then(()=>{s.state=s.cancelled?'cancelled':'done';},e=>{s.state=s.cancelled?'cancelled':'error';s.error=e.message;}).finally(()=>{rendering=false;s.busy=false;s.used=Date.now();finish();});
      return reply(202,{});
    }finally{if(!background){s.busy=false;finish();}}
  }catch(e){if(!res.headersSent && !res.destroyed) reply(400,{error:e.message});}
}).listen(port,'127.0.0.1');
