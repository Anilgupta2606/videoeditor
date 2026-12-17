import test from 'node:test';
import assert from 'node:assert/strict';
import {allowStudio} from './mobile.mjs';
const mobile={host:'mac.example.ts.net:9443',owner:'owner'};
const phone={host:mobile.host,origin:'https://'+mobile.host,'tailscale-user-login':'owner','x-forwarded-for':'100.64.0.1'};
test('only the configured owner can use the private Studio host',()=>{
  assert.ok(allowStudio(phone,mobile));
  assert.ok(allowStudio({...phone,origin:undefined},mobile));
  assert.ok(!allowStudio(phone,null));
  for(const change of [{'tailscale-user-login':'other'},{'tailscale-user-login':undefined},{host:'127.0.0.1:8937'},{origin:'https://other.example'}])
    assert.ok(!allowStudio({...phone,...change},mobile));
});
test('local and GitHub desktop access stay restricted',()=>{
  const local={host:'127.0.0.1:8937'};
  assert.ok(allowStudio(local));
  assert.ok(allowStudio({...local,origin:'https://anilgupta2606.github.io'}));
  assert.ok(!allowStudio({...local,origin:'https://other.example'}));
  assert.ok(!allowStudio({...local,'x-forwarded-for':'100.64.0.1'}));
});
