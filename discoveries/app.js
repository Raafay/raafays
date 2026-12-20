const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('nav button')], all=studies.slice(0,-1);
let view=0;
function options(id,title,values){$(id).innerHTML='<option value="">'+title+'</option>'+[...new Set(values)].sort().map(x=>'<option>'+x+'</option>').join('')}
options('field','All fields',all.flatMap(s=>s.tags));options('statusFilter','All results',all.map(s=>s.status));
function selection(){return view===2?studies.slice(-1):all.filter(s=>(!$('field').value||s.tags.includes($('field').value))&&(!$('statusFilter').value||s.status===$('statusFilter').value)&&Object.values(s).join(' ').toLowerCase().includes($('q').value.toLowerCase().trim()))}
const tag=s=>'<div class="meta">'+s.year+' · '+s.name+'</div><small>'+s.tags.join(' / ')+'</small>';
const src=s=>'<a href="'+s.source+'" target="_blank" rel="noopener">Read source ↗</a>';
function render(){
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===view));
 document.querySelector('.tools').hidden=view!==1;
 $('scope').hidden=view!==1;
 $('save').hidden=view===0;
 if(view===0){$('body').innerHTML=weekly();return}
 const rows=selection().sort((a,b)=>b.year-a.year);
 $('count').textContent=rows.length+' of '+all.length+' examples';
 $('body').innerHTML='<div class="list">'+(rows.map(s=>'<article>'+tag(s)+'<h2>'+s.title+'</h2><p><span class="badge">'+s.status+'</span></p><p>'+s.what+'</p><p>'+s.why+'</p>'+src(s)+(view===2?' · <a href="https://www.nature.com/articles/d41586-026-04116-6" target="_blank" rel="noopener">Coverage in Nature ↗</a>':'')+'</article>').join('')||'No matches. Try resetting the filters.')+'</div>';
}
tabs.forEach((t,i)=>t.onclick=()=>{view=i;render()});
for(const id of ['field','statusFilter','q'])$(id).oninput=render;
$('reset').onclick=()=>{for(const id of ['field','statusFilter','q'])$(id).value='';render()};
$('save').onclick=()=>{const keys=['year','name','tags','status','title','what','why','source'],file=[keys,...selection().map(s=>keys.map(k=>s[k]))].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));a.download='selected-research.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
render();