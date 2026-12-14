'use strict';
const BR=[53.795,-1.759],H=3600,DAY=86400,R=Math.PI/180,PI=Math.PI,finite=Number.isFinite,
 sin=a=>Math.sin(a*R),cos=a=>Math.cos(a*R),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),
 dir=a=>'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')[Math.round((a+720)/22.5)%16],
 region=['England','Wales','Scotland','Northern Ireland','Republic of Ireland'];
function km(a,b){
 const v=sin((a[0]-b[0])/2)**2+cos(a[0])*cos(b[0])*sin((a[1]-b[1])/2)**2;
 return 12742*Math.asin(Math.min(1,Math.sqrt(v)));
}
function bearing(a,b){return (360+Math.atan2((b[1]-a[1])*cos(a[0]),b[0]-a[0])/R)%360}
const points=GEO.sites.map((p,id)=>({p,id,face:p[2],country:p[3],island:!!p[4],water:p[5],links:p[6],km:km(p,BR)}));
const fmt=(unix,opts)=>new Date(unix*1000).toLocaleString('en-GB',{timeZone:'Europe/London',...opts});
function days(now=Date.now()/1000){
 const today=fmt(now,{day:'2-digit',month:'2-digit',year:'numeric'}).split('/').reverse().join('-');
 return Array.from({length:7},(_,i)=>{
   const u=Date.parse(today+'T12:00:00Z')/1000+DAY*i;
   return u+(12-Number(fmt(u,{hour:'2-digit',hourCycle:'h23'})))*H;
 });
}
function coordinate(p){return p[0].toFixed(4)+'°N  '+Math.abs(p[1]).toFixed(4)+'°'+(p[1]<0?'W':'E')}
function raw(p){return p.slice(0,2).map(n=>n.toFixed(4)).join(',')}
function ferryPort(s){return [23,24,26].includes(GEO.ring[s.id])}
function roadPoint(s){return ferryPort(s)?[57.0068,-5.8281]:s.p}
const descriptions=new Map();
function describe(s){
 if(!descriptions.has(s.id)){
  let best=35,place;
  for(const loc of GEO.labels){const d=km(s.p,loc); if(d<best){best=d;place=loc}}
  let where=region[s.country];
  if(place)where=(best<2?'Near ':Math.round(best)+' km '+dir(bearing(place,s.p))+' of ')+place[2]+' · '+region[s.country];
  else where=dir(s.face)+'-facing coast · '+where;
  const isle=GEO.isles[GEO.ring[s.id]];
  if(isle)where=isle+' · '+dir(s.face)+'-facing coast, '+region[s.country];
  descriptions.set(s.id,where);
 }
 return descriptions.get(s.id);
}
const apiFields=[['wind_speed_10m','wind_direction_10m','wind_gusts_10m'],['ocean_current_velocity','ocean_current_direction','wave_height','wave_direction']];
function urlFor(group,marine){
 const url=marine?'https://marine-api.open-meteo.com/v1/marine':'https://api.open-meteo.com/v1/forecast';
 const qs=new URLSearchParams({latitude:group.map(a=>a[0]).join(','),longitude:group.map(a=>a[1]).join(','),hourly:apiFields[+marine].join(','),past_days:2,forecast_days:7,cell_selection:'sea',timezone:'GMT',timeformat:'unixtime'});
 return url+'?'+qs;
}
function parseFeed(data,isSea,request,now){
 const a=data?.hourly,u=data?.hourly_units,f=apiFields[+isSea],p=[data?.latitude,data?.longitude];
 if(!a||!u||!p.every(finite)||km(request,p)>28||!Array.isArray(a.time)||!a.time.length||!a.time.every((t,i)=>finite(t)&&t===a.time[0]+i*H))return null;
 if(a.time[0]>now||a.time.at(-1)<now-2*H||!f.slice(0,2).every(k=>Array.isArray(a[k])&&a[k].length===a.time.length))return null;
 const conv=k=>({'km/h':1,'kmh':1,'m/s':3.6,'mph':1.609344,kn:1.852,knots:1.852})[u[k]];
 const scale=conv(f[0]); if(!scale)return null;
 const extra=isSea?(u[f[2]]==='m'?1:0):conv(f[2]);
 const pos=(x,m)=>finite(x)&&x>=0&&m?Math.round(x*m*1000)/1000:null;
 const angle=x=>finite(x)&&x>=0&&x<=360?x:null;
 let v=a[f[0]].map(x=>pos(x,scale)),d=a[f[1]].map(angle);
 if(!v.some((x,i)=>x!==null&&(x===0||d[i]!==null)))return null;
 return {t:a.time[0],p,v,d,a:(a[f[2]]||[]).map(x=>pos(x,extra)),b:(a[f[3]]||[]).map(angle)};
}
async function getJSON(url,ms=14000){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
 try{
  const r=await fetch(url,{signal:ctrl.signal,credentials:'omit',cache:'no-store'});
  if(!r.ok)throw Error('HTTP '+r.status);
  return await r.json();
 }finally{clearTimeout(timer)}
}
async function download(progress){
 let pack={stamp:Date.now(),w:[],m:[]},queue=[],done=0,errors=new Set();
 for(let j=0;j<GEO.cells.length;j+=23)for(let m of [false,true])queue.push([j,m]);
 const total=queue.length;
 async function worker(){
  while(queue.length){
   let [j,m]=queue.shift(),group=GEO.cells.slice(j,j+23);
   try{
    let data=await getJSON(urlFor(group,m));
    if(!Array.isArray(data))data=[data];
    if(data.length!==group.length)throw Error('Unexpected coverage');
    data.forEach((r,i)=>{pack[m?'m':'w'][i+j]=parseFeed(r,m,group[i],pack.stamp/1000)});
   }catch(e){errors.add(e.name==='AbortError'?'Timeout':e.message);if(e.message==='HTTP 429')queue.length=0}
   progress(++done,total);
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 pack.error=Array.from(errors).join(' · ');return pack;
}
// Wind is given FROM, marine current is given TO. Both become east/north in km/h.
function vector(series,t,sign){
 if(!series)return null;
 const i=(t-series.t)/H,s=series.v[i],b=series.d[i];
 if(!finite(s)||(s!==0&&!finite(b)))return null;
 return [sign*s*sin(b||0),sign*s*cos(b||0)];
}
function sample(pack,i,t,mode){
 const w=vector(pack.w[i],t,-1),c=vector(pack.m[i],t,1);
 if(mode==='wind')return w;
 if(mode==='current')return c;
 return w&&c?[c[0]+w[0]*.01,c[1]+w[1]*.01]:null;
}
function cellDay(pack,i,end){
 const w=pack.w[i],m=pack.m[i];if(!w||!m||km(w.p,m.p)>32)return null;
 const series=[];let wave=null,gust=null,waveDir=null,waveCount=0,gustCount=0;
 for(let t=end-24*H;t<end;t+=H){
  const v=vector(w,t,-1),u=vector(m,t,1);
  if(!v||!u)return null;
  series.push([v[0],v[1],u[0],u[1]]);
 }
 for(let t=end-3*H;t<=end+3*H;t+=H){
  const height=m.a[(t-m.t)/H],speed=w.a[(t-w.t)/H];
  if(finite(height))waveCount++;if(finite(speed))gustCount++;
  if(finite(height)&&(wave===null||height>wave)){wave=height;waveDir=m.b[(t-m.t)/H]}
  if(finite(speed))gust=Math.max(gust||0,speed);
 }
 return {series,wave:waveCount===7?wave:null,gust:gustCount===7?gust:null,waveDir,p:m.p,wp:w.p};
}
function score(s,cells){
 const matches=[];
 for(let i of s.links){
  const c=cells[i];if(!c)continue;
  const d=km(c.p,s.p),offset=Math.max(d,km(c.wp,s.p));
  if(offset>48)continue;
  matches.push({c,offset,d,wt:1/(d*d+64)});
 }
 if(!matches.length)return null;
 matches.sort((a,b)=>b.wt-a.wt);
 const norm=matches.reduce((sum,a)=>sum+a.wt,0);
 const v=[0,0,0,0],sx=-sin(s.face),sy=-cos(s.face);let towards=0;
 for(let j=0;j<24;j++){
  let x=0,y=0;
  for(const a of matches){
   const h=a.c.series[j],q=a.wt/norm;
   for(let k=0;k<4;k++)v[k]+=q*h[k];
   x+=q*(h[2]+.01*h[0]);y+=q*(h[3]+.01*h[1]);
  }
  if(x*sx+y*sy>0)towards++;
 }
 const wind=(v[0]*sx+v[1]*sy)*.01,current=v[2]*sx+v[3]*sy;
 const trials=[];
 for(const f of [-15,0,15])for(const w of [.005,.01,.02]){
  trials.push(-(v[0]*w+v[2])*sin(s.face+f)-(v[1]*w+v[3])*cos(s.face+f));
 }
 trials.sort((a,b)=>a-b);
 const net=wind+current;
 const upstream=(Math.atan2(-v[0]*.01-v[2],-v[1]*.01-v[3])/R-s.face+540)%360-180;
 const reach=s.water[clamp(Math.round(upstream/15)+5,0,10)];
 const stable=trials[2]>0&&net>0;
 const rank=Number((net>0?Math.min(net,Math.max(0,trials[2]),reach)*towards/24:net).toFixed(6));
 const {wave,gust,waveDir}=matches[0].c;
 return {s,rank,stable,wind,current,net,towards,reach,offset:matches[0].d,wave,gust,waveDir};
}
function assess(pack,end){
 const cells=GEO.cells.map((_,i)=>cellDay(pack,i,end));
 return points.map(s=>score(s,cells)).filter(Boolean).sort((a,b)=>b.rank-a.rank||b.net-a.net||a.s.id-b.s.id);
}
function shortlist(rows,n=5,gap=32){
 const choices=[];
 for(const item of rows){
  if(choices.every(r=>km(r.s.p,item.s.p)>=gap))choices.push(item);
  if(choices.length===n)break;
 }
 return choices;
}
function routeURL(p){
 return 'https://routing.openstreetmap.de/routed-car/route/v1/driving/'+BR[1]+','+BR[0]+';'+p[1]+','+p[0]+'?overview=simplified&geometries=geojson&steps=false';
}
function mapsURL(p){
 return 'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin:raw(BR),destination:raw(p),travelmode:'driving'});
}
function parseRoute(body,p){
 const r=body?.routes?.[0],w=body?.waypoints?.[1],path=r?.geometry?.coordinates;
 if(body?.code!=='Ok'||!Array.isArray(path)||path.length<2||!path.every(a=>Array.isArray(a)&&a.length===2&&a.every(finite))||!finite(r.duration)||!finite(r.distance)||r.duration<=0||r.distance<=0)throw Error('No road route');
 const last=path.at(-1),gap=Math.max(km([last[1],last[0]],p),finite(w?.distance)?w.distance/1000:0);
 if(gap>3||km([path[0][1],path[0][0]],BR)>2)throw Error('No nearby road');
 return {seconds:r.duration,miles:Math.round(r.distance/1609.344),gap,path,road:typeof w?.name==='string'?w.name:''};
}
