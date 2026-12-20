'use strict'
// The public domain serves the game files only. Room requests go to the server.
const roomsURL = ['raafays.com', 'www.raafays.com'].includes(location.hostname)
  ? 'https://raafays.vercel.app/api/imposter/' : '/api/imposter/'
const main = document.querySelector('main')
const notice = document.querySelector('#notice')
const rules = document.querySelector('#rules')
const eyes = `<svg class="mask" viewBox="0 0 320 119" fill="none" aria-hidden="true">
<path fill="#ff502e" d="M18 20L71 6 70 12 129 4 176 13 247 4 243 10 295 8 310 33 302 36 319 61 308 72 311 92 240 106 238 101 194 114 136 104 89 115 25 98 29 92 5 86 12 68 1 49 19 38Z"/>
<path fill="#161612" d="M10 34L76 21 115 26 167 20 207 25 288 17 300 36 296 37 313 67 293 86 217 96 158 86 77 100 18 81 25 74 7 51 15 50Z"/>
<g fill="#fffdf7"><path d="M51 36Q85 48 144 50C138 97 52 99 51 36Z"/><path d="M171 50Q232 47 267 34C269 96 179 98 171 50Z"/></g>
<path fill="#161612" d="M75 42a18 20 0 1 0 33 5Z M195 47a18 20 0 1 0 34-5Z"/>
</svg>`
const logo = `<h1 aria-label="Imposter"><svg viewBox="0 0 399 68" fill="currentColor" aria-hidden="true">
<path fill-rule="evenodd" d="M1 2h16v64H1zM22 2h22l8 33 8-33h22v64H67V29l-9 37H46l-9-37v37H22zM87 2h24q22 0 22 22t-22 22h-8v20H87zm16 14v16h7q7 0 7-8t-7-8zM161 1q25 0 25 33t-25 33-25-33 25-33zm0 14q-9 0-9 19t9 19 9-19-9-19zM235 21h-16q0-7-7-7-6 0-6 5t13 9q17 5 17 19 0 20-23 20-24 0-25-22h16q1 9 9 9 7 0 7-6 0-4-12-8-18-5-18-20 0-19 22-19t23 20zM237 2h47v14h-15v50h-17V16h-15zM288 2h42v14h-26v10h23v14h-23v12h27v14h-43zM336 2h26q23 0 23 21 0 13-10 17l14 26h-19l-11-23h-7v23h-16zm16 14v14h9q7 0 7-7t-7-7z" transform="scale(1.025 1)"/>
</svg></h1>`
const clean = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn = (id,label,style='',extra='') => `<button type="button" data-act="${id}" class="${style}" ${extra}>${label}</button>`
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('')
const store = (key,val) => {try { if(val===undefined)return sessionStorage.getItem('imp-'+key); sessionStorage.setItem('imp-'+key,val) }catch{}}
let token=store('token')||randomToken(), nameText=store('name')||'', room=null, polling, busy=false, serial=0, visible=false, choice='', reconnecting=false
store('token',token)
const invite = () => (new URLSearchParams(location.search).get('room')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,5)
const setURL = code => history.replaceState(null,'',location.pathname+(code?'?room='+code:''))
function home(join=false,code=''){
  room=null; clearTimeout(polling); serial++; visible=false; choice=''; busy=false
  notice.textContent=''; store('current',''); setURL(code)
  main.innerHTML = eyes+logo+`<div class="deck"><span class="kicker">3–10 players</span><span class="kicker">1 imposter</span></div>
  <form id="enter">
    <label for="name">Your name</label><input id="name" maxlength="24" required autocomplete="given-name" placeholder="First name or nickname" value="${clean(nameText)}">
    ${join?`<label for="code">Room code</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Five letters" maxlength="5" required value="${clean(code)}">`:''}
    <div class="stack"><button type="submit">${join?'Join room':'Create room'}</button>${join?btn('home','Back','link'):btn('joinForm','Join room','outline')}</div>
  </form>${join?'':btn('pass','Pass one phone','link','style="margin-top:9px"')}`
  const form=main.querySelector('form')
  form.onsubmit=e=>{
    e.preventDefault()
    nameText=form.querySelector('#name').value.trim()
    if(!nameText){notice.textContent='Enter your name.';return}
    store('name',nameText)
    const code=join?form.querySelector('#code').value.trim().toUpperCase():''
    if(join&&!/^[A-Z]{5}$/.test(code)){notice.textContent='Enter the five-letter code.';return}
    send(join?'join':'create',{code,name:nameText})
  }
}
function render(){
  const {players,me,host,code,phase,first,round,word,hint,votedFor,imposter,caught}=room
  const owner=me===host, n=players.length, label=id=>clean(players.find(p=>p.id===id)?.name)
  const foot=btn('leave','Leave room','link','style="margin-top:12px"')
  const back=btn('lobby','Back to lobby','link')
  const head=`<p class="kicker">${code} &nbsp; / &nbsp; Round ${round}</p>`
  const wait=t=>`<p class="wait">${t}</p>`
  if(phase==='lobby'){
    main.innerHTML=`<p class="kicker">Room code</p><h2 class="code">${code}</h2>${btn('share','Share link','outline')}
    <div class="deck" style="margin:26px 0 0"><strong>Players</strong><span class="kicker">${n} / 10</span></div>
    <ul class="people">${players.map(p=>`<li><b>${clean(p.name)}${p.id===me?' (you)':''}</b>${p.id===host?'<small>Host</small>':owner?btn('kick','Remove','link',`data-id="${p.id}"`):''}</li>`).join('')}</ul>
    ${owner?btn('start',n<3?'Waiting for '+(3-n)+' more':'Start round','',n<3?'disabled':''):wait('Waiting for '+label(host)+' to start the round.')}${foot}`
  }else if(phase==='play'){
    main.innerHTML=head+`<h2>${first===me?'You start':label(first)+' starts'}</h2>
    <p>Go clockwise. Say one related word each, then discuss who’s bluffing.</p>
    ${btn('show',visible?`<span class="kicker">${hint?'You’re the imposter':'Your word'}</span><strong>${hint?'Hint · '+clean(hint):clean(word)}</strong><small>Tap to hide</small>`:eyes+'Show my card','reveal')}
    ${owner?btn('open','Start voting')+back:wait('The host will open the vote.')+foot}`
  }else if(phase==='vote'){
    const v=players.filter(p=>p.voted).length
    const options=players.filter(p=>p.id!==me).map(p=>btn('pick',`<b>${clean(p.name)}</b>${p.id===choice?'<small>Selected</small>':''}`,'player '+(choice===p.id?'selected':''),`data-id="${p.id}" aria-pressed="${choice===p.id}"`)).join('')
    main.innerHTML=head+(votedFor?eyes+`<h2>Vote in</h2><p>You voted for ${label(votedFor)}.</p>`:`<h2>Who’s bluffing?</h2><div class="pick">${options}</div>${btn('vote','Lock in vote','',choice?'':'disabled')}`)+
    wait(`${v} of ${n} votes in`)+(owner?btn('finish','End voting early','link')+back:foot)
  }else{
    const counts=players.slice().sort((a,b)=>b.votes-a.votes)
    main.innerHTML=head+`<h2>${caught?'Imposter caught':'Imposter escaped'}</h2><p><strong>${label(imposter)}</strong> was the imposter.<br>The word was <strong>${clean(word)}</strong>.${counts[0].votes===counts[1].votes?'<br>The vote was tied.':''}</p>
    <ul class="people">${counts.map(p=>`<li><b>${clean(p.name)}</b>${p.id===imposter?'<small>Imposter</small>':''}<strong>${p.votes}</strong></li>`).join('')}</ul>`+(owner?btn('start','Next round')+back:wait('Waiting for the host.')+foot)
  }
}
function schedule(){
  clearTimeout(polling)
  if(room&&!document.hidden) polling=setTimeout(()=>send('sync'),reconnecting?2900:room.phase==='play'?2200:room.phase==='result'?2900:1400)
}
async function send(action,extra={}){
  if(busy)return
  clearTimeout(polling)
  const ticket=++serial, sync=action==='sync'
  if(!sync){busy=true;notice.textContent='';main.setAttribute('aria-busy','true')}
  const aborter=new AbortController(),timer=setTimeout(()=>aborter.abort(),9000)
  try{
    const res=await fetch(roomsURL,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,code:room?.code,round:room?.round,...extra}),signal:aborter.signal,cache:'no-store'})
    const data=await res.json()
    if(ticket!==serial)return
    if(data.error){
      if(sync&&(res.status===403||res.status===404||res.status===409)){
        const c=room.code
        home(true,c)
      }
      notice.textContent=data.error
      return
    }
    if(data.left){home();return}
    if(!Array.isArray(data.players))throw Error()
    if(reconnecting){notice.textContent='';reconnecting=false}
    if(JSON.stringify(data)!==JSON.stringify(room)){
      if(data.phase!==room?.phase||data.round!==room?.round){visible=false;choice='';notice.textContent='';window.scrollTo(0,0)}
      room=data
      store('current',data.code);setURL(data.code);render()
    }
  }catch{
    if(ticket!==serial)return
    reconnecting=!!room
    notice.textContent=room?'Reconnecting…':'Couldn’t connect. Try again or pass one phone.'
  }finally{
    clearTimeout(timer)
    if(ticket===serial){busy=false;main.removeAttribute('aria-busy');schedule()}
  }
}
async function share(){
  try{
    if(navigator.share){await navigator.share({title:'Imposter',text:'Join my game of Imposter',url:location.href});return}
    await navigator.clipboard.writeText(location.href);notice.textContent='Link copied'
  }catch(err){if(err.name!=='AbortError')prompt('Copy this link',location.href)}
}
main.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(!b||busy)return
  const a=b.dataset.act,target=b.dataset.id
  notice.textContent=''
  if(a==='joinForm'||a==='home'){
    nameText=main.querySelector('#name').value.trim()
    home(a==='joinForm')
    main.querySelector(nameText&&a==='joinForm'?'#code':'#name').focus()
  }else if(a==='pass'){startPass()}
  else if(a==='share')share()
  else if(a==='show'){visible=!visible;render()}
  else if(a==='pick'){choice=target;render()}
  else if(a==='vote')send(a,{target:choice})
  else if(a==='kick'){if(confirm('Remove this player?'))send(a,{target})}
  else if(a==='leave'){if(confirm(room.phase==='lobby'?'Leave room?':'Leave and return everyone to the lobby?'))send(a)}
  else if(a==='lobby'){if(room.phase==='result'||confirm('End this round and return to the lobby?'))send(a)}
  else if(a==='finish'){if(confirm('Count the votes so far and reveal the imposter?'))send(a)}
  else send(a)
})
function hide(){if(visible){visible=false;render()}}
document.querySelector('#help').onclick=()=>{hide();rules.showModal()}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hide();clearTimeout(polling)}
  else if(room)send('sync')
})
window.addEventListener('pagehide',hide)
window.addEventListener('pageshow',e=>{if(e.persisted&&room)send('sync')})
const initial=invite()
if(initial&&store('current')===initial){
  room={code:initial}
  main.innerHTML='<h2>Rejoining…</h2>'+btn('leave','Leave room','link')
  send('sync')
}else home(!!initial,initial)
