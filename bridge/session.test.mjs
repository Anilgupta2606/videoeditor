import {openingSuggestions} from './footage.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreEdit,brandSettings,overlaySpans,withinTrim,focusCorrection} from '../edit-session.mjs';

test('legacy edits restore independently of the last channel',()=>{
  const anime=restoreEdit({hook:'Anime',watermark:'Anime',smartCrop:true,duckMusic:true});
  const old=restoreEdit({hook:'Mystery'});
  assert.ok(anime.smartCrop);
  assert.deepEqual([old.hook,old.smartCrop,old.duckMusic,old.watermark],['Mystery',false,false,'']);
  assert.equal(brandSettings(anime).watermark,'Anime');
  assert.equal(brandSettings(anime).hook,undefined);
});
test('trim boundaries and timeline positions use the source clock',()=>{
  const edit=restoreEdit({hook:'Hi',hookSeconds:2,banner:'Next',trimIn:10,trimOut:20,subscribeStyle:'brandvideo',removalEnabled:true,removal:{},removalStart:8,removalEnd:12});
  const rows=overlaySpans({...edit,removal:{}},60);
  assert.deepEqual(rows.map(r=>r.label),['Hook','Banner','Subscribe sticker','Closing badge','Watermark removal']);
  assert.deepEqual(rows.map(r=>r.start),[10,12,15.3,18.2,10]);
  assert.ok(withinTrim(10,10,20));assert.ok(!withinTrim(40,10,20));assert.ok(!withinTrim(19.9,10,20));
});
test('tracking limit allows replacement but rejects a new point before saving it',()=>{
  const points=Array.from({length:48},(_,at)=>({at,x:0,y:0}));
  assert.throws(()=>focusCorrection(points,{at:49,x:0,y:0}),/48/);
  assert.equal(focusCorrection(points,{at:4,x:1,y:1}).length,48);
});

test('only observed openings inside the current trim produce playable edits',()=>{
  const observed={visuals:[{at:9},{at:12},{at:19.9},{at:40}],speech:[]};
  for(const at of [9,19.9,40,15]){
    assert.deepEqual(openingSuggestions({opening:String(at),hook:'Look closer'},observed,10,20,0),[]);
  }
  const [item]=openingSuggestions({opening:'12',hook:'Look closer'},observed,10,20,0);
  assert.equal(item.changes.trimIn,12);
  const [exportItem]=openingSuggestions({opening:'2',hook:'Look closer'},{visuals:[{at:2}],speech:[]},0,10,15);
  assert.equal(exportItem.changes.trimIn,17);
});
