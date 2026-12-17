const stamp=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
function clipText(part,index,presenter,look,layout){
  const camera=layout==='split'?'Split screen with footage above and commentator below.':'Small bottom-right corner camera, 18% of frame width.';
  const direction=presenter
    ? camera+' AI commentator: '+look.trim().replace(/[.]+$/,'')+'. '+part.reaction+' '+(index?'Match the attached clip 1 portrait, outfit and voice. ':'')+'Lip-sync the line.'
    : 'Off-screen voiceover only.';
  const speech=[index===0&&part.hook,part.voice,part.cta].filter(Boolean).map(s=>s.trim().replace(/^["“]|["”]$/g,'')).join(' ');
  return {
    title:'Clip '+(index+1)+': '+part.beat+' ('+stamp(part.start)+' – '+stamp(part.end)+')',
    layout:'9:16 vertical, 10 seconds. '+direction+' '+part.visual+' No added titles or watermarks.',
    speaker:'['+(presenter?'AI COMMENTATOR':'VOICEOVER')+' – '+part.tone+']',
    speech:'“'+speech+'”'
  };
}

export function promptFor(...args){
  const c=clipText(...args);
  return '### **'+c.title+'**\n\n**[ON-SCREEN LAYOUT]** *('+c.layout+')*\n\n**'+c.speaker+'** '+c.speech;
}

export function scriptTab({$,act,post,saveFile,assemble}){
  const files=[],movie=$('refMovie'),still=$('refStill'),presenter=$('presenter');
  const note=text=>$('storyStatus').textContent=text;
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  let draft,first,url,start,box;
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
        input.oninput=()=>{part[key]=input.value;update();};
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
      card.append(edit,copy,node('small','Source '+part.source));$('sceneCards').append(card);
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
    const lines=['# '+draft.topic,draft.parts.map(prompt).join('\n\n---\n\n'),'## Research','Clip sources: '+draft.parts.map((p,i)=>(i+1)+' → '+p.source).join(', '),...draft.sources.map((s,i)=>(i+1)+'. '+s.kind+' — '+s.title+' '+s.url)];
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
