// Films the crash. While you ride it keeps the last few seconds. When you crash it works out what happens next,
// plays the whole thing back from outside, and then shows the road closed and the emergency services there.
import { Crash, spin, mul, about, unit } from './crash.js'
import { sky } from './daylight.js'
import { dress, seat, J, sub, add, cross, one } from './cast.js'

const HZ = 30, KEEP = 4, AFTER = 6.4, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const F = 7, MOST = 72 // numbers kept for each vehicle, and how many vehicles
export const PAINT = { sport: [.012, .020, .052], super: [.020, .021, .024] }
// The colours a bike can be. `css` is the button on the start screen and `coat` the paint itself, which the light still has to fall on. Black is each bike's own.
export const PAINTS = {
  black: { name: 'Black', css: '#1b1e24' }, white: { name: 'White', css: '#f3f4f6', coat: [.62, .63, .65] }, red: { name: 'Red', css: '#d5161e', coat: [.50, .010, .014] },
  orange: { name: 'Orange', css: '#ff7a12', coat: [.80, .155, .006] }, yellow: { name: 'Yellow', css: '#ffd21a', coat: [.80, .53, .010] }, green: { name: 'Green', css: '#2bab42', coat: [.030, .31, .050] },
  blue: { name: 'Blue', css: '#1c6fe8', coat: [.010, .110, .58] }, purple: { name: 'Purple', css: '#7d3be0', coat: [.150, .030, .50] }, pink: { name: 'Pink', css: '#ff5fa9', coat: [.90, .125, .31] }
}
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }, sway = (t, k) => Math.sin(t * 1.1 + k) * .5 + Math.sin(t * 2.3 + k * 2.1) * .3 + Math.sin(t * 3.7 + k * 3.3) * .2

export class Film {
  constructor(engine) { this.engine = engine; this.clear() }
  clear() { this.tape = []; this.gaze = null; this.spare = this.spare || []; this.clock = 0; this.last = -1; this.sim = null; this.scene = null; this.start = 0; this.without = null; this.tail = null }

  // ---------- keeping the tape ----------
  frame(t, me) {
    const f = this.spare.pop() || { who: [], d: new Float32Array(MOST * F) }, T = this.engine.traffic; let n = 0
    const put = (c, back) => { const z = c.s - me.s; if (n >= MOST || z > 330 || z < -160) return; const d = f.d, o = n * F; f.who[n++] = c; d[o] = c.s - this.from; d[o + 1] = c.x; d[o + 2] = c.turn || 0; d[o + 3] = c.lean || 0; d[o + 4] = c.v; d[o + 5] = (c.brake ? 1 : 0) | (c.hazard ? 2 : 0) | (c.ind < 0 ? 4 : 0) | (c.ind > 0 ? 8 : 0) | (back ? 16 : 0) | (c.lights ? 32 : 0); d[o + 6] = c.y || 0 }
    for (const c of T.all) put(c, false); for (const c of T.other) put(c, true)
    f.n = n; f.t = t; f.me = me; f.cones = T.cones.length ? T.cones.map(k => ({ ...k })) : null; return f
  }
  watch(dt, r) {
    this.clock += dt; if (this.sim || this.clock - this.last < 1 / HZ) return; this.last = this.clock; if (!this.tape.length) this.from = Math.floor(r.s / 1000) * 1000
    this.tape.push(this.frame(this.clock, { s: r.s, x: r.x, u: r.u, v: r.v, lean: r.lean, push: r.push || 0 })); while (this.tape.length > HZ * KEEP) this.spare.push(this.tape.shift())
  }

  // ---------- the moment it happens ----------
  hit(r, car, road) {
    const w = road.at(r.s, {}), k = r.spill, o = { v: k.v, u: r.u, lean: r.lean, x: r.x, ds: k.ds, headOn: k.headOn, bend: road.now ? road.now.bend : 0, seat: seat(r.bike.id), wall: { left: w.outer - (road.C.g[Math.floor(r.s / 16) + 40] > .5 ? .8 : w.town || w.tunnel || w.bridge ? .15 : 1.9), edge: w.outer, right: w.gap < 1.5 ? w.right + w.gap + w.n2 * w.lw : w.right + (w.divider === 1 ? Math.max(.6, w.gap / 2 - .3) : Math.max(.7, Math.min(1.7, w.gap / 2 - .1))) } }
    this.at = r.s; this.t0 = this.clock; this.road = road; this.car = car; this.bike = r.bike.id; this.live = 0
    this.sim = new Crash({ ...o, car: { id: car.id, x: car.x, v: car.v, wide: car.wide, long: car.long, tall: car.tall, turn: car.turn || 0 } }); car.still = true; car.wreck = true; car.hazard = true; car.tow = null
    this.tape.push(this.frame(this.clock, { s: r.s, x: r.x, u: r.u, v: k.v, lean: r.lean, push: r.push || 0 }))
  }
  // Work out a little more of it, without holding the picture up.
  work(ms) { const S = this.sim, end = performance.now() + ms; if (!S) return true; while (S.frames.length < AFTER * 60 + 2) { for (let k = 0; k < 4; k++) S.step(); S.keep(); if (performance.now() > end) return false } return true }
  need(t) { const S = this.sim; while (S.frames.length < Math.min(AFTER, t) * 60 + 2) { for (let k = 0; k < 4; k++) S.step(); S.keep() } }
  // Everyone else goes on driving, and stopping, after it has happened.
  after(dt, t, level) {
    const S = this.sim, T = this.engine.traffic; this.need(t); const f = this.pose(t), c = this.car; this.now = { grind: f.grind, speed: Math.hypot(f.bike.v[0], f.bike.v[2]) }; c.s = this.at + f.car.z; c.x = f.car.x; c.turn = f.car.a; c.v = f.car.v; c.brake = t > .3
    const down = { s: this.at + f.rider[0][2], x: f.rider[0][0], v: 0 }, lying = { s: this.at + f.bike.p[2], x: f.bike.p[0], v: Math.hypot(f.bike.v[0], f.bike.v[2]) }; T.step(dt, { s: down.s, x: down.x, v: lying.v, t: this.clock + t, live: false, wrecks: [down, lying] }, level)
    if (t - this.live >= 1 / HZ - 1e-4) { this.live = t; this.tape.push(this.frame(this.t0 + t, { s: down.s, x: down.x, v: lying.v })) }
  }
  finish(level) { while (this.live < AFTER) this.after(1 / HZ, this.live + 1 / HZ, level) }

  // Where the bike, the rider and the pieces are, t seconds after it happened.
  pose(t) {
    const L = this.sim.frames, f = clamp(t * 60, 0, L.length - 1.001), i = Math.floor(f), k = f - i, a = L[i], b = L[i + 1] || a, v3 = (p, q) => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)], v4 = (p, q) => { const s = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; return unit(p.map((v, j) => mix(v, q[j] * s, k))) }
    return { bike: { p: v3(a.bike.p, b.bike.p), q: v4(a.bike.q, b.bike.q), v: a.bike.v }, wheel: [mix(a.wheel[0], b.wheel[0], k), mix(a.wheel[1], b.wheel[1], k)], steer: mix(a.steer, b.steer, k), grind: a.grind, rider: a.rider.map((p, j) => v3(p, b.rider[j])), car: { x: mix(a.car.x, b.car.x, k), z: mix(a.car.z, b.car.z, k), a: mix(a.car.a, b.car.a, k), v: a.car.v }, bits: a.bits.map((p, j) => b.bits[j] ? { kind: p.kind, p: v3(p.p, b.bits[j].p), q: v4(p.q, b.bits[j].q) } : p) }
  }
  // The same, but for any moment: still riding before it happened, thrown off after. Distances are from the place it happened.
  moment(t) {
    const me = this.me(t); if (t >= 0) return { ...this.pose(t), me, flung: true, t, ran: (this.pose(t + .03).rider[0][2] - this.pose(t).rider[0][2]) / .03 }
    return this.riding(me)
  }
  riding(me) {
    const q = unit(mul(about([0, 1, 0], Math.atan2(me.u || 0, Math.max(me.v, 3)) * .8), about([0, 0, 1], -me.lean))), z = me.s - this.at, p = [me.x + Math.sin(me.lean) * .50, .56 * Math.cos(me.lean), z]
    return { me, bike: { p, q, v: [0, 0, me.v] }, wheel: [me.s / .30, me.s / .318], steer: clamp((me.u || 0) * .01, -.1, .1), grind: 0, rider: null, bits: [], flung: false, brake: (me.push || 0) < -1 }
  }
  // The rider seen from outside, on the start screen and at the finish. `eye` says where to stand and what to look at, measured from the bike.
  beside(st, dt, r, road, eye) {
    this.at = r.s; this.road = road; this.bike = r.bike.id; const m = this.riding({ s: r.s, x: r.x, u: r.u, v: r.v, lean: r.lean, push: r.push || 0 }), w = road.at(r.s, {}), side = x => clamp(x, w.outer + .3, w.right + (w.gap < 1.5 ? 2 : .5)), t = st.time
    this.shoot(st, { ...eye, s: eye.z, x: side(r.x + eye.x), to: [r.x + eye.to[0], eye.to[1], eye.to[2]] }, dt); this.fill(st, m); st.sparks = null; st.time = t; st.dt = dt; st.shutter = .02; this.light(st, m); return m
  }
  // Riding, seen from behind: near enough to know your own bike, and high enough to see the road over the traffic.
  // `line` is how far down the picture the horizon comes. If a lorry comes up right behind, the camera moves in a little. One that is closer still isn't drawn (see traffic.js).
  tailing(v, dt, x, s) {
    const a = innerWidth / innerHeight, thin = a < 1, fast = clamp(v / 70, 0, 1.3), T = this.tail ||= { x, roll: 0, far: 0 }, high = thin ? 3.1 : 2.3, fov = 1.6 + fast * .12, f = .5 / Math.tan(fov / 2) * Math.pow(a / .46, .38); let far = (thin ? 4.3 : 4.9) + fast * .5
    if (Math.abs(T.x - x) > 4) T.x = x; T.x += (x - T.x) * Math.min(1, dt * 8); for (const c of this.engine.traffic.all) if (c.tall > high - .5 && Math.abs(c.x - T.x) < c.wide / 2 + .2) { const g = s - c.s - c.long / 2; if (g > 0 && g < far + .7) far = Math.max(3.4, g - .7) }
    T.far = T.far ? T.far + (far - T.far) * Math.min(1, dt * (far < T.far ? 12 : 2)) : far; return { T, high, fov, drop: -Math.atan((.5 - (thin ? .33 : .36)) / f) }
  }
  behind(st, dt, r, road) {
    const beam = Math.max(st.beam, road.now?.tunnel ? .7 : 0); this.at = r.s; const { T, high, fov, drop } = this.tailing(r.v, dt, r.x, r.s); T.roll += (r.lean * .14 - T.roll) * Math.min(1, dt * 5); this.beside(st, dt, r, road, { x: T.x - r.x, y: high, z: -T.far, to: [(T.x - r.x) * .5, high, 30], v: r.v, fov, roll: T.roll, drop }); st.crisp = true; st.shutter = .016; st.beam = beam; st.lamp = { x: r.x + Math.sin(r.lean) * .8, d: T.far + .7 }
  }
  // A fall, from the same place: the camera slows down with the bike and watches where it goes.
  fall(t, dt, st) {
    const p = this.pose(t), z = this.ease_(t), v = Math.max(0, (this.ease_(t + .03) - this.ease_(t - .03)) / .06), { T, high, fov, drop } = this.tailing(v, dt, p.bike.p[0] * .5 + p.rider[0][0] * .5, this.at + z), w = this.road.at(this.at + z, {}); T.x = clamp(T.x, w.outer + .3, w.right + (w.gap < 1.5 ? 2 : .5)); T.roll *= Math.exp(-dt * 4)
    this.shoot(st, { s: z - T.far, x: T.x, y: high, to: [T.x, high, z + 30], v, fov, roll: T.roll, drop }, dt); this.fill(st, { ...p, flung: true, t }); st.sparks = this.sparks(t, st.s); this.light(st, p); st.crisp = true; st.lamp = { x: T.x, d: 0 }; st.shutter = .016; st.dt = dt; st.black = ease(t, 1.8, 2)
  }
  // After dark the bike's own headlight falls on whatever is in front of it, and there is a little light by the camera so the bike can be made out.
  light(st, m) {
    const dim = ease(st.night, .12, .7), e = st.cam.pos, fw = spin(m.bike.q, [0, .12, 1.35]), b = m.bike.p
    st.glows = dim > .02 ? [{ x: b[0] + fw[0], y: Math.max(.25, b[1] + fw[1]), d: b[2] + fw[2] + this.at - st.s, on: 1.5 * dim, colour: [1, .95, .86] }, { x: e[0], y: e[1] + 1.9, d: .6, on: .42 * dim, colour: [.82, .9, 1] }] : null
  }
  // The tape at any time: two frames blended.
  pair(t) { const L = this.tape, q = this.t0 + t; let i = L.length - 2; while (i > 0 && L[i].t > q) i--; const a = L[i], b = L[i + 1]; return [a, b, clamp((q - a.t) / Math.max(b.t - a.t, 1e-4), 0, 1)] }
  me(t) { const [a, b, k] = this.pair(Math.min(t, 0)); const o = {}; for (const n of ['s', 'x', 'u', 'v', 'lean', 'push']) o[n] = mix(a.me[n] ?? 0, b.me[n] ?? 0, k); return o }
  // Put every vehicle back where it was.
  roll(t) {
    const [a, b, k] = this.pair(t), T = this.engine.traffic, all = [], other = [], next = new Map(); for (let i = 0; i < b.n; i++) next.set(b.who[i], i)
    for (let i = 0; i < a.n; i++) { const c = a.who[i], j = next.get(c); if (j == null || this.without?.has(c)) continue; const o = Object.create(c), p = a.d, q = b.d, x = i * F, y = j * F, g = p[x + 5]; o.s = this.from + mix(p[x], q[y], k); o.x = mix(p[x + 1], q[y + 1], k); o.turn = mix(p[x + 2], q[y + 2], k); o.lean = mix(p[x + 3], q[y + 3], k); o.v = mix(p[x + 4], q[y + 4], k); o.y = mix(p[x + 6], q[y + 6], k); o.brake = !!(g & 1); o.hazard = !!(g & 2); o.ind = g & 4 ? -1 : g & 8 ? 1 : 0; o.lights = !!(g & 32); (g & 16 ? other : all).push(o) }
    const e = this.eye; T.all = e ? all.filter(c => Math.abs(c.x - e.x) > c.wide / 2 + .5 || Math.abs(c.s - this.at - e.s) > c.long / 2 + 1.2) : all; T.other = other; T.cones = a.cones || []; if (t > 0) { const f = this.pose(t), o = all.find(c => Object.getPrototypeOf(c) === this.car); if (o) { o.s = this.at + f.car.z; o.x = f.car.x; o.turn = f.car.a; o.v = f.car.v } }
  }

  // ---------- through the rider's own eyes, until the helmet camera gives up ----------
  eyes(t, dt, st) {
    const p = this.pose(t), P = p.rider, head = P[J.head], d = one(sub(head, P[J.neck])), a = one(sub(P[J.shR], P[J.shL])), n = one(cross(a, d)); let f = one(add(d.map(v => v * .857), n, .514)), u = add(d.map(v => v * .514), n, -.857)
    const k = ease(t, .8, 1.7), bike = one(sub([p.bike.p[0], .3, p.bike.p[2] + 1], [head[0], Math.max(head[1], .2), head[2]])), lying = one([this.sim.side * .95, .30, 0]); f = one(add(f.map(v => v * (1 - k)), bike, k)); u = add(u.map(v => v * (1 - k)), lying, k)
    const q = Math.min(1, dt * 22), w = this.gaze || { f: [0, 0, 1], u: [0, 1, 0] }; f = one(add(w.f.map(v => v * (1 - q)), f, q)); u = add(w.u.map(v => v * (1 - q)), u, q); const r = one(cross(u, f)); u = cross(f, r); this.gaze = { f, u }
    const flip = v => [v[0], v[1], -v[2]], F = flip(f); this.shoot(st, { s: head[2], x: head[0], y: Math.max(.16, head[1] + .05), to: [head[0], head[1], head[2] + 5], v: Math.max(0, (P[J.head][2] - this.pose(Math.max(0, t - .03)).rider[J.head][2]) / .03), fov: 1.25 }, dt)
    st.cam.axes = { r: flip(r), u: flip(u), f: F, b: F.map(v => -v) }; this.fill(st, { ...p, flung: true, t }, { rider: false }); st.sparks = this.sparks(t, st.s)
    st.crash = t < .14 ? .85 : t < .26 ? .3 : t < .34 ? .7 : Math.max(.12 * (1 - t), ease(t, 1.55, 1.95)); st.black = ease(t, 1.8, 2); st.shutter = .018; st.dt = dt
  }

  // ---------- the cameras ----------
  direct() {
    this.finish(1); const S = this.sim, end = S.frames[Math.min(S.frames.length - 1, Math.round(AFTER * 60))], w = this.road.at(this.at, {}), mid = (w.left + w.right) / 2, tall = this.car.tall > 2.1, long = this.car.long, inside = x => clamp(x, w.outer + .3, w.right + (w.gap < 1.5 ? 3 : .55)), rest = end.bike.p, thin = innerHeight > innerWidth, wide = thin ? .55 : 1
    const side = this.free(-.4, .6, -7, 4, 3.2), lift = this.high ? 1.5 : 0, front = this.free(-.1, .6, long * .5, long + 6, 3.6), lift2 = this.high ? 1.4 : 0, bike = t => this.moment(t).bike.p, car = t => t < 0 ? { x: this.sim.frames[0].car.x, z: this.sim.frames[0].car.z + this.sim.frames[0].car.v * t } : this.pose(t).car, pace = f => t => (f(t + .03) - f(t - .03)) / .06
    const met = S.frontal && !tall && Math.abs(bike(.3)[0] - car(.3).x) < this.car.wide / 2 + .15 && bike(.3)[2] < car(.3).z + long / 2 // he went over it, not past it
    const spot = this.stand(rest[2] + 5.4, rest[0], mid, inside)
    this.shots = [
      // riding along behind, a couple of seconds before
      { a: -2.4, b: -.30, rate: 1, run: t => { const m = this.moment(t), q = m.bike.p, z = q[2], k = ease(t, -2.4, -.30); return { s: z - 5.4 + k * 1.5, x: inside(q[0] + side * mix(1.9, 1.5, k) * wide) + .04 * sway(t * 3, 1), y: .80 + .03 * sway(t * 4, 2), to: [q[0] + side * (thin ? .02 : .5), .94, z + (thin ? 1.1 : 2.5)], v: m.me.v, fov: thin ? 1.0 : .92, roll: -m.me.lean * .25 } } },
      // the hit itself, slowed right down, from behind and to one side
      { a: -.26, b: S.frontal ? tall ? .85 : .42 : 1.2, rate: S.frontal ? .22 : .34, run: t => { const q = bike(t), k = ease(t, -.26, .5), z = this.ease_(t); return { s: z - 4.9 + k * .6, x: inside(q[0] + side * mix(2.3, 2.9, k) * (thin ? .8 : 1)), y: .85 + lift + .25 * k, to: [mix(q[0], car(t).x, thin ? .15 : .4) + side * (thin ? .15 : 0), 1.0 + .22 * k, z + 1.3], v: pace(u => this.ease_(u))(t), fov: .98, roll: side * .03 } } },
      // the same moment again from in front, as he comes over the top
      ...met ? [{ a: -.06, b: .50, rate: .19, run: t => { const c = car(t), rear = c.z - long / 2, z = rear + Math.min(long, 5) + 3.4, k = ease(t, -.06, .5); return { s: z, x: inside(c.x + front * (this.car.wide / 2 + 1.7)), y: 1.05 + lift2 + .15 * k, to: [mix(c.x, bike(t)[0], .5), 1.15 + .35 * k, rear - .6], v: pace(u => car(u).z)(t), fov: .92, roll: -front * .02 } } }] : [],
      // left behind: the bike slides up the road and stops
      { a: S.frontal ? 1.2 : 1.35, b: AFTER - .15, rate: 1, alone: true, run: t => { const c = bike(t), k = ease(t, 1.2, AFTER), z = rest[2] + 5.6; return { s: z - k * .8, x: spot, y: .42 + .015 * sway(t * 2, 5), to: [mix(c[0], rest[0], .5), .62, Math.min(c[2], z - 3)], v: 0, fov: .84, roll: .012 * sway(t, 3), drop: .03 } } }
    ]
    for (const q of this.shots) q.without = this.through(q); this.length = this.shots.reduce((n, q) => n + (q.b - q.a) / q.rate, 0); this.t = 0; return this.length
  }
  // Whatever the camera would go straight through is left out for the whole of that shot.
  through(shot) {
    const out = new Set(), n = Math.ceil((shot.b - shot.a) / .04); for (let j = 0; j <= n; j++) { const t = mix(shot.a, shot.b, j / n), e = shot.run(t), [f] = this.pair(t); for (let i = 0; i < f.n; i++) { const c = f.who[i], o = i * F; if (c !== this.car && Math.abs(this.from + f.d[o] - this.at - e.s) < c.long / 2 + 1 && Math.abs(f.d[o + 1] - e.x) < c.wide / 2 + .4 && e.y < (c.tall || 1.5) + .2) out.add(c) } } return out
  }
  // Somewhere to stand near where the bike ends up, out of the way of anything driving through.
  stand(z, x, mid, inside) {
    let best = x, least = 1e9; for (let d = -2.8; d <= 2.8; d += .4) { const q = inside(x + d); let bad = Math.abs(d + Math.sign(x - mid) * .9) * .35; for (let t = 1.2; t < AFTER; t += .1) { const [f] = this.pair(t); for (let i = 0; i < f.n; i++) { const c = f.who[i], o = i * F, ds = this.from + f.d[o] - this.at - z; if (Math.abs(ds) < c.long / 2 + 3 && Math.abs(f.d[o + 1] - q) < c.wide / 2 + .75) bad += 1 } } if (bad < least) { least = bad; best = q } } return best
  }
  // Where the camera is heading: with the bike before the hit, then easing down to what is left of its speed.
  ease_(t) { if (t < 0) return this.moment(t).bike.p[2]; const v0 = this.sim.v0, q = this.pose(t).bike.p[2], k = Math.exp(-t / .07); return q + (v0 - 30 > 0 ? (v0 - this.pose(.1).bike.v[2]) * .07 * (1 - k) * k : 0) }
  // Which side of the bike has nothing in the camera's way. If neither has, film from above the cars.
  free(a, b, z0, z1, far) { // between which times, how much road the camera covers, and how far out it is
    const cost = { '-1': 0, 1: 0 }, w = this.road.at(this.at, {}), x = this.me(0).x; for (let t = a; t <= b; t += .1) { const [f] = this.pair(t), p = this.moment(t).bike.p; for (let i = 0; i < f.n; i++) { const c = f.who[i]; if (c === this.car) continue; const ds = this.from + f.d[i * F] - this.at - p[2], dx = f.d[i * F + 1] - p[0]; if (ds > z0 - c.long / 2 - 1 && ds < z1 + c.long / 2 + 1 && Math.abs(dx) < far + c.wide / 2 + .4) cost[Math.sign(dx) || 1]++ } }
    for (const q of [-1, 1]) if (q < 0 ? x - far < w.outer - .5 : x + far > w.right + 1.2) cost[q] += 1.5; if (!this.sim.frontal && z0 < 0) cost[Math.sign(this.sim.frames[0].car.x - x) || 1] += 6 // a glancing blow is filmed from the other side of the bike, or the vehicle he clipped comes straight through the picture
    const side = cost[1] <= cost[-1] ? 1 : -1; this.high = cost[side] > 2.5; return side
  }
  // The middle of what is happening, and how fast it is moving.
  centre(t) { const f = q => { const m = this.moment(q), p = m.bike.p, r = m.rider ? m.rider[0] : p; return [mix(p[0], r[0], .35), 0, mix(p[2], r[2], .35)] }, a = f(t - .02), b = f(t + .02); return [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2, (b[2] - a[2]) / .04] }

  // Put the bike, the rider and the pieces into the picture.
  fill(st, m, how = {}) { const o = { bike: this.bike, at: this.at, s: st.s, v: st.v, closing: this.sim?.closing || 0, ...how }; st.bodies = dress(m, o); st.dark = o.dark; const w = this.coat || PAINT[this.bike]; for (const b of st.bodies) b.paint ||= b.name === 'rider_head' ? [.50, .50, .52] : w }
  // One picture of the replay. Says when it is over.
  play(dt, st) {
    this.t += dt; let q = this.t, shot = null, t = 0; for (const s of this.shots) { const n = (s.b - s.a) / s.rate; if (q <= n) { shot = s; t = s.a + q * s.rate; break } q -= n }
    if (!shot) return false; const n = (shot.b - shot.a) / shot.rate, first = shot === this.shots[0], final = shot === this.shots[this.shots.length - 1]
    const eye = shot.run(t); this.eye = shot.alone ? eye : null; this.without = shot.alone ? null : shot.without; this.roll(t); this.story = t; this.rate = shot.rate; const m = this.moment(t); this.shoot(st, eye, dt * shot.rate); this.fill(st, m, { rider: !shot.alone }); st.sparks = this.sparks(t, st.s); st.time = this.t0 + t; st.dt = dt * shot.rate
    const e = st.cam.pos, far = Math.max(1, Math.hypot(m.bike.p[0] - e[0], m.bike.p[2] + this.at - st.s)); this.heard = { part: t < -.02 ? 'before' : t < .5 ? 'hit' : 'after', rate: shot.rate, distance: far, speed: Math.hypot(m.bike.v[0], m.bike.v[2]) - (first ? 0 : st.v), grind: m.grind || 0, t }
    this.light(st, m)
    st.black = Math.max(first ? 1 - q / .5 : 0, final ? 1 - (n - q) / .7 : 0, 0); st.shutter = shot.rate < 1 ? .010 : .022; return true
  }
  sparks(t, s) { if (t < 0) return null; const o = [], y = (p, a) => Math.abs(p.p[1] + p.v[1] * a - 4.9 * a * a); for (const p of this.sim.sparks) { const a = t - p.t; if (a < 0 || a > p.life) continue; const e = a + .024 * (this.rate || 1), z = this.at - s + p.p[2]; o.push(p.p[0] + p.v[0] * a, y(p, a), z + p.v[2] * a, 1 - a / p.life, p.p[0] + p.v[0] * e, y(p, e), z + p.v[2] * e, 0) } return o }

  // Point the camera.
  shoot(st, c, dt) {
    const e = this.engine, s = this.at + c.s, D = e.table.data; st.s = s; st.v = c.v; this.road.send(D, s); const a = [c.x, c.y, 0], b = e.where(c.to[0], c.to[1], this.at + (c.abs ? 0 : 0) + c.to[2] - s), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = sky(this.road, this.at)
    st.cam = { pos: a, yaw: Math.atan2(d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) + (c.drop || 0), roll: c.roll || 0, fov: c.fov }
    const was = this.was; if (was && was.shot === c.run && dt > 0) { } this.was = st.cam
    Object.assign(st, { x: c.x, lean: 0, rush: 0, night: w.night, wet: w.wet, rain: w.rain, amb: w.amb, fog: w.fog, haze: w.haze, sun: w.sun, sunset: w.sunset, beam: 0, lamps: ease(w.night, .15, .5), exposure: (.72 + w.night * 1.1) * 1.18, crash: 0, mist: 0, spin: [0, 0, 0], shakeR: 0, nod: 0, gaze: 0, yaw: 0, dive: 0, lift: 0, headX: 0, headY: 0, headZ: 0, gone: true, still: false, glows: null, dark: null, crisp: false })
  }

  // ---------- afterwards ----------
  // An hour later: the road is shut, the traffic is held back and the lights are going round.
  aftermath() {
    const S = this.sim, T = this.engine.traffic, end = S.frames[S.frames.length - 1], z0 = this.at + end.bike.p[2], w = this.road.at(z0, {}), n = Math.max(1, Math.round(w.lanes)), lane = k => w.right - w.lw * (k + .5), mid = (w.left + w.right) / 2, wide = w.right - w.left, side = end.bike.p[0] > mid ? -1 : 1, ex = end.bike.p[0], inside = x => clamp(x, w.left + 1.2, w.right - 1.2)
    const all = [], add = (type, o) => { const c = T.make(type, { still: true, v: 0, want: 0, lights: true, dirt: .3, ...o }); all.push(c); return c }
    this.crew = [
      { name: 'ambulance', s: z0 - 13.5, x: inside(ex + side * 3.3), a: side * .14, phase: 0 },
      { name: 'police', s: z0 - 25, x: inside(ex + side * .4), a: side * .66, phase: .37 }, { name: 'police', s: z0 - 31, x: inside(ex + side * 5.6), a: -side * .60, phase: .71 }, { name: 'recovery', s: z0 - 47, x: w.shoulder > 2 ? w.left - 1.4 : inside(w.left + 1.3), a: 0, phase: .1, paint: [.62, .24, .012] }, { name: 'police_sign', s: z0 - 66, x: inside(ex + side * 2), a: 0 }].filter((c, i) => i !== 2 || wide > 6)
    if (!this.engine.models.police) for (const c of this.crew) if (c.name === 'police' || c.name === 'ambulance') { const v = add(c.name === 'police' ? 'suv' : 'van', { s: c.s, x: c.x, lane: 1, turn: c.a, patrol: 9, flash: true, paint: [.64, .64, .62], dirt: .1 }); void v } // plain ones, if the real models didn't load
    if (this.car && !this.car.none && Math.abs(this.car.s - z0) < 90) { const c = Object.create(this.car), f = end.car; c.s = this.at + f.z; c.x = f.x; c.turn = f.a; c.v = 0; c.hazard = true; c.brake = false; if (!this.crew.some(q => Math.abs(q.s - c.s) < 6 + c.long / 2 && Math.abs(q.x - c.x) < 3)) all.push(c) }
    for (let k = 0; k < n; k++) { let s = z0 - 74 - hash(k + this.at) * 5; while (s > z0 - 210) { const r = hash(s * 1.7 + k), type = k === n - 1 && r < .34 ? 'hgv' : r < .46 ? 'van' : ['hatch', 'saloon', 'suv', 'estate', 'mpv', 'compact'][Math.floor(hash(s + k * 9) * 6)], c = add(type, { x: lane(k) + (hash(s * 3) - .5) * .4, lane: k }); c.s = s - c.long / 2; s -= c.long + 1.6 + hash(s * 5) * 1.8 } }
    this.cones = []; for (let i = 0; i <= 9; i++) this.cones.push({ s: z0 - 42 - i * 2.2, x: mix(w.right - .4, w.left + .4, i / 9) }); this.still = all; this.t = 0; this.scene = { z0, w, end, mid, side, slow: [] }
    for (let i = 0; i < 9; i++) this.scene.slow.push(T.make(['hatch', 'saloon', 'suv', 'van', 'estate'][i % 5], { x: w.right + w.gap + w.lw * (.5 + i % Math.max(1, Math.round(w.n2))), v: 5 + hash(i) * 3, s: z0 - 150 + i * 27 + hash(i * 3) * 9, lights: true }))
  }
  // One picture of it. The camera drifts so slowly you hardly notice.
  wait(dt, st, tall) {
    this.t += dt; const t = this.t, q = this.scene, T = this.engine.traffic, e = q.end.bike.p, k = 1 - Math.exp(-t / 26), z = e[2] + 6.4 - k * .7
    T.all = this.still; T.other = q.slow; T.cones = this.cones; for (const c of q.slow) { c.s -= c.v * dt; if (c.s < q.z0 - 170) c.s += 243 }
    this.shoot(st, { s: z, x: e[0] + q.side * (tall ? .62 + k * .35 : 1.8 + k), y: .74 + .16 * k, to: [e[0] + q.side * (tall ? 1.9 : 3), .95, e[2] - 20], v: 0, fov: tall ? .95 : .85, roll: 0, drop: tall ? -.17 : -.03 }, dt)
    const dark = clamp(st.night + .42, .55, 1), day = sky(this.road, this.at, dark, Math.max(st.rain, .55)); Object.assign(st, { night: dark, amb: day.amb, fog: day.fog, haze: day.haze, sun: day.sun, sunset: day.sunset, rain: Math.max(st.rain, .55), wet: 1, lamps: ease(dark, .15, .5), exposure: .72 + dark * 1.1, time: 900 + t, dt, black: 1 - ease(t, 0, 1.4), shutter: .01 })
    const lit = f => { f -= Math.floor(f); return f < .5 && (f * 4) % 1 >= .35 }, lamps = this.crew.filter(c => c.a !== undefined && c.name !== 'police_sign') // the same double flash as the lamps themselves, thrown on the road
    st.glows = lamps.map((c, i) => { const f = st.time * 1.7 + (i + 1) * .17, L = lit(f + .281), R = lit(f + .781), h = c.name === 'ambulance' ? [2.6, .56] : c.name === 'police' ? [1.45, .35] : [2.4, .6]; return { x: c.x + (L ? -h[1] : h[1]), y: h[0], d: c.s - st.s, on: L || R ? c.name === 'recovery' ? 1.2 : 3.2 : .12, colour: c.name === 'recovery' ? [1, .42, .03] : [.05, .17, 1] } })
    st.glows = [...st.glows.filter((g, i) => lamps[i].name !== 'police' || i === 1), { x: e[0] + q.side * 1.9, y: 2.6, d: q.z0 - st.s + 1.2, on: .85, colour: [.86, .93, 1] }].slice(0, 4) // and a work light over the bike
    const m = this.pose(99); m.flung = m.off = true; this.fill(st, m, { rider: false })
    this.crew.forEach((c, i) => { const C = Math.cos(c.a), N = Math.sin(c.a); st.bodies.push({ name: c.name, at: new Float32Array([C, 0, -N, 0, 0, 1, 0, 0, N, 0, C, 0, c.x, 0, c.s - st.s, 1]), on: c.name === 'recovery' ? 40 : c.name === 'police_sign' ? 0 : 56, dirt: .2, paint: c.paint || [.62, .62, .61], plate: lamps.indexOf(c) + 1 }); if (c.name !== 'police_sign') st.dark.push({ x: c.x, d: c.s - st.s, turn: c.a, w: c.name === 'police' ? .97 : 1.12, l: c.name === 'police' ? 2.2 : 3.4, k: .82 }) })
    st.sparks = null
  }
}
