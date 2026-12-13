import test from 'node:test';
import assert from 'node:assert/strict';
import {packStudio,unpackStudio} from '../portable.mjs';
import {touchesGuide} from '../phone-guides.mjs';
test('portable project preserves media bytes, timestamps, and publishing text',async()=>{
 const file=new File(['media contents'],'音楽.mp3',{type:'audio/mpeg',lastModified:42});
 const project={doc:{version:2,edit:{postText:'Title'}}};
 const blob=packStudio(project,[['music',file]]);
 const saved=await unpackStudio(blob),music=saved.files.get('music');
 assert.deepEqual(saved.project,project);assert.equal(await music.text(),'media contents');
 assert.equal(music.lastModified,42);assert.equal(music.name,file.name);
 await assert.rejects(unpackStudio(blob.slice(0,-1)));
});
test('guide presets flag bottom overlays and leave the center clear',()=>{
 for(const platform of ['youtube','instagram']){
  assert.ok(touchesGuide({left:.3,top:.85,right:.7,bottom:.92},platform));
  assert.equal(touchesGuide({left:.3,top:.35,right:.7,bottom:.45},platform),false);
 }
});
