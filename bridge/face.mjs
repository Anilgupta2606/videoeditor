import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {pipeline} from 'node:stream/promises';
import {task} from './audio.mjs';

export async function faceRoute(route,s,opts,{root,res,reply,draw}){
  if(route==='/face-generate'){
    if(!['man','woman'].includes(opts.style) || typeof opts.text!=='string' || opts.text.length>500)throw Error('Choose a portrait style and a short description.');
    const prompt='Photographic headshot of one fictional adult '+opts.style+', '+opts.text+', facing camera, both eyes visible, neutral expression, closed mouth, soft even light, plain background.';
    const {buf}=await draw('drawthings',prompt,{localOnly:true,signal:s.abort.signal});
    res.writeHead(200,{'content-type':'image/png'});res.end(buf);return;
  }
  const runtime=process.env.STUDIO_FACE_RUNTIME||path.join(os.homedir(),'Library/Application Support/HEART Studio/Face');
  const python=path.join(runtime,'bin/python');
  if(!fs.existsSync(path.join(runtime,'face_landmarker.task')) || !fs.existsSync(python) || !fs.existsSync(path.join(runtime,'sface.onnx')))throw Error('Install the local face tools with ./install-face.sh in the Studio folder.');
  const visual=s.library?.get(opts.asset),audio=s.library?.get(opts.audioAsset);
  if(!visual || !Number.isFinite(opts.at) || opts.at<0 || opts.at>=visual.info.duration)throw Error('Select a shot and choose a moment with the commentator visible.');
  const config={video:visual.file,at:opts.at};
  const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(f=>fs.existsSync(f));
  if(!ff)throw Error('Install FFmpeg on the Studio Mac.');
  const run=action=>task(s,python,[path.join(root,'native/face.py'),JSON.stringify({...config,action})],{...process.env,STUDIO_FFMPEG:ff});
  if(route==='/face-find')return reply(200,{faces:JSON.parse((await run('find')).stdout)});
  if(!audio || !Number.isInteger(opts.index)||opts.index<0||opts.index>7)throw Error('Choose a detected commentator.');
  const preset=['man','woman'].includes(opts.preset)?opts.preset:null;
  const portrait=preset?path.join(root,'artwork/faces',preset+'.jpg'):s.files.portrait;
  if(!portrait && route!=='/face-scan')throw Error('Choose a replacement portrait.');
  const {start,length,audioStart}=opts;
  if(![start,length,audioStart].every(Number.isFinite)||start<0||audioStart<0||length<=0||length>3600||audioStart+length>audio.info.duration+.02||start>=visual.info.duration)throw Error('Choose a valid shot range.');
  const directory=fs.mkdtempSync(path.join(s.dir,'face-'));
  try{
    Object.assign(config,{portrait,index:opts.index,start,audioStart,length:route==='/face-preview'?Math.min(3,length):length,
      rate:visual.info.rate||'30',audio:audio.file,output:path.join(directory,'replacement.mp4')});
    if(route==='/face-scan')return reply(200,{missing:JSON.parse((await run('scan')).stdout)});
    const result=await run('render');
    if(route==='/face-apply')s.faceGaps=JSON.parse(result.stdout);
    s.abort.signal.throwIfAborted();
    res.writeHead(200,{'content-type':'video/mp4','content-length':fs.statSync(config.output).size});
    await pipeline(fs.createReadStream(config.output),res,{signal:s.abort.signal});
  }finally{fs.rmSync(directory,{recursive:true,force:true});}
}
