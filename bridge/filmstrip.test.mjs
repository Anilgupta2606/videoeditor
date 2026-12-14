import test from 'node:test';
import assert from 'node:assert/strict';
import {frameRate,stripFrames} from './filmstrip.mjs';
test('timeline overview stays within sequence duration, including fractional rates',()=>{
  const rate=frameRate('30000/1001'),frames=stripFrames(25,rate,-1);
  assert.equal(frames.length,12);assert.equal(frames[0].at,0);
  assert.ok(frames.every((f,i)=>f.at<25&&(!i||frames[i-1].index<f.index)));
  assert.deepEqual(stripFrames(.04,24,-1),[{index:0,at:0}]);
});
