// Runs the ride: the start screen, the controls, the camera, the score on screen and what happens after a crash.
import { Engine } from './engine.js'
import { Route, JUNCTIONS } from './route.js'
import { Rider, pilot, EDGE_L, EDGE_R } from './rider.js'
import { Traffic, MPH } from './traffic.js'
import { Sound, prepare } from './sound.js'
import * as scores from './scores.js'

const $ = q => document.querySelector(q), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, toward = (a, b, k) => a + (b - a) * k
const number = n => Math.round(n).toLocaleString('en-GB'), touch = matchMedia('(pointer: coarse)').matches, mine = scores.mine
const engine = new Engine($('#view')), rider = new Rider(), sound = new Sound()
let at = 'load', held = false, last = 0, clockNow = 0, shownPoints = -1, shownTimes = 1, endAt = 0, frozen = false, run = null
const go = where => { at = where; document.body.dataset.at = where }

// ---------- weather and time of day ----------
// Twelve junctions make a whole day: afternoon, dusk, night, dawn. Showers come and go.
const HOURS = [[0, 15.17], [2.2, 16.3], [5, 18], [9, 30.4], [11.2, 32.5], [12, 39.17]]
const between = (tab, x) => { let i = 0; while (i < tab.length - 2 && x > tab[i + 1][0]) i++; const [a, u] = tab[i], [b, v] = tab[i + 1]; return u + (v - u) * clamp((x - a) / (b - a), 0, 1) }
function weather(p) {
  const c = p % 12, shower = (a, b) => ease(p % 12, a, a + .35) * (1 - ease(p % 12, b - .35, b)), rain = clamp(shower(1.4, 2.7) * .75 + shower(4.2, 6) + shower(7.4, 8.6) * .8 + shower(10, 11.1), 0, 1)
  return { night: ease(c, 2.2, 5) - ease(c, 9, 11.2), rain, hour: between(HOURS, c) }
}
const DAY = { amb: [1, 1, 1], fog: [.66, .72, .80] }, NIGHT = { amb: [.052, .063, .094], fog: [.021, .026, .040] }, fade = (a, b, t) => a.map((v, i) => v * Math.pow(b[i] / v, t))
let wet = .7

// ---------- the big signs over the road ----------
const BLANK = { type: 'limit', n: 0 }, SHUT = { type: 'shut' }, L40 = { type: 'limit', n: 40 }, L50 = { type: 'limit', n: 50 }, L60 = { type: 'limit', n: 60 }
let raining = 0
function limits(s, i) {
  for (const e of engine.traffic.events) { const d = e.s0 - s; if (d > 950 || s > e.s1) continue; if (e.kind === 'works') return i === (e.lane === 2 ? 3 : 1) ? SHUT : i ? L50 : BLANK; if (e.kind === 'queue') return i ? L40 : BLANK }
  return i && raining > .4 ? L60 : BLANK
}
function warn(e) {
  if (e.kind !== 'works') return; const T = engine.route.things, w = 2.7, h = 3.05
  T.push({ s: e.s0 - 690, kind: 'works', art: { type: 'works', line1: 'Road works', line2: '800 yards' }, w, h }, { s: e.s0 - 350, kind: 'works', art: { type: 'closed', lane: e.lane }, w: 3.2, h: 2.6 }, { s: e.s0 - 150, kind: 'works', art: { type: 'closed', lane: e.lane }, w: 3.2, h: 2.6 }); T.sort((a, b) => a.s - b.s)
}

// ---------- controls ----------
const keys = new Set(), hand = { id: null, x: 0, y: 0, from: 0, brake: 0 }, tilt = { on: false, now: 0, zero: null, seen: false }, pad = $('#touch'), fingers = new Set()
pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (e.target.closest('#touch,#view,#ride')) e.preventDefault() })
pad.addEventListener('pointerdown', e => { if (at !== 'ride') return; try { pad.setPointerCapture(e.pointerId) } catch { } fingers.add(e.pointerId); if (hand.id !== null) return; Object.assign(hand, { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, from: rider.x, still: e.clientY, k: e.pointerType === 'mouse' ? .034 : .050 }); if (tilt.on) hand.brake = 1; else rider.aim = rider.x })
pad.addEventListener('pointermove', e => {
  if (e.pointerId !== hand.id || tilt.on) return
  let aim = hand.from + (e.clientX - hand.x) * hand.k; const ok = clamp(aim, EDGE_L, EDGE_R); if (ok !== aim) { hand.x = e.clientX; hand.from = ok; aim = ok } // so turning back always answers at once
  rider.aim = aim; if (e.clientY < hand.y) hand.y = e.clientY; hand.brake = clamp((e.clientY - hand.y - 46) / 70, 0, 1); hand.now = e.clientY
})
const lift = e => { fingers.delete(e.pointerId); if (e.pointerId === hand.id) { hand.id = null; hand.brake = 0; if (tilt.on) return; if (e.type === 'pointerup' && e.timeStamp - hand.at < 190 && Math.abs(e.clientX - hand.x0) < 9 && Math.abs(e.clientY - hand.y0) < 9) rider.aim = clamp(rider.x + (e.clientX < innerWidth / 2 ? -1.825 : 1.825), EDGE_L, EDGE_R); else rider.aim = rider.x + rider.u * .10 } }
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, lift)
const NAMES = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake' }
addEventListener('keydown', e => {
  if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return
  if (at === 'ride') { const k = NAMES[e.code]; if (k) { keys.add(k); e.preventDefault() } if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); held ? carryOn() : hold() } }
  else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !document.querySelector('dialog[open]') && (e.target === document.body || e.target === document.documentElement)) { if (at === 'menu') { e.preventDefault(); start() } else if (at === 'over' && !$('#over').hidden) { e.preventDefault(); start() } }
  if (e.code === 'KeyM') quiet(sound.on)
})
addEventListener('keyup', e => { const k = NAMES[e.code]; if (k) { keys.delete(k); if (k !== 'brake' && !keys.has('left') && !keys.has('right')) rider.aim = rider.x + rider.u * .13 } }); addEventListener('blur', () => keys.clear())
addEventListener('deviceorientation', e => { if (e.gamma == null) return; tilt.seen = true; const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0, v = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : a === 180 ? -e.gamma : e.gamma; tilt.raw = v; if (tilt.zero == null) tilt.zero = clamp(v, -14, 14); tilt.now = toward(tilt.now, clamp((v - tilt.zero) / 21, -1, 1), .5) })

function steer(dt) {
  const push = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0)
  if (push) rider.aim = clamp(clamp(rider.aim, rider.x - 1.9, rider.x + 1.9) + push * 17 * dt, EDGE_L, EDGE_R)
  else if (tilt.on) { const t = Math.abs(tilt.now) < .05 ? 0 : tilt.now; rider.aim = clamp(rider.x + t * Math.abs(t) ** .25 * 2.0, EDGE_L, EDGE_R) }
  if (hand.id !== null && !tilt.on) hand.y += clamp((hand.now ?? hand.y) - hand.y - 40, 0, 400) * Math.min(1, dt * .5) * (hand.brake > .3 ? 0 : 1)
  rider.brake = Math.max(keys.has('brake') ? 1 : 0, hand.brake, fingers.size > 1 ? 1 : 0)
}

// ---------- the helmet camera ----------
const cam = { yaw: 0, gaze: 0, nod: 0, dive: 0, roll: 0, x: 0, y: 0, z: 0, was: [0, 0, 0] }, st = { s: 0, x: 0, v: 20, lift: 0, shutter: .028, spin: [0, 0, 0], limits, crash: 0, mist: 0, gone: false }
const buzz = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3
function look(dt) {
  const r = rider, t = clockNow, k = (n) => Math.min(1, dt * n), R = engine.route, i = Math.floor(r.s / 32) - R.tail, ahead = (R.heading[i + 3] ?? 0) - R.now.heading, fast = r.v / 84
  const w = weather(r.level + (r.s - R.stageAt(r.s).start) / Math.max(1, R.stageAt(r.s).end - R.stageAt(r.s).start)); raining = w.rain; wet = toward(wet, clamp(.62 + w.rain * .4, 0, 1), k(.25)); const n = w.night
  cam.yaw = toward(cam.yaw, Math.atan2(r.u, r.v) * 1.35, k(12)); cam.gaze = toward(cam.gaze, clamp(ahead * .55 + (r.aim - r.x) * .012, -.16, .16), k(5)); cam.dive = toward(cam.dive, clamp(-(r.push || 0) * .0021, -.016, .026), k(7)); cam.nod = toward(cam.nod, clamp((r.push || 0) * .0030, -.034, .022) - (r.cut > 0 ? .008 : 0), k(6))
  cam.x = toward(cam.x, r.lean * .13, k(6)); cam.y = toward(cam.y, -Math.abs(r.lean) * .05, k(6)); cam.z = toward(cam.z, clamp((r.push || 0) * -.0035, -.03, .035), k(5))
  const j = fast * fast, sh = .0011 + .0030 * j + .011 * r.buffet * fast + .010 * r.wobble
  Object.assign(st, {
    s: r.s, x: r.x, v: r.v, lean: r.lean, yaw: cam.yaw, dive: cam.dive, gaze: cam.gaze + buzz(t, 31, 47, 71) * sh * .5, nod: cam.nod + buzz(t, 43, 67, 97) * sh, shakeR: buzz(t, 23, 37, 59) * sh * 1.6, headX: cam.x, headY: cam.y + buzz(t, 53, 79, 101) * .0012 * j, headZ: cam.z,
    rush: clamp(fast * 1.15, 0, 1), time: t, dt, night: n, wet, rain: w.rain, mist: engine.traffic.mist || 0, amb: fade(DAY.amb, NIGHT.amb, n), fog: fade(DAY.fog, NIGHT.fog, n), haze: .0009 + w.rain * .0012, beam: ease(n, .12, .55), lamps: ease(n, .15, .5), exposure: .72 + n * 1.1, rev: r.rpm / 14000, gear: r.gear, lift: 0, crash: 0, gone: false, still: false,
    clock: `${String(Math.floor(w.hour) % 24).padStart(2, '0')}:${String(Math.floor(w.hour % 1 * 60)).padStart(2, '0')}`, placeShort: (q => `J${q.j} ${q.name.replace(/ \(.*| Moor/, '')}`)(R.stageAt(r.s).next), trip: `${((r.s - r.from) / 1609.34).toFixed(1)} mi`
  })
  if (r.down) { // down the road on your side, with the camera still running
    const d = r.down, q = r.spill.side, out = 1 - (1 - clamp(d / 1.35, 0, 1)) ** 3; st.lean = r.lean + (q * 1.33 - r.lean) * ease(d, 0, .30); st.shakeR = q * (.40 + 6.2832) * out - q * 6.2832 * (d > 1.35 ? 1 : 0) + Math.sin(d * 31) * .10 * (1 - out); st.nod = Math.sin(d * 8.2) * .62 * (1 - out) + .05 * out; st.yaw = cam.yaw + q * .42 * out; st.lift = Math.abs(Math.sin(d * 6.5)) * .55 * (1 - out); st.gone = d > .10; st.headX = st.headY = st.headZ = 0; st.gaze = 0
    st.crash = d < .16 ? .82 : d < .30 ? .25 : d < .38 ? .70 : Math.max(0, .34 * (1 - d / 1.3)); st.mist = d < 1 ? 1.2 : 0
  }
  const now = [st.yaw * .7 + st.gaze, st.nod, st.lean * .6 + st.shakeR]; for (let i = 0; i < 3; i++) { const rate = clamp((now[i] - cam.was[i]) / Math.max(dt, .004), -9, 9); st.spin[i] = clamp((i ? rate : -rate) * st.shutter * .45, -.07, .07) } cam.was = now
}

// ---------- what shows on screen ----------
const say = (text, kind) => { const box = $('#say'), s = document.createElement('span'); s.textContent = text; s.className = kind || ''; box.append(s); while (box.children.length > 2) box.firstChild.remove(); s.addEventListener('animationend', () => s.remove()) }
let signOff = 0
const plate = (el, k) => { el.querySelector('i').textContent = k.j; el.querySelector('span').textContent = k.name }
function news() {
  for (const n of rider.news) {
    if (n.kind === 'near') { say(`${n.two ? 'Between two ' : ''}+${n.won}`, 'good'); sound.tick(n.two); if (!still) navigator.vibrate?.(n.two ? 22 : 9) }
    else if (n.kind === 'junction') { plate($('#sign'), n.stage.k); $('#sign').classList.add('on'); clearTimeout(signOff); signOff = setTimeout(() => $('#sign').classList.remove('on'), 2600) }
    else if (n.kind === 'off') say(n.why === 'works' ? 'This lane is shut. No points' : 'No points at the side')
    else if (n.kind === 'clip' || n.kind === 'scrape' || n.kind === 'cone') { sound.clip(); navigator.vibrate?.(40) }
    else if (n.kind === 'shift') sound.shift(); else if (n.kind === 'pass') sound.pass(n.side, n.big, n.rush); else if (n.kind === 'horn') sound.horn(n.side, n.big)
    else if (n.kind === 'crash') crashed()
  }
  rider.news.length = 0
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
function hud() {
  const p = Math.floor(rider.points); if (p !== shownPoints) { shownPoints = p; $('#points').textContent = number(p) }
  if (rider.times !== shownTimes) { const el = $('#times'); el.textContent = rider.times > 1 ? `×${rider.times}` : ''; if (rider.times > shownTimes) { el.classList.add('up'); setTimeout(() => el.classList.remove('up'), 120) } shownTimes = rider.times }
}

// ---------- the ride ----------
let think = 0
function step(dt) {
  clockNow += dt
  if (at === 'ride' && !rider.down) steer(dt)
  else if (at === 'menu' || at === 'load') { think -= dt; if (think < 0) { think = .12; const p = pilot(rider, engine.traffic, { margin: .3 }); if (Math.abs(p.aim - rider.aim) > .3) rider.aim = p.aim; rider.brake = p.brake } }
  if (at === 'load' || at === 'menu') { rider.level = 0; rider.live = true }
  rider.step(dt, engine.route, engine.traffic)
  if (at !== 'ride' && at !== 'over' && rider.down) fresh(rider.s) // the start screen never crashes
  const e = engine.traffic.plan(rider.s, rider.level); if (e) warn(e)
  engine.traffic.step(dt, { s: rider.s, x: rider.x, v: rider.v, t: clockNow, live: rider.live }, rider.level)
}
function fresh(s) { const old = rider.x; rider.reset(s); rider.x = rider.aim = clamp(old, -3.65, 3.65); rider.v = 44; rider.gear = 4; engine.traffic.reset(s); engine.route.send(engine.frame, s) }

function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (held || frozen || at === 'load' || document.hidden) return
  const dt = clamp(ms / 1000, .001, .05), n = Math.ceil(dt / .0168); for (let i = 0; i < n; i++) step(dt / n)
  if (at === 'ride') { news(); hud() } else rider.news.length = 0
  look(dt); engine.render(st); if (ms < 200) engine.pace(ms)
  sound.update({ rpm: rider.rpm, throttle: rider.down ? 0 : rider.brake > .1 ? .05 : rider.cut > 0 ? .1 : clamp(.45 + (rider.push || 0) * .08, .2, 1), speed: rider.v, wet, rain: raining, shoulder: rider.shoulder && !rider.down, engine: at === 'ride' && !rider.down ? 1 : 0 })
  if (at === 'over' && endAt && clockNow > endAt) { endAt = 0; results() }
  if (at === 'over' && !endAt && rider.down > 6) frozen = true // nothing left to watch, so let the phone rest
}

function start() {
  if (at === 'load') return
  sound.on = !mine.mute; sound.start(); sound.wake(); sound.fade(sound.on ? .85 : 0); tilt.zero = null; tilt.now = 0
  engine.route = new Route(); rider.reset(60); rider.v = 30; engine.traffic.reset(rider.s); engine.route.send(engine.frame, rider.s); clockNow = Math.max(clockNow, 1); frozen = false; held = false; endAt = 0; wet = .66; hand.id = null; hand.brake = 0; fingers.clear(); keys.clear(); shownPoints = -1; shownTimes = 0; hud(); $('#say').textContent = ''; $('#over').hidden = true; $('#pause').hidden = true; $('#hold').hidden = false; go('ride'); document.activeElement?.blur(); scores.begin()
  if (!mine.rides) setTimeout(() => at === 'ride' && say(guide(), 'long'), 500); scores.keep({ rides: (mine.rides || 0) + 1 })
  awake()
}
function awake() { try { navigator.wakeLock?.request('screen').catch(() => { }) } catch { } } // keep the screen on while riding
function crashed() {
  sound.crash(); navigator.vibrate?.([90, 40, 160]); endAt = clockNow + 1.9; $('#hold').hidden = true; go('over'); $('#sign').classList.remove('on')
  run = { points: Math.floor(rider.points), secs: +rider.t.toFixed(1), metres: Math.round(rider.s - rider.from), top: Math.round(rider.top / MPH), level: rider.level, passes: rider.passes }
}
function hold() { if (at !== 'ride' || held || rider.down) return; held = true; keys.clear(); hand.id = null; hand.brake = 0; fingers.clear(); sound.sleep(); $('#pause').hidden = false; $('#carry').focus({ preventScroll: true }) }
function carryOn() { if (!held) return; held = false; $('#pause').hidden = true; sound.wake(); awake(); rider.aim = rider.x; tilt.zero = null; document.activeElement?.blur() }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (at === 'ride') hold(); else sound.sleep() } else if (!held) sound.wake() })

// ---------- afterwards ----------
function results() {
  const best = mine.best || 0, up = run.points > best; if (up) scores.keep({ best: run.points })
  plate($('#reached'), JUNCTIONS[run.level % JUNCTIONS.length]); $('#total').textContent = number(run.points); $('#best').textContent = up && best ? 'Your best yet' : best > run.points ? `Your best is ${number(best)}` : ''
  $('#mini').replaceChildren(); $('#namehint').textContent = ''; $('#name').hidden = !!mine.name || !run.points; $('#who').value = ''; $('#over').hidden = false; if (mine.name && run.points) post(); else if (!touch) $('#who').focus({ preventScroll: true })
}
async function post() {
  const box = $('#mini'), sent = run; box.replaceChildren(line('Checking the ranking'))
  try { const r = await scores.finish(run); if (run !== sent) return; $('#name').hidden = true; if (r.name) scores.keep({ name: r.name }); board(box, r); $('#best').textContent = r.better ? `${place(r.rank)} of ${number(r.of)}` : `Your best is ${number(r.points)}, ${place(r.rank)} of ${number(r.of)}` }
  catch (e) { if (run !== sent) return; if (e.about === 'name') { box.replaceChildren(); $('#name').hidden = false; $('#namehint').textContent = e.say; if (mine.name) scores.forget() } else box.replaceChildren(line(e.say || 'The ranking can\u2019t be reached just now. Your best is saved on this device.')) }
}
$('#name').addEventListener('submit', e => { e.preventDefault(); const v = $('#who').value.trim().replace(/\s+/g, ' '); if (v.length < 2) { $('#namehint').textContent = 'Use at least 2 letters.'; return } $('#who').blur(); scores.rider(v); $('#name').hidden = true; post() })
for (const f of ['#who', '#whoelse']) $(f).addEventListener('blur', () => scrollTo(0, 0)) // phones can leave the page pushed up after typing
const place = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), line = t => { const p = document.createElement('p'); p.textContent = t; return p }
function board(box, r) { // the top few, then the riders either side of you
  const ol = document.createElement('ol'); let was = 0
  for (const q of r.rows) { if (q.rank > was + 1 && was) { const g = document.createElement('li'); g.className = 'gap'; g.setAttribute('role', 'presentation'); ol.append(g) } was = q.rank; const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('b'); a.textContent = q.rank; b.textContent = q.name; c.textContent = number(q.points); if (q.me) li.className = 'me'; li.append(a, b, c); ol.append(li) }
  box.replaceChildren(r.rows.length ? ol : line('No one is on it yet. Be the first.'))
}
let when = 'all'
async function ranking(w = when) {
  when = w; for (const b of document.querySelectorAll('[data-when]')) b.setAttribute('aria-pressed', b.dataset.when === w); const box = $('#full'), d = $('#table'); if (!box.children.length) box.replaceChildren(line('Loading')); if (!d.open) d.showModal()
  try { const r = await scores.table(w); if (when !== w) return; board(box, r); $('#fullnote').textContent = r.of > r.rows.length ? `${number(r.of)} riders so far` : '' } catch { if (when === w) { box.replaceChildren(line('The ranking can\u2019t be reached just now.')); $('#fullnote').textContent = '' } }
}

// ---------- buttons ----------
const guide = () => tilt.on ? 'Tilt to steer. Hold to brake' : touch ? 'Slide to steer. Pull back to brake' : 'Arrow keys steer. Down brakes'
function quiet(off) { scores.keep({ mute: off }); sound.toggle(!off); for (const b of [$('#mute'), $('#mute2')]) { b.textContent = off ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', off) } }
function whoIs() { const b = $('#rider'); b.hidden = !mine.name; b.textContent = mine.name || ''; b.setAttribute('aria-label', `Riding as ${mine.name}. Change rider`) }
$('#rider').addEventListener('click', () => { $('#whoelse').value = ''; $('#swaphint').textContent = ''; $('#swap').showModal(); $('#whoelse').focus() })
$('#swapform').addEventListener('submit', e => { e.preventDefault(); const v = $('#whoelse').value.trim().replace(/\s+/g, ' '); if (v.length < 2) { $('#swaphint').textContent = 'Use at least 2 letters.'; return } scores.rider(v); whoIs(); $('#swap').close() })
function howTo() { $('#how').textContent = tilt.on ? 'Tilt your phone to steer. Hold a finger down to brake.' : touch ? 'Slide your thumb left and right to steer. Pull it back to brake.' : 'Left and right arrows steer. Down arrow brakes. You can also drag the mouse.'; for (const b of document.querySelectorAll('[data-steer]')) b.setAttribute('aria-pressed', (b.dataset.steer === 'tilt') === tilt.on) }
async function setTilt(on) {
  if (on) { try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0 } catch { tilt.on = false; howTo(); $('#how').textContent = 'Your phone didn\u2019t allow tilting, so use your thumb.'; scores.keep({ tilt: false }); return } }
  tilt.on = on; scores.keep({ tilt: on }); howTo()
}
$('#start').addEventListener('click', async () => { if (tilt.on && !tilt.seen) await setTilt(true); start() }); $('#again').addEventListener('click', start); $('#hold').addEventListener('click', hold); $('#carry').addEventListener('click', carryOn)
$('#quit').addEventListener('click', () => { held = false; $('#pause').hidden = true; toMenu() }); $('#home').addEventListener('click', toMenu); $('#ranks').addEventListener('click', () => ranking()); $('#allranks').addEventListener('click', () => ranking())
$('#mute').addEventListener('click', () => quiet(!mine.mute)); $('#mute2').addEventListener('click', () => quiet(!mine.mute)); for (const d of [$('#table'), $('#swap')]) { d.querySelector('.shut').addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close() }) }
for (const b of document.querySelectorAll('[data-steer]')) b.addEventListener('click', () => setTilt(b.dataset.steer === 'tilt')); for (const b of document.querySelectorAll('[data-when]')) b.addEventListener('click', () => { $('#full').replaceChildren(); ranking(b.dataset.when) })
function toMenu() { frozen = false; endAt = 0; $('#over').hidden = true; sound.fade(0); engine.route = new Route(); rider.x = 0; fresh(700); whoIs(); go('menu') }

// ---------- getting going ----------
let resize = 0; addEventListener('resize', () => { clearTimeout(resize); resize = setTimeout(fit, 120) }); screen.orientation?.addEventListener?.('change', () => setTimeout(fit, 450))
function fit() { if (engine.T) { engine.size(); if (held || frozen) { st.still = true; engine.render(st) } } }
function broken(text) { $('#fault').textContent = text; $('#turn').hidden = false; $('#menu').hidden = true }
$('#view').addEventListener('webglcontextlost', e => { e.preventDefault(); frozen = true; broken('The picture stopped. Reload the page to ride again.') })
async function load() {
  if (!engine.ok) return broken('This browser can\u2019t draw the game. Try an up-to-date Safari, Chrome, Edge or Firefox.')
  engine.full = engine.budget = touch && (navigator.hardwareConcurrency || 4) <= 4 ? 1050 : 1750; tilt.on = !!mine.tilt && touch; quiet(!!mine.mute); whoIs(); $('#steer').hidden = !touch || !window.DeviceOrientationEvent; howTo()
  try { await engine.load('../assets/', p => { $('#bar i').style.width = p * 100 + '%'; $('#bar').setAttribute('aria-valuenow', Math.round(p * 100)) }) } catch (e) { console.error(e); return broken('It didn\u2019t load. Check your connection and reload the page.') }
  await prepare(); fresh(700); for (let i = 0; i < 40; i++) step(.033); rider.news.length = 0; look(.016); st.still = true; engine.render(st); $('#bar').hidden = true; $('#start').hidden = false; go('menu'); last = performance.now(); requestAnimationFrame(frame)
}
load()
