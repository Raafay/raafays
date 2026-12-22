'use strict';
const $=id=>document.getElementById(id), tabs=Array.from(document.querySelectorAll('nav button'));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fields=['Maths','Physics','Materials science','Chemistry','Biology','Medicine','Computer science','Engineering & robotics','Neuroscience','Energy','Astronomy','Earth & climate'];
const date=d=>new Date(d+'T12:00:00Z'),shift=(d,n)=>new Date(+date(d)+n*864e5).toISOString().slice(0,10);
const show=(d,o={day:'numeric',month:'long',year:'numeric'})=>date(d).toLocaleDateString('en-GB',{timeZone:'UTC',...o});
const short=d=>show(d,{day:'numeric',month:'short'}),start=d=>shift(d,-date(d).getUTCDay());
const from=archive.from,until=archive.until, all=archive.items, daily={},weeks={},months={},days=[];
for(let d=from;d<=until;d=shift(d,1)){
 days.push(d);daily[d]=[];(weeks[start(d)]??=[]).push(d);(months[d.slice(0,7)]??=[]).push(d)
}
for(const a of all)daily[a.d].push(a);
// Dates from about a year back carry their year.
const stamp=d=>date(until)-date(d)>330*864e5?show(d,{day:'numeric',month:'short',year:'numeric'}):short(d);
// Where each tab opens: the newest edition that has something to read. For Weekly that is the last full week.
const last=test=>days.filter(d=>daily[d].some(test)).at(-1)||until;
const latest={daily:last(()=>true),monthly:last(a=>a.m),weekly:Object.values(weeks).filter(x=>x.length===7&&x.some(d=>daily[d].some(a=>a.p))).at(-1)?.at(-1)||until};
const PAGE=60;
const since='since '+show(from,{month:'long',...(from.slice(0,4)===until.slice(0,4)?{}:{year:'numeric'})});
let view='highlights',day=latest.daily,field='',q='',everything=false,sort='new',shown=PAGE,opening='';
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
const atLatest=()=>!latest[view]||range(day).includes(latest[view]);
// The newest edition has no date in its address, so a saved link or an open tab always shows the latest.
function url(){
 if(view==='research'||view==='papers')return '#'+view;
 const p=new URLSearchParams();
 if(field)p.set('subject',field);
 if(q)p.set('q',q);if(everything&&!q)p.set('all','1');
 if(sort==='top'&&(view==='highlights'||q||everything))p.set('sort','top');
 return '#'+view+(atLatest()?'':'/'+day)+(p.size?'?'+p:'')
}
function read(){
 const [frag,params]=location.hash.substring(1).split('?'),[v,d]=frag.split('/'),p=new URLSearchParams(params);
 view=['highlights','daily','weekly','monthly','research','papers'].includes(v)?v:'highlights';
 day=view!=='highlights'&&days.includes(d)?d:latest[view]||latest.daily;
 field=fields.includes(p.get('subject'))?p.get('subject'):'';
 q=(p.get('q')||'').slice(0,120);everything=p.get('all')==='1';$('seek').value=q;
 sort=p.get('sort')==='top'?'top':'new';opening=p.get('story')||'';shown=PAGE;
 render()
}
function route(replace=false){
 const target=url();
 if(location.hash!==target)history[replace?'replaceState':'pushState'](null,'',target);
 shown=PAGE;opening='';render()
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
 if(atLatest())day=latest[v]||latest.daily;
 view=v;clear();route()
};
function enterArchive(){
 field='';view='highlights';day=latest.daily;clear();route();window.scrollTo(0,0)
}
document.querySelector('h1 a').onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();enterArchive()};
$('seek').oninput=e=>{
 q=e.target.value.trim().slice(0,120);everything=false;shown=PAGE;
 history.replaceState(null,'',url());feed()
};
$('seek').onkeydown=e=>{if(e.key==='Escape'){clear();route(true)}};
const tallest=Math.max(...days.map(d=>daily[d].length));
let strip='';
// Four months or so at a time, so the bars stay readable as the archive grows.
function drawStrip(){
 const span=120,last=days.length-1,i=days.indexOf(day),end=i>last-span?last:Math.min(last,i+span/2);
 const some=days.slice(Math.max(0,end-span+1),end+1);
 if(strip===some[0])return;
 strip=some[0];
 $('days').innerHTML=some.map(d=>'<button type="button" data-day="'+d+'" aria-label="'+show(d)+', '+daily[d].length+' findings" title="'+short(d)+' · '+daily[d].length+' findings" tabindex="-1"><i style="height:'+Math.round(4+33*daily[d].length/tallest)+'px"></i></button>').join('');
 const parts={};for(const d of some)(parts[d.slice(0,7)]??=[]).push(d);
 $('months').innerHTML=Object.values(parts).map(a=>'<button style="flex:'+a.length+'" data-month="'+a[0]+'" aria-label="'+show(a[0],{month:'long',year:'numeric'})+'">'+(a.length>9?show(a[0],{month:'short'}):'')+'</button>').join('')
}
$('days').onclick=e=>{const d=e.target.closest('button')?.dataset.day;if(d)go(d)};
$('days').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();let i=days.indexOf(e.target.dataset.day);
 i=e.key==='Home'?0:e.key==='End'?days.length-1:i+(e.key==='ArrowRight'?1:-1);
 if(days[i]){go(days[i]);[...$('days').children].find(b=>b.dataset.day===days[i])?.focus()}
};
$('months').onclick=e=>{const k=e.target.dataset.month;if(k)go(k,'monthly')};
function controls(){
 const wide=view==='highlights';
 drawStrip();
 $('dates').hidden=wide;$('intro').hidden=!wide;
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
const timing={now:'When? Now',soon:'When? Our guess is a few years',later:'When? Our guess is 5 to 15 years',far:'When? Our guess is decades',know:'Good to know'};
const slug=a=>norm(a.t).replace(/[^a-z0-9 ]/g,'').split(' ').slice(0,7).join('-');
const step=(name,text,extra='',kind='')=>text?'<li'+(kind?' class="'+kind+'"':'')+'><h3>'+name+'</h3><p>'+esc(text)+'</p>'+extra+'</li>':'';
function article(a){
 const host=new URL(a.u).hostname.replace(/^www\./,'');
 const flag=a.m?'Monthly pick':a.p?'Weekly pick':'';
 const meta=a.e==='Journal'?((view==='daily'||field)&&flag?flag:'Journal'):a.e;
 const secondary=(a.refs||[]).map(([label,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join('');
 const showDay=q||everything||view!=='daily';
 const matters=a.m&&(view==='monthly'||view==='highlights')&&a.note?a.note:a.w;
 return '<details class="story" data-story="'+slug(a)+'"><summary><span class="lead"><span class="tag"><span>'+esc(field||a.s)+'</span>'+(showDay?'<time datetime="'+a.d+'">'+stamp(a.d)+'</time>':'')+(meta?'<em>'+meta+'</em>':'')+'</span><span class="headline">'+esc(a.t)+'</span>'+(a.you?'<span class="gist"><b>For you</b> '+esc(a.you)+'</span>':'')+'</span><span class="plus" aria-hidden="true"></span></summary>'+
 '<div class="copy"><ol class="trail">'+step('What happened',a.b,figures(a))+step('Why researchers care',matters)+step('What it could lead to',a.next)+step('What it means for you',a.you,a.when?'<small>'+timing[a.when]+'</small>':'','you')+'</ol>'+
 '<h3>What’s still open</h3><p>'+esc(a.l)+'</p>'+
 '<div class="links"><a href="'+esc(a.u)+'" target="_blank" rel="noopener noreferrer">'+esc(a.e==='Journal'?'Read paper':a.e==='Preprint'?'Read preprint':'Read report')+' at '+esc(host)+' ↗</a>'+secondary+
 (showDay?'<button data-jump="'+a.d+'">All findings on '+stamp(a.d)+'</button>':'')+'<button data-share="'+all.indexOf(a)+'">Share</button></div></div></details>'
}
async function share(a,button){
 const link=location.origin+location.pathname+'#daily/'+a.d+'?story='+slug(a);
 const data={title:a.t,text:a.t+(a.you?'\n\nWhat it means for you: '+a.you:''),url:link};
 try{
  if(navigator.share)return await navigator.share(data);
  await navigator.clipboard.writeText(link);button.textContent='Link copied'
 }catch(e){if(e.name!=='AbortError')prompt('Copy this link',link)}
}
function norm(x){
 return x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—−-]/g,' ').replace(/\band\b|&/g,' ').replace(/reimm?ann?|riemann?\b|riemmann|reimann/g,'riemann').replace(/hypothsis|hypthesis|hypothese?s/g,'hypothesis').replace(/zero degrees?( celsius)?|0\s*(?:degrees?(?: celsius)?|°\s*c)/g,'0c').replace(/superconduct(?:ors?|ing|ivity|s)?\b/g,'superconduct').replace(/\s+/g,' ').trim()
}
const index=new Map(all.map(a=>[a,norm([a.t,a.b,a.s,a.w,a.next,a.you,a.l,a.e,a.u,a.note,...a.tags||[],...a.aliases||[]].filter(Boolean).join(' '))]));
const rankAll=(a,b)=>(a.rank||999)-(b.rank||999)||b.r-a.r||Number(!!b.p)-Number(!!a.p)||byDate(a,b);
function feed(){
 const span=range(day),pool=span.flatMap(d=>daily[d]),global=!!q||everything;
 const term=norm(q).split(/\s+/).filter(Boolean);
 const match=a=>term.every(t=>index.get(a).includes(t));
 const weekly=pool.filter(a=>a.p),wide=view==='highlights',order=sort==='top'?rankAll:byDate;
 const picks=global?all.filter(match).sort(order):wide?[...all].sort(order):values(view==='daily'?pool:view==='weekly'?weekly:weekly.filter(a=>a.m));
 filters(picks);
 const list=field?picks.filter(a=>a.s===field||a.tags?.includes(field)):wide&&!global?picks.filter(a=>a.m):picks;
 const number=(n,word)=>n+' '+word+(n===1?'':'s');
 let note='';
 $('sort').hidden=!(global||wide);
 for(const b of $('sort').children)b.setAttribute('aria-pressed',b.dataset.sort===sort);
 if(global)note='<strong>'+number(list.length,'finding')+'</strong> across the archive &nbsp; <button id="clear">'+(q?'Clear search':'Highlights only')+'</button>';
 else if(wide)note=field?'<strong>'+esc(field)+'</strong> · '+number(list.length,'finding')+' '+since:'<strong>'+number(list.length,'highlight')+'</strong> from '+number(all.length,'finding')+' &nbsp; <button id="allRecords">View all</button>';
 else{
  const part=view==='weekly'&&span.length<7?(span[0]===from?'Partial week':'Week so far'):view==='monthly'&&shift(span.at(-1),1).slice(8)!=='01'?'Month so far':'';
  if(view==='monthly')note='<strong>'+number(picks.length,'highlight')+'</strong> from '+weekly.length+' weekly picks and '+number(pool.length,'daily finding');
  else if(view==='weekly')note='<strong>'+number(picks.length,'pick')+'</strong> from '+number(pool.length,'daily finding');
  else if(pool.length)note='<strong>'+number(pool.length,'finding')+'</strong> across '+number(new Set(pool.flatMap(a=>[a.s,...a.tags||[]])).size,'subject');
  if(part)note=part+' · '+note;
  if(field)note+=(note?'<br>':'')+list.length+' in '+esc(field)+' &nbsp; <button id="fullSubject">All '+esc(field)+' '+since+'</button>';
 }
 $('caption').innerHTML=note;
 if($('fullSubject'))$('fullSubject').onclick=()=>{clear();view='highlights';route()};
 if($('clear'))$('clear').onclick=()=>{clear();route()};
 if($('allRecords'))$('allRecords').onclick=()=>{everything=true;route()};
 const root=$('stories');
 root.innerHTML=list.slice(0,shown).map(article).join('')+(list.length>shown?'<button id="moreStories">Show more</button>':'');
 if($('moreStories'))$('moreStories').onclick=()=>{shown+=PAGE;feed()};
 if(!list.length){
  root.innerHTML='<div class="no"><p>'+(global?'No findings match your search.':field?'No '+esc(field)+' stories in this selection.':view==='daily'?'Nothing stood out on this day.':'No picks yet.')+'</p>'+(field?'<button id="other">All '+esc(field)+' findings '+since+'</button><button id="reset">Show all subjects</button>':global?'<button id="reset">Reset search</button>':'<button id="newest">See the latest findings</button>')+'</div>';
  if($('other'))$('other').onclick=()=>{clear();everything=true;route()};
  if($('reset'))$('reset').onclick=()=>{clear();choose('')};
  if($('newest'))$('newest').onclick=()=>go(latest.daily,'daily')
 }
 root.onclick=e=>{
  const {jump,share:i}=e.target.dataset;
  if(jump){field='';go(jump,'daily');$('issues').scrollIntoView({block:'start'})}
  if(i)share(all[i],e.target)
 };
 // A shared link opens its own story.
 const wanted=opening&&[...root.children].find(x=>x.dataset.story===opening);
 opening='';
 if(wanted){wanted.open=true;requestAnimationFrame(()=>wanted.scrollIntoView({block:'start'}))}
}
for(const b of $('sort').children)b.onclick=()=>{sort=b.dataset.sort;route(true)};
$('fresh').innerHTML='Updated '+show(archive.updated)+' &nbsp; <button>'+(latest.daily===until?daily[until].length+' new finding'+(daily[until].length===1?'':'s'):'Latest from '+short(latest.daily))+'</button>';
$('fresh').lastElementChild.onclick=()=>go(latest.daily,'daily');
function render(){
 tabs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 const extra=view==='research'||view==='papers';
 $('issues').hidden=extra;$('body').hidden=!extra;
 if(view==='research')publicationTrends();
 else if(view==='papers')browsePapers();
 else{controls();feed()}
}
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
// A tab left open overnight fetches the new day when you come back to it.
const opened=Date.now();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine&&Date.now()-opened>3*36e5)location.reload()});
window.addEventListener('popstate',read);
window.addEventListener('hashchange',()=>{if(location.hash!==url())read()});
read();sky();
