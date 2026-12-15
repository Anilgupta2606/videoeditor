import test from 'node:test';
import assert from 'node:assert/strict';
import {watermarkPixels} from '../logo-watermark.mjs';

test('white watermark keeps alpha edges, shading and transparent bounds',()=>{
  const pixels=Uint8ClampedArray.from([0,0,0,0,255,0,0,128,255,255,255,255]);
  assert.deepEqual(watermarkPixels(pixels,3,1,true),{left:1,top:0,width:2,height:1});
  assert.deepEqual([...pixels],[255,255,255,0,255,255,255,98,255,255,255,255]);
});
test('solid matte can be removed explicitly and empty results are reported',()=>{
  const pixels=Uint8ClampedArray.from([0,0,0,255,200,0,0,255]);
  assert.equal(watermarkPixels(pixels,2,1,true).width,1);
  assert.throws(()=>watermarkPixels(new Uint8ClampedArray(4),1,1),/empty/);
});
