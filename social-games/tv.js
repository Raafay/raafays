// The big screen: a laptop plugged into the TV, or mirrored to it.
// It only ever shows what everyone is allowed to see.

import { html, useState, useEffect, useMemo, useRef } from './vendor/preact.js'
import qr from './vendor/qr.js'
import { GAMES, Piece, Icon, Clock, Fit, Canvas, useNow, names, ranking, revealSteps, play, hush, isQuiet, allowSound, secondsLeft } from './ui.js'
import { AlibiTV, verdict } from './alibi.js'
import { Question, spyStory, TileBoard, Blanks, Feed, lastMove, Categories, Tag, answersOpen } from './phone.js'

const of = (s, id) => s.players.find(p => p.id === id)
const nameOf = (s, id) => of(s, id)?.name || 'Someone'
export const JOIN = 'raafays.com/play'

function QR({url}) {
  const path = useMemo(() => {
    const code = qr(0, 'M')
    code.addData(url)
    code.make()
    const n = code.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
    return {n, d}
  }, [url])
  return html`<svg class="qr" viewBox=${`-2 -2 ${path.n + 4} ${path.n + 4}`} shape-rendering="crispEdges" role="img" aria-label="Scan to join"><path d=${path.d} /></svg>`
}

// ---------- The shelf along the bottom, where everybody's piece stands ----------

function Shelf({s}) {
  const g = s.g, now = useNow(500)
  // Scores hold still until the reveal has finished, so they don't give it away.
  const hold = (s.game === 'bluff' && s.phase === 'reveal' && !revealSteps(s, now).done) || (s.game === 'alibi' && s.phase === 'result' && verdict(s, now).step < 2)
  const active = s.phase === 'lobby' || s.phase === 'final' ? null : s.game === 'tiles' ? g.seats?.[g.turn]?.ids : g.who ? [g.who] : null
  const scores = s.phase !== 'lobby' && !(s.game === 'tiles' && g.teams)
  return html`<div class=${'shelf n' + Math.min(11, s.players.length)}>
    ${s.deadline && html`<div class="fuse"><i style=${{transform: `scaleX(${Math.max(0, Math.min(1, (s.deadline - now) / s.span))})`}}></i></div>`}
    ${s.players.map((p, i) => {
      const done = g.done?.includes(p.id), turn = active?.includes(p.id)
      // In a blackout, people leave the hall as they go off to search.
      const off = g.inside?.includes(p.id)
      return html`<div key=${p.id} class=${'seat' + (off ? ' off' : done ? ' done' : '') + (turn ? ' turn' : '') + (p.on ? '' : ' gone')}>
        <${Piece} i=${p.piece} off=${!p.on} look=${turn ? 0 : i % 2 ? -1 : 1} down=${done ? -1 : 0} />
        <b>${p.name}</b>${scores && html`<span>${p.score - (hold ? g.gain[p.id] || 0 : 0)}</span>`}</div>`
    })}
    ${!s.players.length && html`<p>Everyone’s piece will stand here</p>`}
  </div>`
}

// ---------- Screens ----------

function Lobby({s, send, joinURL}) {
  const g = GAMES[s.game], n = s.players.length, least = g.min || 3
  return html`<div class="tv-lobby">
    <div class="about">
      <div class="tabs" role="group" aria-label="Choose a game">${Object.entries(GAMES).map(([id, x]) => html`<button key=${id} data-game=${id} class=${id === s.game ? 'on' : ''} onClick=${() => send('game', {v: id})}>${x.name}</button>`)}</div>
      <h1 key=${s.game}>${g.name}</h1><p class="line">${g.line}</p>
      ${s.game === 'quiz' ? html`<h3 class="pick">Pick your categories</h3><${Categories} s=${s} send=${send} />` : html`<ol class="how">${g.how.map(t => html`<li>${t}</li>`)}</ol>`}
    </div>
    <div class="ticket"><${QR} url=${joinURL} /><p>Scan this, or go to<br /><b>${JOIN}</b></p><strong>${s.code}</strong>
      <p class="need">${s.note || (n < least ? n ? `${least - n} more to start` : least > 1 ? `You need at least ${least}` : 'Join on your phone to start' : `${nameOf(s, s.host)} can start from their phone`)}</p></div>
  </div>`
}

export const Head = ({s, left, children}) => html`<header><h3>${left}</h3>${children}<${Clock} s=${s} max=${s.phase === 'guess' ? s.span / 1000 - 3 : 0} /></header>`
export const NextUp = ({s, text}) => html`<p class="nextup">${nameOf(s, s.host)}, tap ${text} on your phone</p>`

function Quiz({s}) {
  const g = s.g, now = useNow(100), open = answersOpen(s, now), over = s.phase === 'reveal'
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const story = over && (g.first ? s.players.length > 1 ? `${nameOf(s, g.first.id)} was quickest, in ${g.first.secs.toFixed(1)} seconds.` : '' : 'Nobody got that one.')
  return html`<header><h3>Question ${g.n} of ${g.of}</h3><${Clock} s=${s} max=${g.secs} /></header>
    <${Tag} g=${g} /><h1 class="question"><${Fit} text=${g.q} max=${6.6 * rem} lead=${1.04} /></h1>
    <div class=${'options four' + (over ? ' reveal' : '')}>${g.a.map((text, i) => html`<div key=${i} class=${'option' + (open ? '' : ' wait') + (over ? i === g.right ? ' truth' : ' dud' : '')}>
      <em>${'ABCD'[i]}</em>${open && html`<b>${text}</b>`}
      ${over && html`<i class=${g.picked[i].length > 4 ? 'lots' : ''}>${g.picked[i].map(id => html`<${Piece} key=${id} i=${of(s, id)?.piece ?? 0} />`)}</i>`}</div>`)}</div>
    <p class="nextup">${over ? `${story} ${nameOf(s, s.host)}, tap ${g.n < g.of ? 'Next question' : 'See who won'} on your phone` : !open ? 'Get ready' : g.done.length ? '' : 'Answer on your phone'}</p>`
}

function Spy({s}) {
  const g = s.g
  if (s.phase === 'talk') return html`<${Head} s=${s} left="Spy" />
    <div class="split"><div><h1>${nameOf(s, g.first)} asks first</h1><p class="line">Ask someone about the place you’re all at. Be clear enough that friends trust you, and vague enough that the spy learns nothing.</p></div>
    <div class="where"><h3>You’re at one of these</h3><ul>${g.places.map(p => html`<li>${p}</li>`)}</ul></div></div>`
  if (s.phase === 'vote') return html`<${Head} s=${s} left="Spy" /><div class="centre"><h1 class="huge">Who’s the spy?</h1><p class="line">Vote on your phone. If it’s a tie, the spy gets away.</p></div>`
  if (s.phase === 'last') return html`<${Head} s=${s} left="Spy" /><div class="centre"><${Piece} i=${of(s, g.spy)?.piece ?? 0} cls="giant" /><h1>It was ${nameOf(s, g.spy)}</h1><p class="line">One last guess. If they can name the place, they still win.</p></div>`
  return html`<${Head} s=${s} left="Spy" /><div class="centre"><${Piece} i=${of(s, g.spy)?.piece ?? 0} cls="giant" /><h1 class="huge">${g.win === 'spy' ? 'The spy wins' : 'Spy caught'}</h1><p class="line">${spyStory(s)}</p><${NextUp} s=${s} text="Next round" /></div>`
}

function Bluff({s}) {
  const g = s.g, now = useNow(200), steps = s.phase === 'reveal' ? revealSteps(s, now) : null
  const seen = useRef('')
  useEffect(() => {
    if (!steps?.current || seen.current === steps.current) return
    seen.current = steps.current
    play(g.options.find(o => o.id === steps.current)?.truth ? 'win' : 'bad')
  }, [steps?.current])
  const left = `Question ${g.n} of ${g.of}`
  if (s.phase === 'write') return html`<${Head} s=${s} left=${left} /><div class="centre ask-big"><${Question} g=${g} /><p class="line">Make up an answer on your phone. Fool as many people as you can.</p></div>`
  return html`<${Head} s=${s} left=${left} />
    <div class=${'ask-top' + (g.options.length > 8 ? ' many' : '')}><${Question} g=${g} /></div>
    <div class=${'options' + (g.options.length > 8 ? ' many' : '') + (steps ? ' reveal' : '') + (steps?.done ? ' over' : '')}>${g.options.map(o => {
      const open = steps?.shown.has(o.id), end = steps?.done
      return html`<div key=${o.id} class=${'option' + (open ? o.truth ? ' truth' : ' fake' : '') + (steps?.current === o.id && !end ? ' now' : '') + (end && !open ? ' dud' : '')}>
        <b>${o.text}</b>
        ${steps && (open || end) && html`<span>${o.truth ? 'The real answer' : o.house ? 'We made that one up' : names(s, o.by) + ' made that up'}</span>`}
        ${steps && open && html`<i class=${o.picked.length > 4 ? 'lots' : ''}>${o.picked.map(id => html`<${Piece} key=${id} i=${of(s, id)?.piece ?? 0} />`)}</i>`}
      </div>`
    })}</div>
    ${steps?.done ? html`<${NextUp} s=${s} text=${g.n < g.of ? 'Next question' : 'See who won'} />` : html`<p class="nextup">${steps ? '' : 'Pick the real answer on your phone'}</p>`}`
}

function Forehead({s}) {
  const g = s.g, now = useNow(150), p = of(s, g.who), who = p?.name || 'Someone', lead = g.go ? Math.ceil((g.go - now) / 1000) : 0
  if (s.phase === 'ready') return html`<${Head} s=${s} left="Forehead" /><div class="centre"><div class="demo giant"><${Piece} i=${p?.piece ?? 0} down=${-1} /><i>?</i></div><h1 class="huge">${who}, you’re up</h1><p class="line">Hold your phone to your forehead, screen facing out. ${g.act ? 'Everyone else acts it out, no talking.' : 'Everyone else gives clues.'}</p></div>`
  if (s.phase === 'guess') return html`<${Head} s=${s} left="Forehead" /><div class="centre">${lead > 0 ? html`<h1 class="number" key=${'l' + lead}>${lead}</h1><p class="line">Get ready to give ${who} clues</p>`
    : html`<h1 class="number" key=${g.got}>${g.got}</h1><p class="line">${g.got === 1 ? 'word' : 'words'} so far for ${who}. The word’s on your phones.</p>`}</div>`
  const n = g.cards.filter(c => c.ok).length
  return html`<${Head} s=${s} left="Forehead" /><div class="split"><div><${Piece} i=${p?.piece ?? 0} cls="giant" /><h1>${who} got ${n}</h1><${NextUp} s=${s} text=${g.left ? 'Next person' : 'See who won'} /></div>
    <ul class="cards">${g.cards.slice(-24).map(c => html`<li class=${c.ok ? 'ok' : ''}>${c.w}${c.ok && html`<${Icon} n="tick" />`}</li>`)}</ul></div>`
}

function Tiles({s}) {
  const g = s.g, seat = g.seats[g.turn]
  return html`<div class="table"><${TileBoard} g=${g} />
    <div class="side"><div class="turnline"><h2>${seat.name}</h2><${Clock} s=${s} /></div>
      <p class="line">${g.last?.words ? html`${lastMove(s)}${g.last.words.length > 1 ? ` (also ${g.last.words.slice(1).map(w => w.word).join(', ')})` : ''}` : lastMove(s) || 'The first word goes across the middle square'}</p>
      <ol class="scores">${g.seats.map((x, i) => !x.out && html`<li key=${x.ids[0]} class=${i === g.turn ? 'on' : ''}><span class="pair">${x.ids.map(id => of(s, id) && html`<${Piece} key=${id} i=${of(s, id).piece} off=${!of(s, id).on} />`)}</span><b>${x.name}</b><span>${x.score}</span></li>`)}</ol>
      <p class="settings">${g.pile} ${g.pile === 1 ? 'letter' : 'letters'} left${g.limit ? `. ${Math.max(1, g.limit - Math.min(...g.seats.filter(x => !x.out).map(x => x.turns)))} ${g.limit - Math.min(...g.seats.filter(x => !x.out).map(x => x.turns)) > 1 ? 'rounds' : 'round'} to go` : ''}</p></div></div>`
}

function Sketch({s, picture}) {
  const g = s.g, who = nameOf(s, g.who)
  if (s.phase === 'choose') return html`<${Head} s=${s} left="Sketch" /><div class="centre"><${Piece} i=${of(s, g.who)?.piece ?? 0} cls="giant" down=${1} /><h1 class="huge">${who} is choosing</h1><p class="line">Get your phones ready to type.</p></div>`
  const over = s.phase === 'shown'
  return html`<div class="table"><${Canvas} picture=${picture} />
    <div class="side"><div class="turnline"><h2>${over ? 'It was' : `${who} is drawing`}</h2><${Clock} s=${s} /></div>
      ${over ? html`<h1 class="answer-word">${g.word}</h1><p class="line">${g.done.length ? `${names(s, g.done)} got it` : 'Nobody got it'}</p><${NextUp} s=${s} text=${g.left ? 'Next artist' : 'See who won'} />`
      : html`<${Blanks} text=${g.blanks} /><${Feed} s=${s} n=${8} />`}</div></div>`
}

function Final({s}) {
  const rows = ranking(s), first = rows.filter(r => r.place === 1), podium = [rows[1], rows[0], rows[2]].filter(Boolean)
  const best = Math.max(1, rows[0]?.score || 1)
  return html`<${Head} s=${s} left=${GAMES[s.game].name} /><div class="split end"><div class="podium">${podium.map(r => html`<div key=${r.key} class=${'step p' + r.place}>
      <span class="pair">${r.ids.map(id => of(s, id) && html`<${Piece} key=${id} i=${of(s, id).piece} down=${r.place === 1 ? -1 : 0} />`)}</span>
      <div style=${{height: 6 + 13 * (r.score / best) + 'rem'}}><b>${r.score}</b></div><em>${r.name}</em></div>`)}</div>
    <div><h1>${rows.length && !rows[0].score ? 'Nobody scored' : first.length > 1 ? `${first.map(r => r.name).join(' and ')} draw` : `${first[0]?.name || 'Nobody'} ${/ & /.test(first[0]?.name || '') ? 'win' : 'wins'}`}</h1>
      ${rows.length > 3 && html`<ol class="scores">${rows.slice(3).map(r => html`<li key=${r.key}><em>${r.place}</em><b>${r.name}</b><span>${r.score}</span></li>`)}</ol>`}
      <p class="nextup">${nameOf(s, s.host)} can play again or change game</p></div></div>`
}

const SCREENS = {alibi: AlibiTV, quiz: Quiz, spy: Spy, bluff: Bluff, forehead: Forehead, tiles: Tiles, sketch: Sketch}

export function TV({s, send, picture, joinURL, leave, status}) {
  const [quiet, setQuiet] = useState(isQuiet()), [full, setFull] = useState(!!document.fullscreenElement), [idle, setIdle] = useState(false)
  const before = useRef(null), now = useNow(500)

  // The controls fade when the mouse has been still, so they're off the TV during play.
  useEffect(() => {
    let t
    const move = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 4000) }
    const change = () => setFull(!!document.fullscreenElement)
    move()
    addEventListener('pointermove', move)
    addEventListener('pointerdown', allowSound)
    document.addEventListener('fullscreenchange', change)
    return () => { clearTimeout(t); removeEventListener('pointermove', move); removeEventListener('pointerdown', allowSound); document.removeEventListener('fullscreenchange', change) }
  }, [])

  useEffect(() => {
    const b = before.current
    before.current = s
    if (!b) return
    if (s.players.length > b.players.length) play('join')
    else if (s.stage !== b.stage && s.game === 'quiz' && s.phase === 'reveal') play(s.g.first ? 'good' : 'bad')
    else if (s.stage !== b.stage && s.game === 'alibi') play({search: 'dark', find: 'tick', talk: 'light'}[s.phase] || 'turn')
    else if (s.stage !== b.stage) play(s.phase === 'final' ? 'win' : s.phase === 'result' || s.phase === 'shown' ? 'good' : s.phase === 'reveal' ? 'turn' : 'turn')
    else if ((s.g.done?.length || 0) > (b.g.done?.length || 0)) play(s.game === 'sketch' ? 'good' : 'lock')
    else if (s.game === 'forehead' && s.g.got > b.g.got) play('good')
  }, [s])
  const left = secondsLeft(s, now)
  useEffect(() => { if (left != null && left > 0 && left <= 5) play('tick') }, [left])

  const fullscreen = () => { allowSound(); full ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.().catch(() => {}) }
  const Screen = s.phase === 'lobby' ? Lobby : s.phase === 'final' ? Final : SCREENS[s.game]
  return html`<div class=${'tv is-' + s.game + ' phase-' + s.phase}>
    <main key=${s.game + (s.phase === 'lobby' ? 'lobby' : '')}><${Screen} s=${s} send=${send} picture=${picture} joinURL=${joinURL} /></main>
    <${Shelf} s=${s} />
    ${s.phase !== 'lobby' && html`<p class="join-tag">Join at <b>${JOIN}</b> with <b>${s.code}</b></p>`}
    <div class=${'controls' + (idle ? ' idle' : '')}>
      <button aria-label=${quiet ? 'Turn sound on' : 'Turn sound off'} onClick=${() => { hush(!quiet); setQuiet(!quiet); allowSound() }}><${Icon} n=${quiet ? 'mute' : 'sound'} /></button>
      ${document.documentElement.requestFullscreen && html`<button aria-label=${full ? 'Leave full screen' : 'Full screen'} onClick=${fullscreen}><${Icon} n="full" />${!full && s.phase === 'lobby' && 'Full screen'}</button>`}
      <button aria-label="Close this room on this screen" onClick=${leave}><${Icon} n="close" /></button>
    </div>
    ${status === 'lost' && html`<div class="lost">Reconnecting</div>`}
    ${s.paused && html`<div class="lost">Paused until someone’s phone is back</div>`}
  </div>`
}
