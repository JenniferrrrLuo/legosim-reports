'use strict';
(()=>{
const $=id=>document.getElementById(id), text=(id,s)=>{$(id).textContent=s}, v=$('movie');
const data=filmData, movies=data.clips, step=$('steps'), clip=$('clips'), slider=$('seek');
const marks=new Set(['p0002','p0003','p0004','p0008','p0009']);
const fmt=n=>n.toLocaleString('en-US'), stamp=n=>[Math.floor(n/1800),Math.floor(n/30)%60].map(x=>String(x).padStart(2,'0')).join(':');
const who=s=>s==='L'?'Left':s==='R'?'Right':'';
let i=-1,mode='raw',frame=1,selected=null,ready=false,serial=0,old=-1,request=0,playWanted=false,address='',drag=false;
const rowAt=(arr,n)=>{let lo=0,hi=arr.length;while(lo+1<hi){let m=(lo+hi)>>1;if(arr[m][0]<=n)lo=m;else hi=m}return lo};
const valid=n=>Math.min(75876,Math.max(1,Math.floor(n)));
const rangeFor=n=>movies.findIndex(x=>n>=x.first&&n<x.end);
const routeFor=(j,n,edition=mode)=>'#'+movies[j].id+'/'+edition+'/'+n;
const urlOf=(n,edition=mode)=>routeFor(rangeFor(n),n,edition);
function stable(){
 if(!ready||drag)return;
 const q=routeFor(i,frame);
 if(location.hash===q){address=q;return}
 if(location.hash!==address)return;
 try{history.replaceState(null,'',q);address=q}catch{}
}
function draw(n){
 const c=selected;
 frame=Math.min(c.end-1,Math.max(c.first,n));
 let ix=rowAt(c.actions,frame), label=data.actions[c.actions[ix][1]],g=c.guide[rowAt(c.guide,frame)];
 if(!drag)slider.value=frame;
 text('counter',stamp(frame-1)+' / 42:09');text('frame','Frame '+fmt(frame));
 const warning=c.fit.includes(frame);
 text('fit',warning?'Hand fit warning':'No fit warning');$('fit').classList.toggle('warn',warning);
 text('instruction',mode==='raw'?label:c.prompts[g[1]]);
 text('panelLabel',mode==='raw'?'Recorded movement':'Original guide');
 text('context',mode==='raw'?c.label+' \u00b7 '+c.support:data.cues[g[2]]+' \u00b7 '+c.phases[rowAt(c.phases,frame)][1].replaceAll('_',' '));
 if(ix!==old){
  const list=$('list'),cur=list.children[ix];
  if(old>=0)list.children[old]?.classList.remove('current');
  cur.classList.add('current');
  if(!list.matches(':hover')&&!list.contains(document.activeElement))list.scrollTop=Math.max(0,cur.offsetTop-list.children[0].offsetTop-list.clientHeight*.35);
  text('now',label);old=ix;
 }
 $('share').href=routeFor(i,frame);
 if(marks.has(c.id))$('revised').href='../compare/'+(['p0008','p0009'].includes(c.id)?'step4':'first')+'/index.html#new/'+frame;
}
function makeList(el,rows,failed){
 el.replaceChildren();
 for(let [n,id,code]of rows){
  let b=document.createElement('button'),span=document.createElement('span');
  b.textContent=data.actions[id]+(failed?' ('+data.states[code]+')':'');
  span.textContent=stamp(n-selected.first);b.append(span);
  b.onclick=()=>seek(valid(n));el.append(b);
 }
}
function setup(){
 const c=selected;old=-1;
 text('where','Step '+c.step+' \u00b7 '+c.label);
 $('raw').setAttribute('aria-pressed',mode==='raw');$('guided').setAttribute('aria-pressed',mode==='guided');
 step.value=c.step;clip.replaceChildren();
 movies.forEach((p,j)=>{if(p.step===c.step)clip.add(new Option(p.label,j))});clip.value=i;
 text('page','Page '+c.page);text('clipno','Clip '+(i+1)+' of '+movies.length);
 text('insert',stamp(c.end-c.first));
 const support=$('support');support.replaceChildren();
 for(const term of [c.support,c.hand?who(c.hand)+' hand active':'',c.brace?who(c.brace)+' hand braces':c.other?who(c.other)+' hand holds':'']){
  if(term){let tag=document.createElement('span');tag.textContent=term;support.append(tag)}
 }
 $('at').href=routeFor(i,c.at);$('revised').hidden=!marks.has(c.id);
 $('prev').disabled=i<=0;$('next').disabled=i===movies.length-1;
 text('events',c.actions.length+' movements');makeList($('list'),c.actions,false);
 $('trials').hidden=!c.failed.length;$('trials').open=false;
 text('trialTitle',c.failed.length+' unsuccessful request'+(c.failed.length===1?'':'s'));
 makeList($('trialList'),c.failed,true);
}
function watchFrame(clock){
 if(!ready||v.seeking||drag)return;
 draw(selected.first+Math.floor(clock*30+.0001));
}
function sync(){
 if(!v.requestVideoFrameCallback)return;
 const gen=serial;
 request=v.requestVideoFrameCallback((_,m)=>{if(gen!==serial)return;if(!v.paused){watchFrame(m.mediaTime);sync()}});
}
function go(){
 playWanted=true;const tag=serial;
 v.play().catch(e=>{if(tag===serial&&e.name!=='AbortError'){playWanted=false;text('play','Play')}});
}
function openClip(index,n,edition=mode,autoplay=false){
 if(index<0||index>=movies.length)return;
 ready=false;const gen=++serial;
 playWanted=!!autoplay;v.pause();text('play','Play');$('error').hidden=true;
 if(request&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(request);
 i=index;selected=movies[i];mode=edition;setup();draw(n);
 const src='../media/'+selected.id+'/'+mode+'.mp4';$('media').href=src;
 v.onloadedmetadata=()=>{
  if(gen!==serial)return;
  if(Math.abs(v.duration*30-(selected.end-selected.first))>.1){fail('This clip has an unexpected duration.');return}
  v.playbackRate=+$('speed').value;
  v.currentTime=(n-selected.first+.03)/30;
 };
 v.onseeked=()=>{
  if(gen!==serial||v.seeking)return;
  let initial=!ready;ready=true;
  watchFrame(v.currentTime);if(v.paused)stable();
  if(initial&&playWanted)go();
 };
 v.onerror=()=>{if(gen===serial)fail('This clip could not load. Choose the clip again or use Open clip.')};
 v.src=src;v.load();
}
function fail(s){text('error',s);$('error').hidden=false;playWanted=false}
function seek(n,resume=false){
 n=valid(n);const index=rangeFor(n);
 if(index!==i||!ready||v.error){openClip(index,n,mode,resume);return}
 if(!resume){playWanted=false;v.pause()}
 v.currentTime=(n-selected.first+.03)/30;draw(n);stable();
}
function route(){
 address=location.hash;
 const a=address.match(/^#([pe][0-9]{4})\/(raw|guided)\/([0-9]+)$/);
 if(a){
  const j=rangeFor(+a[3]);if(j>=0&&movies[j].id===a[1]){openClip(j,+a[3],a[2]);return}
 }
 if(i<0)openClip(0,1);
}
v.addEventListener('play',()=>{playWanted=true;text('play','Pause');if(request&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(request);sync()});
v.addEventListener('pause',()=>{if(!ready)return;playWanted=false;text('play','Play');if(!v.seeking){watchFrame(v.currentTime);stable()}});
v.addEventListener('ended',()=>{if(!ready||!v.ended)return;if($('order').checked&&i+1<movies.length)openClip(i+1,movies[i+1].first,mode,true);else{draw(selected.end-1);stable()}});
v.addEventListener('timeupdate',()=>{if(!v.requestVideoFrameCallback||v.paused)watchFrame(v.currentTime)});
$('play').onclick=()=>{if(v.error)openClip(i,frame,mode,true);else if(!ready)playWanted=true;else if(v.paused)go();else v.pause()};
$('prev').onclick=()=>openClip(i-1,movies[i-1].first);
$('next').onclick=()=>openClip(i+1,movies[i+1].first);
$('fwd').onclick=()=>seek(frame+1);$('back').onclick=()=>seek(frame-1);
for(const id of ['raw','guided'])$(id).onclick=()=>{if(id!==mode)openClip(i,frame,id,!v.paused)};
$('speed').onchange=()=>v.playbackRate=+$('speed').value;
slider.oninput=()=>{drag=true;text('counter',stamp(+slider.value-1)+' / 42:09');text('frame','Frame '+fmt(+slider.value))};
slider.onchange=()=>{drag=false;seek(+slider.value)};slider.onblur=()=>{if(drag){drag=false;seek(+slider.value)}};
for(const s of new Set(movies.map(c=>c.step)))step.add(new Option('Step '+s,s));
step.onchange=()=>{const j=movies.findIndex(c=>c.step===+step.value);openClip(j,movies[j].first)};
clip.onchange=()=>openClip(+clip.value,movies[+clip.value].first);
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0||!/^#[ep]\d{4}\//.test(a.hash))return;
 e.preventDefault();if(a.hash===location.hash)route();else location.hash=a.hash;window.scrollTo(0,0)
});
window.addEventListener('hashchange',route);window.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('button,select,input,video,a,summary'))return;
 if(e.key===','||e.key==='.'){e.preventDefault();seek(frame+(e.key===','?-1:1))}
 if(e.code==='Space'){e.preventDefault();$('play').click()}});
route();
})();
