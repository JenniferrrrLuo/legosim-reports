'use strict';
const movementPanel=(()=>{
 const $=id=>document.getElementById(id),put=(id,s)=>{$(id).textContent=s};
 const fmt=n=>n.toLocaleString('en-US');
 const ms=n=>[Math.floor(n/1800),Math.floor(n/30)%60].map(x=>String(x).padStart(2,'0')).join(':');
 const hand=h=>h==='R'?'Right':'Left';
 const index=(a,n)=>{let lo=0,hi=a.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(a[mid][0]<=n)lo=mid;else hi=mid}return lo};
 const data=filmData,bars=$('list'),whole=$('whole');
 let c=null,active=-1,tip=-1,phase=-1,mode='',scrubbing=false,go=()=>{},warning=null;
 function rowList(el,items,failed){
  const fragment=document.createDocumentFragment();
  for(const [n,id,code]of items){
   const b=document.createElement('button'),span=document.createElement('span');
   b.type='button';b.dataset.frame=n;
   b.textContent=data.actions[id]+(failed?' ('+data.states[code]+')':'');
   span.textContent=ms(n-c.first);b.append(span);
   b.title='Frame '+fmt(n)+' \u00b7 '+((n-c.first)/30).toFixed(2)+' s';
   b.onclick=()=>go(Math.min(75876,n));fragment.append(b);
  }
  el.replaceChildren(fragment);el.scrollTop=0;
 }
 function sync(i,n,ed,jump){
  go=jump;
  if(c!==data.clips[i]){
   c=data.clips[i];active=tip=phase=-1;mode='';warning=null;
   put('events',c.actions.length+(c.actions.length===1?' movement':' movements'));
   rowList(bars,c.actions,false);
   $('trials').hidden=!c.failed.length;$('trials').open=false;
   put('trialTitle',c.failed.length+' unsuccessful request'+(c.failed.length===1?'':'s'));
   rowList($('trialList'),c.failed,true);
   put('clipno',(i+1)+' of '+data.clips.length);
   put('sheet','Page '+c.page+' \u00b7 Step '+c.step+' \u00b7 '+c.label);
   put('support',[c.support,c.hand?hand(c.hand)+' hand active':'',c.brace?hand(c.brace)+' hand braces':c.other?hand(c.other)+' hand holds':''].filter(Boolean).join(' \u00b7 '));
   $('revised').hidden=!['p0002','p0003','p0004','p0008','p0009'].includes(c.id);
  }
  if(mode!==ed){
   mode=ed;$('words').hidden=ed!=='guided';
   $('media').href='../media/'+c.id+'/'+ed+'.mp4';tip=phase=-1;
  }
  const a=index(c.actions,n);
  if(active!==a){
   if(active>=0)bars.children[active]?.removeAttribute('aria-current');
   active=a;const row=bars.children[a];row.setAttribute('aria-current','true');put('now',data.actions[c.actions[a][1]]);
   if(!bars.matches(':hover')&&!bars.contains(document.activeElement)){
    if(row.offsetTop<bars.scrollTop||row.offsetTop+row.offsetHeight>bars.scrollTop+bars.clientHeight)
     bars.scrollTop=Math.max(0,row.offsetTop-bars.clientHeight*.35);
   }
  }
  if(ed==='guided'){
   const t=index(c.guide,n),p=index(c.phases,n);
   if(tip!==t||phase!==p){
    tip=t;phase=p;const gr=c.guide[t];
    put('instruction',c.prompts[gr[1]]);put('context',data.cues[gr[2]]+' \u00b7 '+c.phases[p][1].replaceAll('_',' '));
   }
  }
  const w=c.fit.includes(n);
  if(w!==warning){
   warning=w;
   put('fit',w?'Hand fit warning':'No fit warning');$('fit').classList.toggle('flag',w)
  }
  put('activeFrame','Frame '+fmt(n));
  if(!scrubbing){whole.value=n;put('counter',ms(n-1)+' / 42:09')}
  if(!$('revised').hidden)$('revised').href='../compare/'+(c.id==='p0008'||c.id==='p0009'?'step4':'first')+'/index.html#new/'+n;
 }
 whole.oninput=()=>{scrubbing=true;put('counter',ms(+whole.value-1)+' / 42:09')};
 whole.onchange=()=>{scrubbing=false;go(+whole.value)};
 whole.onblur=()=>{if(scrubbing){scrubbing=false;go(+whole.value)}};
 return sync;
})();
