// How the bike rides and what counts as a crash. Nothing is drawn in here.
import { MPH } from './drivers.js'
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), G = 9.81
export const HALF = .36, NOSE = 1.0

// Everybody rides the same bike, `super`. Pull comes from real power against real drag, so it gathers speed the way the fastest production
// motorcycle does: 0 to 400 km/h (249 mph) in 26 seconds. `sport` is a slower one the game used to have, kept so that a timed ride begun on it can be finished.
export const BIKES = {
  sport: { id: 'sport', name: 'Sports', top: 186, watts: 134e3, mass: 286, drag: .300, tops: [92, 118, 141, 161, 178, 196], red: 14200, up: 13700, down: 9000 },
  super: { id: 'super', name: 'Supercharged', top: 249, watts: 238e3, mass: 302, drag: .270, tops: [98, 130, 163, 196, 226, 262], red: 14000, up: 13500, down: 9200 }
}
// How hard a bike can pull at a given speed: held down by the front wheel at first, by power later and by the wind at the end.
export const pull = (b, v) => Math.min(9.7, b.watts / (b.mass * Math.max(v, 8))) - .6125 * b.drag * v * v / b.mass - .14

// Where across the road a ride begins: the middle lane where there is one, with room on both sides.
export const startAt = (w, easy) => w.right - w.lw * ((w.lanes > 2 ? w.lanes - 2 : easy ? 0 : w.lanes - 1) + .5)

export class Rider {
  constructor() { this.bike = BIKES.super; this.reset(0) }
  reset(s, o = {}) {
    Object.assign(this, { s, x: 0, u: 0, a: 0, v: 20, set: 31, t: 0, aim: 0, brake: 0, gas: 0, lean: 0, bend: 0, top: 0, from: s, passes: 0, close: 0, gear: 2, rpm: 7000, cut: 0, wobble: 0, buffet: 0, off: 0, eased: 0, live: true, down: 0, warned: 0, stick: 0, slip: 0, rub: 0, squeal: 0, exit: false, shoulder: false, home: false, ghost: 0, led: 0, spare: 2.5, push: 0, left: -5, right: 5, news: [] }, o)
  }
  tell(kind, o = {}) { this.news.push({ kind, ...o }) }

  // One small step of time. `gas` and `brake` run from 0 to 1, and `stick` from -1 to 1 is how hard the rider leans on the bars.
  // Whoever is playing gets no help, unless it is a chilled ride (`easy`), or there is some of `led` left: for the first few seconds of a ride the bike
  // follows the road by itself, and it doesn't let go while the thumb is well over to one side (for up to `spare` seconds more). `auto` is the rider behind the start screen, who is kept safe and steered to `aim`.
  step(dt, road, traffic) {
    this.t += dt
    if (this.down) return this.fall(dt, road)
    const wrong = this.auto || this.home || this.easy || this.led > 0 ? this.helped(dt, road, traffic) : this.alone(dt, road); if (this.led > 0) { if (this.led < .3 && Math.abs(this.stick) > .22 && this.spare > 0) this.spare -= dt; else this.led = Math.max(0, this.led - dt) } if (this.down) return
    this.s += this.v * dt; this.wobble = Math.max(0, this.wobble - dt * 1.5); this.top = Math.max(this.top, this.v)
    this.gears(dt); if (!this.home && !this.ghosting(traffic, dt)) this.others(traffic, dt, wrong)
  }
  // Back on the road after a fall, when riding with friends: nothing can touch him for a few seconds, and then not until he is clear of everyone.
  ghosting(traffic, dt) {
    if (!(this.ghost > 0)) return false; this.ghost -= dt; this.buffet = 0; if (this.ghost <= 0 && traffic.all.some(c => Math.abs(c.s - this.s) < c.long / 2 + NOSE + 2 + Math.max(0, c.s > this.s ? this.v - c.v : c.v - this.v) * .5 && Math.abs(c.x - this.x) < c.wide / 2 + HALF + .3)) this.ghost = .15; return true
  }

  // On your own. The bike goes where it is pointed. A bend throws it outwards, harder the faster it goes, and the tyres have only so
  // much grip to share between turning, braking and going. Nothing slows it for a bend, moves it over or keeps it on the road.
  alone(dt, road) {
    const b = this.bike, v = this.v, w = road.at(this.s, this.here ||= {}), soon = road.at(this.s + Math.max(v, 4) * .06, this.next ||= {}), wet = this.wet ?? .6, paint = w.gap < 1.5, rail = q => q.outer + (road.C.g[Math.floor(q === w ? this.s / 16 : (this.s + Math.max(v, 4) * .06) / 16) + 40] > .5 ? -.44 : q.town || q.tunnel || q.bridge ? .1 : -1.5), L = rail(w)
    const grass = this.x < w.outer - .12 && L < w.outer - 1 && !this.exit, grip = (11.2 - 2.7 * clamp((wet - .2) / .75, 0, 1)) * (grass ? .4 : 1)
    // speed: twist to go, squeeze to stop. Let go and the wind and the engine slow it down
    const can = pull(b, v) * (this.cut > 0 ? .15 : 1) * this.power(), drag = .6125 * b.drag * v * v / b.mass; let acc = this.brake > .04 ? -Math.min(grip * .92, 10.4) * this.brake : this.gas > .04 ? Math.max(-1, can) * clamp(this.gas * 1.15, .15, 1) : -drag - Math.min(v * .35, .9 + 1.3 * this.rpm / b.red)
    const most = Math.min(b.top * MPH, this.off > .35 ? 60 * MPH : 1e9); if (v > most) acc = Math.min(acc, -Math.min(7.5, (v - most) * 1.8 + .3)); if (grass) acc = Math.min(acc, 0) - Math.min(4, v * .5)
    this.push = v < .05 && acc < 0 ? 0 : acc; this.v = Math.max(0, v + acc * dt)
    // steering: how far the bars are pushed sets how quickly it moves across, and the heavier it feels the faster it goes
    const st = clamp(this.stick || 0, -1, 1), most_ = clamp(v * .21, 0, 10.5), slow = .20 + v * .003, side = Math.sqrt(Math.max(grip * grip - acc * acc * .8, grip * grip * .07)), want = (Math.sign(st) * (.34 * Math.abs(st) + .66 * Math.abs(st) ** 2.3) * most_ - this.u) / slow, a = clamp(want, -side, side), out = v * v * road.now.bend, over = Math.abs(want) / side - 1
    this.slip = clamp((this.slip || 0) + (v > 9 && over > .25 ? Math.min(over, 1.2) * dt * .85 : -dt * 2.2) + (grass && v > 9 ? dt * 1.4 : 0), 0, 1.2)
    if (this.slip > .42) { this.wobble = Math.max(this.wobble, this.slip * .9); if (!this.squeal) this.tell('skid', { side: 0 }); this.squeal = 1 } this.squeal = Math.max(0, (this.squeal || 0) - dt); if (this.slip >= 1) return this.lose(grass ? 'grass' : 'slide', Math.sign(want) || 1)
    this.u += (a - out + (this.wobble > 0 ? Math.sin(this.t * 24) * 5 * this.wobble : 0)) * dt; this.a = a; this.x += this.u * dt; this.aim = this.x + this.u * .35
    // the edges: a kerb, a rail or a bank on the left, and the barrier or the far kerb on the right
    const R = paint ? w.right + w.gap + w.n2 * w.lw - .1 : w.right + (w.divider === 1 ? Math.max(.6, w.gap / 2 - .3) : Math.max(.7, Math.min(1.7, w.gap / 2 - .1))) - HALF, closing = (rail(soon) - L) / .06
    this.left = L; this.right = R; if (!this.exit && w.slip && !w.slip.joined && this.x < w.outer - .3 && Math.abs(this.x - w.slip.x) < w.slip.w / 2 + 1.2) { this.exit = true; this.tell('leaving') }
    if (this.exit) { this.slip = 0; this.v *= 1 - .4 * dt; this.x += Math.min(Math.max(0, w.outer + .8 - this.x), 7 * dt); if (this.x > w.outer + .5) this.exit = false } // up the exit: there is no road there to ride, so back he comes
    else if (this.x < L) { const hit = Math.max(closing, 0) - this.u; if (hit > 1.15 || (this.rub += dt * 3) > 1) return this.lose('edge', -1); this.x = L; this.u = Math.max(closing, 0) + .7; this.scrape() }
    else if (this.x > R) { if (this.u > 1.15 || (this.rub += dt * 3) > 1) return this.lose('edge', 1); this.x = R; this.u = -.7; this.scrape() } this.rub = Math.max(0, (this.rub || 0) - dt * .6)
    const strip = !paint && this.x > w.right + .18, outside = this.x < w.left - .15 && !(w.slip && w.slip.joined), was = this.off; this.shoulder = outside || strip; this.off = this.shoulder ? this.off + dt : 0; if (this.off > .5 && was <= .5 && w.shoulder > 1.5) this.tell('off')
    if (v > 12) { const q = road.at(this.s + v * 2.4, this.later ||= {}); if (!this.warned && this.x < q.outer + .3 && this.x > w.outer) { this.tell(w.slip && w.slip.joined && w.slip.kind === 'off' || q.slip && !q.slip.joined && q.slip.kind === 'off' ? 'leaving' : 'ends'); this.warned = 6 } } this.warned = Math.max(0, this.warned - dt)
    this.wrong = paint && this.x > w.right + w.gap / 2 + .3
    // the lean you see is the one that makes it turn
    this.lean += (clamp(Math.atan(a / G) * 1.05 + Math.sin(this.t * 24) * .10 * this.wobble, -.95, .95) - this.lean) * Math.min(1, dt * 11); return this.wrong
  }
  // Down without anybody else's help: the tyres let go, or the edge of the road. `side` is which way he was going.
  lose(how, side) { const c = { id: 0, type: how, none: true, wide: .2, long: .2, tall: .5, x: this.x + side, s: this.s + 500, v: this.v, turn: 0 }; this.live = false; this.down = 1e-4; this.spill = { v: this.v, side: -side, ds: 500, headOn: false }; this.v *= .55; this.tell('crash', { car: c, how }) }

  // Looked after. The bike follows the road round, eases off for bends and moves over before a lane ends. On a chilled ride, letting go also
  // keeps it at the speed limit, sat behind whoever is in front, and it won't be steered into anyone alongside.
  helped(dt, road, traffic) {
    const b = this.bike, w = road.at(this.s, this.here ||= {}), wet = this.wet ?? .6, top = b.top * MPH, easy = this.easy && !this.auto && !this.home, safe = easy || this.led > 0 // safe: kept on his own side of the road, and not steered into anyone
    // how far across the rider can go
    const paint = w.gap < 1.5; let L = w.outer + (w.shoulder < 1 ? .75 : .5); if (w.outer < w.left - .15 || w.n > 1.05) for (let t = .3; t < 2.1; t += .3) { const q = road.at(this.s + this.v * t, this.soon ||= {}); L = Math.max(L, q.outer + .95 - t * 4.4) } // where the road is about to narrow, he is moved across in good time
    const squeezed = L > w.outer + 1.05, R = paint && !safe ? w.right + w.gap + w.lw * .9 : w.right + Math.max(.35, Math.min(1.05, w.gap / 2 - .75)); this.left = L; this.right = R; if (easy) this.set = w.limit * MPH
    const outside = this.x < w.left - .15 && !(w.slip && w.slip.joined), strip = !paint && this.x > w.right + .18, wrong = paint && this.x > w.right + w.gap / 2 + .3
    this.shoulder = outside || strip; this.wrong = wrong; const was = this.off; this.off = this.shoulder ? this.off + dt : 0; if (this.off > .5 && was <= .5 && w.shoulder > 1.5) this.tell('off')
    // speed: twist to go, squeeze to stop, otherwise hold. Nobody can take a bend quicker than the tyres allow, so the rider eases off for those
    const bendy = road.quickest(this.s + this.v * .25) * (wet > .5 ? .95 : 1), most = Math.min(top, bendy, this.off > .35 ? 60 * MPH : 1e9), can = pull(b, this.v) * (this.cut > 0 ? .15 : 1) * this.power(); let acc
    if (this.brake > .04) { acc = -(wet > .5 ? 8.8 : 10) * this.brake; this.set = Math.max(12, this.v) }
    else if (easy && !(this.gas > .04)) acc = Math.min(clamp((this.set - this.v) * .5, -2.4, Math.min(2.2, Math.max(.05, can * .8))), this.behind(traffic))
    else if (this.gas > .04) { acc = Math.max(-1, can) * clamp(this.gas * 1.15, .15, 1); this.set = Math.max(this.v, 14) }
    else acc = clamp((this.set - this.v) * 1.4, -1.6, Math.max(.05, can * .8))
    if (this.v > most) { const over = this.v - most; acc = Math.min(acc, -Math.min(7.5, over * 1.8 + .3)); if (bendy < top && this.v > bendy && over > 1.5) { if (!this.eased) this.tell('ease'); this.eased = 2 } } this.eased = Math.max(0, this.eased - dt)
    if (this.v < 13 && this.brake < .04 && !easy) acc = Math.max(acc, 2)
    this.push = acc; this.v = Math.max(this.home || easy ? 0 : this.brake > .5 ? 4 : 10, this.v + acc * dt); if ((this.home || easy) && this.v < .05) this.push = 0
    // steering: a quick flick over and back, with less of it to give at low speed
    const room = this.led > 0 ? .6 : 0, aim = clamp(safe ? this.clear(traffic, clamp(this.aim, L + room, R - room)) : this.aim, L, R), q = 8, quick = clamp(this.v * .28, easy ? 1 : 3, 13)
    let a = clamp(q * q * (aim - this.x) - 2 * q * .92 * this.u, -40, 40); if (this.wobble > 0) a += Math.sin(this.t * 24) * 7 * this.wobble
    this.a += (a - this.a) * Math.min(1, dt * 26); this.u = clamp(this.u + this.a * dt, -quick, quick); this.x += this.u * dt
    if (this.x < L) { const gone = L - this.x; if (gone > .6) { this.x += Math.min(gone, 7 * dt); this.v *= 1 - .5 * dt; this.leaving = 1 } else { this.x = L; if (this.u < -1.5 && !squeezed) this.scrape() } this.u = Math.max(0, this.u) } else if (this.leaving > 1) this.leaving = 0 // the lane has gone its own way, so come back
    if (squeezed && this.x < L + .5) { if (!this.warned) this.tell(w.slip && w.slip.joined ? 'leaving' : 'ends'); this.warned = 4 } this.warned = Math.max(0, this.warned - dt)
    if (this.x > R) { this.x = Math.max(R, this.x - 7 * dt); if (this.u > 1.5) this.scrape(); this.u = Math.min(0, this.u) }
    // leaning: into the bend, and into every change of line
    this.bend += (Math.atan(this.v * this.v * road.now.bend / G) * .86 - this.bend) * Math.min(1, dt * 3.4)
    const lean = clamp(this.u * .058 + this.a * .0095, -.70, .70) + this.bend + Math.sin(this.t * 24) * .10 * this.wobble; this.lean += (clamp(lean, -.90, .90) - this.lean) * Math.min(1, dt * 11); return wrong
  }
  // Chilled: how hard to pull or brake so as to sit a comfortable way behind whoever is in front.
  behind(traffic) {
    let acc = 9; for (const c of traffic.all) {
      const gap = c.s - c.long / 2 - this.s - NOSE; if (gap < -1 || gap > 170) continue; const free = c.wide / 2 + HALF + .15, soon = c.x + (c.u || 0) * .9; if (Math.abs(c.x - this.aim) > free && Math.abs(c.x - this.x) > free && Math.abs(soon - this.aim) > free) continue
      const want = Math.max(3, 3 + this.v * 1.15 + this.v * (this.v - c.v) / 5.4); acc = Math.min(acc, 1.8 * (1 - (want / Math.max(gap, .4)) ** 2))
    }
    return Math.max(acc, -9.5)
  }
  // Chilled: as near to `aim` as he can go without touching anyone alongside.
  clear(traffic, aim) {
    let lo = -99, hi = 99; for (const c of traffic.all) { if (Math.abs(c.s - this.s) > c.long / 2 + NOSE + .8 + Math.max(0, c.s < this.s ? c.v - this.v : this.v - c.v) * .5) continue; const free = c.wide / 2 + HALF + .14; if (Math.abs(c.x - this.x) < free - .3) continue; if (c.x > this.x) hi = Math.min(hi, c.x - free); else lo = Math.max(lo, c.x + free) }
    return lo > hi ? (lo + hi) / 2 : clamp(aim, lo, hi)
  }
  // How much of its power the engine gives at this many revs. With the gearbox working by itself it is always in the right gear.
  power() { if (!this.manual || this.auto) return 1; const r = this.v / MPH / this.bike.tops[this.gear - 1]; return r > 1 ? -.6 : r > .97 ? (1 - r) / .03 : clamp(.16 + 1.25 * r - .38 * r * r, .16, 1) }
  change(by) { // one gear up or down by hand. It won't go down if that would blow the engine up
    const g = clamp(this.gear + by, 1, 6); if (g === this.gear || by < 0 && this.v / MPH > this.bike.tops[g - 1] * 1.04) return false; this.gear = g; if (by > 0) this.cut = .07; this.tell(by > 0 ? 'shift' : 'drop'); return true
  }
  gears(dt) {
    const b = this.bike, mph = this.v / MPH, at = g => mph / b.tops[g - 1] * b.red; this.cut = Math.max(0, this.cut - dt); let want = at(this.gear)
    this.settle = Math.max(0, (this.settle || 0) - dt); this.twist = (this.twist || 0) + ((this.gas > .04 ? Math.max(.55, this.gas) : 0) - (this.twist || 0)) * Math.min(1, dt * (this.gas > .8 ? 2.6 : .8)); const k = clamp(this.twist * 1.5, 0, 1), up = 9800 + (b.up - 9800) * k, down = this.brake > .1 ? b.down : 6200 + (b.down + 2300 - 6200) * k // how hard he has been riding lately decides how far it revs
    if (this.manual && !this.auto && !this.home) void 0; else if ((want > up && !(this.settle > 0) || want > b.up) && this.gear < 6 && this.brake < .1) { this.gear++; this.cut = .07; this.settle = .7; this.tell('shift') } else if (this.gear > 1 && !(this.settle > 0) && at(this.gear - 1) < Math.min(down, up * .97)) { this.gear--; this.settle = this.brake > .1 ? .16 : .5; this.tell('drop') }
    want = Math.max(at(this.gear), 2500); this.rpm += (want - this.rpm) * Math.min(1, dt * 22)
  }
  scrape() { this.wobble = Math.min(1, this.wobble + .5); this.v *= .90; this.set = Math.min(this.set, this.v); this.tell('scrape', { side: Math.sign(this.x) }) }

  others(traffic, dt, wrong) {
    let buffet = 0
    for (const c of traffic.all) {
      const ds = c.s - this.s, reach = c.long / 2 + NOSE; if (c.acc < -6.8 && c.v > 9 && !c.howl && ds > -12 && ds < 70) { c.howl = true; this.tell('skid', { side: clamp((c.x - this.x) / 4, -1, 1) }) } // somebody stands on the brakes
      if (ds > reach + 30 || ds < -reach - 25) continue
      const dx = c.x - this.x, gap = Math.abs(dx) - c.wide / 2 - HALF, along = Math.abs(ds) < reach
      if (along) {
        if (gap < -.13) return this.crash(c, ds)
        if (gap < 0 && !c.clip) { c.clip = true; this.u = -Math.sign(dx) * 3; this.wobble = 1; this.v *= .92; this.set = Math.min(this.set, this.v); this.tell('clip', { side: Math.sign(dx) }) }
        if (!c.near || gap < c.near) c.near = gap
        if (c.tall > 2.8 && gap < 2.2) buffet = Math.max(buffet, 1 - gap / 2.2)
      }
      if (!c.whoosh && ds < reach + Math.abs(this.v - c.v) * .06) { c.whoosh = true; if (Math.abs(dx) < 6) this.tell('pass', { side: Math.sign(dx), big: c.tall > 2.8, type: c.type, rush: clamp((this.v - c.v) / 30, .15, 1.6) * clamp(1.5 - gap / 4, .15, 1.3) }) }
      if (!c.passed && ds < -reach) { c.passed = true; if (this.v > c.v + 2.5) { this.passes++; if (c.near < .48 && !c.clip) { this.close++; this.tell('near', { side: Math.sign(dx) }); if (c.near < .3 && Math.random() < .3) this.tell('horn', { side: Math.sign(dx), big: c.tall > 2.8 }) } } }
    }
    if (wrong) for (const c of traffic.other) { const ds = c.s - this.s, reach = c.long / 2 + NOSE + .4; if (Math.abs(ds) < reach && Math.abs(c.x - this.x) - c.wide / 2 - HALF < -.1) return this.crash(c, ds, true) }
    for (const k of traffic.cones) if (!k.hit && Math.abs(k.s - this.s) < .9 && Math.abs(k.x - this.x) < .46) { k.hit = Math.sign(k.x - this.x) * .9 || .9; this.v *= .95; this.wobble = Math.min(1, this.wobble + .4); this.tell('cone') }
    this.buffet += (buffet - this.buffet) * Math.min(1, dt * 14)
  }
  crash(c, ds, headOn = false) { this.live = false; this.down = 1e-4; this.spill = { v: this.v, side: Math.sign(this.x - c.x) || 1, ds, headOn }; this.v *= .55; this.tell('crash', { car: c, headOn }) }
  // After the crash the camera tumbles along the road and comes to rest.
  fall(dt, road) { const w = road.at(this.s, this.here); this.down += dt; this.v = Math.max(0, this.v - (this.v * 1.9 + 3) * dt); this.s += this.v * dt; this.x = clamp(this.x + this.spill.side * 1.3 * dt * Math.min(1, this.v / 8), w.outer + .6, w.right + 1); this.rpm = Math.max(0, this.rpm - 9000 * dt); this.buffet = 0 }
}

// Picks a line through the traffic. Rides behind the start screen, and tests how hard the game is.
export function pilot(me, traffic, o = {}) {
  const look = o.look || 3.2, margin = o.margin ?? .16, near = []; let best = me.aim, top = -1e9, room = 9, fast = 0
  for (const c of traffic.all) {
    const ds = c.s - me.s, reach = c.long / 2 + NOSE; if (ds < -reach || ds > Math.max(420, me.v * look)) continue
    const close = Math.max(me.v - c.v, .5), t0 = Math.max(0, ds - reach) / close, t1 = (ds + reach) / close; if (t0 > look) continue
    const to = c.tx ?? (c.ind ? c.x + c.ind * 3.65 : c.x), at = t => c.x + Math.sign(to - c.x) * Math.min(Math.abs(to - c.x), Math.max(0, t - (c.tx == null ? c.wait : 0)) * 1.55), a = at(t0), b = at(Math.min(t1, t0 + 2))
    near.push({ lo: Math.min(a, b) - c.wide / 2 - HALF, hi: Math.max(a, b) + c.wide / 2 + HALF, t0, t1, now: c.x, close })
  }
  const w = me.here || { left: -5.475, right: 5.475 }
  for (const k of traffic.cones) { const ds = k.s - me.s; if (ds > 0 && ds < me.v * look) near.push({ lo: k.x - .3 - HALF, hi: k.x + .3 + HALF, t0: ds / me.v, t1: ds / me.v + .1, now: k.x, close: me.v }) }
  for (let x = w.left + .7; x < w.right - .6; x += .25) {
    let clear = look, wide = .7, close = 0
    for (const q of near) {
      const g = x < q.lo ? q.lo - x : x > q.hi ? x - q.hi : -1; if (g < margin) { const t = q.t0 + (g > 0 ? g * 2 : 0); if (t < clear) { clear = t; close = q.close } } else if (q.t0 < 2) wide = Math.min(wide, g)
      const cross = (q.now - me.x) * (q.now - x) < 0 || (g < 0 && Math.abs(x - me.x) > .3), need = Math.abs(x - me.x) / 7 + .18; if (cross && q.t0 < need && q.t1 > 0) clear = Math.min(clear, q.t0 * .8)
    }
    const score = clear * 3 + wide * (o.brave ? -.5 : 1.4) - Math.abs(x - me.x) * .16 - Math.abs(x - me.aim) * .05; if (score > top) { top = score; best = x; room = clear; fast = close }
  }
  return { aim: best, brake: room < fast / 19 + .3 ? 1 : 0, room }
}
