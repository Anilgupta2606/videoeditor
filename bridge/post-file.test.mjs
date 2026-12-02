import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {accompanyingPost} from './post-file.mjs';
import {overlaySpans,restoreEdit} from '../edit-session.mjs';
test('loads complete publishing text only for matching footage and handles conflicting projects',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-post-'));
  try{
    const uploaded=path.join(dir,'upload'),a=path.join(dir,'a'),b=path.join(dir,'b');
    await fs.writeFile(uploaded,'abcd');await fs.mkdir(a);await fs.mkdir(b);
    for(const [folder,bytes,doc] of [[a,'abcd','# A\n\n## Tags\nfull text'],[b,'abce','# B']]){
      await fs.writeFile(path.join(folder,'source.mp4'),bytes);await fs.writeFile(path.join(folder,'post.md'),doc);
    }
    const lookup=()=>accompanyingPost(uploaded,'source.mp4',dir,path.join(dir,'downloads'));
    assert.equal((await lookup()).text,'# A\n\n## Tags\nfull text');
    await fs.writeFile(path.join(b,'source.mp4'),'abcd');assert.equal(await lookup(),null);
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('both schedules one of each eligible overlay',()=>{
  for(const [seconds,count] of [[4,0],[7,1],[12,2]])assert.equal(overlaySpans(restoreEdit({subscribeStyle:'both'}),seconds).length,count);
  assert.deepEqual(overlaySpans(restoreEdit({subscribeStyle:'sticker'}),12).map(x=>x.label),['Subscribe sticker']);
});
