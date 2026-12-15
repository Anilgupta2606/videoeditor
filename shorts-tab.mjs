import {newShot} from './sequence.mjs';
import {restoreEdit} from './edit-session.mjs';

export function shortsTab({$,act,post,status,importVideo,remember,open}){
  let drafts=[],active=null,original=null,selected=-1,previewURL='',sourceDuration=0;
  const text=(s)=>{$('shortStatus').textContent=s;status(s);};
  const chosen=()=>drafts[selected];
  function clearPreview(){
    $('shortPlayer').pause();$('shortPlayer').hidden=true;$('shortPlayer').removeAttribute('src');
    if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';
  }
  function reset(info){
    clearPreview();sourceDuration=info.duration;drafts=[];active=null;original=null;selected=-1;
    $('shortLink').value='';$('shortResults').hidden=true;$('shortOriginal').hidden=true;$('shortStatus').textContent='';
  }
  function signature(d){return JSON.stringify(d.shots.map(s=>[s.start,s.end]));}
  function total(){
    const d=chosen();let sum=0;
    const valid=d.shots.length&&d.shots.every(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end<=sourceDuration+.00001&&s.end-s.start>=.015);
    if(valid)sum=d.shots.reduce((n,s)=>n+s.end-s.start,0);
    $('shortTotal').textContent=valid?'Selected '+sum.toFixed(3)+' s / requested '+d.target+' s':'Enter valid start and end times inside the source.';
    $('shortOpen').disabled=!valid||Math.abs(sum-d.target)>.0011;
  }
  function draw(){
    const d=chosen();clearPreview();$('shortResults').hidden=!d;if(!d)return;
    $('shortChoice').replaceChildren(...drafts.map((v,i)=>new Option(v.name,i)));$('shortChoice').selectedIndex=selected;
    $('shortFraming').value=d.format;
    const rows=$('shortShots');rows.replaceChildren();
    d.shots.forEach((shot,i)=>{
      const row=document.createElement('fieldset'),legend=document.createElement('legend');
      legend.textContent='Shot '+(i+1);row.append(legend);
      const detail=document.createElement('p');detail.textContent=shot.detail;row.append(detail);
      const times=document.createElement('div');times.className='pair';
      for(const [key,label] of [['start','From (s)'],['end','To (s)']]){
        const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;
        Object.assign(input,{type:'number',min:0,max:sourceDuration,step:'any',value:shot[key]??''});
        input.oninput=()=>{shot[key]=input.valueAsNumber;shot.detail='Manually adjusted; preview to check this range.';detail.textContent=shot.detail;clearPreview();total();};l.append(input);times.append(l);
      }
      row.append(times);const actions=document.createElement('div');actions.className='short-actions';
      function action(name,fn,disabled=false){const b=document.createElement('button');b.textContent=name;b.disabled=disabled;b.onclick=fn;actions.append(b);}
      action('Preview shot',()=>act(async()=>{
        clearPreview();const r=await post('/shorts-shot',{start:shot.start,end:shot.end});
        previewURL=URL.createObjectURL(await r.blob());$('shortPlayer').src=previewURL;$('shortPlayer').hidden=false;
        await $('shortPlayer').play().catch(()=>{});
      }));
      action('Earlier',()=>{[d.shots[i],d.shots[i-1]]=[d.shots[i-1],shot];draw();},i===0);
      action('Later',()=>{[d.shots[i],d.shots[i+1]]=[d.shots[i+1],shot];draw();},i===d.shots.length-1);
      action('Remove',()=>{d.shots.splice(i,1);draw();});
      row.append(actions);rows.append(row);
    });
    total();
  }
  $('shortChoice').onchange=()=>{selected=$('shortChoice').selectedIndex;draw();};
  $('shortFraming').onchange=()=>{chosen().format=$('shortFraming').value;};
  $('shortAdd').onclick=()=>{const d=chosen(),start=d.shots.at(-1)?.end||0;d.shots.push({start:Math.min(start,Math.max(0,sourceDuration-1)),end:Math.min(sourceDuration,start+1),detail:'Manually selected source range.'});draw();};
  $('shortDuplicate').onclick=()=>{const d=chosen();drafts.push({name:'Short '+(drafts.length+1),target:d.target,format:d.format,shots:structuredClone(d.shots)});selected=drafts.length-1;draw();};
  $('shortAnalyze').onclick=()=>act(async()=>{
    const link=$('shortLink').value.trim(),seconds=$('shortSeconds').valueAsNumber,count=Number($('shortCount').value),mode=$('shortMode').value;
    if(!Number.isFinite(seconds)||seconds<1||seconds>180)throw Error('Enter a target of 1–180 seconds.');
    if(link){text('Importing the linked video…');try{await importVideo(link);}catch(e){text(e.message);throw e;}}
    if(!sourceDuration)throw Error('Enter a public video link or import a local video first.');
    text('Analyzing the original footage, scene changes and available speech…');
    try{
      const data=await(await post('/shorts-plan',{seconds,count,mode})).json();
      const first=drafts.length;
      for(const result of data.drafts)drafts.push({...result,name:'Short '+(drafts.length+1),target:seconds,format:$('shortDefaultFormat').value});
      if(drafts.length===first)throw Error('No ranges fit this duration. Try a shorter target.');
      selected=first;draw();
      text(data.drafts.length+' proposal(s) ready. '+(data.usedAI?'Ranked with local AI.':'Ranked from footage evidence.')+' '+(data.notes||[]).join(' '));
    }catch(e){$('shortStatus').textContent=e.message;throw e;}
  });
  async function stash(){
    const state=await remember();
    if(active)active.saved=state;else original=state;
  }
  $('shortOpen').onclick=()=>act(async()=>{
    const d=chosen();if(!d||$('shortOpen').disabled)return;
    await stash();const key=signature(d);
    if(d.saved&&d.applied===key){
      if(d.appliedFormat!==d.format){
        const doc=structuredClone(d.saved.doc);doc.edit.framing=d.format;
        await open({...d.saved,doc,refreshFrame:true});
      }else await open(d.saved);
    }
    else{
      const previous=d.saved?.doc;
      const doc=structuredClone(previous||original.doc);
      doc.sequence.shots=d.shots.map(s=>newShot('base',s.start,s.end));
      doc.sequence.shortName=d.name;doc.sequence.layers={};
      if(!previous){doc.edit=restoreEdit();doc.attachments={};}
      Object.assign(doc.edit,{framing:d.format,trimIn:0,trimOut:d.target,position:0});
      await open({doc,generate:!previous});d.applied=key;
    }
    d.appliedFormat=d.format;active=d;$('shortOriginal').hidden=false;text(d.name+' is on the edit timeline. Adjust it in any tab or export MP4.');
  });
  $('shortOriginal').onclick=()=>act(async()=>{
    if(!original)return;await stash();await open(original);active=null;$('shortOriginal').hidden=true;text('Original timeline restored.');
  });
  return {reset};
}
