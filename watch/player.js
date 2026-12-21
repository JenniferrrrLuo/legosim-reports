'use strict';
(() => {
 const $=id=>document.getElementById(id), embedded=parent!==window;
 document.documentElement.classList.toggle('embedded',embedded);
 let previousHeight=0;
 const height=()=>{
   const px=Math.ceil($('app').getBoundingClientRect().height);
   if(embedded && px!==previousHeight && px>0) {
     previousHeight=px;
     if(location.protocol==='https:')parent.postMessage({type:'legosim-player-height',height:px},location.origin);
   }
 };
 new ResizeObserver(height).observe($('app'));
 addEventListener('load',height);

 const totalDefault=217, byTime=(a,b)=>a.first-b.first;
 let movie=$('one'), spare=$('two'), list=[], selected=-1, frame=0, mode='raw', rate=1;
 let pendingJump=null, pendingSeek=null, openRequest=null, cursor='', generation=0;
 let playing=false, queued=false, animation=0, finished=false;
 const label=(x,noun)=>x+' '+noun+(x===1?'':'s');
 const bounded=(x,min,max)=>Math.max(min,Math.min(x,max));
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+(t>0&&t<1?'.'+Math.floor(t*10):'');
 const current=()=>list[selected];
 const clipName=c=>c.kind==='open_bag'?'Bag '+c.sequence+' pour':c.kind==='attach'?'Join '+c.sequence:'Placement '+c.sequence;
 const bookName=v=>v==='6582595'||v==='1'?'Booklet 1':v==='6582596'||v==='2'?'Booklet 2':v?'Booklet '+v:'Booklet';
 const rowTitle=c=>bookName(c.booklet)+(c.step?' \u00b7 Step '+c.step:'')+' \u00b7 '+clipName(c);
 const time=(c,n)=>((n-c.first)+0.10)/c.fps;
 const contiguous=(a,b)=>a && b && a.end===b.first;
 function status(text='') {
   $('status').textContent=text;
   $('status').hidden=!text;
 }
 function buttons(){
   $('raw').setAttribute('aria-pressed',mode==='raw'?'true':'false');
   $('guided').setAttribute('aria-pressed',mode==='guided'?'true':'false');
   $('playIcon').setAttribute('href',playing?'#i-pause':'#i-play');
   $('play').setAttribute('aria-label',playing?'Pause':'Play');
   $('previous').disabled=selected<=0;
   $('next').disabled=selected<0||selected+1>=list.length;
   $('back').disabled=selected<0||frame===current().first&&!contiguous(list[selected-1],current());
   $('forward').disabled=selected<0||frame===current().end-1&&!contiguous(current(),list[selected+1]);
 }
 function parseHash() {
   const parts=location.hash.slice(1).toLowerCase().split('/');
   if(/^(raw|guided)$/.test(parts[0]))return {edition:parts[0]};
   if(!/^[ep]\d{4,}$/.test(parts[0]))return {edition:'raw'};
   return {id:parts[0],edition:parts[1]==='guided'?'guided':'raw',
           frame:/^\d+$/.test(parts[2]||'')?Number(parts[2]):null};
 }
 function setAddress(force=false) {
   const hash=current()?'#'+current().id+'/'+mode+'/'+frame:
     pendingJump?.id?'#'+pendingJump.id+'/'+mode+(pendingJump.frame!=null?'/'+pendingJump.frame:''):'#'+mode;
   if(hash===cursor&&!force)return;
   cursor=hash;
   $('stamp').setAttribute('href',hash);
   $('external').setAttribute('href',hash);
   if((!playing||force) && location.hash!==hash) {
     try {history.replaceState(null,'',hash);}
     catch {location.replace(hash);}
   }
 }
 function display(n,force=false) {
   const c=current();
   if(!c)return;
   frame=bounded(n,c.first,c.end-1);
   const slider=$('timeline');
   slider.value=frame;
   slider.style.setProperty('--done',(100*(frame-c.first)/Math.max(c.frames-1,1))+'%');
   slider.setAttribute('aria-valuetext','Frame '+frame);
   if(document.activeElement!==$('lookup'))$('lookup').value=frame;
   $('elapsed').textContent=clock((frame-c.first)/c.fps);
   $('duration').textContent=clock(c.frames/c.fps);
   movementPanel(selected,frame,mode,jumpToMovement);
   setAddress(force);
   buttons();
 }
 function pause() {
   ++generation;cancelAnimationFrame(animation);
   queued=false;playing=false;
   if(pendingSeek)pendingSeek.play=false;
   movie.pause();
   buttons();setAddress(true);
 }
 function tick(){
   if(!playing||!current()||pendingSeek)return;
   if(!movie.seeking){
     const n=current().first+Math.floor(movie.currentTime*current().fps+0.00001);
     if(frame!==n)display(n);
   }
   animation=requestAnimationFrame(tick);
 }
 function run(){
   if(!current())return;
   const stamp=++generation;
   playing=true;queued=false;
   if(pendingSeek){pendingSeek.play=true;buttons();return;}
   if(movie.error){loadClip(selected,frame,true,true);return;}
   if(movie.ended||movie.currentTime>=movie.duration-0.001)seek(current().first,true);
   else{
     movie.playbackRate=rate;
     movie.play().catch(()=>{
       if(stamp!==generation)return;
       pause();status('Playback paused. Select Play to try this clip again.');
     });
     cancelAnimationFrame(animation);tick();buttons();
   }
 }
 function playPause(){
   if(playing)pause();
   else{status();run();}
 }
 function recover(message){
   if(!current())return;
   pendingSeek=null;pause();status(message);
 }
 function settle(){
   if(!pendingSeek || !current() || movie.readyState<1 || movie.currentSrc!==current()[mode])return;
   const c=current(), go=pendingSeek;
   if(!Number.isFinite(movie.duration)||Math.abs(movie.duration*c.fps-c.frames)>0.51) {
     recover('Duration differs from the recorded frame count. Playback stopped at this clip.');return;
   }
   pendingSeek=null;
   movie.currentTime=time(c,go.frame);
   movie.playbackRate=rate;
   if(go.play)run();
 }
 function seek(n,go=false) {
   const c=current();
   if(!c)return;
   pause();status();display(n,true);
   pendingSeek={frame,play:go};playing=go;buttons();
   settle();
 }
 function clearVideo(el){
   el.pause();el.hidden=true;
   if(el.hasAttribute('src')){el.removeAttribute('src');el.load();}
 }
 function preload(){
   const c=current(), next=list[selected+1];
   if(!$('auto').checked||!contiguous(c,next)){
     clearVideo(spare);return;
   }
   if(spare.src!==next[mode]){
     spare.src=next[mode];
     spare.load();
   }
 }
 function focusRow(scroll=true){
   const c=current();
   if(!c)return;
   for(const row of $('clips').querySelectorAll('button')){
     const active=row.dataset.key===c.id;
     if(!active)row.removeAttribute('aria-current');
     else {
       row.setAttribute('aria-current','true');
       if(scroll){
         const box=$('clips'), b=box.getBoundingClientRect(), r=row.getBoundingClientRect();
         if(r.top<b.top+4||r.bottom>b.bottom-4)box.scrollTop+=r.top-b.top-36;
       }
     }
   }
 }
 new ResizeObserver(()=>focusRow()).observe($('clips'));
 function loadClip(i,n,go=false,retry=false){
   const c=list[i];
   if(!c)return;
   pause();status();pendingJump=null;queued=false;pendingSeek=null;
   selected=i;
   $('waiting').hidden=true;$('ready').hidden=false;
   if($('filter').value&&$('filter').value!==c.booklet){$('filter').value='';renderList();}
   $('heading').textContent=rowTitle(c);
   $('heading').title=(c.operation||c.id)+' \u00b7 '+c.fps+' fps';
   const count=Array.isArray(c.warnings)?c.warnings.length:Number(c.warnings)||0;
   $('warnings').textContent=label(count,'fit warning');
   $('warnings').hidden=count===0;
   $('warnings').disabled=!c.flags.length;
   $('warnings').title=c.flags.length?'Go to the next frame with a fit warning':'Frames flagged by the hand fitter';
   $('timeline').min=c.first;$('timeline').max=c.end-1;
   $('lookup').title='Enter a source frame and press Enter. Current clip '+c.first+'\u2013'+(c.end-1)+'.';
   $('contact').textContent=c.kind==='open_bag'?'Pour':c.kind==='attach'?'Join':'Press';
   $('contact').disabled=!(Number.isInteger(c.press)&&c.press>=c.first&&c.press<c.end);
   if(spare.src===c[mode]&&!spare.error){
     movie.hidden=true;
     [movie,spare]=[spare,movie];
   }
   if(retry||movie.src!==c[mode]){
     movie.src=c[mode];
     movie.load();
   }
   movie.hidden=false;
   movie.setAttribute('aria-label',rowTitle(c)+', '+mode+' video');
   spare.hidden=true;
   focusRow();
   seek(Number.isInteger(n)?n:c.first,go);
   preload();
   height();
 }
 function changeMode(edition){
   if(edition===mode)return;
   const go=playing;
   mode=edition;
   if(pendingJump)pendingJump.edition=edition;
   if(openRequest)openRequest.edition=edition;
   if(current())loadClip(selected,frame,go);
   else{buttons();setAddress(true);}
 }
 function nav(delta){
   if(list[selected+delta])loadClip(selected+delta,null,playing);
 }
 function adjacent(delta){
   const c=current(); if(!c)return;
   const n=frame+delta;
   if(n>=c.first&&n<c.end)seek(n);
   else if(delta<0&&contiguous(list[selected-1],c)||delta>0&&contiguous(c,list[selected+1]))loadClip(selected+delta,n);
 }
 function nextOrWait(){
   if(!current())return;
   const c=current(), next=list[selected+1];
   if($('auto').checked&&contiguous(c,next)){loadClip(selected+1,next.first,true);return;}
   pause();display(c.end-1,true);
   if(finished&&!next){status('End of Booklet 1.');return;}
   queued=$('auto').checked && (!next||next.first>c.end);
   if(queued)status(next?'Waiting for the missing interval before continuing.':'End of the available clips. Playback resumes when the next pair is ready.');
 }
 for(const el of [movie,spare]){
   el.muted=true;
   el.addEventListener('loadedmetadata',()=>{if(el===movie)settle();});
   el.addEventListener('ended',()=>{if(el===movie&&playing&&!pendingSeek&&el.ended)nextOrWait();});
   el.addEventListener('error',()=>{if(el===movie&&el.error&&el.hasAttribute('src'))recover('Could not load this video. Select Play to retry or choose another clip.');});
   el.addEventListener('click',()=>{if(el===movie)playPause();});
 }
 function jumpToMovement(n){
   const i=list.findIndex(c=>n>=c.first&&n<c.end);
   if(i<0)return;
   if(i===selected)seek(n);else loadClip(i,n);
 }
 function lookup(){
   const s=$('lookup').value.trim(),n=/^\d+$/.test(s)?Number(s):-1;
   const i=list.findIndex(c=>n>=c.first&&n<c.end);
   $('lookup').blur();
   if(i<0){$('lookup').value=frame;status('That source frame has no paired video yet.');return;}
   if(i===selected)seek(n);else loadClip(i,n);
 }
 function stepNames(entries){
   const names=[...new Set(entries.map(c=>c.booklet))];
   const last=$('filter').value;
   $('filter').replaceChildren(new Option('All steps',''));
   if(names.length>1)for(const name of names)$('filter').add(new Option(bookName(name),name));
   $('filter').hidden=names.length<2;
   $('filter').value=names.includes(last)?last:'';
 }
 function renderList(){
   const root=$('clips'),scroll=root.scrollTop,filter=$('filter').value,frag=document.createDocumentFragment();
   let group='';
   list.forEach((c,i)=>{
     if(filter&&filter!==c.booklet)return;
     const key=c.booklet+'/'+c.step;
     if(key!==group){
       const heading=document.createElement('div');
       heading.className='stepTitle';
       heading.textContent=bookName(c.booklet)+(c.step?' \u00b7 Step '+c.step:'');
       frag.append(heading);
       group=key;
     }
     const btn=document.createElement('button'),dot=document.createElement('span'),dur=document.createElement('span');
     dot.className='tick';dur.className='time';dur.textContent=clock(c.frames/c.fps);
     btn.dataset.key=c.id;
     btn.title=(c.operation||c.id)+' \u00b7 Frames '+c.first+'\u2013'+(c.end-1)+' \u00b7 '+c.fps+' fps';
     btn.setAttribute('aria-label',rowTitle(c));
     btn.append(dot,document.createTextNode(clipName(c)),dur);
     btn.addEventListener('click',()=>loadClip(i,c.first,playing));
     frag.append(btn);
   });
   root.replaceChildren(frag);root.scrollTop=scroll;focusRow(false);
 }
 function showWaiting(target){
   pause();pendingSeek=null;selected=-1;
   clearVideo(movie);clearVideo(spare);
   $('waiting').hidden=false;$('ready').hidden=true;
   $('heading').textContent='Fitted videos';
   $('waitingTitle').textContent=target?'That clip is outside Booklet 1':'Waiting for the first fitted clip';
   $('waitingBody').textContent='Choose one of the 111 available clips.';
   buttons();setAddress(true);height();
 }
 function resolveRequest(req){
   mode=req.edition;
   if(!list.length||req.id&&!list.some(c=>c.id===req.id)){
     pendingJump=req;showWaiting(!!req.id);
     if(list.length){
       const btn=document.createElement('button');btn.textContent='Browse available clips';
       btn.onclick=()=>loadClip(0);status('');$('status').hidden=false;$('status').append(btn);
     }
     return;
   }
   const i=req.id?list.findIndex(c=>c.id===req.id):selected>=0?selected:0;
   const n=req.frame??(current()===list[i]?frame:list[i].first);
   loadClip(i,n);
   if(n!==frame)status('The requested frame is outside this clip. Showing the closest available frame.');
 }
 function start(){
   const media=new URL('../media/',document.baseURI);
   const count={open_bag:0,place:0,attach:0};
   let stop=1;
   for(const x of filmData.clips.slice().sort(byTime)){
     if(!/^[ep]\d{4}$/.test(x.id)||x.first!==stop||!Number.isInteger(x.end)||x.end<=x.first||
      !Number.isInteger(x.at)||x.at<x.first||x.at>=x.end||!Array.isArray(x.fit)||x.fit.some(n=>n<x.first||n>=x.end))throw Error('Invalid clip');
     stop=x.end;
     const kind=x.id.startsWith('p')?'place':x.support==='Open bag'?'open_bag':'attach';
     count[kind]++;
     const file=ed=>new URL(x.id+'/'+ed+'.mp4',media).href;
     list.push({id:x.id,booklet:'6582595',first:x.first,end:x.end,press:x.at,step:x.step,
      raw:file('raw'),guided:file('guided'),fps:30,frames:x.end-x.first,kind,
      sequence:kind==='place'?Number(x.id.slice(1)):count[kind],flags:x.fit,warnings:x.fit.length});
   }
   if(stop!==75877||count.place!==95||count.attach!==14||count.open_bag!==2)throw Error('Recording incomplete');
   finished=true;
   $('progress').max=totalDefault;$('progress').value=181;
   $('simulated').textContent='181 / 217 simulated in the original recording';
   $('available').textContent=label(list.length,'clip')+' ready';
   stepNames(list);renderList();buttons();
   resolveRequest(openRequest);openRequest=null; height();
 }
 for(const e of ['raw','guided'])$(e).onclick=()=>changeMode(e);
 $('previous').onclick=()=>nav(-1);$('next').onclick=()=>nav(1);
 $('back').onclick=()=>adjacent(-1);$('forward').onclick=()=>adjacent(1);
 $('play').onclick=playPause;
 $('auto').onchange=()=>{queued=false;status();preload();};
 $('contact').onclick=()=>{if(current())seek(current().press);};
 $('warnings').onclick=()=>{
   const warnings=current()?.flags;
   if(warnings?.length)seek(warnings.find(x=>x>frame)??warnings[0]);
 };
 $('filter').onchange=renderList;
 $('timeline').oninput=e=>seek(+e.target.value);
 $('lookup').onfocus=()=>{pause();$('lookup').select();};
 $('lookup').onblur=()=>{$('lookup').value=frame;};
 $('lookup').onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();lookup();}
   if(e.key==='Escape')$('lookup').blur();
 };
 $('speed').onclick=()=>{
   rate=rate===1?.5:rate===.5?.25:rate===.25?1.5:1;
   movie.playbackRate=rate;$('speed').textContent=rate+'\u00d7';
 };
 addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!current()||e.target===$('lookup')||e.target.tagName==='SELECT')return;
   const key=e.key.toLowerCase();
   if(key===' '){
     if(e.target.closest('button:not(#raw):not(#guided),a,summary,input[type=checkbox]'))return;
     playPause();
   }else if(key==='arrowright'||key==='arrowleft')adjacent(key==='arrowright'?1:-1);
   else if(key==='['||key===']')nav(key===']'?1:-1);
   else if(key==='r'||key==='g')changeMode(key==='r'?'raw':'guided');
   else if(key==='p')$('contact').click();
   else if(key==='f')$('lookup').focus();
   else if(key==='home'||key==='end')seek(key==='home'?current().first:current().end-1);
   else return;
   e.preventDefault();
 });
 addEventListener('hashchange',()=>{if(location.hash!==cursor)resolveRequest(parseHash());});
 addEventListener('pageshow',height);
 addEventListener('pagehide',pause);
 openRequest=parseHash();mode=openRequest.edition;pendingJump=openRequest;
 try{start()}catch(e){status('The video list could not load. Reload the page to retry.');throw e}
})();
