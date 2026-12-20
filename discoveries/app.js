const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('nav button')].map((_,i,a)=>a[[0,2,3,1][i]]), all=studies.slice(0,-1);
const routes=['','#examples','#integrity','#research'];
let view=Math.max(0,routes.indexOf(location.hash));
window.addEventListener('popstate',()=>{view=Math.max(0,routes.indexOf(location.hash));render()});
function options(id,title,values){$(id).innerHTML='<option value="">'+title+'</option>'+[...new Set(values)].sort().map(x=>'<option>'+x+'</option>').join('')}
options('field','All fields',all.flatMap(s=>s.tags));options('statusFilter','All results',all.map(s=>s.status));
function selection(){return view===2?studies.slice(-1):all.filter(s=>(!$('field').value||s.tags.includes($('field').value))&&(!$('statusFilter').value||s.status===$('statusFilter').value)&&Object.values(s).join(' ').toLowerCase().includes($('q').value.toLowerCase().trim()))}
const tag=s=>'<div class="meta">'+s.year+' · '+s.name+' · '+s.status+'</div>';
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
 $('body').innerHTML='<div class="list">'+(rows.map(s=>'<article>'+tag(s)+'<h2>'+s.title+'</h2><p>'+s.what+'</p><p>'+s.why+'</p><div class="credit"><small>'+s.tags.join(' · ')+'</small>'+src(s)+(view===2?' · <a href="https://www.nature.com/articles/d41586-026-04116-6" target="_blank" rel="noopener">Coverage in Nature ↗</a>':'')+'</div></article>').join('')||'No matches. Try resetting the filters.')+'</div>';
}
tabs.forEach((t,i)=>t.onclick=()=>{if(i===view)return;view=i;history.pushState(null,'',location.pathname+routes[i]);render()});
for(const id of ['field','statusFilter','q'])$(id).oninput=render;
$('reset').onclick=()=>{for(const id of ['field','statusFilter','q'])$(id).value='';render()};
$('save').onclick=()=>{const keys=['year','name','tags','status','title','what','why','source'],file=[keys,...selection().map(s=>keys.map(k=>s[k]))].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/csv;charset=utf-8'}));a.download='selected-research.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
const fmt=n=>n.toLocaleString('en-GB');
function showGrowth(data){
 const {full,matched,asOf}=data;
 const names=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const end=Number(asOf.slice(0,4));
 const years=Array.from({length:end-1999},(_,i)=>end-i);
 const total=a=>a.reduce((s,n)=>s+n,0);
 const change=(a,b)=>b?100*(a/b-1):null;
 const signed=n=>n===null?'—':(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+'%';
 const matchedRate=change(total(matched[end]),total(matched[end-1]));
 let monthly=true,aligned=false;
 $('growth').innerHTML=`
  <div class="meta">Crossref · 2000–2026</div>
  <h2>Journal articles</h2>
  <p>Articles published and registered by 19 December rose <strong>${signed(matchedRate).replace('+','')}</strong> from ${end-1} to ${end}.</p>
  <div class="gcontrols">
   <div class="switch"><button id="annual">Yearly</button><button id="monthly">Monthly</button></div>
   <div id="yearControls" class="yearControls">
    <button id="prevY" aria-label="Previous year">‹</button>
    <select id="gyear" aria-label="Publication year for chart">${years.map(y=>'<option>'+y+'</option>').join('')}</select>
    <button id="nextY" aria-label="Next year">›</button>
   </div>
  </div>
  <div id="gbars"></div>
  <div id="gdetail" aria-live="polite"></div>
  <p id="gnote"></p>
  <label class="match"><input type="checkbox" id="matched"> Match registration dates to 19 December</label>
  <details><summary>How to read the chart</summary>
   <p>Bar length shows article counts, starting at zero. Each percentage compares the same period a year earlier. Monthly bars use a common scale across years. The full index includes later registrations. A partial period has no percentage against a complete one.</p>
   <p>Matching registration dates includes only articles published and first registered by 19 December of their publication year. In this setting every December covers 19 days. This query returned no usable first-registration counts for 2000–01. Matched counts start in 2002 and growth starts in 2003. Early changes also reflect publishers joining Crossref. A dash indicates no reliable comparison.</p>
   <p>Publication dates can be approximate. A paper with only a year supplied may be dated 1 January. This can inflate January counts. The 1999 baseline differs by one record between the annual and monthly queries. Each comparison uses the corresponding query. Changes in registration speed and coverage can affect these totals. They cannot measure AI’s contribution on their own.</p>
   <a id="growthcsv" download="crossref-articles.csv">Download figures ↓ CSV</a> · <a id="gquery" target="_blank" rel="noopener">Check selected count ↗</a>
  </details>`;
 const select=$('gyear');
 const point=(y,m,mode)=>{
   const db=mode?matched:full;
   const a=m?db[y][m-1]:total(db[y]);
   const b=m?db[y-1][m-1]:!mode&&y===2000?1296246:total(db[y-1]);
   const partial=!mode&&y===end&&(!m||m===12);
   const rate=partial||(mode&&y<=2002)?null:change(a,b);
   return {y,m,a,b,partial,rate,label:(m?names[m-1]:y)+(partial?'*':'')};
 };
 const csv=['year,month,basis,articles,prior_period_articles,change_percent'];
 for(const y of [...years].reverse())for(let m=0;m<=12;m++)for(const mode of [false,true]){
   const p=point(y,m,mode);
   if(mode&&y<2002)continue;
   csv.push([y,m||'annual',mode?'through Dec 19':'full to '+asOf,p.a,p.partial||(mode&&y===2002)?'':p.b,p.rate===null?'':p.rate.toFixed(2)].join(','));
 }
 $('growthcsv').href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv.join('\n'));
 function draw(){
  const available=years.filter(y=>!aligned||y>=2002);
  if(aligned&&+select.value<2002)select.value=2002;
  for(const opt of select.options)opt.disabled=aligned&&+opt.value<2002;
  const year=+select.value;
  $('annual').setAttribute('aria-pressed',!monthly);
  $('monthly').setAttribute('aria-pressed',monthly);
  $('yearControls').hidden=!monthly;
  $('prevY').disabled=year===(aligned?2002:2000);$('nextY').disabled=year===end;
  const rows=monthly?names.map((_,i)=>point(year,i+1,aligned)):available.map(y=>point(y,0,aligned));
  const db=aligned?matched:full;
  const max=monthly?Math.max(...years.flatMap(y=>db[y])):Math.max(...rows.map(p=>p.a));
  $('gnote').textContent=aligned?'Matched counts start in 2002. December covers days 1–19 each year.':(monthly&&year!==end?'Change from the same month a year earlier.':'* Through 20 December 2026. The current period is incomplete.');
  $('gbars').innerHTML='<div class="grow labels"><span>'+(monthly?'Month':'Year')+'</span><span></span><span>Articles</span><span>YoY</span></div>'+rows.map(p=>
   '<button class="grow '+(p.partial?'stripe':'')+'"><span>'+p.label+'</span><span class="gtrack"><i style="width:'+100*p.a/max+'%;min-width:'+(p.a?1:0)+'px"></i></span><span>'+fmt(p.a)+'</span><b>'+signed(p.rate)+'</b></button>'
  ).join('');
  const bars=[...$('gbars').querySelectorAll('button')];
  function focusRow(i){
   const {a,b,m,y,rate}=rows[i];
   bars.forEach((bar,k)=>bar.setAttribute('aria-pressed',k===i));
   const prefix=m?names[m-1]+' ':'';
   $('gdetail').textContent=rate===null?prefix+y+' · '+fmt(a)+' articles':prefix+(y-1)+' → '+prefix+y+' · '+fmt(b)+' → '+fmt(a)+' ('+(a>b?'+':'')+fmt(a-b)+')';
   const month=String(m||1).padStart(2,'0');
   const last=m&&m<12?month+'-'+new Date(Date.UTC(y,m,0)).getUTCDate():aligned?'12-19':y===end?asOf.slice(5):'12-31';
   $('gquery').href='https://api.crossref.org/works?rows=0&filter=type:journal-article,from-pub-date:'+y+'-'+month+'-01,until-pub-date:'+y+'-'+last+(aligned?',until-created-date:'+y+'-12-19':'');
   if(!monthly){select.value=y;}
  }
  bars.forEach((bar,i)=>bar.onclick=()=>focusRow(i));
  focusRow(monthly?year===end?10:11:years.indexOf(year));
 }
 $('annual').onclick=()=>{monthly=false;draw()};
 $('monthly').onclick=()=>{monthly=true;draw()};
 $('matched').onchange=e=>{aligned=e.target.checked;draw()};
 $('prevY').onclick=()=>{select.value=+select.value-1;draw()};
 $('nextY').onclick=()=>{select.value=+select.value+1;draw()};
 select.onchange=draw;draw();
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
  root.innerHTML=`<div class="history"><section id="growth"></section>
   <section><div class="meta">${start}–${end}</div><h3>Articles by decade</h3><p>${fmt(sum(start,end))} journal article records in Crossref as of ${asOf}.</p>
   <div class="row"><label>From <select id="era">${[start,1800,1900,1950,2000].map(y=>'<option>'+y+'</option>').join('')}</select></label>
   <label>To <select id="until">${[1799,1899,1949,1999,end].map(y=>'<option '+(y===end?'selected':'')+'>'+y+'</option>').join('')}</select></label></div>
   <div id="bars"></div><div class="row"><button id="earlier" aria-label="Earlier decade">←</button><strong id="period" aria-live="polite"></strong><button id="later" aria-label="Later decade">→</button></div><div id="breakdown"></div>
   <p>Select a decade for annual counts. Stripes mark partial decades. Early records are sparse.</p>
   <div class="row"><a id="download">Annual figures ↓ CSV</a><a id="source" target="_blank" rel="noopener">Crossref ↗</a></div></section>
   <section id="papers"><h3>Browse papers</h3><p>Browse selected papers by year or search Crossref by title, topic or author.</p>
   <form id="find" class="row"><select id="py" aria-label="Publication year"><option value="">All years since 2000</option>${yearList.filter(y=>y>=2000).reverse().map(y=>'<option>'+y+'</option>').join('')}</select><input type="search" id="terms" aria-label="Paper title, topic or author" placeholder="Try superconductivity"><button class="pill">Search</button><button type="button" class="pill" id="clearSearch">Reset</button></form>
   <p id="matches" role="status"></p><div id="papersList"></div><button id="more" class="pill" hidden>Load more</button></section></div>`;
  showGrowth({"asOf":"2026-12-20","matched":{"1999":[0,0,0,0,0,0,0,0,0,0,0,0],"2000":[0,0,0,0,0,0,0,0,0,0,0,0],"2001":[0,0,0,0,0,0,0,0,0,0,0,0],"2002":[73356,38643,48392,45061,43686,43120,40500,40538,43533,39391,32914,23375],"2003":[108965,56859,69233,59149,64672,64093,61785,58776,66727,61364,52577,44446],"2004":[126614,70230,85932,77961,86563,87495,76796,72592,79365,70257,66204,53698],"2005":[158040,76308,92380,85017,87733,90575,82955,78776,90383,81215,75391,59969],"2006":[185287,84781,103027,93657,97235,102436,98052,91639,103570,94203,95095,75469],"2007":[196730,97414,118953,105890,104537,119506,101475,97749,113523,100660,91385,68776],"2008":[206775,108673,128119,125021,121205,122017,116366,104001,126276,122739,106641,92872],"2009":[245485,126029,138368,132248,128932,135486,132457,114843,147713,134003,117578,96858],"2010":[275711,125975,165804,142334,131142,152550,130211,131912,141870,134834,134488,98083],"2011":[314328,138756,164046,147605,148295,155424,143208,137374,166372,153758,140669,106549],"2012":[389395,149356,169652,166331,155623,166253,156706,143156,167515,161988,159040,118468],"2013":[451914,153274,182264,174746,165079,177979,170779,162020,193299,191020,169592,138091],"2014":[492208,165689,195112,192503,188356,198333,184811,169566,208687,195196,174945,140707],"2015":[527708,170818,212278,210163,189265,215642,189952,176087,214858,199489,183883,147613],"2016":[577792,194819,222741,223389,203117,233629,214456,195560,233820,215800,195681,142200],"2017":[607092,206077,247120,226456,229540,245336,226380,218029,237102,237243,212572,158386],"2018":[629860,221827,261870,250234,248306,263309,249646,230258,257475,261845,236170,176001],"2019":[657660,247343,292037,281021,277843,304577,285619,254443,284547,295427,279670,201870],"2020":[768160,272669,309641,303501,295495,349983,318627,287702,329269,319815,299369,224287],"2021":[849016,305109,367982,341008,339406,380605,336414,312065,347734,343165,315700,230535],"2022":[860143,312222,371309,344237,344123,423389,342623,331651,369798,347106,334851,252526],"2023":[827000,325786,396840,356694,362341,441226,351100,341599,377377,379097,354959,254649],"2024":[904623,350276,419718,410322,407169,475762,401514,376101,416066,433071,388533,302343],"2025":[995334,385909,458124,464736,457969,529683,473430,407302,478860,485031,443996,362603],"2026":[1077163,435155,538305,520106,518173,635456,540875,477431,556760,556251,500149,429309]},"full":{"1999":[306079,75448,100321,92467,87012,99453,86196,77133,101410,85010,82070,103646],"2000":[500388,77499,105730,98913,89875,104824,93342,76632,106534,88903,84888,109267],"2001":[329002,82453,111067,104138,92422,111581,92057,84416,106722,96896,89964,116248],"2002":[328091,84599,113896,100726,97220,108255,93413,90059,113938,101827,92112,122485],"2003":[335421,91575,124610,108660,106267,117355,101327,94944,123873,109491,95572,128208],"2004":[341310,101160,132465,119100,120304,138463,116889,105546,132637,116624,110503,139516],"2005":[364394,103423,137763,132652,120169,142034,115373,109265,139785,123183,117580,145119],"2006":[399229,114529,152265,128161,127260,156187,130284,119772,148608,136948,140450,156956],"2007":[406966,121718,160041,150834,135071,169078,131591,126441,162511,145967,136890,160046],"2008":[408112,136219,175111,160295,159897,167103,149699,136254,172399,164519,145782,179180],"2009":[445164,149911,172744,185820,161217,181648,165223,145314,184337,171888,156101,193322],"2010":[468432,149015,199858,184507,162208,193076,160949,156411,182226,169739,172579,199432],"2011":[511811,162099,200353,186406,181025,201791,173367,168191,212800,194319,182503,216262],"2012":[579533,176666,203372,203493,193624,223520,190345,171451,211834,201051,203461,236648],"2013":[644080,179321,218540,218123,203533,224972,198700,192346,241324,234133,212091,252233],"2014":[679546,188833,227443,234195,223099,244268,217534,196033,255423,240700,212315,269940],"2015":[720324,191705,244548,250471,226293,259306,223347,205190,258021,244839,229510,295067],"2016":[773552,215776,254900,264461,236439,281226,243750,221651,279843,258495,245098,310122],"2017":[800087,227789,280699,267595,260868,293358,260046,245638,282765,285147,259153,331490],"2018":[828091,247346,297642,296023,280753,317189,287626,263375,305295,314945,294033,369433],"2019":[858073,266598,320012,318415,308068,349590,319341,283547,328875,338884,329907,419132],"2020":[959344,292326,336565,333485,321765,396640,355041,314045,372393,375989,359054,480884],"2021":[1022199,322057,395656,372270,365451,426726,372795,342996,390909,393965,374441,508318],"2022":[1031897,328849,398057,369372,368924,470602,377493,363657,413612,397261,398725,556340],"2023":[982134,342579,423524,380983,388096,490747,389437,374449,422247,429829,419624,586319],"2024":[1046540,364279,441455,431616,427834,517473,433818,404366,457089,486581,448472,649985],"2025":[1110620,396592,473540,480123,473772,562066,499806,429733,514164,532008,503359,727951],"2026":[1077185,435155,538307,520107,518178,635459,540879,477432,556771,556290,500189,430598]}});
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
    if(!library)library=(await (await fetch('papers.json?v=6')).json()).years;
    if(version!==req)return;
    const items=year?library[year]:Object.values(library).reverse().flat();
    label.textContent=(year?'20 examples from '+year:items.length+' examples, 20 per year')+' · Ranked by citations within each year.';
    addItems(list,items);
   }catch{if(version===req)search()}
  }
  async function search(append=false){
   const version=++req,year=$('py').value,term=$('terms').value.trim(),list=$('papersList'),label=$('matches'),more=$('more');
   if(!append){cursor='*';list.replaceChildren()}
   more.hidden=true;label.textContent='Searching Crossref…';
   const params=new URLSearchParams({filter:'type:journal-article,from-pub-date:'+(year||2000)+'-01-01,until-pub-date:'+(year&&+year<end?year+'-12-31':date),rows:15,cursor,select:'DOI,title,published,container-title'});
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

  $('clearSearch').onclick=()=>{$('py').value=end;browse()};$('find').onsubmit=e=>{e.preventDefault();search()};$('py').onchange=browse;$('more').onclick=()=>search(true);
  $('terms').oninput=()=>{$('more').hidden=true};$('py').value=end;browse();
 }catch{if(view===3)root.textContent='Publication data could not be loaded. Please refresh.'}
}
render();