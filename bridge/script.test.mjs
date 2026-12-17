import test from 'node:test';
import assert from 'node:assert/strict';
import {script,schedule} from './script.mjs';
import {promptFor} from '../script-tab.mjs';

test('every whole duration produces consecutive generation prompts',()=>{
  for(let seconds=30;seconds<=60;seconds++){
    const plan=schedule(seconds);
    assert.equal(plan.at(-1).end,seconds);
    plan.forEach((p,i)=>{assert.equal(p.start,plan[i-1]?.end||0);assert.ok(p.end-p.start<=8);});
  }
  for(const n of [29,61,34.2,NaN])assert.throws(()=>schedule(n));
});
test('commentator is optional and references start after the first part',()=>{
  const part={start:0,end:8,voice:'Hello',visual:'Blue sky'};
  assert.doesNotMatch(promptFor(part,0,false,'Navy shirt'),/Navy shirt|Lip-sync/);
  assert.doesNotMatch(promptFor(part,0,true,'Navy shirt'),/attached/);
  assert.match(promptFor(part,1,true,'Navy shirt'),/Navy shirt.*attached.*Lip-sync/);
});
test('research rejects stale or spoofed social links and reads articles',async()=>{
  const engine={async search(){return {results:['https://instagram.com/reel/abc','https://youtube.com/shorts/abc','https://youtube.com.fake/shorts/def','https://example.org/'].map((url,i)=>({url,title:'ice',date:i===1?'2001-01-01':''}))};},async read(){return {content:'ice facts'};}};
  const opts={topic:'ice',seconds:30};
  const result=await script(opts,new AbortController().signal,engine,async({plan})=>plan.map(()=>({visual:'ice',voice:'cold',source:2})));
  assert.equal(result.sources.filter(s=>s.kind==='Shorts').length,0);
  assert.equal(result.sources[0].kind,'Reels');assert.ok(result.sources.some(s=>s.read));
  await assert.rejects(script(opts,new AbortController().signal,engine,async()=>[]),/incomplete/);
  await assert.rejects(script(opts,new AbortController().signal,{search:async()=>({results:[]})}),/No usable/);
});
