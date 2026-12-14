const icons={
 loc:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1114 0ZM14.5 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0',
 sync:'M20 10a8 8 0 00-14-4L4 9m0-6v6h6m-6 5a8 8 0 0014 4l2-3m0 6v-6h-6',
 info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 11v6m0-10v.3',
 globe:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
 chev:'M6 9l6 6 6-6',search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',
 book:'M12 6c-3-2-7-2-10-2v15c3 0 7 0 10 2 3-2 7-2 10-2V4c-3 0-7 0-10 2v15',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',fit:'M4 9V4h5m6 0h5v5m0 6v5h-5M4 15v5h5',
 target:'M20 12a8 8 0 11-16 0 8 8 0 0116 0M12 1v5m0 12v5M1 12h5m12 0h5M12 12v.1',
 close:'M5 5l14 14M19 5 5 19',copy:'M8 8h12v13H8zM4 16V4h11',save:'M6 3h12v18l-6-4-6 4z',
 car:'M3 17V10l3-6h12l3 6v7ZM3 10h18M6 14h2m8 0h2M5 17v3m14-3v3',
 pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8z',
 waves:'M2 6c5-5 15 5 20 0M2 12c5-5 15 5 20 0M2 18c5-5 15 5 20 0'
};
function icon(k,n=18,fill=false){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const link=(url,text,cls='')=>`<a class="${cls}" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${text}</a>`;
const rnli=link('https://rnli.org/water-safety/choose-your-activity/coastal-walking','Check tides, weather and access');
const pretty=t=>fmt(t,{weekday:'short',day:'numeric',month:'short'}),clock=t=>fmt(t,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const stamp=t=>fmt(t/1000,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function read(key,fallback){try{return JSON.parse(localStorage.getItem('af5_'+key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem('af5_'+key,JSON.stringify(value));return true}catch{return false}}
const dlg=$('dialog'),stars=new Set(read('pins',[])),routes=new Map(),memo=new Map(),historyRows=read('visits',[]);
let week=[],topDay=null,viewMode='trip',autoDay=true,lastAttempt=null;
const schedule=days(),firstDay=()=>schedule.find(t=>t>Date.now()/1000)||schedule[0];
let end=firstDay(),offset=0,area='all',layer='drift',motion=!window.matchMedia('(prefers-reduced-motion: reduce)').matches,
 pack=null,fromCache=false,busy=false,note='',lastPull=0,lastRoute=-Infinity,gettingRoute=false,selectedRow=null,
 allRows=[],visible=[],choices=[],focused=null,toastTimer,playTimer,manual=false;
function toast(t){
 const el=$('toast');el.hidden=false;el.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3500);
}
function modal(title,body){
 dlg.innerHTML=`<div class="toprow"><h2 id="dlgTitle">${title}</h2><button class="icon" aria-label="Close" onclick="dlg.close()">${icon('close')}</button></div>${body}`;
 dlg.scrollTop=0;if(!dlg.open)dlg.showModal();
}
function included(s){
 switch(area){
 case 'all':return true;case 'near':return s.km<=125*1.609344;
 case 'main':return !s.island;case 'ire':return s.country===3||s.country===4;
 case 'saved':return stars.has(s.id);default:return s.country===Number(area)
 }
}
function ranked(t){
 if(!memo.has(t))memo.set(t,assess(pack,t));return memo.get(t);
}
function daySelected(t){
 stopLoop();autoDay=false;end=t;offset=0;focused=null;manual=false;render();fitArea()
}
function changeArea(v){area=v;autoDay=true;stopLoop();offset=0;focused=null;manual=false;render();fitArea()}
function choose(id){
 const next=visible.find(a=>a.s.id===id);
 if(!next)return;
 selectedRow=next;focused=id;manual=true;$('tooltip').hidden=true;
 const [x,y]=xy(next.s.p);
 if(!screen(x,y,-38)||y>Y-$('timeline').getBoundingClientRect().height-40||y<64){
  mx=next.s.p[1];my=merc(next.s.p[0]);bound();redraw()
 }else markMap();
 panels();document.querySelector('aside').scrollTop=0;
}
function refreshLists(){
 week=buildWeek();topDay=bestDate(week);
 if(autoDay&&!manual)end=topDay?.t||firstDay();
 allRows=pack?ranked(end):[];
 visible=allRows.filter(a=>included(a.s));
 choices=shortlist(visible.filter(candidate));
 selectedRow=visible.find(a=>a.s.id===focused)||choices[0]||null;
 if(selectedRow?.s.id!==focused)manual=false;
 $('modes').hidden=!pack;
 $('trip').setAttribute('aria-pressed',viewMode==='trip');
 $('driftOnly').setAttribute('aria-pressed',viewMode==='drift');
 $('best').hidden=!topDay;
 if(topDay)$('best').textContent=(topDay.t===end?'Best day · ':'Show best · ')+pretty(topDay.t)
}
function paintStatus(){
 $('sync').disabled=busy;
 $('sync').className=(!pack&&!busy||fromCache||note)?'warn':'';
 $('status').textContent=busy?'Connecting':pack?(fromCache?'Saved ':'Live ')+clock(pack.stamp/1000):'Retry live';
 const banner=$('message');let msg='';
 if(!pack&&!busy)msg=note||'Forecast unavailable.';
 else if(pack&&fromCache)msg='Saved '+stamp(pack.stamp)+(note?' · Refresh failed':'');
 else if(pack&&note)msg=note;
 banner.innerHTML=msg?esc(msg)+' <button class="plain" onclick="forecastDetail()">Details</button>':'';
}
function render(){
 paintStatus();refreshLists();panels();controls();resizeMap();
}
function signal(r){
 if(!r)return '';
 if(rough(r))return 'Rough or incomplete';
 if(r.net<=0)return 'Push is offshore';
 if(!r.stable)return 'Direction uncertain';
 if(r.towards<=12)return 'Intermittent push';
 if(r.rank<1)return 'Weak onshore push';
 return 'Onshore push';
}
function reason(r){
 if(!pack)return '';
 if(r.net<=0)return 'The combined drift points away from this coast overall.';
 if(!r.stable)return 'A small change in wind influence or shore angle could reverse the result.';
 const text=r.wind>0&&r.current>0?'Wind and current both favour this coast.':r.current>0?'The current carries material in despite the wind.':'Wind could overcome the opposing current.';
 return text+' Drift points inland '+(r.towards===24?'throughout the 24 hours before noon.':'for '+r.towards+' of the 24 hours before noon.');
}
function placeTitle(s){
 const t=describe(s),chunks=t.split(' · ');return chunks[0].includes('-facing coast')?region[s.country]+' · '+dir(s.face)+' coast':chunks[0];
}
function panels(){
 const r=selectedRow,s=r?.s,box=$('detail'),other=$('other');
 if(!s)return noPrediction(box,other);
 const index=choices.indexOf(r),past=end<=Date.now()/1000,positive=candidate(r),restriction=flag(s);
 const tag=past?'Past window':index===0?(viewMode==='drift'?'Strongest drift':topDay?.t===end?'Best this week':'Best for this day'):index<0?'Map selection':'Stretch '+(index+1);
 const roughNote=tooRough(r);
 const caution=restriction?link(restriction.url,restriction.why):roughNote||(!positive&&viewMode==='trip'?'Outside the search shortlist.':'');
 const roadNote=ferryPort(s)?link('https://www.visitsmallisles.com/travel','Drive to Mallaig, then travel by ferry.')+' ':s.island?'A crossing may be needed. ':'';
 const name=placeTitle(s);
 box.innerHTML=`<div class="toprow"><span class="eyebrow ${pack&&!positive?'amber':''}">${tag} · ${pretty(end)}</span>
 <button class="plain" title="Bookmark this coordinate" aria-label="Save stretch" aria-pressed="${stars.has(s.id)}" onclick="bookmark()">${icon('save',21,stars.has(s.id))}</button></div>
 <h2>${esc(name)}</h2><div class="subregion">${name.includes(' · ')?'Unnamed stretch':region[s.country]+' · '+dir(s.face)+'-facing'}</div>
 <button class="plain coords" title="Copy latitude and longitude" onclick="copyPoint()">${coordinate(s.p)}${icon('copy',15)}</button>
 <p class="reason">${reason(r)}</p>
 ${caution?`<p class="attention">${caution}</p>`:`<div class="forecastLine">${weatherText(r)}</div>`}
 <p class="tiny safety">${viewMode==='drift'?'Drift signal only. ':'Access unverified. '}${end-Date.now()/1000>72*H?'Longer range. Recheck before travelling.':'Check local tides and warnings.'}</p>
 <div class="toprow"><button class="plain" onclick="detailInfo()">${icon('waves',16)}Why this stretch?</button><button class="plain" onclick="locate()">${icon('target',16)}Zoom in</button></div>
 <div id="road"></div>
 <div class="actions"><button class="primary" id="routeBtn" onclick="route()">${icon('car')}${ferryPort(s)?'Drive to ferry':'Drive time'}</button>${link(mapsURL(roadPoint(s)),'Google Maps','btn')}</div>
 <div class="tiny">From Bradford. ${roadNote}${rnli}.</div>`;
 roadText();
 const others=choices.filter(a=>a!==r),count=points.filter(included).length;
 const msg=visible.length.toLocaleString('en-GB')+' of '+count.toLocaleString('en-GB')+' stretches modelled';
 other.innerHTML=`<div class="toprow"><h3>${others.length?'Other stretches':'Coverage'}</h3><button class="plain tiny" onclick="forecastDetail()">Data status</button></div><p class="tiny">${msg}</p>`+
 others.map(o=>`<button class="row" onclick="choose(${o.s.id})"><span class="num">${choices.indexOf(o)+1}</span><span><strong>${esc(placeTitle(o.s))}</strong><small>${region[o.s.country]} · ${o.towards}h onshore${rough(o)?' · Rough':''}</small></span><span class="icontext">${icon('target',16)}</span></button>`).join('')+
 (visible.length>5?`<button class="plain" style="margin:12px 0" onclick="moreRows()">All ${visible.length.toLocaleString('en-GB')} drift scores</button>`:'');
}
function resetArea(){$('area').value='all';changeArea('all')}
function moreRows(n=0){
 const list=visible.slice(n,n+30);
 modal('All stretches by drift',
 `<p class="tiny">${n+1} to ${n+list.length} of ${visible.length} · ${pack?pretty(end):'No forecast'}</p>`+
 list.map((a,i)=>`<button class="row" onclick="dlg.close();choose(${a.s.id})"><span>${i+n+1}</span><span><strong>${esc(describe(a.s))}</strong><small>${coordinate(a.s.p)} · ${signal(a)} · ${num1(a.rank)} km</small></span></button>`).join('')+
 `<div class="actions">${n>0?`<button onclick="moreRows(${n-30})">Previous</button>`:''}${n+30<visible.length?`<button onclick="moreRows(${n+30})">Next 30</button>`:''}</div>`);
}
function bookmark(){
 const id=selectedRow.s.id;if(stars.has(id))stars.delete(id);else stars.add(id);
 toast(write('pins',[...stars])?(stars.has(id)?'Stretch saved':'Bookmark removed'):'Changed for this session only');
 focused=id;render()
}
async function copyPoint(){
 const v=raw(selectedRow.s.p);
 try{await navigator.clipboard.writeText(v);toast('Coordinates copied')}catch{modal('Coordinates','<label>Latitude, longitude<input id="coordCopy" readonly value="'+v+'"></label>');$('coordCopy').select()}
}
function findPoint(){
 if(!pack)return forecastDetail();
 modal('Find a coastal coordinate',`<p>Enter latitude and longitude. Use a minus sign for west. The map will select the nearest sampled stretch in the current area.</p><form id="finder"><label>Latitude, longitude<input id="pair" placeholder="53.8100, -3.0590" required autocomplete="off"></label><div id="findResult" role="status"></div><button class="primary">Find nearest stretch</button></form>`);
 $('pair').focus();$('finder').onsubmit=e=>{
  e.preventDefault();const p=$('pair').value.trim().split(/[,\s]+/).map(Number);
  if(p.length!==2||!p.every(finite)||p[0]<48||p[0]>62||p[1]<-14||p[1]>4){$('findResult').textContent='Enter two coordinates in or near Britain and Ireland.';return}
  let s,gap=Infinity;
  for(let a of visible){const d=km(p,a.s.p);if(d<gap){s=a.s;gap=d}}
  if(!s||gap>60){$('findResult').textContent='No available stretch within 60 km. Try changing the search area.';return}
  dlg.close();choose(s.id);locate();toast('Closest available point is '+gap.toFixed(1)+' km away.')
 };
}
function activeTime(){return fmt(end-offset*H,{weekday:'short'})+' '+clock(end-offset*H)}
function controls(){
 const set=pack?[['drift','Drift'],['current','Current'],['wind','Wind'],['off','Off']]:[];
 $('layers').hidden=!pack;
 $('layers').innerHTML=set.map(([v,t])=>`<button aria-pressed="${layer===v}" onclick="setLayer('${v}')">${t}</button>`).join('');
 let time='';
 if(pack){
  const playing=Boolean(playTimer);
  time=`<div class="timehead"><label for="hour">${layer==='off'?'Flow hidden':layer==='drift'?'Estimated drift':layer==='wind'?'Wind forecast':'Current forecast'}</label>
   <div class="range"><button class="plain" id="playback" title="Replay the 24 hours before noon" aria-label="${playing?'Stop replay':'Replay hours'}" onclick="loop()">${icon(playing?'pause':'play',18)}</button><input id="hour" type="range" aria-label="Hour on map" min="0" max="24" step="1" value="${24-offset}" oninput="setHour(+this.value)"><b id="when">${activeTime()}</b><button id="motion" title="Toggle moving flow lines" aria-label="Toggle flow motion" aria-pressed="${motion}" class="plain" onclick="toggleMotion()">${motion?'Pause':'Animate'}</button></div></div>`;
 }else{
  time=`<div class="timehead"><b>${busy?'Loading live data':'No live weather'}</b><span id="progress" class="muted">${busy?'Wind & sea':'No rankings available'}</span></div>`
 }
 $('timeline').innerHTML=time+`<div class="daygrid">${schedule.map((t,i)=>`<button class="day" aria-pressed="${t===end}" title="${week[i]?.past?'Past window':week[i]?.best?esc(describe(week[i].best.s)):'No qualifying result'}" aria-label="${pretty(t)}" onclick="daySelected(${t})"><span>${i?fmt(t,{weekday:'short'}):'Today'}</span><b>${fmt(t,{day:'numeric',month:'short'})}</b><span class="bar"><span style="width:${week[i]?.past?0:Math.min(100,(week[i]?.best?.rank||0)/(topDay?.best.rank||1)*100)}%"></span></span></button>`).join('')}</div>`;
 if(!pack)$('timeline').querySelector('.daygrid').hidden=true;
 if(pack&&layer==='off')$('timeline').querySelector('.timehead').hidden=true;
}
function setLayer(v){layer=v;if(v==='off')stopLoop();controls();resizeMap();panels()}
function setHour(h){
 offset=24-h;if(layer==='off'){layer='drift';controls()}
 $('hour').value=h;$('when').textContent=activeTime();restartFlow();
}
function toggleMotion(){motion=!motion;controls();restartFlow()}
function stopLoop(){clearInterval(playTimer);playTimer=null}
function loop(){
 if(playTimer)stopLoop();
 else{setHour(0);playTimer=setInterval(()=>{setHour(25-offset);if(offset===0){stopLoop();controls()}},950)}
 controls()
}
function roadText(){
 const s=selectedRow?.s;if(!s)return;
 const r=routes.get(s.id),el=$('road'),btn=$('routeBtn');
 btn.disabled=gettingRoute;
 if(gettingRoute&&!r){btn.innerHTML='Routing…';return}
 if(!r)return;
 if(r.error){el.innerHTML='<div class="tiny amber">No verified route to a nearby road. Check Google Maps.</div>';return}
 const min=Math.round(r.seconds/60),duration=(min>=60?Math.floor(min/60)+' hr ':'')+min%60+' min';
 btn.innerHTML=icon('car')+'Route details';btn.onclick=routeInfo;
 el.innerHTML=`<b>${duration}</b> · ${r.miles} mi ${ferryPort(s)?'to Mallaig':'by route'}<div class="tiny">OSRM estimate, no traffic. Road ends ${r.gap<.1?'within 100 m':r.gap.toFixed(1)+' km'} from ${ferryPort(s)?'terminal':'point'}. ${s.island?'Check ferry times separately.':''}</div><div class="tiny">${routeCredit()}</div>`;
}
function routeInfo(){
 const s=selectedRow.s,r=routes.get(s.id);
 modal('Road route from Bradford',`<p>${esc(describe(s))}</p><p>${Math.round(r.seconds/60)} minutes for ${r.miles} miles to ${ferryPort(s)?'Mallaig ferry terminal':r.road?esc(r.road):'the matched road'}. The mapped road point is ${Math.round(r.gap*1000)} m from ${ferryPort(s)?'the ferry terminal':'the coastal coordinate'} in a straight line.</p><p>OSRM estimates normal driving on the road network. Check live traffic, ferry times, parking and foot access separately.</p>${link(mapsURL(roadPoint(s)),'Open Google Maps','btn primary')} <button onclick="routes.delete(${s.id});dlg.close();panels();markMap()">Hide route</button><p class="tiny">${routeCredit()}</p>`)
}
async function route(){
 const s=selectedRow.s;if(gettingRoute)return;
 if(Date.now()-lastRoute<1200)return toast('Please wait a moment before routing again.');
 gettingRoute=true;lastRoute=Date.now();roadText();
 try{routes.set(s.id,parseRoute(await getJSON(routeURL(roadPoint(s))),roadPoint(s)))}
 catch{routes.set(s.id,{error:true})}
 finally{
  gettingRoute=false;panels();
  if(selectedRow?.s===s&&routes.get(s.id)?.path)fitAll();else markMap()
 }
}
function routeCredit(){return link('https://routing.openstreetmap.de/about.html','OSRM / FOSSGIS')+' · '+link('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors')+' · '+link('https://www.openstreetmap.org/fixthemap','Fix the map')}

const num1=n=>finite(n)?n.toFixed(1):'Unknown';
const metric=(k,v)=>`<div class="metric"><span class="muted">${k}</span><b>${v}</b></div>`;
function detailInfo(){
 const r=selectedRow,s=r.s;
 const stats=pack?`<p>${pretty(end)} · 24 hours ending at 12 noon UK time. ${esc(reason(r))}</p>
 ${metric('Wind contribution',num1(r.wind)+' km')}
 ${metric('Current contribution',num1(r.current)+' km')}
 ${metric('Net push towards land',num1(r.net)+' km')}
 ${metric('Adjusted drift score',num1(r.rank)+' km')}
 ${metric('Passes shortlist screen',tripCandidate(r)?'Yes':'No')}
 ${metric('Nearest current sample',num1(r.offset)+' km from coast point')}
 ${metric('Highest waves near noon',finite(r.wave)?num1(r.wave)+' m'+(finite(r.waveDir)?' from '+dir(r.waveDir):''):'Unavailable')}
 ${metric('Peak gust near noon',finite(r.gust)?Math.round(r.gust/1.609344)+' mph':'Unavailable')}
 <p class="tiny">Positive values point inland. These distances represent local drift if conditions were uniform. Actual tracks can differ. Wave and gust peaks cover available samples within three hours of noon.</p>`:'';
 modal('About this stretch',`<p><strong>${esc(describe(s))}</strong><br>${coordinate(s.p)}</p>
 ${metric('Faces out to sea',dir(s.face)+' · '+s.face+'°')}
 ${metric('Direct from Bradford',Math.round(s.km/1.609344)+' mi')}
 ${metric('Clear water straight out',s.water[5]+(s.water[5]===120?'+':'')+' km')}
 ${stats}<p>Each point represents roughly 5 km of coast. It could be a cliff, an island or private land. Confirm public access before travelling.</p>
 <div class="actions">${link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(raw(s.p)),'Inspect on Maps','btn')}<button onclick="logbook(true)">Log search</button></div>
 <button class="plain" onclick="info()">How the model works</button>`)
}
function downloadFile(name,data,type='application/json'){
 const obj=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=obj;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(obj),3000)
}
function rowsCSV(name,rows){
 if(!rows.length)return;
 const fields=Object.keys(rows[0]),cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^([=+@\t\r]|-(?!\d))/,"'$1")+'"';
 downloadFile(name,[fields.join(','),...rows.map(r=>fields.map(k=>cell(r[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8');
}
function saveForecast(){
 if(!pack)return;
 const {stamp,w,m}=pack;
 downloadFile('Ambergris-forecast-'+stamp+'.json',JSON.stringify({credit:'Open-Meteo, Météo-France and EU Copernicus Marine Service, ECMWF, NOAA, DWD and UK Met Office. See https://open-meteo.com/en/license',stamp,w,m}));
}
function saveScores(){
 rowsCSV('ambergris-coasts-'+new Date(end*1000).toISOString().slice(0,10)+'.csv',visible.map((r,i)=>({
  order:i+1,latitude:r.s.p[0],longitude:r.s.p[1],relative_label:describe(r.s),face:r.s.face,
  forecast_fetched_utc:pack?new Date(pack.stamp).toISOString():'',window_end_utc:pack?new Date(end*1000).toISOString():'',
  order_by:'sensitivity adjusted net push',passes_screen:tripCandidate(r),gust_mph:finite(r.gust)?(r.gust/1.609344).toFixed(1):'',direct_miles:(r.s.km/1.609344).toFixed(1),
  onshore_hours:r.towards,wind_km:r.wind?.toFixed(2),current_km:r.current?.toFixed(2),score_km:r.rank?.toFixed(3),
  peak_wave_m:r.wave,sources:'World Borders via mledoze ODbL 1.0 / Open-Meteo / Copernicus Marine / attribution in Ambergris Finder UK'
 })))
}
function coastFile(){downloadFile('coastal-points.json',JSON.stringify({credit:'World Borders via mledoze/countries. Derived database ODbL 1.0',columns:['lat','lon','normal_deg','region','not_gb_mainland','fetch_km_-75_to_75_step_15','sampling_cells'],region,...GEO}))}
function info(){
 modal('How it works',`<p>The dashboard compares all upcoming days and opens on the strongest qualifying stretch. Select a date to compare that day. Each bar shows its leading drift score relative to the best upcoming day. Past windows are available for review. Select a dot, search by coordinates or open a road route from Bradford. The map clock changes the flow display only.</p>
 <p><strong>This estimates conditions for wash-up.</strong> We don’t know where ambergris is at sea. A top rank cannot tell you the probability of finding any.</p>
 <p>${rnli}. Pins represent areas, not precise landing sites or safe access points. The 125-mile filter uses direct distance and may include crossings.</p>
 <details><summary>Search shortlist and drift only</summary>
 <p>Drift only ranks onshore transport in the 24 hours before noon. Search shortlist also asks for at least 14 hours of onshore flow, an adjusted score of at least 1 km and complete forecasts from 09:00 to 15:00, with forecast waves below 2 m and gusts below 30 mph throughout.</p>
 <p>These filters are my planning assumptions. They cannot determine safety or tidal access. Weather at the nearest offshore sample can differ from the shore.</p>
 <p>Two local cautions are flagged after calculation. I left a 7 km buffer around ${link(accessChecks[0].url,'Camber Sands')} and 9 km near ${link(accessChecks[1].url,'Kirkcudbright training area')} off the shortlist pending access checks. These approximate buffers do not establish legal boundaries. Other areas remain unverified.</p>
 <p>Only upcoming noon windows qualify for best day. A later date may change as forecasts update. The 32 km spacing keeps adjacent points from crowding the shortlist.</p></details>
 <details><summary>Coordinates and ranking</summary>
 <p>${points.length.toLocaleString('en-GB')} points spaced roughly 5 km apart on simplified Britain and Ireland outlines. Very sheltered bends and short stretches are omitted. A few smaller islands are missing. The map measures open water against these outlines only, up to 120 km. It does not account for the European mainland.</p>
 <p>${GEO.cells.length} offshore samples cover the area. Each coast point uses up to three nearby forecast cells selected along water paths. We weight them by inverse squared distance with an 8 km smoothing distance. A point needs 24 complete hours of paired data. Some stretches share a forecast.</p>
 <p>For each hour we add surface current and 1% of wind velocity, then take the component towards land. Wind comes from the stated bearing and current goes towards it. Waves and gusts are used in the search screen, without adding extra drift. The current product already includes wave effects.</p>
 <p>We try wind fractions of 0.5%, 1% and 2% at the estimated shore angle and 15° either side. Positive scores take the smaller of baseline drift, the third-lowest of nine results, and the open water available upwind of the combined drift. We multiply by the fraction of hours pointing inland. Uncertain positive results score zero. Negative net drift stays negative.</p>
 <p>These are modelling choices, uncalibrated against ambergris finds. The shortlist separates points by at least 32 km. Only after scoring do we add an island name or the nearest reference name within 35 km. Saved places, journey length and previous reports have no effect on the ranking.</p>
 </details>
 <details><summary>Reading the map</summary>
 <p>Amber marks your selection. Numbered pins correspond to the shortlist. Teal dots pass the selected screen. Grey dots are outside it. With no recent data there are no ranked pins.</p>
 <p>Hover over the sea to inspect speed and direction. Lines follow the interpolated direction at the time shown. Faster flow gets brighter, faster strokes. Animation is accelerated. These are streamlines from a forecast field, not measured tracks. Interpolation can smooth over channels, small islands and tidal changes. The map is unsuitable for navigation.</p>
 <p>Times use the London clock. Today’s noon window becomes retrospective after midday. The dashboard requests Open-Meteo on opening unless this browser downloaded a forecast in the last three hours. It refreshes every three hours while open. If a refresh fails we label saved data and discard it after 12 hours.</p></details>
 <details><summary>Data, routing and privacy</summary>
 <p>${link('https://open-meteo.com/en/docs','Open-Meteo weather')} and ${link('https://open-meteo.com/en/docs/marine-weather-api','marine forecast')} · Generated using E.U. Copernicus Marine Service Information (${link('https://doi.org/10.48670/moi-00017','waves')}, ${link('https://doi.org/10.48670/moi-00016','currents')}). Météo-France, ECMWF, NOAA NCEP, DWD and UK Met Office. ${link('https://open-meteo.com/en/license','Data licences')}. Personal, non-commercial use.</p>
 <p>Coast outlines adapted from ${link('https://github.com/mledoze/countries','World Borders via mledoze/countries')}, ${link('https://opendatacommons.org/licenses/odbl/1-0/','ODbL 1.0')}. <button class="plain" onclick="coastFile()">Download the derived database</button></p>
 <p>${routeCredit()}. Drive time sends central Bradford and the selected coordinate to the route provider. For Eigg, Rùm and Canna the destination is Mallaig ferry terminal. Google Maps opens separately with the driving destination. Traffic, parking, walking and ferry schedules are not modelled. Bookmarks and searches stay in this browser.</p></details>
 <div class="actions"><button onclick="saveScores()" ${pack?"":"disabled"}>Export results</button><button onclick="saveForecast()" ${pack?"":"disabled"}>Save forecast data</button></div>`);
}
function logbook(add=false){
 if(add&&selectedRow){
  const s=selectedRow.s,today=new Date(days()[0]*1000).toISOString().slice(0,10);
  modal('Log a search',`<p>${esc(describe(s))}<br>${coordinate(s.p)}</p><form id="writeVisit">
   <label>Date<input type="date" name="date" max="${today}" value="${today}" required></label>
   <label>Time searching in minutes<input type="number" name="minutes" min="1" max="1440" required></label>
   <label>Result<select name="outcome"><option>No find</option><option>Possible find</option><option>Lab-confirmed</option><option>Ruled out</option></select></label>
   <label>Notes<input name="note" maxlength="500"></label><button class="primary">Save search</button></form>`);
  $('writeVisit').onsubmit=e=>{
   e.preventDefault();const item=Object.fromEntries(new FormData(e.target));
   const match=pack&&item.date===new Date(end*1000).toISOString().slice(0,10);
   historyRows.unshift({latitude:s.p[0],longitude:s.p[1],label:describe(s),...item,
    forecast_fetched:match?new Date(pack.stamp).toISOString():'',score:match?selectedRow.rank.toFixed(3):''});
   if(!write('visits',historyRows))toast('Session only. Export your log to keep a copy.');logbook()
  };return;
 }
 modal('Search log',`<p>Keep a record of searches, including days you find nothing. Entries stay in this browser.</p>
 ${selectedRow?`<button class="primary" onclick="logbook(true)">Log selected stretch</button>`:''}
 ${historyRows.length?`<button onclick="rowsCSV('searches.csv',historyRows)">Export log</button>`:''}
 ${historyRows.map((r,i)=>`<div class="record"><b>${esc(r.label)}</b><p>${esc(r.date)} · ${esc(r.minutes)} min · ${esc(r.outcome)}</p>${esc(r.note)} <button class="plain" onclick="removeVisit(${i})">Remove</button></div>`).join('')}`)
}
function removeVisit(i){
 modal('Remove this entry?',`<p>${esc(historyRows[i].label)} · ${esc(historyRows[i].date)}</p><button onclick="historyRows.splice(${i},1);write('visits',historyRows);logbook()">Remove</button> <button onclick="logbook()">Cancel</button>`)
}
function fresh(p,hours){return p&&finite(p.stamp)&&Date.now()>=p.stamp-5000&&Date.now()-p.stamp<hours*3600000}
function useful(p){
 return p&&Array.isArray(p.w)&&Array.isArray(p.m)&&GEO.cells.slice(0,GEO.near).some((_,i)=>cellDay(p,i,firstDay()));
}
function paired(p){
 return GEO.cells.slice(0,GEO.near).filter((_,i)=>cellDay(p,i,firstDay())).length
}
function usePack(p,saved){
 pack=p;fromCache=!!p&&saved;memo.clear();
 stopLoop();offset=0;if(!manual)focused=null;
}
async function refresh(){
 if(busy)return;
 if(lastPull&&Date.now()-lastPull<65000){toast('Please wait a minute between refreshes.');return}
 lastPull=Date.now();busy=true;note='';paintStatus();
 try{
  const next=await download((n,total)=>{
   $('status').textContent='Loading '+Math.round(n/total*100)+'%';
   if($('progress'))$('progress').textContent=n+' / '+total+' batches'
  });
  lastAttempt={error:next.error};
  if(!useful(next))throw Error(next.error||'No complete pairs of wind and current data');
  const n=paired(next);
  if(n<GEO.near*.8){
   if(fresh(pack,12)&&paired(pack)>n)throw Error('Partial response. Kept the more complete forecast.');
   note='Partial coverage. Only stretches with data are compared.';
  }else if(next.error)note='Some requests failed. Only available forecasts are ranked.';
  next.stamp=Date.now();usePack(next,false);write('cache',next);
 }catch(e){
  lastAttempt={error:e.message};
  if(!fresh(pack,12))usePack(null,false);
  fromCache=!!pack;
  note=e.message.includes('429')?'Provider limit reached. Retry later.':'Wind or current feed unavailable.';
 }finally{
  busy=false;if(!pack)layer='drift';render()
 }
}
function checkClock(){
 let changed=false;
 const nextDays=days();
 if(schedule[0]!==nextDays[0]){
  schedule.splice(0,7,...nextDays);end=firstDay();offset=0;stopLoop();focused=null;manual=false;autoDay=true;memo.clear();changed=true
 }
 if(pack&&!fresh(pack,12)){usePack(null,false);layer='drift';changed=true}
 if(week.some(d=>d.past!==(d.t<=Date.now()/1000)))changed=true;
 if(changed)render();
 if((!pack||!fresh(pack,3))&&Date.now()-lastPull>=(pack?3*3600000:15*60000))refresh()
}
function boot(){
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
 let saved=null;
 try{const old=read('cache',null);if(fresh(old,12)&&useful(old))saved=old}catch{}
 if(saved)usePack(saved,true);
 attachMap();busy=!pack;render();busy=false;
 if(!fresh(saved,3))refresh();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkClock();restartFlow()}});
 setInterval(()=>{if(!document.hidden)checkClock()},60000);
}
boot();
