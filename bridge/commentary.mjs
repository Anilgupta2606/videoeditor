import fs from 'node:fs';
import path from 'node:path';
import {task} from './audio.mjs';
import {windows} from './script.mjs';
import {heartWrite} from './heart-write.mjs';

const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(file=>fs.existsSync(file));
const input=file=>['-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm','-i',file];
export function intervals(duration,start=0,end=duration){
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration+.001||end-start<.1||end-start>3600)
    throw Error('Choose a valid range within the original, up to one hour.');
  const ranges=[];
  for(let from=start;from<end-.001;from+=10){
    const to=Math.min(end,from+10);
    ranges.push({from,to,words:Math.floor((to-from)*2.2)});
  }
  return ranges;
}

export async function commentaryLines(s,base,data,ranges,invoke,write=heartWrite){
  const parts=[],notes=[...data.notes];
  for(let i=0;i<ranges.length;i+=6){
    const batch=ranges.slice(i,i+6);
    s.abort.signal.throwIfAborted();
    const times=batch.flatMap(({from,to})=>[.05,.25,.5,.75,.92].map(f=>from+(to-from)*f));
    const frames=JSON.parse((await invoke(s,'vision',base.file,JSON.stringify(times))).stdout);
    const seen=await describePublic(s,base,batch);
    if(base.publicSource&&!seen&&!notes.includes('Cloud vision unavailable. Used frame labels, OCR and available speech.'))notes.push('Cloud vision unavailable. Used frame labels, OCR and available speech.');
    const footage=windows(batch.map(r=>({start:r.from,end:r.to})),data,0,frames,seen)
      .map((w,j)=>({...w,words:batch[j].words}));
    const result=await write('commentary',{footage,first:i===0,last:i+batch.length===ranges.length,previous:parts.at(-1)?.voice},s.abort.signal,base.publicSource);
    if(result.parts?.length!==batch.length||!Array.isArray(result.parts))throw Error('HEART could not support the commentary from this passage. Try a clearer range.');
    for(const [j,line] of result.parts.entries()){
      if(![line?.voice,line?.tone,line?.reaction].every(x=>typeof x==='string'&&x.trim()))throw Error('HEART returned an incomplete commentary line.');
      const range=batch[j];
      parts.push({...range,voice:range.words?line.voice:'',tone:line.tone,reaction:line.reaction,observations:footage[j]});
    }
  }
  return {parts,notes};
}

export async function combine(s,base,ranges,clips,gain,dir){
  if(!ff)throw Error('Install FFmpeg on the Mac.');
  if(!Number.isFinite(gain)||gain<0||gain>1)throw Error('Invalid original volume.');
  if(clips.length!==ranges.length)throw Error('Choose one presenter clip per interval.');
  const list=[];
  for(const [i,{from,to}] of ranges.entries()){
    const clip=clips[i],d=(to-from).toFixed(6);
    if(!clip?.info.audio)throw Error('Presenter clip '+(i+1)+' needs a voice track.');
    if(clip.info.duration+.25<to-from)throw Error('Presenter clip '+(i+1)+' is short. Supply at least '+(to-from).toFixed(1)+' seconds.');
    // Re-encode one pair at a time. PCM avoids encoder padding at the joins.
    const filters=[
      '[0:v]fps=30,scale=1080:960:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1080:960:(ow-iw)/2:(oh-ih)/2,setsar=1,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1[top]',
      '[1:v]fps=30,scale=1080:960:force_original_aspect_ratio=increase:force_divisible_by=2,crop=1080:960,setsar=1,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1[bottom]',
      '[top][bottom]vstack=inputs=2:shortest=1,format=yuv420p[out]',
      '[1:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,apad,atrim=duration='+d+'[voice]'
    ];
    const mix=base.info.audio&&gain>0;
    if(mix)filters.push('[0:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,volume='+gain+'[source]',
      '[voice][source]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:latency=1[mix]');
    const name='pair-'+i+'.mkv';
    await task(s,ff,['-v','error','-nostdin','-ss',from.toFixed(6),...input(base.file),...input(clip.file),
      '-filter_complex',filters.join(';'),'-map','[out]','-map',mix?'[mix]':'[voice]','-t',d,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','17','-c:a','pcm_s16le',path.join(dir,name)]);
    list.push('file '+name,'duration '+d);
  }
  const manifest=path.join(dir,'join.txt'),output=path.join(dir,'commentary.mp4');
  fs.writeFileSync(manifest,list.join('\n')+'\n');
  await task(s,ff,['-v','error','-nostdin','-f','concat','-safe','1','-i',manifest,'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',output]);
  return output;
}

// One row per interval, with early, middle and late samples.
export async function describePublic(s,base,ranges){
  if(!base.publicSource||!ff)return null;
  const dir=fs.mkdtempSync(path.join(s.dir,'public-samples-'));
  try{
    const jpeg=path.join(dir,'sheet.jpg');
    const start=ranges[0].from;
    const times=ranges.flatMap(r=>[.1,.5,.85].map(f=>r.from-start+f*(r.to-r.from)));
    const select=times.map((t,i)=>'eq(selected_n,'+i+')*gte(t,'+t.toFixed(5)+')').join('+');
    await task(s,ff,['-v','error','-nostdin','-ss',start.toFixed(6),...input(base.file),'-an',
      '-vf',"trim=duration="+(ranges.at(-1).to-start)+",tpad=stop_mode=clone:stop_duration=0.2,select='"+select+"',scale=384:300:force_original_aspect_ratio=decrease,pad=384:300:(ow-iw)/2:(oh-ih)/2,tile=3x"+ranges.length,
      '-frames:v','1','-q:v','3',jpeg]);
    const response=await fetch('http://127.0.0.1:8899/studio/public-frames',{method:'POST',redirect:'error',
      headers:{'content-type':'application/json','x-studio-request':'1'},signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(150000)]),
      body:JSON.stringify({count:ranges.length,jpeg:fs.readFileSync(jpeg,'base64')})});
    if(response.ok)return (await response.json()).scenes;
  }catch{s.abort.signal.throwIfAborted();}
  finally{fs.rmSync(dir,{recursive:true,force:true});}
  return null;
}
