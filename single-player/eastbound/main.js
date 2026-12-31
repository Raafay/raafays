// Runs the game: the start screen, the kinds of ride, the controls, the camera, riding with friends, and what happens at the finish or after a crash.
import { Engine } from './engine.js'
import { Road } from './road.js'
import { furnish, flags } from './signage.js'
import { Rider, BIKES } from './rider.js'
import { MPH } from './traffic.js'
import { Sound, prepare } from './sound.js'
import { sky } from './daylight.js'
import { Film, PAINTS } from './film.js'
import { LiveMap, bend } from './map.js'
import { pick, HELP } from './quotes.js'
import { picture, plate, face as letters } from './plates.js'
import { platesScreen, rankingScreen, board, moved } from './screens.js'
import * as scores from './scores.js'
import { Points, chase } from './points.js'
import { trip, away, timed, course, setsOff, LEAST as SHORTEST } from './places.js'
import { pickRoute, wording } from './route.js'
import { Stick, pushed, LEAN } from './stick.js'
import { another } from './back.js'
import { link, read, share, door } from './share.js'
import { Lobby, make, seat, token, tidy, CODE } from './lobby.js'
import { Pack, slot, write, order, named, LINE, BRAKE, DOWN, DONE, AWAY, HORN } from './pack.js'
import { Flow } from './flow.js'
import { Friends, LEAST, MOST, roadButtons, results, badge } from './friends.js'

const $ = q => document.querySelector(q), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, toward = (a, b, k) => a + (b - a) * k
const touch = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches
export const ROADS = {
  a406: { label: 'A406', name: 'North Circular', green: true },
  m62: { label: 'M62', name: 'Liverpool to North Cave' },
  m25: { label: 'M25', name: 'One full lap' }
}
const memory = scores.mine, keep = scores.keep, time = scores.clock, number = n => Math.floor(n).toLocaleString('en-GB'), dare = read(location.search) // dare: the score in the link they opened, if there was one
const engine = new Engine($('#view')), rider = new Rider(), sound = new Sound(), film = new Film(engine), live = new LiveMap($('#map'))
let at = 'load', held = false, last = 0, clockNow = 0, frozen = false, road = null, run = null, hit = 0, watched = 0, which = dare?.road || (ROADS[memory.road] ? memory.road : 'a406')
const BIKE = 'super' // everybody rides the same one
let rear = false // seen from behind the bike just now
const go = where => { at = where; rear = behind(); Object.assign(document.body.dataset, { at: where, view: rear ? 'behind' : 'saddle' }); document.body.classList.toggle('crew', !!crew) }
const from_ = () => mode === 'easy' || mode === 'race' // rides from one place to another
const miles = m => (m / 1609.344 < 10 ? (m / 1609.344).toFixed(1) : Math.round(m / 1609.344)) + ''

// ---------- three kinds of ride ----------
// high: one go for points, from any junction and either way, until you crash. time: against the clock with save points, over a whole road or between any
// two junctions. easy: from one place to another, with nothing to beat. With friends it is either `easy` as well, or `race`: first there wins.
const MODES = ['high', 'time', 'easy']
let mode = dare?.mode || (MODES.includes(memory.mode) ? memory.mode : memory.rides.some(r => r.leg && !r.done) ? 'time' : 'high'), way = null, pts = null, hunt = null, prey = null // way: where the ride goes. It is null for a whole road against the clock
const KEPT = { high: 'starts', time: 'parts', easy: 'ways' }, picked = (m, road) => memory[KEPT[m]]?.[road] || [] // each kind of ride remembers what was last picked on each road
const remember = (m, road, picks) => keep({ [KEPT[m]]: { ...memory[KEPT[m]], [road]: picks } })
function plot() { const [a, b] = picked(mode, which); way = mode === 'high' ? away(which, a, b) : mode === 'time' ? a && timed([which, a, b].join('~'))?.way || null : trip(which, a, b) }
if (dare && (dare.from || dare.mode === 'time')) remember(dare.mode, which, dare.from ? [dare.from, dare.mode === 'high' ? dare.back : dare.to] : null); plot()
const dared = () => dare && dare.road === which && dare.mode === mode && (mode === 'high' || (dare.from || '') === (way?.from.id || '') && (dare.to || '') === (way?.to.id || '')) ? dare : null
const ride = () => course(which, mode === 'time' ? way : null), stretch = () => `${way.from.name} to ${way.to.name}`, end = () => way ? Math.min(way.to.s, road.length) : road.length // which timed ride it is, what to call it, and where it ends
const level = () => mode === 'high' ? at === 'menu' ? 0 : 1 - Math.exp(-(pts?.metres || 0) / 14000) : from_() ? 0 : way ? 1 - Math.exp(-Math.max(0, rider.s - way.from.s) / 14000) : road.progress(rider.s) // how hard the traffic makes it, from 0 to 1
// A chilled ride sets off just after sunrise, and the morning brightens as you go. A race sets off in the late afternoon and heads for sunset. On the others every mile has its own time of day.
const morning = s => [[0, 7.1, 104, 5], [25e3, 8.3, 118, 15], [70e3, 10.3, 142, 30], [160e3, 13, 190, 42]].map(([d, hour, sun, up]) => [(s + d) / road.length, hour, sun, up, .85, 0])
const evening = s => [[0, 16.6, 246, 27], [30e3, 17.9, 262, 17], [80e3, 19.3, 278, 7], [160e3, 20.4, 291, .5]].map(([d, hour, sun, up]) => [(s + d) / road.length, hour, sun, up, .8, 0])
function ready(calm) { road.day = mode === 'easy' ? morning(way.from.s) : mode === 'race' ? evening(way.from.s) : null; engine.traffic.calm = calm }

// ---------- the big signs over the road ----------
const BLANK = { type: 'limit', n: 0 }, SHUT = { type: 'shut' }, L60 = { type: 'limit', n: 60 }
let raining = 0
function limits(s, lane, w) { // lane 0 is the outside one
  const n = engine.traffic.advice?.(s, lane); if (n) return n === 'shut' ? SHUT : NUM[n] ||= { type: 'limit', n }
  return raining > .4 && w.limit >= 60 ? L60 : BLANK
}
const NUM = {}
function warn(e) {
  if (e.kind !== 'works') return; const w = 2.7, h = 3.05, n = road.at(e.s0, {}).lanes
  road.add([{ s: e.s0 - 690, k: 'sign', art: { type: 'works', line1: 'Road works', line2: '800 yards' }, w, h, x: -1.2, lift: .5 }, ...[350, 150].map(d => ({ s: e.s0 - d, k: 'sign', art: { type: 'closed', lane: n - 1 - e.lane, n }, w: 3.2, h: 2.6, x: -1.2, lift: .5 }))])
}

// ---------- controls ----------
const keys = new Set(), hand = { id: null, x: 0, y: 0, stick: 0, brake: 0, gas: 0 }, tilt = { on: false, now: 0, zero: null, seen: false }, pad = $('#touch'), press = new Map(), stick = new Stick($('#stick'), $('#dock'))
pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (e.target.closest('#touch,#view,#ride')) e.preventDefault() })
pad.addEventListener('pointerdown', e => {
  if (at === 'replay' || at === 'over' || at === 'closed') return skip(); if (at !== 'ride') return; try { pad.setPointerCapture(e.pointerId) } catch { } press.set(e.pointerId, e.clientX > innerWidth / 2 ? 'gas' : 'brake'); if (hand.id !== null) return
  const on = stick.over(e.clientX, e.clientY); Object.assign(hand, { id: e.pointerId, x: on ? stick.x : e.clientX, y: on ? stick.y : e.clientY, stick: 0, reach: e.pointerType === 'mouse' && !stick.on ? 120 : LEAN }); aside(e.clientX); if (!tilt.on) slide(e) // on the joystick, it is pushed as far as it is touched off centre. Anywhere else, that is the middle
})
pad.addEventListener('pointermove', e => { if (e.pointerId === hand.id && !tilt.on) slide(e) })
function slide(e) {
  hand.x = clamp(hand.x, e.clientX - hand.reach, e.clientX + hand.reach); hand.stick = (e.clientX - hand.x) / hand.reach // the further it slides, the harder he leans, and turning back always answers at once
  hand.y = clamp(hand.y, e.clientY - 92, e.clientY + 76); Object.assign(hand, pushed(e.clientY - hand.y), { dx: e.clientX - hand.x, dy: e.clientY - hand.y }); stick.grab(hand.x, hand.y)
}
const letGo = () => { Object.assign(hand, { id: null, stick: 0, brake: 0, gas: 0 }); press.clear(); stick.drop() }
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => { if (at !== 'load' && !held && !document.hidden) sound.wake() }, { passive: true }) // a phone only lets sound start after a touch, and a friend's ride can begin without one
const lift = e => { press.delete(e.pointerId); if (e.pointerId === hand.id) { const others = [...press]; letGo(); for (const [k, v] of others) press.set(k, v) } }
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, lift)
const NAMES = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake', ArrowUp: 'gas', KeyW: 'gas' }
addEventListener('keydown', e => {
  if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return
  if (at === 'ride') { const k = NAMES[e.code]; if (k) { keys.add(k); e.preventDefault() } if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); held ? carryOn() : hold() } if (!e.repeat && !held) { if (e.code === 'KeyH') signal('horn'); if (e.code === 'KeyF') signal('flash'); if (e.code === 'KeyV') swap(); if (rider.manual && (e.code === 'KeyE' || e.code === 'KeyQ')) gear(e.code === 'KeyE' ? 1 : -1) } }
  else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !document.querySelector('dialog[open]') && (e.target === document.body || e.target === document.documentElement)) { e.preventDefault(); if (at === 'menu') (friends.open ? $('#setoff') : pals ? $('#create') : $('#start')).click(); else if (at === 'done' || card) $('#again').click(); else skip() }
  if (e.code === 'KeyM') quiet(sound.on)
})
addEventListener('keyup', e => { const k = NAMES[e.code]; if (k) keys.delete(k); if (e.code === 'KeyH') sound.beep?.(false) }); addEventListener('blur', () => keys.clear())
addEventListener('deviceorientation', e => { if (e.gamma == null) return; tilt.seen = true; const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0, v = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : a === 180 ? -e.gamma : e.gamma; tilt.raw = v; if (tilt.zero == null) tilt.zero = clamp(v, -14, 14); tilt.now = toward(tilt.now, clamp((v - tilt.zero) / 21, -1, 1), .5) })
for (const k of ['horn', 'flash']) { const b = $('#' + k); b.addEventListener('pointerdown', e => { e.preventDefault(); signal(k) }); for (const up of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(up, () => { if (k === 'horn') sound.beep?.(false) }) }

let bars = 0
function steer(dt) { // the arrows push the bars over and let them back. The thumb and the tilt say exactly how far
  const push = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), t = Math.abs(tilt.now) < .04 ? 0 : tilt.now; if (push * bars < 0) bars = 0
  bars = push ? clamp(bars + push * dt * 4.2, -.86, .86) : bars * Math.exp(-dt * 15); rider.stick = push || Math.abs(bars) > .02 ? bars : tilt.on ? t : hand.stick
  const held_ = tilt.on ? [...press.values()] : []
  rider.brake = Math.max(keys.has('brake') ? 1 : 0, hand.brake, held_.includes('brake') ? 1 : 0); rider.gas = rider.brake > .04 ? 0 : Math.max(keys.has('gas') ? 1 : 0, hand.gas, held_.includes('gas') ? 1 : 0)
  if (!rider.easy && !(rider.led > 0)) return; const q = rider.stick, w = rider.here, mid = w ? w.right - w.lw * (clamp(Math.round((w.right - rider.x) / w.lw - .5), 0, w.lanes - 1) + .5) : rider.x, lane = crew ? mid + (rider.x < mid ? -.88 : .88) : mid // chilled, and for the first few seconds of any ride: the thumb says where to go, not how hard to lean, and with no thumb he settles in the middle of the lane. With friends it is whichever half of the lane he is in, so that two of them don't end up inside each other
  if (Math.abs(q) > .05) { rider.aim = rider.x + rider.u * .08 + Math.sign(q) * (.3 * Math.abs(q) + .7 * q * q) * 1.7; idle = 0 } else { if (!idle) rider.aim = rider.x + rider.u * .13; idle += dt; if (idle > 1.2 && rider.v > 9) rider.aim = toward(rider.aim, lane, Math.min(1, dt * .8)) }
}
let idle = 0
function gear(by) { if (at === 'ride' && !held && !rider.down && !rider.change(by)) navigator.vibrate?.(20) }
for (const [q, by] of [['#up', 1], ['#down', -1]]) $(q).addEventListener('pointerdown', e => { e.preventDefault(); gear(by) })
const aside = x => { const left = x < innerWidth / 2; if (left !== document.body.classList.contains('lefty')) document.body.classList.toggle('lefty', left) } // with no joystick on the screen, the gear buttons keep out from under the thumb
// Which side the joystick rests on: the one they have picked, or the right of a phone held upright and the left of anything wider. Nowhere if it is turned off or the phone is steered by tilting.
const side = () => memory.stick || (innerHeight > innerWidth ? 'right' : 'left')
function seated() { const on = tilt.on || side() === 'off' ? '' : side(); if (on) document.body.dataset.stick = on; else delete document.body.dataset.stick; stick.rest(); for (const b of document.querySelectorAll('[data-side]')) b.setAttribute('aria-pressed', b.dataset.side === side()); $('#sides').hidden = tilt.on }
let flashed = 0
function signal(kind) {
  if (at !== 'ride' || held || rider.down) return; if (kind === 'horn') { sound.beep?.(true); if (crew) crew.honk = true } else { flashed = .42; sound.click?.() }
  const did = engine.traffic.signal?.(kind, { s: rider.s, x: rider.x, v: rider.v, t: clockNow, live: rider.live }) || []; for (const d of did) if (d.did === 'braked' && Math.random() < .3) setTimeout(() => sound.horn(d.side || 1, false), 500)
}

// ---------- the helmet camera ----------
const cam = { yaw: 0, gaze: 0, nod: 0, dive: 0, x: 0, y: 0, z: 0, was: [0, 0, 0] }, st = { s: 0, x: 0, v: 20, lift: 0, shutter: .028, spin: [0, 0, 0], limits, crash: 0, mist: 0, gone: false }
const buzz = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3
let wet = .7, caught = 0
function look(dt) {
  const r = rider, t = clockNow, k = n => Math.min(1, dt * n), now = road.now, i = Math.floor(r.s / 16) + 40, far = Math.min(road.count - 1, i + 6), ahead = road.T[far] - now.heading, fast = r.v / 84
  const w = sky(road, r.s); raining = w.rain; wet = toward(wet, w.wet, k(.25)); r.wet = wet; const n = w.night; engine.traffic.rain = w.rain; engine.traffic.dark = n > .3
  cam.yaw = toward(cam.yaw, Math.atan2(r.u, r.v) * 1.35, k(12)); cam.gaze = toward(cam.gaze, clamp(ahead * .55 + (r.aim - r.x) * .012, -.30, .30), k(5)); cam.dive = toward(cam.dive, clamp(-(r.push || 0) * .0021, -.016, .026), k(7)); cam.nod = toward(cam.nod, clamp((r.push || 0) * .0030, -.034, .022) - (r.cut > 0 ? .008 : 0), k(6))
  cam.x = toward(cam.x, r.lean * .13, k(6)); cam.y = toward(cam.y, -Math.abs(r.lean) * .05, k(6)); cam.z = toward(cam.z, clamp((r.push || 0) * -.0035, -.03, .035), k(5)); flashed = Math.max(0, flashed - dt); caught = Math.max(0, caught - dt * 3.2)
  const j = fast * fast, sh = .0011 + .0030 * Math.min(j, 2) + .011 * r.buffet * Math.min(fast, 1.3) + .010 * r.wobble, main = flashed > 0 && (flashed * 7) % 1 > .35 ? 1.5 : 0
  Object.assign(st, {
    s: r.s, x: r.x, v: r.v, lean: r.lean, yaw: cam.yaw, dive: cam.dive, gaze: cam.gaze + buzz(t, 31, 47, 71) * sh * .5, nod: cam.nod + buzz(t, 43, 67, 97) * sh, shakeR: buzz(t, 23, 37, 59) * sh * 1.6, headX: cam.x, headY: cam.y + buzz(t, 53, 79, 101) * .0012 * j, headZ: cam.z,
    bodies: null, glows: null, sparks: null, dark: null, black: 0, rush: clamp(fast * 1.05, 0, 1.4), time: t, dt, night: n, wet, rain: w.rain, mist: engine.traffic.mist || 0, amb: w.amb, fog: w.fog, haze: w.haze, sun: w.sun, sunset: w.sunset, beam: Math.max(ease(n, .12, .55), main), lamps: ease(n, .15, .5), exposure: (.72 + n * 1.1) * (1 + caught * 1.6), rev: r.rpm / 15000, gear: r.gear, lift: 0, crash: 0, gone: false, still: false, cam: null, crisp: false,
    clock: w.clock, placeShort: road.area(r.s), trip: miles(mode === 'high' && at === 'ride' ? pts.metres : Math.max(0, end() - r.s)) + ' mi'
  })
  const turn = [st.yaw * .7 + st.gaze, st.nod, st.lean * .6 + st.shakeR]; for (let i = 0; i < 3; i++) { const rate = clamp((turn[i] - cam.was[i]) / Math.max(dt, .004), -9, 9); st.spin[i] = clamp((i ? rate : -rate) * st.shutter * .45, -.07, .07) } cam.was = turn
}

// ---------- what shows on screen ----------
const say = (text, kind) => { const box = $('#say'), s = document.createElement('span'); s.textContent = text; s.className = kind || ''; box.append(s); while (box.children.length > 2) box.firstChild.remove(); s.addEventListener('animationend', () => s.remove()) }
let signOff = 0, shownTime = '', shownLeft = '', nextJ = 0, howled = 0
function board_(ref, name, green) { if (live.on) return live.pass(ref, name, green); const el = $('#sign'); el.querySelector('i').textContent = ref; el.querySelector('span').textContent = name; el.classList.toggle('green', !!green); el.classList.add('on'); clearTimeout(signOff); signOff = setTimeout(() => el.classList.remove('on'), 2600) }
function news() {
  for (const n of rider.news) {
    if (n.kind === 'near') { if (mode === 'easy') continue; const w = mode === 'high' && pts.pass(n.side); if (w) say(`${w.two ? 'Between two ' : ''}+${w.won}`, 'good'); sound.tick(!!w.two); if (!still) navigator.vibrate?.(w.two ? 22 : 9) }
    else if (n.kind === 'off') say(mode === 'high' ? 'No points at the side' : 'Slow on the hard shoulder')
    else if (n.kind === 'leaving') say('This lane leaves the ' + road.label, 'quiet')
    else if (n.kind === 'ends') say('Your lane ends', 'quiet')
    else if (n.kind === 'clip' || n.kind === 'scrape' || n.kind === 'cone') { sound.clip(); navigator.vibrate?.(40); if (mode === 'high') pts.touch() }
    else if (n.kind === 'shift') sound.shift(); else if (n.kind === 'drop') sound.drop?.(); else if (n.kind === 'pass') sound.pass(n.side, n.big, n.rush, wet, n.type); else if (n.kind === 'horn') sound.horn(n.side, n.big); else if (n.kind === 'skid') { if (clockNow > howled) { howled = clockNow + 6; sound.skid?.(n.side) } }
    else if (n.kind === 'crash') crashed(n)
  }
  rider.news.length = 0
  // junctions, speed cameras, save points and the finish
  const J = road.junctions; while (nextJ < J.length && J[nextJ].s < rider.s) { const j = J[nextJ++]; if (rider.s - j.s < 60 && (j.ref || j.name)) board_(String(j.ref || '').replace('J', ''), j.name || (j.to || [])[0] || '', road.label[0] !== 'M') }
  for (const c of road.between(watched, rider.s)) if (c.k === 'cam' && rider.v / MPH > (c.lim || 40) * 1.1 + 2) { if (mode === 'time') keep({ cams: { ...memory.cams, [which]: (memory.cams?.[which] || 0) + 1 } }); caught = 1; sound.camera?.() } watched = rider.s
  // with no map to say so, a bend that is too sharp for this speed
  if (!live.on && !rider.easy && clockNow > looked) { looked = clockNow + .2; const b = bend(road, rider); if (b && (b.s > warned + 120 || b.s < warned - 400)) { warned = b.s; say(`Sharp ${b.flip ? 'left' : 'right'}, ${b.mph} mph`, 'long') } }
  // on a chilled ride, what you are about to pass
  if (mode === 'easy') { const to = rider.s + 60 + rider.v * 6; if (to > called) { for (const t of road.between(called, Math.min(to, way.to.s))) if (t.k === 'place' && t.name !== way.from.name) say(t.name + (Math.abs(t.x || 0) < 15 ? '' : t.x < 0 ? ', on your left' : ', on your right'), 'long'); called = to } }
}
let called = 0, looked = 0, warned = -1e9
function hud() {
  const put = (t, l, far) => { if (t !== shownTime) $('#time').textContent = shownTime = t; if (l !== shownLeft) $('#togo').textContent = shownLeft = l; if (crew || rear) dial(mode === 'easy' ? `${t} ${l}` : l); const w = Math.round(clamp(far, 0, 1) * 400) / 4; if (w !== shownFar) $('#line i').style.width = (shownFar = w) + '%' }
  const from = way ? way.from.s : 0, gone = (rider.s - from) / (end() - from); if (mode === 'time') return put(time(run.ms, 1), live.on && live.left || miles(Math.max(0, end() - rider.s)) + ' miles to go', gone)
  if (mode === 'race') { put(time(Math.max(0, crew.t) * 1000, 1), miles(Math.max(0, way.to.s - rider.s)) + ' miles to go', gone); return standing() }
  if (mode === 'easy') { put(miles(Math.max(0, way.to.s - rider.s)) + ' miles', `to ${way.to.name}`, gone); return crew ? company() : void 0 }
  put(number(pts.total), miles(pts.metres) + ' miles', prey ? pts.total / prey.points : 1)
  if (pts.times !== shownTimes) { const el = $('#times'); el.textContent = pts.times > 1 ? '\u00d7' + pts.times : ''; if (pts.times > shownTimes) { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up') } shownTimes = pts.times }
  // who is next: a friend from a link, your own best, or whoever is above you on the ranking
  const q = hunt.next(pts.total); if (q !== prey) { if (prey && pts.total > prey.points) { say(prey.mine ? 'Your best yet' : prey.plate ? `Past ${letters(prey.plate).text}` : 'You beat it', 'long good'); sound.tick(true) } prey = q; quarry() } if (prey) { const n = number(Math.ceil(prey.points - pts.total)); if (n !== shownGap) $('#next b').textContent = (shownGap = n) + ' more' }
}
let shownTimes = 1, shownGap = '', shownFar = -1, shownDial = ''
function dial(left) { // how fast, how far to go, and which gear if they change it themselves. From the saddle, the dials on the bike say how fast
  const v = Math.round(rider.v / MPH), g = rider.manual ? rider.gear : '', r = rider.rpm / 15000, k = `${v}|${g}|${r > .86 ? 2 : r > .72 ? 1 : 0}|${left}`; if (k === shownDial) return; shownDial = k
  const box = $('#pace'), [b, , e, s] = box.children; b.textContent = v; e.textContent = g; e.className = r > .86 ? 'red' : r > .72 ? 'amber' : ''; s.textContent = left
}
function quarry() { // the little sign that says how many more points it takes, and whose score that beats. It has to say so, or their plate looks like yours
  const box = $('#next'); box.hidden = mode !== 'high' || !prey && !hunt.all.length && !hunt.dare; if (box.hidden) return; shownGap = ''
  box.classList.toggle('won', !prey); if (!prey) $('#next b').textContent = 'You\u2019re in front'; $('#next span').replaceChildren(...!prey ? [] : prey.mine ? ['to beat your best'] : prey.plate ? ['to beat', plate(prey.plate, { small: true })] : ['to beat your friend'])
}

// ---------- the ride ----------
// The rider on the start screen. He cruises along well back from everybody, and nobody catches him up, so that nothing drives through the camera beside him.
function lead() {
  const T = engine.traffic, w = rider.here || road.at(rider.s, {}); let near = 999, v = 0; for (const c of T.all) { const d = c.s - c.long / 2 - rider.s; if (d > -2 && d < near) { near = d; v = c.v } }
  rider.stick = rider.gas = 0; rider.brake = near < 40 && rider.v > v - 1 && (near < 15 || rider.v > 11) ? clamp((40 - near) / 60 + (rider.v - v) * .06, 0, 1) : 0; rider.aim = w.right - w.lw * (Math.min(1, w.lanes - 1) + .5); rider.live = true
  const clear = lobby && pack.mates.size ? 36 : 3; T.all = T.all.filter(c => c.s > rider.s + clear || c.s < rider.s - 45)
}
function step(dt) {
  clockNow += dt; if (crew && engine.traffic.flow) engine.traffic.flow.t = crew.t; const rolling = at === 'ride' && crew && crew.t < 0
  if (rolling) { rider.stick = rider.gas = rider.brake = 0; rider.auto = true; rider.set = crew.slot.v; rider.aim = crew.slot.x }
  else if (at === 'ride') steer(dt)
  else if (at === 'done') pullOver()
  else lead()
  rider.step(dt, road, engine.traffic); if (rolling) Object.assign(rider, { s: crew.slot.s + crew.slot.v * crew.t, x: crew.slot.x, v: crew.slot.v, u: 0 }) // up to the line together, all at the same speed
  if (at === 'menu' && (rider.down || rider.s > view().s + 2200)) fresh(rider.down ? rider.s : view().s) // the start screen never crashes, and goes round and round
  const p = level(), e = at !== 'menu' && at !== 'load' && engine.traffic.plan(rider.s, p); if (e) warn(e)
  engine.traffic.step(dt, { s: rider.s, x: rider.x, v: rider.v, t: clockNow, live: rider.live, free: rolling || rider.ghost > 0 }, p)
}
function pullOver() { // past the finish: over to the side when nothing is there, and stop
  const w = rider.here, side = w.shoulder > 2.4 ? w.left - w.shoulder / 2 : w.left + w.lw / 2, to = rider.x + clamp(side - rider.x, -2.4, 2.4); rider.home = true; rider.gas = 0; rider.brake = clamp(rider.v / 30, .30, .62)
  if (!engine.traffic.all.some(c => Math.abs(c.s - rider.s) < c.long / 2 + 8 && c.x < rider.x + .5 && c.x > to - 2.1)) rider.aim = to
}
const view = () => way && !(mode === 'high' && !way.back && setsOff(which, way.from.id)) ? { s: Math.min(way.from.s + 280, road.length - 3000) } : road.head.view || { s: VIEW[which] } // where the start screen looks from: the place they have picked, or the best view on the road
const VIEW = { a406: 5600, m62: 1200, m25: 1200 }
function fresh(s) { ready(true); rider.auto = rider.manual = false; rider.easy = true; rider.reset(s, { bike: BIKES[BIKE], v: 27, gear: 4 }); const w = road.at(s, {}); rider.x = rider.aim = w.right - w.lw * (Math.min(1, w.lanes - 1) + .5); engine.traffic.reset(s); road.send(engine.table.data, s) }

function tick(dt) { // everything that moves in one frame
  if (crew) { crew.t = (lobby.now() - crew.go) / 1000; if (at === 'ride') countdown() }
  if (at === 'ride' || at === 'menu') {
    const n = Math.ceil(dt / .0168), s0 = rider.s, end = crew?.t; for (let i = 0; i < n; i++) { if (crew) crew.t = end - dt * (n - 1 - i) / n; step(dt / n); if (at === 'ride') news(); if (at !== 'ride' && at !== 'menu') break }
    if (at === 'ride') { 
      film.watch(dt, rider); if (mode === 'time') { const r = scores.tick({ s: rider.s, live: true }); if (r) { run = r; hud(); if (r.saved) r.done ? finished() : saved(r.saved) } }
      else { run.ms = crew ? Math.max(0, crew.t * 1000) : run.ms + dt * 1000; if (mode === 'high') pts.ride(dt, rider.s - s0, rider.shoulder); hud(); if (rider.s >= run.to) finished() }
    } else rider.news.length = 0
    if (at === 'ride') live.tick(dt, rider, engine.traffic); if (at === 'ride' || at === 'menu') look(dt)
  } else if (at === 'done') { step(dt); rider.news.length = 0; look(dt) } else filming(dt)
  if (at === 'menu' && engine.dressed) { outside(dt); if (lobby) { pack.parade(clockNow, rider, road, flank || 1); pack.show(st) } } else if (at === 'done' && engine.dressed) arrived(dt)
  if (at === 'ride' && behind() !== rear) go('ride') // the bike to look at has only just loaded
  if (at === 'ride' && rear) { film.behind(st, dt, rider, road); st.exposure *= 1 + caught * 1.6 }
  if (crew && at !== 'menu') { pack.move(crew.t, dt, rider); pack.show(st, at === 'ride' && !st.cam ? rider : null); live.mates = [...pack.mates.values()].filter(m => m.on && !m.done).map(m => ({ s: m.s, css: PAINTS[m.coat].css })); report(dt); if (at === 'done' && (crew.look = (crew.look || 0) - dt) < 0) { crew.look = 1; standings() } }
  stick.tick(dt, { show: at === 'ride' && !!document.body.dataset.stick, lean: rider.stick, gas: rider.gas, brake: rider.brake, dx: hand.dx, dy: hand.dy }); st.glass = stick.glass
}
// Where a ride is seen from. With friends that is behind the bike, so that there is room to see the road and them. The button under Pause swaps it, and riding alone and riding together each remember their own.
const behind = () => !!engine.dressed && (crew ? memory.view !== 'saddle' : memory.solo === 'behind')
function swap() { if (at !== 'ride' || held || !engine.dressed) return; const b = !rear; keep({ [crew ? 'view' : 'solo']: b ? 'behind' : 'saddle' }); film.tail = null; go('ride'); hud() }
// The start screen and the finish are seen from outside, once the bikes have loaded.
let shown = 0, stand = null, clear_ = null
const edge = q => { const e = $(q); return e.offsetParent ? e.getBoundingClientRect() : null }
function room() { // the part of the screen that nothing covers
  const W = innerWidth, H = innerHeight, thin = H > W; if (at === 'menu') { const a = edge(friends.open ? '#lobby h1' : '#menu h1'), b = edge('#coats'), c = edge(friends.open ? '#plan' : '#modes'); clear_ = thin ? { l: 0, r: W, t: a ? a.bottom + H * .012 : 0, b: b ? b.top - H * .012 : H * .5 } : { l: c ? c.right : 0, r: W, t: H * .04, b: b && c && b.left >= c.right ? b.top : H * .97 } }
  else { const c = edge('#result'); clear_ = thin ? { l: 0, r: W, t: H * .015, b: c ? c.top : H * .6 } : { l: 0, r: c ? c.left : W * .6, t: H * .05, b: H * .97 } }
}
function framed(dt, fov, tall, near, wide = 1.25) { // how far off to stand and which way to point, so that the bike fills that part
  if (!stand || (shown * 2 | 0) !== ((shown - dt) * 2 | 0)) room(); const W = innerWidth, H = innerHeight, a = W / H, f = .5 / Math.tan(fov / 2) * Math.pow(a / .46, .38), q = clear_, far = clamp(Math.max(f * tall / ((q.b - q.t) / H * .94), f / a * wide / ((q.r - q.l) / W * .94)), near, 10), to = { far, turn: Math.atan(((q.l + q.r) / 2 / W - .5) * a / f), drop: -Math.atan((.5 - (q.t + q.b) / 2 / H) / f) }
  if (!stand) stand = to; else for (const k in to) stand[k] = toward(stand[k], to[k], Math.min(1, dt * 2.5)); return stand
}
const aimed = (x, z, h, mid, turn) => { const d = Math.hypot(x, mid - z), w = Math.atan2(-x, mid - z) - turn; return [x + Math.sin(w) * d, h, z + Math.cos(w) * d] } // point so that the bike, whose middle is at `mid`, comes out that far to the right
let flank = 0, orbit = 0
function outside(dt) { // behind him and off to whichever side has more room, where the plate and the paint both show, drifting slowly
  const band = lobby && pack.mates.size ? 1 : 0; shown += dt; const q = framed(dt, .74, 1.7 + band * .15, 4.6, 1.95 + band * .85), w = road.at(rider.s, {}), l = rider.x - w.outer - .3, r = w.right + (w.gap < 1.5 ? -.3 : .5) - rider.x; if (!flank || (flank < 0 ? r > l + 1.5 : l > r + 1.5)) { if (!flank) orbit = r > l ? .6 : -.6; flank = r > l ? 1 : -1 }
  orbit = toward(orbit, flank * Math.min(.8 + Math.sin(shown * .15) * .2, Math.asin(clamp((flank < 0 ? l : r) / q.far, .1, .95))), Math.min(1, dt * .9)); const x = Math.sin(orbit) * q.far, z = -q.far * Math.cos(orbit); film.beside(st, dt, rider, road, { x, y: 1.0, z, to: aimed(x, z, .72, -.1 + band * .75, q.turn), v: rider.v, fov: .74, drop: q.drop }); st.black = 1 - ease(shown, 0, .7)
}
function arrived(dt) {
  shown += dt; const q = framed(dt, .74, 1.86, 4.9), k = ease(shown, 0, 7), far = q.far * (1.5 - .5 * k), a = .30 - .12 * k
  const x = Math.sin(a) * far, z = Math.cos(a) * far; film.beside(st, dt, rider, road, { x, y: .9, z, to: aimed(x, z, .80, .5, q.turn), v: rider.v, fov: .74, drop: q.drop }); st.black = 1 - ease(shown, 0, .5); st.exposure *= 1.45; st.glows = [...st.glows || [], { x: st.cam.pos[0], y: 2.2, d: .4, on: .55, colour: [1, .96, .90] }] // he is facing us with the light behind him
}
const show_ = () => { engine.render(st); if (lobby) pack.tags(st, at === 'menu' ? { all: true, top: Math.max(0, clear_?.t || 0) } : { hide: at !== 'ride', me: rider, now: crew?.t || 0 }); $('#view').style.opacity = 1 - (st.black || 0) }
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (held || frozen || at === 'load' || document.hidden) return
  const dt = clamp(ms / 1000, .001, at === 'ride' ? .25 : .05) // the riding clock is real time, so the bike has to keep up with it
  if (ms < 200) engine.pace(ms); tick(dt); show_(); const h = road.now, on = at === 'ride' ? 1 : 0
  sound.update({ bike: rider.bike.id, rpm: rider.rpm, throttle: rider.brake > .1 ? .05 : rider.cut > 0 ? .1 : clamp(.30 + (rider.push || 0) * .09 + rider.gas * .35, .18, 1), speed: on ? rider.v : 0, wet, rain: h.tunnel ? 0 : raining, tunnel: h.tunnel, shoulder: rider.shoulder && on, buffet: rider.buffet, engine: on })
}

// What plays after a crash: through the rider's eyes, then the replay, then the closed road with the result over it.
let since = 0, card = false, said = false
function filming(dt) {
  since += dt
  if (at === 'over') { film.after(dt, since, level()); rear ? film.fall(since, dt, st) : film.eyes(since, dt, st); film.work(3); sound.slide?.(film.now.grind, film.now.speed); if (crew) { if (since > 2) backOn(); return } if (since > 3) { film.direct(); if (!engine.dressed) return closed(); go('replay'); $('#replay').hidden = false; $('#impact').textContent = `${hit} mph`; since = 0 } }
  else if (at === 'replay') { if (film.play(dt, st)) sound.film?.(film.heard); else closed() }
  else if (at === 'closed') { film.wait(dt, st, innerHeight > innerWidth); if (since > 150) frozen = true }
}
function crashed(n) {
  if (mode === 'time') run = scores.crash() || run; else if (mode === 'high') bank(); hit = Math.round(rider.spill.v / MPH); navigator.vibrate?.([90, 40, 160]); film.hit(rider, crew ? Object.create(n.car) : n.car, road); sound.crash({ speed: rider.spill.v, closing: n.how ? n.how === 'edge' ? 16 : 7 : film.sim.closing, big: n.car.tall > 2.8 }); since = 0; card = said = false; go('over'); $('#sign').classList.remove('on')
}
function closed() { // an hour later: what the road has to say, the score, and the buttons to share it and go again, all at once
  $('#replay').hidden = true; if (!film.shots) film.direct(); film.aftermath(); since = 0; go('closed'); sound.closed?.(true); if (!said) words(); said = true; result()
}
function skip() { if (at === 'over') { film.finish(1); film.direct(); closed() } else if (at === 'replay') closed() }

// Against the clock, a ride is a chain of legs between save points. scores.js keeps it on this phone, so it can be left and carried on later.
// The other two are done in one go: `run` says where from and where to, and nothing has to be kept.
function start(over = false) {
  if (at === 'load' || !road) return
  if (mode === 'time') { run = !over && scores.carryOn(ride()); if (!run) { run = scores.begin(ride(), BIKE); keep({ cams: { ...memory.cams, [which]: 0 } }) } }
  else {
    run = { road: which, bike: BIKE, from: way.from, to: end(), ms: 0, leg: 1 }
    if (mode === 'high') { const r = run, me = { plate: memory.plate, best: scores.high(which), dare: dared() }; pts = new Points(); hunt = chase([], me); prey = null; run.pass = scores.go(which, BIKE); run.pass.ready.then(() => { if (run === r) hunt = chase(r.pass.rows, me) }) }
  } begin()
}
function begin(o) { // o: where to be and how fast, when it isn't simply the start
  sound.on = !memory.mute; sound.start(); sound.wake(); sound.closed?.(false); sound.fade(sound.on ? .85 : 0); tilt.zero = null; tilt.now = 0
  const s = o?.s ?? run.from.s + 4, w = road.at(s, {}); if (!crew) flags(road, ...mode === 'time' && way ? [way.from.s + 50, way.to.s] : []); ready(mode === 'easy'); rider.auto = false; rider.easy = mode === 'easy'; rider.manual = memory.gears === 'manual' && !rider.easy; rider.reset(s, { bike: BIKES[run.bike], v: o?.v ?? (rider.easy ? w.limit * MPH * .9 : run.leg ? 22 : 14) }); if (!rider.easy && !crew) Object.assign(rider, { led: LED, set: rider.v }); idle = 9; called = s; warned = -1e9; bars = 0; live.open(road, mode === 'high' ? null : way?.to); live.mates = null; rider.x = rider.aim = o?.x ?? w.right - w.lw * (rider.easy ? Math.max(0, w.lanes - 2) + .5 : w.lanes - .5); engine.traffic.reset(s); road.send(engine.table.data, s)
  film.clear(); $('#replay').hidden = true; $('#view').style.opacity = 1; watched = s; nextJ = road.junctions.findIndex(j => j.s > s); if (nextJ < 0) nextJ = 1e9; clockNow = Math.max(clockNow, 1); frozen = held = false; letGo(); keys.clear(); seated(); shownTime = shownLeft = shownDial = ''; shownTimes = 1; $('#lens').hidden = !engine.dressed; mapped(); $('#times').textContent = ''; $('#next').hidden = $('#place').hidden = $('#rejoin').hidden = true; if (mode === 'high') { prey = hunt.next(0); quarry() } hud(); $('#say').textContent = ''; $('#over').hidden = $('#pause').hidden = true; go('ride'); document.activeElement?.blur()
  const told = mode === 'easy' ? 'eased' : 'alone'; if (!memory[told]) setTimeout(() => at === 'ride' && say(guide(), 'long'), crew ? 1500 : 500); keep({ rode: (memory.rode || 0) + 1, [told]: true }); awake()
}
const LED = 3.5 // for this many seconds the bike looks after itself, so that nobody comes off before they have got hold of it
function awake() { try { navigator.wakeLock?.request('screen').catch(() => { }) } catch { } } // keep the screen on while riding
function saved(q) { say(`Saved at ${q.name}. ${time(run.ms, 0)}`, 'long good'); sound.tick(true) }
async function finished() {
  if (crew) return arrivedTogether()
  rider.live = false; go('done'); shown = 0; stand = null; sound.finish?.(); sound.fade(0, 2.4)
  if (mode === 'high') { bank(); return show({ what: `As far as the ${road.label} goes`, total: number(run.points), up: run.points, note: verdict(), again: 'Ride again', act: () => start(), pass: scoreLink() }) }
  if (mode === 'easy') return show({ what: `You\u2019ve reached ${way.to.name}`, total: miles(run.to - way.from.s), note: `miles from ${way.from.name}, in ${minutes(run.ms / 60000)}`, again: 'Ride again', act: () => start(), pass: wayLink() })
  const d = dared(), won = d?.ms ? run.ms < d.ms ? `You beat ${who(d)} by ${time(d.ms - run.ms, 1)}` : `${time(run.ms - d.ms, 1)} behind ${who(d)}` : ''
  show({ what: way ? stretch() : `${road.label} finished`, total: time(run.ms, 1), note: won || caughtBy() || (run.falls ? `${run.falls} ${run.falls > 1 ? 'crashes' : 'crash'}` : 'No crashes'), again: 'Ride again', act: () => start(true), pass: [`I rode ${way ? `from ${stretch()} on the ${road.label}` : `the whole ${road.label}`} in ${time(run.ms, 1)}. Can you beat it?`, link({ road: which, ms: run.ms, ...ends_(), plate: memory.plate })] }); settle(++asking)
}
const minutes = n => { const m = Math.max(1, Math.round(n)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() }, who = d => d.plate ? letters(d.plate).text : 'the score you were sent'
const ends_ = () => way ? { from: way.from.id, to: way.to.id } : {}, scoreLink = () => [`I scored ${number(run.points)} on the ${road.label}, from ${way.from.name}. Can you beat it?`, link({ road: which, points: run.points, from: way.from.id, back: way.back, plate: memory.plate })], wayLink = () => [`I just rode the ${road.label} from ${stretch()}. Fancy it?`, link({ road: which, ...ends_(), plate: memory.plate })]
// High score: hands the score in the moment the ride is over, so that the place is known by the time anyone looks.
function bank() {
  const r = run, was = scores.high(which), t = pts.trace(); r.points = t.points; r.metres = pts.metres; r.first = !was; r.up = t.points > was; if (!t.points) return
  scores.over(r.pass, t).then(a => { r.got = a }, e => { r.why = e }).then(() => { if (run !== r) return; if (at === 'closed' || at === 'done') placed(); else if (at === 'menu' && r.got) menu(), note(`${number(r.points)} on the ${ROADS[r.road].label}. ${nth(r.got.place)}${r.got.better ? '' : `, from your best of ${number(r.got.best)}`}`) })
}
function verdict() { // the line under a high score
  const d = dared(), n = run.points, best = scores.high(which); if (d?.points) return n > d.points ? `You beat ${who(d)} by ${number(n - d.points)}` : n === d.points ? `Level with ${who(d)}` : `${number(d.points - n)} short of ${who(d)}`
  const g = run.got; return g ? `${nth(g.place)} on the ${road.label}${g.better && !run.first ? ', and your best yet' : g.better ? '' : `. Your best is ${number(g.best)}`}` : run.why && run.why.about !== 'plate' ? run.why.say : run.up ? run.first ? '' : 'Your best yet' : `Your best is ${number(best)}`
}
function placed() { // the answer from the ranking is in
  $('#note').textContent = verdict(); if (run.why?.about !== 'plate') return
  const b = document.createElement('button'); b.className = 'add'; b.textContent = 'Add your plate to go on the ranking'; b.onclick = async () => { const r = run; if (!await platesScreen()) return; dressed(); $('#mini').replaceChildren(); r.why = null; try { r.got = await scores.pay(r.pass) } catch (e) { r.why = e } if (run === r && !$('#over').hidden) placed() }; $('#mini').replaceChildren(b)
}
let asking = 0
const near = rows => { const i = rows.findIndex(r => r.me); if (i < 4) return rows.slice(0, 5); const keep = new Set([0, 1, i - 1, i, i + 1]); return rows.filter((r, k) => keep.has(k)) } // the fastest, and whoever is either side of you
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th')
async function settle(turn) { // put the time on the ranking, asking for a plate first if there isn't one
  const say = t => { if (turn === asking && at === 'done') $('#note').textContent = t }
  try { const r = await scores.finish(); if (turn !== asking || at !== 'done') return; say(`${nth(r.place)} ${way ? 'on this stretch' : `on the ${road.label}`}${r.better ? ', and your best yet' : `. Your best is ${time(r.best, 1)}`}`); $('#mini').replaceChildren(board(near(r.rows), run.road, '', true)) } catch (e) {
    if (turn !== asking || at !== 'done') return; say(e.about === 'plate' ? 'Add your number plate to go on the ranking.' : e.say); if (e.about === 'plate') { const b = document.createElement('button'); b.className = 'add'; b.textContent = 'Add your plate'; b.onclick = async () => { if (await platesScreen()) { dressed(); $('#mini').replaceChildren(); settle(++asking) } }; $('#mini').replaceChildren(b) }
  }
}
function words() { const seen = memory.seen || [], q = pick(seen, hit); keep({ seen: [...seen, q.id].slice(-400) }); $('#quote').hidden = false; $('#quote').className = q.text.length > 120 ? 'long' : ''; $('#quote blockquote').textContent = q.kind === 'quote' ? `\u201c${q.text}\u201d` : q.text; $('#quote figcaption').textContent = q.by; $('#quote .act').textContent = q.act }
function result() {
  card = true
  if (mode === 'high') { show({ what: `${miles(run.metres)} miles on the ${road.label}`, total: number(run.points), up: run.points, note: verdict(), again: 'Ride again', act: () => start(), watch: true, pass: scoreLink() }); return placed() }
  if (mode === 'easy') { const s = Math.min(film.at, way.to.s - 300); return show({ what: `On the way to ${way.to.name}`, total: miles(way.to.s - s), note: 'miles to go', again: 'Carry on', act: () => { run.from = { s }; begin() }, watch: true, pass: wayLink() }) }
  const first = !run.leg, far = film.at, d = dared(), beat = d?.metres ? far > d.metres ? ` You got further than ${d.plate ? letters(d.plate).text : 'they did'}.` : ` ${d.plate ? letters(d.plate).text : 'They'} got ${miles(d.metres - far)} miles further.` : ''
  show({ what: first ? 'Back to the start' : `Back to ${run.from.name}`, total: time(run.ms, 1), note: beat.trim() || (first ? 'Nothing was saved yet, so the clock starts again.' : 'The clock keeps what you\u2019ve ridden so far.'), again: first ? 'Start again' : 'Carry on', act: () => first ? start(true) : begin(), watch: true, pass: way ? [`I\u2019m riding from ${stretch()} on the ${road.label} against the clock. Can you do it?`, link({ road: which, ...ends_(), clock: true, plate: memory.plate })] : [`I got ${miles(far)} miles along the ${road.label} before I crashed. Can you get further?`, link({ road: which, metres: far, plate: memory.plate })] })
}
const caughtBy = () => { const n = memory.cams?.[which] || 0; return n > 1 ? `${n} speed cameras caught you. That\u2019s ${n * 3} points${n > 3 ? ', and 12 loses your licence' : ''}.` : n ? 'A speed camera caught you. That\u2019s 3 points.' : '' }
let next = null, pass = null, came = 0
function climb(text, to) { // a score runs up to its total, quickly, while everything else is already there to press
  const el = $('#total'), t0 = performance.now(); el.textContent = text; if (!to || still) return
  const go = t => { if ($('#over').hidden || el.dataset.run !== String(t0)) return; const k = clamp((t - t0) / 700, 0, 1); el.textContent = k < 1 ? number(to * (1 - (1 - k) ** 3)) : text; if (k < 1) requestAnimationFrame(go) }; el.dataset.run = t0; requestAnimationFrame(go)
}
function show(o) { $('#what').textContent = o.what; climb(o.total, o.up); $('#note').textContent = o.note; $('#again').textContent = o.again; next = o.act; pass = o.pass; came = performance.now(); $('#share span').textContent = 'Share'; if (!o.watch) $('#quote').hidden = true; $('#watch').hidden = !o.watch; $('#allranks').hidden = from_(); $('#home').textContent = lobby?.state ? 'Back to lobby' : 'Change ride'; $('#home').hidden = false; $('#mini').replaceChildren(); $('#result').hidden = false; $('#over').hidden = false }
function hold() { if (at !== 'ride' || held || rider.down) return; held = true; keys.clear(); letGo(); sound.sleep(); scores.pause(); $('#where').textContent = crew ? crew.race ? 'The race goes on without you.' : 'The others are riding on. You can catch them up.' : mode === 'high' ? `${number(pts.total)} so far. If you leave now, that\u2019s your score.` : mode === 'easy' ? `${miles(way.to.s - rider.s)} miles to ${way.to.name}.` : `${time(run.ms, 1)} so far. ${run.leg ? `Leave now and you carry on from ${run.from.name}.` : 'Nothing is saved until the first stop.'}`; $('#pause').hidden = false; $('#carry').focus({ preventScroll: true }); if (crew) { crew.wait = 0; report(0) } }
function carryOn() { if (!held) return; held = false; $('#pause').hidden = true; sound.wake(); awake(); tilt.zero = null; document.activeElement?.blur(); if (crew?.slot) { crew.t = (lobby.now() - crew.go) / 1000; if (crew.t > 0) backOn(rider.s) } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (at === 'ride') hold(); else sound.sleep() } else if (!held) sound.wake() })

// ---------- buttons ----------
const guide = () => mode === 'easy' ? tilt.on ? 'Tilt to change lane. Let go and it cruises' : touch ? 'Slide to change lane. Let go and it cruises' : 'Arrow keys change lane. Let go and it cruises' : tilt.on ? 'Tilt to lean. Hold the right side to go, the left to brake' : touch ? 'Slide to lean. Push up to go, pull back to brake' : 'Arrow keys lean, go and brake'
function quiet(off) { keep({ mute: off }); sound.toggle(!off); for (const b of [$('#mute'), $('#mute2'), $('#mute3')]) { b.textContent = off ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', off) } }
function howTo() {
  const rows = tilt.on ? [['Lean', 'Tilt the phone'], ['Go', 'Hold the right side'], ['Brake', 'Hold the left side'], ['Let go', 'You slow down']] : touch ? [['Lean', 'Slide your thumb left and right'], ['Go', 'Push it up and hold it there'], ['Brake', 'Pull it back'], ['Let go', 'You slow down']] : [['Lean', 'Left and right arrows'], ['Go', 'Up arrow'], ['Brake', 'Down arrow'], ...memory.gears === 'manual' ? [['Gear up, down', 'E and Q']] : [], ['Horn, lights', 'H and F'], ['View', 'V'], ['Pause', 'P']]
  $('#how').replaceChildren(...rows.map(([a, b]) => { const p = document.createElement('p'), i = document.createElement('b'); i.textContent = a; p.append(i, b); return p })); for (const b of document.querySelectorAll('[data-steer]')) b.setAttribute('aria-pressed', (b.dataset.steer === 'tilt') === tilt.on)
  for (const b of document.querySelectorAll('[data-gears]')) b.setAttribute('aria-pressed', (b.dataset.gears === 'manual') === (memory.gears === 'manual')); document.body.classList.toggle('manual', memory.gears === 'manual'); mapped(); seated()
}
function mapped() { const on = lobby ? !!memory.withmap : !memory.nomap; live.on = on; document.body.classList.toggle('nomap', !on); for (const b of document.querySelectorAll('[data-map]')) b.setAttribute('aria-pressed', (b.dataset.map === 'on') === on) } // with friends there is no map, unless they ask for one
async function setTilt(on) {
  if (on) { try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0 } catch { tilt.on = false; keep({ tilt: false }); howTo(); const p = document.createElement('p'); p.textContent = 'Your phone didn\u2019t allow tilting, so use your thumb.'; $('#how').prepend(p); return } }
  tilt.on = on; keep({ tilt: on }); howTo()
}
// The colour of the bike, inside and out. It is kept on this phone.
function coat(id = 'black') { keep({ coat: id }); engine.coat = film.coat = PAINTS[id]?.coat; lobby?.say('look', { coat: id }); for (const b of $('#coats').children) b.setAttribute('aria-pressed', b.dataset.coat === id) }
$('#coats').replaceChildren(...Object.entries(PAINTS).map(([id, p]) => { const b = document.createElement('button'); b.dataset.coat = id; b.style.setProperty('--coat', p.css); b.setAttribute('aria-label', p.name); b.title = p.name; b.onclick = () => coat(id); return b }))
// Where to ride: the window with the whole road in it, and every junction to choose from.
$('#route').addEventListener('click', async () => {
  const m = mode, id = which, got = await pickRoute({ road: id, kind: m, way }); if (!got || lobby || m !== mode || id !== which) return
  remember(m, id, got.whole ? null : m === 'high' ? [got.from, got.back] : [got.from, got.to]); plot(); menu(); lay()
})
function mood(m) { const was = pals; pals = m === 'pals'; if (pals || m === mode) return pals !== was ? menu() : void 0; mode = m; keep({ mode: m }); plot(); menu(); lay() } // the kind of ride, or the way into a lobby
for (const b of $('#modes').children) b.addEventListener('click', () => mood(b.dataset.mode))
function menu() { // what the start screen offers for the ride and the road that are picked
  const old = mode === 'time' ? scores.left(ride()) : null, mine = memory.plate, d = dared(), about = $('#about'), what = $('#start small')
  document.body.dataset.mode = pals && !lobby ? 'pals' : mode; for (const b of $('#modes').children) b.setAttribute('aria-pressed', b.dataset.mode === (pals ? 'pals' : mode)); $('#pals').hidden = !pals; $('#route').hidden = pals; const [big, small] = wording(mode, which, way); $('#route b').textContent = big; $('#route small').textContent = small
  roadButtons($('#roads'), which, choose)
  const best = memory.best?.[`${mine} ${ride()}`], high = scores.high(which), their = !d ? '' : d.points ? `scored ${number(d.points)}` : d.ms ? `did it in ${time(d.ms, 1)}` : d.metres ? `got ${miles(d.metres)} miles` : 'rode this one'
  about.classList.toggle('dare', !!d); if (d) about.replaceChildren(...d.plate ? [plate(d.plate, { small: true }), their] : [d.points ? `Score to beat: ${number(d.points)}` : d.ms ? `Time to beat: ${time(d.ms, 1)}` : d.metres ? `Get past ${miles(d.metres)} miles` : 'A ride somebody sent you']); else about.textContent = mode === 'high' ? high ? `Your best is ${number(high)}` : 'One go. Speed and close passes score.' : mode === 'time' ? best ? `Your best is ${time(best, 0)}` : 'Against the clock. A crash costs you time.' : ''
  about.hidden = !about.hasChildNodes()
  $('#reg').replaceChildren(mine ? plate(mine, { small: true }) : 'Add your plate'); $('#reg').setAttribute('aria-label', mine ? `Riding as ${letters(mine).text}. Change plate` : 'Add your number plate'); $('#reg').className = mine ? '' : 'none'
  $('#start span').textContent = old ? 'Carry on' : 'Ride'; what.textContent = old ? `from ${old.from.name}, ${time(old.ms, 0)} so far` : d?.points ? `Beat ${number(d.points)}` : ''; what.hidden = !what.textContent; $('#anew').hidden = !old
}
function dressed() { menu(); const p = memory.plate || ''; lobby?.say('look', { plate: p || null, key: memory.key }); if (engine.wears !== p && engine.own) { engine.wears = p; engine.wear(picture(p, { bike: true, width: 512 })) } } // the bike in the replay carries the same plate
$('#start').addEventListener('click', async () => { if (tilt.on && !tilt.seen) await setTilt(true); start() }); $('#anew').addEventListener('click', () => { scores.drop(ride()); menu() }); $('#reg').addEventListener('click', async () => { await platesScreen(); dressed() }); for (const b of ['#ranks', '#allranks']) $(b).addEventListener('click', () => rankingScreen(mode === 'time' ? ride() : which, mode === 'time' ? 'time' : 'high')); const settled = () => performance.now() - came > 350 // so a tap meant for the replay doesn't land on a button that has only just appeared
$('#again').addEventListener('click', () => settled() && next && next()); $('#share').addEventListener('click', async () => { if (!settled() || !pass) return; const how = await share(...pass); if (how === 'copied') { $('#share span').textContent = 'Link copied'; setTimeout(() => { $('#share span').textContent = 'Share' }, 2500) } }); $('#hold').addEventListener('click', hold); $('#lens').addEventListener('click', swap); $('#carry').addEventListener('click', carryOn); $('#help .real').append(HELP.text + ' ', Object.assign(document.createElement('a'), { href: HELP.tel, textContent: `${HELP.name.split(',')[0]}, ${HELP.number}` })); $('#skip').addEventListener('click', skip); $('#watch').addEventListener('click', () => { card = false; $('#over').hidden = true; film.t = 0; go('replay'); $('#replay').hidden = false })
$('#quit').addEventListener('click', () => { held = false; $('#pause').hidden = true; if (mode === 'high') bank(); toMenu() }); $('#home').addEventListener('click', toMenu); for (const q of ['#controls', '#lobbycontrols', '#pausecontrols']) $(q).addEventListener('click', () => { howTo(); $('#help').showModal() })
for (const q of ['#mute', '#mute2', '#mute3']) $(q).addEventListener('click', () => quiet(!memory.mute)); for (const d of [$('#help')]) { d.querySelector('.shut').addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close() }) }
for (const b of document.querySelectorAll('[data-steer]')) b.addEventListener('click', () => setTilt(b.dataset.steer === 'tilt')); for (const b of document.querySelectorAll('[data-gears]')) b.addEventListener('click', () => { keep({ gears: b.dataset.gears }); howTo() }); for (const b of document.querySelectorAll('[data-side]')) b.addEventListener('click', () => { keep({ stick: b.dataset.side }); seated() }); for (const b of document.querySelectorAll('[data-map]')) b.addEventListener('click', () => { const on = b.dataset.map === 'on'; keep(lobby ? { withmap: on } : { nomap: !on }); mapped() })
function toMenu() { // back to the start screen, or to the lobby if you are in one
  frozen = false; asking++; scores.leave(); $('#over').hidden = $('#replay').hidden = true; $('#view').style.opacity = 1; film.clear(); sound.closed?.(false); sound.fade(0)
  if (crew) { lobby?.say('stop'); left = { n: crew.n, ms: crew.end }; crew = null; pack.forget(); flags(road); engine.traffic.flow = live.mates = null } if (lobby?.state) { pals = true; picture_(lobby.state.set) } go('menu'); lodge(!!lobby?.state); shown = 0; stand = null; menu(); if (loaded[key()] === road) fresh(view().s); else { frozen = true; lay() }
}

// ---------- riding with friends ----------
// `lobby` is the live connection, `pack` is everybody else, and `crew` is the ride everyone in the lobby is on, while there is one. crew.t is the
// time in seconds since GO, the same on every phone, and below nought while they roll up to the line.
let lobby = null, crew = null, pals = false, newborn = false, sent = 0, scene = '', later = '', faded = 0, counted = 0, left = null, joining = false // left: the last ride we came away from, in case the lobby didn't hear
const invited = tidy(new URLSearchParams(location.search).get('lobby')), least = race => race ? LEAST.race : LEAST.easy, planned = S => trip(S.road, S.from, S.to, least(S.race))
const pack = new Pack(engine, $('#tags'), { pass: (m, side, by) => sound.pass(side, false, clamp(.35 + by / 22, .3, 1.3), wet, 'bike'), horn: m => { if (Math.abs(m.s - rider.s) < 170) sound.horn(Math.sign(m.x - rider.x) || 1, false) } })
const friends = new Friends({
  choose: S => { clearTimeout(sent); sent = setTimeout(() => { keep({ plan: S }); lobby?.say('set', S) }, 200) }, start: () => lobby.say('start'), enter: () => { left = null; lobby.say('enter') }, leave: () => part(), remove: r => lobby.say('remove', { id: r.id }),
  invite: async () => { const S = lobby.state.set, w = planned(S), way = `from ${w.from.name} to ${w.to.name} on the ${ROADS[S.road].label}`; if (await share(S.race ? `Race me ${way}.` : `Come for a ride ${way}.`, door(lobby.code)) === 'copied') toast('Link copied. Send it to your friends.') }
})
function toast(text, ms = 4200) { const t = $('#toast'); clearTimeout(faded); t.textContent = text; t.classList.toggle('on', !!text); if (text && ms) faded = setTimeout(() => t.classList.remove('on'), ms) } // 0 stays until something else is said
function lodge(on) { // the colours, the bikes and the plate move across to the lobby's own screen, and back
  document.body.classList.toggle('lobbied', on); if (on === friends.open) return; if (on) { $('#lobby .go').prepend($('#coats')); $('#lobby header').append($('#reg')); friends.state = lobby.state; awake() } else { $('#news').after($('#coats')); $('#menu header').append($('#reg')) } friends.show(on); stand = null
}
async function meet(code) { // into a lobby, new or somebody else's
  if (lobby?.state || joining) return; joining = true; if (lobby) { lobby.close(); lobby.free(); lobby = null } if (!memory.seat) keep({ seat: token() }); const s = await seat(memory.seat); joining = false; left = null
  lobby = new Lobby(code, () => ({ token: s.token, key: memory.key, plate: memory.plate, coat: memory.coat || 'black', bike: BIKE }), { state: heard, places: b => pack.hear(b, crew ? (lobby.now() - crew.go) / 1000 : 0), status: line, oops: text => toast(text), gone: parted }); lobby.free = s.free; history.replaceState(null, '', `${location.pathname}?lobby=${code}`)
}
function line(status) { if (status === 'lost') { if (lobby.met || lobby.fails > 1) toast(lobby.met ? 'Connection lost. Trying again\u2026' : 'Can\u2019t reach the lobby. Check your connection.', 0) } else if ($('#toast').textContent.match(/^(Connection|Can)/)) toast('') }
// Everything the lobby says comes through here: who is in it, what the host has picked, and whether we are off.
function heard(m) {
  pack.know(m); if (at === 'load') return; const r = m.ride, me = r?.who.find(q => q.id === m.you), on = r && !r.over && me && !me.end && !me.out; friends.state = m
  if (on && r.n !== crew?.n) { if (left?.n !== r.n) return rollOut(m); left.ms ? lobby.say('end', { ms: left.ms }) : lobby.say('stop') }
  if (crew && r?.n === crew.n) { crew.ride = r; for (const q of r.who) { const mate = pack.mates.get(q.id); if (mate) mate.in = !q.out } if (on && crew.end) lobby.say('end', { ms: crew.end }); if (at === 'done') standings() }
  if (at !== 'menu' || crew) return; lodge(true); friends.draw(m); picture_(m.set, true); if (newborn && friends.hosting) { newborn = false; friends.planning() }
}
function picture_(S, down) { const k = [S.race, S.road, S.from, S.to].join(); if (down && k === scene) return; scene = k; mode = S.race ? 'race' : 'easy'; which = S.road; way = planned(S); if (down) { menu(); lay() } } // the start of the ride that is picked goes behind the lobby
async function rollOut(m) { // the host has pressed Start, or the ride was already going when we came
  const r = m.ride; crew = { n: r.n, go: r.go, race: r.race, ride: r, id: m.you, t: (lobby.now() - r.go) / 1000, slot: null, off: false, late: false, end: 0, wait: 0, honk: false }; const mine = crew; pack.forget()
  mode = r.race ? 'race' : 'easy'; which = r.road; way = planned(r); scene = ''; asking++; held = false; frozen = true; $('#pause').hidden = $('#over').hidden = $('#replay').hidden = true; for (const d of document.querySelectorAll('dialog[open]')) d.close(); lodge(false)
  try { const [q] = await Promise.all([roadFor(which, key(), way), Promise.race([engine.extras('assets/').catch(() => { }), new Promise(r => setTimeout(r, 9000))])]); if (crew !== mine) return; if (road !== q) { flags(road); road = q; engine.setRoad(q) } pack.ready(); lineUp() }
  catch (e) { console.error(e); if (crew !== mine) return; lobby.say('stop'); toMenu(); toast('That road didn\u2019t load. Check your connection.') }
}
function lineUp() { // on to the grid, or in among the others if the ride is already going
  const r = crew.ride, T = engine.traffic, i = Math.max(0, r.who.findIndex(q => q.id === crew.id)), L = way.from.s, g = crew.slot = slot(road, L, i); pack.know(lobby.state); pack.line(r, road, L); counted = 0
  run = { road: which, bike: BIKE, from: way.from, to: Math.min(way.to.s, road.length), ms: 0, leg: 1 }; crew.t = (lobby.now() - crew.go) / 1000; crew.late = crew.t > 1 || !!r.who[i]?.late; if (tilt.on && !tilt.seen) tilt.on = false
  flags(road, L + LINE, run.to); ready(mode === 'easy'); T.flow = null; T.reset(L); T.flow = new Flow(T.view, { seed: r.seed, from: L + LINE, to: run.to, crowd: r.race ? 1 : .85 }); T.flow.t = crew.t; pack.move(crew.t, 0, rider); const own = pack.own && !(pack.own.flags & DONE) ? pack.own : null
  begin(!crew.late ? { s: g.s + g.v * crew.t, x: g.x, v: g.v } : own ? { s: own.s, v: 20 } : !r.race && beside() || { s: L + LINE, v: 18 }); if (crew.late) { crew.off = true; rider.ghost = 3; rider.led = LED } else say(`${way.from.name} to ${way.to.name}`, 'long'); if (document.hidden) hold()
}
function countdown() { // 3, 2, 1, Go
  const t = crew.t, n = crew.late || t < -3 || t > 1 ? 0 : t < 0 ? Math.ceil(-t) : -1; if (t >= 0 && !crew.off) { crew.off = true; rider.auto = false; rider.led = LED; rider.easy = !crew.race; rider.manual = memory.gears === 'manual' && crew.race; idle = 9 }
  if (n === counted) return; counted = n; const el = $('#count'); el.className = ''; el.textContent = n > 0 ? n : n ? 'Go' : ''; if (!n) return; void el.offsetWidth; el.className = 'go'; sound.tick(n < 0)
}
// Tells the others where this bike is: often when somebody is near enough to see it, seldom when nobody is, and less often in a crowd.
function report(dt) {
  if (!crew || !crew.slot || crew.t < 0) return; crew.wait -= dt; if (crew.wait > 0 && !crew.honk) return; const still_ = at === 'done' && rider.v < .1; if (still_ && crew.parked) return; crew.parked = still_
  crew.wait = (pack.near < 140 ? .11 : pack.near < 450 ? .22 : .8) * Math.max(1, pack.mates.size / 24); let q = rider; if (at === 'over') { const p = film.pose(since); q = { s: film.at + p.bike.p[2], x: p.bike.p[0], v: Math.hypot(p.bike.v[0], p.bike.v[2]), u: 0, lean: rider.lean, push: -6 } }
  lobby.place(write({ ...{ s: q.s, x: q.x, v: q.v, u: q.u, lean: q.lean, push: q.push }, t: crew.t, flags: (rider.brake > .1 ? BRAKE : 0) | (at === 'over' ? DOWN : 0) | (at === 'done' ? DONE : 0) | (held ? AWAY : 0) | (crew.honk ? HORN : 0) })); crew.honk = false
}
// Back on the road after a fall, after answering the phone, or to catch the others up. Nothing can touch you for the first few seconds.
function backOn(o = film.at) {
  if (typeof o !== 'object') o = { s: o }; const w = road.at(o.s, {}), k = clamp(Math.round((w.right - rider.x) / w.lw - .5), 0, Math.max(0, Math.round(w.lanes) - 1)); film.clear()
  rider.reset(o.s, { bike: BIKES[BIKE], led: LED, v: o.v ?? Math.min(20, w.limit * MPH * .8), ghost: 3, easy: !crew.race, manual: memory.gears === 'manual' && crew.race, auto: false }); rider.x = rider.aim = w.right - w.lw * (k + .5); idle = 9; watched = called = o.s; nextJ = road.junctions.findIndex(j => j.s > o.s); if (nextJ < 0) nextJ = 1e9
  letGo(); bars = 0; keys.clear(); warned = -1e9; engine.traffic.reset(o.s); $('#view').style.opacity = 1; sound.start(); sound.closed?.(false); sound.fade(sound.on ? .85 : 0); crew.wait = 0; go('ride')
}
const abreast = () => [...pack.mates.values()].filter(m => m.on && !m.done && !m.lying)
function beside() { // just behind whoever has the most company
  const all = abreast(), pal = all.map(m => [all.filter(o => Math.abs(o.s - m.s) < 400).length, m]).sort((a, b) => b[0] - a[0] || b[1].s - a[1].s)[0]?.[1], first = way.from.s + 20; return pal ? { s: clamp(pal.s - 38, first, Math.max(first, run.to - 300)), v: Math.max(14, pal.v) } : null
}
$('#rejoin').addEventListener('click', () => { const o = at === 'ride' && crew && beside(); if (o) backOn(o) })
const gap = m => m < 900 ? `${Math.max(5, Math.round(m / 4.572) * 5)} yds` : `${(m / 1609.344).toFixed(1)} mi`
function beat(first, who, metres) { // the tile under the map
  const box = $('#place'), text = who ? `${gap(Math.abs(metres))} ${metres > 0 ? 'ahead' : 'behind'}` : '', key = `${first}|${who?.id}|${text}`; box.hidden = !first && !who; if (box.dataset.is === key) return; box.dataset.is = key; box.firstElementChild.textContent = first; box.firstElementChild.hidden = !first; const dot = document.createElement('i'); if (who) dot.style.setProperty('--coat', (PAINTS[who.coat] || PAINTS.black).css); box.lastElementChild.replaceChildren(...who ? [dot, badge(who), text] : [])
}
const whose = id => lobby.state?.riders.find(r => r.id === id)
function standing() { // in a race: your place, and how far off the next rider is
  if (crew.t < 1.2) return; const rows = order(crew.ride.who, id => id === crew.id ? rider.s : pack.mates.get(id)?.s ?? -1).filter(q => !q.out || q.end), i = rows.findIndex(q => q.id === crew.id), up = rows[i - 1], by = up && !up.end ? up : rows[i + 1]; beat(`${nth(i + 1)} of ${rows.length}`, by && whose(by.id), by ? by.s - rider.s : 0)
}
function company() { // on a casual ride: how far off the nearest friend is, and a way back to them
  const all = abreast(), pal = all.sort((a, b) => Math.abs(a.s - rider.s) - Math.abs(b.s - rider.s))[0], d = pal ? pal.s - rider.s : 0, off = !!pal && Math.abs(d) > 350 && crew.t > 4; beat('', off ? whose(pal.id) : null, d); const b = $('#rejoin'); if (b.hidden === off) b.hidden = !off; const t = d > 0 ? 'Catch up' : 'Drop back'; if (b.textContent !== t) b.textContent = t
}
function arrivedTogether() { // over the line
  crew.end = run.ms = Math.max(1, Math.round((crew.t - Math.max(0, rider.s - run.to) / Math.max(rider.v, 5)) * 1000)); lobby.say('end', { ms: crew.end }); rider.live = false; go('done'); shown = 0; stand = null; crew.look = 1; crew.wait = 0; sound.finish?.(); sound.fade(0, 2.4); standings(true)
}
function standings(first) { // the board at the end: who came where, and how far everyone else still has to go
  const rows = order(crew.ride.who.map(q => q.id === crew.id ? { ...q, end: q.end || crew.end } : q), id => pack.mates.get(id)?.s ?? 0).map(q => ({ ...q, time: q.end ? time(q.end, 1) : '' })), i = rows.findIndex(q => q.id === crew.id), up = rows[i - 1], still = rows.filter(q => !q.end && !q.out).length, lead = lobby.state.host === crew.id && !still, trip_ = `${way.from.name} to ${way.to.name}`
  const total = crew.race ? nth(i + 1) : miles(run.to - way.from.s), text = crew.race ? `${time(crew.end, 1)}${up ? `, ${((crew.end - up.end) / 1000).toFixed(1)} seconds behind ${named(whose(up.id) || up)}` : ''}` : `miles from ${way.from.name}, in ${minutes(crew.end / 60000)}`
  if (first) show({ what: crew.race ? trip_ : `You\u2019ve reached ${way.to.name}`, total, note: text, again: '', act: () => lobby?.state.host === crew?.id && !standings.still ? lobby.say('start') : toMenu(), pass: [crew.race ? i ? `I came ${nth(i + 1)} of ${rows.length} from ${trip_}. Race me next time?` : `I won the race from ${trip_}. Think you can beat me?` : `I just rode from ${trip_}. Come along next time?`, door(lobby.code)] })
  standings.still = still; $('#total').textContent = total; $('#note').textContent = text; $('#again').textContent = lead ? crew.race ? 'Race again' : 'Ride again' : 'Back to lobby'; $('#home').hidden = !lead; $('#mini').replaceChildren(results(lobby.state, rows, { race: crew.race, to: run.to }))
}
// Out of the lobby, and back to riding alone.
function part(text) {
  const l = lobby; lobby = null; l?.leave(); l?.free?.(); newborn = false; history.replaceState(null, '', location.pathname); if (at === 'load') { pals = true; later = text || ''; return } held = false; $('#pause').hidden = true; for (const d of document.querySelectorAll('dialog[open]')) d.close()
  if (crew) { crew = null; flags(road); engine.traffic.flow = live.mates = null } pack.clear(); mode = MODES.includes(memory.mode) ? memory.mode : 'high'; which = ROADS[memory.road] ? memory.road : 'a406'; plot(); pals = true; toMenu(); toast(text || '')
}
function parted(why) { part({ removed: 'The host took you out of that lobby.', elsewhere: 'You\u2019ve opened that lobby somewhere else.', ended: 'That lobby has closed. You can create a new one.', full: `That lobby is full. It holds ${MOST} riders.` }[why] || '') }
$('#create').addEventListener('click', async e => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { const code = await make(memory.plan || { race: true, road: 'm62', from: 'j12', to: 'j26', need: 2 }); newborn = true; await meet(code) } catch (e) { toast(e.message) } finally { b.disabled = false } })
$('#joiner').addEventListener('submit', e => { e.preventDefault(); const v = $('#code').value, code = tidy(/lobby=([a-z]+)/i.exec(v)?.[1] || v); // the code, or the whole link
  if (!CODE.test(code)) return toast('A lobby code is 4 letters, like KRTB.'); document.activeElement?.blur(); $('#code').value = ''; meet(code) })
$('#lobby').addEventListener('click', () => { if (tilt.on && !tilt.seen) setTilt(true) }, { once: true })

// ---------- getting going ----------
const loaded = {}
async function fetchRoad(id) {
  if (loaded[id]) return loaded[id]; const [r, marks] = await Promise.all([fetch(`roads/${id}.road`), import(`./landmarks-${id}.js`).catch(() => null)]); if (!r.ok) throw new Error('road ' + r.status)
  const q = new Road(new Uint8Array(await r.arrayBuffer())); q.key = id; q.marks = marks; marks?.extras?.(q); q.bare = q.things.slice(); furnish(q); return loaded[id] = q
}
// The road for a ride: as it comes, or turned round for a ride on the way back.
const key = () => way && (way.back || way.start) ? `${which} ${way.back ? 'back' : 'on'} ${way.start}` : which
async function roadFor(id, k, w) { const base = await fetchRoad(id); if (k === id) return base; if (!loaded[k]) { const q = loaded[k] = another(base, w); q.key = k; furnish(q) } return loaded[k] }
async function lay() { // puts down the road that the start screen is asking for
  const k = key(); if (road?.key !== k) $('#start').disabled = true
  try { const q = await roadFor(which, k, way); if (key() !== k || at !== 'menu') return; frozen = false; if (road !== q) { road = q; engine.setRoad(q) } fresh(view().s); shown = 0; stand = null; $('#start').disabled = false; menu() } catch (e) { console.error(e); if (key() === k) { if (lobby) toast('That road didn\u2019t load. Check your connection.'); $('#start small').textContent = 'This road didn\u2019t load. Try again.'; $('#start small').hidden = false } }
}
scores.news.sent = r => { if (at === 'menu') { menu(); const { road: q, way: w } = timed(r.road); note(`Your ${ROADS[q].label} time${w ? ` from ${w.from.name} to ${w.to.name}` : ''} is on the ranking: ${nth(r.place)}`) } }; scores.news.refused = why => { if (at === 'menu') note(why) }; scores.news.changed = () => { if (at === 'menu') dressed() }
function note(text) { const n = $('#news'); n.textContent = text; n.hidden = false; setTimeout(() => { n.hidden = true }, 7000) }
function choose(id) { which = id; keep({ road: id }); plot(); menu(); lay() }
let resize = 0; addEventListener('resize', () => { clearTimeout(resize); resize = setTimeout(fit, 120) }); screen.orientation?.addEventListener?.('change', () => setTimeout(fit, 450))
function fit() { stand = null; seated(); if (engine.T && road) { engine.size(); if (held || frozen) { st.still = true; engine.render(st) } } }
function broken(text) { $('#fault').textContent = text; $('#turn').hidden = false; $('#menu').hidden = true }
$('#view').addEventListener('webglcontextlost', e => { e.preventDefault(); frozen = true; broken('The picture stopped. Reload the page to ride again.') })
// A plate belongs to one phone. If one of ours has gone to another since the last time, it comes off this phone and its bike.
function ours() { if (scores.plates().length) scores.refresh().then(gone => { if (!gone.length) return; dressed(); (lobby ? toast : note)(moved(gone)) }).catch(() => { }) }
async function load() {
  if (!engine.ok) return broken('This browser can\u2019t draw the game. Try an up-to-date Safari, Chrome, Edge or Firefox.')
  engine.full = touch && (navigator.hardwareConcurrency || 4) <= 4 ? 1050 : 1750; engine.budget = clamp((memory.fine || 1e4) * 1.2, 300, engine.full); engine.kept = b => keep({ fine: Math.round(b) }); // it starts from what this phone managed last time, and tries for a little more tilt.on = !!memory.tilt && touch; quiet(!!memory.mute); $('#steer').hidden = !touch || !window.DeviceOrientationEvent; howTo(); coat(memory.coat); menu()
  if (CODE.test(invited)) meet(invited)
  try { const first = roadFor(which, key(), way); await engine.load('assets/', p => { $('#bar i').style.width = p * 100 + '%'; $('#bar').setAttribute('aria-valuenow', Math.round(p * 100)) }); road = await first; engine.setRoad(road) } catch (e) { console.error(e); return broken('It didn\u2019t load. Check your connection and reload the page.') }
  await prepare(); fresh(view().s); for (let i = 0; i < 40; i++) step(.033); rider.news.length = 0; look(.016); st.still = true; engine.render(st); $('#bar').hidden = true; $('#start').hidden = false; go('menu'); dressed(); scores.send(); ours(); engine.extras('assets/').then(() => { $('#lens').hidden = false }).catch(e => console.warn('The replay will be plain:', e.message)); last = performance.now(); requestAnimationFrame(frame); if (later) toast(later, 9000); if (lobby?.state) heard(lobby.state)
}
export const game = { stick, get lobby() { return lobby }, get crew() { return crew }, pack, friends, meet, backOn, set stick(v) { hand.stick = v }, set gas(v) { hand.gas = v }, set brake(v) { hand.brake = v }, engine, rider, sound, film, live, st, crashed, filming, skip, tick, set frozen(v) { frozen = v },  get road() { return road }, get run() { return run }, get at() { return at }, get pts() { return pts }, get way() { return way }, get mode() { return mode }, start, step }
load()
