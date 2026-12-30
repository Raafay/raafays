import { Ride, drive, lane, miles, badge } from './ride.js';
import { World } from './world.js';
import { Cockpit } from './instruments.js';
import { RideAudio } from './sound.js';
import { api, historyList, read, save, record, showBoard } from './ranks.js';

const el=id=>document.getElementById(id);
const panel=el('panel'),sound=new RideAudio(),cockpit=new Cockpit();
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let canvas=el('road'), world, ride=new Ride(), state='home', mode='';
let previous, session, result, brake=false, pointer=null, scale=1, frame=0;
let lastStage=1, notificationTimer, renderTimes=[];
let muted=read('muted',false);

function setSound(){
  el('sound').querySelector('use').setAttribute('href',muted?'#mute':'#volume');
  el('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
  sound.mute(muted);
}
el('sound').onclick=()=>{
  muted=!muted;
  if(!muted)sound.enable();
  setSound();save('muted',muted);
};
setSound();

function load(src) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);image.onerror=reject;image.src=src;
  });
}
function resize() {
  if(!world)return;
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1950000/(w*h)))*scale;
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  cockpit.resize();
  draw(0);
}
function draw(dt) {
  world.render(ride);
  cockpit.paint(ride,dt,state!=='home');
}
async function boot() {
  const [sky,trees]=await Promise.all([load('sky.webp'),load('trees.webp'),load('bike.webp')]);
  try {
    world=new World(canvas,{sky,trees});
    resize();
  } catch (err) {
    console.warn('Switching to canvas rendering.',err);
    const {Fallback}=await import('./fallback.js');
    const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
    world=new Fallback(canvas,{sky,trees});scale=.84;resize();
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});
  canvas.addEventListener('webglcontextrestored',()=>{world=new World(canvas,{sky,trees});resize()});
  window.addEventListener('resize',resize);
  el('start').disabled=false;
  el('start').querySelector('span').textContent='Ride';
}
boot().catch(error=>{console.error(error);el('start').hidden=true;el('error').hidden=false});

function ui(next) {
  state=next;document.body.dataset.state=next;el('game').scrollTop=0;
  el('home').hidden=el('backLink').hidden=next!=='home';
  for(const id of ['score','hud','steering','pause'])el(id).hidden=next!=='riding';
  brake=false;pointer=null;el('brake').classList.remove('down');
}
function notify(message){
  const note=el('callout');note.textContent=message;
  note.classList.remove('show');void note.offsetWidth;note.classList.add('show');
  clearTimeout(notificationTimer);notificationTimer=setTimeout(()=>note.classList.remove('show'),1450);
}
function startRun(){
  if(!world||el('start').disabled)return;
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(new Date());
  ride=new Ride(Number(day.replaceAll('-','')));
  session=api('start').catch(()=>null);result=null;
  lastStage=1;el('level').textContent='Stage 1';
  el('miles').textContent='0.00';el('callout').classList.remove('show');el('flash').classList.remove('hit');
  el('best').textContent=historyList.length?'Best '+miles(historyList[0].metres)+' mi':'';
  resume();
}
function resume() {
  panel.close();mode='';ui('riding');
  if(!muted)sound.enable();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  previous=performance.now();renderTimes.length=0;
  cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
}
function home(){
  panel.close();mode='';ui('home');
  ride=new Ride();draw(0);
}
function pause(){
  if(state!=='riding')return;
  cancelAnimationFrame(frame);sound.pause();ui('paused');dialog('paused');
}
function crash() {
  sound.crash();ui('crashed');
  const metres=Math.floor(ride.distance),rank=record(metres);
  result={metres,rank,posted:false};
  if(!reduced)el('flash').classList.add('hit');
  setTimeout(()=>dialog('crashed'),340);
}
function overtake(side,gap){
  sound.pass(side,gap);
  if(gap<.54)notify('Close pass');
}
function tick(now){
  if(state!=='riding')return;
  const lapse=(now-previous)/1000,dt=Math.min(.1,Math.max(0,lapse));
  previous=now;
  // Short physics substeps keep narrow passes consistent from 30 to 120 Hz.
  const steps=Math.ceil(dt*120);
  for(let j=0;j<steps&&!ride.hit;j++)ride.step(dt/steps,brake,overtake);
  draw(dt);
  if(ride.hit){crash();return}
  sound.update(ride.mph,drive(ride.mph).rpm,brake?0:1,dt);
  el('miles').textContent=miles(ride.distance);
  if(ride.stage!==lastStage){
    lastStage=ride.stage;el('level').textContent='Stage '+lastStage;
    notify('Stage '+lastStage+'  ·  '+badge(ride.distance));
  }
  renderTimes.push(lapse);
  if(renderTimes.length===24){
    const fps=24/renderTimes.reduce((a,b)=>a+b,0);
    if(fps<34 && scale>.56){scale=Math.max(.54,scale*(fps<20 ? .72 : .87));resize()}
    renderTimes.length=0;
  }
  frame=requestAnimationFrame(tick);
}

function dialog(view,boardData){
  mode=view;
  const board=view==='board',end=view==='crashed';
  el('kicker').textContent=end?(result.rank===1?'Personal best':'Ride over'):'M62 Rush';
  el('heading').textContent=board?'Leaderboard':end?miles(result.metres)+' mi':'Paused';
  el('closeDialog').hidden=el('board').hidden=!board;
  el('stats').hidden=el('go').parentElement.hidden=board;
  el('finish').hidden=!end;
  el('go').textContent=end?'Ride again':'Resume';
  el('viewBoard').hidden=!end;
  if(board)showBoard(false,boardData);
  else{
    const cells=end?[[badge(ride.distance),'Rank'],[ride.passes,'Overtakes'],[Math.floor(ride.peak)+' mph','Top speed']]:
      [[miles(ride.distance)+' mi','Distance'],[ride.passes,'Overtakes'],[ride.stage,'Stage']];
    el('stats').replaceChildren(...cells.map(([v,k])=>{
      const item=document.createElement('div'),value=document.createElement('b'),label=document.createElement('span');
      value.textContent=v;label.textContent=k;item.append(value,label);return item;
    }));
    if(end){
      const r=result;
      el('post').hidden=r.posted;el('post').disabled=!!r.pending;
      el('rankStatus').textContent=r.status||'Checking today’s leaderboard…';
      session.then(info=>{
        if(r!==result||r.posted||r.pending||r.status)return;
        el('post').hidden=!info;
        el('rankStatus').textContent=info?'Post to today’s leaderboard as '+info.alias+'?':'Rankings offline. Your distance is saved in My rides.';
      });
    }
  }
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  (board?el('closeDialog'):el('go')).focus({preventScroll:true});
}
function back(){
  if(mode==='board'){
    if(state==='home'){panel.close();mode=''}
    else dialog(state);
  }else if(state==='paused')resume();
  else if(state==='crashed')home();
}
el('post').onclick=async()=>{
  const r=result;r.pending=true;
  el('post').disabled=true;el('rankStatus').textContent='Posting distance…';
  try {
    const info=await session;
    if(!info)throw new Error();
    const board=await api('finish',{run:info.run,metres:r.metres});
    if(r!==result)return;
    r.posted=true;r.status='You’re #'+board.me.rank+' of '+board.count+' today as '+board.me.alias+'.';
    if(state==='crashed')dialog('board',board);
  }catch{
    if(r===result){
      r.status='Couldn’t post. Your distance is saved in My rides.';
      el('rankStatus').textContent=r.status;
    }
  }finally{
    r.pending=false;
    if(r===result)el('post').disabled=false;
  }
};
el('start').onclick=startRun;
el('go').onclick=()=>state==='paused'?resume():startRun();
el('ranks').onclick=el('viewBoard').onclick=()=>dialog('board');
el('leave').onclick=home;
el('pause').onclick=pause;
el('closeDialog').onclick=back;
panel.oncancel=e=>{e.preventDefault();back()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('blur',pause);
window.addEventListener('pagehide',pause);

function step(dir) {ride.steer((Math.round(ride.target/lane)+dir)*lane)}
function setBrake(isOn) {brake=isOn;el('brake').classList.toggle('down',brake)}
for(const id of ['left','right','steering']){
  const area=el(id);
  area.onpointerdown=e=>{
    if(state!=='riding'||pointer||e.button!==0)return;
    e.preventDefault();area.setPointerCapture(e.pointerId);
    const touch=pointer={id:e.pointerId,from:e.clientX,x:ride.target,drag:false};
    const dir=id==='left'?-1:id==='right'?1:e.clientX<innerWidth/2?-1:1;
    // Let a thumb start a drag on either side without briefly steering the wrong way.
    touch.tap=()=>{
      if(pointer===touch&&!touch.drag&&!touch.sent){step(dir);touch.sent=true}
    };
    if(id==='steering')setTimeout(touch.tap,75);
    else touch.tap();
  };
  area.onpointermove=e=>{
    if(!pointer||e.pointerId!==pointer.id||state!=='riding')return;
    const dx=e.clientX-pointer.from;
    if(Math.abs(dx)>10)pointer.drag=true;
    if(pointer.drag)ride.steer(pointer.x+dx*lane/Math.min(142,innerWidth*.215));
  };
  area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{
    if(pointer&&e.pointerId===pointer.id){
      if(e.type==='pointerup')pointer.tap();
      pointer=null;
    }
  };
  if(id!=='steering')area.onclick=e=>{if(!e.detail)step(id==='left'?-1:1)};
}
el('brake').onpointerdown=e=>{e.preventDefault();el('brake').setPointerCapture(e.pointerId);setBrake(true)};
el('brake').onlostpointercapture=el('brake').onpointerup=el('brake').onpointercancel=()=>setBrake(false);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(panel.open){
    if(state==='paused'&&mode==='paused'&&e.code==='KeyP'&&!e.repeat)resume();
    return;
  }
  if(e.target.closest('button,a')&&['Enter','Space'].includes(e.code))return;
  if(state==='home'&&['Space','Enter'].includes(e.code)&&!e.repeat){e.preventDefault();startRun();return}
  if(state!=='riding')return;
  if(['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowDown','KeyS','Space','Escape','KeyP'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='ArrowLeft'||e.code==='KeyA')step(-1);
  if(e.code==='ArrowRight'||e.code==='KeyD')step(1);
  if(['ArrowDown','KeyS','Space'].includes(e.code))setBrake(true);
  if(['KeyP','Escape'].includes(e.code))pause();
});
document.addEventListener('keyup',e=>{if(['ArrowDown','KeyS','Space'].includes(e.code))setBrake(false)});
