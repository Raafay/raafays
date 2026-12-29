// Everything you see in Chess, on the phones and on the TV.
// The rules are in chess-rules.js, the pieces are drawn in chessmen.js,
// and the seats, clocks and draw offers are in rooms/engine.js.

import { html, useState, useEffect, useMemo, useRef } from './vendor/preact.js'
import { Piece, names, play as sound, useNow } from './ui.js'
import { NAMES, inCheck, kingAt, moves, other, play, sideOf, square } from './chess-rules.js'
import { Man } from './chessmen.js'
import { Btn, HostOnly, Scores, Upright } from './phone.js'

const COLOUR = {w: 'White', b: 'Black'}, KING = {w: 'K', b: 'k'}
// Somebody who has left is still part of the game they played.
const of = (s, id) => s.players.find(p => p.id === id) || {id, on: false, name: 'Someone', piece: 0, ...s.g.cast?.[id]}
const nameOf = (s, id) => of(s, id).name
// One person is called by their name, and a team by its colour.
const called = (s, side) => s.g[side].length === 1 ? nameOf(s, s.g[side][0]) : COLOUR[side]

// ---------- Putting it into words ----------

function lastMove(s) {
  const m = s.g.last
  if (!m) return ''
  const mine = m.by === s.me, who = mine ? 'You' : nameOf(s, m.by), whose = mine ? 'Your' : who + '’s'
  if (m.castled) return `${who} castled`
  return `${whose} ${NAMES[m.kind]} ${m.took ? `took a ${NAMES[m.took]} on` : 'went to'} ${square(m.t)}${m.p ? ` and became a ${NAMES[m.p]}` : ''}`
}
function why(s) {
  const {win, why} = s.g.over, loser = win && called(s, other(win))
  return {
    mate: 'Checkmate', resign: `${loser} resigned`, left: `${loser} left`, gone: `${loser} dropped off`,
    time: win ? `${loser} ran out of time` : 'Time ran out, but a king can’t win on its own',
    agreed: 'You agreed to a draw', stalemate: `Stalemate. ${COLOUR[s.g.pos.t]} can’t move, but isn’t in check`,
    bare: 'Neither side has enough pieces left to win', repeat: 'The same position came up three times',
    fifty: 'Fifty moves each with nothing taken and no pawn moved'
  }[why]
}

// ---------- The board ----------

// n is how many moves have been played, so each new one slides into place once.
function Board({pos, last, n, flip, still, picked, spots, lifted, aim, hands, onKey, refer}) {
  const checked = inCheck(pos) ? kingAt(pos, pos.t) : -1, way = flip ? -1 : 1
  return html`<div class=${'chess-board' + (hands ? ' live' : '')} ref=${refer} ...${hands || {}}>${Array.from({length: 64}, (_, k) => {
    const i = flip ? 63 - k : k, p = pos.b[i], here = last?.t === i
    const cls = 'sq ' + ((i + (i >> 3)) % 2 ? 'dark' : 'light') + (here || last?.f === i ? ' last' : '') + (picked === i ? ' picked' : '') + (spots?.includes(i) ? p === '.' ? ' spot' : ' spot take' : '') + (aim === i ? ' aim' : '') + (checked === i ? ' check' : '')
    const inside = html`${k % 8 === 0 && html`<small class="rank">${8 - (i >> 3)}</small>`}${k > 55 && html`<small class="file">${'abcdefgh'[i % 8]}</small>`}
      ${p !== '.' && html`<${Man} key=${here ? 'm' + n : 'p' + p} p=${p} eyes=${checked === i} cls=${(here && !still ? 'slide' : '') + (lifted === i ? ' lifted' : '')}
        style=${here ? {'--dx': (last.f % 8 - i % 8) * way * 100 + '%', '--dy': ((last.f >> 3) - (i >> 3)) * way * 100 + '%'} : undefined} />`}`
    return onKey ? html`<button type="button" key=${i} class=${cls} aria-label=${square(i) + (p === '.' ? '' : `, ${COLOUR[sideOf(p)].toLowerCase()} ${NAMES[p.toLowerCase()]}`)} aria-pressed=${picked === i} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onKey(i) } }}>${inside}</button>`
      : html`<div key=${i} class=${cls}>${inside}</div>`
  })}</div>`
}

// What each side has taken: whatever the other side started with and hasn't got any more.
const FULL = {q: 1, r: 2, b: 2, n: 2, p: 8}
const taken = (b, side) => Object.entries(FULL).flatMap(([k, n]) => {
  const p = side === 'w' ? k : k.toUpperCase()
  return Array(Math.max(0, n - [...b].filter(x => x === p).length)).fill(p)
})
const time = ms => { const n = Math.ceil(ms / 1000); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') }

// One side's line above or below the board: who they are, what they've taken and their clock.
function Side({s, side, pos}) {
  const g = s.g, now = useNow(200), going = s.phase === 'turn' && g.pos.t === side
  const ms = g.left && (going && s.deadline ? Math.max(0, s.deadline - now) : g.left[side]), ids = g[side], won = g.over?.win === side
  return html`<div class=${'side-line' + (going ? ' going' : '') + (won ? ' won' : '')}>
    <span class="pair">${ids.map(id => html`<${Piece} key=${id} i=${of(s, id).piece} off=${!of(s, id).on} cls=${going && ids.length > 1 && id === g.who ? 'up' : ''} />`)}</span>
    <div><b>${going ? nameOf(s, g.who) : called(s, side)}</b><span class="taken">${taken(pos.b, side).map((p, i) => html`<${Man} key=${i} p=${p} />`)}</span></div>
    ${ms != null && html`<time class=${going && ms <= 20000 ? 'hurry' : ''}>${s.paused && going ? 'Paused' : time(ms)}</time>`}</div>`
}

// ---------- Phones ----------

function Sit({s, send}) {
  const g = s.g, sat = g.w[0] || g.b[0], open = g.w.length ? 'b' : 'w'
  if (g.teams) return html`<h1>Pick a side</h1><p>You take it in turns to move for your team.</p>
    <div class="benches">${['w', 'b'].map(v => html`<button type="button" key=${v} class=${g.mine === v ? 'on' : ''} aria-pressed=${g.mine === v} onClick=${() => send('sit', {v})}>
      <${Man} p=${KING[v]} eyes=${true} /><b>${COLOUR[v]}</b><ul>${g[v].map(id => html`<li key=${id}><${Piece} i=${of(s, id).piece} />${nameOf(s, id)}</li>`)}</ul></button>`)}</div>
    <div class="dock"><${HostOnly} s=${s} waiting=${`${nameOf(s, s.host)} starts the game.`}><${Btn} disabled=${!g.w.length || !g.b.length} go=${() => send('go')}>${g.w.length && g.b.length ? 'Start the game' : 'Each side needs somebody'}<//><//></div>`
  if (g.mine) return html`<div class="middle"><${Man} p=${KING[g.mine]} eyes=${true} cls="big" /><h1>You’re ${COLOUR[g.mine].toLowerCase()}</h1><p>Waiting for somebody to play you.</p></div>
    <div class="dock"><${Btn} cls="quiet" go=${() => send('sit', {v: null})}>Let somebody else play<//></div>`
  return html`<div class="middle">${sat ? html`<${Piece} i=${of(s, sat).piece} cls="big" /><h1>${g.n ? `${nameOf(s, sat)} stays on` : `${nameOf(s, sat)} wants a game`}</h1><p>Who’s playing them?</p>`
      : html`<h1>Who’s playing?</h1><p>The first two to sit down play. The winner stays on.</p>`}</div>
    <div class="dock">${sat ? html`<${Btn} go=${() => send('sit', {v: open})}>Play ${nameOf(s, sat)}<//>`
      : ['w', 'b'].map(v => html`<${Btn} key=${v} go=${() => send('sit', {v})}><${Man} p=${KING[v]} />Play ${COLOUR[v].toLowerCase()}<//>`)}</div>`
}

function Game({s, send, ask}) {
  const g = s.g, over = s.phase === 'result', mine = g.mine, them = mine && other(mine)
  const [picked, pick] = useState(null), [sent, setSent] = useState(null), [drag, setDrag] = useState(null), [promo, setPromo] = useState(null)
  const board = useRef(null), start = useRef(null), dropped = useRef(-1)
  // Your own move shows straight away, while the room is still hearing about it.
  const ahead = sent && sent.ply === g.ply && !over ? sent.m : null
  const pos = ahead ? play(g.pos, ahead) : g.pos, last = ahead || g.last, n = g.ply + (ahead ? 1 : 0)
  const turn = !over && g.who === s.me && !ahead
  const legal = useMemo(() => turn ? moves(g.pos) : [], [turn, g.ply, g.n])
  const from = drag ? drag.f : picked, spots = from == null ? [] : legal.filter(m => m.f === from).map(m => m.t)

  useEffect(() => { pick(null); setDrag(null); setPromo(null); start.current = null }, [s.stage])
  useEffect(() => { if (turn) { navigator.vibrate?.([40, 60, 40]); sound('turn') } }, [turn, s.stage])

  const make = async m => {
    pick(null)
    setPromo(null)
    setSent({m, ply: g.ply})
    navigator.vibrate?.(15)
    if (!await send('move', m)) setSent(null)
  }
  const go = (f, t, byHand) => {
    const ways = legal.filter(m => m.f === f && m.t === t)
    dropped.current = byHand ? g.ply + 1 : -1
    if (ways.length > 1) setPromo({f, t})
    else if (ways.length) make(ways[0])
  }
  // Tap a piece and then a square, or drag it with a finger.
  const tap = i => {
    if (!turn) return
    if (spots.includes(i)) go(picked, i)
    else pick(sideOf(g.pos.b[i]) === mine && picked !== i ? i : null)
  }
  const cellAt = (x, y) => {
    const r = board.current.getBoundingClientRect(), c = Math.floor((x - r.left) / r.width * 8), v = Math.floor((y - r.top) / r.height * 8)
    return c < 0 || c > 7 || v < 0 || v > 7 ? null : g.mine === 'b' ? 63 - (v * 8 + c) : v * 8 + c
  }
  const hands = turn && !promo && {
    onPointerDown: e => {
      if (start.current || (e.pointerType === 'mouse' && e.button)) return
      const i = cellAt(e.clientX, e.clientY)
      if (i == null) return
      try { board.current.setPointerCapture(e.pointerId) } catch {}
      const own = sideOf(g.pos.b[i]) === mine
      start.current = {id: e.pointerId, i, own, was: picked, x: e.clientX, y: e.clientY, size: board.current.clientWidth / 8, touch: e.pointerType !== 'mouse'}
      if (own) pick(i)
    },
    onPointerMove: e => {
      const d = start.current
      if (!d || d.id !== e.pointerId || !d.own || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7)) return
      d.moved = true
      // The square you'd drop on is the one under your finger. The piece floats above it, so you can see.
      setDrag({f: d.i, x: e.clientX, y: e.clientY - (d.touch ? d.size * .9 : 0), size: d.size * (d.touch ? 1.5 : 1.1), i: cellAt(e.clientX, e.clientY)})
    },
    onPointerUp: e => {
      const d = start.current
      if (!d || d.id !== e.pointerId) return
      start.current = null
      setDrag(null)
      const i = cellAt(e.clientX, e.clientY)
      if (d.moved) { if (i != null && legal.some(m => m.f === d.i && m.t === i)) go(d.i, i, true) }
      else if (!d.own) spots.includes(d.i) ? go(picked, d.i) : pick(null)
      else if (d.was === d.i) pick(null)
    },
    onPointerCancel: () => { start.current = null; setDrag(null) }
  }
  const flip = mine === 'b', top = flip ? 'w' : 'b', moved = lastMove(s)
  const check = !over && !ahead && inCheck(g.pos)
  const table = html`<div class="match"><${Side} s=${s} side=${top} pos=${pos} />
    <${Board} pos=${pos} last=${last} n=${n} flip=${flip} still=${dropped.current === n} picked=${turn ? from : null} spots=${spots} lifted=${drag?.f ?? promo?.f} aim=${drag && spots.includes(drag.i) ? drag.i : null} hands=${hands} onKey=${mine && !over ? tap : null} refer=${board} />
    <${Side} s=${s} side=${other(top)} pos=${pos} /></div>`

  if (over) {
    const {win} = g.over, two = s.players.filter(p => p.on).length === 2
    return html`<${Upright} /><div class=${'verdict' + (win && win === mine ? ' yes' : '')}><h1>${!win ? 'It’s a draw' : win === mine ? 'You won' : mine ? 'You lost' : `${called(s, win)} wins`}</h1><p>${why(s)}</p></div>
      ${table}<${Scores} s=${s} />
      <div class="dock row"><${HostOnly} s=${s}><${Btn} cls="quiet" go=${() => send('lobby')}>Change game<//><${Btn} go=${() => send('next')}>${two ? 'Play again' : 'Next game'}<//><//></div>`
  }
  return html`<${Upright} />${table}
    <p class="lastmove" role="status">${check ? html`<b>Check!</b> ` : ''}${turn ? html`<b>Your turn.</b> ` : ''}${moved || (turn ? 'Tap a piece to see where it can go' : `${called(s, 'w')} goes first`)}</p>
    ${!mine ? html`<div class="dock"><p class="hint">${g.teams ? 'You’re in from the next game' : 'You’re watching. The winner stays on'}</p></div>`
    : g.offer === them ? html`<div class="dock offer"><p class="hint strong">${called(s, them)} ${g[them].length > 1 ? 'are' : 'is'} offering a draw</p><div class="dock row"><${Btn} cls="quiet" go=${() => send('nodraw')}>Play on<//><${Btn} go=${() => send('draw')}>Agree<//></div></div>`
    : g.gone === them ? html`<div class="dock"><${Btn} go=${() => send('claim')}>${called(s, them)}’s gone. Take the win<//></div>`
    : html`<div class="dock row"><${Btn} cls="quiet" disabled=${g.asked} go=${() => send('draw')}>${g.offer === mine ? 'Draw offered' : 'Offer a draw'}<//>
      <button type="button" class="btn quiet" onClick=${() => ask({title: 'Give up this game?', text: `${called(s, them)} gets the win.`, yes: 'Resign', run: () => send('resign')})}>Resign</button></div>`}
    ${drag && html`<div class="ghost man-ghost" style=${{left: drag.x + 'px', top: drag.y + 'px', '--size': drag.size + 'px'}}><${Man} p=${g.pos.b[drag.f]} /></div>`}
    ${promo && html`<div class="sheet-back"><div class="sheet" role="dialog" aria-label="Choose a piece"><h2>What does it become?</h2>
      <div class="crowning">${[...'qrbn'].map(p => html`<button type="button" key=${p} onClick=${() => make({...promo, p})}><${Man} p=${mine === 'w' ? p.toUpperCase() : p} /><b>${NAMES[p]}</b></button>`)}</div>
      <button class="btn quiet" onClick=${() => { setPromo(null); pick(null) }}>Put it back</button></div></div>`}`
}
export const ChessPhone = props => props.s.phase === 'sit' ? html`<${Sit} ...${props} />` : html`<${Game} ...${props} />`

// ---------- TV ----------

export function ChessTV({s}) {
  const g = s.g, sit = s.phase === 'sit', over = s.phase === 'result'
  const board = html`<${Board} pos=${g.pos} last=${g.last} n=${g.ply} />`
  if (sit) return html`<div class="table">${board}<div class="side"><h1>${g.teams ? 'Pick a side' : g.w.length || g.b.length ? 'Who’s next?' : 'Who’s playing?'}</h1>
      <p class="line">${g.teams ? `Take it in turns to move for your team. ${nameOf(s, s.host)} can start from their phone.` : 'Sit down from your phone. The winner stays on.'}</p>
      <div class="chairs">${['b', 'w'].map(v => html`<div key=${v} class=${g[v].length ? '' : 'empty'}><${Man} p=${KING[v]} eyes=${true} /><b>${g[v].length ? names(s, g[v]) : 'Nobody yet'}</b></div>`)}</div></div></div>`
  // Pairs of moves, with their numbers. Only the latest ones fit.
  const first = g.ply - g.moves.length, rows = []
  for (let i = first + first % 2; i < g.ply; i += 2) rows.push([i / 2 + 1, g.moves[i - first], g.moves[i - first + 1]])
  return html`<div class="table">${board}<div class="side match">
    <${Side} s=${s} side="b" pos=${g.pos} />
    ${over ? html`<div class="outcome"><h1>${g.over.win ? `${called(s, g.over.win)} wins` : 'It’s a draw'}</h1><p class="line">${why(s)}</p><p class="nextup">${nameOf(s, s.host)}, tap ${s.players.filter(p => p.on).length === 2 ? 'Play again' : 'Next game'} on your phone</p></div>`
      : html`<div class="moves"><p class="line">${inCheck(g.pos) ? html`<b>Check!</b> ` : ''}${g.offer ? `${called(s, g.offer)} offered a draw` : lastMove(s) || `${called(s, 'w')} goes first`}</p>
        <ol>${rows.slice(-5).map(([n, a, b]) => html`<li key=${n}><i>${n}</i><b>${a}</b><b>${b || ''}</b></li>`)}</ol></div>`}
    <${Side} s=${s} side="w" pos=${g.pos} /></div></div>`
}
