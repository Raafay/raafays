const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('nav button')], all=studies.slice(0,-1);
let view=-1,chosen=3,year=2026,timer=null;
const mobile=matchMedia('(max-width:600px)');
const coords=[[63,30],[170,85],[60,146],[287,30],[274,130],[180,197],[287,232],[280,313],[67,241],[155,330],[160,454],[272,407],[56,401],[62,519],[163,548],[286,555],[281,487],[64,324]];
const palette=['#f4bf82','#9be8d1','#cab8ff','#89ccff'];
function options(id,title,values){$(id).innerHTML='<option value="">'+title+'</option>'+[...new Set(values)].sort().map(x=>'<option>'+x+'</option>').join('')}
options('field','All fields',all.flatMap(s=>s.tags));options('statusFilter','All results',all.map(s=>s.status));
function selection(){return view===3?studies.slice(-1):all.filter(s=>s.year<=year&&(!$('field').value||s.tags.includes($('field').value))&&(!$('statusFilter').value||s.status===$('statusFilter').value)&&Object.values(s).join(' ').toLowerCase().includes($('q').value.toLowerCase().trim()))}
const tag=s=>'<div class="meta">'+s.year+' · '+s.name+'</div><small>'+s.tags.join(' / ')+'</small>';
const src=s=>'<a href="'+s.source+'" target="_blank" rel="noopener">Read source ↗</a>';
function detail(s,lines){return '<article class="detail" id="detail">'+tag(s)+'<h2>'+s.title+'</h2><span class="badge">'+s.status+'</span><p>'+s.what+'</p><p><b>Why it matters</b> '+s.why+'</p>'+src(s)+(view===3?'<p>Track separately from confirmed corrections. The count refers to the initial report.</p><a href="https://www.nature.com/articles/d41586-026-04116-6" target="_blank" rel="noopener">Coverage in Nature ↗</a>':'<h3>Connections in view</h3>'+(lines.filter(([a,b])=>a===s.id||b===s.id).map(([a,b,d,why])=>{let other=studies[a===s.id?b:a];return '<button class="link" data-id="'+other.id+'"><b>'+other.name+' ↗</b> · '+(d?'Lineage':'Related')+'<span>'+why+'</span></button>'}).join('')||'<small>No linked reports in this selection.</small>'))+'</article>'}
function map(rows){
 const ids=rows.map(s=>s.id),lines=edges.filter(([a,b])=>ids.includes(a)&&ids.includes(b));
 const pos=i=>mobile.matches?coords[i]:[studies[i].x,studies[i].y],W=mobile.matches?360:900,H=mobile.matches?595:610;
 const paths=lines.map(([a,b,d])=>{let [x,y]=pos(a),[u,v]=pos(b),lit=a===chosen||b===chosen;return '<path d="M'+x+' '+y+' Q'+((x+u)/2+(v-y)*.13)+' '+((y+v)/2+(x-u)*.13)+' '+u+' '+v+'" stroke="'+(d?'#91e3cb':'#b2cbe3')+'" stroke-width="'+(lit?2:1.3)+'" opacity="'+(lit?.95:d?.58:.31)+'" '+(d?'':'stroke-dasharray="4 5"')+'/>'}).join('');
 const dots=rows.map(s=>{let [x,y]=pos(s.id);return '<button data-id="'+s.id+'" aria-pressed="'+(chosen===s.id)+'" class="star '+(s.id===chosen?'on':'')+'" style="left:'+x/W*100+'%;top:'+y/H*100+'%;--c:'+palette[s.id<4?0:s.id<8?1:s.id<14?2:3]+'"><i></i>'+s.name+'</button>'}).join('');
 return '<div class="split"><div class="sky"><div class="legend"><span class="key">Builds on</span><span class="key dash">Related work</span><span>'+lines.length+' links</span></div><div class="window"><div class="space"><svg aria-hidden="true" fill="none" viewBox="0 0 '+W+' '+H+'">'+paths+'</svg>'+dots+'</div></div><div class="time"><div class="row"><button id="play">'+(timer?'Pause':'Play')+'</button><small>2010</small><input id="year" type="range" aria-label="Include reports through year" min="2010" max="2026" value="'+year+'"><b>'+year+'</b></div><small>Drag through time · Select a dot to read the research</small></div></div>'+(rows.length?detail(studies[chosen],lines):'<div class="detail">No matches through '+year+'. Try a later year or reset the filters.</div>')+'</div>'
}
function trends(rows){
 const years=Array.from({length:year-2009},(_,i)=>2010+i),nums=years.map(y=>rows.filter(s=>s.year===y).length);
 return '<div class="panel"><h2>Reports by year</h2><p>Selected research only. Empty years indicate gaps in this collection.</p><div class="chart">'+years.map((y,i)=>'<div class="bar" title="'+y+'">'+nums[i]+'<i style="height:'+nums[i]*145/Math.max(1,...nums)+'px"></i>’'+String(y).slice(2)+'</div>').join('')+'</div><h3>'+rows.length+' reports · '+new Set(rows.flatMap(s=>s.tags)).size+' fields</h3><p>Each report counts once above. Choose a field to see every report tagged with it.</p><br><div class="row">'+[...new Set(rows.flatMap(s=>s.tags))].sort().map(t=>'<button class="pill" data-field="'+t+'">'+t+' · '+rows.filter(s=>s.tags.includes(t)).length+'</button>').join('')+'</div></div>'
}
function render(){
 let rows=selection().sort((a,b)=>b.year-a.year);
 if(rows.length&&!rows.some(s=>s.id===chosen))chosen=rows[0].id;
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i-1===view));
 document.querySelector('.tools').hidden=view===3||view===-1; $("save").hidden=view===-1;
 $('count').textContent=rows.length+' of '+all.length+' reports · through '+year;
 $('body').innerHTML=view===-1?weekly():view===0?map(rows):view===3?'<div class="panel">'+detail(rows[0],[])+'</div>':view===2?trends(rows):'<div class="list">'+(rows.map(s=>'<article>'+tag(s)+'<h2>'+s.title+'</h2><p>'+s.what+'</p><button data-id="'+s.id+'">Explore on map ↗</button> · '+src(s)+'</article>').join('')||'No matches. Try resetting the filters.')+'</div>';
 if(!view){
 $('play').onclick=()=>{if(timer)stop();else{if(year===2026)year=2010;timer=setInterval(()=>{year++;if(year>=2026)stop();render()},850)}render()};
 $('year').oninput=e=>{stop();year=+e.target.value;$('count').textContent=selection().length+' of '+all.length+' reports · through '+year;document.querySelector('.time b').textContent=year;let temp=document.createElement('div');let rows=selection();if(rows.length&&!rows.some(s=>s.id===chosen))chosen=rows[rows.length-1].id;temp.innerHTML=map(rows);for(let k of ['.window','.legend','.split > :last-child'])document.querySelector(k).replaceWith(temp.querySelector(k));$('play').textContent='Play'};
 }
}
function stop(){clearInterval(timer);timer=null}
tabs.forEach((t,i)=>t.onclick=()=>{stop();view=i-1;render()});
$('body').onclick=e=>{let b=e.target.closest('[data-id],[data-field]');if(!b)return;stop();if(b.dataset.field){$('field').value=b.dataset.field;render();return}let fromList=view===1;chosen=+b.dataset.id;view=0;render();let target=document.querySelector('.on');target.focus({preventScroll:true});if(innerWidth<=960)$('detail').scrollIntoView({block:'nearest'});else if(fromList)$('body').scrollIntoView({block:'nearest'})};
for(const id of ['field','statusFilter','q'])$(id).oninput=()=>{stop();render()};
$('reset').onclick=()=>{stop();year=2026;chosen=3;for(const id of ['field','statusFilter','q'])$(id).value='';render()};
mobile.onchange=render;
$('save').onclick=()=>{const keys=['year','name','tags','status','title','what','why','source'],file=[keys,...selection().map(s=>keys.map(k=>s[k]))].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));a.download='research-'+year+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
render();
