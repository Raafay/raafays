import { miles } from './ride.js';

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
export const historyList=read('history',[]);
export function record(metres){
  const item={metres,date:Date.now()};
  historyList.push(item);historyList.sort((a,b)=>b.metres-a.metres);
  const rank=historyList.indexOf(item)+1;
  historyList.splice(20);
  save('history',historyList);
  return rank;
}
const el=id=>document.getElementById(id);
const rows=el('rows');
function row(rank,title,metres,you=false) {
  const item=document.createElement('div');
  item.className='entry'+(you?' mine':'');
  for(const [i,txt] of ['#'+rank,title,miles(metres)+' mi'].entries()){
    const cell=document.createElement(i===2?'b':'span');
    cell.textContent=txt;item.append(cell);
  }
  rows.append(item);
}
function message(text){
  const p=document.createElement('p');p.className='empty';p.textContent=text;
  rows.replaceChildren(p);
}
let seq=0;
export async function showBoard(local=false,data=null){
  const request=++seq;
  el('today').setAttribute('aria-pressed',String(!local));
  el('device').setAttribute('aria-pressed',String(local));
  rows.replaceChildren();el('boardNote').textContent='';
  if(local) {
    for(const [i,{metres,date}] of historyList.entries()){
      row(i+1,new Date(date).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}),metres);
    }
    if(!historyList.length)message('Finish a ride to set your first distance.');
    el('boardNote').textContent='Your 20 best rides on this device.';
    return;
  }
  message('Checking today’s distances…');
  try {
    const board=data||await api('board');
    if(request!==seq)return;
    rows.replaceChildren();
    let found=false;
    for(const e of board.top){
      const mine=e.alias===board.me.alias;
      if(mine)found=true;
      row(e.rank,e.alias+(mine?' · You':''),e.metres,mine);
    }
    if(!found&&board.me.rank)row(board.me.rank,board.me.alias+' · You',board.me.metres,true);
    if(!board.count)message('No distances posted yet. Set the first one.');
    el('boardNote').textContent='Your rider is '+board.me.alias+'. Rankings reset at midnight UK time.';
  }catch{
    if(request===seq)message('Today’s leaderboard is unavailable. Your own distances are under My rides.');
  }
}
el('today').onclick=()=>showBoard();
el('device').onclick=()=>showBoard(true);
