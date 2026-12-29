// raafays.com/social-games: the library, joining a room, and staying in it.

import { html, render, useState, useEffect, useRef } from './vendor/preact.js'
import { Link, newRoom, post, remember, saved } from './net.js'
import { GAMES, Icon, Piece, Picture, Who, allowSound, setOffset } from './ui.js'
import { PhoneGame } from './phone.js'
import { TV } from './tv.js'
import { Scene } from './scenes.js'

const HERE = location.origin + location.pathname
const clean = c => (c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5)
const where = () => { const q = new URLSearchParams(location.search); return q.has('tv') ? {screen: clean(q.get('tv'))} : q.has('room') ? {room: clean(q.get('room'))} : {} }
const linkFor = code => HERE + '?room=' + code
const wideScreen = () => matchMedia('(min-width: 900px) and (hover: hover)').matches

// Stops the TV and phones going to sleep in the middle of a game.
let lock = null
const stayAwake = async () => { try { if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen') } catch {} }

function App() {
  const [place, setPlace] = useState(where), [oops, setOops] = useState(''), timer = useRef(null)
  const say = text => { clearTimeout(timer.current); setOops(text); if (text) timer.current = setTimeout(() => setOops(''), 5000) }
  const goTo = next => {
    history.pushState(null, '', next.room ? '?room=' + next.room : next.screen ? '?tv=' + next.screen : location.pathname)
    say('')
    setPlace(next)
    scrollTo(0, 0)
  }
  useEffect(() => { const back = () => setPlace(where()); addEventListener('popstate', back); return () => removeEventListener('popstate', back) }, [])
  const code = place.room || place.screen
  return html`
    ${code ? html`<${RoomView} key=${(place.screen ? 'tv' : 'p') + code} code=${code} role=${place.screen ? 'screen' : 'player'} goTo=${goTo} say=${say} name=${place.name} />`
      : html`<${Library} goTo=${goTo} say=${say} />`}
    <div class="toast" role="status" aria-live="polite">${oops && html`<p key=${oops} onClick=${() => say('')}>${oops}</p>`}</div>`
}

// ---------- The library ----------

function Library({goTo, say}) {
  const [open, setOpen] = useState(null), [code, setCode] = useState(''), sheet = useRef(null)
  useEffect(() => { document.body.dataset.game = 'home'; document.title = 'Social Games' }, [])
  useEffect(() => { if (open) sheet.current?.showModal() }, [open])
  const last = saved.room && Date.now() - (saved.at || 0) < 3 * 3600e3 ? saved.room : null
  const join = e => {
    e.preventDefault()
    const c = clean(code)
    if (c.length === 5) return void (location.href = 'imposter/?room=' + c)
    if (c.length !== 4) return say('Room codes have four letters. It’s on the TV or the host’s phone.')
    goTo({room: c})
  }
  return html`<div class="library">
    <header class="masthead"><a href="/">raafays.com</a>
      <h1>Social Games</h1>
      <p>For up to 11 of you in the same room. Put the game on the TV and use your phones to play.</p>
      <form onSubmit=${join}><label for="code">Joining someone? Type their room code</label><div><input id="code" value=${code} onInput=${e => setCode(clean(e.target.value))} maxlength="5" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" /><button class="btn">Join</button></div></form>
      ${last && html`<p class="last">You were in room ${last}. <button class="link" onClick=${() => goTo({room: last})}>Go back in</button></p>`}
    </header>
    <div class="games">
      <a class="game" data-game="imposter" href="imposter/"><${Scene} game="imposter" /><h2>Imposter</h2><p>You all get the same word. One of you only gets a hint.</p><small>3 to 10 players. Phones only.</small></a>
      ${Object.entries(GAMES).map(([id, g]) => html`<button key=${id} class="game" data-game=${id} onClick=${() => { allowSound(); setOpen(id) }}>
        <${Scene} game=${id} /><h2>${g.name}</h2><p>${g.line}</p><small>${g.players} players. ${g.time}.</small></button>`)}
    </div>
    ${open && html`<dialog class="start" data-game=${open} ref=${sheet} onClose=${() => setOpen(null)} onClick=${e => { if (e.target === sheet.current) sheet.current.close() }}>
      <${StartSheet} id=${open} goTo=${goTo} close=${() => sheet.current.close()} /></dialog>`}
  </div>`
}

function StartSheet({id, goTo, close}) {
  const g = GAMES[id], [busy, setBusy] = useState(''), [error, setError] = useState(''), big = wideScreen()
  const start = kind => async () => {
    if (busy) return
    setBusy(kind)
    setError('')
    try {
      const code = await newRoom(id)
      goTo(kind === 'tv' ? {screen: code} : {room: code})
    } catch (e) { setError(e.message); setBusy('') }
  }
  const tv = html`<button key="tv" class=${'btn' + (big ? '' : ' quiet')} disabled=${!!busy} onClick=${start('tv')}>${busy === 'tv' ? 'Opening' : 'Put it on this screen'}</button>`
  const phone = html`<button key="phone" class=${'btn' + (big ? ' quiet' : '')} disabled=${!!busy} onClick=${start('phone')}>${busy === 'phone' ? 'Opening' : big ? 'Play here without a TV' : 'Play from this phone'}</button>`
  return html`<button class="shut" aria-label="Close" onClick=${close}><${Icon} n="close" /></button>
    <h2>${g.name}</h2><ol class="how">${g.how.map(t => html`<li>${t}</li>`)}</ol>
    ${error && html`<p class="note">${error}</p>`}
    <div class="ways">${big ? [tv, phone] : [phone, tv]}</div>
    <p class="hint">${big ? 'Plug this laptop into the TV or mirror it, then everyone scans the code.' : 'Got a TV? Open this page on a laptop connected to it, and choose “Put it on this screen” there. It works with just phones too.'}</p>`
}

// ---------- In a room ----------

function RoomView({code, role, goTo, say}) {
  const [s, setS] = useState(null), [status, setStatus] = useState('connecting'), [ask, setAsk] = useState(null), [menu, setMenu] = useState(false)
  const [gate, setGate] = useState(null) // what's stopping us: 'name' or 'gone'
  const [name, setName] = useState(saved.name || ''), [joining, setJoining] = useState(false), [slow, setSlow] = useState(false)
  const link = useRef(null), picture = useRef(null), state = useRef(null)
  picture.current ||= new Picture()

  useEffect(() => {
    if (code.length !== 4) { setGate('gone'); return }
    const l = link.current = new Link(code, role, (type, d) => {
      if (type === 'state') {
        setOffset(l.offset)
        state.current = d
        setS(d)
        setGate(null)
        setJoining(false)
        if (role === 'player') remember({room: code, at: Date.now()})
      }
      else if (type === 'ink') {
        const p = picture.current, now = state.current, mine = now?.g?.who && now.g.who === now.me && now.phase === 'draw'
        // If I'm the artist, my own copy is the right one. Send it again if the room missed any.
        if (mine && d.k === 'all' && p.id === d.id) { if (p.behind || p.strokes.length !== d.v.length || p.strokes.some((x, i) => x.p.length !== d.v[i].p.length)) { p.behind = false; if (l.polling) { if (!l.inkBusy) l.inkSoon(true) } else l.ink({k: 'all', v: p.strokes}) } }
        else p.hear(d)
      }
      else if (type === 'who') { setS(null); setJoining(false); setGate('name'); if (d.removed) say('You left that room. Type your name to go back in.') }
      else if (type === 'gone') { setS(null); setGate(d.why === 'ended' ? 'gone' : 'out'); if (role === 'player') remember({room: null}) }
      else if (type === 'oops') { setJoining(false); say(d) }
      else if (type === 'status') setStatus(d)
    })
    l.picture = picture.current
    stayAwake()
    const again = () => stayAwake()
    document.addEventListener('visibilitychange', again)
    addEventListener('pointerdown', again)
    return () => { l.end(); document.removeEventListener('visibilitychange', again); removeEventListener('pointerdown', again) }
  }, [])
  useEffect(() => { const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t) }, [])

  const game = s?.game || 'home', lightsOut = game === 'alibi' && ['search', 'find'].includes(s.phase)
  useEffect(() => {
    document.body.dataset.game = game
    document.documentElement.classList.toggle('on-tv', role === 'screen' && !!s)
    document.title = s ? `${GAMES[game].name} in room ${code}` : 'Social Games'
    const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim()
    if (bg) document.querySelector('meta[name=theme-color]').content = bg
    return () => document.documentElement.classList.remove('on-tv')
  }, [game, !!s, lightsOut])

  const send = async (a, more) => { say(''); return link.current.send(a, more) }
  const share = async () => {
    const url = linkFor(code)
    try {
      if (navigator.share) return await navigator.share({title: 'Social Games', text: `Join my game. The code is ${code}`, url})
      await navigator.clipboard.writeText(url)
      say('Link copied')
    } catch (e) { if (e.name !== 'AbortError') say(`Send them to raafays.com/play with the code ${code}`) }
  }
  const leave = () => setAsk({title: role === 'screen' ? 'Take the game off this screen?' : 'Leave the room?', text: role === 'screen' ? 'The room stays open. Phones can carry on.' : 'You can come back with the same code.', yes: 'Leave',
    run: async () => { link.current.end(); if (role === 'player') { remember({room: null}); post('/room/' + code, {role, token: saved.token, a: 'leave'}).catch(() => {}) } goTo({}) }})

  const sheet = ask && html`<${Sheet} close=${() => setAsk(null)}><h2>${ask.title}</h2><p>${ask.text}</p><div class="dock row"><button class="btn quiet" onClick=${() => setAsk(null)}>Cancel</button><button class="btn" onClick=${() => { const run = ask.run; setAsk(null); run() }}>${ask.yes}</button></div><//>`

  if (gate === 'gone' || gate === 'out') return html`<div class="gate"><h1>${gate === 'out' ? 'You’ve left the room' : 'That room isn’t open'}</h1>
    <p>${gate === 'out' ? 'The host can let you back in with the same code.' : `Check the code. ${code ? `You typed ${code}.` : ''} Rooms close after a few hours with nobody playing.`}</p>
    <div class="stack">${gate === 'out' && html`<button class="btn" onClick=${() => location.reload()}>Join again</button>`}<button class=${'btn' + (gate === 'out' ? ' quiet' : '')} onClick=${() => goTo({})}>${gate === 'out' ? 'All games' : 'Back to all games'}</button></div></div>`

  if (gate === 'name') return html`<form class="gate" onSubmit=${e => { e.preventDefault(); const n = name.trim(); if (!n) return say('Type your name first.'); remember({name: n}); setJoining(true); allowSound(); link.current.join(n) }}>
    <h1>What’s your name?</h1><p>You’re joining room ${code}.</p>
    <label for="name">Name</label><input id="name" value=${name} onInput=${e => setName(e.target.value)} maxlength="14" autocomplete="given-name" autocapitalize="words" enterkeyhint="go" />
    <button class="btn" disabled=${joining}>${joining ? 'Joining' : 'Join'}</button><button type="button" class="link" onClick=${() => goTo({})}>Not you? See all games</button></form>`

  if (!s) return html`<div class="gate"><h1>${slow ? 'Still trying' : 'Finding your room'}</h1><p>${slow ? 'Check you’re online. We’ll keep trying.' : ''}</p>${slow && html`<button class="btn quiet" onClick=${() => goTo({})}>Back to all games</button>`}</div>`

  if (role === 'screen') return html`<${TV} s=${s} send=${send} picture=${picture.current} joinURL=${linkFor(code)} leave=${leave} status=${status} />${sheet}`

  const me = s.players.find(p => p.id === s.me), host = s.host === s.me
  return html`<div class=${'phone phase-' + s.phase + ' is-' + s.game}>
    <header class="bar"><span><${Piece} i=${me.piece} /><b>${me.name}</b></span><span class="right"><b class="room">${code}</b><button aria-label="Menu" onClick=${() => setMenu(true)}><${Icon} n="menu" /></button></span></header>
    ${status === 'lost' && html`<p class="lost">Reconnecting</p>`}
    <main><${PhoneGame} s=${s} send=${send} ask=${setAsk} link=${link.current} picture=${picture.current} share=${share} /></main>
    ${menu && html`<${Sheet} close=${() => setMenu(false)}>
      <h2>${GAMES[s.game].name}</h2><ol class="how">${GAMES[s.game].how.map(t => html`<li>${t}</li>`)}</ol>
      <h3>In the room</h3><ul class="roster">${s.players.map(p => html`<li key=${p.id}><${Who} p=${p} /><small>${p.id === s.host ? 'Host' : p.on ? '' : 'Dropped off'}</small>${host && p.id !== s.me && html`<button class="link" onClick=${() => { setMenu(false); setAsk({title: `Remove ${p.name}?`, text: 'They can come back in with the code.', yes: 'Remove', run: () => send('kick', {id: p.id})}) }}>Remove</button>`}</li>`)}</ul>
      <div class="stack"><button class="btn quiet" onClick=${share}>Send the link to someone</button>
      ${host && !['lobby', 'final'].includes(s.phase) && html`${s.game !== 'chess' && html`<button class="btn quiet" onClick=${() => { setMenu(false); setAsk({title: 'Move everyone on?', text: 'This skips whatever you’re all waiting for.', yes: 'Skip', run: () => send(['result', 'reveal', 'shown'].includes(s.phase) || (s.game === 'forehead' && s.phase === 'turn') ? 'next' : 'skip')}) }}>Skip ahead</button>`}
      <button class="btn quiet" onClick=${() => { setMenu(false); setAsk({title: 'End this game?', text: 'Everyone goes back to choosing a game. Scores are cleared.', yes: 'End game', run: () => send('lobby')}) }}>End this game</button>`}
      <button class="btn quiet" onClick=${() => { setMenu(false); leave() }}>Leave the room</button></div><//>`}
    ${sheet}
  </div>`
}

function Sheet({close, children}) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return html`<dialog class="modal" ref=${ref} onClose=${close} onClick=${e => { if (e.target === ref.current) ref.current.close() }}><button class="shut" aria-label="Close" onClick=${() => ref.current.close()}><${Icon} n="close" /></button>${children}</dialog>`
}

clearTimeout(window.bootTimer)
const root = document.querySelector('#app')
root.textContent = ''
render(html`<${App} />`, root)
