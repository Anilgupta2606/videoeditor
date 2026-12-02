import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {newShot,lengthOf,slice,mappedCues,srt} from '../sequence.mjs';
import {conform,validate,shotGrade,soundMetrics} from './sequence.mjs';
const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
test('cuts and speed changes keep cues on the sequence clock',()=>{
  const shots=[newShot('base',3,7),{...newShot('b',0,6),speed:2}];
  const cut=[...slice(shots,4,6),...slice(shots,0,4)];
  assert.equal(lengthOf(cut),6);
  const cues=mappedCues(cut,{base:[{at:4,end:5,text:'Closing'}],b:[{at:1,end:2,text:'Opening',translation:'Inicio'}]});
  assert.deepEqual(cues.map(c=>c.at),[.5,3]);
  assert.match(srt(cues,1,5),/00:00:02,000 --> 00:00:03,000\nClosing/);
  assert.throws(()=>validate([{asset:'missing'}],new Map()),/Relink/);
});
test('conform reorders actual pixels, supports silent cutaways and measures shot audio',{skip:!ff},async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-sequence-test-'));
  try{
    const library=new Map();
    for(const [id,color] of [['base','red'],['clip-b','blue']]){
      const file=path.join(dir,id+'.mp4');
      execFileSync(ff,['-v','error','-f','lavfi','-i','color='+color+':s=160x160:r=10:d=2',...(id==='base'?['-f','lavfi','-i','sine=frequency=440:duration=2']:[]),'-c:v','libx264',file]);
      library.set(id,{file,info:{width:160,height:160,rate:'10',duration:2,audio:id==='base'}});
    }
    const s={dir,library,files:{source:library.get('base').file}};
    const shots=[{...newShot('base',0,1),cutaway:'clip-b',speed:2,zoomOut:1.2,exposure:.1,temperature:.1,fadeIn:.1},newShot('base',1,2)];
    const probe=async file=>({duration:Number(execFileSync(ff.replace('ffmpeg','ffprobe'),['-v','error','-show_entries','format=duration','-of','csv=p=0',file]))});
    const info=await conform(s,shots,probe);
    assert.ok(Math.abs(info.duration-1.5)<.15,JSON.stringify(info));
    const pixel=t=>execFileSync(ff,['-v','error','-ss',t,'-i',s.files.source,'-frames:v','1','-vf','scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-']);
    assert.ok(pixel('0.2')[2]>150);assert.ok(pixel('0.9')[0]>150);
    const levels=await soundMetrics(s,s.files.source);assert.ok(levels.levels.length&&Number(levels.lufs)<0);
    assert.ok((await shotGrade(s,s.files.source,.25)).reason);
    await conform(s,[newShot('base',0,2)],probe);assert.equal(s.files.source,library.get('base').file);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
