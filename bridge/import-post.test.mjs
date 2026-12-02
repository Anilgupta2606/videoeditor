import test from 'node:test';
import assert from 'node:assert/strict';
import {publishingDraft} from './import-post.mjs';
import {readTitles} from '../titles.mjs';
import {overlaySpans} from '../edit-session.mjs';
test('source evidence feeds the shared publishing formatter and imported fields round trip',async()=>{
  const observed={speech:[{at:0,text:'Watch the second jaw. Count both jaws. The eel has two jaws'}],visuals:[]};
  const writer=async prompt=>{
    assert.match(prompt,/The eel has two jaws/);
    return {title:'Two eel jaws',openingHook:'Two jaws?',banner:'Watch the second jaw',hook2:'How many jaws?',banner2:'Count both',hook3:'Two jaws?',banner3:'Watch the second jaw'};
  };
  const first=await publishingDraft(observed,writer);
  assert.ok(first.options.length>=2);assert.deepEqual(readTitles(first.markdown),first.options[0]);
  assert.ok((await publishingDraft(observed,writer,first.options)).options.every(p=>!first.options.some(q=>p.hook===q.hook&&p.banner===q.banner)));
  await assert.rejects(publishingDraft({speech:[],visuals:[]},writer),/No recognizable/);
  const spans=overlaySpans({trimIn:0,hook:'Keep my edit',banner:'Second',hookEnabled:false},8);
  assert.deepEqual(spans,[{label:'Banner',start:0,end:8}]);
});
