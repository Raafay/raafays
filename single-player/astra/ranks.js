import {clock,routes,vehicleById} from './specs.js?v=3';
import { miles } from './ride.js?v=3';

export function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem('rush-v1-'+key))??fallback}
  catch {return fallback}
}
export function save(key,value) {
  try {localStorage.setItem('rush-v1-'+key,JSON.stringify(value))} catch {}
}
let token=read('rider',null);
if(!/^[0-9a-f]{32}$/.test(token)) {
  token=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  save('rider',token);
}
const endpoint=(location.hostname==='raafays.vercel.app'||location.hostname==='localhost'||location.hostname==='127.0.0.1'?'':'https://raafays.vercel.app')+'/api/astra-ranks/';
export async function api(action,fields={}) {
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  try {
    const result=await fetch(endpoint,{method:'POST',credentials:'omit',signal:controller.signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...fields})});
    const data=await result.json();
    if(!result.ok)throw new Error(data.error||'Unavailable');
    return data;
  } finally {clearTimeout(timer)}
}
export function historyList(route){
  return read(route==='endless'?'history':'times-'+route,[]);
}
export function record(route,{metres,ms,vehicle}){
  const list=historyList(route),item={metres,ms,vehicle,date:Date.now()};
  list.push(item);list.sort((a,b)=>routes[route].length?a.ms-b.ms:b.metres-a.metres);
  const rank=list.indexOf(item)+1;
  save(route==='endless'?'history':'times-'+route,list.slice(0,20));
  return rank;
}
const el=id=>document.getElementById(id);
const rows=el('rows');
let seq=0,selected;
export async function showBoard(route,local=false,data=null){
  const request=++seq;
  selected=route;
  const timed=!!routes[route].length;
  const unit=timed?'times':'distances';
  function row(rank,title,e,you=false) {
    const item=document.createElement('div');
    item.className='entry'+(you?' mine':'');
    const value=timed?clock(e.ms,true):miles(e.metres)+' mi';
    for(const [i,txt] of ['#'+rank,title,value].entries()){
      const cell=document.createElement(i===2?'b':'span');
      cell.textContent=txt;item.append(cell);
      if(i===1&&e.vehicle){
        const car=document.createElement('small');
        car.textContent=vehicleById(e.vehicle).name;
        cell.append(car);
      }
    }
    rows.append(item);
  }
  function message(text){
    const p=document.createElement('p');p.className='empty';p.textContent=text;
    rows.replaceChildren(p);
  }
  el('today').setAttribute('aria-pressed',String(!local));
  el('device').setAttribute('aria-pressed',String(local));
  rows.replaceChildren();el('boardNote').textContent='';
  if(local) {
    const list=historyList(route);
    for(const [i,e] of list.entries()){
      row(i+1,new Date(e.date).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}),e);
    }
    if(!list.length)message('Complete a run to set your first '+(timed?'time.':'distance.'));
    el('boardNote').textContent='Your 20 best '+unit+' on this device.';
    return;
  }
  message('Checking today’s '+unit+'…');
  try {
    const board=data||await api('board',{route});
    if(request!==seq)return;
    rows.replaceChildren();
    let found=false;
    for(const e of board.top){
      const mine=e.alias===board.me.alias;
      if(mine)found=true;
      row(e.rank,e.alias+(mine?' · You':''),e,mine);
    }
    if(!found&&board.me.rank)row(board.me.rank,board.me.alias+' · You',board.me,true);
    if(!board.count)message('No '+unit+' posted yet. Set the first one.');
    el('boardNote').textContent=(timed?'Fastest finish':'Longest distance')+' wins. Resets at midnight UK time.';
  }catch{
    if(request===seq)message('Today’s leaderboard is unavailable. Check My rides for your own scores.');
  }
}
el('today').onclick=()=>showBoard(selected);
el('device').onclick=()=>showBoard(selected,true);
