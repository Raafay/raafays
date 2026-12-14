// The transport estimate uses no labels, travel distances or historic beach results.
// A second, separate screen removes exposed weather and flags known access issues.
const accessChecks=[
 {centre:[50.934,.80],radius:7,label:'Camber Sands area',why:'Rother District Council posts a foraging restriction at Camber Sands. This nearby stretch needs a local check.',url:'https://www.rother.gov.uk/leisure-and-events/beaches-and-coastline/camber-sands/cockle-picking-notice/'},
 {centre:[54.788,-3.97],radius:9,label:'Kirkcudbright area',why:'Access near the training area is controlled. Check the official access notice for this stretch.',url:'https://www.gov.uk/government/publications/kirkcudbright-training-centre-public-access-route'}
];
function flag(s){return accessChecks.find(x=>km(s.p,x.centre)<x.radius)}
function rough(r){return !finite(r.wave)||!finite(r.gust)||r.wave>=2||r.gust>=30*1.609344}
function tripCandidate(r){return r.stable&&r.towards>=14&&r.rank>=1&&!rough(r)&&!flag(r.s)}
function candidate(r){return viewMode==='drift'?r.rank>0:tripCandidate(r)}
function tooRough(r){
 if(!finite(r.wave)||!finite(r.gust))return 'Missing wave or gust data.';
 let reasons=[];if(r.wave>=2)reasons.push(num1(r.wave)+' m waves');
 if(r.gust>=30*1.609344)reasons.push(Math.round(r.gust/1.609344)+' mph gusts');
 return reasons.length?'Rough conditions forecast near midday. '+reasons.join(' and ')+'.':'';
}
function dateRows(t){return ranked(t).filter(r=>included(r.s))}
function buildWeek(){
 if(!pack)return [];
 return schedule.map(t=>{
  const rows=dateRows(t),best=rows.find(candidate)||null;
  return {t,best,count:rows.length,past:t<=Date.now()/1000};
 })
}
function bestDate(week){
 return week.filter(d=>d.best&&!d.past).sort((a,b)=>b.best.rank-a.best.rank||a.t-b.t)[0]||null
}
function updateMode(v){
 viewMode=v;autoDay=true;manual=false;focused=null;stopLoop();offset=0;render();fitArea()
}
function showWeek(){
 if(!pack)return;
 const peak=topDay?.best.rank||0;
 modal('Compare the week',`<p>${viewMode==='trip'?'Strongest onshore drift each day after screening waves, gusts and known access issues.':'Strongest onshore drift each day, including rough conditions.'} Bars compare drift within this week.</p>`+
 week.map(d=>{
  const r=d.best,star=topDay===d,body=r?esc(describe(r.s)):d.count?'No qualifying result':'Forecast unavailable';
  return `<button class="row weekRow" onclick="dlg.close();daySelected(${d.t})"><span class="stamp">${pretty(d.t)}<small>${star?'Best upcoming':d.past?'Past window':''}</small></span><span><strong>${body}</strong>${r?`<small>${r.towards}h onshore · ${weatherText(r)}</small><span class="mini"><span style="width:${Math.min(100,100*r.rank/(peak||r.rank))}%"></span></span>`:''}</span></button>`
 }).join('')+`<p class="tiny">A stronger signal means more estimated drift inland. The comparison does not measure how likely a find is. Check the next forecast before travelling.</p>`)
}
function weatherText(r){
 return finite(r.wave)&&finite(r.gust)?num1(r.wave)+' m waves · '+Math.round(r.gust/1.609344)+' mph gusts':'Weather incomplete'
}
function pickBest(){
 if(!topDay)return;
 daySelected(topDay.t);autoDay=true
}
function noPrediction(box,other){
 const empty=area==='saved'&&!stars.size;
 const title=busy&&!pack?'Getting forecasts':!pack?'Forecast unavailable':empty?'No saved stretches':!visible.length?'No matching forecast':'No clear pick';
 let body=busy&&!pack?'Checking wind and currents at 229 offshore points.':!pack?'We need recent wind and current forecasts to rank the coast. Check your connection and try again in a minute.':empty?'Open a stretch and use the bookmark to save it.':!visible.length?'Try another day or area. No complete 24-hour forecasts were found here.':viewMode==='trip'?'No stretch passed the drift and weather checks for this day.':'There is no consistent onshore signal for this day.';
 box.innerHTML=`<div class="eyebrow">${pack?pretty(end):'Britain & Ireland'}</div><h2>${title}</h2><p class="reason">${body}</p>
 ${!pack?(busy?'':'<button class="primary" onclick="refresh()">Try again</button>'):'<div class="actions">'+(area!=='all'?'<button onclick="resetArea()">All coasts</button>':'')+(topDay?'<button onclick="pickBest()">Best day</button>':'')+'<button onclick="showWeek()">Compare week</button></div>'}`;
 other.innerHTML='';
}
function forecastDetail(){
 const jobs=lastAttempt,loaded=pack?[pack.w.filter(Boolean).length,pack.m.filter(Boolean).length]:null;
 modal('Forecast status',`<p>${pack?(fromCache?'Saved forecast':'Live request succeeded')+' · '+stamp(pack.stamp)+' UK time':'No recent forecast available.'}</p>
 ${pack?metric('Wind samples',loaded[0]+' of '+GEO.cells.length)+metric('Current samples',loaded[1]+' of '+GEO.cells.length)+metric('Stretches with paired data',ranked(end).length+' of '+points.length):''}
 <p>${esc(note||'Wind and marine forecasts come from Open-Meteo. The time is when they were downloaded. These are modelled conditions.')}</p>
 ${jobs?.error?'<p class="tiny">Last request · '+esc(jobs.error)+'</p>':''}
 ${fromCache?'<p class="tiny">This saved forecast expires 12 hours after download. Refresh to check for new data.</p>':''}
 <button class="primary" onclick="dlg.close();refresh()">Refresh forecast</button>`)
}
