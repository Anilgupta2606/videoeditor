import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

const limit=16*1024*1024;
const formats={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
function library(root){
  const dir=path.join(root,'watermarks');
  fs.mkdirSync(dir,{recursive:true});
  if(!fs.lstatSync(dir).isDirectory())throw Error('The watermarks folder must be a local directory.');
  return dir;
}
export function listMarks(root){
  return fs.readdirSync(library(root),{withFileTypes:true})
    .filter(entry=>entry.isFile()&&!entry.name.startsWith('.')&&/\.(png|jpe?g|webp)$/i.test(entry.name))
    .map(entry=>entry.name).sort((a,b)=>a.localeCompare(b));
}
export function readMark(root,name){
  if(!listMarks(root).includes(name))throw Error('Refresh saved logos to choose an available watermark.');
  const fd=fs.openSync(path.join(library(root),name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{
    if(fs.fstatSync(fd).size>limit)throw Error('Choose a watermark smaller than 16 MB.');
    return {data:fs.readFileSync(fd),type:formats[path.extname(name).slice(1).toLowerCase()]};
  }finally{fs.closeSync(fd);}
}
export async function saveMark(root,name,req){
  const dir=library(root);
  const stem=path.basename(name||'Logo','.png').replace(/( watermark){2,}$/i,' watermark').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,55)||'Logo';
  let size=0;
  const parts=[];
  for await(const chunk of req){
    size+=chunk.length;
    if(size>limit)throw Error('Watermark exceeds 16 MB.');
    parts.push(chunk);
  }
  const data=Buffer.concat(parts);
  if(data.length<33||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Expected a PNG watermark.');
  const temp=path.join(dir,'.'+randomUUID());
  fs.writeFileSync(temp,data,{flag:'wx',mode:0o600});
  try{
    for(let i=1;;i++){
      const next=stem+(i===1?'':' '+i)+'.png';
      try{fs.linkSync(temp,path.join(dir,next));return next;}
      catch(error){
        if(error.code!=='EEXIST')throw error;
        if(fs.lstatSync(path.join(dir,next)).isFile()&&readMark(root,next).data.equals(data))return next;
      }
    }
  }finally{fs.unlinkSync(temp);}
}
