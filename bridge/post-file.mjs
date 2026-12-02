import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const {lstat,readdir,open}=fs.promises;
const plain=async file=>(await lstat(file).catch(()=>null))?.isFile();
async function hash(file,signal){
  const digest=createHash('sha256');
  for await(const chunk of fs.createReadStream(file,{flags:fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW,signal}))digest.update(chunk);
  return digest.digest('hex');
}
// A browser upload carries a basename, never proof of its directory.
export async function accompanyingPost(upload,name,projects,downloads,signal){
  if(!name || name!==path.basename(name)||!(/\.(mp4|mov|m4v|mkv|webm)$/i.test(name)))return null;
  const folders=[projects,downloads],entries=await readdir(projects,{withFileTypes:true}).catch(()=>[]);
  for(const entry of entries)if(entry.isDirectory()&&!entry.name.startsWith('.'))folders.push(path.join(projects,entry.name));
  const size=(await lstat(upload)).size,stem=path.parse(name).name;
  let digest,found;
  for(const dir of folders){
    signal?.throwIfAborted();
    const video=path.join(dir,name),stat=await lstat(video).catch(()=>null);
    if(!stat?.isFile()||stat.size!==size)continue;
    let post;
    for(const basename of ['post.md',stem+'-post.md'])if(await plain(path.join(dir,basename))){post=basename;break;}
    if(!post)continue;
    digest??=await hash(upload,signal);if(await hash(video,signal)!==digest)continue;
    const handle=await open(path.join(dir,post),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
    try{
      if((await handle.stat()).size>1024*1024)return null;
      const text=await handle.readFile('utf8');
      if(found && found.text!==text)return null;
      found={name:post,text};
    }finally{await handle.close();}
  }
  return found||null;
}
