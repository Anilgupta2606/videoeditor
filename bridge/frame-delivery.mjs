import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {task} from './audio.mjs';

const ffmpeg='/opt/homebrew/bin/ffmpeg';
async function encode(s,args){
  const bin=await fs.access(ffmpeg).then(()=>ffmpeg,()=>'/usr/local/bin/ffmpeg');
  await task(s,bin,['-v','error','-nostdin',...args]);
}
function integer(url,key,min,max){
  const value=Number(url.searchParams.get(key));
  if(!Number.isInteger(value)||value<min||value>max)throw Error('Invalid '+key);
  return value;
}
async function upload(req,file,max){
  const out=await fs.open(file,'wx');
  try{
    let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>max)throw Error('Upload too large.');await out.writeFile(chunk);}
    if(!size)throw Error('Empty upload.');
  }finally{await out.close();}
}
export async function frameDelivery(s,route,url,req){
  if(route==='/frames-start'){
    const fps=integer(url,'fps',1,120),total=integer(url,'total',1,432000);
    if(s.frameJob)await fs.rm(s.frameJob.dir,{recursive:true,force:true});
    s.frameJob={fps,total,count:0,segments:[],dir:await fs.mkdtemp(path.join(s.dir,'frames-'))};
    return;
  }
  const j=s.frameJob;if(!j)throw Error('Start a frame render first.');
  if(route==='/frames-drop'){await fs.rm(j.dir,{recursive:true,force:true});delete s.frameJob;return;}
  if(route==='/frames-add'){
    const start=integer(url,'start',0,j.total-1),count=integer(url,'count',1,60);
    if(start!==j.count||start+count>j.total)throw Error('Frame batch is out of sequence.');
    const input=path.join(j.dir,randomUUID()+'.pngs'),name='part-'+start+'.mp4',output=path.join(j.dir,name);
    try{
      await upload(req,input,256*1024**2);
      await encode(s,['-max_pixels','67108864','-f','image2pipe','-framerate',String(j.fps),'-c:v','png','-i',input,'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-frames:v',String(count),'-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-y',output]);
      const probe=await fs.access(ffmpeg).then(()=>ffmpeg,()=>'/usr/local/bin/ffmpeg');
      const meta=await task(s,probe.replace(/ffmpeg$/,'ffprobe'),['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames,width,height','-of','json',output]);
      const [video]=JSON.parse(meta.stdout).streams;
      if(Number(video?.nb_frames)!==count)throw Error('Encoded batch is missing frames.');
      const shape=video.width+'x'+video.height;
      if(j.shape&&j.shape!==shape)throw Error('Frame dimensions changed during export.');
      j.shape=shape;j.count+=count;j.segments.push(name);
    }finally{await fs.rm(input,{force:true});}
    return;
  }
  if(j.count!==j.total)throw Error('Missing frames.');
  const audio=path.join(j.dir,'mix.wav'),list=path.join(j.dir,'list.txt'),dest=path.join(s.dir,randomUUID()+'.mp4');
  try{
    await upload(req,audio,2**31);
    await fs.writeFile(list,j.segments.map(n=>"file '"+n+"'").join('\n'));
    await encode(s,['-f','concat','-safe','1','-i',list,'-f','wav','-i',audio,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac',...(url.searchParams.get('normalize')==='1'?['-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000']:[]),'-movflags','+faststart',dest]);
    if(s.finishingExport)await fs.rm(s.finishingExport,{force:true});s.finishingExport=dest;
    return dest;
  }finally{await fs.rm(j.dir,{recursive:true,force:true});delete s.frameJob;}
}

export async function demuxAudio(s,req,res){
  const dir=await fs.mkdtemp(path.join(s.dir,'audio-')),input=path.join(dir,'input'),out=path.join(dir,'audio.wav');
  try{
    await upload(req,input,4*1024**3);
    const bin=await fs.access(ffmpeg).then(()=>ffmpeg,()=>'/usr/local/bin/ffmpeg');
    const safe=['-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,mp3,wav,aac,flac,ogg'];
    const info=await task(s,bin.replace(/ffmpeg$/,'ffprobe'),['-v','error',...safe,'-select_streams','a:0','-show_entries','stream=index','-of','csv=p=0',input]);
    if(!info.stdout.trim()){res.writeHead(204);res.end();return;}
    await encode(s,[...safe,'-i',input,'-map','0:a:0','-vn','-ar','48000','-ac','2',out]);
    const {pipeline}=await import('node:stream/promises'),{createReadStream}=await import('node:fs');
    res.writeHead(200,{'content-type':'audio/wav'});await pipeline(createReadStream(out),res);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
}
