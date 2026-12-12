import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {task} from './audio.mjs';
import {newShot,seconds} from '../sequence.mjs';
const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
const safeInput=file=>['-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm','-i',file];
function number(v,min,max){
  if(!Number.isFinite(v)||v<min||v>max)throw Error('Shot setting outside its supported range.');
  return v;
}
export function validate(shots,library){
  if(!Array.isArray(shots)||!shots.length||shots.length>200)throw Error('A sequence needs 1–200 shots.');
  return shots.map(raw=>{
    const {asset,start,end}=raw,media=library.get(asset)?.info;
    if(!media)throw Error('Relink the missing media before rendering.');
    number(start,0,media.duration);number(end,start+.015,media.duration+.01);
    const shot=newShot(asset,start,Math.min(end,media.duration));
    for(const [key,min,max] of [['speed',.5,2],['zoomIn',1,3],['zoomOut',1,3],['x',0,1],['y',0,1],['exposure',-2,2],['temperature',-1,1],['saturation',0,2],['strength',0,1],['gain',0,2],['musicGain',0,2],['fadeIn',0,60],['fadeOut',0,60],['musicFadeIn',0,60],['musicFadeOut',0,60]])shot[key]=number(raw[key]??shot[key],min,max);
    if(raw.crop){
      const {x,y,w,h}=raw.crop;
      number(x,0,1);number(y,0,1);number(w,.005,1);number(h,.005,1);
      if(x+w>1.000001 || y+h>1.000001)throw Error('The shot crop must fit inside its source frame.');
      shot.crop={x,y,w,h};
    }
    if(raw.cutaway){if(!library.has(raw.cutaway))throw Error('Relink the cutaway video.');shot.cutaway=raw.cutaway;shot.cutawayStart=number(raw.cutawayStart||0,0,86400);}
    return shot;
  });
}
async function segment(s,dir,shot,base,index){
  const src=s.library.get(shot.asset),visual=shot.cutaway?s.library.get(shot.cutaway):src;
  const {width:w,height:h}=base,rate=base.rate||'30',d=seconds(shot),duration=shot.end-shot.start;
  const args=['-v','error','-nostdin','-ss',shot.start.toFixed(6),...safeInput(src.file)];
  if(shot.cutaway)args.push('-stream_loop','-1','-ss',(shot.cutawayStart%visual.info.duration).toFixed(6),...safeInput(visual.file));
  let audio='0:a:0';
  if(!src.info.audio){audio=shot.cutaway?'2:a':'1:a';args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');}
  const k=shot.strength,filters=[`trim=duration=${duration}`,`setpts=(PTS-STARTPTS)/${shot.speed}`,`fps=${rate}`,`scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2`,`pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`,'setsar=1'];
  if(shot.crop){
    const {x,y,w:width,h:height}=shot.crop;
    filters.unshift(`crop=w='max(2,trunc(iw*${width}/2)*2)':h='max(2,trunc(ih*${height}/2)*2)':x=iw*${x}:y=ih*${y}`);
  }
  if(shot.zoomIn!==1||shot.zoomOut!==1)filters.push(`zoompan=z='${shot.zoomIn}+(${shot.zoomOut}-${shot.zoomIn})*min(1,it/${d})':x='(iw-iw/zoom)*${shot.x}':y='(ih-ih/zoom)*${shot.y}':d=1:s=${w}x${h}:fps=${rate}`);
  if(k && (shot.exposure||shot.saturation!==1))filters.push(`eq=gamma=${2**(shot.exposure*k)}:saturation=${1+(shot.saturation-1)*k}`);
  if(k && shot.temperature)filters.push(`colorbalance=rm=${shot.temperature*k*.18}:bm=${-shot.temperature*k*.18}`);
  const sound=[`atrim=duration=${duration}`,'asetpts=PTS-STARTPTS',`atempo=${shot.speed}`,'aresample=48000','aformat=channel_layouts=stereo',`volume=${shot.gain}`,'apad',`atrim=duration=${d}`];
  if(shot.fadeIn)sound.push(`afade=in:st=0:d=${Math.min(d,shot.fadeIn)}`);
  if(shot.fadeOut)sound.push(`afade=out:st=${Math.max(0,d-shot.fadeOut)}:d=${Math.min(d,shot.fadeOut)}`);
  const name='shot-'+index+'.mkv';
  await task(s,ff,[...args,'-filter_complex',`[${shot.cutaway?'1':'0'}:v:0]${filters.join(',')},tpad=stop_mode=clone:stop_duration=0.1[v];[${audio}]${sound.join(',')}[a]`,'-map','[v]','-map','[a]','-t',d.toFixed(6),'-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-c:a','pcm_s16le',path.join(dir,name)]);
  return name;
}
export async function conform(s,raw,probe){
  const shots=validate(raw,s.library),base=s.library.get('base'),key=createHash('sha256').update(JSON.stringify(shots.map(shot=>[shot,s.library.get(shot.asset).file,s.library.get(shot.cutaway)?.file]))).digest('hex');
  if(s.sequenceKey===key)return s.media;
  const simple=shots.length===1 && JSON.stringify(shots[0])===JSON.stringify(newShot('base',0,base.info.duration));
  const dir=fs.mkdtempSync(path.join(s.dir,'assemble-')),cache=path.join(s.dir,'shot-cache'),used=new Set();
  fs.mkdirSync(cache,{recursive:true});
  let dest=base.file,info=base.info;
  try{
    if(!simple){
      const entries=[];
      for(const [i,shot] of shots.entries()){
        const hash=createHash('sha256').update(JSON.stringify([shot,s.library.get(shot.asset).file,s.library.get(shot.cutaway)?.file])).digest('hex')+'.mkv';
        const saved=path.join(cache,hash),local='part-'+i+'.mkv';
        if(!fs.existsSync(saved))fs.renameSync(path.join(dir,await segment(s,dir,shot,base.info,i)),saved);
        fs.linkSync(saved,path.join(dir,local));used.add(hash);entries.push("file '"+local+"'");
      }
      fs.writeFileSync(path.join(dir,'cuts.txt'),entries.join('\n'));
      dest=path.join(s.dir,randomUUID()+'.mkv');
      await task(s,ff,['-v','error','-f','concat','-safe','1','-i',path.join(dir,'cuts.txt'),'-c','copy',dest]);
      info=await probe(dest);
    }
    if(s.cancelled)throw Error('Cancelled.');
    if(s.files.source!==base.file && s.files.source!==dest){fs.rmSync(s.files.source+'.audio',{recursive:true,force:true});fs.rmSync(s.files.source,{force:true});}
    s.files.source=dest;s.media=info;s.sequenceKey=key;s.analyses={};
    for(const file of fs.readdirSync(cache))if(!used.has(file))fs.rmSync(path.join(cache,file),{force:true});
    return info;
  }catch(e){if(dest!==base.file)fs.rmSync(dest,{force:true});throw e;}
  finally{fs.rmSync(dir,{recursive:true,force:true});}
}
export async function soundMetrics(s,file,backing){
  const mix=backing?['-i',backing,'-filter_complex','[1:a]volume=-1[invert];[0:a][invert]amix=inputs=2:normalize=0,']:['-af',''];
  const head=mix.pop();
  const a=await task(s,ff,['-hide_banner','-nostats','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,wav,mp3,aac,flac,ogg','-i',file,'-vn',...mix,head+'aresample=8000,asetnsamples=n=2000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-,ebur128=peak=true:framelog=verbose','-f','null','-']);
  const levels=[...a.stdout.matchAll(/RMS_level=([^\s]+)/g)].map(m=>Math.max(-60,Number(m[1])));
  const step=Math.max(1,Math.ceil(levels.length/240));
  return {levels:levels.filter((_,i)=>i%step===0).map((_,i)=>Math.max(...levels.slice(i*step,(i+1)*step))),lufs:a.stderr.match(/Integrated loudness:\s*I:\s*([\d.-]+)/)?.[1],peak:a.stderr.match(/True peak:\s*Peak:\s*([\d.-]+)/)?.[1]};
}
export async function shotGrade(s,file,at){
  const r=await task(s,ff,['-v','error','-ss',number(at,0,86400).toFixed(6),...safeInput(file),'-frames:v','1','-vf','signalstats,metadata=print:file=-','-f','null','-']);
  const y=Number(r.stdout.match(/YAVG=([\d.]+)/)?.[1]);
  if(!Number.isFinite(y))throw Error('No frame available for color measurement.');
  const stats=Object.fromEntries([...r.stdout.matchAll(/signalstats\.(YLOW|YHIGH|SATAVG|UAVG|VAVG)=([\d.]+)/g)].map(m=>[m[1],Number(m[2])]));
  return {stats,temperature:0,saturation:1,strength:1,exposure:y<70?.5:y>182?-.4:0,reason:'Sampled frame average luma '+Math.round(y)+' / 255.'};
}
