export function promptFor(part,index,presenter,look){
  const direction=presenter
    ? 'Overlay a small talking commentator in the lower left, 18% of frame width. '+look+'. Match the same face, clothes and voice throughout. '+(index?'Match the attached part 1 portrait. ':'')+'Lip-sync exactly.'
    : 'Off-screen voiceover only. No presenter overlay.';
  const speech=index===0?'Opening hook (0–3s): “'+part.hook+'”\nContinue (3–10s): “'+part.voice+'”':'Spoken line: “'+part.voice+'”';
  return 'Vertical 9:16, '+(part.end-part.start)+' seconds, no titles or watermarks. '+part.visual+'\n'+direction+'\n'+speech;
}

export function scriptTab({$,act,post,saveFile,assemble}){
  const files=[],movie=$('refMovie'),still=$('refStill'),presenter=$('presenter');
  const note=text=>$('storyStatus').textContent=text;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  let draft,first,url,start,box;
  const image=document.createElement('canvas');
  const prompt=(part,i)=>promptFor(part,i,presenter.checked,$('presenterLook').value);
  function update(){
    $('presenterOptions').hidden=!presenter.checked;
    $('presenterCrop').hidden=!presenter.checked||!files.length;
    draft?.parts.forEach((part,i)=>{
      const card=$('sceneCards').children[i],words=part.voice.trim().split(/\s+/).filter(Boolean).length;
      if(i===0){
        const count=part.hook.trim().split(/\s+/).filter(Boolean).length;
        card.querySelector('.hookBudget').textContent=count+' / 7 words'+(count>7?' · Shorten for 3 seconds':'');
      }
      card.querySelector('.voiceBudget').textContent=words+' / '+part.words+' words'+(words>part.words?' · Shorten for natural speech':'');
      card.querySelector('pre').textContent=prompt(part,i);
    });
  }
  presenter.onchange=$('presenterLook').oninput=update;
  function render(){
    $('storyOutput').hidden=false;
    $('evidenceList').replaceChildren();$('sceneCards').replaceChildren();
    draft.sources.forEach((s,i)=>{
      const link=node('a',(i+1)+'. '+s.kind+' · '+s.title);
      Object.assign(link,{href:s.url,target:'_blank',rel:'noopener noreferrer'});
      $('evidenceList').append(link,node('small',(s.date||'Date unknown')+' · '+(s.read?'Page read':'Search excerpt')),node('p',s.excerpt.slice(0,240)));
    });
    draft.parts.forEach((part,i)=>{
      const card=node('article','Part '+(i+1)+' · '+part.start+'–'+part.end+' s · Source '+part.source);
      for(const key of (i===0?['hook','voice','visual']:['voice','visual'])){
        const label=node('label',key==='hook'?'Opening hook · 0–3s':key==='voice'?(i===0?'Narration · 3–10s':'Narration'):'Scene and camera'),input=node('textarea',part[key]);
        input.oninput=()=>{part[key]=input.value;update();};
        label.append(input);card.append(label);
        if(key!=='visual')card.append(Object.assign(node('small',''),{className:key+'Budget'}));
      }
      const details=node('details',''),copy=node('button','Copy generation prompt');
      details.append(node('summary','Full prompt'),node('pre',''));
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(prompt(part,i));note('Part '+(i+1)+' copied.');}
        catch{details.open=true;note('Select and copy the full prompt.');}
      };
      card.append(details,copy);$('sceneCards').append(card);
    });
    update();
  }
  $('writeStory').onclick=()=>act(async()=>{
    if(draft&&!confirm('Replace the current script and edits?'))return;
    note('Researching public Reels, Shorts and web pages, then writing on your Mac…');
    try{
      draft=await (await post('/script',{topic:$('storyTopic').value,seconds:Number($('storySeconds').value)})).json();
      render();
      const counts=['Reels','Shorts','Web'].map(k=>k+' '+draft.sources.filter(s=>s.kind===k).length);
      note(counts.join(' · ')+'. Check claims and dates before generating.');
      $('evidenceList').parentElement.open=counts.some(c=>c.endsWith(' 0'));
    }catch(e){note(e.message);throw e;}
  });
  $('saveStory').onclick=()=>{
    const lines=['# '+draft.topic,...draft.parts.map((p,i)=>'## Part '+(i+1)+' · '+p.start+'–'+p.end+' s\n'+prompt(p,i)+'\nSource '+p.source),'## Research',...draft.sources.map((s,i)=>(i+1)+'. '+s.kind+' — '+s.title+' '+s.url)];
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
}
