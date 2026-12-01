import test from 'node:test';
import assert from 'node:assert/strict';
import {youtubeID} from '../youtube.mjs';
test('accepts watch, Short and share links',()=>{
  for(const url of ['https://youtube.com/watch?v=dQw4w9WgXcQ','https://www.youtube.com/shorts/dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ?t=4']) assert.equal(youtubeID(url),'dQw4w9WgXcQ');
});
test('requires a single YouTube video identifier',()=>{
  for(const url of ['https://example.com/shorts/dQw4w9WgXcQ','https://youtube.com/playlist?list=a','https://youtu.be/bad'])assert.throws(()=>youtubeID(url));
});
