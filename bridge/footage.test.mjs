import test from 'node:test';
import assert from 'node:assert/strict';
import {samplingTimes,speechWindows,report,evidence} from './footage.mjs';
test('samples stay inside the clip and remain bounded across many cuts',()=>{
  for(const d of [.05,4,600]){
    const times=samplingTimes(d,Array.from({length:500},(_,i)=>i));
    assert.ok(times.length<=36 && times.every((v,i)=>v<d && (!i || v>times[i-1])));
  }
});
test('speech windows preserve pauses and merge adjacent phrases',()=>{
  assert.deepEqual(speechWindows([{at:0,end:2},{at:2.2,end:3},{at:5,end:6}]),[{at:0,end:3},{at:5,end:6}]);
});
test('review timestamps are export-relative and trim corrections source-relative',()=>{
  const data={media:{duration:6,audio:true},frames:[],cuts:[],transcript:[],quiet:[{at:0,end:1.5}],peaks:[],endingDb:null};
  assert.deepEqual(report(data,{},4,true)[0].changes,{trimIn:5.5});
  data.transcript=Array.from({length:90},(_,i)=>({at:i,text:String(i)}));
  assert.equal(evidence(data).speech.at(-1).at,89);
});
