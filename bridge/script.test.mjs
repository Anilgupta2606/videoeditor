import test from 'node:test';
import assert from 'node:assert/strict';
import {script,schedule} from './script.mjs';
import {promptFor} from '../script-tab.mjs';

test('each supported length gives consecutive 10-second prompts',()=>{
  for(let seconds=30;seconds<=60;seconds+=10){
    const plan=schedule(seconds);
    assert.equal(plan.at(-1).end,seconds);
    plan.forEach((p,i)=>{assert.equal(p.start,plan[i-1]?.end||0);assert.equal(p.end-p.start,10);});
  }
  for(const n of [29,61,34.2,45,NaN])assert.throws(()=>schedule(n));
});
test('commentator is optional and references start after the first part',()=>{
  const part={start:0,end:10,hook:'Why is this red?',voice:'Hello',visual:'Blue sky'};
  assert.match(promptFor(part,0,false,''),/10 seconds.*\n.*\nOpening hook .*Why is this red.*\nContinue .*Hello/);
  assert.doesNotMatch(promptFor(part,1,true,''),/Why is this red/);
  assert.doesNotMatch(promptFor(part,0,false,'Navy shirt'),/Navy shirt|Lip-sync/);
  assert.doesNotMatch(promptFor(part,0,true,'Navy shirt'),/attached/);
  assert.match(promptFor(part,1,true,'Navy shirt'),/Navy shirt.*attached.*Lip-sync/);
});
test('research rejects stale or spoofed social links and reads articles',async()=>{
  const engine={async search(){return {results:['https://instagram.com/reel/abc','https://youtube.com/shorts/abc','https://youtube.com.fake/shorts/def','https://example.org/'].map((url,i)=>({url,title:'ice',date:i===1?'2001-01-01':''}))};},async read(){return {content:'ice facts'};}};
  const opts={topic:'ice',seconds:30};
  const result=await script(opts,new AbortController().signal,engine,async({plan})=>({hook:'Why red?',parts:plan.map(()=>({visual:'ice',voice:'cold',source:2}))}));
  assert.equal(result.parts[0].hook,'Why red?');
  assert.equal(result.parts[1].hook,undefined);
  assert.equal(result.sources.filter(s=>s.kind==='Shorts').length,0);
  assert.equal(result.sources[0].kind,'Reels');assert.ok(result.sources.some(s=>s.read));
  await assert.rejects(script(opts,new AbortController().signal,engine,async()=>[]),/incomplete/);
  await assert.rejects(script(opts,new AbortController().signal,{search:async()=>({results:[]})}),/No usable/);
});
