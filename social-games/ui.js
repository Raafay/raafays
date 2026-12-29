// Shared drawing: the players' pieces, icons, clocks, lettering that fits its space.

import { html, useState, useEffect, useLayoutEffect, useRef } from './vendor/preact.js'

export const GAMES = {
  alibi: {
    name: 'Alibi', players: '3 to 11', time: 'About 10 minutes a case',
    line: 'There’s been a murder. Everyone has an alibi, and one of them’s a lie.',
    how: ['Check your phone in secret. One of you did it. The others all have proof they didn’t, hidden in the house.',
      'When the lights go out, pick a room and search it. Hand in what you find, or swap it for a fake.',
      'After three blackouts, vote for who did it. Anyone can lie, so watch each other.']
  },
  quiz: {
    name: 'Quiz', players: '1 to 11', min: 1, time: 'About 5 minutes',
    line: 'You pick the categories, from Harry Potter to quick maths. The fastest right answer scores the most.',
    how: ['Choose some categories, like Harry Potter, food, films or sport. Or play with all of them.',
      'Read the question, then tap your answer before time runs out. Your first tap counts.',
      'The faster you are, the more you score. The last question is worth double.']
  },
  bluff: {
    name: 'Bluff', players: '3 to 11', time: 'About 15 minutes',
    line: 'Make up an answer good enough to fool the room.',
    how: ['You’ll get a strange word or an odd fact with a gap. Write a fake answer on your phone.',
      'Your fakes get mixed in with the real answer. Pick the one you believe.',
      'You get 2 points for finding the truth, and 1 for everyone who falls for yours.']
  },
  forehead: {
    name: 'Forehead', players: '3 to 11', time: 'About 2 minutes each',
    line: 'The word’s on your head. Everyone else gives you clues.',
    how: ['When it’s your turn, hold your phone to your forehead with the screen facing out.',
      'Everyone gives you clues. They can’t say the word itself.',
      'Someone else taps Got it when you guess right. Get as many as you can before time’s up.']
  },
  tiles: {
    name: 'Tiles', players: '3 to 11', time: 'About 30 minutes',
    line: 'Build words across one big board. Your letters stay on your phone.',
    how: ['Everyone gets seven letters on their own phone. With five or more of you, you play in teams.',
      'On your turn, join a word onto the board. Coloured squares are worth more.',
      'The highest score at the end wins.']
  },
  sketch: {
    name: 'Sketch', players: '3 to 11', time: 'About 2 minutes each',
    line: 'Draw it on your phone while everyone races to guess.',
    how: ['When it’s your turn, pick a word and draw it on your phone. No letters or numbers.',
      'Everyone else types their guess. Don’t shout it out.',
      'The faster you guess, the more you score. The artist scores when people get it.']
  },
  chess: {
    name: 'Chess', players: '2 to 11', min: 2, time: 'Up to 20 minutes',
    line: 'Play from your phones with the board on the TV. The winner stays on.',
    how: ['Two of you sit down to play, and everyone else watches. With just two of you, it starts straight away.',
      'Tap a piece and dots show where it can go. Tap one, or drag the piece there.',
      'The winner stays on and somebody else takes the empty seat. Or play in teams, taking turns to move.']
  }
}

export const INK = '#1c1242'

// ---------- Pieces ----------

const P = {
  circle: '<circle cx="50" cy="56" r="42"/>',
  square: '<rect x="9" y="17" width="82" height="81" rx="9"/>',
  triangle: '<path d="M50 9 96 98H4Z"/>',
  dome: '<path d="M7 98V58a43 43 0 0 1 86 0v40Z"/>',
  hex: '<path d="M27 15h46l23 41-23 42H27L4 56Z"/>',
  diamond: '<path d="M50 6 95 52 50 98 5 52Z"/>',
  tall: '<rect x="20" y="4" width="60" height="94" rx="30"/>',
  flower: '<path d="M50 6c13 0 21 9 21 19 11-4 24 3 26 15s-6 20-14 23c5 9 2 22-9 27-9 4-19 1-24-7-5 8-15 11-24 7-11-5-14-18-9-27C9 60 1 52 3 40s15-19 26-15C29 15 37 6 50 6Z"/>',
  star: '<path d="M50 4 64 33 97 38 73 62 79 96 50 80 21 96 27 62 3 38 36 33Z"/>',
  drop: '<path d="M50 3C64 32 91 45 91 66c0 20-18 32-41 32S9 86 9 66C9 45 36 32 50 3Z"/>',
  plus: '<path d="M33 9h34v28h28v34H67v27H33V71H5V37h28Z"/>'
}
// shape, colour, where the eyes sit
const PIECES = [
  ['circle', '#ff6b4a', 50], ['square', '#ffe57d', 48], ['triangle', '#37c871', 68], ['dome', '#5aa9ff', 52], ['flower', '#fffdf6', 50],
  ['star', '#ff9a2e', 55], ['drop', '#2fd0c5', 64], ['hex', '#a784ff', 50], ['plus', '#d6ea4a', 53], ['tall', '#e3b485', 38], ['diamond', '#ff5d8f', 52]
]
export const colourOf = i => PIECES[i]?.[1] || '#fff'

export function pieceSVG(i, {look = 0, down = 0, shut = false, flat = false, fill} = {}) {
  const [shape, colour, y] = PIECES[i] || PIECES[0]
  const eye = x => shut
    ? `<path d="M${x - 9} ${y}q9 8 18 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="${y}" r="11.5" fill="#fff" stroke="none"/><circle cx="${x + look * 5}" cy="${y + down * 5}" r="5.6" fill="${INK}" stroke="none"/>`
  return `<g fill="${fill || colour}" ${flat ? '' : `stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"`}>${P[shape]}</g>${eye(36)}${eye(64)}`
}
export const Piece = ({i, look, down, shut, off, cls = ''}) => html`
  <svg class=${'piece ' + cls + (off ? ' off' : '')} viewBox="0 0 100 102" aria-hidden="true"
    dangerouslySetInnerHTML=${{__html: pieceSVG(i, {look, down, shut: shut || off})}}></svg>`

export const Who = ({p, size}) => p && html`<span class=${'who ' + (size || '')}><${Piece} i=${p.piece} off=${!p.on} /><b>${p.name}</b></span>`

// ---------- Icons ----------

const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5ZM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  undo: '<path d="M8 5 4 9l4 4M4.500 9H14a5 5 0 0 1 0 10H8"/>',
  bin: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',
  mix: '<path d="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M18 4.500 20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>',
  tick: '<path d="m5 13 4.500 4.500L19 7"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  bang: '<path d="M12 4.500v9.500M12 19.200v.01"/>'
}
export const Icon = ({n}) => html`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{__html: ICONS[n]}}></svg>`

// ---------- Time ----------

let offset = 0
export const setOffset = ms => { offset = ms }
export const roomNow = () => Date.now() + offset
export function useNow(every = 200) {
  const [, again] = useState(0)
  useEffect(() => { const t = setInterval(() => again(n => n + 1), every); return () => clearInterval(t) }, [every])
  return roomNow()
}
export const secondsLeft = (s, now) => s.deadline ? Math.max(0, Math.ceil((s.deadline - now) / 1000)) : null
export const clock = n => n == null ? '' : n >= 60 ? Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') : String(n)
export function Clock({s, max}) {
  const n = secondsLeft(s, useNow())
  if (s.paused) return html`<span class="clock">Paused</span>`
  if (n == null) return null
  return html`<span class=${'clock' + (n <= 10 ? ' hurry' : '')} role="timer">${clock(max ? Math.min(n, max) : n)}</span>`
}

// ---------- Lettering that fits ----------

const probe = document.createElement('canvas').getContext('2d')
export function fit(text, w, h, {max = 400, lines = 3, weight = 900, lead = 1} = {}) {
  probe.font = weight + ' 100px Gabarito, sans-serif'
  const words = String(text).split(' ')
  let best = 0
  for (let n = 1; n <= Math.min(lines, words.length); n++) {
    // Fill n lines as evenly as the words allow.
    let lo = 0, hi = 1e5
    const width = t => probe.measureText(t).width
    const fits = limit => { let count = 1, line = ''; for (const x of words) { const next = line ? line + ' ' + x : x; if (width(next) > limit) { if (!line || width(x) > limit) return false; count++; line = x } else line = next } return count <= n }
    for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; fits(mid) ? hi = mid : lo = mid }
    best = Math.max(best, Math.min(w / hi * 100 * 0.985, h / (n * lead)))
  }
  return Math.min(best, max)
}
export function Fit({text, max, lines, cls = '', lead = 1}) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    const set = () => { el.style.fontSize = '1px'; el.style.fontSize = fit(text, el.parentElement.clientWidth, el.parentElement.clientHeight, {max, lines, lead}) + 'px' }
    set()
    const watch = new ResizeObserver(set)
    watch.observe(el.parentElement)
    document.fonts?.ready.then(set)
    return () => watch.disconnect()
  }, [text, max, lines])
  return html`<span class=${'fit ' + cls} style=${{lineHeight: lead}} ref=${ref}>${text}</span>`
}

// ---------- Drawing ----------

export const PENS = ['#1c1242', '#e5352b', '#ff9a2e', '#ffcf33', '#2fae5f', '#2fc5e0', '#2f55e0', '#8a55e6', '#ff8fc4', '#8a5a34', '#9a96a8', '#ffffff']
export class Picture {
  constructor() { this.strokes = []; this.screens = new Set(); this.id = null }
  attach(canvas) { this.screens.add(canvas); this.all(canvas); return () => this.screens.delete(canvas) }
  all(only) {
    for (const c of only ? [only] : this.screens) {
      const x = c.getContext('2d')
      x.clearRect(0, 0, c.width, c.height)
      for (const s of this.strokes) this.stroke(c, s, 0)
    }
  }
  stroke(c, s, from) {
    const x = c.getContext('2d'), k = c.width / 1000, p = s.p
    x.lineCap = x.lineJoin = 'round'
    x.lineWidth = s.w * k
    x.strokeStyle = x.fillStyle = PENS[s.c]
    if (p.length === 2) { x.beginPath(); x.arc(p[0] * k, p[1] * k, s.w * k / 2, 0, 7); x.fill(); return }
    // Curves through the halfway points, so quick lines come out smooth.
    x.beginPath()
    let i = Math.max(0, from - 4)
    if (i) x.moveTo((p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k)
    else x.moveTo(p[0] * k, p[1] * k)
    for (i += 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k)
    x.lineTo(p.at(-2) * k, p.at(-1) * k)
    x.stroke()
  }
  hear(d) {
    if (d.k === 'line') { this.strokes.push({c: d.c, w: d.w, p: d.p.slice()}); this.last(0) }
    else if (d.k === 'more') { const s = this.strokes.at(-1); if (s) { const n = s.p.length; s.p.push(...d.p); this.last(n) } }
    else if (d.k === 'undo') { this.strokes.pop(); this.all() }
    else if (d.k === 'clear') { this.strokes = []; this.all() }
    else if (d.k === 'from') { this.strokes = this.strokes.slice(0, d.from).concat(d.v); this.all() }
    else if (d.k === 'all') {
      const same = d.id === this.id && d.v.length === this.strokes.length && d.v.every((s, i) => s.p.length === this.strokes[i].p.length)
      this.id = d.id
      if (!same) { this.strokes = d.v; this.all() }
    }
  }
  last(from) { const s = this.strokes.at(-1); if (s) for (const c of this.screens) this.stroke(c, s, from) }
}
export function Canvas({picture, cls = '', children}) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const c = ref.current
    const size = () => {
      const w = Math.round(Math.min(1400, c.clientWidth * Math.min(2, devicePixelRatio || 1))) || 300
      if (c.width !== w) { c.width = c.height = w; picture.all(c) }
    }
    size()
    const off = picture.attach(c), watch = new ResizeObserver(size)
    watch.observe(c)
    return () => { off(); watch.disconnect() }
  }, [picture])
  return html`<canvas class=${'paper ' + cls} ref=${ref} width="600" height="600" role="img" aria-label="The drawing"></canvas>`
}

// ---------- Small sounds, made here so there's nothing to download ----------

let audio, quiet = false
export const isQuiet = () => quiet
export function hush(v) { quiet = v }
export function allowSound() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume() } catch {} }
const NOTES = {
  move: [[250, 0, .05], [170, .03, .06]], check: [[440, 0, .08], [440, .13, .12]],
  dark: [[196, 0, .16], [131, .14, .34]], light: [[587, 0, .07], [880, .07, .14]],
  join: [[520, 0, .09], [780, .08, .12]], lock: [[660, 0, .07]], tick: [[900, 0, .03]], turn: [[392, 0, .1], [523, .1, .16]],
  good: [[523, 0, .1], [659, .09, .1], [784, .18, .22]], bad: [[300, 0, .12], [220, .11, .2]], win: [[523, 0, .12], [659, .12, .12], [784, .24, .12], [1047, .36, .35]]
}
export function play(name) {
  if (quiet || !audio || audio.state !== 'running') return
  for (const [f, at, len] of NOTES[name] || []) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
    o.type = 'triangle'
    o.frequency.value = f
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(name === 'tick' ? .08 : .16, t + .01)
    g.gain.exponentialRampToValueAtTime(.001, t + len + .06)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + len + .1)
  }
}

// ---------- Working out results the same way everywhere ----------

export const names = (s, ids) => {
  const list = ids.map(id => s.players.find(p => p.id === id)?.name || 'Someone who left')
  return list.length < 2 ? list[0] || '' : list.slice(0, -1).join(', ') + ' and ' + list.at(-1)
}
export function ranking(s) {
  const rows = s.game === 'tiles' && s.g.seats
    ? s.g.seats.filter(x => !x.out).map(x => ({key: x.ids[0], name: x.name, score: x.score, ids: x.ids}))
    : s.players.map(p => ({key: p.id, name: p.name, score: p.score, ids: [p.id]}))
  rows.sort((a, b) => b.score - a.score)
  for (const r of rows) r.place = 1 + rows.filter(x => x.score > r.score).length
  return rows
}
// Bluff's reveal: every fake somebody fell for, one at a time, then the truth.
export function revealSteps(s, now) {
  const all = s.g.options || []
  const fell = all.filter(o => !o.truth && o.picked.length).sort((a, b) => a.picked.length - b.picked.length)
  const order = [...fell, all.find(o => o.truth)].filter(Boolean)
  const START = 1500, EACH = 2600
  const t = now - s.since
  return {
    shown: new Set(order.filter((_, i) => t >= START + i * EACH).map(o => o.id)),
    current: order[Math.max(-1, Math.min(order.length - 1, Math.floor((t - START) / EACH)))]?.id,
    done: t >= START + (order.length - 1) * EACH + 1200
  }
}
