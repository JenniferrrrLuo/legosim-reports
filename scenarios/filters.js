'use strict';
(()=>{
const $=s=>document.getElementById(s);
const entries=Array.from(document.querySelectorAll('.entry'));
function filter(){
 let n=0;
 for(const r of entries){
  const match=(!$('scope').value||r.dataset.scope===$('scope').value)&&
    (!$('compiler').value||r.dataset.compiler===$('compiler').value)&&
    (r.id+' '+r.id.replaceAll('_',' ')+' '+r.textContent).toLowerCase().replaceAll(',','').includes($('query').value.trim().toLowerCase().replaceAll(',',''));
  r.hidden=!match;if(match)n++;
 }
 $('matches').textContent=n+' of '+entries.length+' types';
 $('empty').hidden=n!==0;
}
function reset(){for(const k of ['query','scope','compiler'])$(k).value='';filter()}
function deepLink(){
 let id=location.hash.slice(1);
 if(!id)return;
 const r=$(id);if(!r)return;
 if(r.classList.contains('entry')){
   if(r.hidden)reset();
   r.querySelector('details').open=true;
 }
 for(let p=r;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 r.scrollIntoView({block:'start'});
}
for(const id of ['query','scope','compiler'])$(id).addEventListener('input',filter);
$('clear').addEventListener('click',reset);
$('tools').hidden=false;filter();window.addEventListener('hashchange',deepLink);deepLink();
document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{
 if(a.hash===location.hash)deepLink();
}));
})();
