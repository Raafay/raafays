import {track,drawMap,section} from './track.js?v=4';
import {credits} from './credits.js?v=4';
import {Ride, lane, miles, clamp} from './ride.js?v=4';
import {routes, fleet, vehicleById, clock, plateNumber} from './specs.js?v=4';
import {World} from './world.js?v=4';
import {Cockpit} from './instruments.js?v=4';
import {RideAudio} from './sound.js?v=4';
import {Film} from './film.js?v=4';
import {drawVehicle, vehicleSize} from './garage3d.js?v=4';
import {api, historyList, read, save, record, showBoard} from './ranks.js?v=4';

const el=id=>document.getElementById(id);
const panel=el('panel'),sound=new RideAudio(),cockpit=new Cockpit(),film=new Film(el('film'));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let route=read('route','a406'),spec=vehicleById(read('car','r7'));
if(!Object.hasOwn(routes,route))route='a406';
let manual=read('manual',false),chase=read('chase',false),muted=read('muted',false);
let canvas=el('road'),world,ride=new Ride(5,route,spec.id,manual),state='home',mode='';
let previous,session,result,brake=false,pointer=null,scale=1,frame=0;
let notificationTimer,renderTimes=[],plate='',persistent=false;
let browsing=0,photoMode=0,navAt=-1,angle=-2.34,incline=.21,orbit=null,deskFrame;
const video=el('video');

function setSound(){
  el('sound').querySelector('use').setAttribute('href',muted?'#mute':'#volume');
  el('sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
  sound.mute(muted);
  save('muted',muted);
}
el('sound').onclick=()=>{
  muted=!muted;
  if(!muted)sound.enable();
  setSound();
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
  if(mode==='garage')drawModel();
  if(state==='replay')return;
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1950000/(w*h)))*scale;
  el('film').width=canvas.width=Math.max(2,Math.round(w*ratio/2)*2);
  el('film').height=canvas.height=Math.max(2,Math.round(h*ratio/2)*2);
  cockpit.resize();draw(0);
}
function draw(dt){
  const external=chase&&state!=='home';
  el('film').hidden=!external;el('bike').hidden=external;
  el('spray').hidden=external;
  if(external)film.draw(world,ride,plate);
  else {world.render(ride);cockpit.paint(ride,dt,state!=='home')}
  el('beam').style.opacity=ride.highBeam>.28||ride.highBeam>0&&ride.highBeam<.18?'1':'0';
}
async function boot() {
  const [sky,trees,photos]=await Promise.all([load('sky.webp'),load('trees.webp'),
    Promise.all(['saloon','hatch','suv'].map(id=>load('photos/'+id+'.jpg'))).catch(()=>null),
    load('bike.webp'),load('car.webp')]);
  try {
    world=new World(canvas,{sky,trees,photos});resize();
  }catch(err){
    console.warn('Using the Canvas renderer.',err);
    const {Fallback}=await import('./fallback.js?v=4');
    const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
    world=new Fallback(canvas,{sky,trees,photos});scale=.84;resize();
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});
  canvas.addEventListener('webglcontextrestored',()=>{world=new World(canvas,{sky,trees,photos});resize()});
  window.addEventListener('resize',resize);
  el('start').disabled=false;
  el('start').querySelector('span').textContent='Start';
  load('police.webp').catch(()=>{});
}

function ui(next){
  state=next;document.body.dataset.state=next;el('game').scrollTop=0;
  for(const id of ['home','backLink','plateButton'])el(id).hidden=next!=='home';
  for(const id of ['score','hud','steering','pause','camera'])el(id).hidden=next!=='riding';
  el('low').hidden=el('high').hidden=!manual;
  el('skip').hidden=next!=='replay';
  el('blockade').hidden=next!=='result'||!ride.hit;
  el('speed').hidden=!chase&&!manual;
  el('beam').style.opacity='0';
  pointer=null;setBrake(false);
}
function notify(message){
  const note=el('callout');note.textContent=message;
  note.classList.remove('show');void note.offsetWidth;note.classList.add('show');
  clearTimeout(notificationTimer);notificationTimer=setTimeout(()=>note.classList.remove('show'),1450);
}
function close(){
  panel.close();mode='';orbit=null;
  sound.pause();sound.select(spec.id);
}
function resetFilm(){
  video.pause();video.removeAttribute('src');video.hidden=true;
  film.reset();el('download').hidden=true;
}
function setup(){
  save('car',spec.id);save('route',route);save('manual',manual);
  el('carLabel').textContent=spec.short;
  el('thumb').src='photos/'+spec.id+'.jpg';
  el('routeType').textContent=route==='m25'?'Full lap':'Time trial';
  el('routeLabel').textContent=routes[route].label;
  el('gearLabel').textContent=manual?'Manual':'Auto';
  el('gearbox').setAttribute('aria-pressed',String(manual));
  el('bike').classList.toggle('car',!spec.bike);
  el('bike').querySelector('img').src=spec.bike?'bike.webp':'car.webp';
  document.querySelector('.touch').textContent=manual?'Drag to steer. Use − and + to shift.':'Hold and drag to steer. Pull down to brake.';
  document.querySelector('.keys').textContent=manual?'← → steer · ↓ brake · Q / E shift':'Drag or use ← → to steer. Hold ↓ to brake.';
}
function home(){
  cancelAnimationFrame(frame);close();resetFilm();ui('home');setup();
  ride=new Ride(5,route,spec.id,manual);result=null;
  if(world)resize();
}
function startRun(){
  if(!world||el('start').disabled)return;
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(new Date());
  ride=new Ride(Number(day.replaceAll('-','')),route,spec.id,manual);
  session=api('start',{route,vehicle:spec.id}).catch(()=>null);
  result=null;navAt=-1;
  el('callout').classList.remove('show');el('flash').classList.remove('hit');
  const best=historyList(route)[0];
  el('best').textContent=best?'Best '+clock(best.ms):'';
  el('unit').textContent=routes[route].label;
  resume();
}
function resume(){
  close();resetFilm();ui('riding');
  if(!muted)sound.enable();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  hud();resize();film.remember(ride);
  previous=performance.now();renderTimes.length=0;
  cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
}
function pause(){
  if(state!=='riding')return;
  cancelAnimationFrame(frame);sound.pause();ui('paused');dialog('paused');
}
function conclude(){
  result={metres:Math.floor(ride.distance),ms:ride.ms,vehicle:spec.id,crashes:ride.crashes,
    checkpoint:!!ride.hit};
  if(!result.checkpoint)result.rank=record(route,result);
  if(ride.hit){
    sound.crash();
    if(!reduced)el('flash').classList.add('hit');
    replay(true);
  }else endScreen();
}
function endScreen(){
  cancelAnimationFrame(frame);film.stop();sound.pause();video.pause();video.hidden=true;
  ui('result');el('flash').classList.remove('hit');
  if(!ride.hit)draw(0);
  dialog('result');
}
function replay(first=false){
  close();ui('replay');
  el('film').hidden=false;el('bike').hidden=el('spray').hidden=true;
  if(!first&&film.url){
    video.hidden=false;video.src=film.url;video.muted=muted;
    video.onended=endScreen;
    video.play().catch(()=>{if(state==='replay'){video.hidden=true;animate()}});
  }else animate();
  function animate(){
    if(first)film.record(sound,(url,ext)=>{
      const a=el('download');a.hidden=false;a.href=url;a.download='M62-Rush-'+spec.id+'-crash.'+ext;
    });
    const start=performance.now();
    let last=-2.5,hit=false;
    function movie(now){
      if(state!=='replay')return;
      const t=(now-start)*.001-1.83;
      if(t>=2.4){endScreen();return}
      if(t-last>.028){
        const sample=film.sample(t);
        if(t<0)sound.update(sample.mph,sample.rpm,.82,.033);
        else if(!hit){sound.crash();hit=true}
        try{film.draw(world,sample,plate,t)}
        catch(error){console.warn('Replay unavailable',error);endScreen();return}
        last=t;
      }
      frame=requestAnimationFrame(movie);
    }
    frame=requestAnimationFrame(movie);
  }
}
el('skip').onclick=()=>{
  // Skipping must not offer the first half of a replay as the crash video.
  if(!film.url){film.stop();film.take=null}
  endScreen();
};
el('watch').onclick=()=>replay();
function overtake(side,gap){
  sound.pass(side,gap);
  if(gap<.54)notify('Close pass');
}
function hud(){
  el('miles').textContent=clock(ride.ms);
  el('level').textContent=miles(ride.length-ride.distance)+' mi left';
  if(navAt<0||Math.abs(navAt-ride.distance)>20){
    drawMap(el('navigator').getContext('2d'),route,ride.distance);
    el('roadName').textContent=section(route,ride.distance);
    navAt=ride.distance;
  }
  if(chase||manual){
    el('speed').textContent=(manual?'M':'D')+ride.gear+'   ·   '+Math.floor(ride.mph)+' mph'+(manual&&ride.rpm>=spec.red*.94&&ride.gear<spec.gears.length?'   ↑':'');
    el('speed').style.color=manual&&ride.rpm>=spec.red*.94?'#ffda35':'white';
  }
}
function tick(now){
  if(state!=='riding')return;
  const lapse=(now-previous)/1000,dt=Math.min(.15,Math.max(0,lapse));
  previous=now;
  const steps=Math.ceil(dt*120),gear=ride.gear;
  for(let j=0;j<steps&&!ride.hit&&!ride.finished;j++)ride.step(dt/steps,brake,overtake);
  film.remember(ride);draw(dt);hud();
  if(ride.hit||ride.finished){conclude();return}
  if(ride.gear!==gear)sound.shift(ride.gear>gear);
  sound.update(ride.mph,ride.rpm,brake?0:1,dt);
  renderTimes.push(lapse);
  if(renderTimes.length===24){
    const fps=24/renderTimes.reduce((a,b)=>a+b,0);
    if(fps<34 && scale>.56){scale=Math.max(.54,scale*(fps<20 ? .72 : .87));resize()}
    renderTimes.length=0;
  }
  frame=requestAnimationFrame(tick);
}

// Menus share one focus trap. Closing a sub-menu returns to the original result.
function dialog(view,data){
  mode=view;panel.dataset.view=view;
  const end=view==='result',board=view==='board',paused=view==='paused',sheet=end||paused;
  const track=routes[route],title=track.label+' · '+track.name;
  panel.classList.toggle('impact',end&&!!ride.hit);
  el('kicker').textContent=board||paused?title:end?
    (result.checkpoint?track.label+' · Crash':ride.finished?track.label+' · Finish':result.rank===1?'Personal best':'Run over'):
    view==='garage'?'Choose your vehicle':'M62 Rush';
  el('heading').textContent=({board:'Leaderboard',garage:'Garage',maps:'Choose a road',plate:'Driver plate',paused:'Paused'})[view]||
    (ride.finished?clock(ride.ms,true):miles(ride.distance)+' mi');
  el('closeDialog').hidden=sheet;
  el('studio').hidden=view!=='garage';el('maps').hidden=el('sources').hidden=view!=='maps';el('plateForm').hidden=view!=='plate';
  el('stats').hidden=el('options').hidden=!sheet;el('finish').hidden=!end;
  el('help').hidden=!paused;el('board').hidden=!board;
  if(board)showBoard(route,false,data);
  if(sheet){
    const check=end&&result.checkpoint;
    el('go').textContent=paused?'Resume':check?'Continue  +10 s':'Play again';
    el('viewBoard').hidden=!end||check;
    el('help').textContent='Drag to steer and pull down to brake. Tap the horn or flash to ask traffic to move left.'+
      (manual?' Tap − or + to change gear.':'')+' Each crash adds 10 seconds.'+
      (matchMedia('(pointer:fine)').matches?' Keyboard · H horn, F flash, C camera, P pause'+(manual?', Q / E gears.':'.'):'');
    const cells=[
      [clock(ride.ms),'Time'],
      [ride.finished?ride.crashes:ride.passes,ride.finished?'Crashes':'Overtakes'],
      [Math.floor(ride.peak)+' mph','Top speed']
    ];
    if(ride.finished)cells[0]=[miles(ride.distance)+' mi','Distance'];
    el('stats').replaceChildren(...cells.map(([v,k])=>{
      const item=document.createElement('div'),value=document.createElement('b'),label=document.createElement('span');
      value.textContent=v;label.textContent=k;item.append(value,label);return item;
    }));
    if(end){
      el('recap').textContent=spec.name+' · '+(ride.finished?'Finished':miles(ride.length-ride.distance)+' mi left');
      el('playback').hidden=!ride.hit;
      el('rankStatus').hidden=check;
      el('post').hidden=check||result.posted;
      el('post').disabled=!!result.pending;
      el('post').textContent=plate?'Post time as '+plate:'Set plate to post';
      el('rankStatus').textContent=result.status||(result.rank===1?'Personal best · ':'')+'Saved in My rides';
      const r=result;
      if(!check)session.then(info=>{
        if(!info&&r===result&&!r.status){
          r.status='Rankings offline. Saved in My rides.';
          el('post').hidden=true;el('rankStatus').textContent=r.status;
        }
      });
    }
  }
  if(!panel.open)panel.showModal();
  if(view==='garage')showCar(0);
  if(view==='plate')showPlate();
  panel.scrollTop=0;
  (sheet?el('go'):el('closeDialog')).focus({preventScroll:true});
}
function back(){
  if(mode==='paused')resume();
  else if(mode==='result')home();
  else if(state==='result')dialog('result');
  else close();
}
function drawModel(){
  if(mode!=='garage'||photoMode!==2)return;
  const model=el('model'),id=fleet[browsing].id;
  const scale=Math.min(2,devicePixelRatio||1);
  const w=model.width=Math.round(model.clientWidth*scale);
  const h=model.height=Math.round(model.clientHeight*scale);
  const [W,H,L]=vehicleSize(id);
  const width=.735*Math.min(w*W/L,h*W/(H+.31*L));
  const ctx=model.getContext('2d');
  const params={x:w*.5,y:h*.52+width*H/W*.47,width,yaw:angle,pitch:incline,plate};
  drawVehicle(ctx,id,params);
}
function externalLink(label,url){
  const a=document.createElement('a');
  a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  return a;
}
function credit(id){
  const c=credits[id],line=document.createElement('div');
  const author=externalLink(c.author,c.source);
  author.title=c.title;
  line.append(author,' · ',externalLink(c.license,c.licenseUrl));
  return line;
}
el('trafficCredits').replaceChildren(...['saloon','hatch','suv'].map(credit));
const angles=['front','rear','orbit'];
function displayPhoto(){
  const v=fleet[browsing],model=photoMode===2;
  el('model').hidden=el('progress').hidden=!model;
  el('portrait').hidden=el('photoCredit').hidden=model;
  angles.forEach((key,i)=>el(key).setAttribute('aria-pressed',String(i===photoMode)));
  if(model){el('progress').textContent='Drag to rotate';return}
  const id=v.id+(photoMode?'-alt':'');
  el('portrait').alt=v.name;
  el('portrait').src='photos/'+id+'.jpg';
  el('photoCredit').replaceChildren(credit(id));
}
angles.forEach((key,i)=>el(key).onclick=()=>{photoMode=i;displayPhoto();drawModel()});
let swipe=null;
el('portrait').onpointerdown=e=>{
  if(!e.isPrimary)return;
  swipe=e.clientX;
  el('portrait').setPointerCapture(e.pointerId);
};
el('portrait').onpointerup=e=>{
  if(e.isPrimary&&swipe!==null&&Math.abs(e.clientX-swipe)>38)showCar(e.clientX<swipe?1:-1);
  swipe=null;
};
el('portrait').onpointercancel=()=>swipe=null;
function showCar(dir){
  browsing=(browsing+dir+fleet.length)%fleet.length;
  const v=fleet[browsing];
  el('carName').textContent=v.name;el('engine').textContent=v.desc;
  el('maxSpeed').textContent=v.top+' mph';
  el('select').textContent=(v.bike?'Ride ':'Drive ')+v.short;
  displayPhoto();
  el('pips').replaceChildren(...fleet.map(car=>{
    const i=document.createElement('i');i.classList.toggle('active',car===v);return i;
  }));
  sound.pause();sound.select(v.id);drawModel();
}
el('garage').onclick=()=>{browsing=fleet.indexOf(spec);photoMode=0;angle=-2.34;incline=.21;dialog('garage')};
el('prev').onclick=()=>showCar(-1);el('next').onclick=()=>showCar(1);
el('model').onpointerdown=e=>{
  if(orbit)return;
  e.preventDefault();el('model').setPointerCapture(e.pointerId);
  orbit={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:angle,pitch:incline};
};
el('model').onpointermove=e=>{
  if(e.pointerId!==orbit?.id)return;
  angle=orbit.yaw+(e.clientX-orbit.x)*.016;incline=clamp(orbit.pitch+(e.clientY-orbit.y)*.004,-.01,.47);
  cancelAnimationFrame(deskFrame);deskFrame=requestAnimationFrame(drawModel);
};
el('model').onlostpointercapture=()=>orbit=null;
el('select').onclick=()=>{spec=fleet[browsing];home()};
el('rev').onclick=()=>{muted=false;setSound();sound.preview()};
el('gearbox').onclick=()=>{manual=!manual;setup()};
el('course').onclick=()=>{
  el('maps').replaceChildren(...Object.entries(routes).map(([id,r])=>{
    const row=document.createElement('div'),badge=document.createElement('b'),details=document.createElement('span');
    const button=document.createElement('button'),map=document.createElement('canvas');
    button.dataset.id=id;button.setAttribute('aria-pressed',String(route===id));
    badge.textContent=r.label;
    const label=document.createElement('strong'),small=document.createElement('small');
    label.textContent=r.name+' · '+(+miles(r.length)).toFixed(1)+' mi';
    small.textContent=r.description;
    map.width=map.height=152;
    drawMap(map.getContext('2d'),id);
    details.append(label,small);button.append(badge,details,map);
    button.onclick=()=>{route=id;home()};
    const compare=externalLink('Google Maps ↗',track(id).link);
    compare.setAttribute('aria-label','View '+r.label+' in Google Maps');
    row.append(button,compare);
    return row;
  }));
  const note=document.createElement('p');
  note.textContent='Fastest finish wins. Each crash adds 10 seconds.';
  el('maps').append(note);
  dialog('maps');
};
function profile(info){
  plate=info.plate||'';persistent=info.durable;
  el('plateButton').textContent=plate||'Set plate';
  el('plateButton').classList.toggle('taken',!!plate);
  if(mode==='plate'&&plate)showPlate();
  if(mode==='result')dialog('result');
}
function showPlate(){
  el('plate').value=plate;el('plate').readOnly=!!plate;
  el('claim').hidden=!!plate;el('plateError').textContent='';
  el('plateCopy').textContent=plate?'Your public name when you post a score.':'Make up a UK plate. It will be public when you post a score. Avoid your real registration.';
  el('privacy').textContent='One plate per browser. A private key stays on this device. We use a hashed network address to limit claims. Clearing site data can lose access.'+
    (persistent?'':' Reservations are temporary while the game uses cache storage.');
}
let claimVersion=0;
api('profile').then(info=>{if(!claimVersion)profile(info)}).catch(()=>{});
el('plateButton').onclick=()=>dialog('plate');
el('plate').oninput=e=>{
  const input=e.target;
  if(/^[a-zA-Z]{2}\d{2}[a-zA-Z]+$/.test(input.value))input.value=input.value.slice(0,4)+' '+input.value.slice(4);
  el('plateError').textContent='';
};
el('plateForm').onsubmit=async e=>{
  e.preventDefault();
  if(plate||el('claim').disabled)return;
  const value=plateNumber(el('plate').value);
  if(!value){
    el('plateError').textContent='Use two letters, a released year and three letters, like AB12 CDE. No I or Q, or Z in the first pair.';
    return;
  }
  el('claim').disabled=true;claimVersion++;
  try{
    const info=await api('claim',{plate:value});
    if(!info.plate)throw new Error('Couldn’t confirm this plate.');
    profile(info);if(mode==='plate')back();
  }catch(error){el('plateError').textContent=error.message||'Unable to claim. Try again.'}
  finally{el('claim').disabled=false}
};
el('post').onclick=async()=>{
  if(!plate){dialog('plate');return}
  const r=result;if(!r||r.pending||r.posted||r.checkpoint)return;
  r.pending=true;el('post').disabled=true;el('rankStatus').textContent='Posting…';
  try{
    const info=await session;
    if(!info||r!==result)throw new Error();
    const {vehicle,ms,metres,crashes}=r;
    const board=await api('finish',{run:info.run,metres,ms,route,vehicle,crashes});
    if(r!==result)return;
    r.posted=true;r.status='You’re #'+board.me.rank+' of '+board.count+' today as '+board.me.alias+'.';
    if(mode==='result')dialog('board',board);
  }catch(err){
    if(r===result){
      if(err.message.includes('Claim a plate'))profile({plate:null});
      r.status=(err.message||'Couldn’t post.')+' Saved in My rides.';
      el('rankStatus').textContent=r.status;
    }
  }finally{
    r.pending=false;
    if(r===result)el('post').disabled=false;
  }
};
el('start').onclick=startRun;
el('go').onclick=()=>{
  if(state==='paused')resume();
  else if(result?.checkpoint){ride.recover();result=null;resume();notify('+10 seconds')}
  else startRun();
};
el('ranks').onclick=el('viewBoard').onclick=()=>dialog('board');
el('leave').onclick=home;
el('pause').onclick=pause;el('closeDialog').onclick=back;
panel.oncancel=e=>{e.preventDefault();back()};

// Capture the original pointer throughout a hold, including when it moves
// across the pause control. A stationary thumb never initiates a lane change.
function step(dir){ride.steer((Math.round(ride.target/lane)+dir)*lane)}
function setBrake(isOn){brake=isOn;el('brake').classList.toggle('down',brake)}
function signal(flash){
  if(!flash)sound.horn();
  const response=ride.requestLeft(flash);
  if(response==='blocked'||response==='left')notify(response==='blocked'?'Lane occupied':'Already on the left');
}
function shift(dir){
  if(!manual)return;
  if(ride.shift(dir))sound.shift(dir>0);
  else if(dir<0&&ride.gear>1)notify('Too fast to downshift');
}
function camera(){
  chase=!chase;save('chase',chase);el('speed').hidden=!chase&&!manual;draw(0);
}
el('camera').onclick=camera;
const actions={horn:()=>signal(false),lights:()=>signal(true),low:()=>shift(-1),high:()=>shift(1)};
for(const id of ['steering','brake',...Object.keys(actions)]){
  const area=el(id);
  area.onpointerdown=e=>{
    if(state!=='riding'||e.button!==0)return;
    e.preventDefault();
    if(pointer){actions[id]?.();return}
    area.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,area:id,flash:false};
    if(id==='brake')setBrake(true);
    actions[id]?.();
  };
  area.onpointermove=e=>{
    if(!pointer||pointer.id!==e.pointerId||state!=='riding')return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    ride.steer(ride.target+dx*lane/Math.min(145,innerWidth*.208));
    pointer.x=e.clientX;
    if(id==='brake')return;
    const threshold=Math.min(66,innerHeight*.09);
    setBrake(dy>threshold);
    if(dy<-threshold&&!pointer.flash){signal(true);pointer.flash=true}
    if(dy>-.45*threshold)pointer.flash=false;
  };
  area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{
    if(e.pointerId!==pointer?.id)return;
    pointer=null;setBrake(false);
  };
  area.onclick=e=>{if(e.detail===0&&state==='riding')actions[id]?.()};
}
el('game').addEventListener('contextmenu',e=>e.preventDefault());
el('game').addEventListener('touchmove',e=>{if(state==='riding'&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return;
  if(state==='replay')el('skip').click();
  else if(state==='riding')pause();
  else sound.pause();
});
window.addEventListener('pagehide',pause);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(panel.open){
    if(mode==='paused'&&e.code==='KeyP'&&!e.repeat)resume();
    if(mode==='garage'&&e.code==='ArrowLeft')showCar(-1);
    if(mode==='garage'&&e.code==='ArrowRight')showCar(1);
    return;
  }
  if(state==='replay'&&e.code==='Escape'){el('skip').click();return}
  if(state==='home'&&['Space','Enter'].includes(e.code)&&!e.repeat&&!e.target.closest('button,a')){
    e.preventDefault();startRun();return;
  }
  if(state!=='riding')return;
  const keys={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),KeyA:()=>step(-1),KeyD:()=>step(1),
    KeyH:actions.horn,KeyF:actions.lights,KeyQ:actions.low,KeyE:actions.high,KeyC:camera,
    ArrowDown:()=>setBrake(true),KeyS:()=>setBrake(true),Space:()=>setBrake(true),KeyP:pause,Escape:pause};
  if(Object.hasOwn(keys,e.code)){e.preventDefault();if(!e.repeat)keys[e.code]()}
});
document.addEventListener('keyup',e=>{if(['ArrowDown','KeyS','Space'].includes(e.code))setBrake(false)});
setup();sound.select(spec.id);
boot().catch(error=>{console.error(error);el('start').hidden=true;el('error').hidden=false});
