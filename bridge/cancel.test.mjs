import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {task} from './audio.mjs';

test('cancel stops concurrent workers and their children, then the next job can run', {timeout:12000}, async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'studio-stop-'));
  const session={abort:new AbortController()};
  const job=file=>task(session,'/bin/sh',['-c','sleep 30 & echo $! > "$1"; wait','worker',file]);
  const paths=['preview','fill'].map(name=>path.join(dir,name));
  const results=Promise.allSettled(paths.map(job));
  try{
    for(let n=0;n<100;n++){
      if((await Promise.all(paths.map(file=>fs.readFile(file,'utf8').catch(()=>'')))).every(s=>/^\d+\s*$/.test(s)))break;
      await delay(20);
    }
    const children=await Promise.all(paths.map(async file=>Number((await fs.readFile(file,'utf8')).trim())));
    session.cancelled=true;session.abort.abort();
    assert.ok((await results).every(r=>r.status==='rejected' && /Cancelled/.test(r.reason.message)));
    for(const pid of children){
      assert.ok(pid>1);
      for(let n=0;n<100;n++){
        try{process.kill(pid,0);}catch{break;}
        await delay(10);
      }
      assert.throws(()=>process.kill(pid,0),{code:'ESRCH'});
    }
    assert.equal((await task({abort:new AbortController()},'/bin/echo',['ready'])).stdout.trim(),'ready');
  }finally{session.abort.abort();await fs.rm(dir,{recursive:true,force:true});}
});
