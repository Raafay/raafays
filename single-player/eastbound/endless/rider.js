// How the bike rides, what counts as a crash and how points are won. Nothing is drawn in here.
import { MPH } from './traffic.js'
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const EDGE_L = -8.25, EDGE_R = 6.35, HALF = .36, NOSE = 1.0
const TOPS = [62, 88, 114, 140, 165, 196], RED = 13600                       // mph at the red line in each gear

// How fast the bike wants to go. Quick from the start, and quicker at every junction.
export const cruise = level => 112 + 76 * (1 - Math.exp(-level / 6))

export class Rider {
  constructor() { this.reset(60) }
  reset(s) {
    Object.assign(this, { s, x: 0, u: 0, a: 0, v: 26, t: 0, aim: 0, brake: 0, lean: 0, bend: 0, level: 0, points: 0, times: 1, left: 0, top: 0, from: s, passes: 0, gear: 2, rpm: 7000, cut: 0, wobble: 0, buffet: 0, off: 0, live: true, down: 0, shoulder: false, last: null, news: [] })
  }
  tell(kind, o = {}) { this.news.push({ kind, ...o }) }

  // One small step of time. `aim` is where across the road the rider wants to be, `brake` runs from 0 to 1.
  step(dt, route, traffic) {
    this.t += dt
    if (this.down) return this.fall(dt)
    const works = traffic.events.find(e => e.kind === 'works' && this.s > e.s0 + 104 && this.s < e.s1 && (e.lane === 2 ? this.x > 2.3 : this.x < -2.3)), shoulder = this.x < -5.30, strip = this.x > 5.30
    this.shoulder = shoulder || strip; const out = shoulder || strip || works; this.off = out ? this.off + dt : 0; if (out && this.off > .5 && this.off - dt <= .5) this.tell('off', { why: works ? 'works' : 'shoulder' })
    // speed looks after itself unless the brake is on
    let want = cruise(this.level) * MPH; if (this.off > .35) want = Math.min(want, 60 * MPH)
    const pull = 9.4 * Math.max(0, 1 - Math.pow(this.v / 91, 1.25)); let acc
    if (this.brake > .04) acc = this.v > 48 * MPH ? -10.5 * this.brake : 0
    else if (this.v < want) acc = Math.min(pull, (want - this.v) * 1.6 + .15) * (this.cut > 0 ? .2 : 1); else acc = -Math.min(5.5, (this.v - want) * .9)
    this.push = acc; this.v = Math.max(12, this.v + acc * dt)
    // steering: a quick flick over and back, with less of it to give at low speed
    const aim = clamp(this.aim, EDGE_L, EDGE_R), w = 8, most = clamp(this.v * .28, 5, 13)
    let a = clamp(w * w * (aim - this.x) - 2 * w * .92 * this.u, -40, 40); if (this.wobble > 0) a += Math.sin(this.t * 24) * 7 * this.wobble
    this.a += (a - this.a) * Math.min(1, dt * 26); this.u = clamp(this.u + this.a * dt, -most, most); this.x += this.u * dt
    if (this.x < EDGE_L) { this.x = EDGE_L; if (this.u < -1.5) this.scrape(); this.u = Math.max(0, this.u) } if (this.x > EDGE_R) { this.x = EDGE_R; if (this.u > 1.5) this.scrape(); this.u = Math.min(0, this.u) }
    this.s += this.v * dt; this.wobble = Math.max(0, this.wobble - dt * 1.5); this.top = Math.max(this.top, this.v)
    // leaning: into the bend, and into every change of line
    this.bend += (Math.atan(this.v * this.v * route.now.bend / 9.81) * .8 - this.bend) * Math.min(1, dt * 3)
    const lean = clamp(this.u * .058 + this.a * .0095, -.70, .70) + this.bend + Math.sin(this.t * 24) * .10 * this.wobble; this.lean += (clamp(lean, -.86, .86) - this.lean) * Math.min(1, dt * 11)
    this.gears(dt)
    // points: the faster the better, and nothing for hiding at the side
    const st = route.stageAt(this.s); if (st.n > this.level) { this.level = st.n; this.tell('junction', { stage: st }) }
    if (this.off < .35) this.points += this.v * dt * (this.v / MPH / 70)
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) { this.times = 1; this.left = 0 } }
    this.others(traffic, dt)
  }
  gears(dt) {
    const mph = this.v / MPH, at = g => mph / TOPS[g - 1] * RED; this.cut = Math.max(0, this.cut - dt); let want = at(this.gear)
    if (want > 12300 && this.gear < 6 && this.brake < .1) { this.gear++; this.cut = .075; this.tell('shift') } else if (this.gear > 1 && at(this.gear - 1) < (this.push > 3.5 ? 10600 : 8000)) { this.gear--; this.tell('drop') }
    want = Math.max(at(this.gear), 2500); this.rpm += (want - this.rpm) * Math.min(1, dt * 22)
  }
  scrape() { this.wobble = Math.min(1, this.wobble + .5); this.v *= .90; this.times = 1; this.left = 0; this.tell('scrape', { side: Math.sign(this.x) }) }

  others(traffic, dt) {
    let buffet = 0
    for (const c of traffic.all) {
      const ds = c.s - this.s, reach = c.long / 2 + NOSE; if (ds > reach + 30 || ds < -reach - 25) continue
      const dx = c.x - this.x, gap = Math.abs(dx) - c.wide / 2 - HALF, along = Math.abs(ds) < reach
      if (along) {
        if (gap < -.13) return this.crash(c, ds)
        if (gap < 0 && !c.clip) { c.clip = true; this.u = -Math.sign(dx) * 3; this.wobble = 1; this.v *= .92; this.times = 1; this.left = 0; this.tell('clip', { side: Math.sign(dx) }) }
        if (!c.near || gap < c.near) c.near = gap
        if (c.tall > 2.8 && gap < 2.2) buffet = Math.max(buffet, 1 - gap / 2.2)
      }
      if (!c.whoosh && ds < reach + this.v * .06) { c.whoosh = true; if (Math.abs(dx) < 6) this.tell('pass', { side: Math.sign(dx), big: c.tall > 2.8, rush: clamp((this.v - c.v) / 30, .15, 1.4) * clamp(1.5 - gap / 4, .15, 1.3) }) }
      if (!c.passed && ds < -reach) { c.passed = true; if (this.v > c.v + 2.5) this.gone(c, Math.sign(dx)) }
    }
    for (const k of traffic.cones) if (!k.hit && Math.abs(k.s - this.s) < .9 && Math.abs(k.x - this.x) < .46) { k.hit = Math.sign(k.x - this.x) * .9 || .9; this.v *= .95; this.wobble = Math.min(1, this.wobble + .4); this.times = 1; this.left = 0; this.tell('cone') }
    this.buffet += (buffet - this.buffet) * Math.min(1, dt * 14)
  }
  // Just overtaken something. The closer it was, the better.
  gone(c, side) {
    if (c.clip || this.off > .35 || c.near > .85 || (c.still && c.lane < 0)) return
    const two = this.last && this.last.side !== side && this.t - this.last.t < .42; this.last = { side, t: this.t }; if (c.near > .48 && !two) return
    this.passes++; const won = (two ? 150 : 60) * this.times; this.points += won; this.tell('near', { won, two }); this.times = Math.min(5, this.times + 1); this.left = 4
    if (c.near < .3 && Math.random() < .3) this.tell('horn', { side, big: c.tall > 2.8 })
  }
  crash(c, ds) { this.live = false; this.down = 1e-4; this.spill = { v: this.v, side: Math.sign(this.x - c.x) || 1, ds }; this.v *= .55; this.tell('crash', { car: c }) }
  // After the crash the camera tumbles along the road and comes to rest.
  fall(dt) { this.down += dt; this.v = Math.max(0, this.v - (this.v * 1.9 + 3) * dt); this.s += this.v * dt; this.x = clamp(this.x + this.spill.side * 1.3 * dt * Math.min(1, this.v / 8), EDGE_L, EDGE_R); this.rpm = Math.max(0, this.rpm - 9000 * dt); this.buffet = 0 }
}

// Picks a line through the traffic. Rides behind the start screen, and tests how hard the game is.
export function pilot(me, traffic, o = {}) {
  const look = o.look || 3.2, margin = o.margin ?? .16, near = []; let best = me.aim, top = -1e9, room = 9, fast = 0
  for (const c of traffic.all) {
    const ds = c.s - me.s, reach = c.long / 2 + NOSE; if (ds < -reach || ds > 420) continue
    const close = Math.max(me.v - c.v, .5), t0 = Math.max(0, ds - reach) / close, t1 = (ds + reach) / close; if (t0 > look) continue
    const to = c.tx ?? (c.ind ? c.x + c.ind * 3.65 : c.x), at = t => c.x + Math.sign(to - c.x) * Math.min(Math.abs(to - c.x), Math.max(0, t - (c.tx == null ? c.wait : 0)) * 1.55), a = at(t0), b = at(Math.min(t1, t0 + 2))
    near.push({ lo: Math.min(a, b) - c.wide / 2 - HALF, hi: Math.max(a, b) + c.wide / 2 + HALF, t0, t1, now: c.x, close })
  }
  for (const e of traffic.events) if (e.kind === 'works' && me.s < e.s1 && e.s0 - me.s < look * me.v) near.push({ lo: e.lane === 2 ? 1.7 : -9, hi: e.lane === 2 ? 9 : -1.7, t0: Math.max(0, e.s0 - me.s) / me.v, t1: 9, now: e.lane === 2 ? 5 : -5, close: 20 })
  for (let x = -4.75; x < 4.8; x += .25) {
    let clear = look, wide = .7, close = 0
    for (const q of near) {
      const g = x < q.lo ? q.lo - x : x > q.hi ? x - q.hi : -1; if (g < margin) { const t = q.t0 + (g > 0 ? g * 2 : 0); if (t < clear) { clear = t; close = q.close } } else if (q.t0 < 2) wide = Math.min(wide, g)
      const cross = (q.now - me.x) * (q.now - x) < 0 || (g < 0 && Math.abs(x - me.x) > .3), need = Math.abs(x - me.x) / 7 + .18; if (cross && q.t0 < need && q.t1 > 0) clear = Math.min(clear, q.t0 * .8)
    }
    const score = clear * 3 + wide * (o.brave ? -.5 : 1.4) - Math.abs(x - me.x) * .16 - Math.abs(x - me.aim) * .05; if (score > top) { top = score; best = x; room = clear; fast = close }
  }
  return { aim: best, brake: room < fast / 19 + .3 ? 1 : 0 }
}
