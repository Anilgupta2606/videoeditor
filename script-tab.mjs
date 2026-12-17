const stamp=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
function clipText(part,index,presenter,look,layout){
  const camera=layout==='split'?'Split screen with footage above and commentator below.':'Small bottom-right corner camera, 18% of frame width.';
  const direction=presenter
    ? camera+' AI commentator: '+look.trim().replace(/[.]+$/,'')+'. '+part.reaction+' '+(index?'Match the attached clip 1 portrait, outfit and voice. ':'')+'Lip-sync the line.'
    : 'Off-screen voiceover only.';
  const speech=[index===0&&part.hook,part.voice,part.cta].filter(Boolean).map(s=>s.trim().replace(/^["“]|["”]$/g,'')).join(' ');
  return {
    title:'Clip '+(index+1)+': '+part.beat+' ('+stamp(part.start)+' – '+stamp(part.end)+')',
    layout:(part.mode==='recreation'?'AI recreation of documented footage. ':part.mode==='real'?'Use original footage '+part.footage.from+'–'+part.footage.to+'s. ':'')+'9:16 vertical, 10 seconds. '+direction+' '+part.visual+' No added titles or watermarks.',
    speaker:'['+(presenter?'AI COMMENTATOR':'VOICEOVER')+' – '+part.tone+']',
    speech:'“'+speech+'”'
  };
}

export function promptFor(...args){
  const c=clipText(...args);
  return '### **'+c.title+'**\n\n**[ON-SCREEN LAYOUT]** *('+c.layout+')*\n\n**'+c.speaker+'** '+c.speech;
}

export function scriptTab({$,act,post,saveFile,assemble,importReference,openCuts}){
  const files=[],movie=$('refMovie'),still=$('refStill'),presenter=$('presenter');
  const note=text=>$('storyStatus').textContent=text;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  let separate=null,original=null;
  let draft,first,url,start,box,sourceName='',revision=0,draftRevision=-1;
  const message=text=>$('researchNote').textContent=text;
  const parameters=()=>({topic:$('storyTopic').value,seconds:Number($('storySeconds').value),mode:$('storyMode').value,articles:$('storyArticles').value,publicWatch:$('publicWatch').checked});
  const reference=(p)=>p.footage.from+'–'+p.footage.to+'s · '+p.refs.map(r=>'['+r.number+'] '+r.url+' “'+r.quote+'”').join(' · ');
  const edited=()=>{$('draftLabel').textContent='Edited draft · Recheck your changes against the sources.';draft.edited=true;};
  const image=document.createElement('canvas');
  const options=()=>[presenter.checked,$('presenterLook').value,$('presenterLayout').value];
  const prompt=(part,i)=>promptFor(part,i,...options());
  function update(){
    $('presenterOptions').hidden=!presenter.checked;
    $('presenterCrop').hidden=!presenter.checked||!files.length;
    draft?.parts.forEach((part,i)=>{
      const card=$('sceneCards').children[i],budget=part.cta?23:part.words,words=[part.voice,part.cta].filter(Boolean).join(' ').trim().split(/\s+/).filter(Boolean).length;
      if(i===0){
        const count=part.hook.trim().split(/\s+/).filter(Boolean).length;
        card.querySelector('.hookBudget').textContent=count+' / 7 words'+(count>7?' · Shorten for 3 seconds':'');
      }
      card.querySelector('.voiceBudget').textContent=words+' / '+budget+' words'+(words>budget?' · Shorten for natural speech':'');
      const c=clipText(part,i,...options());
      card.querySelector('h3').textContent=c.title;
      card.querySelector('em').textContent='('+c.layout+')';
      card.querySelector('p').replaceChildren(node('strong',c.speaker),' '+c.speech);
      card.querySelector('[data-field="reaction"]').hidden=!presenter.checked;
    });
  }
  $('presenterLayout').onchange=presenter.onchange=$('presenterLook').oninput=update;
  function render(){
    $('storyOutput').hidden=false;
    $('draftLabel').textContent=(draft.mode==='real'?'Real footage':'AI recreation')+' · '+draft.topic+' · '+draft.name;
    $('openEvidence').hidden=draft.mode!=='real';
    $('evidenceList').replaceChildren();$('sceneCards').replaceChildren();
    draft.sources.forEach((s,i)=>{
      const link=node('a',(i+1)+'. '+s.kind+' · '+s.title);
      Object.assign(link,{href:s.url,target:'_blank',rel:'noopener noreferrer'});
      $('evidenceList').append(link,node('small',(s.date||'Date unknown')+' · '+(s.read?'Page read':'Search excerpt')),node('p',s.excerpt.slice(0,240)));
    });
    draft.parts.forEach((part,i)=>{
      const card=node('article',''),edit=node('details','');
      card.append(node('h3',''),node('strong','[ON-SCREEN LAYOUT]'),node('em',''),node('p',''));
      edit.append(node('summary','Edit clip'));
      const fields={visual:'Main footage and camera',reaction:'Commentator reaction',tone:'Voice delivery',
        ...(i===0?{hook:'Opening hook · 0–3s'}:{}),voice:i===0?'Narration · 3–10s':'Narration',...(part.cta?{cta:'Closing question and CTA'}:{})};
      for(const [key,title] of Object.entries(fields)){
        const label=node('label',title),input=node('textarea',part[key]);
        label.dataset.field=key;
        input.oninput=()=>{part[key]=input.value;edited();update();};
        label.append(input);edit.append(label);
        if(['hook','voice'].includes(key))edit.append(Object.assign(node('small',''),{className:key+'Budget'}));
      }
      const copy=node('button','Copy generation prompt');
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(prompt(part,i));note('Clip '+(i+1)+' copied.');}
        catch{
          const field=node('textarea',prompt(part,i));field.readOnly=true;card.append(field);field.select();
          field.onblur=()=>field.remove();note('Copy the selected prompt.');
        }
      };
      const evidence=node('details','');
      evidence.append(node('summary','Original '+part.footage.from+'–'+part.footage.to+'s · Check evidence'));
      if(draft.sourceURL)evidence.append(Object.assign(node('a','Open original video'),{href:draft.sourceURL,rel:'noopener noreferrer',target:'_blank'}));
      if(part.footage.seen)evidence.append(node('p','YouTube check · '+part.footage.seen));
      for(const v of part.footage.visuals)evidence.append(node('p',v.at+'s · '+[v.text,...v.labels].filter(Boolean).join(', ')));
      for(const v of part.footage.speech)evidence.append(node('p',v.at+'s · '+v.text));
      for(const ref of part.refs)evidence.append(Object.assign(node('a','Source '+ref.number),{href:ref.url,target:'_blank',rel:'noopener noreferrer'}),node('p',ref.quote));
      card.append(edit,copy,evidence);$('sceneCards').append(card);
    });
    update();
  }
  async function discover(){
    message('Checking public videos, dates, views and articles…');
    const {videos,sources}=await(await post('/script-search',parameters())).json();
    const list=$('footageChoices');list.replaceChildren();
    for(const row of videos){
      const choice=node('button','Use as reference');
      choice.onclick=()=>{$('storyLink').value=row.url;message('Selected. Research and write will import this link.');};
      list.append(Object.assign(node('a',row.title),{href:row.url,target:'_blank',rel:'noopener noreferrer'}),
        node('p',[row.kind,row.date||'Date unknown',row.views==null?'Views unknown':row.views+' views'].join(' · ')),choice);
    }
    for(const row of sources.filter(s=>s.read)){
      list.append(Object.assign(node('a',row.title),{href:row.url,target:'_blank',rel:'noopener noreferrer'}));
    }
    message(videos.length+' video candidates · '+sources.filter(s=>s.read).length+' articles read. '+(videos.length?'Select a reference or use your original.':'Paste a link or import your own footage.'));
  }
  for(const id of ['storyTopic','storyArticles','storySeconds'])$(id).addEventListener('input',()=>$('footageChoices').replaceChildren());
  $('findFootage').onclick=()=>act(()=>discover().catch(e=>{message(e.message);throw e;}));
  function selectReference(ref){
    revision++;sourceName=ref?.name||'';
    $('storyLink').value='';$('publicWatch').checked=false;
    $('referenceReset').hidden=!separate;
    $('storySource').textContent=ref?(separate?'Reference':'Original')+' · '+ref.name+' · '+ref.duration.toFixed(1)+'s':'Upload a reference or paste a link.';
    $('openEvidence').hidden=true;
    if(draft)message('Reference changed. Existing script still refers to '+draft.name+'.');
  }
  $('referenceReset').onclick=()=>act(async()=>{
    await post('/script-clear',{referenceId:separate.id});
    separate=null;selectReference(original);message('Reference cleared.');
  });
  $('referenceFile').onchange=e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    act(async()=>{
      message('Uploading reference without changing your edit…');
      try{
        separate={...await importReference('',file),file};selectReference(separate);
        message('Reference ready. Choose a public topic and click Research and write.');
      }catch(error){message(error.message);throw error;}
    },'Uploading reference video…');
  };
  $('openEvidence').onclick=()=>act(async()=>{
    if(draftRevision!==revision)throw Error('Reference changed. Research the new footage first.');
    await openCuts(draft.parts,separate);
  });
  $('writeStory').onclick=()=>act(async()=>{
    if(draft&&!confirm('Replace the current script and edits?'))return;
    try{
      const settings=parameters(),link=$('storyLink').value.trim();
      if(!settings.topic.trim())throw Error('Enter the public topic to research first.');
      if(!sourceName&&!link)return await discover();
      if(link){
        message('Importing original footage…');
        separate=await importReference(link);selectReference(separate);
      }
      $('storyOutput').hidden=true;
      message('Checking original frames, audio and sources, then asking HEART to write and review…');
      const start=$('storyStart').value;
      draft=await(await post('/script',{...settings,referenceId:separate?.id,start:start===''?null:Number(start)})).json();
      draft.name=sourceName;draftRevision=revision;
      render();
      message('HEART reviewed '+draft.parts.length+' clips. Check the excerpts and original footage before publishing. '+draft.notes.join(' '));
    }catch(e){message(e.message);throw e;}
  });
  $('saveStory').onclick=()=>{
    const lines=['# '+draft.topic,draft.mode==='real'?'Real footage & facts':'AI recreation from evidence','Original: '+(draft.sourceURL||draft.name),draft.edited?'Edited after review. Verify changes.':'Review the cited excerpts before publishing.',draft.parts.map(prompt).join('\n\n---\n\n'),'## Research',...draft.parts.map((p,i)=>'Clip '+(i+1)+' · '+reference(p)),...draft.sources.map((s,i)=>(i+1)+'. '+s.kind+' — '+s.title+' '+s.url)];
    saveFile(new Blob([lines.join('\n\n')],{type:'text/markdown'}),'studio-script.md');
  };
  function order(){
    $('storyOrder').replaceChildren();
    files.forEach((file,i)=>{
      const row=node('div',(i+1)+'. '+file.name);row.append(document.createElement('br'));
      for(const [name,delta] of [['Earlier',-1],['Later',1],['Remove',0]]){
        const b=node('button',name);b.disabled=!!delta&&!files[i+delta];
        b.onclick=()=>{files.splice(i,1);if(delta)files.splice(i+delta,0,file);order();};
        row.append(b);
      }
      $('storyOrder').append(row);
    });
    if(first!==files[0]){
      first=files[0];movie.pause();movie.removeAttribute('src');
      if(url)URL.revokeObjectURL(url);
      if(first)movie.src=url=URL.createObjectURL(first);
      movie.load();still.hidden=true;$('saveRef').disabled=true;
    }
    $('joinStory').disabled=files.length<2;
    update();
  }
  $('storyFiles').onchange=e=>{
    const incoming=Array.from(e.target.files);e.target.value='';
    if(incoming.some(f=>!/[.](mp4|mov|m4v|mkv|webm)$/i.test(f.name)))return note('Choose MP4, MOV, M4V, MKV or WebM files.');
    files.push(...incoming);order();note(files.length+' parts. Check their order before joining.');
  };
  $('joinStory').onclick=()=>act(async()=>{
    try{note(await assemble(files,note)||'Timeline unchanged.');}catch(e){note(e.message);throw e;}
  });
  $('freezeRef').onclick=()=>{
    if(movie.readyState<2)return note('Play part 1 first. Use MP4 if your browser cannot play this format.');
    movie.pause();image.width=still.width=movie.videoWidth;image.height=still.height=movie.videoHeight;
    image.getContext('2d').drawImage(movie,0,0);still.hidden=false;box=start=null;
    $('saveRef').disabled=true;paint();
  };
  function paint(){
    const ctx=still.getContext('2d');ctx.drawImage(image,0,0);
    if(box){ctx.strokeStyle='#d6b7ff';ctx.lineWidth=3*still.width/still.clientWidth;ctx.strokeRect(...box);}
  }
  function point(e){
    const r=still.getBoundingClientRect();
    return [[e.clientX-r.left,r.width,still.width],[e.clientY-r.top,r.height,still.height]].map(([x,w,size])=>Math.round(size*Math.max(0,Math.min(1,x/w))));
  }
  still.onpointerdown=e=>{still.setPointerCapture(e.pointerId);start=point(e);box=null;$('saveRef').disabled=true;paint();};
  still.onpointermove=e=>{
    if(!start)return;
    const [x,y]=point(e),[a,b]=start;
    box=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];
    $('saveRef').disabled=box[2]<8||box[3]<8;paint();
  };
  still.onpointerup=still.onpointercancel=()=>{start=null;};
  $('saveRef').onclick=()=>{
    const crop=document.createElement('canvas');crop.width=box[2];crop.height=box[3];
    crop.getContext('2d').drawImage(image,...box,0,0,crop.width,crop.height);
    crop.toBlob(blob=>blob?saveFile(blob,'commentator.png'):note('Capture a smaller area.'),'image/png');
  };
  return {sourceChanged(name,duration){
    original={name,duration};
    if(!separate)selectReference(original);
  }};
}
