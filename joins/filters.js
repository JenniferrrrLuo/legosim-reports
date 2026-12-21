'use strict';
const controls=[...document.querySelectorAll('button[data-view]')];
const cards=[...document.querySelectorAll('#cards article')];
const count=document.getElementById('count');
function filterDrawings(view) {
  let drawings=0, joins=0;
  for (const card of cards) {
    const d=card.dataset;
    const on=view==='all'||view===d.book||view===d.state||(view==='new'&&d.new==='yes');
    card.hidden=!on;
    if(on) { drawings++; joins+=Number(d.joins); }
  }
  for (const b of controls) b.setAttribute('aria-pressed',String(b.dataset.view===view));
  count.textContent=drawings+' drawings · '+joins+' joins';
}
function revealHash() {
  const anchor=location.hash.slice(1);
  const target=document.getElementById(anchor);
  const card=target&&target.closest('#cards article');
  for(const item of cards) item.classList.toggle('selected',item===card);
  if (!card) return;
  if (card.hidden) filterDrawings('all');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center'});
}
for (const b of controls) b.addEventListener('click',()=>filterDrawings(b.dataset.view));
document.getElementById('filters').hidden=false;
window.addEventListener('hashchange',revealHash);
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href^="#"]');
  if (a&&a.hash===location.hash&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey) revealHash();
});
revealHash();
