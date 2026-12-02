import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'studio-host-browser-'));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--no-first-run','--remote-debugging-port=0','--user-data-dir='+tmp,'http://127.0.0.1:8937/'],{stdio:'ignore'});
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
try{
 const active=path.join(tmp,'DevToolsActivePort');for(let i=0;i<150 && !fs.existsSync(active);i++)await sleep(100);
 const port=fs.readFileSync(active,'utf8').split('\n')[0];
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise(ok=>ws.onopen=ok);const pending=new Map();let n=0;
 ws.onmessage=({data})=>{const v=JSON.parse(data);if(pending.has(v.id))pending.get(v.id)(v.result);};
 const call=(method,params)=>new Promise(ok=>{pending.set(++n,ok);ws.send(JSON.stringify({id:n,method,params}));});
 async function evaluate(expression){return (await call('Runtime.evaluate',{expression,returnByValue:true})).result.value;}
 async function wait(expr){for(let i=0;i<1200;i++){if(await evaluate(expr))return;await sleep(100);}throw Error(expr);}
 await wait('document.querySelector("#status")?.textContent.includes("Connected")');
 async function upload(id,file){const dom=await call('DOM.getDocument',{});const {nodeId}=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#'+id});await call('DOM.setFileInputFiles',{nodeId,files:[file]});}
 const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
 const source=path.join(tmp,'first.mp4'),next=path.join(tmp,'second.mp4'),host=path.join(tmp,'host.png');
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=black:s=160x240:r=10:d=12','-c:v','libx264',source]);
 fs.copyFileSync(source,next);
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=red:s=64x64','-frames:v','1',host]);
 const click=id=>evaluate("document.getElementById("+JSON.stringify(id)+").click()");
 const field=id=>"document.getElementById("+JSON.stringify(id)+")";
 const set=async(id,v)=>evaluate(field(id)+".value="+JSON.stringify(v)+";"+field(id)+".dispatchEvent(new Event('input',{bubbles:true}))");
 const ready=()=>wait("!document.getElementById('controls').disabled");
 const value=id=>evaluate(field(id)+'.value');
 await upload('source',source);await ready();await upload('host',host);await ready();
 await set('watermark','Anime');await set('hook','First video');await set('topic','First topic');
 await set('subscribeStyle','brandvideo');await click('saveBrand');await ready();
 assert.ok(await evaluate("document.querySelector('#overlayTracks').textContent.includes('Closing badge')"));
 await upload('source',next);await ready();
 assert.equal(await value('topic'),'');assert.equal(await value('hook'),'');assert.equal(await value('watermark'),'');
 assert.equal(await evaluate(field('hostName')+'.textContent'),'');
 await set('brandChannel','mystery');await set('watermark','Mystery');await click('saveBrand');await ready();
 await set('brandChannel','anime');await click('applyBrand');await ready();
 assert.equal(await value('watermark'),'Anime');assert.equal(await evaluate(field('hostName')+'.textContent'),'host.png');
 assert.equal(await value('hook'),'');
 await set('brandChannel','mystery');await click('applyBrand');await ready();
 assert.equal(await value('watermark'),'Mystery');assert.equal(await evaluate(field('hostName')+'.textContent'),'');
 await click('reuseBrand');await ready();assert.equal(await value('watermark'),'Anime');
 // The black source must remain black when a red host is attached.
 await click('inspectSource');await ready();
 await evaluate("Array.from(document.querySelectorAll('#findings article')).find(row=>row.textContent.includes('Silent video')).querySelector('button').click()");
 await wait(field('status')+'.textContent.includes("Original preview ready")');
 const hasRed=()=>evaluate(`(()=>{const v=document.querySelector('#player'),canvas=document.createElement('canvas');canvas.width=160;canvas.height=240;const c=canvas.getContext('2d');c.drawImage(v,0,0,160,240);const px=c.getImageData(0,0,160,240).data;for(let i=0;i<px.length;i+=4)if(px[i]>150 && px[i+1]<60)return true;return false})()`);
 assert.equal(await hasRed(),false);
 await click('preview');await wait(field('status')+'.textContent.includes("Edited preview ready")');
 assert.equal(await hasRed(),true);
 const legacy=path.join(tmp,'old.heartedit');
 fs.writeFileSync(legacy,JSON.stringify({version:1,edit:{hook:'Old project',trimIn:2,trimOut:8}}));
 await upload('loadEdit',legacy);await ready();
 assert.equal(await value('subscribeStyle'),'off');assert.equal(await value('watermark'),'');assert.equal(await value('hook'),'Old project');
 await click('compare');await ready();await wait(field('player')+'.readyState>=2');
 assert.equal(await evaluate(field('compare')+'.textContent'),'Show original frame');
 await click('compare');await ready();assert.equal(await evaluate(field('surface')+'.hidden'),false);
 await click('compare');await ready();assert.equal(await evaluate(field('player')+'.currentTime'),0);
 await evaluate("document.querySelector('#overlayTracks button').click()");await ready();
 assert.equal(await value('position'),'2');await click('export');await ready();
 assert.equal(await evaluate(field('download')+'.hidden'),false);
 console.log('Passed channel switching, presets, previous branding, legacy restore, frame comparison, timeline preview and export.');ws.close();
}finally{chrome.kill();await new Promise(ok=>chrome.once('exit',ok));fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3});}
