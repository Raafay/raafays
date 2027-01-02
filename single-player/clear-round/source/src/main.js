// Clear Round. This file joins the riding, the pictures, the sound and the screens together.
import { WebGLRenderer, Scene, PerspectiveCamera, Vector3 } from 'three'
import { course, keepCourse } from './course.js'
import { Horse, Show, pilotTo } from './ride.js'
import { Card, OUT, ROUND, REFUSALS_OUT, NEXT_FENCE } from './rules.js'
import { tidy, random, FIRST, get, flier, rideOf } from './look.js'
import { ahead, wrap } from './track.js'
import { Place } from './place.js'
import { makeMount, dragonKit } from './mount.js'
import { Magic, Under } from './magic.js'
import { calls } from './call.js'
import { Eye } from './eye.js'
import { Hands } from './hands.js'
import { Plan } from './plan.js'
import { base } from './files.js'
import * as links from './link.js'
import * as ui from './ui.js'
import { loadHorse } from 'kit/coat'
import { loadTack } from 'kit/tack'
import { Sound } from 'kit/sound'
import { stride } from 'kit/move'
import * as scores from 'kit/scores'
import { friends } from './friends.js'
const { $, $$, screen, say, tip, toast, dip, wait } = ui, { mine, keep } = scores, clamp = (v, a, b) => v < a ? a : v > b ? b : v

/* ---------- what this phone remembers ---------- */
const set = { view: 'saddle', crew: 'out', light: 'evening', sound: true, taught: 0, hacked: 0, quality: null, ...(mine.settings || {}) }, saveSettings = () => keep({ settings: { ...set } })
if (!mine.horses?.length) keep({ horses: [{ name: '', look: { ...FIRST } }], current: 0 })
// What I'm on just now: my own horse, or one that came when it was called. That isn't remembered: everybody starts out on their own horse
let on = 'own'; const rideLook = () => tidy({ ...myLook(), ride: on })
const mount0 = () => mine.horses[Math.min(mine.current || 0, mine.horses.length - 1)], myLook = () => tidy(mount0().look)
const asked = links.read(location.search) // a score to beat, or a ride to join

let planner = null; try { planner = new Worker(new URL(PLANNER, document.baseURI)); planner.onmessage = e => keepCourse(e.data[2]); planner.onerror = () => { planner = null } } catch { }
const plot = (seed, round) => planner?.postMessage([seed, round]) // has a course ready before it's needed

/* ---------- the picture ---------- */
const canvas = $('#view'), renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new Scene(), camera = new PerspectiveCamera(50, 1, .07, 6500); renderer.info.autoReset = true
const gpu = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '' })(), slow = /swiftshader|llvmpipe|mali-(4|t|g3|g5[12])|adreno \(tm\) [345]\d\d|powervr/i.test(gpu), q = +new URLSearchParams(location.search).get('q'), quality = location.search.includes('q=') ? clamp(q, 0, 2) : clamp(set.quality ?? (slow ? 0 : ui.touch ? 1 : 2), 0, 2)
let W = 1, H = 1, ratio = 1; const most = () => Math.min(devicePixelRatio || 1, quality === 2 ? 2 : quality ? 1.8 : 1.35)
// Keeps it smooth: when frames take too long it draws fewer pixels, and when there's time to spare it goes back up. A phone saving its
// battery shows 30 frames a second whatever we do, so if fewer pixels don't help twice running, they come back and that pace is taken as normal.
const pace = { sum: 0, n: 0, at: 0, base: 16.7, was: 0, no: 0, from: 1, good: 0, top: 9, worst: 0 }
function measure(ms, now) {
  if (ms > 250 || document.hidden) return; pace.sum += ms; if (++pace.n < 45) return; const a = pace.sum / pace.n, p = pace, to = r => { ratio = clamp(r, .6, most()); p.at = now; p.good = 0; size() }; p.sum = p.n = 0; if (now - p.at < 1100) return
  if (p.was) { const helped = a < p.was * .94; p.was = 0; if (helped) p.no = 0; else if (++p.no >= 2) { p.no = 0; p.base = Math.max(16.7, a); return to(p.from) } } if (p.base > 17 && a < p.base * .8) p.base = 16.7
  if (a > p.base * 1.23 && ratio > .62) { if (!p.no) p.from = ratio; p.was = a; p.top = Math.min(p.top, ratio); to(ratio * (a > p.base * 1.8 ? .72 : .86)) }
  else if (a > 21 && p.base < 17 && ratio <= .62) { if (++p.worst === 8 && quality > 0) { set.quality = quality - 1; saveSettings() } } // too slow even so: open in a simpler version next time
  else if (a < p.base * 1.05 && ratio < most() - .02 && ++p.good >= (ratio * 1.12 >= p.top ? 14 : 3)) to(ratio * 1.12)
}
function size() { room(); W = innerWidth; H = innerHeight; ratio = clamp(ratio, .5, most()); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); place.dust.points.material.uniforms.size.value = H * ratio * 1.1; plan.size() }
const place = new Place(renderer, scene, quality), plan = new Plan($('#plan')), eye = new Eye(camera, place.ground), sound = new Sound(base('sound')); ratio = most(); eye.solid = place.solid; const magic = new Magic(scene), under = new Under(scene)
place.busy = () => S.at === 'ride' && !S.paused

/* ---------- me ---------- */
const world = { ground: place.ground, surface: place.surface, blocks: place.blocks, airborne: place.airborne, brink: place.brink, bank: place.bank }, horse = new Horse(world); if (stride) horse.stride = stride; let mount = null, kit = null
const S = { at: 'load', kind: 'home', paused: false, slow: 1, clock: 0, real: 0, tab: 'horse', goals: [], ready: false, cap: 4, held: false } // kind: home, show (the high score), hack (riding about alone), gather (with friends). cap: the fastest pace I may ask for. held: stand still
// Keeps the horse in the part of the screen that isn't covered. On the first screen that is below the title too. Where there's little room, it stands further off
const room = () => {
  eye.shift = ['ride', 'pause'].includes(S.at) ? [0, 0] : ui.free(); eye.fit = 1; const H = innerHeight, front = S.at === 'home' || S.at === 'load'; if (!front && S.at !== 'tack') return
  const top = front ? $('#title').getBoundingClientRect().bottom : 0, end = eye.shift[1] ? $(front ? '#home' : '#tack').getBoundingClientRect().top : H, gap = end - top; if (gap < 60) return
  eye.shift[1] = ((top + end) / 2 - H / 2) / H; eye.fit = Math.max(1, eye.fills(innerWidth / H) * H / gap)
}
const go = (at) => { S.at = at; screen(at); kind(); room(); hands.live = at === 'ride'; if (at !== 'ride') hands.stop() }
const jumping = () => !!show && S.kind === 'show', kind = () => { document.body.dataset.kind = S.kind; $('#plan').hidden = S.kind !== 'show' }
const hands = new Hands($('#pad'), (what, d) => {
  if (what === 'pause') { if (S.at === 'ride') pause(); else if (S.at === 'pause') carry(); return } if (what === 'view') { flip(); return } if (what === 'call') { call.show(); return } if (what === 'fly') { $('#fly').click(); return }
  // A finger on somebody's balloon: lift it and you go to them, keep it there and you go along with them
  if (what === 'press') { const id = S.kind === 'gather' && !call.open ? club.press(d.clientX, d.clientY) : 0; if (id) club.balloons.press(id, true); return id } if (what === 'loose') { club.balloons.press(d.who, false); return } if (what === 'hold') { club.balloons.press(d.who, false); club.along(d.who); return }
  if (what === 'tap') { if (call.open) { call.show(false); return } if (!(S.kind === 'gather' && club.tap(d.clientX, d.clientY))) horse.flying || (horse.free && rideOf(mount.look).dragon) ? call.trick() : horse.ask(); return } if (what === 'untap') { horse.unask(); return }
  if (what === 'look') { if (!S.blind()) eye.glance(d.dx / Math.min(W, H), d.dy / Math.min(W, H)) }
})
const surface = () => horse.flying ? 'air' : place.surface(horse.s.x, horse.s.z, horse.s.y), away = () => Math.max(0, Math.abs(horse.s.x) - 60, Math.abs(horse.s.z) - 45, horse.s.y - 8)

/* ---------- the start screen ---------- */
// Finds a clear bit of the ring to stand the horse in, whatever course is up.
function stage() {
  let best = null; for (let x = -34; x <= 34; x += 4) for (let z = -6; z <= 22; z += 4) { let room = 99; for (const f of place.all || []) room = Math.min(room, Math.hypot(f.x - x, f.z - z)); for (const f of place.all || []) if (Math.abs(f.x - x) < 5 && f.z > z && f.z < z + 11) room -= 5; const v = Math.min(room, 11) - Math.abs(x) * .04; if (!best || v > best.v) best = { v, x, z } }
  horse.free = true; horse.targets = []; horse.in.gait = 0; horse.pilot = null; horse.on = () => { }; horse.put({ x: best.x, z: best.z, heading: -.95 }, 0); eye.set('turn'); Object.assign(eye.turn, HOME); eye.turn.at.set(0, 1.3, .12); eye.fresh = true
}
const HOME = { a: .98, up: .05, far: 6.4, drift: 0 }
// Changes what I'm riding. `m`: one that is here already, or else it's made now
function take(look, m = null) {
  const same = m === mount; on = look.ride || 'own'; if (!m) { const old = mount; m = old?.fits(look) ? old : makeMount(kit, look, { quality }); if (m !== old) { old?.dispose(); scene.add(m.group) } } if (m.look !== look) m.setLook(look); if (!same) { mount = m; mount.setLevel(0); wire(mount) } mount.rider.group.visible = true; ready2fly(); eye.big = flier(look)?.big || 1; if (on !== 'own' && !same && view() === 'saddle' && S.at === 'ride') { S.seen = 'out'; eye.set('out') } if (club.room) club.room.change({ look: rideLook() })
}
// Any horse can fly for as long as it's following somebody through the air, and until it's down again
let lifted = false; const magicWings = on => { lifted = on; if (on) { horse.wings ||= flier({ ride: 'unicorn' }); S.glide = true } }, settled = () => { if (S.glide && !lifted && !horse.flying) { S.glide = false; ready2fly() } }
const roaming = () => S.kind === 'hack' || S.kind === 'gather', ready2fly = () => { horse.wings = roaming() && !club.games.active ? flier(rideLook()) || (S.glide ? flier({ ride: 'unicorn' }) : null) : null; if (!horse.wings && horse.flying) { horse.flying = false; horse.s.fly = 0; horse.s.y = place.ground(horse.s.x, horse.s.z, horse.s.y) } }
// Back on my own horse, for the high score, for the games, and on the first screen
function ownHorse() { call.drop(); S.seen = ''; magic.clear(); trail.fire = 0; if (on !== 'own' || mount.look.ride !== 'own') take({ ...myLook(), ride: 'own' }); ready2fly(); eye.big = 1 }
const trail = { fire: 0 }
function home() {
  S.kind = 'home'; ownHorse(); place.shut = true; place.within = null; S.cap = 4; S.held = false; horse.extra = 1; eye.ahead(); place.lay(course(asked?.seed || scores.thisWeek(), 1)); place.open = []; place.showFields(false); stage(); paint(); go('home'); show = null
}
// The big button is for riding with friends, unless a link brought you here: then it joins their lobby, or rides the course they scored on.
const first = () => asked?.code && !asked.done ? 'join' : asked?.points ? 'beat' : 'friends'
function paint() { // the words on the start screen
  const h = mount0(), what = first(); $('#name').textContent = h.name || 'My horse'; $('#kind').textContent = ui.describe(tidy(h.look)); $('#first span').textContent = { join: 'Join them', beat: 'Ride the same course', friends: 'Ride with friends' }[what]; $('#news').hidden = what === 'friends'
  if (what === 'join') $('#news').textContent = 'You\'ve been asked to come for a ride.'; if (what === 'beat') $('#news').textContent = `${asked.name || 'A friend'} scored ${asked.points.toLocaleString('en-GB')} on this course. Beat that.`
  for (const b of $$('.mute')) { b.textContent = set.sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', !set.sound) }
}
$('#mine').onclick = $('#dress').onclick = () => tackRoom()
const mute = () => { set.sound = !set.sound; sound.start(); sound.toggle(set.sound); saveSettings(); paint() }; for (const b of $$('.mute')) b.onclick = mute
for (const b of $$('[data-go]')) b.onclick = () => { sound.start(); sound.tap(); const to = b.dataset.go; if (to === 'home') dip(home); else if (to === 'help') help(); else ranks() }
const help = () => { ui.help(); $('#help').showModal() }
for (const d of $$('dialog')) { d.querySelector('.shut').onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) d.close() }) }
let when = 'week'; for (const b of $$('#when button')) b.onclick = () => { when = b.dataset.v; ranks() }
async function ranks() { const d = $('#ranks'); for (const b of $$('#when button')) b.setAttribute('aria-pressed', b.dataset.v === when); if (!d.open) d.showModal(); const mineNow = when; $('#table').replaceChildren(ui.make('li', { className: 'empty', textContent: 'Looking it up' })); try { const t = await scores.table(when); if (mineNow === when) ui.rankTable(t) } catch { $('#table').replaceChildren(ui.make('li', { className: 'empty', textContent: 'The ranking can\'t be reached just now.' })) } }

/* ---------- the tack room ---------- */
const FOCUS = { // where to stand to see each part: angle round from the nose, height, distance, and the point on the horse to look at
  kind: [.75, .06, 5.6, 0, 1.35, .2], coat: [1.0, .05, 6.4, 0, 1.25, .1], build: [1.35, .03, 6.6, 0, 1.15, .05], face: [.38, .02, 2.7, 0, 1.72, .95], socks: [.95, -.02, 4.6, 0, .75, 0], mane: [-.8, .1, 3.6, 0, 1.7, .6], hair: [1.9, .08, 6.2, 0, 1.3, -.1], horn: [.55, .02, 2.7, 0, 1.95, .95],
  saddle: [1.5, .1, 3.0, 0, 1.4, -.05], leather: [1.5, .1, 3.0, 0, 1.4, -.05], cloth: [1.62, .06, 3.4, 0, 1.35, -.15], trim: [1.62, .06, 3.4, 0, 1.35, -.15], bridle: [.7, .02, 2.5, 0, 1.65, .95], bonnet: [.5, .12, 2.6, 0, 1.85, .85], boots: [1.1, -.01, 4.0, 0, .55, .1],
  jacket: [1.0, .02, 3.7, 0, 2.05, -.02], hat: [.7, .02, 2.4, 0, 2.4, 0], breeches: [1.5, .02, 3.6, 0, 1.75, 0], skin: [.55, .01, 2.2, 0, 2.38, 0]
}
function focus(part) { const [a, up, far, x, y, z] = FOCUS[part]; Object.assign(eye.turn, { up, far, drift: 0 }); eye.turn.a = eye.now.a + wrap(a - eye.now.a); eye.turn.at.set(x, y, z) }
function tackRoom(tab = S.tab) {
  if (S.at !== 'tack') { S.kind = 'home'; go('tack'); focus('coat') } S.tab = tab; mount.rider.group.visible = tab !== 'tack'; const look = myLook() // with nobody up you can see the whole saddle
  ui.tackRoom({ look, tab, onTab: t => { tackRoom(t); focus({ horse: 'coat', tack: 'saddle', rider: 'jacket' }[t]) }, onLook: focus, onPick: (part, id) => { const l = { ...myLook(), [part]: id }; if (part === 'kind') { if (id === 'unicorn' && !get('coat', l.coat).magic) l.coat = 'pearl'; if (id === 'horse') { l.hair = 'own'; if (get('coat', l.coat).magic) l.coat = 'bay' } } mount0().look = tidy(l); keep({ horses: mine.horses }); mount.setLook(myLook()); focus(part); tackRoom() } }); yard()
}
function yard() { // all your horses, and the way to add one
  const change = i => { keep({ current: i }); mount.setLook(myLook()); focus('coat'); tackRoom() }
  const h = mount0(); $('#yard').replaceChildren(ui.make('button', { type: 'button', className: 'chip', textContent: h.name ? 'Name' : 'Name it', onclick: naming }), ...mine.horses.map((h, i) => { const b = ui.make('button', { type: 'button', className: 'chip', textContent: h.name || (mine.horses.length > 1 ? `Horse ${i + 1}` : 'My horse') }); b.setAttribute('aria-pressed', i === (mine.current || 0)); b.onclick = () => change(i); return b }),
    ...(mine.horses.length < 12 ? [ui.make('button', { type: 'button', className: 'chip', textContent: 'New horse', onclick: () => { mine.horses.push({ name: '', look: random() }); change(mine.horses.length - 1) } })] : []), ui.make('button', { type: 'button', className: 'chip', textContent: 'Surprise me', onclick: () => { mount0().look = random(Math.random, myLook().kind); keep({ horses: mine.horses }); mount.setLook(myLook()); tackRoom() } }))
}
// Its show name, and how to ride the same horse on another phone.
async function naming(bring = false) {
  const d = $('#named'), h = mount0(), out = $('#named .body'), el = ui.make, bad = el('p', { className: 'bad', role: 'alert' }), field = (label, id, value, max) => [el('label', { htmlFor: id, textContent: label }), el('input', { id, value, maxLength: max, autocomplete: 'off', spellcheck: false, autocapitalize: 'words' })]
  const act = (text, fn) => el('button', { type: 'submit', className: 'main dark', textContent: text }), form = (kids, fn) => el('form', { onsubmit: async e => { e.preventDefault(); const b = e.target.querySelector('[type=submit]'); b.disabled = true; bad.textContent = ''; try { await fn(); paint(); yard(); d.close() } catch (err) { bad.textContent = err?.message || 'That didn\'t work. Try again in a moment.' } b.disabled = false } }, ...kids, bad)
  $('#named h2').textContent = bring === true ? 'From another phone' : h.name || 'Name your horse'; if (!d.open) d.showModal()
  if (bring === true) { out.replaceChildren(form([...field('Its name', 'n1', '', 20), ...field('Its code', 'n2', '', 12), act('Bring it here')], async () => { const r = await scores.bring($('#n1').value, $('#n2').value); mount.setLook(myLook()); focus('coat'); toast(`${r.name} is here`); tackRoom() })); return }
  out.replaceChildren(form([...field(h.name ? 'New name' : 'Its show name goes on the ranking and in the links you send', 'n1', '', 20), act('Save')], async () => { const name = links.okName($('#n1').value); if (!name) throw new Error('Two to twenty letters or numbers, please.'); await scores.claim(name, myLook()) }))
  if (h.name) { const c = await scores.code?.(h.name); if (c) out.append(el('p', { className: 'fine', textContent: 'To ride it on another phone, choose Name there, then From another phone, and type this code:' }), el('p', { className: 'code', textContent: c })) }
  out.append(el('div', { className: 'links' }, el('button', { type: 'button', textContent: 'From another phone', onclick: () => naming(true) })))
}
$('#done').onclick = () => { mount.rider.group.visible = true; paint(); go('home'); Object.assign(eye.turn, HOME); eye.turn.at.set(0, 1.3, .12); eye.turn.a = eye.now.a + wrap(HOME.a - eye.now.a); scores.saveLook(mount0()) }
{ let from = null; const pad = $('#pad'); pad.addEventListener('pointerdown', e => { if (S.at === 'tack' || S.at === 'home') from = { x: e.clientX, y: e.clientY, a: eye.turn.a, up: eye.turn.up } }); addEventListener('pointermove', e => { if (!from) return; eye.turn.drift = 0; eye.turn.a = from.a - (e.clientX - from.x) * .009; eye.turn.up = clamp(from.up + (e.clientY - from.y) * .004, -.05, .8) }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { from = null }) }

/* ---------- the high score ---------- */
let show = null, run = null, shown = 0, told = 0
const fences = () => show?.next ? (show.i === ROUND - 1 ? [show.c.fences[9], show.c.joker] : [show.next]) : []
function tally(up) { const c = show.card; place.arena.board?.({ points: c.points, fence: c.fence, time: c.ms / 1000, name: mount0().name || '' }); $('#points').textContent = c.points.toLocaleString('en-GB'); $('#fence').textContent = show.next ? `Fence ${c.fence}` : `Round ${c.round}`; if (up) { const e = $('#points'); e.classList.remove('up'); void e.offsetWidth; e.classList.add('up') } chase(up) }
// Who is next above you: your own best, the friend whose link you opened, and the best riders this week. Pass one and the next comes up.
function chase(up) {
  const c = show.card, e = $('#goal'), list = [...(S.goals || []), ...(run?.rows || []).filter(r => !r.me && r.name !== mount0().name)].sort((a, b) => a.points - b.points), next = list.find(g => g.points >= c.points), past = up && list.filter(g => g.points < c.points && g.points >= S.passed).at(-1); S.passed = c.points
  if (past) { e.textContent = past.mine ? 'New best' : `Past ${past.name}`; e.classList.add('past'); S.told = S.real + 2.2; later(2300, () => chase()) } else if (!(S.told > S.real)) { e.classList.remove('past'); e.textContent = next ? `${next.name} ${next.mine ? 'is' : 'has'} ${next.points.toLocaleString('en-GB')}` : '' }
}
// Things that happen a moment later. They wait while the game is paused, and are forgotten when a new ride starts.
const queue = [], later = (ms, fn) => queue.push({ at: S.real + ms / 1000, ride: S.ride, fn }), due = () => { for (let i = 0; i < queue.length; i++) if (queue[i].at <= S.real) { const [d] = queue.splice(i--, 1); if (d.ride === S.ride) d.fn() } }
async function high() {
  sound.start(); sound.tap(); const seed = asked?.seed || scores.thisWeek(); S.ride = {}
  await dip(() => {
    S.kind = 'show'; ownHorse(); S.paused = false; S.slow = 1; const c = course(seed, 1); place.shut = true; place.showFields(false); lay(c); horse.free = false; horse.pilot = null; horse.asked = -1; mount.rider.group.visible = true
    show = new Show(horse, c); show.on = heard; aim(); const best = mine.best?.week || 0; S.goals = [...(best ? [{ name: 'Your best', points: best, mine: true }] : []), ...(asked?.points && asked.seed === seed ? [{ name: asked.name || 'Your friend', points: asked.points }] : [])]; S.passed = 0; S.told = 0; run = null
    eye.set(set.view); eye.fresh = true; go('ride'); tally(); hands.free = false; hands.used = false; shown = told = 0
  })
  plot(seed, 2); const mine_ = run = scores.begin(seed); run.ready?.then(() => { if (run === mine_ && show) chase() }); sound.bell('start'); awake(true); if (set.taught < 3) tip(ui.touch ? 'Slide your thumb to steer' : 'Steer with the arrow keys')
}
const lay = c => { place.lay(c); plan.set(c) }, aim = () => { place.open = fences() }
function heard(what, d) {
  if (what === 'start') return aim()
  if (what === 'off') { sound.takeoff(d.how.scope); return }
  if (what === 'touch') { place.brush(d.f); sound.touch(); crowd('gasp', .35); buzz(12); return }
  if (what === 'down') { place.knock(d.f, d); sound.down(d.f.kind); crowd('aww', .8); buzz(35); return }
  if (what === 'score') { S.score = d; if (d.what === 'e') return; tally(d.by > 0); return }
  if (what === 'land') { landed(d); return }
  if (what === 'refusal' || what === 'runout') { ui.count(''); crowd('gasp', .7); later(350, () => sound.horse('snort')); say('Refusal', show.card.refusals + 1 >= REFUSALS_OUT ? '' : '4 points off. One more and you\'re out', { bad: true, ms: 2300 }); return }
  if (what === 'again') { dip(() => { show.again(); aim(); eye.fresh = true }); return }
  if (what === 'fall') { eye.watch(horse.s, 7, 6.5); S.slow = .55; sound.fall?.(surface()); crowd('gasp', 1); buzz(60); return }
  if (what === 'round') { rounded(d.over); return }
  if (what === 'over') over(d)
}
function landed(d) {
  const r = d.r, f = d.f, big = d.how.scope; sound.land(big, surface()); buzz(8); if (!f || r.fall) return; aim(); const n = show.card.fence - 1, joker = f.joker, up = d.by
  if (r.down) say(joker ? 'Joker down' : 'Fence down', [joker && up < 0 ? `${-up} points off` : '', r.m?.pace < .72 ? 'Not enough pace' : r.e > 0 ? 'Too soon' : 'Too late'].filter(Boolean).join('. '), { bad: true, ms: 1500 })
  else { sound.point(n); crowd(n % 10 === 0 || joker ? 'cheer' : 'clap', clamp(.25 + n / 40, 0, 1)); say(`+${up}`, joker ? 'Joker!' : r.unasked && set.taught < 3 ? (ui.touch ? 'Tap to take off' : 'Press space to take off') : r.touch ? 'Only just' : r.perfect ? 'Perfect' : r.e > 0 ? 'A little early' : 'A little late') }
}
const crowd = (kind, k) => { if (away() < 40) { sound.react(kind, k); place.arena?.crowd(kind, k) } }, buzz = ms => { try { navigator.vibrate?.(ms) } catch { } }
// Ten fences done. Watch it from the side for a moment, then up go the fences.
function rounded(over) {
  const c = show.card, round = c.round - 1, last = c.log.slice(-ROUND - 4).filter(l => 'cdjk'.includes(l[0])).slice(-ROUND), clean = last.every(l => 'cj'.includes(l[0])), next = course(show.c.seed, c.round), top = Math.max(...next.fences.map(f => f.h)), to = next.from; if (set.taught < 3) { set.taught = 3; saveSettings() }
  place.open = []; ui.count(''); if (c.round > 50) { say('You jumped the lot', '500 fences', { ms: 3000 }); show.state = 'on'; show.add('q'); return } eye.watch(horse.s); horse.in.pace = -1; horse.pilot = pilotTo(() => to, 7); crowd('cheer', clean ? 1 : .6); tally(); say(clean ? 'Clear round!' : `Round ${round} done`, [over ? `${over} off for time` : '', `Up to ${top.toFixed(2)} m now`].filter(Boolean).join('. '), { ms: 3000 })
  later(3300, () => dip(() => { if (S.at !== 'ride' && S.at !== 'pause') return; horse.pilot = null; lay(next); show.set(next); plot(next.seed, next.round + 1); aim(); eye.set(view()); eye.fresh = true; tally() }))
}
function over(why) {
  const ride = S.ride; ui.count(''); tip(''); hands.live = false; place.open = []; if (why === 'bell' || why === 'refusals' || why === 'time') { later(why === 'refusals' ? 900 : 500, () => sound.bell('out')); say(why === 'refusals' ? 'Second refusal' : why === 'bell' ? 'Three down in a row' : 'Out of time', '', { bad: true, ms: 1500 }) }
  if (set.taught < 3) { set.taught++; saveSettings() }
  later(why === 'fall' ? 2300 : why === 'retired' ? 0 : 1500, () => { if (S.ride === ride) result(why) })
}
const LINE = { fall: 'No harm done to you or the horse.', time: '45 seconds went by without a jump.', retired: '', refusals: 'Two refusals and you\'re out.', bell: 'Three down in a row, so the judge rang the bell.' }
function result(why) {
  const c = show.card, n = c.fence - 1; awake(false); S.slow = 1; ui.hush(); sent = null; horse.free = true; horse.targets = []; horse.in.gait = why === 'fall' ? 0 : 1; if (why !== 'fall') horse.pilot = pilotTo(() => ({ x: 0, z: 0, heading: 0 }), 9); eye.set('turn'); Object.assign(eye.turn, { a: 1.1, up: .13, far: 7.4, drift: .11 }); eye.turn.at.set(0, 1.3, 0); eye.fresh = true
  $('#why').textContent = why === 'retired' ? 'Retired' : { fall: 'You came off', time: 'Out of time', refusals: 'Eliminated', bell: 'Rung out' }[why] || OUT[why]; $('#total b').textContent = c.points.toLocaleString('en-GB'); $('#total span').textContent = c.points === 1 ? 'point' : 'points'; S.result = { why, points: c.points, fence: n, base: `${LINE[why]} ${n === 1 ? '1 fence' : n + ' fences'} jumped.`.trim() }; note(); $('#naming').hidden = true; go('over'); send()
}
let sent = null
const note = (more = '') => { const r = S.result, rival = asked?.points && asked.seed === show?.c.seed ? asked : null, by = rival ? r.points - rival.points : 0, them = rival?.name || 'your friend'; $('#note').textContent = [r.base, rival ? by > 0 ? `You beat ${them} by ${by.toLocaleString('en-GB')}.` : by ? `${them[0].toUpperCase() + them.slice(1)} is still ${(-by).toLocaleString('en-GB')} ahead.` : `Level with ${them}.` : '', more].filter(Boolean).join(' ') }
async function send() { // the ranking works in the background, so the buttons are there straight away
  const c = show.card, ride = S.ride; if (!c.points) return; if (!mount0().name) { const best = c.points > (mine.best?.all || 0); $('#naming').hidden = false; $('#naming .bad').textContent = ''; note(best ? 'That\'s your best yet.' : ''); room(); scores.finish(run, c).catch(() => { }); return } // it's kept on the phone until the horse has a name
  try { const r = await scores.finish(run, c); sent = r; if (S.ride !== ride || S.at !== 'over') return; const w = r.week || r; note(w.place ? `${ui.place(w.place)} of ${w.of.toLocaleString('en-GB')} this week${r.better ? ', and your best yet' : ''}.` : '') } catch (e) { if (S.ride !== ride || S.at !== 'over') return; if (e?.about === 'name') { $('#naming').hidden = false; $('#naming .bad').textContent = e.message || '' } else note(e?.message || 'It will go on the ranking when you\'re back online.') }
}
$('#naming').onsubmit = async e => { e.preventDefault(); const name = links.okName($('#called').value), bad = $('#naming .bad'), b = $('#naming button'); if (!name) { bad.textContent = 'Two to twenty letters or numbers, please.'; return } b.disabled = true; bad.textContent = ''; try { await scores.claim(name, myLook()); $('#called').blur(); $('#naming').hidden = true; note('Saving.'); send() } catch (err) { bad.textContent = err?.message || 'That didn\'t work. Try again in a moment.' } b.disabled = false }
if (scores.news) scores.news.sent = () => { if (S.at !== 'over') toast('Your score is on the ranking') }
$('#share').onclick = async () => { sound.tap(); const r = S.result, name = mount0().name, how = r.points ? await links.share(`${r.points.toLocaleString('en-GB')} ${r.points === 1 ? 'point' : 'points'}${name ? ` on ${name}` : ''} in Clear Round. Same fences, your turn:`, links.scoreLink({ seed: show.c.seed, points: r.points, fence: Math.max(1, r.fence), name, look: myLook() })) : await links.share('Come and jump in Clear Round:', links.HOME); if (how === 'copied') toast('Link copied') }
$('#again').onclick = $('#high').onclick = () => high()
$('#first').onclick = () => { const what = first(); if (what === 'beat') return high(); sound.start(); sound.tap(); if (what === 'join') { asked.done = true; club.enter(asked.code); paint() } else club.menu() }

/* ---------- just riding ---------- */
async function hack() {
  sound.start(); sound.tap(); if (!await fields()) return; S.ride = {}
  await dip(() => {
    S.kind = 'hack'; S.paused = false; show = null; ownHorse(); lay(course(scores.thisWeek(), 1)); place.open = place.all; place.shut = false; place.showFields(true); horse.free = true; horse.pilot = null; horse.on = roam; horse.in.gait = 0; S.cap = 4; S.held = false; const p = place.country.places?.[0] || { x: 102, z: 0, heading: Math.PI / 2 }; horse.put(p, 0); eye.set(set.view); eye.ahead(); eye.fresh = true; go('ride'); hands.free = true; seen.clear(); seen.add(p.name)
  }); awake(true); teach()
}
const seen = new Set()
function roam(what, d) {
  if (what === 'up') { const w = horse.wings; sound.flap(1, w?.big); if (w?.sort === 'dragon') sound.roar(.8); else if (w?.sort === 'unicorn') sound.sparkle(); buzz(12); return } if (what === 'beat') { if (horse.wings?.sort !== 'unicorn') sound.flap(d * .7, horse.wings?.big); return } if (what === 'down') { sound.land(.35, surface()); buzz(10); place.dust.kick(horse.s.x, horse.s.y, horse.s.z, horse.s, 1, place.surface(horse.s.x, horse.s.z, horse.s.y)); return }
  if (what === 'off') sound.takeoff(d.how.scope); if (what === 'land') { sound.land(d.how.scope, surface()); buzz(8) } }
// How to ride, the first few times: how to go, and once you've got the hang of that, how to look round
function teach() {
  if (set.hacked >= 3) return; set.hacked++; saveSettings(); const ride = S.ride, say = (...a) => { if (S.ride === ride && S.at === 'ride' && !club.games.active) tip(...a) }; say(ui.touch ? 'Hold a finger down to ride. Slide it to steer. Let go to stop' : 'Hold the up arrow to ride. Left and right steer', 7000)
  later(9500, () => say(ui.touch ? 'Slide a finger across the sky to look round' : 'Hold Q or E to look round', 6000))
}
let near = 0
function hacking(dt) { // the fences and logs close enough to matter, and where you've got to
  if ((near -= dt) > 0) return; near = .4; if (horse.flying || horse.s.y > 150) { horse.targets = []; return spots() } const { x, z } = horse.s, inRange = f => Math.abs(f.x - x) < 45 && Math.abs(f.z - z) < 45; horse.targets = [...(Math.abs(x) < 95 && Math.abs(z) < 75 ? place.loose.concat(place.practice) : []), ...place.naturals].filter(inRange)
  spots()
}
function spots() { const { x, y, z } = horse.s; if (S.kind === 'hack') for (const p of place.country?.places || []) if (!seen.has(p.name) && Math.hypot(p.x - x, p.z - z) < (p.sky ? 46 : 26) && Math.abs(place.ground(p.x, p.z, p.sky ? 1e9 : -1e9) - y) < 22) { seen.add(p.name); say(p.name, '', { ms: 2200 }) } }
// Straight to one of the places
function goTo(p) { S.ride = {}; dip(() => { horse.put(p, 0); eye.ahead(); eye.fresh = true; seen.add(p.name) }); say(p.name, '', { ms: 2000 }) }
$('#hack').onclick = hack

/* ---------- pausing, views and light ---------- */
function pause() { if (S.at !== 'ride') return; if (S.kind === 'gather') { sound.tap(); club.lobby(); return } S.paused = true; sound.tap(); go('pause'); choices(); $('#going').hidden = S.kind !== 'hack'; $('#leave').textContent = S.kind === 'show' ? 'Stop and score' : 'Leave'; if (S.paused) sound.sleep() }
function carry() { S.paused = false; sound.wake(); go('ride'); last = 0 }
// Alone you start in the saddle. With friends you start behind your horse, where you can see the fences and them. Each remembers its own.
const view = () => S.seen || (S.room ? set.crew : set.view) // S.seen: outside, for a while, when something you've called has come
function flip() { const to = view() === 'saddle' ? 'out' : 'saddle'; S.seen = ''; set[S.room ? 'crew' : 'view'] = to; saveSettings(); if (eye.view === 'saddle' || eye.view === 'out') { eye.set(view()); eye.ahead(); eye.fresh = true } }
function choices() {
  for (const box of $$('[data-set]')) for (const b of box.children) { b.setAttribute('aria-pressed', set[box.dataset.set] === b.dataset.v); b.onclick = async () => { set[box.dataset.set] = b.dataset.v; saveSettings(); choices(); if (box.dataset.set === 'light') light(); else if (eye.view === 'saddle' || eye.view === 'out') { eye.set(set.view); eye.fresh = true } } }
  $('#spots').replaceChildren(...(place.country?.places || []).map(p => ui.make('button', { type: 'button', textContent: p.name, onclick: () => { carry(); goTo(p) } })))
}
async function light() { await place.sky.set(set.light); place.arena.light?.(set.light); place.dust.light = { evening: 1, day: 1.4, night: .35 }[set.light] }
$('#hold').onclick = pause; $('#carry').onclick = carry; $('#look').onclick = flip
$('#leave').onclick = () => { S.paused = false; sound.wake(); if (S.kind === 'show') { if (show.state === 'over') return go('over'); go('ride'); hands.live = false; if (show.state === 'rest') { show.state = 'on' } show.add('q') } else { awake(false); dip(home) } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.at === 'ride' && S.kind !== 'gather') pause(); sound.sleep() } else if (!S.paused) sound.wake() })
let lock = null; async function awake(on) { try { if (on && !lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null }) } else if (!on) { await lock?.release(); lock = null } } catch { } }

/* ---------- every frame ---------- */
const v = new Vector3(), marks = [$('#mark'), $('#mark2')]
function mark(e, f, text) { // a number over the next fence, or at the edge of the screen on the side you should turn
  if (!f) { e.hidden = true; return } const s = horse.s, d = Math.hypot(f.x - s.x, f.z - s.z), y = (f.kind === 'water' ? .9 : f.h) + .55; v.set(f.x + Math.sin(f.heading) * f.spread / 2, y, f.z + Math.cos(f.heading) * f.spread / 2).project(camera); e.hidden = false; if (e.firstChild.textContent !== text) e.firstChild.textContent = text
  let x = (v.x * .5 + .5) * W, py = (-v.y * .5 + .5) * H, side = ''; const edge = 34; if (v.z > 1 || x < edge || x > W - edge) { camera.getWorldDirection(v); const left = wrap(Math.atan2(f.x - camera.position.x, f.z - camera.position.z) - Math.atan2(v.x, v.z)) > 0; side = left ? ' side left' : ' side'; x = left ? edge : W - edge; py = H * .4 + 54 } else py = clamp(py, 120, H * .8)
  e.className = 'mark' + (f.joker ? ' joker' : '') + side; e.style.transform = `translate3d(${x.toFixed(1)}px,${py.toFixed(1)}px,0)`; e.style.opacity = d < 6 ? clamp((d - 3) / 3, 0, 1) : 1
}
let last = 0
function frame(now) {
  requestAnimationFrame(frame); if (!S.ready || (DEV && window.HOLD)) return; const ms = last ? now - last : 16; last = now; measure(ms, now); advance(Math.min(ms / 1000, .1), now); renderer.render(scene, camera)
}
function advance(real, now) {
  const dt = S.paused ? 0 : real * S.slow; S.clock += dt; if (!S.paused) { S.real += real; due() }
  const s = horse.s; hands.air = horse.flying; hands.update(real); if (club.follow.id) club.follow.step(real, hands.mine); settled(); if (S.at === 'ride' && !horse.pilot) { horse.in.steer = S.held ? 0 : hands.steer; horse.in.pace = hands.pace; if (horse.free) horse.in.gait = S.held ? 0 : horse.flying ? hands.going ? 3 : 0 : Math.min(hands.gait, S.cap); horse.in.lift = hands.lift } else if (!horse.pilot) { horse.in.steer = horse.in.pace = horse.in.lift = 0; if (S.kind === 'gather' || S.kind === 'hack') horse.in.gait = 0 }
  if (dt) { if (jumping()) show.step(dt); else { if (S.kind === 'hack' || S.kind === 'gather') hacking(dt); horse.step(dt) } }
  const next = jumping() && ['start', 'on'].includes(show.state) ? fences() : []; let to = null
  if (next.length) { const f = next.length > 1 ? next.map(f => [Math.abs(wrap(Math.atan2(f.x - s.x, f.z - s.z) - s.heading)), f]).sort((a, b) => a[0] - b[0])[0][1] : next[0]; to = { x: f.x + Math.sin(f.heading) * f.spread / 2, y: f.kind === 'water' ? .3 : f.h * .8, z: f.z + Math.cos(f.heading) * f.spread / 2 } } else if (jumping() && show.state === 'on') to = { x: show.c.finish.x, y: 1, z: show.c.finish.z }
  s.look.yaw = eye.peek.yaw ? clamp((eye.view === 'saddle' ? eye.yaw : 0) + eye.peek.yaw, -1.2, 1.2) : eye.view === 'saddle' ? eye.yaw : to ? clamp(wrap(Math.atan2(to.x - s.x, to.z - s.z) - s.heading), -1, 1) : 0; s.look.pitch = 0
  mount.own(eye.view === 'saddle'); mount.step(dt, s); if (roaming()) call.step(dt); call.buttons(); eye.update(real, s, mount.view, to, W, H, hands.looking); place.update(dt, S.clock, camera, s); magic.trail(dt, s, horse.wings?.sort, trail, mount, 'me'); under.step(s, place.ground, eye.big); riding(next, dt); if (club.room) club.each(real, now, W, H, camera)
  magic.update(dt, H * ratio * 1.1); const crowdNear = clamp(1 - away() / 60, 0, 1); sound.update({ speed: horse.flying ? s.speed * .55 : s.speed, gait: horse.flying ? 1 : s.gait, air: !!s.air, wind: s.speed / 11, crowd: crowdNear, place: Math.abs(s.x) < 95 && Math.abs(s.z) < 75 ? 'ring' : placeName(), surface: surface() })
}
const placeName = () => { if (horse.s.y > 60) return 'fields'; const u = place.country?.surface(horse.s.x, horse.s.z); return u === 'heather' ? 'moor' : place.byWater(horse.s.x, horse.s.z) ? 'beck' : place.inWood(horse.s.x, horse.s.z) ? 'wood' : 'fields' }
function riding(next) {
  const riding = (S.at === 'ride' || S.at === 'pause') && jumping(); if (!riding) { marks[0].hidden = marks[1].hidden = true; return }
  mark(marks[0], next[0], next[0] ? String(next[0].n) : ''); mark(marks[1], next[1], next[1] ? `J${next[1].n}` : ''); plan.draw(horse.s, next[0], next[1]); const c = show.card, t = horse.toGo
  const counting = show.state === 'on' && c.fence <= ROUND && t !== null && t > -.25 && t <= 3 && !horse.busy; ui.count(counting ? t <= .06 ? 'Tap' : String(Math.ceil(t)) : ''); if (counting) marks[0].hidden = marks[1].hidden = true
  if (set.taught < 3 && show.state !== 'over') { if (told === 0 && (hands.used || S.clock - shown > 4)) { told = 1; tip('') } if (told < 2 && t !== null && t < 4.5) { told = 2; tip(ui.touch ? 'Tap on the beat: three, two, one, tap' : 'Press space on the beat: three, two, one', 3600) } }
  const left = show.state === 'on' ? show.c.allowed / 1000 - show.round : 99, since = show.state === 'on' ? (NEXT_FENCE / 1000) - (show.clock - show.last) : 99, e = $('#clock'); e.textContent = since < 16 ? `${Math.ceil(since)}s to jump fence ${c.fence}` : left < 0 ? `${Math.ceil(-left)}s over time` : left < 15 ? `${Math.ceil(left)}s left` : ''; e.className = left < 0 || since < 16 ? 'late' : ''
}

/* ---------- riding with friends ---------- */
S.blind = () => S.held && S.kind === 'gather' && !$('#cover').hidden // counting, with your eyes shut
const club = friends({ magicWings, saveSettings, ui, rideLook, ownHorse, magic, S, horse, place, eye, sound, hands, scene, quality, set, get kit() { return kit }, go, home: still => { if (still) { S.kind = 'home'; paint(); go('home') } else dip(home) }, roam, awake, flip, view, mute, help, teach, myName: () => mount0().name || '', myLook, fields,
  set_: what => { lay(what === 'ring' ? null : course(scores.thisWeek(), 1)); place.open = place.all } })
const call = calls({ S, horse, place, sound, magic, set, saveSettings, scene, quality, trail, take, goTo, myLook, get kit() { return kit }, get mount() { return mount }, ride: () => on, playing: () => club.games.active || !!club.room?.playing, slide: (x, y, z) => eye.slide(x, y, z), cheer: sort => { if (sort === 'dragon') sound.roar(1); else if (sort !== undefined) sound.horse('whinny') } }) // set_: the ring with its fences, or without them for a game
async function fields() { if (place.country) return true; toast('Opening the gate', 60000); try { await place.fields(true); await warm(); toast('', 1); return true } catch { toast('The fields wouldn\'t load. Check your signal and try again.', 3500); return false } }

/* ---------- getting ready ---------- */
// Its feet: the sound of them, the prints they leave and the dust they kick up
function wire(m) { m.onStep = (leg, x, z, k) => { if (S.paused) return; const what = place.surface(x, z, horse.s.y); sound.hoof(what, k, leg, /^L/.test(leg) ? -.3 : .3, eye.view === 'saddle' ? 0 : 5, true); place.arena.print?.(x, z, horse.s.heading, k); if (horse.s.speed > 2) place.dust.kick(x, place.ground(x, z, horse.s.y), z, horse.s, k, what) } }
async function warm() { try { await renderer.compileAsync(scene, camera) } catch { } }
async function open() {
  screen('load'); let done = 0; const parts = 5, step = p => p.then(v => { done++; $('#bar i').style.width = 100 * done / parts + '%'; return v }); plan.size(); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250)); sound.prepare(); $('#name').textContent = mount0().name || 'My horse'; $('#kind').textContent = ui.describe(myLook())
  const [h, t] = await Promise.all([step(loadHorse(base('horse') + 'horse.glb', renderer, { quality })), step(loadTack(base('tack') + 'tack.glb', base('tack') + 'rider.glb', renderer)), step(place.ring())]); kit = { horse: h, tack: t }
  mount = makeMount(kit, { ...myLook(), ride: 'own' }, { quality }); wire(mount)
  scene.add(mount.group); size(); home(); go('load'); mount.step(1 / 60, horse.s); eye.update(1, horse.s, mount.view, null, W, H); if (set.light !== 'evening') await light(); await step(warm()); place.update(0, 0, camera, horse.s); renderer.render(scene, camera); await step(Promise.resolve()); S.ready = true; requestAnimationFrame(frame)
  document.body.classList.add('seen'); $('#bar').hidden = true; $('#modes').hidden = false; go('home'); sound.toggle(set.sound); setTimeout(() => place.fields().catch(() => { }), 1200); setTimeout(() => dragonKit().catch(() => { }), 6000)
}
if (DEV) Object.assign(window, { G: { get kit() { return kit }, makeMount, Horse, magic, call, take, goTo, get on() { return on }, tidy, ahead, pilotTo, skip: t => { for (let i = 0; i < t * 60; i++) advance(1 / 60, performance.now()); last = 0 }, S, horse, eye, place, set, scores, get show() { return show }, get mount() { return mount }, club, hands, renderer, scene, camera, high, hack, home, tackRoom, course, over, pause, go, focus } })
open().catch(e => { console.error(e); $('#bar').hidden = true; $('#news').hidden = false; $('#news').textContent = 'It wouldn\'t open. Check your signal and try again.' })
