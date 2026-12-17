import test from 'node:test';
import assert from 'node:assert/strict';
import {script,schedule,continuation,research,windows,startOf,trustedLinks,rankVideos} from './script.mjs';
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
  const part={start:0,end:10,hook:'Why is this red?',beat:'The hook',voice:'Hello',visual:'Blue sky',tone:'Tense',reaction:'Leans in.'};
  const plain=promptFor(part,0,false,'');
  assert.ok(plain.includes('Clip 1: The hook (0:00 – 0:10)'));
  assert.ok(plain.includes('[VOICEOVER – Tense]** “Why is this red? Hello”'));
  assert.doesNotMatch(plain,/Leans in|AI COMMENTATOR/);
  assert.match(promptFor(part,0,true,'Navy shirt','split'),/Split screen.*Leans in/);
  assert.match(promptFor(part,0,true,'Navy shirt'),/bottom-right.*Leans in/);
  const last={...part,...schedule(60).at(-1),cta:'Subscribe!'};
  assert.ok(promptFor(last,5,true,'').includes('The payoff & CTA (0:50 – 1:00)'));
  assert.match(promptFor(last,5,true,''),/Hello Subscribe!/);
  assert.doesNotMatch(promptFor(part,1,true,''),/Why is this red/);
  assert.doesNotMatch(promptFor(part,0,false,'Navy shirt'),/Navy shirt|Lip-sync/);
  assert.doesNotMatch(promptFor(part,0,true,'Navy shirt'),/attached/);
  assert.match(promptFor(part,1,true,'Navy shirt'),/Navy shirt.*attached.*Lip-sync/);
});
test('research rejects stale or spoofed social links and reads articles',async()=>{
  const engine={async search(){return {results:['https://instagram.com/reel/abc','https://youtube.com/shorts/abc','https://youtube.com.fake/shorts/def','https://example.org/'].map((url,i)=>({url,title:'ice',date:i===1?'2001-01-01':''}))};},async read(){return {content:'ice facts'};}};
  const sources=await research('ice',new AbortController().signal,engine);
  assert.equal(sources.filter(s=>s.kind==='Shorts').length,0);
  assert.equal(sources[0].kind,'Reels');assert.ok(sources.some(s=>s.read));
});

test('the hook is spoken only once even if the writer echoes it',()=>{
  assert.equal(continuation('Why red?', 'WHY RED! Watch the water.'),'Watch the water.');
  assert.equal(continuation('Why red?', 'Why red?'),'');
  assert.equal(continuation('Why red?', 'Look at the ice.'),'Look at the ice.');
});
test('verified scripts require matching footage, independent excerpts and a second review',async()=>{
  const sources=['https://a.org','https://b.edu'].map((url,i)=>({url,kind:'Web',read:true,excerpt:i?'Salt water flows from the glacier.':'The glacier releases brine.'}));
  const data={media:{duration:43},frames:[12,22,32].map(at=>({at,text:[],labels:['glacier']})),transcript:[],cuts:[]};
  const plan=schedule(30),signal=new AbortController().signal;
  assert.equal(startOf(data,30,'glacier'),3);
  assert.throws(()=>windows(plan,data,0,[]),/visual evidence/);
  const footage=windows(plan,data,10,data.frames);
  assert.equal(footage[2].from,30);
  const opts={seconds:30,topic:'glacier'};
  const scene={tone:'quiet',reaction:'nods',voice:'A glacier',visual:'Ice',source:1,support:2,quote:sources[0].excerpt,supportQuote:sources[1].excerpt};
  const write=async task=>task==='verify'?{approved:true,checked:[1,2,3]}:{hook:'What flows here?',parts:plan.map(()=>({...scene})),question:'Would you visit?'};
  const input={sources,footage,write};
  const real=await script(opts,signal,input);
  assert.equal(real.mode,'real');assert.match(real.parts[2].cta,/subscribe/);
  assert.equal(real.parts[0].cta,undefined);
  assert.equal((await script({...opts,mode:'recreation'},signal,input)).mode,'recreation');
  await assert.rejects(script(opts,signal,{...input,footage:[]}),/real footage/);
  await assert.rejects(script(opts,signal,{...input,sources:[sources[0],sources[0]]}),/two distinct/);
  await assert.rejects(script(opts,signal,{...input,write:async t=>t==='verify'?{approved:true,checked:[1]}:write(t)}),/not verify/);
  const mirror={...sources[1],url:'https://m.a.org/other'};
  await assert.rejects(script(opts,signal,{...input,sources:[sources[0],mirror]}),/two distinct/);
  scene.quote='Unsubstantiated statement';
  await assert.rejects(script(opts,signal,input),/matching article/);
});
test('public link checks and view ranking respect relevance and usable duration',()=>{
  assert.throws(()=>trustedLinks('file:///bad'));
  assert.throws(()=>trustedLinks('https://name:password@a.org/'));
  const rows=[1,100,10].map(views=>({kind:'Reels',title:'glacier ice',views,duration:views===100?4:60}));
  assert.deepEqual(rankVideos(rows,'glacier',40).map(r=>r.views),[10,1]);
});
