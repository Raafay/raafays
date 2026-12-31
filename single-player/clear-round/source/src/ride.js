// The riding: how the horse goes, turns, meets a fence and gets over it, or doesn't. No drawing in here, so the same code runs the
// game, the robot rider that tests every course, and the pretend riders. Distances in metres, time in seconds, headings as in track.js.
import { Card, NEXT_FENCE, ROUND } from './rules.js'
import { height } from './course.js'
import { lines, along, ahead, wrap, gap } from './track.js'

const G = 9.81, STEP = 1 / 120, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1), ease = (t, dt) => 1 - Math.exp(-dt / t)
export const GAITS = [{ name: 'Halt', v: 0 }, { name: 'Walk', v: 1.65 }, { name: 'Trot', v: 3.6 }, { name: 'Canter', v: 5.8 }, { name: 'Gallop', v: 10.2 }]
const PACE = { slow: 4.3, easy: 5.95, fast: 7.5 } // the speeds a canter on a course can be held to
const ASK = .085                                   // from the tap to the feet leaving the ground

/* ---------- jumping ---------- */
// How long a horse is off the ground, how far it goes, and where it wants to leave from.
export function leap(f, v) {
  const water = f.kind === 'water', h = water ? .9 : f.h, need = f.spread + (water ? 1.5 : 2.3) + .25 * h, dur = Math.max(.36 + .215 * h, need / Math.max(v, 4.2)), rise = clamp(h * .74 - .12, .18, 1.25)
  return { dur, rise, spot: Math.max(.95 + .12 * h, (v * dur - f.spread) / 2 - .12), scope: clamp((f.h - .6) / 1.05 + f.spread * .12, 0, 1) }
}
// How far out you can be and still leave it up, in metres each side of the right spot. It shrinks as fences grow, and a horse that is
// too slow, too fast, crooked or still turning has less to give.
const ROOM = { cross: [1.15, 1.15], vertical: [.9, 1.08], planks: [.82, .98], gate: [.84, 1], wall: [.86, 1.05], brush: [1.02, 1.12], oxer: [1.02, .92], triple: [1.25, .9], liverpool: [.86, .98], water: [1.35, .72] } // [too close, too far off]
export function margin(f, { v, angle = 0, off = 0, turning = 0 }) {
  const h = f.kind === 'water' ? 1.05 + (f.spread - 2.7) * .3 : f.h, base = .235 + .72 * Math.pow(clamp((1.7 - h) / .9, 0, 1.1), 1.3), want = 5.35 + .6 * (h - .8) + .33 * f.spread, q = v / want, wide = f.spread > .5
  const pace = q < 1 ? 1 - (wide ? 1.7 : 1.15) * (1 - q) : 1 - (wide ? .35 : .95) * Math.max(0, q - 1.13), straight = 1 - clamp((Math.abs(angle) - .2) / .8, 0, .7), middle = 1 - .35 * clamp(Math.abs(off) - .8, 0, 1.4), steady = 1 - .16 * clamp((Math.abs(turning) - .3) / .6, 0, 1)
  const k = clamp(pace, .3, 1) * straight * middle * steady, [deep, long] = ROOM[f.kind] || ROOM.vertical; return { deep: base * deep * k, long: base * long * k, pace, straight }
}
// What happens for leaving `e` metres too far off (minus: too close).
export function judge(f, e, m) {
  if (e >= -m.deep && e <= m.long) { const t = e < 0 ? -e / m.deep : e / m.long; return { clear: true, touch: t > .86, perfect: t < .3, e } }
  if (e < -m.deep * 2.1) return { stop: true, e }
  if (e > m.long * 2 && f.h >= 1.2) return { fall: true, e, down: true, trail: 'fore', part: 'front' }
  const deep = e < 0; return { down: true, e, trail: deep ? 'fore' : f.spread > .5 ? 'hind' : 'hind', part: deep ? 'front' : f.spread > .5 ? 'back' : 'top' }
}

/* ---------- the horse ---------- */
export class Horse {
  // world: { ground(x, z), blocks(x, z, r, out), surface(x, z) }
  constructor(world = {}) {
    this.world = { ground: () => 0, blocks: null, surface: () => 'sand', ...world }; this.stride = (v, g) => g < 1.5 ? .9 + .52 * v : g < 2.5 ? 1.35 + .37 * v : 1.75 + .32 * v
    this.s = { x: 0, z: 0, y: 0, heading: 0, speed: 0, turn: 0, gait: 0, phase: 0, lead: 1, collect: 0, near: null, air: null, landed: 99, trail: null, refuse: 0, fall: 0, length: 3.6, look: { yaw: 0, pitch: 0 }, idle: 0, pat: 0, wave: 0, ground: (x, z) => this.world.ground(x, z) }
    this.in = { steer: 0, pace: 0, gait: 0 }; this.asked = -1; this.free = false; this.targets = []; this.on = () => { }; this.time = 0; this.left = 0; this.jump = null; this.stopping = null; this.falling = null; this.presented = null; this.help = .5; this.pilot = null; this.fit = 1; this.toGo = null; this.veer = this.veered = 0; this.extra = 1 // extra: how much faster than usual it goes when you're only riding about. Whoever is chasing in a game gets a little more
  }
  put(p, speed = 0) { const s = this.s; Object.assign(s, { x: p.x, z: p.z, heading: p.heading, speed, turn: 0, air: null, near: null, landed: 99, refuse: 0, fall: 0, trail: null, idle: 0 }); s.gait = gaitOf(speed); s.y = this.world.ground(s.x, s.z); this.jump = this.stopping = this.falling = this.presented = null; this.asked = -1; this.in.steer = this.in.pace = 0 }
  ask() { this.asked = this.time } // the tap
  unask() { const j = this.jump; this.asked = -1; if (j && j.t < 0 && !j.r?.unasked) { this.jump = null; this.s.near = null; this.on('unasked') } } // it was the start of a slide, not a tap, and its feet haven't left the ground
  get busy() { return !!(this.jump || this.stopping || this.falling) }

  step(dt) { this.left += Math.min(dt, .1); while (this.left >= STEP) { this.left -= STEP; this.time += STEP; this.tick(STEP) } }
  tick(dt) {
    const s = this.s, i = this.in; if (this.pilot) this.pilot(this)
    s.landed += dt; if (this.jump) return this.fly(dt)
    if (this.falling) { const f = this.falling; f.t += dt; s.fall = clamp(f.t / 2.6, 0, 1); s.speed = Math.max(0, s.speed - (f.t < 1.1 ? .8 : 3.4) * dt); s.gait = gaitOf(s.speed); this.move(dt); if (f.t > 2.6 && !f.done) { f.done = true; this.on('fallen') } return }
    if (this.stopping) { const q = this.stopping; q.t += dt; s.refuse = clamp(q.t / .5, 0, 1) * (q.t > 1.5 ? clamp(1 - (q.t - 1.5) / .5, 0, 1) : 1); s.speed = Math.max(0, s.speed - q.slow * dt); s.gait = gaitOf(s.speed); s.turn *= 1 - ease(.12, dt); this.move(dt); if (q.t > 1.9 && !q.done) { q.done = true; s.refuse = 0; this.on('stopped'); if (this.stopping === q) this.stopping = null } return }
    // speed
    let want; if (this.free) want = GAITS[clamp(Math.round(i.gait), 0, 4)].v * this.extra; else want = i.pace >= 0 ? lerp(PACE.easy, PACE.fast, i.pace) : lerp(PACE.easy, PACE.slow, -i.pace)
    if (this.free && this.world.surface(s.x, s.z) === 'water') want = Math.min(want, 4.4)
    const rate = want > s.speed ? (this.free ? 2.7 : 2.6) : 3.6; s.speed += clamp(want - s.speed, -rate * dt, rate * dt); s.collect += (clamp(this.free ? 0 : -i.pace * .9, -1, 1) - s.collect) * ease(.35, dt)
    s.gait += clamp(gaitOf(want > s.speed + .2 ? Math.min(want, s.speed + .9) : s.speed) - s.gait, -3 * dt, 3 * dt)
    // turning
    const v = s.speed, most = v < .3 ? 1.1 : Math.min(v / (v < 2 ? 1.6 : lerp(2.6, 4.3, (v - 2) / 3.5)), 6.3 / Math.max(v, 1)); let to = clamp(i.steer, -1, 1) * most
    const near = this.nearest(); if (near && this.help) to += this.guide(near, most) * this.help
    s.turn += (clamp(to, -most * 1.05, most * 1.05) - s.turn) * ease(.13, dt); s.idle = v < .05 && Math.abs(s.turn) < .05 ? s.idle + dt : 0
    this.move(dt); this.approach(near, dt)
  }
  move(dt) {
    const s = this.s, v = s.speed; s.heading = wrap(s.heading + s.turn * dt); s.x += Math.sin(s.heading) * v * dt; s.z += Math.cos(s.heading) * v * dt
    // Up against a wall or a rail it turns along it, and keeps turning the same way until it's clear, so a corner can't trap it
    if (this.world.blocks && !this.jump && this.world.blocks(s.x, s.z, .55, this.spare ||= {})) { this.veered = .7; const o = this.spare, nx = o.x - s.x, nz = o.z - s.z, d = Math.hypot(nx, nz) || 1; s.x = o.x; s.z = o.z; const into = -(Math.sin(s.heading) * nx + Math.cos(s.heading) * nz) / d; if (into > 0) { s.speed *= 1 - Math.min(.9, into * 3.5 * dt); if (Math.abs(this.in.steer) > .25) this.veer = Math.sign(this.in.steer); this.veer ||= Math.sign(Math.cos(s.heading) * nx - Math.sin(s.heading) * nz) || 1; s.heading = wrap(s.heading + this.veer * into * 2.4 * dt); if (into > .8 && s.speed < 1) this.on('blocked') } } else if (this.veer && (this.veered -= dt) < 0) this.veer = 0
    s.y += (this.world.ground(s.x, s.z) - s.y) * ease(.045, dt)
    const g = s.gait, before = s.phase; s.length = Math.max(.4, this.stride(Math.abs(v), g)) * this.fit; s.phase = (s.phase + v * dt / s.length) % 1; if (s.phase < before && g > 2.5 && Math.abs(s.turn) > .22) s.lead = Math.sign(s.turn)
  }

  /* ---------- meeting a fence ---------- */
  // Where the horse is as the fence sees it: how far still to go, how far off the middle, and how crooked.
  view(f) { const s = this.s, si = Math.sin(f.heading), co = Math.cos(f.heading), dx = s.x - f.x, dz = s.z - f.z, back = f.both && (dx * si + dz * co) > 0, k = back ? -1 : 1, deep = back ? f.spread : 0; return { f, to: -(dx * si + dz * co) * k + (back ? -deep * 0 : 0) - deep, off: (dx * co - dz * si) * k, angle: wrap(s.heading - f.heading - (back ? Math.PI : 0)), back } }
  nearest() { let best = null; for (const f of this.targets) { const w = this.view(f); if (w.to > -.6 && w.to < 26 && Math.abs(w.off) < 5 && Math.abs(w.angle) < 1.25 && (!best || w.to + Math.abs(w.off) * 2 < best.to + Math.abs(best.off) * 2)) best = w } return best }
  // A schooled horse looks for the middle of the fence in the last few strides.
  guide(w, most) { if (w.to > 13 || w.to < .3 || Math.abs(w.angle) > .75 || Math.abs(w.off) > 2.8) return 0; const aim = -Math.atan2(w.off, Math.max(3.5, w.to * .75)), k = clamp((13 - w.to) / 6, 0, 1); return clamp((aim - w.angle) * 2.6, -1, 1) * most * k }
  approach(w, dt) {
    const s = this.s, i = this.in; s.near = null; this.toGo = null; if (!w) { this.fit += (1 - this.fit) * ease(.3, dt); this.presented = null; if (this.free && this.asked > this.time - .05 && s.speed > 2.4) this.go(null, null, false); return }
    const { f } = w, v = Math.max(s.speed, .1), how = leap(f, v), far = w.to / Math.max(.35, Math.cos(w.angle)), half = f.width / 2 - .12
    if (w.to < 8 && Math.abs(w.off) < 3 && Math.abs(w.angle) < 1.05 && v > 2.2) this.presented = f
    const e = far - how.spot - v * ASK; if (far < how.spot + v * .55 && Math.abs(w.off) <= half && Math.abs(w.angle) <= 1) s.near = clamp((far - how.spot) / v, 0, .5)
    this.count(e, dt)
    if (w.to < .1) { // past it without jumping
      if (this.presented === f && !this.free) { this.presented = null; this.on('runout', f); this.halt(3.2) } else this.presented = null; return
    }
    if (Math.abs(w.off) > half || Math.abs(w.angle) > (this.free ? 1.25 : 1)) { if (!this.free && w.to < 1.1 && Math.abs(w.off) < half + .5 && v > .5) this.refuse(f, w); return }
    const m = margin(f, { v, angle: w.angle, off: w.off, turning: s.turn }), tapped = this.asked >= 0 && this.time - this.asked < .02; if (tapped) this.asked = -1
    if (this.free) { if (v > .4 && ((tapped && e < 1.4) || e <= 0)) this.go(f, how, { clear: true, e: 0, touch: false, easy: true }, w); return } // riding about, it hops over whatever is in the way, even from a walk
    if (tapped) { if (e > m.long * 2 + (f.h >= 1.2 ? .85 : 0)) this.on('early', { f, e }); else { const r = { ...judge(f, e, m), m }; r.stop ? this.refuse(f, w, r) : this.go(f, how, r, w); return } }
    // Nobody asked, so it waits, gets in close, and goes when it has to. Fine over a small one.
    const wait = m.deep * lerp(.5, 1.3, ((f.kind === 'water' ? 1.05 + (f.spread - 2.7) * .3 : f.h) - .85) / .42); if (e <= -wait) { const r = { ...judge(f, e, m), m }; r.stop || m.pace < .5 ? this.refuse(f, w, r) : this.go(f, how, { ...r, unasked: true }, w) }
  }
  // A good horse stretches or shortens its last few strides so that the first hind foot of a stride lands just where it should push off.
  // That puts the right moment to tap on the beat of the hooves, and `toGo` is how many strides are left until then.
  count(d, dt) {
    const s = this.s, own = Math.max(.4, this.stride(s.speed, s.gait)); if (s.gait < 2.6 || d > own * 5) { this.fit += (1 - this.fit) * ease(.3, dt); return }
    if (d > own * .35) { const part = 1 - s.phase, more = Math.max(0, Math.round(d / own - part)), want = clamp(d / (more + part) / own, .84, 1.17); this.fit += (want - this.fit) * ease(.12, dt) } this.toGo = d / (own * this.fit)
  }
  halt(slow) { this.stopping = { t: 0, slow }; this.toGo = this.s.near = null }
  refuse(f, w, r = {}) { const s = this.s; this.presented = null; this.halt(clamp(s.speed * s.speed / 2 / Math.max(.35, w.to - .75), 3, 34)); this.on('refusal', { f, ...r }) }
  go(f, how, r, w) {
    const s = this.s; how ||= { dur: .42, rise: .3, scope: .1 }; this.presented = this.toGo = null; this.asked = -1; this.fit = 1
    this.jump = { t: -ASK, f, r: r || { clear: true, easy: true }, how, w, v: Math.max(s.speed, 3.4), hit: false }; s.trail = r?.trail || null; s.near = ASK; s.rise = how.rise; s.scope = how.scope; this.on('ask', this.jump)
  }
  fly(dt) {
    const s = this.s, j = this.jump, { how, r, f } = j; j.t += dt; if (j.t < 0) { s.near = -j.t; this.move(dt); return }
    if (!s.air) { s.air = { t: 0, dur: how.dur, rise: how.rise * (r.trail ? .9 : 1), tuck: r.clear ? (r.touch ? .72 : 1) : .45, scope: how.scope, h: f?.h, spread: f?.spread, far: f ? this.view(f).to : undefined }; s.near = null; j.x = s.x; j.z = s.z; this.on('off', j) }
    s.air.t = j.t; s.turn += (clamp(this.in.steer, -1, 1) * .35 - s.turn) * ease(.2, dt); s.speed = j.v; s.heading = wrap(s.heading + s.turn * dt); s.x += Math.sin(s.heading) * j.v * dt; s.z += Math.cos(s.heading) * j.v * dt; const y = this.world.ground(s.x, s.z); s.y += (y - s.y) * ease(.09, dt)
    if (f && !j.hit) { const w = this.view(f), plane = r.part === 'back' ? -f.spread : 0, legs = r.trail === 'hind' ? .8 : -.55; if (w.to < plane - legs || w.to < plane - 1.2) { j.hit = true; if (r.down) this.on('down', { f, part: r.part, side: w.off > .25 ? 1 : w.off < -.25 ? -1 : 0, speed: j.v, trail: r.trail }); else if (r.touch) this.on('touch', { f }) } }
    if (j.t >= how.dur) { // landed
      s.air = null; s.landed = 0; s.trail = null; s.phase = .62; s.speed = Math.max(3.4, j.v * (r.down ? .93 : .985)); if (Math.abs(s.turn) > .12) s.lead = Math.sign(s.turn); this.jump = null; this.on('land', j)
      if (r.fall) { this.falling = { t: 0 }; this.on('fall', j) }
    }
  }
}
export const gaitOf = v => v < .08 ? 0 : v < 1.65 ? clamp(v / 1.2, 0, 1) : v < 3.6 ? 1 + clamp((v - 2.1) / .9, 0, 1) : v < 5.4 ? 2 + clamp((v - 4) / .7, 0, 1) : 3 + clamp((v - 8) / 1.6, 0, 1)

/* ---------- riding by itself ---------- */
// Rides to a place and direction along the shortest smooth line. Used by the robot, between rounds, and to bring a horse round again after a refusal.
export function pilotTo(goal, r = 7) {
  let line = null, at = 0, end = null; const p = {}, q = {}
  return h => {
    const s = h.s; if (h.busy) { line = null; return } const v = Math.max(1, s.speed), lag = .14 * v, g = goal(h); if (!g) { h.in.steer = 0; line = null; return }
    if (!line || Math.hypot(g.x - end.x, g.z - end.z) > .4 || Math.abs(wrap(g.heading - end.heading)) > .1) { line = lines({ x: s.x, z: s.z, heading: s.heading }, g, r)[0]; end = { x: g.x, z: g.z, heading: g.heading }; at = 0; if (!line) { h.in.steer = 0; return } }
    at += v * STEP; if (at + lag > line.len) { along(line, line.len, p); ahead(p, at + lag - line.len, p); q.heading = p.heading } else { along(line, at + lag, p); along(line, Math.min(line.len, at + lag + .5), q) }
    const px = s.x + Math.sin(s.heading) * lag, pz = s.z + Math.cos(s.heading) * lag, side = (px - p.x) * Math.cos(p.heading) - (pz - p.z) * Math.sin(p.heading), long = (px - p.x) * Math.sin(p.heading) + (pz - p.z) * Math.cos(p.heading); at += clamp(long, -.5, .5) * .05
    if (Math.abs(side) > 2.2) { line = null; return } const turn = wrap(q.heading - p.heading) / .5 * v + 2.6 * wrap(p.heading - s.heading - s.turn * .07) - .9 * side; h.in.steer = clamp(turn / Math.min(v / 4.3, 6.3 / v), -1, 1)
  }
}

/* ---------- a round in the ring ---------- */
// Follows one rider round the Accumulator: which fence is next, the clock, and the score sheet. Whoever draws the game listens to `on`.
export class Show {
  constructor(horse, course, card = new Card()) { this.h = horse; this.card = card; this.on = () => { }; this.set(course) }
  set(course) { this.h.free = false; this.h.on = (w, d) => this.heard(w, d); this.c = course; this.i = 0; this.state = 'start'; this.clock = 0; this.last = 0; this.round = 0; this.h.targets = []; this.h.put(course.from, 5.2) }
  // Picks a round up again part way through, after the page has been loaded afresh.
  resume(card) { this.card = card; const log = card.log; let n = 0, ms = 0; for (let i = log.length - 1; i >= 0 && log[i][0] !== 'e'; i--) { ms += log[i][1]; if ('cdjk'.includes(log[i][0])) n++ } if (!log.length) return; this.i = n; this.round = ms / 1000; this.clock = this.last = 0; this.state = 'on'; this.aim(); this.h.put(n < ROUND ? this.back() : ahead(this.c.finish, -9, {}), 5) }
  get next() { return this.i < ROUND ? this.c.fences[this.i] : null }
  get time() { return this.card.ms + (this.clock - this.last) * 1000 } // the riding clock for the whole go
  aim() { this.h.targets = this.i >= ROUND ? [] : this.i === ROUND - 1 ? [this.c.fences[9], this.c.joker] : [this.c.fences[this.i]] }
  add(what, over) { const ms = (this.clock - this.last) * 1000; this.last = this.clock; const by = this.card.add(what, ms, over); this.on('score', { what, by, over }); if (this.card.out) this.finish(this.card.out); return by }
  finish(why) { if (this.state === 'over') return; this.state = 'over'; this.h.targets = []; this.on('over', why) }
  step(dt) {
    const h = this.h, s = h.s; h.step(dt); if (this.state === 'start') { const f = this.c.start; if ((s.x - f.x) * Math.sin(f.heading) + (s.z - f.z) * Math.cos(f.heading) > 0) { this.state = 'on'; this.aim(); this.on('start') } return }
    if (this.state !== 'on' || h.falling) return; this.clock += dt; this.round += dt
    if ((this.clock - this.last) * 1000 > NEXT_FENCE) { this.add('t'); return }
    if (this.i === ROUND && !h.busy) { const f = this.c.finish; if ((s.x - f.x) * Math.sin(f.heading) + (s.z - f.z) * Math.cos(f.heading) > 0) { const over = Math.max(0, Math.ceil(this.round - this.c.allowed / 1000)); this.state = 'rest'; this.add('e', over); if (!this.card.out) this.on('round', { over }) } }
  }
  heard(what, d) {
    if (what === 'land' && this.state === 'on' && d.f) { if (d.f !== this.next && !(this.i === ROUND - 1 && d.f === this.c.joker)) return; const j = d.f.joker, r = d.r; if (r.fall) { this.on('land', d); return } this.i++; const by = this.add(r.down ? (j ? 'k' : 'd') : j ? 'j' : 'c'); this.on('land', { ...d, by }); if (this.state === 'on') this.aim(); return }
    if (what === 'fall') { this.add('f'); this.on('fall', d); return }
    if ((what === 'refusal' || what === 'runout') && this.state === 'on') { this.on(what, d); this.add('r'); return }
    if (what === 'stopped' && this.state === 'on') { this.h.targets = []; this.on('again', this.back()); return }
    this.on(what, d)
  }
  // Where to come round to for another go at the same fence: the furthest of these that has a clear run at it.
  back() {
    const f = this.next || this.c.fences[9], w = 2.5, free = m => ![...this.c.fences, this.c.joker].some(g => { if (g === f) return false; const s = Math.sin(g.heading), c = Math.cos(g.heading), x = g.x + s * g.spread / 2, z = g.z + c * g.spread / 2; for (let d = 0; d <= m; d += .5) { const p = ahead(f, -d, {}); if (gap(p.x, p.z, x + c * w, z - s * w, x - c * w, z + s * w) < 1 + g.spread / 2) return true } }); 
    for (const m of [19, 16, 13.5, 11, 9.5]) { const p = ahead(f, -m, {}); if (Math.abs(p.x) < 48 && Math.abs(p.z) < 30 && free(m)) return p } return ahead(f, -9.5, {})
  }
  again() { this.h.put(this.back(), 5); this.aim() }
}
