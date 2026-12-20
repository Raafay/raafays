const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('nav button')], all=studies.slice(0,-1);
let view=location.hash==='#research'?3:0;
function options(id,title,values){$(id).innerHTML='<option value="">'+title+'</option>'+[...new Set(values)].sort().map(x=>'<option>'+x+'</option>').join('')}
options('field','All fields',all.flatMap(s=>s.tags));options('statusFilter','All results',all.map(s=>s.status));
function selection(){return view===2?studies.slice(-1):all.filter(s=>(!$('field').value||s.tags.includes($('field').value))&&(!$('statusFilter').value||s.status===$('statusFilter').value)&&Object.values(s).join(' ').toLowerCase().includes($('q').value.toLowerCase().trim()))}
const tag=s=>'<div class="meta">'+s.year+' · '+s.name+'</div><small>'+s.tags.join(' / ')+'</small>';
const src=s=>'<a href="'+s.source+'" target="_blank" rel="noopener">Read source ↗</a>';
function render(){
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===view));
 document.querySelector('.tools').hidden=view!==1;
 $('scope').hidden=view!==1;
 $('save').hidden=view===0||view===3;
 if(view===3){publicationTrends();return}
 if(view===0){$('body').innerHTML=weekly();return}
 const rows=selection().sort((a,b)=>b.year-a.year);
 $('count').textContent=rows.length+' of '+all.length+' examples';
 $('body').innerHTML='<div class="list">'+(rows.map(s=>'<article>'+tag(s)+'<h2>'+s.title+'</h2><p><span class="badge">'+s.status+'</span></p><p>'+s.what+'</p><p>'+s.why+'</p>'+src(s)+(view===2?' · <a href="https://www.nature.com/articles/d41586-026-04116-6" target="_blank" rel="noopener">Coverage in Nature ↗</a>':'')+'</article>').join('')||'No matches. Try resetting the filters.')+'</div>';
}
tabs.forEach((t,i)=>t.onclick=()=>{view=i;history.replaceState(null,'',i===3?'#research':location.pathname);render()});
for(const id of ['field','statusFilter','q'])$(id).oninput=render;
$('reset').onclick=()=>{for(const id of ['field','statusFilter','q'])$(id).value='';render()};
$('save').onclick=()=>{const keys=['year','name','tags','status','title','what','why','source'],file=[keys,...selection().map(s=>keys.map(k=>s[k]))].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));a.download='selected-research.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
const fmt=n=>n.toLocaleString('en-GB');
function showGrowth(dataset){
 const {annual,months,through}=dataset;
 const years=Object.keys(annual).map(Number).slice(1), latest=years.at(-1);
 const names=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const pct=(a,b)=>100*(a/b-1);
 const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+'%';
 const block=$('growth');
 block.innerHTML=`
  <div class="meta">Crossref · Matched to ${through}</div>
  <h3>Publication growth</h3>
  <div class="gcontrols">
   <div class="switch"><button id="annual">Yearly</button><button id="monthly">Monthly</button></div>
   <select id="gyear" aria-label="Year to compare" hidden>${[...years].reverse().map(y=>'<option>'+y+'</option>').join('')}</select>
  </div>
  <p id="gintro"></p>
  <div id="gbars"></div>
  <div id="gdetail" aria-live="polite"></div>
  <p id="gnote"></p>
  <details><summary>What counts towards growth?</summary>
  <p>Each year includes journal articles dated 1 January to 19 December and first registered with Crossref by 19 December of that same year. The 2020 comparison uses 2019 as its baseline. Later registrations are excluded here, so the counts differ from the full index below.</p>
  <p>Months use the same annual registration cutoff and are grouped by publication date. December covers days 1–19 in both years. Dates recorded with limited precision can cluster at the start of a month or year. Registration speeds, coverage and later metadata corrections can affect comparisons. Growth in publication records does not establish a change in discoveries or AI use.</p>
  <a id="growthcsv" download="crossref-matched-growth.csv">Download comparison ↓ CSV</a> · <a id="gquery" target="_blank" rel="noopener">Check selected count ↗</a>
  </details>`;
 const points=(year)=>year?months[year].map((a,i)=>({label:names[i]+(i===11?'*':''),y:year,m:i+1,a,b:months[year-1][i]})):years.map(y=>({label:y,y,m:0,a:annual[y],b:annual[y-1]}));
 const records=[...points(),...years.flatMap(points)];
 $('growthcsv').href='data:text/csv;charset=utf-8,'+encodeURIComponent('year,month,registration_cutoff,articles,prior_year_articles,change_percent\n'+records.map(({y,m,a,b})=>[y,m||'annual',y+'-12-19',a,b,pct(a,b).toFixed(2)].join(',')).join('\n'));
 function draw(monthly){
  const y=+$('gyear').value,rows=points(monthly?y:0);
  $('annual').setAttribute('aria-pressed',!monthly);
  $('monthly').setAttribute('aria-pressed',monthly);
  $('gyear').hidden=!monthly;
  $('gintro').textContent=monthly?'Each month of '+y+' compared with the same month in '+(y-1)+'.':'Year-on-year change in articles published and registered by 19 December each year.';
  $('gnote').textContent=monthly?'* December covers 1–19 only. Each year uses a 19 December registration cutoff.':'Select a row to see both counts. The bars show percentage change.';
  const rates=rows.map(p=>pct(p.a,p.b)),low=Math.min(0,...rates),high=Math.max(0,...rates),width=high-low||1,zero=-100*low/width;
  $('gbars').innerHTML='<div class="grow labels"><span>'+(monthly?'Month':'Year')+'</span><span></span><span>Articles</span><span>Change</span></div>'+rows.map((p,i)=>{
   const r=rates[i],left=100*(Math.min(0,r)-low)/width;
   return '<button class="grow" aria-label="'+p.label+', '+fmt(p.a)+' articles, '+signed(r)+' year on year"><span>'+p.label+'</span><span class="gtrack"><i style="left:'+left+'%;width:'+100*Math.abs(r)/width+'%;background:'+(r<0?'#ae4e32':'#217765')+'"></i><em style="left:'+zero+'%"></em></span><span>'+fmt(p.a)+'</span><b>'+signed(r)+'</b></button>'
  }).join('');
  const buttons=[...$('gbars').querySelectorAll('button')];
  function select(i){
   const {a,b,m,y}=rows[i],delta=a-b;
   buttons.forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i));
   const prefix=m?(m===12?'1–19 Dec ':names[m-1]+' '):'';
   $('gdetail').textContent=prefix+(y-1)+' → '+prefix+y+' · '+fmt(b)+' → '+fmt(a)+' ('+(delta>0?'+':'')+fmt(delta)+')';
   const month=String(m||1).padStart(2,'0'),last=m&&m<12?month+'-'+new Date(Date.UTC(y,m,0)).getUTCDate():'12-19';
   $('gquery').href='https://api.crossref.org/works?rows=0&filter=type:journal-article,from-pub-date:'+y+'-'+month+'-01,until-pub-date:'+y+'-'+last+',until-created-date:'+y+'-12-19';
  }
  buttons.forEach((btn,i)=>btn.onclick=()=>select(i));select(monthly?10:rows.length-1);
 }
 $('annual').onclick=()=>draw(false);$('monthly').onclick=()=>draw(true);$('gyear').onchange=()=>draw(true);draw(false);
}
let snapshot;
async function publicationTrends(){
 const root=$('body');
 root.innerHTML='<p role="status">Loading Crossref publication counts…</p>';
 try{
  if(!snapshot){
   const res=await fetch('counts.json',{cache:'no-cache'});
   if(!res.ok)throw Error();
   snapshot=await res.json();
  }
  if(view!==3)return;
  const {years,date,url}=snapshot, end=+date.slice(0,4),yearList=Object.keys(years).map(Number),start=Math.min(...yearList);
  const sum=(a,b)=>yearList.filter(y=>y>=a&&y<=b).reduce((s,y)=>s+years[y],0);
  const asOf=new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{dateStyle:'long',timeZone:'UTC'});
  root.innerHTML=`<section class="history"><div class="panel" id="growth"></div>
   <div class="meta">All disciplines · Crossref · ${asOf}</div>
   <h2>${fmt(sum(start,end))} journal article records</h2>
   <p>Includes research with and without AI. One article can describe many findings, and several articles can cover the same discovery. Changes in indexing also affect the totals.</p>
   <div class="panel"><h3>Articles by decade</h3>
   <div class="row"><label>From <select id="era">${[start,1800,1900,1950,2000].map(y=>'<option>'+y+'</option>').join('')}</select></label>
   <label>To <select id="until">${[1799,1899,1949,1999,end].map(y=>'<option '+(y===end?'selected':'')+'>'+y+'</option>').join('')}</select></label></div>
   <div id="bars"></div><div class="row"><button id="earlier" aria-label="Earlier decade">←</button><strong id="period" aria-live="polite"></strong><button id="later" aria-label="Later decade">→</button></div><div id="breakdown"></div>
   <p>Choose a bar for yearly figures. Stripes mark partial decades. Early coverage is sparse. Missing years have no returned count.</p></div>
   <div class="panel"><h3>Full index since 2020 · ${fmt(sum(2020,end))} records</h3><p>Includes later registrations. Select a year to browse papers. ${end} is incomplete and recent publications can take time to appear.</p>
   <div id="recent"></div></div>
   <div class="row"><a id="download">Annual counts ↓ CSV</a><a id="source" target="_blank" rel="noopener">Crossref query ↗</a></div>
   <div class="panel" id="papers"><h3>Browse papers since 2020</h3><p>The charts include all matching records. The reading list below is a sample. Search the wider index by title, subject or author.</p>
   <form id="find" class="row"><select id="py" aria-label="Publication year"><option value="">All years since 2020</option>${yearList.filter(y=>y>=2020).reverse().map(y=>'<option>'+y+'</option>').join('')}</select><input type="search" id="terms" aria-label="Paper title, topic or author" placeholder="Try superconductivity"><button class="pill">Search</button><button type="button" class="pill" id="clearSearch">Reset</button></form>
   <p id="matches" role="status"></p><div id="papersList"></div><button id="more" class="pill" hidden>Load more</button></div></section>`;
  showGrowth({"through":"19 December 2026","annual":{"2019":3662057,"2020":4078518,"2021":4468739,"2022":4633978,"2023":4768668,"2024":5285498,"2025":5942977,"2026":6785133},"months":{"2019":[657660,247343,292037,281021,277843,304577,285619,254443,284547,295427,279670,201870],"2020":[768160,272669,309641,303501,295495,349983,318627,287702,329269,319815,299369,224287],"2021":[849016,305109,367982,341008,339406,380605,336414,312065,347734,343165,315700,230535],"2022":[860143,312222,371309,344237,344123,423389,342623,331651,369798,347106,334851,252526],"2023":[827000,325786,396840,356694,362341,441226,351100,341599,377377,379097,354959,254649],"2024":[904623,350276,419718,410322,407169,475762,401514,376101,416066,433071,388533,302343],"2025":[995334,385909,458124,464736,457969,529683,473430,407302,478860,485031,443996,362603],"2026":[1077163,435155,538305,520106,518173,635456,540875,477431,556760,556251,500149,429309]}});
  $('source').href=url;
  $('download').download='crossref-'+date+'.csv';
  $('download').href='data:text/csv;charset=utf-8,'+encodeURIComponent('year,journal_article_records,as_of\n'+Array.from({length:end-start+1},(_,i)=>[i+start,years[i+start]??'',date].join(',')).join('\n'));
  function chart(){
   const lo=+$('era').value, hi=+$('until').value, groups=[];
   for(let d=lo-lo%10;d<=hi;d+=10){
    const a=Math.max(d,lo),b=Math.min(d+9,hi);
    groups.push({a,b,n:sum(a,b),partial:b-a<9||b===end});
   }
   const max=Math.max(...groups.map(g=>g.n)),tick=Math.ceil(groups.length/6);
   $('bars').innerHTML='<small>'+fmt(max)+' maximum</small><div class="columns">'+groups.map(({a,b,n,partial},i)=>'<button aria-label="'+a+'–'+b+' · '+fmt(n)+'" title="'+a+'–'+b+' · '+fmt(n)+'" class="'+(partial?'stripe':'')+'"><i style="height:'+100*n/max+'%"></i>'+(!(i%tick)&&i<groups.length-1?'<small>'+a+'</small>':'')+'</button>').join('')+'</div><small class="end">'+hi+'</small>';
   const buttons=[...$('bars').querySelectorAll('button')];
   function show(i){
    const g=groups[i];buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    $('period').textContent=g.a+'–'+g.b+' · '+fmt(g.n)+(g.partial?' (partial)':'');
    $('earlier').disabled=i===0;$('later').disabled=i===groups.length-1;
    $('earlier').onclick=()=>show(i-1);$('later').onclick=()=>show(i+1);
    $('breakdown').innerHTML=Array.from({length:g.b-g.a+1},(_,j)=>'<span>'+ (g.a+j)+' <b>'+(years[g.a+j]?fmt(years[g.a+j]):'—')+'</b></span>').join('');
   }
   buttons.forEach((b,i)=>b.onclick=()=>show(i));show(Math.max(0,groups.length-1-Number(hi===end)));
  }
  $('era').onchange=()=>{if(+$('era').value>+$('until').value)$('until').value=end;chart()};
  $('until').onchange=()=>{if(+$('era').value>+$('until').value)$('era').value=start;chart()};chart();
  const recent=yearList.filter(y=>y>=2020),high=Math.max(...recent.map(y=>years[y]));
  $('recent').innerHTML=recent.map(y=>'<button data-y="'+y+'" class="'+(y===end?'stripe':'')+'"><span>'+y+'</span><i style="width:'+100*years[y]/high+'%"></i><b>'+fmt(years[y])+'</b></button>').join('');
  let cursor='*',req=0;
  function addItems(list,items){
    for(const item of items){
     const a=document.createElement('a'),s=document.createElement('small');
     a.href='https://doi.org/'+encodeURI(item.DOI).replaceAll('#','%23');a.target='_blank';a.rel='noopener';
     a.textContent=item.title?.[0]?.replace(/<[^>]*>/g,'')||item.DOI;
     s.textContent=[item.published?.['date-parts']?.[0]?.[0],item['container-title']?.[0],item.DOI].filter(Boolean).join(' · ');
     a.append(s);list.append(a)
    }
  }
  let library;
  async function browse(){
   const version=++req,year=$('py').value,list=$('papersList'),label=$('matches');
   $('more').hidden=true;
   $('terms').value='';
   list.replaceChildren();
   label.textContent='Loading papers…';
   try{
    if(!library)library=(await (await fetch('papers.json')).json()).years;
    if(version!==req)return;
    const items=year?library[year]:Object.values(library).reverse().flat();
    label.textContent=items.length+' reading examples · '+(year?'from '+year:'20 per year')+' · ordered by Crossref citation count within each year. Citation counts favour older papers and vary by field.';
    addItems(list,items);
   }catch{if(version===req)search()}
  }
  async function search(append=false){
   const version=++req,year=$('py').value,term=$('terms').value.trim(),list=$('papersList'),label=$('matches'),more=$('more');
   if(!append){cursor='*';list.replaceChildren()}
   more.hidden=true;label.textContent='Searching Crossref…';
   const params=new URLSearchParams({filter:'type:journal-article,from-pub-date:'+(year||2020)+'-01-01,until-pub-date:'+(year&&+year<end?year+'-12-31':date),rows:15,cursor,select:'DOI,title,published,container-title'});
   if(term)params.set('query.bibliographic',term);
   else{params.set('sort','published');params.set('order','desc')}
   try{
    const res=await fetch('https://api.crossref.org/works?'+params,{signal:AbortSignal.timeout(24000)});
    if(!res.ok)throw Error();
    const m=(await res.json()).message;
    if(version!==req)return;
    addItems(list,m.items);
    cursor=m['next-cursor'];label.textContent=fmt(list.childElementCount)+' of '+fmt(m['total-results'])+' matching records';
    more.hidden=!cursor||!m.items.length||list.childElementCount>=m['total-results'];
   }catch{
    if(version!==req)return;
    label.textContent='Live search unavailable. ';
    const a=document.createElement('a');a.href='https://search.crossref.org/?q='+encodeURIComponent([term,year].join(' '));a.textContent='Search on Crossref ↗';a.target='_blank';a.rel='noopener';label.append(a);if(library&&!append){const local=(year?library[year]:Object.values(library).reverse().flat()).filter(x=>JSON.stringify(x).toLowerCase().includes(term.toLowerCase()));label.append(" · "+local.length+" matches in the local sample only.");addItems(list,local)}
   }
  }
  $('recent').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('py').value=b.dataset.y;browse();$('papers').scrollIntoView()});
  $('clearSearch').onclick=browse;$('find').onsubmit=e=>{e.preventDefault();search()};$('py').onchange=browse;$('more').onclick=()=>search(true);
  $('terms').oninput=()=>{$('more').hidden=true};browse();
 }catch{if(view===3)root.textContent='Publication data could not be loaded. Please refresh.'}
}
render();