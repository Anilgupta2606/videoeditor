import {withinTrim} from '../edit-session.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {task} from './audio.mjs';

const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
const ffInput=file=>['-nostdin','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm','-i',file];
const round=x=>Math.round(x*100)/100;
export function samplingTimes(duration,cuts) {
  const times=[0,...[.4,1,2,3,5].filter(t=>t<duration-.1)];
  const spread=(values,n)=>values.filter((_,i)=>values.length<=n || Math.floor(i*n/values.length)!==Math.floor((i-1)*n/values.length));
  for(const t of [...spread(cuts,14).map(c=>c+.12),...Array.from({length:16},(_,i)=>(i+.5)*duration/16)]){
    if(t<duration-.08 && times.every(other=>Math.abs(other-t)>.3))times.push(round(t));
  }
  return times.sort((a,b)=>a-b);
}
export function intersect(a,b){return Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));}
export function speechWindows(lines){
  const spans=[];
  for(const line of lines){
    const last=spans.at(-1);
    if(last && line.at-last.end<.35)last.end=Math.max(last.end,line.end);
    else spans.push({at:line.at,end:line.end});
  }
  return spans;
}
async function speech(root,s,file,dir,translate=false){
  const model=path.join(root,'.build/models/ggml-base.bin');
  const whisper=['/opt/homebrew/bin/whisper-cli','/usr/local/bin/whisper-cli'].find(fs.existsSync);
  if(!whisper || !fs.existsSync(model))throw Error('Install Studio audio tools to transcribe speech.');
  const prefix=path.join(dir,'analysis'),wav=prefix+'.wav';
  await task(s,ff,['-v','error','-y',...ffInput(file),'-map','0:a:0','-ac','1','-ar','16000',wav]);
  await task(s,whisper,['-m',model,'-l','auto',...(translate?['-tr']:[]),'-oj','-f',wav,'-of',prefix]);
  return JSON.parse(fs.readFileSync(prefix+'.json','utf8')).transcription.map(c=>({at:c.offsets.from/1000,end:c.offsets.to/1000,text:c.text.trim()})).filter(c=>c.text && c.end>c.at && !/^\[.*\]$/.test(c.text));
}
export async function analyze(root,s,file,media,invoke){
  const dir=fs.mkdtempSync(path.join(s.dir,'inspect-')),notes=[];
  try{
    const result=await task(s,ff,['-v','error',...ffInput(file),'-an','-vf','fps=4,scale=160:-2,scdet=threshold=12,metadata=print:key=lavfi.scd.time:file=-','-f','null','-']);
    const cuts=[...result.stdout.matchAll(/lavfi\.scd\.time=([\d.]+)/g)].map(m=>Number(m[1])).filter(t=>t>.15);
    const times=samplingTimes(media.duration,cuts);
    const frames=JSON.parse((await invoke(s,'vision',file,JSON.stringify(times))).stdout);
    let transcript=[],quiet=[],peaks=[],endingDb=null;
    if(media.audio){
      const audio=await task(s,ff,['-v','info',...ffInput(file),'-vn','-af','aresample=16000,asetnsamples=n=4000:p=0,silencedetect=n=-40dB:d=1.2,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.Peak_level:file=-','-f','null','-']);
      for(const match of audio.stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)){
        const end=Number(match[1]);quiet.push({at:Math.max(0,round(end-Number(match[2]))),end});
      }
      let at=0;
      for(const line of audio.stdout.split('\n')){
        if(line.includes('pts_time:'))at=Number(line.split('pts_time:')[1]);
        if(line.startsWith('lavfi.astats.Overall.Peak_level=')){
          const db=Number(line.split('=')[1]);endingDb=db;
          if(db>=-.15 && (!peaks.length || at-peaks.at(-1)>2))peaks.push(at);
        }
      }
      try{transcript=await speech(root,s,file,dir);}catch(e){if(s.cancelled)throw e;notes.push('Speech transcription was unavailable.');}
    }
    return {media,frames,cuts,transcript,quiet,peaks,endingDb:Number.isFinite(endingDb)?endingDb:null,notes};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
export function report(data,edit={},offset=0,output=false){
  const {frames,transcript,quiet,peaks,cuts,media,endingDb}=data,items=[];
  const add=(at,title,reason,changes)=>items.push({at:round(at),title,reason,changes});
  const first=transcript[0],seen=frames.find(f=>f.faces.length || f.labels.length);
  if(first)add(first.at,'First transcribed speech',first.text);
  if(seen)add(seen.at,'First recognized visual',seen.labels.join(', ') || 'A face is visible in this sample.');
  for(const at of cuts.slice(0,20))add(at,'Scene change','Picture content changed between adjacent samples.');
  for(const q of quiet.slice(0,8)){
    const trimStart=output?0:Number(edit.trimIn||0),trimEnd=output?media.duration:Math.min(edit.trimOut||media.duration,media.duration);
    const change=q.at<=trimStart+.1 && q.end>trimStart && q.end<trimEnd-.35?{trimIn:round(offset+q.end)}:undefined;
    add(q.at,'Quiet interval',round(q.end-q.at)+' seconds below −40 dB. Listen before trimming.',change);
  }
  for(const at of peaks.slice(0,4))add(at,'Peak near full scale','Audio reached −0.15 dBFS or higher. Listen for distortion.');
  if(endingDb>-6 && endingDb!==null)add(Math.max(0,media.duration-.5),'Check the ending','The final audio window still has a strong peak. Listen for an abrupt cut.');
  if(!media.audio)add(0,'Silent video','No audio stream was found.');
  if(!output){
    const choices=[];
    if(first)choices.push({at:first.at,reason:'Speech starts here: '+first.text});
    for(const f of frames.filter(f=>f.at<media.duration-.45 && (f.faces.length || f.labels.length)))choices.push({at:f.at,reason:'Visible in this frame: '+(f.labels.join(', ')||'a face')});
    for(const t of cuts)choices.push({at:t,reason:'A scene change gives this opening a clean starting frame.'});
    const selected=[];
    for(const c of choices){
      if(c.at<Number(edit.trimIn || 0) || c.at>(edit.trimOut || media.duration)-.35 || selected.some(t=>Math.abs(t-c.at)<1))continue;
      selected.push(c.at);add(c.at,'Opening option '+selected.length,c.reason,{trimIn:c.at});
      if(selected.length===3)break;
    }
    const focus=frames.find(f=>f.subject && Math.abs(f.subject.x+f.subject.w/2-.5)>.12);
    if(focus && media.width/media.height>9/16)add(focus.at,'Follow the subject in 9:16','The detected face or salient region is off center. Preview a crop that follows sampled positions.',{framing:'9:16 fill',smartCrop:true});
  }
  for(const f of frames){
    const boxes=[...f.faces,...f.text.map(t=>t.box)];
    const side=edit.hostSide==='right'?.75:.04;
    if(!output && edit.host && boxes.some(b=>intersect(b,{x:side,y:.72,w:.21,h:.22})>.008)){
      add(f.at,'Check host placement','A face or text occupies the host corner in this sample.',{hostSide:side===.04?'right':'left'});break;
    }
  }
  if(output){
    const bannerFrame=frames.find(f=>edit.banner && f.at>=(edit.hook?edit.hookSeconds:0) && f.faces.some(b=>intersect(b,{x:.1,y:edit.bannerLow?.72:.08,w:.8,h:.13})>.015));
    if(bannerFrame)add(bannerFrame.at,'Check banner placement','A face intersects the banner band in this rendered frame.',{bannerLow:!edit.bannerLow});
    const crowded=frames.find(f=>f.text.some(t=>f.faces.some(face=>intersect(t.box,face)>t.box.w*t.box.h*.25)));
    if(crowded)add(crowded.at,'Text crosses a face','Recognized text overlaps a face. Check caption placement here.',edit.captions?{captionPosition:edit.captionPosition==='high'?'low':'high'}:undefined);
    const small=frames.find(f=>f.text.some(t=>t.box.h<.024 && t.value.length>4));
    if(small)add(small.at,'Check small lettering','Detected lettering is under 2.4% of the frame height.');
  }
  if(edit.music && !edit.duckMusic && !edit.mute && !edit.replaceMusic && first)add(first.at,'Preview music ducking','Lower the added music during transcribed speech.',{duckMusic:true});
  return items.sort((a,b)=>a.at-b.at);
}
export function evidence(data){
  const sample=(rows,n)=>rows.length<=n?rows:Array.from({length:n},(_,i)=>rows[Math.round(i*(rows.length-1)/(n-1))]);
  return {duration:round(data.media.duration),visuals:sample(data.frames.map(f=>({at:f.at,labels:f.labels,text:f.text.map(t=>t.value).join(' ').slice(0,110)})).filter(f=>f.labels.length||f.text),18),speech:sample(data.transcript,32).map(c=>({at:c.at,text:c.text.slice(0,130)}))};
}

export function openingSuggestions(ai,observed,start,end,offset){
  const times=new Set([...observed.visuals,...observed.speech].map(row=>row.at));
  const confirmed=value=>{
    if(typeof value!=='string' || !value.trim())return null;
    const at=Number(value);
    return times.has(at) && withinTrim(at,start,end)?at:null;
  };
  const opening=confirmed(ai.opening),payoff=confirmed(ai.payoff),items=[];
  if(opening!==null && ai.hook?.trim())items.push({at:opening,title:'Suggested hook',reason:ai.reason,changes:{trimIn:opening+offset,hook:ai.hook}});
  if(payoff!==null && opening!==null && payoff>opening)items.push({at:payoff,title:'Possible payoff',reason:'Check whether this moment delivers the hook.'});
  return items;
}

export async function transcriptFor(root,s,item){
  if(!item.info.audio)return {cues:[],quiet:[]};
  const dir=fs.mkdtempSync(path.join(s.dir,'transcript-'));
  try{
    const cues=await speech(root,s,item.file,dir);
    const r=await task(s,ff,['-v','info',...ffInput(item.file),'-vn','-af','silencedetect=n=-40dB:d=0.45','-f','null','-']);
    const quiet=Array.from(r.stderr.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g),m=>({at:Math.max(0,Number(m[1])-Number(m[2])),end:Number(m[1])}));
    return {cues,quiet};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}

export async function englishSpeech(root,s,file){
  const dir=fs.mkdtempSync(path.join(s.dir,'english-'));
  try{return await speech(root,s,file,dir,true);}finally{fs.rmSync(dir,{recursive:true,force:true});}
}
