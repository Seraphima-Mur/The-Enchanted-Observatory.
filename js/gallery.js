/* Rendering shared by the four separate media pages. */
(() => {
  const section=document.querySelector('[data-section]')?.dataset.section;
  if(!section)return;
  const gallery=document.getElementById('gallery');
  const editor=document.getElementById('editor'), form=document.getElementById('editor-form');
  const lightbox=document.getElementById('lightbox');
  const entries=[...(window.PORTFOLIO[section]||[])];
  const types={images:{accept:'image/*',label:'image',icon:'▧'},videos:{accept:'video/*',label:'video',icon:'▷'},models:{accept:'.glb',label:'3D model (.glb)',icon:'◇'},audio:{accept:'audio/*',label:'audio',icon:'♫'}};
  let slot=0;
  let activeVideo=null, videoSession=0;
  const largeVideo=document.getElementById('lightbox-video');
  function openVideo(p,source){
    const playing=!source.paused, time=source.currentTime, session=++videoSession;
    gallery.querySelectorAll('video').forEach(v=>v.pause());
    activeVideo=source;
    document.getElementById('lightbox-title').textContent=p.title;
    largeVideo.poster=p.poster||'';
    largeVideo.src=p.src;
    largeVideo.muted=source.muted;
    largeVideo.volume=source.volume;
    largeVideo.addEventListener('loadedmetadata',()=>{
      if(session!==videoSession)return;
      if(Number.isFinite(time))largeVideo.currentTime=Math.min(time,largeVideo.duration||time);
      if(playing)largeVideo.play().catch(()=>{});
    },{once:true});
    lightbox.showModal();
  }
  if(largeVideo){
    lightbox.addEventListener('close',()=>{
      ++videoSession;
      largeVideo.pause();
      if(activeVideo && Number.isFinite(largeVideo.currentTime)){
        try{activeVideo.currentTime=largeVideo.currentTime;activeVideo.muted=largeVideo.muted;activeVideo.volume=largeVideo.volume;}catch{}
      }
      largeVideo.removeAttribute('src');largeVideo.load();activeVideo=null;
    });
    document.getElementById('video-fullscreen').addEventListener('click',async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else if(largeVideo.requestFullscreen)await largeVideo.requestFullscreen();
        else if(largeVideo.webkitEnterFullscreen)largeVideo.webkitEnterFullscreen();
      }catch{/* Already displayed in a full-window modal. */}
    });
  }
  function el(tag,cls,content){const node=document.createElement(tag);if(cls)node.className=cls;if(content!=null)node.textContent=content;return node}
  function addDetails(container,p){
    const details=el('details'), summary=el('summary',null,'Project details');details.append(summary);
    for(const [label,key] of [['Concept or purpose','concept'],['Tools and techniques','tools'],['Work performed','work'],['Author','author']]){
      const line=el('p');line.append(el('strong',null,label+': '),document.createTextNode(p[key]||'Not provided'));details.append(line);
    }
    container.append(details);
  }
  function draw(){
    gallery.replaceChildren();
    const count=Math.max(1,entries.length);
    document.getElementById('editor-note').hidden=entries.length>0;
    for(let i=0;i<count;i++){
      const p=entries[i],card=el('article','project'),inner=el('div','project-inner');
      card.append(inner);gallery.append(card);
      if(!p){
        const button=el('button','project-empty');
        button.type='button';button.append(el('span','symbol',types[section].icon),el('span',null,'Preview '+types[section].label),el('span','hint','Choose a file'));
        button.addEventListener('click',()=>{slot=i;form.reset();form.elements.file.accept=types[section].accept;editor.showModal()});inner.append(button);continue;
      }
      if(section==='audio' && p.credit){
        const heading=el('div','audio-heading');
        heading.append(el('h2','project-title',p.title),el('p','audio-credit',p.credit));
        inner.append(heading);
      }else inner.append(el('h2','project-title',p.title));
      if(section==='images'){
        const button=el('button','media-button'),img=el('img');button.type='button';img.src=p.src;img.alt=p.title;img.loading='lazy';button.append(img);inner.append(button);
        button.addEventListener('click',()=>{document.getElementById('lightbox-title').textContent=p.title;const image=document.getElementById('lightbox-image');image.src=p.src;image.alt=p.title;const original=document.getElementById('lightbox-original');if(original)original.href=p.src;lightbox.showModal()});
      }else if(section==='videos'){
        const video=el('video');video.src=p.src;if(p.poster)video.poster=p.poster;video.controls=true;video.preload='metadata';video.playsInline=true;video.setAttribute('aria-label',p.title);video.addEventListener('play',()=>{gallery.querySelectorAll('video').forEach(other=>{if(other!==video)other.pause()})});inner.append(video);
        const expand=el('button','subtle-button','⛶ Open large video');
        expand.type='button';expand.setAttribute('aria-label','Open '+p.title+' in large view');
        expand.addEventListener('click',()=>openVideo(p,video));inner.append(expand);

      }else if(section==='audio'){
        const audio=el('audio');
        audio.src=p.src;audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',p.title);
        audio.addEventListener('play',()=>gallery.querySelectorAll('audio').forEach(other=>{if(other!==audio)other.pause()}));
        inner.append(audio);
      }else if(section==='models'){
        if(p.id){
          const link=el('a','model-preview');
          link.href='model.html?id='+encodeURIComponent(p.id);
          link.setAttribute('aria-label','Open interactive 3D viewer for '+p.title);
          const img=el('img');img.src=p.poster;img.alt=p.title+' – 3D model preview';img.loading='lazy';
          link.append(img,el('span','model-preview-caption','Open 3D viewer'));
          inner.append(link);
        }else{
          inner.append(el('p','file-note','Select one of the included 3D models to launch the viewer.'));
        }
        if(p.original){const link=el('a','subtle-button','Download Blender project (.blend)');link.href=p.original;link.download='';inner.append(link);}
      }
      if(p.note)inner.append(el('p','file-note',p.note));
      if(p.preview)inner.append(el('p','file-note','Local preview – add the original file to the final archive.'));
      addDetails(inner,p);
    }
  }
  document.querySelectorAll('dialog .close').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  [editor,lightbox].forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()}));
  form.addEventListener('submit',e=>{
    e.preventDefault();const data=new FormData(form),file=data.get('file');
    if(!file?.size)return;
    entries[slot]={src:URL.createObjectURL(file),title:data.get('title'),concept:data.get('concept'),tools:data.get('tools'),work:data.get('work'),author:data.get('author'),preview:true};
    editor.close();draw();
  });
  draw();
})();
