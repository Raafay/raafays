'use strict';
const $=id=>document.getElementById(id), tabs=Array.from(document.querySelectorAll('nav button'));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fields=['Maths','Physics','Materials science','Chemistry','Biology','Medicine','Computer science','Astronomy','Earth & climate'];
const date=d=>new Date(d+'T12:00:00Z'),shift=(d,n)=>new Date(+date(d)+n*864e5).toISOString().slice(0,10);
const show=(d,o={day:'numeric',month:'long',year:'numeric'})=>date(d).toLocaleDateString('en-GB',{timeZone:'UTC',...o});
const short=d=>show(d,{day:'numeric',month:'short'}),start=d=>shift(d,-date(d).getUTCDay());
const from=archive.from,until=archive.until, all=archive.items, daily={},weeks={},months={},days=[];
for(let d=from;d<=until;d=shift(d,1)){
 days.push(d);daily[d]=[];(weeks[start(d)]??=[]).push(d);(months[d.slice(0,7)]??=[]).push(d)
}
for(const a of all)daily[a.d].push(a);
const lastComplete=Object.values(weeks).filter(x=>x.length===7).at(-1)?.at(-1)||until;
let view='highlights',day=lastComplete,field='',q='',everything=false;
const byDate=(a,b)=>b.d.localeCompare(a.d)||b.r-a.r, values=a=>a.sort((x,y)=>(y.m||0)-(x.m||0)||(y.p||0)-(x.p||0)||y.r-x.r||byDate(x,y));
function ranges(){
 if(view==='weekly')return Object.values(weeks);
 if(view==='monthly')return Object.values(months);
 return days.map(d=>[d])
}
function range(d){
 return view==='monthly'?months[d.slice(0,7)]:view==='weekly'?weeks[start(d)]:[d]
}
function label(a){
 const f=a[0],l=a.at(-1);
 if(view==='daily')return show(f);
 if(view==='monthly')return show(f,{month:'long',year:'numeric'});
 if(a.length===1)return show(f);
 return (f.slice(0,7)===l.slice(0,7)?+f.slice(8):short(f))+'–'+show(l)
}
function url(){
 if(view==='research'||view==='papers')return '#'+view;
 const p=new URLSearchParams();
 if(field)p.set('subject',field);
 if(q)p.set('q',q);if(everything&&!q)p.set('all','1');
 return '#'+view+'/'+day+(p.size?'?'+p:'')
}
function read(){
 const [frag,params]=location.hash.substring(1).split('?'),[v,d]=frag.split('/'),p=new URLSearchParams(params);
 view=['highlights','daily','weekly','monthly','research','papers'].includes(v)?v:'highlights';
 day=days.includes(d)?d:view==='weekly'?lastComplete:until;
 field=fields.includes(p.get('subject'))?p.get('subject'):'';
 q=(p.get('q')||'').slice(0,120);everything=p.get('all')==='1';$('seek').value=q;
 render()
}
function route(replace=false){
 const target=url();
 if(location.hash!==target)history[replace?'replaceState':'pushState'](null,'',target);
 render()
}
function clear(){q='';everything=false;$('seek').value=''}
function go(d,v=view){
 if(!daily[d])return;
 day=d;view=v==='highlights'?'daily':v;clear();route()
}
for(const b of tabs)b.onclick=()=>{
 const v=b.dataset.view;
 if(view===v&&!q&&!everything&&!field)return;
 if(v==='highlights'||view==='highlights'||view==='research'||view==='papers'||v==='research'||v==='papers')field='';
 const latest=day===lastComplete||day===until;
 if(latest)day=v==='weekly'?lastComplete:until;
 view=v;clear();route()
};
function enterArchive(){
 field='';view='highlights';day=until;clear();route();window.scrollTo(0,0)
}
document.querySelector('h1 a').onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();enterArchive()};
$('seek').oninput=e=>{
 q=e.target.value.trim().slice(0,120);everything=false;
 history.replaceState(null,'',url());feed()
};
$('seek').onkeydown=e=>{if(e.key==='Escape'){clear();route(true)}};
function drawStrip(){
 const max=Math.max(...days.map(d=>daily[d].length));
 $('days').innerHTML=days.map((d,i)=>'<button type="button" data-day="'+d+'" aria-label="'+show(d)+', '+daily[d].length+' findings" title="'+short(d)+' · '+daily[d].length+' findings" tabindex="-1"><i style="height:'+Math.round(4+33*daily[d].length/max)+'px"></i></button>').join('');
 $('days').onclick=e=>{const d=e.target.closest('button')?.dataset.day;if(d)go(d)};
 $('days').onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();let i=days.indexOf(e.target.dataset.day);
   i=e.key==='Home'?0:e.key==='End'?days.length-1:i+(e.key==='ArrowRight'?1:-1);
   const a=$('days').children[i];if(a){a.focus();go(days[i])}
 };
 $('months').innerHTML=Object.values(months).map(a=>'<button style="flex:'+a.length+'" data-month="'+a[0]+'">'+show(a[0],{month:'short'})+'</button>').join('');
 $('months').onclick=e=>{const k=e.target.dataset.month;if(k)go(k,'monthly')}
}
function controls(){
 const wide=view==='highlights';
 $('dates').hidden=wide;$('rangeTitle').hidden=!wide;
 if(wide){
  for(const b of $('days').children){b.setAttribute('aria-pressed',daily[b.dataset.day].some(a=>a.m));b.tabIndex=b.dataset.day===day?0:-1}
  for(const b of $('months').children)b.setAttribute('aria-pressed',false);
  return
 }
 let editions=ranges(), span=range(day),i=editions.findIndex(a=>a.includes(day));
 $('date').innerHTML=editions.slice().reverse().map(a=>'<option value="'+a.at(-1)+'" '+(a.includes(day)?'selected':'')+'>'+label(a)+'</option>').join('');
 $('when').textContent=label(span);
 $('prev').disabled=i===0;$('next').disabled=i===editions.length-1;
 $('prev').onclick=()=>go(editions[i-1].at(-1));$('next').onclick=()=>go(editions[i+1].at(-1));
 $('date').onchange=e=>go(e.target.value);
 for(const b of $('days').children){const d=b.dataset.day;b.setAttribute('aria-pressed',span.includes(d));b.tabIndex=d===day?0:-1}
 for(const b of $('months').children)b.setAttribute('aria-pressed',span.some(d=>d.slice(0,7)===b.dataset.month.slice(0,7)))
}
function choose(s){field=s;if(view==='highlights'&&!q)everything=false;route()}
function filters(rows){
 const list=['',...fields],n=s=>s?rows.filter(a=>a.s===s||a.tags?.includes(s)).length:rows.length;
 $('fields').innerHTML=list.map((s,i)=>'<button aria-pressed="'+(field===s)+'" data-id="'+i+'">'+esc(s||'All subjects')+'<b>'+n(s)+'</b></button>').join('');
 $('fields').onclick=e=>{const b=e.target.closest('button');if(b)choose(list[+b.dataset.id])};
 $('subject').innerHTML=list.map((s,i)=>'<option value="'+i+'" '+(field===s?'selected':'')+'>'+esc(s||'All subjects')+' ('+n(s)+')</option>').join('');
 $('subject').onchange=e=>choose(list[+e.target.value])
}
function figures(a){
 if(!a.fig)return '';
 const [heading,first,v1,second,v2]=a.fig.map(esc);
 return '<figure><figcaption>'+heading+'</figcaption><dl><div><dt>'+first+'</dt><dd>'+v1+'</dd></div><div><dt>'+second+'</dt><dd>'+v2+'</dd></div></dl></figure>'
}
function article(a){
 const host=new URL(a.u).hostname.replace(/^www\./,'');
 const flag=a.m?'Monthly pick':a.p?'Weekly pick':'';
 const meta=a.e==='Journal'?((view==='daily'||field)&&flag?flag:'Journal'):a.e;
 const secondary=(a.refs||[]).map(([label,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join('');
 const showDay=q||everything||view!=='daily';
 const why=view==='highlights'?'Why it stands out':a.m&&view==='monthly'?'Why it made the month':a.p&&view==='weekly'?'Why it made the week':'Why it matters';
 return '<details class="story"><summary><span class="lead"><span class="tag"><span>'+esc(a.s)+'</span>'+(showDay?'<time datetime="'+a.d+'">'+short(a.d)+'</time>':'')+(meta?'<em>'+meta+'</em>':'')+'</span><span class="headline">'+esc(a.t)+'</span></span><span class="plus" aria-hidden="true"></span></summary>'+
 '<div class="copy"><p>'+esc(a.b)+'</p>'+figures(a)+'<h3>'+why+'</h3><p>'+esc(a.m&&(view==='monthly'||view==='highlights')&&a.note?a.note:a.w)+'</p><h3>What’s still open</h3><p>'+esc(a.l)+'</p>'+
 '<div class="links"><a href="'+esc(a.u)+'" target="_blank" rel="noopener noreferrer">'+esc(a.e==='Journal'?'Read paper':a.e==='Preprint'?'Read preprint':'Read report')+' at '+esc(host)+' ↗</a>'+secondary+
 (showDay?'<button data-jump="'+a.d+'">All findings on '+short(a.d)+'</button>':'')+'</div></div></details>'
}
function norm(x){
 return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—−-]/g,' ').replace(/reimm?ann?|riemann?\b|riemmann|reimann/g,'riemann').replace(/hypothsis|hypthesis|hypothese?s/g,'hypothesis').replace(/zero degrees?( celsius)?|0\s*(?:degrees?(?: celsius)?|°\s*c)/g,'0c').replace(/superconduct(?:ors?|ing|ivity|s)?\b/g,'superconduct').replace(/\s+/g,' ').trim()
}
const index=new Map(all.map(a=>[a,norm([a.t,a.b,a.s,a.w,a.l,a.e,a.u,a.note,...a.tags||[],...a.aliases||[]].filter(Boolean).join(' '))]));
const rankAll=(a,b)=>(a.rank||999)-(b.rank||999)||b.r-a.r||Number(!!b.p)-Number(!!a.p)||byDate(a,b);
function feed(){
 const span=range(day),pool=span.flatMap(d=>daily[d]),global=!!q||everything;
 const term=norm(q).split(/\s+/).filter(Boolean);
 const match=a=>term.every(t=>index.get(a).includes(t));
 const weekly=pool.filter(a=>a.p),wide=view==='highlights';
 const picks=global?all.filter(match).sort(rankAll):wide?[...all].sort(rankAll):values(view==='daily'?pool:view==='weekly'?weekly:weekly.filter(a=>a.m));
 filters(picks);
 const list=field?picks.filter(a=>a.s===field||a.tags?.includes(field)):wide&&!global?picks.filter(a=>a.m):picks;
 const number=(n,word)=>n+' '+word+(n===1?'':'s');
 let note='';
 if(global)note='<strong>'+number(list.length,'finding')+'</strong> across the archive &nbsp; <button id="clear">Clear search</button>';
 else if(wide)note=field?'<strong>'+esc(field)+'</strong> · '+number(list.length,'finding')+' since September, highlights first':'<strong>'+number(list.length,'highlight')+'</strong> from '+number(all.length,'finding')+' since September &nbsp; <button id="allRecords">View all</button>';
 else{
  const part=view==='weekly'&&span.length<7?(span[0]===from?'Partial week':'Week so far'):view==='monthly'&&shift(span.at(-1),1).slice(8)!=='01'?'Month so far':'';
  if(view==='monthly')note='<strong>'+number(picks.length,'highlight')+'</strong> from '+weekly.length+' weekly picks and '+number(pool.length,'daily finding');
  else if(view==='weekly')note='<strong>'+number(picks.length,'pick')+'</strong> from '+number(pool.length,'daily finding');
  else note='<strong>'+number(pool.length,'finding')+'</strong> across '+number(new Set(pool.map(a=>a.s)).size,'subject');
  if(part)note=part+' · '+note;
  if(field)note+='<br>'+list.length+' in '+esc(field)+' &nbsp; <button id="fullSubject">All '+esc(field)+' since September</button>';
 }
 $('caption').innerHTML=note;
 if($('fullSubject'))$('fullSubject').onclick=()=>{clear();view='highlights';route()};
 if($('clear'))$('clear').onclick=()=>{clear();route()};
 if($('allRecords'))$('allRecords').onclick=()=>{everything=true;route()};
 const root=$('stories');
 root.innerHTML=list.map(article).join('');
 if(!list.length){
  root.innerHTML='<div class="no"><p>'+(global?'No findings match your search.':field?'No '+esc(field)+' stories in this selection.':'No stories selected for this edition yet.')+'</p>'+(field?'<button id="other">All '+esc(field)+' findings since September</button><button id="reset">Show all subjects</button>':'<button id="reset">Reset search</button>')+'</div>';
  if($('other'))$('other').onclick=()=>{clear();everything=true;route()};
  $('reset').onclick=()=>{clear();choose('')}
 }
 root.onclick=e=>{const k=e.target.dataset.jump;if(k){field='';go(k,'daily');$('issues').scrollIntoView({block:'start'})}};

}
function render(){
 tabs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 const extra=view==='research'||view==='papers';
 $('issues').hidden=extra;$('body').hidden=!extra;
 if(view==='research')publicationTrends();
 else if(view==='papers')browsePapers();
 else{controls();feed()}
}
function mode(){
 document.documentElement.dataset.theme=night?'night':'day';
 $('mode').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(night?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z"/>')+'</svg>'+(night?'Day':'Night')
}
$('mode').onclick=()=>{night=!night;mode();try{localStorage.setItem('discoveries-theme',night?'night':'day')}catch{}};
$('totop').onclick=()=>window.scrollTo(0,0);
function sky(){
 const c=$('sky'),bar=c.closest('header'),ctx=c.getContext('2d');
 if(!ctx)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let width=0,height=0,frame=0,last=0,inside=true,visible=true;
 const hand={x:.65,y:.45,strength:0},target={...hand};
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
 function paint(now){
  frame=0;
  if(!width||!height||!inside||!visible||document.hidden)return;
  const f=1-Math.exp(-Math.min(64,last?now-last:16)/75);
  last=now;
  hand.x+=f*(target.x-hand.x);hand.y+=f*(target.y-hand.y);
  hand.strength+=f*(target.strength-hand.strength)*(target.strength?.83:.45);
  spectrum(ctx,width,height,motion.matches?1.1:scienceClock(),motion.matches?null:hand);
  if(!motion.matches)frame=requestAnimationFrame(paint)
 }
 function fit(){
  stop();width=c.clientWidth;height=c.clientHeight;
  if(!width||!height)return;
  const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1250000/(width*height)));
  c.width=Math.round(width*ratio);c.height=Math.round(height*ratio);
  ctx.setTransform(c.width/width,0,0,c.height/height,0,0);paint(performance.now())
 }
 function adjust(){
  stop();if(inside&&visible&&!document.hidden)paint(performance.now())
 }
 function follow(e){
  if(motion.matches)return;
  const r=bar.getBoundingClientRect();
  target.x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  target.y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
  if(hand.strength<.01){hand.x=target.x;hand.y=target.y}
  target.strength=1
 }
 function release(){target.strength=0}
 for(const event of ['pointerenter','pointermove','pointerdown'])bar.addEventListener(event,follow,{passive:true});
 for(const event of ['pointerleave','pointercancel','lostpointercapture'])bar.addEventListener(event,release,{passive:true});
 bar.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()},{passive:true});
 window.addEventListener('blur',release);
 window.addEventListener('pagehide',()=>{visible=false;stop()});
 window.addEventListener('pageshow',()=>{visible=true;adjust()});
 document.addEventListener('visibilitychange',adjust);motion.addEventListener?.('change',adjust);
 if(window.ResizeObserver)new ResizeObserver(fit).observe(bar);else window.addEventListener('resize',fit);
 if(window.IntersectionObserver)new IntersectionObserver(entries=>{inside=entries[0].isIntersecting;adjust()}).observe(bar);
 fit()
}
window.addEventListener('popstate',read);
window.addEventListener('hashchange',()=>{if(location.hash!==url())read()});
mode();drawStrip();read();sky();
