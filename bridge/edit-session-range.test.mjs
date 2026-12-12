import test from 'node:test';
import assert from 'node:assert/strict';
import {closingRange,overlaySpans,restoreEdit} from '../edit-session.mjs';

test('a positioned closing badge follows the trimmed end and fits a short cut',()=>{
  const layer={start:18.2,end:20,x:.3,y:.4};
  const edit={...restoreEdit(),trimIn:3,trimOut:4,subscribeStyle:'copyshort'};
  assert.deepEqual(closingRange(layer,edit,20),{...layer,start:3,end:4});
  assert.deepEqual(overlaySpans(edit,20),[{label:'Closing badge',start:3,end:4}]);
  assert.equal(closingRange({...layer,endGap:1}, {...edit,trimOut:9},12).end,8);
});
