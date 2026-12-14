import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const exec=promisify(execFile);
export function frameRate(rate){
  const [n,d=1]=String(rate).split('/').map(Number);
  return n>0&&d>0&&Number.isFinite(n/d)?n/d:30;
}
export function stripFrames(duration,rate,page){
  const count=Math.max(1,Math.ceil(duration*rate-1e-6)),size=Math.min(12,count);
  const start=Math.max(0,Math.min(Math.floor((count-1)/12)*12,page*12));
  return Array.from({length:page<0?size:Math.min(12,count-start)},(_,i)=>{
    const index=page<0?Math.floor(i*count/size):start+i;
    return {index,at:index/rate};
  });
}
export async function filmstrip(file,info,page,signal){
  const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
  if(!ff)throw Error('FFmpeg is unavailable.');
  const rate=frameRate(info.rate),frames=stripFrames(info.duration,rate,page);
  if(page>=0){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-frames-'));
    try{
      const first=12*page;
      const filter='setpts=PTS-STARTPTS,trim=start_frame='+first+':end_frame='+(first+13)+',scale=112:64:force_original_aspect_ratio=decrease,pad=112:64:(ow-iw)/2:(oh-ih)/2,showinfo';
      const {stderr}=await exec(ff,['-hide_banner','-loglevel','info','-nostats','-nostdin','-protocol_whitelist','file,pipe','-i',file,'-map','0:v:0','-an','-vf',filter,'-frames:v','13','-fps_mode','passthrough',path.join(dir,'%02d.jpg')],{signal,maxBuffer:1024*1024});
      const times=[...stderr.matchAll(/\bn:\s*\d+\s+pts:\s*-?\d+\s+pts_time:([^\s]+)/g)].map(m=>Number(m[1]));
      const names=fs.readdirSync(dir).sort();
      return {rate,hasNext:names.length>12,frames:names.slice(0,12).map((name,i)=>({index:first+i,at:times[i]??(first+i)/rate,jpeg:fs.readFileSync(path.join(dir,name),'base64')}))};
    }finally{fs.rmSync(dir,{recursive:true,force:true});}
  }
  for(const item of frames){
    // Seek slightly before the frame boundary to allow for rounded container timestamps.
    const {stdout}=await exec(ff,['-v','error','-nostdin','-ss',Math.max(0,item.at-.001).toFixed(6),'-protocol_whitelist','file,pipe','-i',file,'-map','0:v:0','-frames:v','1','-vf','scale=112:64:force_original_aspect_ratio=decrease,pad=112:64:(ow-iw)/2:(oh-ih)/2','-f','image2pipe','-c:v','mjpeg','pipe:1'],{encoding:'buffer',signal});
    if(stdout.length)item.jpeg=stdout.toString('base64');
  }
  return {rate,frames:frames.filter(f=>f.jpeg)};
}
