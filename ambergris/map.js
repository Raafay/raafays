const $=id=>document.getElementById(id);
const base=$('base').getContext('2d'),flow=$('flow').getContext('2d'),pins=$('pins').getContext('2d');
const merc=lat=>Math.asinh(Math.tan(lat*R))/R,latAt=y=>Math.atan(Math.sinh(y*R))/R;
let W=0,Y=0,X0=0,Y0=0,mx=-4.4,my=(merc(49.9)+merc(60.9))/2,fit=1,z=1,zoom=1;
const xy=p=>[X0+(p[1]-mx)*z,Y0+(my-merc(p[0]))*z],ll=(x,y)=>[latAt(my-(y-Y0)/z),mx+(x-X0)/z];
const screen=(x,y,m=10)=>x>=-m&&x<=W+m&&y>=-m&&y<=Y+m;
let landPath,inspect=null,streams=[],frame=0,animation=0,pending=0,marks=[],moved=false;
const path=(ctx,a,b)=>{ctx.moveTo(...a);ctx.lineTo(...b)};
function circle(ctx,x,y,r,c,stroke,line=1){
 ctx.beginPath();ctx.arc(x,y,r,0,2*PI);
 if(c){ctx.fillStyle=c;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}
}
function lettering(ctx,t,x,y,col,sz=13,mono=false,align='center',weight=550){
 ctx.font=weight+' '+sz+'px '+(mono?'Menlo,Consolas,monospace':'-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif');
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#071321b8';ctx.strokeText(t,x,y);ctx.fillStyle=col;ctx.fillText(t,x,y)
}
function resizeMap(){
 const box=$('map').getBoundingClientRect(),scale=Math.min(window.devicePixelRatio||1,2);
 W=box.width;Y=box.height;if(W<1||Y<1)return;
 for(const ctx of [base,flow,pins]){
  ctx.canvas.width=Math.round(W*scale);ctx.canvas.height=Math.round(Y*scale);ctx.setTransform(scale,0,0,scale,0,0);
 }
 const bottom=$('timeline').getBoundingClientRect().height+42;
 X0=W/2;Y0=(Y-bottom+64)/2;
 fit=Math.min((W-74)/13.5,Math.max(135,Y-bottom-82)/(merc(60.9)-merc(49.9)));z=fit*zoom;
 redraw();
}
function contextMap(){
 const ctx=base;ctx.clearRect(0,0,W,Y);
 const ocean=ctx.createRadialGradient(X0,Y0,0,X0,Y0,Math.max(W,Y)*.71);
 ocean.addColorStop(0,'#102d42');ocean.addColorStop(1,'#071421');
 ctx.fillStyle=ocean;ctx.fillRect(0,0,W,Y);
 const step=z<42?3:z<85?2:z<170?1:z<360?.5:z<720?.25:.1;
 ctx.lineWidth=1;ctx.strokeStyle='#5896bf22';ctx.beginPath();
 const p0=ll(0,Y),p1=ll(W,0);
 for(let i=Math.ceil(p0[1]/step);i<=p1[1]/step;i++){const [x]=xy([0,i*step]);path(ctx,[x,0],[x,Y])}
 for(let i=Math.ceil(p0[0]/step);i<=p1[0]/step;i++){const [,y]=xy([i*step,0]);path(ctx,[0,y],[W,y])}
 ctx.stroke();
 for(let i=Math.ceil(p0[0]/step);i<=p1[0]/step;i++){const [,y]=xy([i*step,0]);if(y>90&&y<Y-135)lettering(ctx,(+(i*step).toFixed(2))+'°N',10,y,'#829fb4',12,true,'left',400)}
 landPath=new Path2D();
 for(const ring of GEO.lines){
  ring.forEach(([lng,lat],i)=>{const [x,y]=xy([lat,lng]);if(i)landPath.lineTo(x,y);else landPath.moveTo(x,y)});landPath.closePath()
 }
 ctx.lineJoin='round';
 for(const [width,c] of [[24,'#2882a013'],[12,'#3898af18'],[5,'#419ab927'],[1.8,'#6194a6']]){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke(landPath)}
 ctx.fillStyle='#263947';ctx.fill(landPath,'evenodd');
 ctx.strokeStyle='#6c92a5';ctx.lineWidth=1;ctx.stroke(landPath);
 for(const [lat,lng,name] of [[57.1,-4.12,'SCOTLAND'],[52.5,-1.29,'ENGLAND'],[52.2,-3.63,'WALES'],[53.22,-8.13,'IRELAND'],[54.65,-6.65,'N. IRELAND']]){
  const [x,y]=xy([lat,lng]);if(screen(x,y)&&(z>38||!name.includes('WALES')&&!name.startsWith('N.'))){
   lettering(ctx,name,x,y,'#bfd1dc',z<42?12:13,true,'center',500);
  }
 }
 for(const [lat,lng,name] of [[56.6,-10.5,'NORTH ATLANTIC'],[55.6,1.55,'NORTH SEA'],[53.9,-4.91,'IRISH SEA'],[50.55,-8,'CELTIC SEA']]){
  const [x,y]=xy([lat,lng]);if(screen(x,y,-48)&&(name!=='IRISH SEA'||z>65))lettering(ctx,name,x,y,'#8cb2cb',12,true,'center',400);
 }
 const px=z/(111.2*cos(latAt(my))),dist=[.2,.5,1,2,5,10,20,50,100,200,500,1000].filter(a=>a*px<96).pop()||.1;
 $('scale').style.width=dist*px+'px';$('scale').textContent=dist+' km';
}
function blankSea(ctx){
 let p=new Path2D();p.rect(0,0,W,Y);p.addPath(landPath);ctx.clip(p,'evenodd');
}
// Create a sampled field from the nearest four valid marine grid locations.
// Distances here are local kilometres, direction/speed components stay in km/h.
function fieldAt(t,layer){
 const anchors=[];
 GEO.cells.forEach((p,i)=>{
  let v=sample(pack,i,t,layer);
  if(!v)return;
  let q=layer==='wind'?pack.w[i].p:pack.m[i].p;
  anchors.push([q[0],q[1],v[0],v[1]]);
 });
 const step=clamp(Math.round(z/6),9,30),cols=Math.ceil(W/step)+1,rows=Math.ceil(Y/step)+1,grid=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const [y,x]=ll(i*step,j*step),f=cos(y),best=[];
  for(const a of anchors){
   let dy=(y-a[0])*111.2,dx=(x-a[1])*111.2*f,d=dx*dx+dy*dy;
   if(d>10000||best.length===4&&best[3][0]<=d)continue;
   let h=0;while(h<best.length&&best[h][0]<d)h++;
   best.splice(h,0,[d,a]);if(best.length>4)best.pop()
  }
  if(!best.length){grid.push(null);continue}
  let u=0,v=0,total=0;
  for(const [d,a] of best){const w=1/(d+52);u+=a[2]*w;v-=a[3]*w;total+=w}
  grid.push([u/total,v/total]);
 }
 return (x,y)=>{
  const a=x/step,b=y/step,i=Math.floor(a),j=Math.floor(b),n=j*cols+i;
  if(i<0||i>=cols-1||j<0||j>=rows-1)return;
  const r=a-i,s=b-j,aa=grid[n],bb=grid[n+1],cc=grid[n+cols],dd=grid[n+cols+1];
  if(!aa||!bb||!cc||!dd)return;
  const interp=k=>(aa[k]*(1-r)+bb[k]*r)*(1-s)+(cc[k]*(1-r)+dd[k]*r)*s;
  const u=interp(0),v=interp(1),speed=Math.hypot(u,v);
  if(speed<.008)return;
  return [u/speed,v/speed,speed];
 }
}
function makeStreams(){
 streams=[];inspect=null;if(!pack||layer==='off')return;
 const read=fieldAt(end-offset*H,layer),space=clamp(Math.sqrt(W*Y/1300),16,28);
 inspect=read;let seed=137;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const sx=base.canvas.width/W,sy=base.canvas.height/Y;
 const land=(x,y)=>base.isPointInPath(landPath,x*sx,y*sy,'evenodd');
 for(let yy=0;yy<Y;yy+=space)for(let xx=0;xx<W;xx+=space){
  let x=xx+rand()*space,y=yy+rand()*space;
  if(land(x,y))continue;
  const line=[[x,y]],limit=9+Math.floor(rand()*13);let speed=0;
  for(let j=0;j<limit;j++){
   let a=read(x,y);if(!a)break;
   let b=read(x+a[0]*1.45,y+a[1]*1.45);if(!b)break;
   x+=b[0]*2.9;y+=b[1]*2.9;
   if(land(x,y))break;
   speed+=b[2];line.push([x,y]);
  }
  if(line.length>=5)streams.push({line,speed:speed/(line.length-1),phase:rand()})
 }
}
function paintFlow(now){
 const ctx=flow;ctx.clearRect(0,0,W,Y);
 if(!streams.length)return;
 ctx.save();blankSea(ctx);ctx.lineCap='round';ctx.lineJoin='round';
 const run=motion&&!document.hidden,colour=layer==='wind'?'197,221,255':layer==='current'?'92,191,255':'87,233,216';
 for(const {line,speed,phase} of streams){
  const r=clamp(speed/(layer==='wind'?40:2.6),0,1),n=line.length-1;
  ctx.beginPath();ctx.moveTo(...line[0]);for(let i=1;i<=n;i++)ctx.lineTo(...line[i]);
  ctx.lineWidth=.85+r*.5;ctx.strokeStyle='rgba('+colour+','+(.19+r*.34)+')';ctx.stroke();
  const f=run?((phase+now*(.004+.010*r)/n)%1)*n:n*.75,k=clamp(Math.floor(f),0,n-1);
  const [x0,y0]=line[k],[x1,y1]=line[k+1],x=x0+(x1-x0)*(f-k),y=y0+(y1-y0)*(f-k);
  const dx=(x1-x0)/2.9,dy=(y1-y0)/2.9;
  ctx.beginPath();ctx.moveTo(...line[Math.max(0,k-3)]);ctx.lineTo(x,y);
  ctx.moveTo(x-3.8*dx+2.1*dy,y-3.8*dy-2.1*dx);ctx.lineTo(x,y);ctx.lineTo(x-3.8*dx-2.1*dy,y-3.8*dy+2.1*dx);
  ctx.lineWidth=1.25;ctx.strokeStyle='rgba('+colour+','+(.68+r*.29)+')';ctx.stroke();
 }
 ctx.restore();
}
function animate(now){
 if(!motion||document.hidden||!streams.length){animation=0;return}
 if(now-frame>42){paintFlow(now);frame=now}animation=requestAnimationFrame(animate);
}
function restartFlow(){
 if(animation)cancelAnimationFrame(animation);animation=0;
 makeStreams();paintFlow(performance.now());if(motion&&streams.length&&!document.hidden)animation=requestAnimationFrame(animate);
}
function markMap(){
 const ctx=pins;ctx.clearRect(0,0,W,Y);
 const selected=selectedRow?.s;marks=[];

 const route=routes.get(selected?.id);
 if(route?.path){
  ctx.beginPath();route.path.forEach(([lng,lat],i)=>{if(i)ctx.lineTo(...xy([lat,lng]));else ctx.moveTo(...xy([lat,lng]))});
  ctx.lineWidth=5;ctx.strokeStyle='#111b25';ctx.stroke();ctx.lineWidth=2.6;ctx.strokeStyle='#ffbd5a';ctx.stroke()
 }
 for(const row of visible){
  const [x,y]=xy(row.s.p);if(!screen(x,y))continue;
  const bright=candidate(row);
  circle(ctx,x,y,zoom>3?3.2:1.6,!pack?'#7faabe':bright?'#63e6ce':'#7192ab');
 }
 let [bx,by]=xy(BR);if(screen(bx,by)){circle(ctx,bx,by,5.2,'white','#0b1725',2);lettering(ctx,'Bradford',bx+10,by-3,'#fff',13,false,'left',620)}
 const ranked=choices.map((r,i)=>({s:r.s,n:i+1}));
 if(selected&&!ranked.some(r=>r.s===selected))ranked.push({s:selected,n:null});
 ranked.sort((a,b)=>Number(a.s===selected)-Number(b.s===selected)||b.n-a.n);
 for(const a of ranked){
  const {s,n}=a;const [x,y]=xy(s.p),on=s===selected;
  if(!screen(x,y))continue;
  if(!on&&selected){const [px,py]=xy(selected.p);if(Math.hypot(px-x,py-y)<28)continue}
  if(!on&&marks.some(m=>Math.hypot(m.x-x,m.y-y)<23))continue;
  if(on){
   circle(ctx,x,y,23,'#f6b25520','#ffc26d99',1.25);
   for(let i=0;i<360;i+=90){ctx.beginPath();path(ctx,[x+18*sin(i),y+18*cos(i)],[x+27*sin(i),y+27*cos(i)]);ctx.strokeStyle='#ffcb7f';ctx.lineWidth=1.6;ctx.stroke()}
  }
  circle(ctx,x,y,on?13:11,on?'#ffc26d':'#102938',on?'#121c28':'#91f4e7',1.7);
  ctx.fillStyle=on?'#111a24':'#adfff2';ctx.font='bold 13px Menlo,Consolas,monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n||'•',x,y+.8);
  marks.push({x,y,s})
 }
}
function redraw(rebuild=true){
 if(!W||!Y)return;
 contextMap();markMap();
 if(rebuild)restartFlow();else {streams=[];inspect=null;flow.clearRect(0,0,W,Y);clearTimeout(pending);pending=setTimeout(restartFlow,90)}
}
function fitAll(){zoom=1;mx=-4.4;my=(merc(49.9)+merc(60.9))/2;z=fit;redraw()}
function fitArea(){
 if(area==='all'||!visible.length)return fitAll();
 const a=visible.map(r=>r.s.p[1]),b=visible.map(r=>merc(r.s.p[0]));
 const left=Math.min(...a),right=Math.max(...a),bottom=Math.min(...b),top=Math.max(...b);
 mx=(left+right)/2;my=(top+bottom)/2;
 zoom=clamp(Math.min((W-100)/(right-left+.01),(Y0-72)*2/(top-bottom+.01))/fit,1,8);
 z=fit*zoom;bound();redraw()
}
function locate(){
 if(!selectedRow)return toast('Select a stretch on the coast first.');
 const p=selectedRow.s.p;mx=p[1];my=merc(p[0]);zoom=Math.max(zoom,4.5);z=fit*zoom;redraw();
}
function zoomBy(f,x=X0,y=Y0){
 const before=ll(x,y);zoom=clamp(zoom*f,1,36);
 if(zoom===1)return fitAll();
 z=fit*zoom;mx=before[1]-(x-X0)/z;my=merc(before[0])+(y-Y0)/z;bound();redraw(false)
}
function bound(){mx=clamp(mx,-12,3);my=clamp(my,merc(49.3),merc(61.5))}
function nearestAt(x,y){
 for(let j=marks.length-1;j>=0;j--){const a=marks[j];if(Math.hypot(a.x-x,a.y-y)<15)return a.s}
 let best=20,s=null;
 for(let row of visible){const [u,v]=xy(row.s.p),d=Math.hypot(u-x,v-y);if(d<best){s=row.s;best=d}}
 return s;
}
function attachMap(){
 const c=$('pins'),touches=new Map();let drag=null,gap=0;
 const pos=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const separation=()=>{let [a,b]=[...touches.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
 c.addEventListener('wheel',e=>{if(e.ctrlKey||Math.abs(e.deltaY)>0){e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-130,130)*.0029),...pos(e))}},{passive:false});
 c.onpointerdown=e=>{
  if(e.button!==0)return;
  c.setPointerCapture(e.pointerId);touches.set(e.pointerId,pos(e));$('tooltip').hidden=true;
  if(touches.size===1){moved=false;drag={a:pos(e),mx,my}}
  else{moved=true;drag=null;gap=separation()}
 };
 c.onpointermove=e=>{
  const [x,y]=pos(e);
  if(touches.has(e.pointerId)){
   touches.set(e.pointerId,[x,y]);
   if(touches.size>1){let q=separation();if(q&&gap)zoomBy(q/gap,x,y);gap=q;return}
   if(!drag)return;
   if(Math.hypot(x-drag.a[0],y-drag.a[1])>3)moved=true;
   if(moved){mx=drag.mx-(x-drag.a[0])/z;my=drag.my+(y-drag.a[1])/z;bound();redraw(false)}return;
  }
  const s=nearestAt(x,y),tip=$('tooltip');tip.hidden=!s;c.style.cursor=s?'pointer':'grab';
  if(!s&&inspect&&!base.isPointInPath(landPath,x*base.canvas.width/W,y*base.canvas.height/Y,'evenodd')){
   const v=inspect(x,y);
   if(v){
    tip.hidden=false;
    const d=(Math.atan2(v[0],-v[1])/R+360)%360;
    tip.innerHTML=esc(layer==='wind'?'Wind':layer==='current'?'Current':'Estimated drift')+' towards '+dir(d)+'<span>'+v[2].toFixed(2)+' km/h · '+activeTime()+'<br>Interpolated forecast</span>';
    tip.style.left=clamp(x+12,5,W-250)+'px';tip.style.top=clamp(y-86,5,Y-100)+'px';
   }
  }
  if(s){tip.innerHTML=esc(describe(s))+'<span>'+coordinate(s.p)+'</span>';tip.style.left=clamp(x+12,5,W-250)+'px';tip.style.top=clamp(y-66,5,Y-100)+'px'}
 };
 c.onpointerup=e=>{
  if(!touches.has(e.pointerId))return;
  touches.delete(e.pointerId);
  if(!moved&&drag){const s=nearestAt(...pos(e));if(s)choose(s.id)}
  drag=null;
 };
 c.onpointercancel=e=>{touches.delete(e.pointerId);drag=null};c.onpointerleave=()=>$('tooltip').hidden=true;
 c.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')zoomBy(1.6);
  else if(e.key==='-')zoomBy(1/1.6);
  else if(e.key==='Home')fitAll();
  else if(e.key.startsWith('Arrow')){
   mx+=({'ArrowRight':65,'ArrowLeft':-65}[e.key]||0)/z;my+=({'ArrowUp':65,'ArrowDown':-65}[e.key]||0)/z;bound();redraw(false)
  }else return;
  e.preventDefault();
 };
 window.addEventListener('resize',resizeMap);
}
