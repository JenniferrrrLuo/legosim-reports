'use strict';
// Playback only. Intervals use a start frame and exclusive stop frame.
const data=window.TIMING;
const $=id=>document.getElementById(id), all=sel=>Array.from(document.querySelectorAll(sel));
const video=$('film'), frameRate=data.fps, min=data.first, max=data.stop;
const names=['builder','visual','word'], headings=['Builder','Mark','Words'];
const classes={search:'Find',steady:'Support',reach:'Check grip',lift:'Lift',carry:'Move',read:'Read',align:'Align',press:'Press',check:'Check fit',review:'Review',adjust:'Adjust',regrip:'Regrip',flip:'Turn',reference:'Drawing',obstruction:'Upper piece',clear:'Hold',release:'Release',locate:'Locate'};
const current=()=>data.editions[mode==='raw'?'new':mode];
let tracks=data.editions.new.tracks;
const containing=(t,n)=>t.find(r=>r.start<=n&&n<r.stop), segment=n=>containing(data.clips,n);
const inside=n=>Number.isInteger(n)&&min<=n&&n<max, clamp=(n,a=min,b=max-1)=>Math.min(b,Math.max(a,n));
const sec=n=>(n/frameRate).toFixed(2), title=(row,id)=>id===2?(classes[row.phase]||'Words'):row.label;
const copy=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
let at=647,anchor=647,mode='new',full=false,limit=null,range=null,bounds=null,token=0,cid=null,loading=false,confirmed=null;
let source=null,chosen=[],drag=null,lastHash='',lastTime=0;
function request(c,n,m){return c.key+'/'+(m==='prior'?'guided':'raw')+'/'+n}
function stamp(){return '#'+mode+'/'+at}
function writeState(){
 if(!loading&&stamp()!==location.hash&&location.hash!=='#short'){
   lastHash=stamp();history.replaceState(null,'',lastHash)
 }
}
function button(where,caption,f,small=''){
 let b=document.createElement('button');b.type='button';b.textContent=caption;b.dataset.f=f;
 b.setAttribute('aria-label',caption+' at frame '+f);
 if(small){let hint=document.createElement('small');hint.textContent=small;b.appendChild(hint)}
 b.onclick=()=>{if(where==='quick')mode='new';openMoment(f,true)};$(where).appendChild(b);
}
function spanFor(n){
 const hits=tracks.map(t=>containing(t,n));
 const a=Math.min(...hits.map(r=>r.start)),b=Math.max(...hits.map(r=>r.stop));
 return {start:Math.max(min,a-frameRate),stop:Math.min(max,b+frameRate),left:a-frameRate<min,right:b+frameRate>max}
}
function chart(){
 tracks=current().tracks;
 range=spanFor(anchor);bounds=full?{start:min,stop:max}:range;
 let {start,stop}=bounds,N=stop-start;
 const fmt=v=>String(v).toLocaleString('en-US');
 $('scrub').min=start;$('scrub').max=stop-1;
 copy('window',full?'Whole study':'Context around frame '+fmt(anchor));
 copy('range',sec(N)+' s  /  '+N+' recorded frames');
 copy('first',fmt(start));copy('mid',fmt(Math.floor((start+stop-1)/2)));copy('last',fmt(stop-1));
 copy('zoom',full?'Show context':'All 972 frames');
 const note=full?'The action continues across both clip changes. Matching bands cross those cuts.':(range.left?'This excerpt starts here. Earlier context is outside the study.':range.right?'This excerpt ends here. Later context is outside the study.':'Replay includes one second before and after the full action, mark and instruction.');
 copy('contextNote',note+' Drag across any row to move frame by frame.');
 all('.lane').forEach((lane,i)=>{
   lane.replaceChildren();
   tracks[i].forEach((r,j)=>{
     const a=Math.max(start,r.start),b=Math.min(stop,r.stop);
     if(b<=a)return;
     const chip=document.createElement('div');
     chip.dataset.i=j;chip.className='slice'+(j%2?' alt':'');
     chip.style.left=(a-start)*100/N+'%';chip.style.width=(b-a)*100/N+'%';
     chip.setAttribute('aria-hidden','true');
     lane.appendChild(chip)
   })
 });
 chosen=[];
}
function render(n){
 if(!inside(n))return;
 at=n;
 if(!bounds||at<bounds.start||at>=bounds.stop){anchor=n;chart()}
 const point=containing(current().notes,n),c=segment(n);
 const rows=tracks.map(t=>containing(t,n));
 copy('top',mode==='raw'?'Revised instruction for reference':mode==='prior'?'Original instruction':mode==='first'?'First study instruction':'Revised instruction');
 copy('words',rows[2].label);copy('basis',point.note);
 copy('part','Placement '+Number(c.key.slice(1))+(point.step?' / Step '+point.step:' / Reference'));
 copy('frame','Frame '+n);
 $('detail').href='../../watch/index.html#'+request(c,n,mode);
 const fields=all('.item');
 rows.forEach((r,i)=>{
  if(chosen[i]===r)return;
  const field=fields[i],nFrames=r.stop-r.start;
  let description=i===2?'External instruction':title(r,i);
  field.querySelector('b').textContent=description;
  field.querySelector('.period').textContent='Frames '+r.start+'\u2013'+(r.stop-1);
  field.querySelector('.duration').textContent=sec(nFrames)+' s';
  field.querySelector('small').textContent=nFrames+(nFrames===1?' frame':' frames');
  all('.lane')[i].querySelectorAll('.slice').forEach(el=>{
    const on=tracks[i][+el.dataset.i]===r;
    el.classList.toggle('lit',on);
    let txt=title(r,i);el.textContent=on&&(el.clientWidth>7*txt.length+12)?txt:'';
  });
  chosen[i]=r
 });
 const brief=rows[2].stop-rows[2].start<9;
 $('early').hidden=!brief;
 if(brief)copy('early',rows[2].stop===max?'Only '+(rows[2].stop-rows[2].start)+' frames of this prompt fall inside the study.':'Brief instruction. Replay with context or select 0.25\u00d7 to inspect it.');
 const f=(n-bounds.start+.5)/(bounds.stop-bounds.start);
 $('cursor').style.left=(100*f)+'%';$('scrub').value=n;
 $('scrub').setAttribute('aria-valuetext','Frame '+n+' of '+(max-1)+'. '+rows[2].label);
 for(let x of all('button[data-f]'))x.setAttribute('aria-pressed',String(+x.dataset.f===anchor));
 for(let x of all('[data-mode]'))x.setAttribute('aria-pressed',String(x.dataset.mode===mode));
}
function abort(){
 if(cid!==null&&video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(cid);cid=null
}
function finish(){
 let f=limit-1;limit=null;seek(f,false)
}
function offer(n){
 if(!inside(n))return;
 if(limit!==null&&n>=limit){finish();return}
 if(at!==n)render(n)
}
function watch(){
 abort();if(!video.requestVideoFrameCallback||loading||video.paused)return;
 const v=token,c=source;
 function update(_,meta){
   if(v!==token||source!==c||loading||video.paused)return;
   if(!video.seeking){
    let f=c.start+Math.round(frameRate*meta.mediaTime);
    if(c.start<=f&&f<c.stop){confirmed=f;offer(f)}
   }
   if(v===token&&!video.paused&&!loading)cid=video.requestVideoFrameCallback(update)
 }
 cid=video.requestVideoFrameCallback(update)
}
function run(){
 if(loading)return;
 video.playbackRate=+$('rate').value;
 video.play().catch(err=>{if(err.name!=='AbortError')copy('status','Playback paused. Press Play to continue.')})
}
function seek(n,play=false){
 if(drag!==null){cancelAnimationFrame(drag);drag=null}
 const c=segment(n);if(!c)return;
 const v=++token,src=c[mode];
 const changed=video.getAttribute('src')!==src||!!video.error;
 loading=true;abort();video.pause();source=c;confirmed=null;
 const done=()=>{
  if(v!==token)return;
  video.onseeked=null;video.onloadedmetadata=null;
  loading=false;confirmed=n;render(n);writeState();copy('status','');
  video.playbackRate=+$('rate').value;
  if(play)run()
 };
 const loaded=()=>{
  if(v!==token)return;
  const moment=(n-c.start+.125)/frameRate;
  if(Math.abs(video.currentTime-moment)<.0001&&video.readyState>=2&&!video.seeking){done();return}
  video.onseeked=done;video.currentTime=moment
 };
 video.onseeked=null;video.onloadedmetadata=null;
 if(changed||video.readyState<1){video.onloadedmetadata=loaded;video.src=src;video.load()}else loaded();
}
function openMoment(n,scroll=false){
 if(scroll&&location.hash==='#short')history.replaceState(null,'','#'+mode+'/'+n);
 if(!inside(n))return;
 full=false;anchor=n;limit=null;chart();seek(n);
 if(scroll)document.querySelector('.deck').scrollIntoView({block:'start'})
}
function route(){
 const q=location.hash.match(/^#(raw|new|prior|first)\/(\d+)$/);
 if(q&&inside(+q[2])){mode=q[1];openMoment(+q[2])}
 else if(!source)openMoment(647)
}
function pause(){
 video.pause();abort();limit=null;
 if(!loading){if(confirmed!==null&&confirmed!==at)render(confirmed);writeState()}
}
function toggle(){
 if(loading)return;
 if(!video.paused)pause();
 else if(video.ended||at===max-1){full=false;anchor=min;limit=null;chart();seek(min,true)}
 else run()
}
function step(d){if(!loading){limit=null;seek(clamp(at+d))}}
video.onplay=()=>{copy('play','Pause');watch()};
video.onpause=()=>{copy('play','Play');abort()};
video.onclick=toggle;
video.ontimeupdate=()=>{
 if(!source||video.paused||loading||video.seeking)return;
 const tick=clamp(source.start+Math.floor(video.currentTime*frameRate+.00001),source.start,source.stop-1);
 if(!video.requestVideoFrameCallback)offer(tick);
 if(!loading&&performance.now()-lastTime>380){writeState();lastTime=performance.now()}
};
video.onended=()=>{
 if(loading||!source||!video.ended)return;
 if(limit!==null&&source.stop>=limit){finish();return}
 if(source.stop<max)seek(source.stop,true);
 else{limit=null;render(max-1);writeState()}
};
video.onerror=()=>{loading=false;abort();copy('status','Video unavailable. Select another edition or reload this page.')};
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('play').onclick=toggle;
$('rate').onchange=()=>video.playbackRate=+$('rate').value;
$('again').onclick=()=>{
 if(full){full=false;chart()}limit=range.stop;seek(range.start,true);document.querySelector('.deck').scrollIntoView({block:'start'});
};
$('zoom').onclick=()=>{full=!full;limit=null;if(!full)anchor=at;chart();render(at)};
$('scrub').oninput=e=>{
 limit=null;let f=+e.target.value;
 if(drag!==null)cancelAnimationFrame(drag);
 drag=requestAnimationFrame(()=>{drag=null;seek(f)})
};
for(let b of all('button[data-mode]'))b.onclick=()=>{
 if(b.dataset.mode===mode&&!loading&&!video.error)return;
 let keep=!video.paused;mode=b.dataset.mode;anchor=at;limit=null;chart();seek(at,keep)
};
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|BUTTON|A|SUMMARY/.test(e.target.tagName))return;
 let fn={ArrowRight:()=>step(1),ArrowLeft:()=>step(-1),' ':toggle}[e.key];
 if(fn){e.preventDefault();fn()}
});
window.addEventListener('resize',()=>{if(!loading&&source){chart();render(at)}});
window.addEventListener('hashchange',route);
function init(){
 for(let i=0;i<3;i++){
  const el=document.createElement('div');el.className='item '+names[i];
  el.innerHTML='<div><i class="dot"></i><b></b><div class="fine period"></div></div><div class="readout"><div class="duration"></div><small></small></div>';
  $('readings').appendChild(el)
 }
 for(const [f,t] of [[522,'Search'],[636,'Reach'],[647,'Two rows'],[651,'Booklet'],[877,'Set down'],[907,'Regrip'],[1262,'Four positions'],[1269,'Covered corner'],[1397,'Press']])button('presets',t,f);
 for(let f of data.quick){
   let r=containing(tracks[2],f);button('quick',classes[r.phase],f,'Frame '+f+' / '+(r.stop-r.start)+'f')
 }
 const frag=document.createDocumentFragment();
 for(let r of tracks[2]){
  const tr=document.createElement('tr'),tds=[0,1,2].map(()=>document.createElement('td'));
  const a=document.createElement('a');a.href='#new/'+r.start;a.textContent=r.start+'\u2013'+(r.stop-1);
  a.onclick=e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();mode='new';openMoment(r.start,true)};
  tds[0].appendChild(a);tds[1].textContent=sec(r.stop-r.start);tds[2].textContent=r.label;
  tr.append(...tds);frag.appendChild(tr)
 }
 $('body').appendChild(frag);
 copy('counts','In the revised guide, '+data.types+' stretches keep the same type of mark. Counting changes of target gives '+tracks[1].length+' stretches across '+tracks[0].length+' recorded actions and '+tracks[2].length+' instructions.');
 route()
}
all('a[href^="#new/"]').forEach(a=>{a.onclick=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();mode='new';openMoment(+a.hash.split('/')[1],true)}});
init();
