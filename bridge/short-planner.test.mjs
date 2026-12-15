import test from 'node:test';
import assert from 'node:assert/strict';
import {planShorts} from './short-planner.mjs';
const source={media:{duration:120},cuts:[4,10,13,30,50,75],frames:[],transcript:[{at:29,end:35,text:'A coherent observation.'}],quiet:[{at:0,end:10}],notes:[]};
for(const mode of ['continuous','highlights'])test('editable '+mode+' cuts meet the exact target and avoid duplicate footage',async()=>{
 const {drafts,usedAI}=await planShorts(source,10.127,3,mode,async()=>[2,1,1,99]);
 assert.ok(usedAI);assert.equal(drafts.length,3);
 const seen=[];
 for(const {shots} of drafts){
  assert.ok(Math.abs(shots.reduce((n,s)=>n+s.end-s.start,0)-10.127)<.00001);
  for(const s of shots){assert.ok(s.end<=120&&s.start>=0&&s.end>s.start);assert.ok(!seen.some(p=>Math.min(p.end,s.end)-Math.max(p.start,s.start)>.001));seen.push(s);}
 }
});
test('full-length and unavailable AI yield one valid proposal',async()=>{
 const r=await planShorts(source,120,5,'highlights',async()=>[]);assert.equal(r.drafts.length,1);assert.equal(r.usedAI,false);
 await assert.rejects(planShorts(source,121,1,'continuous'));
});
