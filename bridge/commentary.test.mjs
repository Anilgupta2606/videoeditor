import test from 'node:test';
import assert from 'node:assert/strict';
import {intervals,commentaryLines,combine,describePublic} from './commentary.mjs';
test('10-second clips follow original timestamps and stop at a partial ending',()=>{
  assert.deepEqual(intervals(50,3,24).map(r=>[r.from,r.to]),[[3,13],[13,23],[23,24]]);
  assert.equal(intervals(20).length,2);
  for(const pair of [[1,1],[-1,10],[0,25],[0,NaN]])assert.throws(()=>intervals(20,...pair));
});
test('private commentary never sends frames to public vision and keeps batches aligned',async()=>{
  const s={abort:new AbortController()},base={file:'fixture',publicSource:false};
  assert.equal(await describePublic(s,base,intervals(12)),null);
  const calls=[];
  const result=await commentaryLines(s,base,{transcript:[],cuts:[],notes:[]},intervals(64),async(s,cmd,file,times)=>{
    assert.equal(cmd,'vision');
    return {stdout:JSON.stringify(JSON.parse(times).map(at=>({at,text:[],labels:['ice']})))};
  },async(task,input,signal,share)=>{
    assert.equal(task,'commentary');assert.equal(share,false);calls.push(input.footage.length);
    return {parts:input.footage.map(()=>({voice:'Ice',tone:'Warm',reaction:'Smile'}))};
  });
  assert.deepEqual(calls,[6,1]);assert.equal(result.parts.at(-1).to,64);
});
test('combiner rejects missing clips, missing speech and short recordings',async t=>{
  const run=clips=>combine({},null,intervals(10),clips,.1,'');
  try{await run([]);}catch(e){if(/Install FFmpeg/.test(e.message)){t.skip();return;}}
  await assert.rejects(run([]),/one presenter/);
  await assert.rejects(run([{info:{audio:false}}]),/voice track/);
  await assert.rejects(run([{info:{audio:true,duration:8}}]),/is short/);
});
