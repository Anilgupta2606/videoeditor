import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);

async function task(session,bin,args,env=process.env){
  if(session.cancelled)throw Error('Cancelled.');
  const job=exec(bin,args,{env,maxBuffer:8*1024*1024});
  session.process=job.child;
  try{return await job;}catch(e){throw Error(session.cancelled?'Cancelled.':String(e.stderr || e.message).slice(-450));}
  finally{if(session.process===job.child)session.process=null;}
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
