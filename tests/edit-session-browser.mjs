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
 async function upload(id,file){const dom=await call('DOM.getDocument',{});const {nodeId}=await call('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#'+id});await call('DOM.setFileInputFiles',{nodeId,files:Array.isArray(file)?file:[file]});}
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
 const documentPath=path.join(tmp,'post.md'),markdown='# Exact title\n\nDescription\n\n## Tags\neel, ocean\n\n**Suggested opening hook**\n```\nTwo eel jaws?\n```\n**Suggested on-screen banner**\n```\nWATCH THE JAW\n```\n';
 fs.writeFileSync(documentPath,markdown);
 await upload('source',[source,documentPath]);await ready();assert.equal(await value('postText'),markdown);
 await wait(field('hook')+".value==='Two eel jaws?'");assert.equal(await value('hook'),'Two eel jaws?');assert.equal(await value('banner'),'WATCH THE JAW');
 await click('browseFilters');await ready();
 const tiles=await evaluate("Array.from(document.querySelectorAll('#filterGallery button'),b=>b.value)");
 assert.deepEqual(tiles,await evaluate("Array.from(document.querySelector('#grade').options,o=>o.value)"));
 for(const look of ['Porcelain','Original']){
   await evaluate("Array.from(document.querySelectorAll('#filterGallery button')).find(b=>b.value==="+JSON.stringify(look)+").click()");await ready();
   assert.equal(await value('grade'),look);
   assert.equal(await evaluate("document.querySelector('#filterGallery [aria-pressed=true]').value"),look);
 }
 assert.ok(await evaluate("document.querySelector('.studio-logo').naturalWidth>0"));
 await click('hookEnabled');assert.equal(await value('hook'),'Two eel jaws?');await click('hookEnabled');
 await evaluate("document.querySelector('nav [data-tool=Titles]').click()");
 for(const id of ['hookFont','bannerFont']){
   const fonts=await evaluate('Array.from('+field(id)+'.options,o=>o.value)');
   for(const face of ['Classic','Anime','Mystery','Cinzel','Georgia','Times New Roman'])assert.ok(fonts.includes(face));
 }
 await set('hookFont','Anime');await set('bannerFont','Georgia');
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
 await upload('host',host);await ready();
 assert.equal(await evaluate(field('monitorView')+'.textContent'),'Edited frame');
 assert.ok(await evaluate("(()=>{const c=document.createElement('canvas');c.width=160;c.height=240;const g=c.getContext('2d');g.drawImage(document.querySelector('#frame'),0,0,160,240);const p=g.getImageData(0,0,160,240).data;return p.some((v,i)=>i%4===0&&v>160&&p[i+1]<60)})()"));
 await set('watermark','Anime');await set('hook','First video');await set('topic','First topic');
 await set('subscribeStyle','both');await click('saveBrand');await ready();
 assert.ok(await evaluate("document.querySelector('#overlayTracks').textContent.includes('Closing badge')"));
 await upload('source',next);await ready();assert.equal(await value('postText'),'');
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
 await click('preview');await wait(field('status')+'.textContent.includes("proxy up to 640 px")');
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
 const shotCount=()=>evaluate(field('shotList')+'.options.length');
 const run=async id=>{await click(id);await ready();};
 const select=async(id,n)=>evaluate(field(id)+'.selectedIndex='+n+';'+field(id)+".dispatchEvent(new Event('change',{bubbles:true}))");
 await set('position','4');await run('splitShot');assert.equal(await shotCount(),2);
 await run('undoEdit');assert.equal(await shotCount(),1);
 await run('redoEdit');assert.equal(await shotCount(),2);
 await select('shotList',1);await set('shotSpeed','2');await set('shotZoomOut','1.3');await run('applyShot');
 assert.match(await evaluate(field('duration')+'.textContent'),/0:08/);
 const blue=path.join(tmp,'cutaway.mp4');
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=blue:s=160x240:r=10:d=2','-c:v','libx264',blue]);
 await upload('extraClip',blue);await ready();assert.equal(await shotCount(),3);
 await run('earlierShot');await set('position','0.5');await run('coldAt');assert.ok(await shotCount()>=3);
 await set('position','0');await run('newCue');await set('cueText','A new opening');await set('cueTranslation','Una nueva apertura');await run('writeCue');
 assert.equal(await evaluate(field('captions')+'.checked'),true);
 await set('layerStart','0.1');await set('layerEnd','0.8');await run('saveLayer');
 await run('export');assert.equal(await evaluate(field('download')+'.hidden'),false);
 await set('meterTrack','draft');await run('meterAudio');assert.match(await evaluate(field('mixReading')+'.textContent'),/LUFS/);
 const count=await shotCount();
 await call('Page.reload',{});await wait('document.querySelector("#status")?.textContent.includes("Connected")');
 await upload('source',next);await ready();await run('recoverCut');
 assert.match(await evaluate(field('missingMedia')+'.textContent'),/cutaway/);
 await upload('relinkCut',blue);await ready();
 assert.equal(await shotCount(),count);assert.equal(await evaluate(field('cueText')+'.value'),'A new opening');
 const documented=path.join(tmp,'unlabelled.mp4');
 execFileSync(ff,['-v','error','-f','lavfi','-i','color=black:s=640x360:r=10:d=3','-vf',"drawtext=fontfile='/System/Library/Fonts/Supplemental/Arial Bold.ttf':text='Anglerfish use a glowing lure':fontcolor=white:fontsize=32:x=40:y=160",'-c:v','libx264',documented]);
 await upload('source',documented);await ready();await wait(field('postText')+".value.length>0");
 assert.match(await value('postText'),/anglerfish|glowing lure/i);
 assert.ok((await value('hook')).length && (await value('banner')).length);
 assert.ok(await evaluate("document.querySelectorAll('#titleChoices button').length>=2"));
 assert.equal(await evaluate("Object.entries(localStorage).some(([k,v])=>k.includes('unlabelled.mp4') && v.includes('### YouTube Shorts'))"),false);
 console.log('Verified sidecar and footage-only imports, editable title choices, preview placement, resizing, and in-memory publishing draft.');
 console.log('Verified split, undo/redo, speed, zoom, cutaway import, reorder, cold open, edited bilingual cues, layer timing, mix meters, export and autosave relink.');
 console.log('Passed channel switching, presets, previous branding, legacy restore, frame comparison, timeline preview and export.');ws.close();
}finally{chrome.kill();await new Promise(ok=>chrome.once('exit',ok));fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3});}
