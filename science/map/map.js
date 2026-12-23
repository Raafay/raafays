'use strict';
(()=>{
const $=id=>document.getElementById(id);
const viewport=$('viewport'),layer=$('layer'),reader=$('reader'),workspace=$('workspace');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer:coarse)');
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const norm=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/superconduct(?:ors?|ing|ivity|s)?\b/g,'superconduct').replace(/reimann/g,'riemann').replace(/[^a-z0-9]+/g,' ').trim();
const slug=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const href=x=>/^https?:\/\//i.test(x)?safe(x):'#';
const plural=(n,label)=>n+' '+label+(n===1?'':'s');
const human=d=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function key(url){
 let n=2166136261;
 for(const b of new TextEncoder().encode(url))n=Math.imul(n^b,16777619)>>>0;
 return n.toString(16).padStart(8,'0')
}
// Each field has a wide and a portrait position. Layout stays stable as the archive grows.
const palette={
 'Astronomy':['#91b3ff',.105,.247,0,0],
 'Maths':['#b19bff',.305,.118,1,0],
 'Computer science':['#6eabff',.538,.185,2,0],
 'Neuroscience':['#ed99ed',.762,.128,2,1],
 'Physics':['#56d8ff',.312,.446,0,1],
 'Engineering & robotics':['#77afff',.516,.513,1,1],
 'Biology':['#60edb4',.720,.433,1,2],
 'Medicine':['#ff879a',.908,.355,2,2],
 'Materials science':['#ffc483',.138,.719,0,2],
 'Energy':['#ffb457',.365,.797,0,3],
 'Chemistry':['#60dbdc',.617,.80,1,3],
 'Earth & climate':['#6fddb5',.867,.745,2,3]
};
const fields=new Map(),papers=new Map(),bonds=new Map();
const newest=(a,b)=>b.d.localeCompare(a.d)||b.r-a.r;
const netIcon=$('mapView').querySelector('svg').outerHTML;
function field(name){
 const id=slug(name);
 if(!fields.has(id)){
  const [colour,x,y,col,row]=palette[name]||['#bde5ff',.5,.5,1,1];
  fields.set(id,{name,id,colour,x,y,col,row,items:[],groups:new Map(),neighbours:new Map()})
 }
 return fields.get(id)
}
for(const name of Object.keys(palette))field(name);
for(const a of archive.items){
 const f=field(a.s),id=key(a.u);
 const topic=Object.entries(topicsByField[a.s]||{}).find(([,ids])=>ids.includes(id))?.[0]||'More findings';
 const tid=slug(topic);
 if(!f.groups.has(tid))f.groups.set(tid,{id:tid,name:topic,f,items:[]});
 const g=f.groups.get(tid),p={...a,f,g,id,links:[]};
 p.words=norm([a.s,topic,a.t,a.b,a.w,a.l,a.next,a.e,a.u,...(a.tags||[]),...(a.aliases||[])].join(' '));
 papers.set(id,p);f.items.push(p);g.items.push(p)
}
const all=[...papers.values()].sort(newest),subjects=[...fields.values()].filter(f=>f.items.length);
for(const f of subjects)for(const g of f.groups.values())g.items.sort(newest);
const pairId=(a,b)=>[a.id,b.id].sort().join('~');
let total=0;
for(const [a,b,note] of comparisons){
 const p=papers.get(a),q=papers.get(b);
 if(!p||!q)continue;
 total++;p.links.push({q,note});q.links.push({q:p,note});
 if(p.f===q.f)continue;
 const id=pairId(p.f,q.f);
 if(!bonds.has(id)){
  const edge={id,a:p.f,b:q.f,matches:[]};
  bonds.set(id,edge);p.f.neighbours.set(q.f,edge);q.f.neighbours.set(p.f,edge)
 }
 const edge=bonds.get(id);
 edge.matches.push({p:p.f===edge.a?p:q,q:p.f===edge.a?q:p,note})
}
const escTitle=p=>safe(p.t);
const fieldCounts=f=>plural(f.items.length,'finding');
const shortColour=f=>'style="--c:'+f.colour+'"';
const data=(name,v)=>'data-'+name+'="'+safe(v)+'"';
const target=(s)=>fields.get(s.f)?.groups.get(s.t)||fields.get(s.f);
const entries=s=>target(s)?.items||all;
const choices='<option value="">All subjects</option>'+[...subjects].sort((a,b)=>a.name.localeCompare(b.name)).map(f=>'<option value="'+f.id+'">'+safe(f.name)+'</option>').join('');
$('filter').innerHTML=choices;
$('method').textContent=all.length+' findings from the Science archive, grouped by primary subject. The current map has '+total+' comparisons. New findings appear under More findings until they’re grouped.';
let state={},lastPanel='',lastMap='',backOneFocus,historyDepth=history.state?.mapDepth||0;
function parse(){
 const params=new URLSearchParams(location.hash.slice(1)),s={};
 for(const [k,v] of params)if(['f','t','p','pair','related','list','sort'].includes(k))s[k]=v;
 if(!fields.has(s.f))delete s.f;
 if(!fields.get(s.f)?.groups.has(s.t))delete s.t;
 if(!papers.has(s.p))delete s.p;
 if(!fields.has(s.related))delete s.related;
 if(!bonds.has(s.pair))delete s.pair;
 if(!['links','early','subject','az'].includes(s.sort))delete s.sort;
 return s
}
function page(s,dir=1,origin=null,replace=false){
 for(const k in s)if(!s[k])delete s[k];
 const params=new URLSearchParams(s).toString();
 if(!replace&&params===new URLSearchParams(state).toString()&&lastMap){fit();return}
 if(!replace)historyDepth++;
 history[replace?'replaceState':'pushState']({mapDepth:historyDepth},'',location.pathname+location.search+(params?'#'+params:''));
 show(s,dir,origin)
}
function clean(s=state){const {p,pair,related,...other}=s;return other}
function dismiss(){
 if(reader.hidden)return;
 if(history.state?.mapDepth>0){history.back();return}
 page(clean(),-1)
}
function up(){
 if(!reader.hidden){dismiss();return}
 if(state.t)page({...clean(),t:null},-1);
 else if(state.f||state.list)page({},-1);
 else fit()
}
function enterPaper(p,origin=null,fromSearch=false){
 const base=fromSearch?{f:p.f.id,t:p.g.id}:clean();
 if(!state.list&&!fromSearch&&(state.p||state.pair)&&state.p!==p.id){base.f=p.f.id;base.t=p.g.id}
 page({...base,p:p.id},1,origin)
}
function enterField(id,origin){page({f:id},1,origin)}
function enterGroup(f,t,origin){page({f,t},1,origin)}
function row(p){
 return '<button class="row" '+data('paper',p.id)+' '+shortColour(p.f)+'><span class="info"><span class="meta">'+safe(p.s)+'<time>'+human(p.d)+'</time></span><span>'+escTitle(p)+'</span></span><span class="linksCount" aria-label="'+plural(p.links.length,'connection')+'">'+netIcon+p.links.length+'</span></button>'
}
function listing(){
 const rows=[...entries(state)];
 rows.sort(({recent:newest,early:(a,b)=>-newest(a,b),az:(a,b)=>a.t.localeCompare(b.t),subject:(a,b)=>a.s.localeCompare(b.s)||newest(a,b),links:(a,b)=>b.links.length-a.links.length||newest(a,b)})[state.sort]||newest);
 $('filter').value=state.f||'';$('order').value=state.sort||'recent';
 $('count').textContent=plural(rows.length,'finding');
 $('rows').innerHTML=rows.map(row).join('');$('directory').scrollTop=0
}
function breadcrumbs(){
 const f=fields.get(state.f),g=f?.groups.get(state.t),trail=$('trail');
 trail.hidden=!f||!!(state.list&&!g);
 trail.innerHTML=f?'<button data-home>All subjects</button><i>/</i><button '+data('field',f.id)+'>'+safe(f.name)+'</button>'+(g?'<i>/</i><button '+data('topic',g.id)+'>'+safe(g.name)+'</button>':''):''
}
function paperContent(p){
 const sources=[[p.e==='Journal'?'Read paper':p.e==='Preprint'?'Read preprint':'Original source',p.u],...(p.refs||[])];
 const details=(title,body)=>body?'<h3>'+title+'</h3><p>'+safe(body)+'</p>':'';
 let related=p.links.map(({q,note})=>'<button class="related" '+data('paper',q.id)+' '+shortColour(q.f)+'><img src="'+mark(q.s,q.f.colour)+'" alt=""><b>'+safe(q.s)+' · '+human(q.d)+'</b>'+escTitle(q)+'<span>'+safe(note)+'</span></button>').join('');
 return '<div class="byline" '+shortColour(p.f)+'><button '+data('field',p.f.id)+'>'+safe(p.s)+'</button><time>'+human(p.d)+'</time><span>'+safe(p.e)+'</span></div><h2>'+escTitle(p)+'</h2>'+
 '<p class="summary">'+safe(p.b)+'</p><div class="sources">'+sources.map(([lab,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+href(url)+'">'+safe(lab)+'</a>').join('')+'</div>'+
 (related?'<h3>'+plural(p.links.length,'connection')+'</h3><div class="connections">'+related+'</div>':'')+
 details('Why it matters',p.w)+details('What’s still open',p.l)+details('What it could lead to',p.next)+
 '<button class="topicLink" '+data('topic',p.g.id)+' '+data('scope',p.f.id)+'>Explore '+safe(p.g.name)+'</button>'
}
function pairContent(edge){
 const card=p=>'<button '+data('paper',p.id)+' '+shortColour(p.f)+'><b>'+safe(p.s)+' · '+human(p.d)+'</b>'+escTitle(p)+'</button>';
 return '<h2>'+safe(edge.a.name)+' &amp; '+safe(edge.b.name)+'</h2>'+
 edge.matches.map(({p,q,note})=>'<section class="pair">'+card(p)+card(q)+'<p>'+safe(note)+'</p></section>').join('')
}
function connected(f){
 return '<h2>'+safe(f.name)+'</h2><p>Select another subject to compare findings.</p>'+[...f.neighbours].sort((a,b)=>b[1].matches.length-a[1].matches.length).map(([other,edge])=>'<button class="subConnection" '+data('pair',edge.id)+' '+shortColour(other)+'><b>'+safe(other.name)+'</b><small>'+plural(edge.matches.length,'link')+'</small></button>').join('')
}
function panel(){
 const p=papers.get(state.p),edge=bonds.get(state.pair),f=fields.get(state.related);
 const key=state.p||state.pair||state.related||'';
 if(key===lastPanel)return;
 if(!lastPanel)backOneFocus=document.activeElement;
 lastPanel=key;reader.hidden=!key;
 if(!key){reader.innerHTML='';workspace.inert=false;backOneFocus?.focus?.({preventScroll:true});return}
 workspace.inert=innerWidth<=980;
 const title=p?'Finding':edge?'Comparisons':'Linked subjects';
 reader.innerHTML='<div class="bar"><button data-return>'+(history.state?.mapDepth?'Back':'Close')+'</button><span>'+title+'</span><button class="icon" data-dismiss aria-label="Close panel">×</button></div><div class="copy">'+(p?paperContent(p):edge?pairContent(edge):connected(f))+'</div>';
 reader.scrollTop=0;reader.querySelector('button').focus({preventScroll:true})
}
function show(next,dir=0,origin=null){
 const old=state;state=next;
 const key=[state.list,state.f,state.t,state.sort,!state.list&&innerWidth>980?state.p:''].join('|');
 const list=!!state.list;
 $('mapView').setAttribute('aria-pressed',!list);$('listView').setAttribute('aria-pressed',list);
 $('directory').hidden=!list;viewport.hidden=list;document.querySelector('footer').hidden=list;
 breadcrumbs();panel();
 document.title=(papers.get(state.p)?.t||target(state)?.name||'Research map')+' · Science · raafays.com';
 if(lastMap!==key){
  lastMap=key;
  if(list)listing();
  else draw(old.list?0:dir,origin)
 }else if(!list){
  for(const el of layer.querySelectorAll('[data-paper]'))el.classList.toggle('chosen',el.dataset.paper===state.p)
 }
 $('status').textContent=(state.p?papers.get(state.p).t:(target(state)?.name||'Science')+', '+plural(entries(state).length,'finding'))
}
addEventListener('popstate',e=>{const d=e.state?.mapDepth||0;const way=d<historyDepth?-1:1;historyDepth=d;show(parse(),way)});
$('filter').onchange=e=>page({list:'1',sort:state.sort,f:e.target.value});
$('order').onchange=e=>page({...clean(),sort:e.target.value});
$('mapView').onclick=()=>page({f:state.f,t:state.t},-1);
$('listView').onclick=()=>page({...clean(),list:'1'});
function results(){
 const q=norm($('term').value),tokens=q.split(' ').filter(Boolean);
 const test=text=>tokens.every(t=>text.includes(t));
 const items=q?all.filter(p=>test(p.words)):[];
 const fs=q?subjects.filter(f=>test(norm(f.name))):[];
 const gs=q?subjects.flatMap(f=>[...f.groups.values()]).filter(g=>test(norm(g.name+' '+g.f.name))):subjects.flatMap(f=>[...f.groups.values()]).filter(g=>['Superconductivity','Battery life','Dark matter & lensing','Brain interfaces','Storms & wildfires'].includes(g.name));
 const jump=(token,f,name,meta)=>'<button class="jump" '+token+' '+shortColour(f)+'>'+safe(name)+'<span>'+safe(meta)+'</span></button>';
 $('matches').innerHTML=(fs.length?'<h3>Subjects</h3>'+fs.map(f=>jump(data('field',f.id),f,f.name,fieldCounts(f))).join(''):'')+
 (gs.length?'<h3>'+(q?'Topics':'Try a topic')+'</h3>'+gs.map(g=>jump(data('topic',g.id)+' '+data('scope',g.f.id),g.f,g.name,g.f.name)).join(''):'')+
 (q?'<h3>'+(items.length?plural(items.length,'finding'):'No matching findings')+'</h3>'+items.map(row).join(''):'');
 $('matches').scrollTop=0
}
function search(){
 $('term').value='';results();$('finder').showModal();$('term').focus()
}
$('term').oninput=results;$('search').onclick=search;
$('term').onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()};
$('help').onclick=()=>$('about').showModal();
$('example').onclick=()=>{$('about').close();enterGroup('physics',slug('Superconductivity'))};
document.addEventListener('click',e=>{
 const el=e.target.closest('button,[data-pair]');
 if(e.target instanceof HTMLDialogElement){
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
 }
 if(!el)return;
 const d=el.dataset,dialog=el.closest('dialog'),fromSearch=dialog===$('finder');
 if('close' in d){dialog.close();return}
 if(fromSearch&&el.closest('#matches'))dialog.close();
 let origin=null;
 if(el.classList.contains('unit')){
  const b=el.getBoundingClientRect(),r=viewport.getBoundingClientRect();
  origin=[b.left+b.width/2-r.left,b.top+b.height/2-r.top]
 }
 if('home' in d)page(state.list?{list:'1'}:{},-1);
 else if('return' in d)dismiss();
 else if('dismiss' in d)page(clean(),-1,null,true);
 else if(d.field)enterField(d.field,origin);
 else if(d.topic)enterGroup(d.scope||state.f,d.topic,origin);
 else if(d.paper)enterPaper(papers.get(d.paper),origin,fromSearch);
 else if(d.pair)page({...clean(),pair:d.pair});
 else if(d.related)page({...clean(),related:d.related})
});
// Map geometry is laid out in screen pixels. Camera transformations happen
// on a single composited layer, with semantic transitions at level changes.
let W,H,bounds,points=[],camera={x:0,y:0,z:1},active=null,animatingUntil=0,seq=0;
const position=(x,y)=>'left:'+x+'px;top:'+y+'px;';
const unitStyle=(p,f)=>position(p.x,p.y)+'--c:'+f.colour+';';
const centre=()=>({x:W*.5,y:H*.47});
const dotAt=(p,col,r)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+r+'" fill="'+col+'"/>';
function wire(a,b,c1,c2,i,weight=1,id='',bend=.10){
 const dx=b.x-a.x,dy=b.y-a.y,mx=(a.x+b.x)*.5-dy*bend,my=(a.y+b.y)*.5+dx*bend;
 const line='M'+a.x+' '+a.y+' Q'+mx+' '+my+' '+b.x+' '+b.y;
 const tag='edge'+seq+'-'+i;
 const width=.58+Math.min(1.7,Math.sqrt(weight)*.31);
 const grad='<linearGradient id="'+tag+'" gradientUnits="userSpaceOnUse" x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"><stop stop-color="'+c1+'"/><stop offset=".48" stop-color="'+c1+'" stop-opacity=".48"/><stop offset=".52" stop-color="'+c2+'" stop-opacity=".48"/><stop offset="1" stop-color="'+c2+'"/></linearGradient>';
 return grad+'<g class="cable" '+(id?data('pair',id):'')+'><path class="track" d="'+line+'" stroke="url(#'+tag+')" stroke-width="'+width+'"/>'+
 (id&&weight<2?'':'<path d="'+line+'" class="pulse" pathLength="100" stroke="url(#'+tag+')" style="--time:'+(9+i%9)+'s;--delay:-'+(i*5.347%12)+'s"/>')+
 (id?'<path class="hit" d="'+line+'"/>':'')+'</g>'
}
const gridMap=(w,h)=>(w<675&&h>380)||h>w*1.03;
function overview(){
 const portrait=gridMap(W,H),dense=H<435;
 const font=portrait?clamp(W*.036,12.5,17):clamp(Math.min(W/65,H/31),12.5,19);
 const size=portrait?Math.min(W*.225,H*.14,154):Math.min(W*.136,H*.213,194);
 const ypad=portrait?Math.min(20,.017*H):0;
 let html='',wires='',coords=new Map(),index=0;
 for(const f of subjects){
  const gridX=[.171,.5,.829][f.col],gridY=[.096,.338,.58,.822][f.row];
  let x=portrait?gridX:f.x,y=portrait?gridY:f.y;
  if(portrait)y+=f.col===1?.036:0;
  if(!portrait&&H<505)y=y*.93+.004;
  const p={x:x*W,y:ypad+y*(H-ypad*2),field:f.id};
  coords.set(f,p);points.push(p);
  const icon=size*({Physics:1.19,'Computer science':.92,Medicine:1.04,'Earth & climate':.94,Energy:.94,Astronomy:1.06,Maths:1.05}[f.name]||1);
  const limit=portrait?W*.319:Math.min(W*(dense?.225:.197),260);
  html+='<button '+data('field',f.id)+' class="unit field" style="'+unitStyle(p,f)+'--size:'+icon+'px;--font:'+font+'px;--limit:'+limit+'px"><img alt="" draggable="false" src="'+mark(f.name,f.colour)+'"><span class="label"><b>'+safe(f.name)+'</b><small>'+fieldCounts(f)+'</small></span></button>'
 }
 for(const edge of [...bonds.values()].sort((a,b)=>a.matches.length-b.matches.length)){
  const a=coords.get(edge.a),b=coords.get(edge.b),weight=edge.matches.length;
  const delta=Math.hypot((a.x-b.x)/W,(a.y-b.y)/H);
  if(weight===1&&delta>.48||portrait&&delta>.65&&weight<3)continue;
  const k=++index,bend=(k%2?1:-1)*(.10+.045*(k%4));
  wires+=wire(a,b,edge.a.colour,edge.b.colour,k,weight,edge.id,bend)
 }
 return {html,wires}
}
function topicMark(g){
 let lines='',dots='',n=g.items.length;
 for(let j=0;j<n;j++){
  const t=j*2.4+g.name.length,r=8+Math.sqrt((j+1)/n)*10;
  const x=23+r*Math.cos(t),y=23+r*Math.sin(t);
  lines+='<path d="M23 23 L'+x+' '+y+'"/>';
  dots+='<circle cx="'+x+'" cy="'+y+'" r="2.2"/>'
 }
 return '<svg viewBox="0 0 46 46" aria-hidden="true" style="width:39px;height:39px;color:var(--c)"><g opacity=".63" stroke-width="1">'+lines+'</g><g stroke="none" fill="currentColor">'+dots+'<circle cx="23" cy="23" r="4"/></g></svg>'
}
function subgraph(f,g){
 const items=g?g.items:[...f.groups.values()],n=items.length;
 const single=!!g&&W<730,compact=W<730,cols=single?1:2;
 const rows=Math.ceil(n/cols);
 const mid=centre(),colour=f.colour;
 const cw=single?Math.min(W-58,480):compact?Math.min(W*.44,212):Math.min(W*(g?.331:.278),g?372:312);
 const halfgap=(W-2*cw)/4;
 const minRow=single?(cw<297?149:133):g?(cw<320?159:143):compact?107:105;
 const mobileField=compact&&!g;
 const area=Math.max(rows*minRow,mobileField?H-57:H*(n<5?.8:.92));
 const yBase=mobileField?area/2+6:Math.max(H/2,area/2+10);
 let html='',wires='';
 bounds.h=mobileField?Math.max(H,area+57):Math.max(H,yBase+area/2+14);
 if(!compact){
  const small=W<904;
  html='<div class="unit hub" style="'+unitStyle(mid,f)+'width:'+Math.min(halfgap*1.64,253)+'px">'+
  '<img alt="" src="'+mark(f.name,f.colour)+'" draggable="false"><b style="font-size:'+(small?16:21)+'px">'+safe((g||f).name)+'</b><small>'+fieldCounts(g||f)+'</small>'+
  (!g&&f.neighbours.size?'<button '+data('related',f.id)+'>Linked subjects</button>':'')+'</div>'
 }else if(!g&&f.neighbours.size){
  html+='<button class="unit relatedFields" style="'+position(W*.5,bounds.h-25)+'" '+data('related',f.id)+'>Linked subjects</button>'
 }
 items.forEach((v,i)=>{
  const left=i%2===0,side=left?-1:1;
  const count=single?n:left?rows:Math.floor(n/2);
  const j=Math.floor(i/cols);
  const u=(j+.5)/count;
  let y=yBase+area*(u-.5),x=single?W/2+11:W/2+side*(compact?W*.243:W*.305+Math.sin(Math.PI*u)*W*.018);
  
  const p={x,y};const pos=unitStyle(p,f)+'width:'+cw+'px;';
  if(g){
   p.paper=v.id;
   const source=safe(v.e.length>16?'Source':v.e);
   html+='<button class="unit finding'+(v.id===state.p?' chosen':'')+'" '+data('paper',v.id)+' style="'+pos+'"><small>'+human(v.d)+'<span>'+netIcon+v.links.length+'</span></small><b>'+escTitle(v)+'</b><span class="extra">'+source+' · '+safe(v.s)+'</span></button>'
  }else{
   p.topic=v.id;
   html+='<button class="unit topic" '+data('topic',v.id)+' style="'+pos+'">'+topicMark(v)+'<span><b>'+safe(v.name)+'</b><small>'+fieldCounts(v)+'</small></span></button>'
  }
  points.push(p);
  const end={x:single?x-cw/2:x-side*cw/2,y};
  if(single||compact){
   const spine=single?end.x-16:W/2;
   wires+='<path d="M'+spine+' '+(yBase-area/2+area/rows/2)+' V'+y+' H'+end.x+'" stroke="'+colour+'" stroke-width=".9" opacity=".35"/>'+dotAt({x:spine,y},colour,3)
  }else{
   const from={x:mid.x+side*Math.min(W*.055,72),y:mid.y-(g?26:42)};
   wires+=wire(from,end,colour,colour,i,1,'',side*(u-.5)*.49)+dotAt(end,colour,3.8)+dotAt(from,colour,2.4)
  }
 });
 return {html,wires}
}
// The selected paper becomes the hub. Only reviewed connections are drawn.
function focusGraph(p){
 const colour=p.f.colour,n=p.links.length;
 const wide=W>=730,cardWidth=Math.min(W*.431,375);
 const x=wide?W*.232:W*.244,cy=H/2;
 let html='<div class="unit focusHub" style="'+position(x,cy)+'width:'+Math.min(W*.39,345)+'px;--c:'+colour+'"><img src="'+mark(p.s,colour)+'" alt=""><small>'+safe(p.s)+'</small><b>'+escTitle(p)+'</b><button data-dismiss>Back to topic</button></div>';
 let wires='';
 const area=Math.max(Math.min(.92*H,n*215),n*(W<730?168:145));
 bounds.h=Math.max(H,area+12);
 p.links.forEach(({q,note},i)=>{
  const u=(i+.5)/n,y=bounds.h/2+area*(u-.5);
  const a={x:x+Math.min(W*.205,185),y:cy};
  const b={x:W*.747,y,paper:q.id};
  const end={x:b.x-cardWidth/2,y};
  points.push(b);wires+=wire(a,end,colour,q.f.colour,i,3,'',.28*(u-.5))+dotAt(end,q.f.colour,4)+(i===0?dotAt(a,colour,3.8):'');
  html+='<button class="unit finding connectedNode" '+data('paper',q.id)+' style="'+unitStyle(b,q.f)+'width:'+cardWidth+'px"><small>'+safe(q.s)+'</small><b>'+escTitle(q)+'</b><span class="extra">'+human(q.d)+'</span></button>'
 });
 return {html,wires}
}
function draw(dir=0,origin=null){
 W=viewport.clientWidth;H=viewport.clientHeight;
 if(!W||!H)return;
 const f=fields.get(state.f),g=f?.groups.get(state.t);
 bounds={w:W,h:H};seq++;points=[];active=null;$('tooltip').hidden=true;
 const selected=papers.get(state.p),focus=innerWidth>980&&selected?.links.length?selected:null;
 const {html,wires}=focus?focusGraph(focus):f?subgraph(f,g):overview();
 const prev=layer.firstElementChild,next=document.createElement('div');
 next.className='stage';next.style.height=bounds.h+'px';
 next.innerHTML='<svg class="wires" aria-hidden="true" width="'+W+'" height="'+bounds.h+'">'+wires+'</svg>'+html;
 const cx=W/2,cy=H/2,[ox,oy]=origin||[cx,cy];
 let ghost;
 if(prev&&dir&&!motion.matches){
  ghost=prev;ghost.style.transform=layer.style.transform;ghost.style.pointerEvents='none';ghost.inert=true;ghost.setAttribute('aria-hidden','true');
  ghost.style.transformOrigin='0 0';viewport.insertBefore(ghost,layer)
 }
 layer.replaceChildren(next);fit();
 if(ghost){
  const factor=dir>0?1.9:.6;
  ghost.animate([{opacity:1,transform:ghost.style.transform},{opacity:0,transform:'translate('+cx+'px,'+cy+'px) scale('+factor+') translate('+(-ox)+'px,'+(-oy)+'px) '+ghost.style.transform}],{duration:380,easing:'cubic-bezier(.21,.6,.23,1)',fill:'forwards'}).finished.then(()=>ghost.remove());
  next.style.transformOrigin='50% 50%';
  next.animate([{opacity:0,transform:'translate('+(ox-cx)+'px,'+(oy-cy)+'px) scale('+(dir>0?.48:1.34)+')'},{opacity:1,transform:'none'}],{duration:460,easing:'cubic-bezier(.17,.8,.24,1)'});
 }
 const stats=focus?[plural(focus.links.length,'connection')]:g?[fieldCounts(g),plural(g.items.reduce((n,p)=>n+p.links.length,0)-[...comparisons].filter(([a,b])=>papers.get(a)?.g===g&&papers.get(b)?.g===g).length,'link')]:f?[plural(f.groups.size,'topic'),fieldCounts(f)]:[plural(subjects.length,'subject'),plural(all.length,'finding')];
 $('stats').innerHTML=stats.join('<i></i>');
 $('hint').textContent=focus?'Select a connected finding':(bounds.h>H+30?'Drag to see more':coarse.matches?'Pinch to zoom':'Scroll to zoom')+'　·　'+(g?'Select a finding':f?'Select a topic':'Select a subject');
 $('hint').hidden=W<850;
 $('out').disabled=!f&&camera.z<=.73;
}
function paint(){
 const {z}=camera,dx=W-bounds.w*z,dy=H-bounds.h*z;
 const mx=W*.23,my=H*.21;
 camera.x=clamp(camera.x,Math.min(0,dx)-mx,Math.max(0,dx)+mx);
 camera.y=clamp(camera.y,Math.min(0,dy)-my,Math.max(0,dy)+my);
 layer.style.transform='translate3d('+camera.x+'px,'+camera.y+'px,0) scale('+z+')';
 layer.classList.toggle('enlarged',z>1.19);
 $('stars').style.backgroundPosition=camera.x*.35+'px '+camera.y*.35+'px';
 $('out').disabled=!state.f&&z<=.73;
}
function fit(){camera={x:0,y:0,z:1};paint()}
function nearest(x,y){
 let best,score=Infinity;
 for(const p of points){
  const d=Math.hypot(p.x*camera.z+camera.x-x,p.y*camera.z+camera.y-y);
  if(d<score){best=p;score=d}
 }
 return best
}
function zoom(factor,x,y,step=false){
 if(!points.length||state.list)return;
 const now=performance.now();
 if(now<animatingUntil)return;
 const c=camera,z=clamp(c.z*factor,state.f?.63:.72,2.1);
 if((factor>1&&z>=1.64)||(factor<1&&state.f&&z<=.74)){
  animatingUntil=now+470;
  if(factor<1){up();return}
  const p=nearest(x,y),o=[p.x*c.z+c.x,p.y*c.z+c.y];
  if(p.field)enterField(p.field,o);
  else if(p.topic)enterGroup(state.f,p.topic,o);
  else if(p.paper)enterPaper(papers.get(p.paper),o);
  return
 }
 if(step&&!motion.matches){
  const old=layer.style.transform;
  camera={x:x+(c.x-x)*z/c.z,y:y+(c.y-y)*z/c.z,z};paint();
  layer.animate([{transform:old},{transform:layer.style.transform}],{duration:190,easing:'ease-out'})
 }else{camera={x:x+(c.x-x)*z/c.z,y:y+(c.y-y)*z/c.z,z};paint()}
}
function adjust(direction){
 const p=active||nearest(W*.5,H*.5);
 if(!p)return;
 zoom(direction>0?1.34:1/1.36,p.x*camera.z+camera.x,p.y*camera.z+camera.y,true)
}
$('fit').onclick=fit;$('in').onclick=()=>adjust(1);$('out').onclick=()=>adjust(-1);
let timer=0;
new ResizeObserver(()=>{
 if(!viewport.offsetWidth||state.list)return;
 if(viewport.offsetWidth===W&&viewport.offsetHeight===H)return;
 clearTimeout(timer);timer=setTimeout(()=>draw(),36)
}).observe(viewport);
function resize(){workspace.classList.toggle('narrow',workspace.clientWidth<850);workspace.inert=innerWidth<=980&&!reader.hidden}
new ResizeObserver(resize).observe(workspace);
function light(id,edge){
 const group=layer.firstElementChild;if(!group)return;
 group.classList.toggle('focused',!!(id||edge));
 for(const el of group.querySelectorAll('.cable[data-pair]'))el.classList.toggle('lit',edge?el.dataset.pair===edge:el.dataset.pair.split('~').includes(id));
 for(const el of group.querySelectorAll('.field'))el.classList.toggle('lit',!!edge&&edge.split('~').includes(el.dataset.field))
}
let hover=null;
function hoverAt(e){
 const el=e.target.closest('.unit, .cable[data-pair]');
 if(hover!==el){
  hover=el;active=null;
  if(el?.classList.contains('unit'))active=points.find(p=>p.field&&p.field===el.dataset.field||p.topic&&p.topic===el.dataset.topic||p.paper&&p.paper===el.dataset.paper);
  light(el?.dataset.field,el?.dataset.pair)
 }
 const tip=$('tooltip'),edge=bonds.get(el?.dataset.pair);
 tip.hidden=!edge;
 if(edge){
  tip.textContent=edge.a.name+' × '+edge.b.name+' · '+plural(edge.matches.length,'link');
  const r=viewport.getBoundingClientRect();
  tip.style.left=clamp(e.clientX-r.left+14,6,W-tip.offsetWidth-6)+'px';tip.style.top=clamp(e.clientY-r.top+16,6,H-tip.offsetHeight-6)+'px'
 }
}
viewport.addEventListener('pointerleave',()=>{active=null;hover=null;$('tooltip').hidden=true;light()});
viewport.addEventListener('wheel',e=>{
 e.preventDefault();const r=viewport.getBoundingClientRect();
 if(bounds.h>H+30&&!e.ctrlKey&&!e.metaKey&&camera.z===1&&((e.deltaY>0&&camera.y>H-bounds.h)||(e.deltaY<0&&camera.y<0))){
  camera.y=clamp(camera.y-e.deltaY,H-bounds.h,0);paint();return
 }
 const delta=e.deltaY*(e.deltaMode===1?20:1)*(e.ctrlKey?.009:.0025);
 zoom(Math.exp(clamp(-delta,-.33,.33)),e.clientX-r.left,e.clientY-r.top)
},{passive:false});
const hands=new Map();
let moved=false,startX=0,startY=0;
function span(){
 const [a,b]=hands.values();
 return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:a
}
function xy(e){const r=viewport.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
viewport.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 if(hands.size===0){moved=false;startX=e.clientX;startY=e.clientY}
 hands.set(e.pointerId,xy(e));
 if(hands.size>1)moved=true;
 if(e.target.setPointerCapture)e.target.setPointerCapture(e.pointerId)
});
viewport.addEventListener('pointermove',e=>{
 if(!hands.has(e.pointerId)){if(e.pointerType==='mouse')hoverAt(e);return}
 const a=span();hands.set(e.pointerId,xy(e));const b=span();
 if(Math.hypot(e.clientX-startX,e.clientY-startY)>5)moved=true;
 if(!moved)return;
 $('tooltip').hidden=true;viewport.style.cursor='grabbing';
 camera.x+=b.x-a.x;camera.y+=b.y-a.y;
 if(a.d>0&&b.d)zoom(b.d/a.d,b.x,b.y);else paint()
});
function release(e){
 hands.delete(e.pointerId);
 if(!hands.size){viewport.style.cursor='';if(moved)light()}
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,release);
viewport.addEventListener('click',e=>{if(moved&&e.detail){e.preventDefault();e.stopPropagation()}},true);
viewport.addEventListener('focusin',e=>{
 if(!e.target.matches('.unit:focus-visible'))return;
 const b=e.target.getBoundingClientRect(),r=viewport.getBoundingClientRect();
 if(b.top<r.top||b.bottom>r.bottom||b.left<0||b.right>r.right){
  camera.y+=H/2+r.top-b.top-b.height/2;camera.x+=W/2-b.left-b.width/2;paint()
 }
});
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.matches('input,select'))return;
 if(e.key==='Escape'){up();return}
 if(e.key==='/'){e.preventDefault();search();return}
 if(state.list||!reader.hidden)return;
 if(['+','=','-','0','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();
 switch(e.key){
  case '+':case '=':adjust(1);break;
  case '-':adjust(-1);break;
  case '0':fit();break;
  case 'ArrowLeft':camera.x+=64;paint();break;
  case 'ArrowRight':camera.x-=64;paint();break;
  case 'ArrowUp':camera.y+=64;paint();break;
  case 'ArrowDown':camera.y-=64;paint();break;
 }
});
show(parse());
})();
