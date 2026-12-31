// A test pilot: rides a road at a chosen speed with a chosen skill and counts the miles between crashes. For tuning only, not part of the game.
//   node pilot.mjs [road=mock|a406|m62|m25] [mph=80,120,180,249] [skill=careful,good,expert] [p=0,0.5,1|ride] [miles=60] [seed=1]
// p is how far through the ride to pretend to be all the way along. p=ride rides the road from start to finish as a player would.
import { Drivers, MPH, RIGHT, random } from '../../single-player/eastbound/drivers.js'
export { MockRoad } from './mock-road.mjs'
const HALF = .36, NOSE = 1, clamp = (x, a, b) => Math.max(a, Math.min(b, x))

// The skills are set from what a person can do on a phone, not from what a computer can.
// react: seconds between something happening and doing something about it. look: how many seconds ahead they plan, and far: how many metres ahead they can make anything out
//   (200 m away a car is about 3 dots wide on a phone). eyes: how wrong they are about where across the road something is, in metres for each metre away (a dot is .0032).
// steer: metres a second sideways at most. shake: how far off the line they meant they really are, in metres (a lane is about 73 dots of thumb travel).
// lapse: how often a minute they look away or just miss something, for about half a second. berth: how much room they like to leave.
export const SKILLS = {
  careful: { react: .48, look: 3, far: 150, eyes: .0050, steer: 4.5, shake: .16, lapse: 2, berth: .8 },
  good: { react: .38, look: 3.2, far: 190, eyes: .0038, steer: 5.8, shake: .12, lapse: 1.2, berth: .65 },
  expert: { react: .28, look: 3.8, far: 260, eyes: .0025, steer: 7, shake: .075, lapse: .5, berth: .5 },
  perfect: { react: .03, look: 9, far: 1000, eyes: 0, steer: 7, shake: 0, lapse: 0, berth: .45 } // to find places with no way through
}
const DT = 1 / 60, STEP = .2, SLICE = .15, W = 150, FROM = -22
const at = (o, t) => { const m = o.to - o.x, g = Math.max(0, t - o.wait) * o.rate; return Math.abs(m) <= g ? o.to : o.x + Math.sign(m) * g } // where across the road they will be in t seconds

export class Pilot {
  constructor(skill, seed) { this.k = typeof skill === 'string' ? SKILLS[skill] : skill; this.rand = random(seed); this.seen = []; this.off = 0; this.away = 0; this.cost = new Float64Array(W); this.next = new Float64Array(W); this.how = Array.from({ length: 80 }, () => new Int8Array(W)); this.hard = new Float32Array(W); this.plan = new Float32Array(80); this.old = new Float32Array(80); this.keep = new Float32Array(80); this.oldAt = -9; this.wrong = new Map() }
  start(s, v) { Object.assign(this, { s, x: 1.8, u: 0, a: 0, v, set: v, aim: 1.8, brake: 0, t: 0, think: 0, look: 0, live: true, oldAt: -9, away: 0, off: 0, trouble: 99 }); this.seen.length = 0; this.wrong.clear() }

  // What the eyes take in: where everyone is, how they are moving, and their lights.
  glance(traffic) {
    const K = this.k, out = [], far = Math.min(K.far, 30 + K.look * Math.max(this.v, 20)); for (const c of traffic.all) { const d = c.s - this.s; if (d < -c.long / 2 - 3 || d > far) continue; const e = this.wrong.get(c.id) || [0, 0], r = this.rand; e[0] += -e[0] * .1 + (r() + r() + r() - 1.5) * .87; e[1] += -e[1] * .05 + (r() + r() + r() - 1.5) * .6; this.wrong.set(c.id, e) // each guess drifts about, and gets better as they come closer
      out.push({ s: c.s + e[1] * Math.max(0, d) * K.eyes * 12, x: c.x + e[0] * Math.max(0, d) * K.eyes, u: c.tow ? c.tow.u : c.u, v: c.v, ind: c.ind, brake: c.brake && c.acc < -1, h: c.wide / 2 + HALF, r: c.long / 2 + NOSE }) }
    for (const c of traffic.other) { const d = c.s - this.s; if (d > -8 && d < far * 1.4 && traffic.view.paint[traffic.view.i(c.s)]) out.push({ s: c.s, x: c.x, u: 0, v: -c.v, ind: 0, brake: false, h: c.wide / 2 + HALF, r: c.long / 2 + NOSE }) } // coming the other way, with only paint between
    this.seen.push({ t: this.t, out }); while (this.seen.length > 2 && this.seen[1].t <= this.t - this.k.react) this.seen.shift()
  }
  // Pick a line: the cheapest way through what was seen a moment ago, carried forward to now. Hold the speed if they can, ease off if that is clearly better.
  choose(traffic, road) {
    const shot = this.seen[0]; if (!shot) return; const lag = this.t - shot.t, lw = road.at(this.s).lw, list = this.list = []
    for (const o of shot.out) {
      const v = o.v < 0 ? o.v : Math.max(0, o.v - (o.brake ? 2.5 : 0)), it = { d: o.s + (o.v + v) / 2 * lag - this.s, v, h: o.h, r: o.r, x: o.x, to: o.x, wait: 0, sure: 1, rate: 1 }, moving = Math.abs(o.u) > .22
      if (moving || o.ind) { // heading for the next lane, or signalling that they are about to
        const side = moving ? Math.sign(o.u) : o.ind, k = (RIGHT - o.x) / lw - .5, goal = RIGHT - lw * ((side < 0 ? Math.ceil(k + .12) : Math.floor(k - .12)) + .5)
        if (moving) { it.x += o.u * lag; it.to = goal; it.rate = Math.max(Math.abs(o.u), 1.1) } else list.push({ ...it, to: goal, wait: .4, sure: .3, rate: 1.2 })
      }
      list.push(it)
    }
    const hold = this.line(traffic, road, 0); let brake = 0; if (hold > 45) { this.keep.set(this.plan); const ease = this.line(traffic, road, 8); if (ease < hold - 30) brake = 1; else this.plan.set(this.keep) }
    this.old.set(this.plan); this.oldAt = this.t; this.cost_ = hold
    // when to start moving: as soon as the bike can swing that way without touching anyone on the way
    const K = this.k, swing = to => { let q = this.x, u = this.u, a = this.a; const most = Math.min(K.steer * 1.08, clamp(this.v * .28, 3, 13)); for (let k = 1; k <= 24; k++) { const w = clamp(64 * (to - q) - 14.7 * u, -40, 40); a += (w - a) * .52; u = clamp(u + a * .02, -most, most); q += u * .02; const t = k * .02; for (const o of list) { if (o.sure < 1 || Math.abs(o.d - (this.v - o.v) * t) > o.r + .4) continue; if (Math.abs(q - at(o, t)) < o.h + .02) return t } } return 9 }
    let first = 0; for (const to of [this.plan[2], this.plan[1], this.plan[0], this.x, this.x - .5, this.x + .5, this.x - 1.2, this.x + 1.2]) { const q = swing(to); if (q > first + .01) { first = q; this.aim = to } if (q > 8) break }
    this.trouble = first; this.brake = brake || first < 8 ? 1 : 0
  }
  // The cheapest line from here, looking a few seconds ahead a slice at a time, either at a steady speed or slowing down. Leaves it in this.plan and returns what it costs.
  line(traffic, road, slow) {
    const K = this.k, list = this.list, N = Math.min(79, Math.round(K.look / SLICE)), cost = this.cost, next = this.next, hard = this.hard, jump = Math.max(1, Math.round(K.steer * SLICE / STEP)), cell = x => (x - FROM) / STEP, gone = t => { const q = Math.min(t, 1.2); return this.v * t - slow * (q * q / 2 + q * (t - q)) }
    cost.fill(1e9); const x0 = clamp(Math.round(cell(this.x + this.u * .1)), 1, W - 2); cost[x0] = 0
    for (let j = 0; j < N; j++) {
      const t = j * SLICE, g0 = gone(t), g1 = gone(t + SLICE), w = road.at(this.s + g0), lo = w.left + .1, paint = w.gap < 1.5, hi = paint ? w.right + w.gap + w.lw * .75 : w.right + .1; hard.fill(0) // over the edge lines the bike is slowed down, so stay inside them
      for (let x = 0; x < W; x++) { const X = FROM + x * STEP; if (X < lo) hard[x] += 25 + (lo - X) * 60; else if (X > hi) hard[x] += 25 + (X - hi) * 90; else if (paint && X > w.right + .1) hard[x] += (X - w.right) * (w.lanes < 2 ? 3 : 14) }
      for (const e of traffic.events) if (e.kind === 'works') { const s = this.s + g0; if (s > e.s0 && s < e.s1) for (let x = 0; x < W; x++) { const X = FROM + x * STEP; if (e.lane ? X < e.x + .5 : X > e.x - .5) hard[x] += 30 } }
      for (const o of list) {
        const d0 = o.d + o.v * t - g0, d1 = o.d + o.v * (t + SLICE) - g1, near = Math.min(d0, d1), far = Math.max(d0, d1)
        if (near > o.r + .5 + Math.max(0, this.v - o.v) * .13 || far < -o.r - .5) { // (a bit early, because the bike follows the plan a moment late)
          // not alongside yet: being lined up behind someone gets less comfortable the closer they are
          if (near > 0 && o.sure === 1) { const time = near / Math.max(1, this.v - o.v); if (time < 2.2 && this.v > o.v + 1) { const c = at(o, t + time), a = Math.max(0, Math.ceil(cell(c - o.h - .1))), b = Math.min(W - 1, Math.floor(cell(c + o.h + .1))); for (let x = a; x <= b; x++) hard[x] += .9 * (1 - time / 2.2) } } continue
        }
        const a = at(o, t), b = at(o, t + SLICE), L = Math.min(a, b) - o.h, R = Math.max(a, b) + o.h, p0 = Math.max(0, Math.floor(cell(L - K.berth))), p1 = Math.min(W - 1, Math.ceil(cell(R + K.berth)))
        for (let x = p0; x <= p1; x++) { const X = FROM + x * STEP, gap = X < L ? L - X : X > R ? X - R : -Math.min(X - L, R - X); hard[x] += gap < .04 ? (900 - 60 * t) * o.sure * (gap < -.1 ? 1 : .6) : 9 * (1 - gap / K.berth) ** 2 * o.sure }
      }
      // stick to the line already chosen unless another is clearly better
      const k = (this.t - this.oldAt) / SLICE + j, k0 = Math.floor(k); if (k0 < N - 1) { const X = this.old[k0] + (this.old[k0 + 1] - this.old[k0]) * (k - k0); for (let x = 0; x < W; x++) hard[x] += Math.min(1.2, Math.abs(FROM + x * STEP - X)) * 1.3 }
      const reach = j === 0 ? 1 : j === 1 ? Math.ceil(jump * .7) : jump, swing_ = .1 * (7 / K.steer) ** 2; next.fill(1e9); const how = this.how[j] // darting across is a last resort, and a bike takes a moment to start moving across
      for (let x = 1; x < W - 1; x++) { const c0 = cost[x]; if (c0 > 9e8) continue; for (let d = -reach; d <= reach; d++) { const y = x + d; if (y < 1 || y > W - 2) continue; const c = c0 + hard[y] + Math.abs(d) * STEP * .9 + d * d * swing_; if (c < next[y]) { next[y] = c; how[y] = d } } }
      cost.set(next)
    }
    let best = x0; for (let x = 0; x < W; x++) if (cost[x] < cost[best]) best = x
    let x = best; for (let j = N - 1; j >= 0; j--) { this.plan[j] = FROM + x * STEP; x -= this.how[j][x] } return cost[best] + slow * 1.5
  }
  step(dt, traffic, road) {
    this.t += dt; const K = this.k, r = this.rand
    if ((this.look -= dt) < 0) { this.look = .05; if (this.t > this.away) { if (r() < K.lapse / 60 * .05) this.away = this.t + .3 + r() * .5; else this.glance(traffic) } }
    if ((this.think -= dt) < 0) { this.think = .1; this.choose(traffic, road); this.off += -this.off * .25 + (r() + r() + r() - 1.5) * K.shake * 1.32 }
    const most = Math.min(this.set, road.quickest ? road.quickest(this.s + this.v * .25) : 999), can = Math.min(9.7, 238e3 / (302 * Math.max(this.v, 8))) - .6125 * .27 * this.v ** 2 / 302 - .14
    let acc = this.brake ? -9 : this.v < most ? Math.min(can, (most - this.v) * 1.5) : Math.max(-8, (most - this.v) * 1.5); this.v = Math.max(this.brake ? 4 : 9, this.v + acc * dt)
    const aim = this.aim + this.off, quick = Math.min(K.steer * 1.08, clamp(this.v * .28, 3, 13)); let a = clamp(64 * (aim - this.x) - 14.7 * this.u, -40, 40); this.a += (a - this.a) * Math.min(1, dt * 26); this.u = clamp(this.u + this.a * dt, -quick, quick); this.x += this.u * dt; this.s += this.v * dt
  }
  // The game's own rule for what counts as a crash.
  hit(traffic) {
    for (const c of traffic.all) { const ds = c.s - this.s; if (Math.abs(ds) >= c.long / 2 + NOSE) continue; const dx = c.x - this.x, gap = Math.abs(dx) - c.wide / 2 - HALF; if (gap < -.13) return c; if (gap < 0 && !c.clip) { c.clip = true; this.u = -Math.sign(dx) * 3; this.v *= .92; this.touches = (this.touches || 0) + 1 } }
    if (this.x > 5.475 + .4) for (const c of traffic.other) if (Math.abs(c.s - this.s) < c.long / 2 + NOSE + .4 && Math.abs(c.x - this.x) - c.wide / 2 - HALF < -.1) return c
    return null
  }
}

// Ride and count. p: a number to stay at one difficulty, or null to follow the road from start to finish.
export function ride({ road, mph = 120, skill = 'good', seed = 1, from = 0, to = road.length - 100, miles = Infinity, p = null, events = true, horn = 0, onCrash = null, make = null }) {
  const t = make ? make() : new Drivers(); t.road = road; t.seed(seed); t.reset(from); const me = new Pilot(skill, seed * 7 + 1), v = mph * MPH; me.start(from, v); me.touches = 0
  let ridden = 0, crashes = 0, clock = 0, ms = 0, steps = 0, peak = 0, veh = 0, slow = 0, beep = 0; const where = []
  while (ridden < miles * 1609.34 && (miles < Infinity || me.s < to)) {
    if (me.s > to) { me.start(from, v); t.reset(from) }
    const was = me.s; me.step(DT, t, road); clock += DT; ridden += me.s - was; if (events) t.plan(me.s, p ?? undefined); if (horn && (beep -= DT) < 0) { beep = horn; t.signal('flash', me) }
    const a = performance.now(); t.step(DT, me, p ?? undefined); const b = performance.now() - a; ms += b; if (b > peak && steps > 600) peak = b; steps++; veh += t.all.length; if (me.v < v * .9) slow++
    const c = me.hit(t); if (c) { crashes++; const w = { s: me.s, x: me.x, v: me.v, c, t, me }; where.push({ s: Math.round(me.s), type: c.type, lane: c.lane, go: c.go, moving: c.tx != null || Math.abs(c.u) > .25, still: c.still, v: c.v }); if (onCrash) onCrash(w); const s = me.s + 30; me.start(s, v); t.reset(s) }
  }
  return { miles: ridden / 1609.34, crashes, touches: me.touches, mbc: ridden / 1609.34 / Math.max(crashes, .5), mean: ridden / clock / MPH, ms: ms / steps, peak, vehicles: veh / steps, slow: slow / steps, where }
}

export async function road(name) {
  if (name === 'mock') { const { MockRoad } = await import('./mock-road.mjs'); return new MockRoad(60000) }
  const { readRoad } = await import('./read-road.mjs'); return readRoad(name)
}

if (process.argv[1] && process.argv[1].endsWith('pilot.mjs')) {
  const o = Object.fromEntries(process.argv.slice(2).map(a => a.split('='))), R = await road(o.road || 'mock'), miles = +(o.miles || 60)
  for (const skill of (o.skill || 'careful,good,expert').split(',')) for (const p of (o.p || '0,0.5,1').split(',')) {
    const row = []; for (const mph of (o.mph || '80,120,180,249').split(',').map(Number)) {
      const whole = p === 'ride', runs = whole ? Math.max(1, Math.round(miles / (R.length / 1609.34))) : 1; let m = 0, n = 0, ms = 0, peak = 0, mean = 0, clean = 0, veh = 0; for (let i = 0; i < runs; i++) { const r = ride({ road: R, mph, skill, seed: +(o.seed || 1) + i * 101, miles: whole ? Infinity : miles, p: whole ? null : +p }); m += r.miles; n += r.crashes; ms = r.ms; peak = Math.max(peak, r.peak); mean += r.mean / runs; veh += r.vehicles / runs; if (!r.crashes) clean++ }
      row.push(`${mph}: ${n ? (m / n).toFixed(1) : '>' + m.toFixed(0)} mi/crash (${n} in ${m.toFixed(0)}, mean ${mean.toFixed(0)}, ${veh.toFixed(0)} veh, ${ms.toFixed(3)} ms${whole ? `, ${clean}/${runs} clean` : ''})`)
    } console.log(`${skill.padEnd(8)} p=${p.padEnd(4)} ${row.join('  ')}`)
  }
}
