import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'studio-host-browser-'));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--window-size=1440,1250','--no-first-run','--remote-debugging-port=0','--user-data-dir='+tmp,'http://127.0.0.1:8937/'],{stdio:'ignore'});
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
 async function upload(id,file){const dom=await call('DOM.getDocument',{});const {nodeId}=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#'+id});await call('DOM.setFileInputFiles',{nodeId,files:Array.isArray(file)?file:[file]});}
 const ff=['/opt/homebrew/bin/ffmpeg','/usr/local/bin/ffmpeg'].find(fs.existsSync);
 const source=path.join(tmp,'first.mp4'),next=path.join(tmp,'second.mp4'),host=path.join(tmp,'host.png');
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=black:s=160x240:r=10:d=12','-c:v','libx264',source]);
 fs.copyFileSync(source,next);
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=red:s=64x64','-frames:v','1',host]);
 const music=path.join(tmp,'bed.wav');
 execFileSync(ff,['-v','error','-f','lavfi','-i','sine=frequency=330:duration=2','-c:a','pcm_s16le',music]);
 const click=id=>evaluate("document.getElementById("+JSON.stringify(id)+").click()");
 const field=id=>"document.getElementById("+JSON.stringify(id)+")";
 const set=async(id,v)=>evaluate(field(id)+".value="+JSON.stringify(v)+";"+field(id)+".dispatchEvent(new Event('input',{bubbles:true}))");
 const ready=()=>wait("!document.getElementById('controls').disabled");
 const value=id=>evaluate(field(id)+'.value');
 const documentPath=path.join(tmp,'post.md'),markdown='# Exact title\n\nDescription\n\n## Tags\neel, ocean\n\n**Suggested opening hook**\n```\nTwo eel jaws?\n```\n**Suggested on-screen banner**\n```\nWATCH THE JAW\n```\n';
 fs.writeFileSync(documentPath,markdown);
 await upload('source',[source,documentPath]);await ready();assert.equal(await value('postText'),markdown);
 await wait("document.getElementById('hook').value && document.getElementById('banner').value");
 assert.equal(await value('hook'),'Two eel jaws?');assert.equal(await value('banner'),'WATCH THE JAW');
 await click('hookEnabled');assert.equal(await value('hook'),'Two eel jaws?');await click('hookEnabled');
 await evaluate("document.querySelector('nav [data-tool=Titles]').click()");
 await click('placeHook');await ready();assert.equal(await evaluate(field('titleBox')+'.hidden'),false);
 async function drag(id,dx,dy){
   const {x,y}=await evaluate("(()=>{const r="+field(id)+".getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
   await call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx,y:y+dy,buttons:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y:y+dy,button:'left',clickCount:1});
 }
 await drag('layoutText',15,30);assert.ok(Number(await value('hookY'))>.12);
 await drag('sizeTitle',15,0);assert.ok(Number(await value('hookScale'))>1);
 // A background tab can defer play() indefinitely.
 await evaluate("player.play=()=>new Promise(()=>{});document.querySelector('#framing').value='9:16 fill'");
 await click('preview');await wait("!previewFeedback.hidden");await click('stopPreview');await ready();
 assert.equal(await evaluate("previewFeedback.hidden"),true);
 await click('preview');await ready();
 await wait("!player.hidden && player.readyState>=2");
 assert.deepEqual(await evaluate("[player.videoWidth,player.videoHeight,previewFeedback.hidden]"),[360,640,true]);
 await evaluate("delete player.play;document.querySelector('#framing').value='Original'");
 await upload('host',host);await ready();
 assert.equal(await evaluate(field('monitorView')+'.textContent'),'Edited frame');
 assert.ok(await evaluate("(()=>{const c=document.createElement('canvas');c.width=160;c.height=240;const g=c.getContext('2d');g.drawImage(document.querySelector('#frame'),0,0,160,240);const p=g.getImageData(0,0,160,240).data;return p.some((v,i)=>i%4===0&&v>160&&p[i+1]<60)})()"));

 await upload('music',music);await ready();
 await set('subscribeStyle','both');await evaluate("document.querySelector('nav [data-tool=Layers]').click()");
 await evaluate("document.getElementById('layerName').value='host';document.getElementById('layerName').dispatchEvent(new Event('change'))");
 await click('placeLayer');await ready();await drag('layerLabel',35,-30);await ready();await wait("!document.getElementById('layerHandle').hidden");
 assert.ok(Number(await value('layerX'))>.04);await drag('turnLayer',-10,-30);await ready();assert.notEqual(Number(await value('layerRotation')),0);
 await click('finish');await wait("document.querySelector('#finishFrame').contentDocument?.querySelector('#selected')?.options.length>=3");
 const fdoc="document.querySelector('#finishFrame').contentDocument";
 const names=await evaluate("Array.from("+fdoc+".querySelector('#selected').options,o=>o.text)");
 for(const label of ['Host','Subscribe sticker','Closing badge','hook','banner','Music'])assert.ok(names.includes(label),label+': '+names);
 const fc=id=>evaluate(fdoc+".getElementById("+JSON.stringify(id)+").click()");
 const choose=async(label)=>{await evaluate("(()=>{const d="+fdoc+",s=d.querySelector('#selected');s.value=[...s.options].find(o=>o.text==="+JSON.stringify(label)+").value;s.dispatchEvent(new Event('change'))})()");};
 const fset=(id,v)=>evaluate("(()=>{const el="+fdoc+".getElementById("+JSON.stringify(id)+");el.value="+JSON.stringify(v)+";el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))})()");
 await choose('Host');await fset('x',.65);await fc('title');await fset('words','Finishing only');await fc('close');
 await wait("!document.getElementById('finishDialog').open");await ready();
 assert.equal(+await value('layerX'),.65);
 await set('layerX',.8);await click('saveLayer');await ready();await click('finish');await wait("document.getElementById('finishDialog').open");
 await choose('Host');assert.equal(+await evaluate(fdoc+".querySelector('#x').value"),.8);
 assert.ok(await evaluate("Array.from("+fdoc+".querySelector('#selected').options,o=>o.text).includes('Finishing only')"));
 await fc('close');await wait("!document.getElementById('finishDialog').open");await ready();
 await click('preview');await ready();
 await wait("!player.hidden && player.readyState>=2");
 assert.ok(await evaluate("player.duration<=6.1 && player.videoHeight<=640"));
 await click('export');await ready();assert.equal(await evaluate(field('download')+'.hidden'),false,await value('status'));
 console.log('Verified independent host, titles and CTA layers, two-way placement, preserved Finishing work and main-editor export.');ws.close();
}finally{chrome.kill();await new Promise(ok=>chrome.once('exit',ok));fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3});}
