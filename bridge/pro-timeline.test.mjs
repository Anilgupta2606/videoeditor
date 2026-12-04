import test from 'node:test';
import assert from 'node:assert/strict';
import {newShot,lengthOf,trimFrames} from '../sequence.mjs';
import {reconcileLayers} from '../shared-layers.mjs';
import {newLanes,audible} from '../offline-mix.mjs';
test('roll and slip respect source handles and independent shot speeds',()=>{
  const media={a:{duration:8},b:{duration:10}},shots=[newShot('a',1,4),{...newShot('b',2,7),speed:2}];
  const rolled=trimFrames(shots,0,1,25,'roll',media);
  assert.equal(rolled[0].end,4.04);assert.equal(rolled[1].start,2.08);assert.equal(lengthOf(rolled),lengthOf(shots));
  const slipped=trimFrames(shots,1,-1,25,'slip',media);assert.equal(slipped[1].start,1.92);assert.equal(slipped[1].end,6.92);
  assert.throws(()=>trimFrames(shots,1,1,25,'roll',media));assert.throws(()=>trimFrames(shots,0,-50,25,'slip',media));
  assert.equal(shots[0].start,1);
});
test('main adjustments merge with Finishing changes and preserve independent layers',()=>{
  const previous=[{link:'host',x:.2,y:.9},{link:'badge',at:6}];
  const current=[{link:'host',x:.4,y:.9,rotation:12},{id:'new title'}];
  assert.deepEqual(reconcileLayers(current,previous,[{link:'host',x:.2,y:.7},previous[1]]),[{link:'host',x:.4,y:.7,rotation:12},{id:'new title'}]);
});
test('role mute and solo apply together',()=>{
  const lanes=newLanes();lanes.Music.solo=true;
  assert.equal(audible({role:'Music'},lanes),true);assert.equal(audible({role:'Voice'},lanes),false);
  lanes.Music.mute=true;assert.equal(audible({role:'Music'},lanes),false);
});

import {finishingCues} from './finishing-cues.mjs';
test('caption handoff preserves native word timing and subtitle line breaks',()=>{
  const ass=String.raw`Dialogue: 0,0:00:01.00,0:00:01.25,Cap,,0,0,0,,{\c&H00FFFF&}RED{\c&HFFFFFF&} ICE
Dialogue: 0,0:00:01.25,0:00:02.00,Cap,,0,0,0,,RED {\c&H00FFFF&}ICE{\c&HFFFFFF&}`;
  const [cue]=finishingCues(ass,true);
  assert.equal(cue.text,'RED ICE');assert.equal(cue.end,2);assert.deepEqual(cue.highlights.map(h=>[h.at,h.word,h.color]),[[0,'RED','#FFFF00'],[.25,'ICE','#FFFF00']]);
  const [srt]=finishingCues('1\n00:00:00,100 --> 00:00:01,200\nFirst\nSecond',false);
  assert.deepEqual(srt,{at:.1,end:1.2,text:'First\nSecond'});
});
