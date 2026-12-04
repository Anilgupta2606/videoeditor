import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-host-browser-'));
const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless',
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--no-first-run',
    '--remote-debugging-port=0',
    '--user-data-dir=' + tmp,
    'http://127.0.0.1:8937/finishing.html',
  ],
  { stdio: 'ignore' },
);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
try {
  const active = path.join(tmp, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(active); i++) await sleep(100);
  const port = fs.readFileSync(active, 'utf8').split('\n')[0];
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  const pending = new Map();
  let n = 0;
  ws.onmessage = ({ data }) => {
    const v = JSON.parse(data);
    if (pending.has(v.id)) pending.get(v.id)(v.result);
  };
  const call = (method, params) =>
    new Promise((ok) => {
      pending.set(++n, ok);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  async function evaluate(expression) {
    return (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  }
  async function wait(expr) {
    for (let i = 0; i < 1200; i++) {
      if (await evaluate(expr)) return;
      await sleep(100);
    }
    throw Error(expr);
  }
  async function upload(id, file) {
    const dom = await call('DOM.getDocument', {});
    const { nodeId } = await call('DOM.querySelector', { nodeId: dom.root.nodeId, selector: '#' + id });
    await call('DOM.setFileInputFiles', { nodeId, files: Array.isArray(file) ? file : [file] });
  }
  const ff = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find(fs.existsSync);

  await wait("document.querySelector('#at')");
  const source = path.join(tmp, 'base.mp4');
  execFileSync(ff, [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=blue:s=160x240:r=30:d=2',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:duration=2',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    source,
  ]);
  const click = (id) => evaluate('document.getElementById(' + JSON.stringify(id) + ').click()');
  const set = (id, value) =>
    evaluate(
      '(()=>{const el=document.getElementById(' +
        JSON.stringify(id) +
        ');el.value=' +
        JSON.stringify(value) +
        ";el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))})()",
    );
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  await upload('files', source);
  await wait("document.querySelector('#library').options.length===1");
  await click('add');
  await wait("document.querySelector('#selected').options.length===1");
  await click('title');
  await set('words', 'ANIME NIGHT');
  await set('emphasis', 'NIGHT');
  await set('styleTarget', 'word');
  await set('size', 9);
  await set('fill', '#fdaa35');
  await set('styleTarget', 'layer');
  assert.equal(await evaluate("document.querySelector('#size').value"), '6');
  await set('length', 1.5);
  await set('rotation', 12);
  await click('key');
  await click('saveStyle');
  await click('next');
  assert.match(await evaluate("document.querySelector('#clock').value"), /0.03/);
  await click('marker');
  await click('play');
  await pause(350);
  await click('play');
  assert.ok(parseFloat(await evaluate("document.querySelector('#clock').value")) > 0.15);
  await click('saveProject');
  await wait("document.querySelector('#notice').textContent.includes('Saved finishing')");
  await evaluate(
    "document.querySelector('#selected').selectedIndex=0;document.querySelector('#selected').dispatchEvent(new Event('change'))",
  );
  await set('red', 0.8);
  await click('ref');
  await click('match');
  await click('track');
  await evaluate(
    "(()=>{const c=document.querySelector('#screen'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{clientX:r.left+r.width/2,clientY:r.top+r.height/2}))})()",
  );
  await wait("document.querySelector('#notice').textContent.includes('Tracking complete')");
  assert.equal(await evaluate("document.querySelector('#mask').value"), 'Blur region');
  await set('mask', 'None');
  await set('endSpeed', 1.2);
  await click('record');
  await wait("document.querySelector('#record').textContent.includes('Stop narration')");
  await pause(400);
  await click('record');
  await wait("document.querySelector('#selected').options.length===3");
  await set('presetName', 'Test preset');
  await click('savePreset');
  await click('applyPreset');
  const projectName='Night cut';
  await set('projectName',projectName);await click('saveProject');await wait("document.querySelector('#projectLibrary').selectedOptions[0]?.text==='Night cut'");
  await click('duplicateProject');await wait("document.querySelector('#notice').textContent.includes('Editing the duplicate')");
  assert.equal(await evaluate("document.querySelector('#projectLibrary').options.length"),2);
  await set('projectLibrary',await evaluate("Array.from(document.getElementById('projectLibrary').options).find(o=>o.text==='Night cut').value"));
  await click('restoreProject');await wait("document.querySelector('#notice').textContent==='Opened Night cut'");
  await click('queue');
  const chooseTitle="(()=>{const el=document.querySelector('#selected');el.value=[...el.options].find(o=>o.text==='ANIME NIGHT').value;el.dispatchEvent(new Event('change'));})()";
  await evaluate(chooseTitle);
  await set('opacity',0);
  await click('deliver');
  await wait(
    "document.querySelector('#jobs a')||document.querySelector('#jobs').textContent.includes('Failed')",
  );
  assert.ok(
    await evaluate("!!document.querySelector('#jobs a')"),
    await evaluate("document.querySelector('#notice').textContent"),
  );
  const capture = await call('Runtime.evaluate', {
    expression:
      "(async()=>{const b=await(await fetch(document.querySelector('#jobs a').href)).blob();return await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(b)})})()",
    awaitPromise: true,
    returnByValue: true,
  });
  const dest = path.join(tmp, 'delivered.mp4');
  fs.writeFileSync(dest, Buffer.from(capture.result.value, 'base64'));
  const info = JSON.parse(
    execFileSync(ff.replace(/ffmpeg$/, 'ffprobe'), [
      '-v',
      'error',
      '-show_streams',
      '-show_format',
      '-of',
      'json',
      dest,
    ]),
  );
  assert.ok(info.streams.some((s) => s.codec_name === 'h264'));
  assert.ok(info.streams.some((s) => s.codec_name === 'aac'));
  assert.ok(+info.format.duration > 1.7);
  const v=info.streams.find(s=>s.codec_type==='video');
  assert.equal(Number(v.nb_frames),Math.round(Number(v.duration)*30));
  await wait("!document.getElementById('deliver').disabled");
  await evaluate(chooseTitle);assert.equal(+await evaluate("document.getElementById('opacity').value"),0);
  await evaluate("document.querySelector('#audioLanes button').click()");
  await wait("document.querySelector('#stemLinks a')");
  const wav=await call('Runtime.evaluate',{expression:"(async()=>{const r=await fetch(document.querySelector('#stemLinks a').href);const b=new Uint8Array(await r.arrayBuffer());return [String.fromCharCode(...b.slice(0,4)),b.length,b.slice(44).some(v=>v!==0)]})()",awaitPromise:true,returnByValue:true});
  assert.deepEqual([wav.result.value[0],wav.result.value[2]],['RIFF',true]);
  const raw = execFileSync(ff, [
    '-v',
    'error',
    '-ss',
    '0.35',
    '-i',
    dest,
    '-frames:v',
    '1',
    '-vf',
    'scale=80:120',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    '-',
  ]);
  let blue = 0,
    white = 0;
  for (let i = 0; i < raw.length; i += 3) {
    if (raw[i + 2] > 100 && raw[i + 2] > raw[i] + 80) blue++;
    if (raw[i] > 135 && raw[i + 1] > 135 && raw[i + 2] > 135) white++;
  }
  assert.ok(blue > 2000 && white > 2, 'The export must show the blue base and white title.');
  console.log(
    'Passed live layers, timeline stepping, motion, style/project saving, color matching and normalized MP4 delivery.',
    info.format.duration,
  );
  ws.close();
} finally {
  chrome.kill();
  await new Promise((ok) => chrome.once('exit', ok));
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
}
