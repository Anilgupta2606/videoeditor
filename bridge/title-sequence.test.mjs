import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreEdit,titleSequence} from '../edit-session.mjs';

const edit=restoreEdit({trimIn:1,trimOut:15,hook:'Look',hookSeconds:4,banner:'First',
  extraHooks:[{text:'Again'}],extraBanners:[{text:'Second'},{text:'Third',at:11}]});
test('split groups between anchors with adjacent, non-overlapping switches',()=>{
  const cues=titleSequence(edit,20);
  assert.deepEqual(cues.map(c=>[c.from,c.until]),[[1,3],[3,5],[5,8],[8,11],[11,15]]);
  assert.deepEqual(cues.map(c=>c.enter),[false,true,false,true,true]);
  assert.equal(cues[2].transition,'slide');
});
test('disabled groups, custom ranges, legacy projects and invalid timing',()=>{
  const cues=titleSequence({...edit,hookEnabled:false},20,{banner:{start:2,end:14}});
  assert.deepEqual(cues.map(c=>c.from),[2,6.5,11]);
  assert.equal(titleSequence(restoreEdit({banner:'Only'}),7).length,1);
  assert.throws(()=>titleSequence({...edit,trimOut:10},20),/switch times/);
});
