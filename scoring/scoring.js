'use strict';
(()=>{
const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));

const d=window.choices,names=d.names,ids=Object.keys(names),clips=Object.entries(d.clips);
const movie=$('movie'),fig=$('compare');
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const line=(k,t)=>{$(k).textContent=t},num=x=>Number(x).toLocaleString('en-US'),dec=x=>x.toFixed(2);
const title=s=>s==='*'?'All phases':(s[0].toUpperCase()+s.slice(1)).replaceAll('_',' ');
const txt=(n,a,b=a+'s')=>num(n)+' '+(n===1?a:b);
const on=(node,val)=>node.setAttribute('aria-pressed',String(val));
const find=n=>clips.find(([k,c])=>c.a<=n&&n<c.b);
const bar=(w,t)=>'<span class="bar" aria-hidden="true"><i style="width:'+Math.max(0,Math.min(100,w*100/t)).toFixed(3)+'%"></i></span>';
let f=646,mode='prior',scope='all',token=0,shown={},pending;
const setup=hash=>/^#(prior|new)\/(\d{3,4})$/.exec(hash);

const story={
522:'The two blue bricks match. The original outlines one. The revision groups them and marks both. Neither view confirms a clear grip.',
646:'One socket can meet two different studs. The original chooses one link. The revision follows the lifted brick for one more frame and leaves both positions open.',
647:'The original shows one footprint. The revision marks two possible positions on the base while the builder moves the brick.',
670:'Both positions suggest a turn, but the held brick is hidden. The revision keeps the guide on the drawing while the builder reads.',
829:'The remaining brick is completely hidden. A box around its visible pixels would be empty. The dashed outline follows its tracked location.',
866:'Two connector pairs pass a depth check. The revision still treats this as a lift. A line to the base could suggest alignment too soon.',
1271:'The brick is within 9.4 degrees of one position. Another nearby position suggests a 173.3 degree turn. Following only the second could prompt an unnecessary turn.',
1384:'A visible stud gives the revised arrow an anchor. It beats the footprint by 21.52 points, so even the rule that favors continuity switches immediately.'
};
function choice(pair) {
 const [view,indexed]=pair,[phase,instruction,target,excluded]=d.views[view];
 const rows=indexed.map(([style,fraction,score])=>{
   const [i,j,U,C,base,K]=d.styles[style],O=base*(.55+.45*fraction);
   return {cue:ids[i],binding:d.targets[j],U,C,K,O,base,fraction,score}
 });
 return {phase,instruction,target,excluded,rows};
}
function video(c,n,edition){
 const id=++token,src=new URL(c[edition],location.href).href,moment=(n-c.a+.125)/30;
 movie.pause();movie.onseeked=null;movie.onloadedmetadata=null;movie.classList.add('loading');movie.dataset.ready='';
 line('problem','');
 const done=()=>{if(id!==token||movie.seeking||Math.abs(movie.currentTime-moment)>.01)return;
  movie.classList.remove('loading');movie.dataset.ready=edition+'/'+n;movie.onseeked=null};
 const go=()=>{if(id!==token)return;
  movie.onloadedmetadata=null;
  if(!movie.seeking&&movie.readyState>=2&&Math.abs(movie.currentTime-moment)<.0001){done();return}
  movie.onseeked=done;movie.currentTime=moment};

 movie.onerror=()=>{if(id===token)line('problem','The video could not be opened. You can still explore the scores.')};
 if(movie.src!==src||movie.readyState<1){movie.onloadedmetadata=go;movie.src=src;movie.load()}else go();
}
function check(){
 const id=$('cue').value,{rows,x}=shown;
 const list=rows.filter(i=>i.cue===id),best=list[0],win=rows[0];

 $('tax').href='#'+id;line('tax','Read the cue guide for '+names[id].toLowerCase());
 if(!list.length){
   const reason=d.reasons[x.excluded[ids.indexOf(id)]];
   line('why',reason.startsWith('Outside')?reason+' No score was assigned.':'No score. '+reason+' Other reasons may also apply.');
 }else{
  const lead=best===win?'Chosen. '+best.binding+' scored '+dec(best.score)+'.':
      'The best '+names[id].toLowerCase()+' scored '+dec(best.score)+', trailing '+names[win.cue].toLowerCase()+' by '+dec(win.score-best.score)+' points.';
  line('why',lead+' '+txt(list.length,'eligible target')+'. Utility '+dec(best.U)+', confidence '+dec(best.C)+', obstruction cost '+dec(best.O*16)+' and bonus '+dec(best.K*100)+'.');
 }
}

function turn(){
 const [i,held,pixels,seats]=d.turn[f-503];
 const info=[
   'The builder has no loose piece in hand to compare with a destination.',
   'None of the positions with a difference above 15 degrees is within 35 mm laterally.',
   'All recorded orientations are within 15 degrees.',
   'At least one other position is already within 15 degrees. A single large angle is ambiguous.',
   'Every angle exceeds 15 degrees and at least one position is near. The held brick is entirely hidden.'
 ];
 line('op',info[i]);
 line('screen',held?held+' · '+txt(pixels,'visible pixel')+' · 20 required for this check.':'Of 303 frames with a nearby mismatch, 282 have another compatible orientation. The other 21 have no visible pixels on the held brick.');
 $('angles').innerHTML=held?'<table><thead><tr><th>Position</th><th>Lateral gap</th><th>Angle</th><th>Near &amp; &gt;15&deg;</th></tr></thead><tbody>'+
    seats.map(([site,gap,angle,orient])=>'<tr><td>'+esc(site)+'</td><td>'+gap.toFixed(1)+' mm</td><td>'+angle.toFixed(1)+'&deg;</td><td>'+(orient?'Yes':'No')+'</td></tr>').join('')+'</tbody></table>':'';
}
function show(n,edition=mode,remember=true){
 if(!Number.isInteger(n)||!find(n)||!['prior','new'].includes(edition))return;
 f=n;mode=edition;

 const [,c]=find(f),pair=d.frames[f-503],old=mode==='prior';
 const x=choice(pair[old?0:1]),other=choice(pair[old?1:0]);
 const rows=x.rows,top=rows[0],second=rows[1],count=new Set(rows.map(i=>i.cue)).size;
 shown={x,rows};$('seek').value=String(n);$('prev').disabled=n===503;$('next').disabled=n===1474;
 all('[data-mode]').forEach(e=>on(e,e.dataset.mode===mode));all('[data-jump]').forEach(e=>on(e,+e.dataset.jump===n));
 line('frame','Frame '+num(n));

 line('time',c.label+' · '+((n-c.a)/30).toFixed(2)+' s into clip');
 line('phase',(old?'Original':'Revised')+' · '+x.phase);
 line('words',x.instruction);line('targets','Target · '+x.target);
 $('play').href='../compare/first/index.html#'+mode+'/'+n;
 line('kind',txt(count,'cue type')+' \u00b7 '+txt(rows.length,'scored target'));
 line('head',names[top.cue]+' \u00b7 '+dec(top.score));
 const base=second?'The top '+names[top.cue].toLowerCase()+' scored '+dec(top.score-second.score)+' points above '+(second.cue===top.cue?'the next target for this cue.':'the '+names[second.cue].toLowerCase()+'.'):'Only one cue and target received a score at this frame.';
 line('story',story[f]||base);

 const alt=other.rows[0];
 line('other',(old?'Revised':'Original')+' at the same frame · '+names[alt.cue]+' '+dec(alt.score)+' · '+other.phase);
 $('scores').innerHTML=rows.map((a,i)=>'<tr class="'+(i?'':'won')+'"><td>'+esc(names[a.cue])+'<small>'+esc(a.binding)+'</small></td><td>'+dec(a.U)+'</td><td class="detail">'+dec(a.C)+'</td><td class="detail">'+dec(16*a.O)+'</td><td>'+(a.K?'+'+(a.K*100).toFixed(1):'0')+'</td><td>'+dec(a.score)+bar(a.score,103.5)+'</td></tr>').join('');
 line('math','For the winner, '+dec(top.U)+' utility and '+dec(top.C)+' confidence contribute '+dec(100*top.U*top.C)+' points. Obstruction costs '+dec(top.O*16)+' and continuity adds '+dec(top.K*100)+'. Final score '+dec(top.score)+'.');

 $('terms').innerHTML=rows.map(a=>'<li><b>'+esc(names[a.cue])+' · '+esc(a.binding)+'</b><br>Utility '+a.U+', confidence '+a.C+', base cost '+a.base+', work overlap '+(100*a.fraction).toFixed(2)+'%, bonus '+dec(a.K*100)+' points.</li>').join('');
 check();turn();video(c,n,mode);
 if(remember){const hash='#'+mode+'/'+n;if(hash!==location.hash)history.replaceState(null,'',hash)}
}
function jump(n,m=mode){show(n,m);if(fig.getBoundingClientRect().top<-90)fig.scrollIntoView({block:'start'})}
for(const [id,label] of Object.entries(names))$('cue').add(new Option(label,id));
$('cue').value='relation-correspondence';$('cue').onchange=check;
all('[data-mode]').forEach(e=>e.onclick=()=>show(f,e.dataset.mode));
all('[data-jump]').forEach(e=>e.onclick=()=>jump(+e.dataset.jump));
all('[data-new]').forEach(e=>e.onclick=()=>jump(+e.dataset.new,'new'));
$('prev').onclick=()=>show(f-1);$('next').onclick=()=>show(f+1);
$('seek').oninput=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(()=>show(+$('seek').value))};
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey||e.target.closest('input,select,textarea,summary,.scroll')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const box=fig.getBoundingClientRect();if(box.bottom<=0||box.top>=innerHeight)return;
 e.preventDefault();show(f+(e.key==='ArrowRight'?1:-1));
});
function matrix(change){

 const full=scope==='all',feed=full?d.full:d.matched[scope],phase=$('filter');
 const sel=Object.hasOwn(feed,phase.value)?phase.value:'*';
 if(change){
  phase.replaceChildren(...Object.keys(feed).map(k=>new Option(title(k),k)));phase.value=sel;
  all('[data-scope]').forEach(e=>on(e,e.dataset.scope===scope))
 }

 const group=feed[sel],frames=full?group[0]:group[0][0],summary=[];
 const detail=(r,id)=>{
   const x=full?group[1][r]:group[r];
   const [qual,won,loss]=full?x:[x[3],x[6],x[5]];
   const skip=full?null:x[1];
   const lost=(full?(sel==='*'?d.loss[r]:[]):x[9]).map(([p,n])=>[ids[p],n]);
  let note;
  if(skip===frames)note='Outside this test';
  else if(!qual)note=(!full&&x[2]===frames)?'No exposed stud':'No scored target';
  else if(won===qual)note='Won every time offered';
  else if(lost.length)note='Lost to '+lost.sort((a,b)=>b[1]-a[1]).map(([k,n])=>names[k].toLowerCase()+' ('+num(n)+')').join(', ');
  else note='Outscored on '+txt(loss,'frame');
  summary.push({qual,won,loss,marked:full?0:x[7],changes:full?0:x[8],targets:full?0:x[4]});
  const ratio=qual?(won/qual*100).toFixed(1)+'%':'&mdash;';
  const pct=qual?bar(won,qual):'';
  const mark=full?'&mdash;':(won?(x[7]?num(x[7])+' / '+num(won):'Unknown'):'&mdash;');
  const family=({0:'Point',4:'Region',7:'Relation',10:'Motion',14:'Pose'})[r];
  return (family?'<tr class="group"><th colspan="9" scope="colgroup">'+family+'</th></tr>':'')+
   '<tr data-id="'+id+'"><td><a href="#'+id+'">'+esc(names[id])+'</a></td><td>'+ratio+pct+'</td><td>'+num(qual)+'</td><td>'+(full?'&mdash;':num(x[4]))+'</td><td class="'+(won?'num':'na')+'">'+num(won)+'</td><td>'+num(loss)+'</td><td>'+mark+'</td><td>'+(full?'&mdash;':num(x[8]))+'</td><td class="last">'+esc(note)+'</td></tr>';
 };
 $('matrix').innerHTML=ids.map((id,r)=>detail(r,id)).join('');
 const sum=k=>summary.reduce((s,x)=>s+x[k],0),qual=summary.filter(x=>x.qual>0).length,w=summary.filter(x=>x.won>0).length;
 if(sum('won')!==frames)throw Error('Incomplete coverage');
 line('totals',txt(frames,'frame')+' \u00b7 '+txt(qual,'cue type')+' scored \u00b7 '+w+' selected');

 line('caption',full?'Original Booklet 1. A dash means the counts for individual targets, checked marks or switches are unavailable in this view.':
   txt(sum('targets'),'scored target')+' · '+txt(sum('marked'),'winning mark')+' checked · '+txt(frames-sum('marked'),'unverified mark')+' · '+txt(sum('changes'),'cue change')+'. Both matched views use the same revised phase boundaries.');
 const originalNote=sel==='*'?'The matched original has 100 confirmed footprint marks during presses. Another 872 winning marks remain unverified here. That does not establish whether a mark was missing.':
   'The original phase label can differ from the revised label. These counts group both views by the same revised phase.';
 line('foot',full?(sel==='*'?'All 1,899 box offers lost to an outline. In 273 comparisons, a rotation arrow beat an angle cue. Each point style had 88 opportunities. Spotlights, distances, paths, pose sequences and both ghosts never entered scoring.':
   'This phase contains '+txt(sum('qual'),'eligible cue and frame combination')+' across '+txt(frames,'frame')+'. A missing entry alone cannot tell us why a cue was absent.'):
   scope==='seats'?'Only the part outline, footprint and translation arrow were in this comparison. All three selection rules picked the same cues and targets on the revised inputs.':originalNote);
}
$('filter').onchange=()=>matrix(false);
all('[data-scope]').forEach(e=>e.onclick=()=>{const was=scope;scope=e.dataset.scope;if(scope==='all'||was==='all')$('filter').value='*';matrix(true)});
function load(){const h=setup(location.hash);if(h&&find(+h[2]))show(+h[2],h[1],false);else show(f,mode,false)}
window.addEventListener('hashchange',()=>{if(setup(location.hash))load()});
load();matrix(true);
})();
