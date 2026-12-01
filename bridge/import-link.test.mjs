import test from 'node:test';
import assert from 'node:assert/strict';
import {importLink} from '../import-link.mjs';
test('canonicalizes Instagram Reel URLs and removes share parameters',()=>{
  for(const path of ['reel/Chunk8-jurw/?igsh=abc','reels/Chunk8-jurw','creator/reel/Chunk8-jurw/'])
    assert.equal(importLink('https://instagram.com/'+path).url,'https://www.instagram.com/reel/Chunk8-jurw/');
});
test('preserves YouTube import and rejects unsupported links',()=>{
  assert.equal(importLink('https://youtu.be/dQw4w9WgXcQ').platform,'YouTube');
  for(const url of ['https://instagram.com/p/Chunk8-jurw/','https://instagram.com.evil.test/reel/Chunk8-jurw','https://name@instagram.com/reel/Chunk8-jurw','https://instagram.com/creator/','not a URL'])assert.throws(()=>importLink(url));
});
