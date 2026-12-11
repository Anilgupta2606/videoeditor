import fs from 'node:fs';
import os from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);

const stopper=new URL('./cancel.sh',import.meta.url);
export async function trackJob(session, job){
  const signal=session.abort?.signal;
  const stop=()=>{if(job.child.pid && job.child.exitCode===null && job.child.signalCode===null)
    exec('/bin/sh',[fileURLToPath(stopper),String(job.child.pid)]).catch(()=>{});};
  signal?.addEventListener('abort',stop,{once:true});
  if(signal?.aborted)stop();
  try{return await job;}finally{signal?.removeEventListener('abort',stop);}
}
export async function task(session,bin,args,env=process.env){
  if(session.cancelled)throw Error('Cancelled.');
  const job=exec(bin,args,{env,maxBuffer:8*1024*1024});
  try{return await trackJob(session,job);}catch(e){throw Error(session.cancelled?'Cancelled.':String(e.stderr || e.message).slice(-450));}
}
export async function prepareAudio(root,s,edit,opts,progress){
  const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
  const input=['-v','error','-nostdin','-y','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm','-i',edit.source,'-map','0:a:0','-vn'];
  const dir=path.join(s.dir,path.basename(edit.source)+'.audio');
  if(!opts.captions && !opts.muteVoice)return;
  fs.mkdirSync(dir,{recursive:true});
  async function produce(name,action){
    const output=path.join(dir,name);
    if(!fs.existsSync(output)){
      const scratch=fs.mkdtempSync(path.join(dir,'prepare-'));
      try{await action(scratch);if(s.cancelled)throw Error('Cancelled.');fs.renameSync(path.join(scratch,name),output);}
      finally{fs.rmSync(scratch,{force:true,recursive:true});}
    }
    return output;
  }
  if(opts.captions===true){
    let heart;
    const modulePath=path.join(process.env.HEART_AI_DIR || path.join(os.homedir(),'AI'),'cli/reel.mjs');
    if(opts.captionEngine!=='simple' && fs.existsSync(modulePath))heart=await import(pathToFileURL(modulePath).href).catch(()=>null);
    if(heart)try{
      let timed=[];
      const cache=path.join(dir,'timed-words.json');
      if(fs.existsSync(cache))timed=JSON.parse(fs.readFileSync(cache,'utf8'));
      else{
        const scratch=fs.mkdtempSync(path.join(dir,'words-'));
        try{
          fs.writeFileSync(progress,'Timing words with HEART’s local Whisper model…');
          const wav=path.join(scratch,'original.wav');
          await task(s,ff,[...input,'-ac','1','-ar','16000',wav]);
          const timeout=String(Math.max(180000,(s.media?.duration || 0)*1500));
          const env={...process.env,PATH:path.dirname(ff)+':'+(process.env.PATH || '/usr/bin:/bin')};
          const heard=await task(s,process.execPath,[path.join(root,'bridge/heart-words.mjs'),modulePath,wav,timeout],env);
          timed=JSON.parse(heard.stdout).filter(word=>word.w && Number.isFinite(word.a) && word.b>word.a);
          if(!timed.length){
            const whisper=['/opt/homebrew/bin/whisper-cli','/usr/local/bin/whisper-cli'].find(fs.existsSync);
            const model=path.join(root,'.build/models/ggml-base.bin');
            if(whisper && fs.existsSync(model)){
              const prefix=path.join(scratch,'words');
              await task(s,whisper,['-m',model,'-l','auto','-ml','1','-sow','-oj','-of',prefix,'-f',wav]);
              timed=JSON.parse(fs.readFileSync(prefix+'.json','utf8')).transcription.map(cue=>({w:cue.text.trim(),a:cue.offsets.from/1000,b:cue.offsets.to/1000})).filter(word=>word.w && word.b>word.a);
            }
          }
          if(s.cancelled)throw Error('Cancelled.');
          if(timed.length)fs.writeFileSync(cache,JSON.stringify(timed));
        }finally{fs.rmSync(scratch,{force:true,recursive:true});}
      }
      if(timed.length){
        const preset=['classic','karaoke','pop','boxed','minimal'].includes(opts.captionPreset)?opts.captionPreset:'classic';
        const pos=['high','middle','low'].includes(opts.captionPosition)?opts.captionPosition:'low';
        const ratio=edit.framing!=='Original'?9/16:(s.media.width*(edit.crop?.w || 1))/(s.media.height*(edit.crop?.h || 1));
        const canvas={w:Math.round(1080*Math.max(1,ratio)),h:Math.round(1080*Math.max(1,1/ratio))};
        edit.captionFile=path.join(dir,'speech.ass');
        fs.writeFileSync(edit.captionFile,heart.assFile(heart.cuesFromTimed(timed),'Kohinoor Devanagari',{preset,pos},canvas));
        s.captionSource='HEART '+preset+' captions';
      }
    }catch(error){
      if(s.cancelled || s.abort?.signal.aborted)throw error;
      delete edit.captionFile;
    }
    if(!edit.captionFile){
      s.captionSource='Studio plain captions';
      edit.captionFile=await produce('speech.srt',async scratch=>{
        fs.writeFileSync(progress,'Transcribing the original speech on your Mac…');
        const model=path.join(root,'.build/models/ggml-base.bin');
        const whisper=['/opt/homebrew/bin/whisper-cli','/usr/local/bin/whisper-cli'].find(fs.existsSync);
        if(!whisper || !fs.existsSync(model))throw Error('Install Studio audio tools to generate captions.');
        const wav=path.join(scratch,'speech.wav');
        await task(s,ff,[...input,'-ac','1','-ar','16000',wav]);
        await task(s,whisper,['-m',model,'-l','auto','-ml','36','-sow','-osrt','-of',path.join(scratch,'speech'),'-f',wav]);
        if(!fs.readFileSync(path.join(scratch,'speech.srt'),'utf8').includes('-->'))throw Error('No speech detected for captions.');
      });
    }

  }
  if(opts.muteVoice===true && !edit.mute && !(edit.music && edit.replaceMusic)){
    edit.instrumentalFile=await produce('backing.wav',async scratch=>{
      fs.writeFileSync(progress,'Separating voice from background audio on your Mac…');
      const python=path.join(root,'.build/audio/bin/python');
      if(!fs.existsSync(python))throw Error('Install Studio audio tools for vocal separation.');
      const wav=path.join(scratch,'mix.wav');
      await task(s,ff,[...input,'-ac','2','-ar','44100',wav]);
      await task(s,python,[path.join(root,'bridge/instrumental.py'),wav,path.join(scratch,'backing.wav')],{...process.env,TORCH_HOME:path.join(root,'.build/audio-models')});
    });
  }
}

export async function chart(country,signal){
  if(!['us','in','jp','id','gb'].includes(country))throw Error('Choose a supported chart.');
  const url='https://itunes.apple.com/'+country+'/rss/topsongs/limit=25/json';
  const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
  if(!response.ok)throw Error('Apple’s music chart is currently unavailable.');
  const {feed}=await response.json();
  const songs=feed.entry.map((entry,i)=>({rank:i+1,title:entry['im:name'].label,artist:entry['im:artist'].label,link:entry.id.label}));
  return {songs,date:feed.updated.label};
}

// Revised text keeps its cue boundaries. Recalculate word highlights inside each edited cue.
export async function correctedCaptions(dir,cues,opts,edit,media,plain){
  const modulePath=path.join(process.env.HEART_AI_DIR || path.join(os.homedir(),'AI'),'cli/reel.mjs');
  const heart=opts.captionEngine!=='simple' && fs.existsSync(modulePath) && await import(pathToFileURL(modulePath)).catch(()=>null);
  if(heart?.assFile){
    const events=[];
    for(const cue of cues){
      const words=cue.text.trim().split(/\s+/),step=(cue.end-cue.at)/words.length;
      for(let i=0;i<words.length;i++)events.push({a:cue.at+i*step,b:cue.at+(i+1)*step,words,on:i});
    }
    const ratio=edit.framing!=='Original'?9/16:(media.width*(edit.crop?.w||1))/(media.height*(edit.crop?.h||1));
    const canvas={w:Math.round(1080*Math.max(1,ratio)),h:Math.round(1080*Math.max(1,1/ratio))};
    const style={preset:opts.captionPreset,pos:opts.captionPosition,upper:false};
    let index=0;
    const ass=heart.assFile(events,'Kohinoor Devanagari',style,canvas).split('\n').map(line=>{
      const match=/^Dialogue: 0,(\d+):(\d+):([\d.]+),/.exec(line);
      if(!match)return line;
      const at=3600*Number(match[1])+60*Number(match[2])+Number(match[3]);
      while(index<cues.length-1 && at>=cues[index].end-.005)index++;
      const translation=String(cues[index].translation||'').replace(/[{}\\\r\n]/g,' ').trim();
      return translation?line+'\\N'+translation:line;
    }).join('\n');
    const file=path.join(dir,'corrected.ass');fs.writeFileSync(file,ass);return file;
  }
  const file=path.join(dir,'corrected.srt');fs.writeFileSync(file,plain);return file;
}
