// How the horse moves, and how the rider sits on it. No pictures or sounds in here: it only turns bones.
// Each leg has its own clock. While its foot is down, the hoof is held to one spot in the world and the leg is worked out from there, so
// feet cannot slide. While it is up, the leg swings from the way it left the ground to the way it will meet it, folding as real legs do.
// Angles are in radians. Everything is in the horse's own frame (metres, Y up, facing +Z, left is +X) unless it says world.
const PI = Math.PI, DEG = PI / 180, G = 9.81
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), step = (a, b, v) => sm((v - a) / (b - a))
const near0 = v => v - Math.round(v), ease = (t, dt) => 1 - Math.exp(-dt / t), osc = (p, amp, top) => amp * Math.cos((p - top) * 2 * PI)
// A smooth line through evenly spaced heights, u from 0 to 1.
function cur(k, u) { const n = k.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(x | 0, n - 1), t = x - i, a = k[i ? i - 1 : 0], b = k[i], c = k[i + 1], d = k[i + 2 <= n ? i + 2 : n]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) }
const bump = (f, i, t, u) => t < .001 ? cur(f[i], u) : cur(f[i], u) * (1 - t) + cur(f[i + 1], u) * t
const tab = a => Float64Array.from(a, v => v * DEG)

/* ---------- the gaits ---------- */
// How long a stride is, in metres.
const LONG = [v => .95 + .5 * v, v => .95 + .5 * v, v => 1.3 + .39 * v, v => 1.75 + .32 * v, v => .9 + .47 * v]
export function stride(speed, gait) { const v = Math.abs(speed), g = clamp(gait, 0, 4), i = Math.min(3, g | 0), t = sm(g - i); return Math.max(.5, lerp(LONG[i](v), LONG[i + 1](v), t)) }
// When each foot lands, as a part of the stride. In the order: first hind, its side's fore, other hind, other fore (the leading leg).
// On the off (right) lead those are LH LF RH RF. On the near lead they are RH RF LH LF.
const LAND = [[0, 0, 0, 0], [.25, .5, .245, .34], [.5, .5, .235, .125], [.75, 1, 1.49, 1.475]]
const STAND = [.61, .395, .345, .24]         // the part of the stride a foot is down: walk, trot, canter, gallop
const USUAL = [1.75, 2.7, 3.6, 5.6]          // the stride those go with
// How the leg folds while it swings, on top of going from where it left to where it lands: thirteen moments from lift-off to landing.
// Walk and trot are measured from Amitesh Nandan's cycles (CC BY 4.0), canter and gallop from those and published angles.
const FORE = {
  arm: [tab([0, 0, -1, -2, -4, -6, -8, -9, -8, -6, -3, -1, 0]), tab([0, 1, 1, 0, -3, -7, -10, -12, -11, -8, -4, -1, 0]), tab([0, 1, 1, -1, -5, -10, -14, -16, -15, -11, -6, -2, 0]), tab([0, 2, 2, -1, -6, -11, -15, -17, -16, -12, -7, -2, 0])],
  fore: [tab([0, -4, -12, -21, -27, -31, -34, -35, -32, -25, -14, -4, 0]), tab([0, -7, -13, -18, -24, -33, -41, -43, -38, -28, -15, -4, 0]), tab([0, -6, -12, -19, -28, -38, -46, -48, -43, -32, -18, -6, 0]), tab([0, -5, -11, -19, -29, -40, -49, -52, -47, -36, -20, -7, 0])],
  knee: [tab([0, 10, 28, 43, 53, 58, 58, 54, 46, 34, 19, 5, 0]), tab([0, 23, 45, 62, 73, 78, 76, 67, 53, 36, 18, 5, 0]), tab([0, 22, 44, 62, 76, 84, 83, 74, 58, 39, 20, 5, 0]), tab([0, 25, 52, 73, 89, 98, 96, 84, 67, 46, 24, 7, 0])],
  fet: [tab([0, 9, 23, 34, 40, 42, 42, 38, 31, 22, 12, 4, 0]), tab([0, 26, 50, 62, 66, 66, 64, 60, 53, 42, 26, 10, 0]), tab([0, 25, 50, 65, 71, 72, 70, 65, 56, 43, 27, 10, 0]), tab([0, 26, 55, 72, 80, 82, 79, 72, 62, 47, 29, 11, 0])],
  hoof: [tab([0, 10, 22, 28, 30, 30, 28, 24, 16, 4, -10, -11, 0]), tab([0, 6, 12, 18, 24, 27, 27, 25, 21, 12, -3, -12, 0]), tab([0, 6, 13, 20, 25, 28, 28, 25, 19, 9, -6, -13, 0]), tab([0, 6, 13, 20, 26, 29, 29, 26, 20, 9, -7, -14, 0])]
}
const HIND = {
  thigh: [tab([0, -3, -7, -11, -14, -15, -15, -13, -10, -7, -4, -1, 0]), tab([0, -2, -6, -10, -13, -15, -16, -15, -12, -9, -5, -2, 0]), tab([0, -1, -4, -8, -11, -14, -16, -16, -14, -10, -6, -2, 0]), tab([0, -1, -4, -8, -12, -16, -19, -19, -17, -13, -8, -3, 0])],
  gask: [tab([0, 8, 17, 25, 30, 32, 31, 28, 23, 16, 9, 3, 0]), tab([0, 9, 20, 30, 38, 43, 43, 38, 29, 19, 10, 4, 0]), tab([0, 8, 18, 28, 36, 41, 42, 39, 33, 24, 15, 7, 0]), tab([0, 9, 21, 33, 43, 50, 51, 47, 38, 27, 16, 7, 0])],
  cann: [tab([0, -4, -9, -14, -18, -21, -23, -23, -21, -16, -10, -4, 0]), tab([0, -2, -4, -5, -6, -10, -17, -23, -25, -21, -14, -6, 0]), tab([0, -1, -2, -4, -8, -14, -21, -27, -29, -26, -19, -9, 0]), tab([0, -1, -3, -7, -13, -21, -28, -33, -34, -29, -20, -9, 0])],
  fet: [tab([0, 14, 32, 45, 52, 54, 52, 46, 37, 26, 14, 5, 0]), tab([0, 28, 48, 58, 62, 64, 64, 60, 52, 40, 25, 10, 0]), tab([0, 24, 44, 57, 63, 65, 63, 58, 49, 37, 23, 9, 0]), tab([0, 24, 46, 60, 68, 71, 69, 63, 53, 40, 25, 10, 0])],
  hoof: [tab([0, 8, 16, 20, 22, 22, 21, 18, 12, 4, -6, -8, 0]), tab([0, 7, 13, 17, 19, 20, 20, 19, 16, 9, -3, -9, 0]), tab([0, 7, 14, 18, 20, 21, 20, 18, 14, 6, -5, -10, 0]), tab([0, 7, 14, 19, 22, 23, 22, 20, 15, 6, -6, -11, 0])]
}
const SOLE = .069, TOE = [[-.07, .085], [-.07, .1]] // how high the hoof's bone sits above the ground, and from there to the toe [up, forward]
const NAMES = ['LH', 'LF', 'RH', 'RF'], HEAVY = [[.05, .24, .42, .46, .54], [.05, .2, .36, .4, .46]], still = v => Math.abs(v) < .2 // how far a fetlock sinks under weight at each gait

/* ---------- small maths, without making garbage ---------- */
class Q { constructor() { this.x = this.y = this.z = 0; this.w = 1 } }
function qe(q, x, y, z) { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); q.x = d * b * c + a * e * f; q.y = a * e * c - d * b * f; q.z = a * b * f + d * e * c; q.w = a * b * c - d * e * f; return q } // turn about Y, then X, then Z (yaw, pitch, roll): order 'YXZ'
function qm(o, a, b) { const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z; o.x = x; o.y = y; o.z = z; o.w = w; return o }
function qi(o, a) { o.x = -a.x; o.y = -a.y; o.z = -a.z; o.w = a.w; return o }
function qv(o, q, x, y, z) { const a = q.w * x + q.y * z - q.z * y, b = q.w * y + q.z * x - q.x * z, c = q.w * z + q.x * y - q.y * x, d = -q.x * x - q.y * y - q.z * z; o.x = a * q.w - d * q.x - b * q.z + c * q.y; o.y = b * q.w - d * q.y - c * q.x + a * q.z; o.z = c * q.w - d * q.z - a * q.y + b * q.x; return o }
function qs(o, a, t) { const s = a.w < 0 ? -1 : 1, x = a.x * s * t, y = a.y * s * t, z = a.z * s * t, w = 1 - t + a.w * s * t, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o.x = x * l; o.y = y * l; o.z = z * l; o.w = w * l; return o } // part of a turn
const V = () => ({ x: 0, y: 0, z: 0 }), t1 = V(), t2 = V(), t3 = V(), q1 = new Q(), q2 = new Q(), q3 = new Q()
const ry = (y, z, a) => y * Math.cos(a) - z * Math.sin(a), rz = (y, z, a) => y * Math.sin(a) + z * Math.cos(a) // turn a point in the leg's own plane

// Two lengths joined by a joint that bends one way: the turn of each from rest so the end meets (dy, dz). Returns how far out of reach it is.
const two = { a: 0, b: 0 }
function reach(ay, az, by, bz, dy, dz, way, most) {
  const la = Math.hypot(ay, az), lb = Math.hypot(by, bz); let d = Math.hypot(dy, dz), over = 0; const far = (la + lb) * most, close = Math.abs(la - lb) * 1.02 + .02
  if (d > far) { over = d - far; dy *= far / d; dz *= far / d; d = far } else if (d < close) { dy *= close / d; dz *= close / d; d = close }
  const to = Math.atan2(dz, dy), c = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), at = to + way * Math.acos(c), ey = la * Math.cos(at), ez = la * Math.sin(at)
  two.a = turn(at - Math.atan2(az, ay)); two.b = turn(Math.atan2(dz - ez, dy - ey) - Math.atan2(bz, by)); return over
}
const turn = a => a - 2 * PI * Math.round(a / (2 * PI))
// A weight on a spring, for things that follow late.
function spring(o, to, w, z, dt) { const n = dt > .017 ? Math.ceil(dt / .013) : 1, h = dt / n; for (let i = 0; i < n; i++) { o.v += (w * w * (to - o.x) - 2 * z * w * o.v) * h; o.x += o.v * h } return o.x }
const S = (x = 0) => ({ x, v: 0 })

export class Mover {
  constructor(bones, riderBones = null, { size = 1 } = {}) {
    this.b = bones; this.r = riderBones; this.size = size; this.onStep = null
    this.seat = { x: 0, y: 1.72, z: -.09, pitch: 0, roll: 0 }; this.eye = { x: 0, y: 2.47, z: .06, pitch: 0, roll: 0 }
    const at = this.at = {}; for (const set of [bones, riderBones]) if (set) for (const n in set) { const all = Object.values(set); let o = set[n], x = 0, y = 0, z = 0; while (o && all.includes(o)) { x += o.position.x; y += o.position.y; z += o.position.z; o = o.parent } at[n] = { x, y, z } }
    const from = (a, b) => ({ x: at[b].x - at[a].x, y: at[b].y - at[a].y, z: at[b].z - at[a].z })
    this.legs = NAMES.map((name, i) => {
      const s = name[0], hind = name[1] === 'H', list = (hind ? ['thigh', 'gaskin', 'cannonH', 'pasternH', 'hoofH'] : ['shoulder', 'arm', 'forearm', 'cannon', 'pastern', 'hoof']).map(n => n + s), v = list.slice(1).map((n, k) => from(list[k], n)), last = at[list[list.length - 1]]
      return { name, i, hind, s: s === 'L' ? 1 : -1, bones: list.map(n => bones[n]), v, root: at[list[0]], off: last.x - at[list[0]].x, nx: Math.abs(last.x), nz: hind ? -.8 : .3, c: 0, d: .6, down: true, x: 0, z: 0, y: 0, yaw: 0, ey: 0, first: true, q: new Float64Array(7), lo: new Float64Array(7), td: new Float64Array(7), vel: new Float64Array(7), was: new Float64Array(7), over: 0, gz: 0, gx: 0, gyaw: 0, loyaw: 0, tyaw: 0, t: 0, cs: 0, ck: 0, cr: 0, ct: 0, hard: 0, at: 1, near: 0, touch: false, fly: false, mend: false, short: 0, hang: 0 }
    })
    this.body = new Q(); this.bp = V(); this.chest = new Q(); this.cp = V(); this.hips = new Q(); this.hp = V(); this.loin = new Q(); this.lp = V()
    this.g = 0; this.side = -1; this.turn = 0; this.lean = 0; this.slope = 0; this.col = 0; this.ph = 0; this.phi = 0; this.px = this.pz = 0; this.landed = 99; this.idle = 0; this.taking = false; this.fresh = true; this.time = 0; this.old = null
    this.w = new Float64Array(5); this.hy = S(); this.hp_ = S(); this.jump = { on: false, t: 9, dur: .5, rise: 0, scope: 0, tuck: 1, y0: 0, v0: 0, p0: 0, pv0: 0, up: 0, down: 0, trail: null }; this.gather = 0; this.ready = 0; this.cyc = 1; this.tk = 1; this.sc = .3; this.wait = 0
    this.neck = S(); this.poll = S(); this.yaw = S(); const P = () => ({ x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0 }); this.tail = Array.from({ length: 6 }, () => [S(), S()]); this.mane = Array.from({ length: 5 }, () => [S(), S(), P()]); this.dock = P(); this.sw = { at: 2, t: 9, way: 1, big: 1 }; this.crests = Array.from({ length: 5 }, V); this.crestPitch = new Float64Array(5); this.seed = 1234
    this.rest = { x: 0, t: 1, on: false, leg: 2 }; this.toss = { at: 9, t: 9 }; this.gaze = { at: 4, y: 0, p: 0 }; this.ears = [S(), S(), S(), S()]; this.ear = { l: 0, r: 0, at: 1 }; this.sh = { y: 0, v: 0, pitch: 0, turn: 0, bow: 0, bend: 0 }; this.over = { low: 0, z: 0, far: 0, t: 0, short: 0 }; this.f1 = new Float64Array(7); this.f2 = new Float64Array(7); this.kf = .6; this.off = { q: new Float64Array(80), side: 1, x: 0, y: 0, z: 0, h: 0, v: 0, top: 1.8, head: 1 }; this.eq = new Q(); this.nq = new Q(); this.np = V(); this.bit = V(); this.npitch = 0; this.R = { q: new Q(), p: V(), cq: new Q(), cp: V(), s: V(), up: 0, fold: S(), y: S(), z: S(), hz: S(), hy: S(), first: true, hand: [[S(), S(), S()], [S(), S(), S()]] }
  }
  rnd() { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff }

  update(dt, s) {
    dt = clamp(dt, 1e-4, .1); this.time += dt
    if (Math.abs(s.x - this.px) + Math.abs(s.z - this.pz) > Math.abs(s.speed) * dt * 3 + 1) this.fresh = true; this.px = s.x; this.pz = s.z // put somewhere else
    this.settle(dt, s); this.clocks(dt, s); this.trunk(dt, s); for (let i = 0; i < 4; i++) this.leg(this.legs[i], dt, s); this.head(dt, s); this.hair(dt, s); if (this.r) this.rider(dt, s); this.camera(dt, s); this.fresh = false
  }

  /* ---------- what it's doing ---------- */
  settle(dt, s) {
    const f = this.fresh, k = f ? 1 : ease(.07, dt), v = s.speed / this.size; this.v = v; this.landed = s.air ? 0 : s.landed >= 0 ? s.landed : this.landed + dt; this.idle = Math.abs(v) < .05 && Math.abs(s.turn) < .1 ? Math.max(this.idle + dt, s.idle || 0) : 0 // other people's horses come without some of these
    this.g += (s.gait - this.g) * k; this.col += ((s.collect || 0) - this.col) * (f ? 1 : ease(.2, dt)); this.turn += (s.turn - this.turn) * (f ? 1 : ease(.09, dt))
    const g = this.g, w = this.w; w[0] = clamp(1 - g, 0, 1); for (let i = 1; i < 5; i++) w[i] = clamp(1 - Math.abs(g - i), 0, 1)
    this.len = (s.length > 0 ? s.length : stride(s.speed, s.gait)) / this.size
    const lean = clamp(.8 * Math.atan(v * this.turn / G), -.32, .32); this.lean += (lean - this.lean) * (f ? 1 : ease(.12, dt))
    // which leg leads. It only matters at a canter, so at slower gaits it waits
    const want = s.lead < 0 ? -1 : 1; if (f || (want !== this.side && (g > 2.04 || this.jump.on))) this.side = want
    // the jump: how close it is, then how far through it
    const j = this.jump; if (s.air) { if (!j.on) { j.on = true; j.dur = s.air.dur; j.rise = s.air.rise / this.size; j.scope = s.air.scope || 0; j.tuck = s.air.tuck ?? 1; j.trail = s.trail; j.y0 = this.hy.x; j.v0 = this.hy.v; j.p0 = this.hp_.x; j.pv0 = this.hp_.v; this.plan(s) } j.t = s.air.t; j.trail = s.trail || j.trail } else if (j.on) { j.t = j.dur + this.landed; if (this.landed > .55) { j.on = false; j.t = 9 } }
    if (s.refuse > 0) this.old = s.near; else if (s.near !== this.old) this.old = null // once it has said no, the count left over means nothing
    const n = s.near == null || s.air || s.refuse > 0 || s.near === this.old ? null : s.near; this.wait = n === 0 ? this.wait + dt : 0
    const want2 = n == null || this.wait > .05 || g < 2.3 ? 0 : 1 - step(.04, .3, n), want3 = n == null || this.wait > .05 || g < 2.3 ? 0 : 1 - step(.2, .5, n); this.ready += (Math.max(want2, s.air ? 1 : 0) - this.ready) * (f ? 1 : ease(.03, dt)); this.gather += (want3 - this.gather) * (f ? 1 : ease(.06, dt)); this.n = n; const f2 = f ? 1 : ease(.05, dt); this.tk += (((j.on ? j.tuck : 1) - this.tk)) * f2; this.sc += ((j.on ? j.scope : s.scope ?? .35) - this.sc) * f2
  }

  /* ---------- when each foot is down ---------- */
  clocks(dt, s) {
    const w = this.w, v = this.v, j = this.jump, g = this.g, back = v < -.03, round = Math.abs(this.turn) * .85 * clamp(1 - Math.abs(v) / .8, 0, 1), still = Math.abs(v) + round < .2 && !s.air
    // the inner phase goes with the one given, and carries on by itself when backing or turning on the spot
    let dp = near0(s.phase - this.ph); this.ph = s.phase; if (this.fresh || (this.landed < dt * 1.5 && !s.air)) { dp = 0; this.phi = s.phase } dp = clamp(Math.abs(dp), 0, .2) + round * dt * 2; this.phi += dp
    if (s.air) { if (!j.up_) { j.up_ = true; j.from = this.phi > .62 ? this.phi - 1 : this.phi } this.phi = lerp(j.from, .62, clamp(s.air.t / s.air.dur, 0, 1)) } else j.up_ = false
    const off0 = near0(this.phi - s.phase); if (g > 1.9 && !back && !s.air) this.phi -= clamp(off0, -.35 * dp, .35 * dp); this.phi -= Math.floor(this.phi); const phase = this.phi
    this.rate = dp > 0 ? dp / dt : 0; const gi = clamp(g, 1, 4), i0 = Math.min(2, (gi | 0) - 1), t = gi - 1 - i0, take = this.n != null && this.wait <= .05 && g > 2.3; let up = 0; for (const l of this.legs) if (!l.down) up++
    this.taking = j.on ? j.t < j.dur * .6 : take && this.n < .16 // leaving the ground, so a foot that lifts now folds for the fence
    for (const l of this.legs) {
      const role = this.side < 0 ? l.i : (l.i + 2) % 4; let off = lerp(LAND[role][i0], LAND[role][i0 + 1], t); if (back) off = role === 0 || role === 3 ? 0 : .5
      if (role === 2 && this.gather > 0) off = lerp(off, .04, this.gather) // the hind legs come together for the push
      const usual = lerp(USUAL[i0], USUAL[i0 + 1], t), d = back ? .62 : clamp(lerp(STAND[i0], STAND[i0 + 1], t) * Math.pow(this.len / usual, -.4), .2, .72); if (l.down && l.c < l.d) l.c *= d / l.d; else if (!l.down) l.c = clamp(d + (l.c - l.d) * (1 - d) / (1 - l.d), d, .9999); l.d = d; l.role = role
      if (this.taking && !l.hind && !l.down && !l.fly && (j.on || this.n < .1)) { l.fly = true; this.due(l); this.keep(l, dt) }
      if (l.fly) { this.flight(l, dt, s); continue }
      const to = phase - off - Math.floor(phase - off)
      if (this.fresh) { l.c = to; l.down = still || to < d; if (still) l.c = Math.min(to, d * .8); else if (!l.down) l.lo.set(l.q); l.t = 0; continue }
      let e = near0(to - l.c); if (e < -.42) e += 1; let rate = dp * (1 + (l.down ? clamp(4 * e, -.15, .45) : clamp(5 * e, -.5, 1.1)))
      if (s.refuse > .02) rate = l.down ? 0 : Math.max(rate, (1 - d) * dt / .22)
      if (!l.down) rate = Math.max(rate, (1 - d) * dt / (still ? .55 : .7)); else if (still) { rate = 0; l.c = Math.max(Math.min(l.c, d * .8), l.c - 1.3 * dt) } // a foot in the air always comes down
      // take-off: hind feet get down in time, forefeet leave
      if (take && this.ready > .3) { if (l.hind) { if (!l.down) rate = Math.max(rate, (1 - l.c) * dt / Math.max(.02, this.n - .02)); else rate = Math.max(0, d - l.c) * dt / (this.n + .07) } else if (l.down && this.n < .1) rate = Math.max(rate, (d - l.c) * dt / Math.max(.012, this.n - .03)) }
      l.c += rate; l.rate = rate / dt
      if (l.down) {
        const bad = still && s.refuse < .02 && up < 1 && (Math.hypot(l.gz - l.nz, l.gx - l.s * l.nx) > .1 || Math.abs(l.gyaw) > .22) || s.refuse > .02 && l.hind && v > .4 && l.gz < l.nz - .08 && this.legs[(l.i + 2) % 4].down, far = l.over > (j.on ? .012 : .03) && l.gz < l.nz // squaring up, stepping under to stop, or stretched as far as it goes
        if (s.air && l.hind) l.c = far || j.t > .068 ? d : Math.min(d * .995, l.c - rate + (d - l.c + rate) * Math.min(1, dt / Math.max(.004, .07 - j.t + dt))) // the push lasts a moment into the jump
        if (l.c >= d || bad || far) { l.down = false; this.keep(l, dt); l.loyaw = l.gyaw; l.fly = this.taking; if (l.fly) this.due(l); l.c = clamp(l.c, d, .99); up++ }
      } else if (l.c >= 1 && l.short > .03 && l.hang < .25) { l.c = .9999; l.hang += dt // the ground is still out of reach
      } else if (l.c >= 1) { l.hang = 0; l.c = Math.min(l.c - 1, d * .5); l.down = l.first = true; l.hard = clamp(.26 + .095 * Math.abs(v), .26, .95) * (l.hind ? .9 : 1) }
    }
  }
  keep(l, dt) { l.lo.set(l.q); for (let i = 0; i < 7; i++) l.vel[i] = clamp((l.q[i] - l.was[i]) / dt, -11, 11); l.t = 0 } // remembers how a leg is and which way it's going
  // Over a fence: when this leg lands. The trailing foreleg first, then the leading one, then the hind pair.
  due(l) { const j = this.jump, T = this.len / Math.max(this.v, 3); l.at = j.dur + (l.role === 1 ? 0 : l.role === 3 ? .065 + .02 * j.scope : l.role === 0 ? .36 * T : .36 * T + .06); if (l.hind && j.on) l.at = Math.max(l.at, (j.pastH || 0) + .2 + (l.role ? .05 : 0)) }
  flight(l, dt, s) {
    const j = this.jump; this.due(l); l.c = clamp(l.d + (1 - l.d) * .5, l.d, .999)
    if (!j.on) { if (this.n == null || this.wait > .05) { l.fly = false; l.mend = true; l.vel.fill(0); l.c = l.d + (1 - l.d) * .45 } return } // it isn't going after all, so the leg joins an ordinary stride again
    if (j.t >= l.at - .001 || (l.touch && j.t > j.dur - (l.hind ? -.1 : .02))) { l.c = 0; l.fly = false; l.down = l.first = true; l.hard = l.role === 1 ? 1 : .9 }
  }
  root(l, o) { const p = l.hind ? this.hips : this.chest, a = l.hind ? this.hp : this.cp, A = l.hind ? this.at.hips : this.at.chest; qv(o, p, 0, l.root.y - A.y, l.root.z - A.z); o.y += a.y; o.z += a.z; return o }
  // Where a leg's hoof is, from its angles, in the horse's frame.
  hoof(l, o) { const p = l.hind ? this.hips : this.chest, a = l.hind ? this.hp : this.cp, c = l.hind ? 'hips' : 'chest', q = l.q; let y = 0, z = 0; for (let i = 0; i < l.v.length; i++) { y += ry(l.v[i].y, l.v[i].z, q[i]); z += rz(l.v[i].y, l.v[i].z, q[i]) } const si = Math.sin(q[6]), co = Math.cos(q[6]); l.py = y; l.pz = z; qv(o, p, l.root.x - this.at[c].x + l.off * co - y * si, l.root.y - this.at[c].y + l.off * si + y * co, l.root.z - this.at[c].z + z); o.x += a.x; o.y += a.y; o.z += a.z; return o }

  /* ---------- body ---------- */
  trunk(dt, s) {
    const w = this.w, p = this.phi, j = this.jump, sd = this.side, v = this.v, air = j.on, c = w[3], ga = w[4], T = w[2], W = w[1], q = this.cyc += ((air ? step(j.dur + .08, j.dur + .45, j.t) : 1 - this.ready) - this.cyc) * (this.fresh ? 1 : ease(.03, dt))
    // the ride of each gait: up and down, nose up and down (plus is nose down), side to side
    let y = 0, pitch = 0, sway = 0, roll = 0, yaw = 0, loin = 0, loinYaw = 0, loinRoll = 0, chest = 0, surge = 0
    y += osc(2 * p, .004 * W, .12) + osc(2 * p, .042 * T, .4) + (osc(p, .056 * c, .93) + osc(p, .05 * ga, .87)) * q
    pitch += osc(2 * p, .028 * W, .62) + osc(2 * p, .008 * T, .1) - (osc(p, .078 * c, .16) + osc(2 * p, .012 * c, .1) + osc(p, .052 * ga, .1)) * q
    surge += osc(p, .02 * c, .55) * q
    loin += osc(2 * p, .012 * W, .2) + osc(2 * p, .02 * T, .02) - (osc(p, .085 * c, .02) + osc(p, .2 * ga, .93)) * q; chest += (osc(p, .03 * c, .3) + osc(p, .06 * ga, .4)) * q
    const flip = sd < 0 ? 1 : -1; roll += flip * (osc(p, .028 * W, .3) + osc(p, .018 * T, .2)); loinRoll += flip * (osc(p, .055 * W, .3) + osc(p, .045 * T, .2) + osc(p, .03 * c, .2)); loinYaw += flip * (osc(p, .06 * W, .04) + osc(p, .035 * T, .04) - osc(p, .025 * c, .1)); sway += flip * osc(p, .016 * W + .008 * T, .3); yaw += flip * (osc(p, -.018 * W, .3)) + sd * -.02 * (c + ga)
    // gathering for a fence, then the jump itself
    const gz = this.gather; y -= .045 * gz * (1 - this.ready * .6); pitch += .03 * gz * (1 - this.ready); loin -= .09 * gz
    this.arc(dt, s); y += this.hy.x - .012 * W - .022 * T - .034 * c - .075 * ga; pitch += this.hp_.x; loin += this.bend || 0; chest += this.bow || 0
    // stopping in front of a fence: sits down behind
    const r = s.refuse || 0, sl = clamp(v / 2.5, 0, 1) * Math.min(1, r * 2); y -= r * .03 + .15 * sl; pitch -= r * .03 + .13 * sl; loin -= r * .05 + .3 * sl; surge -= r * .03 + .1 * sl
    // hills
    const gr = s.ground, h = s.heading, si = Math.sin(h) * this.size, co = Math.cos(h) * this.size; let slope = 0; if (gr && !s.air) slope = Math.atan((gr(s.x + si * .45, s.z + co * .45) - gr(s.x - si * .85, s.z - co * .85)) / (1.3 * this.size)); this.slope += (slope - this.slope) * (this.fresh ? 1 : ease(.1, dt)); pitch -= this.slope * .92
    // breathing, and shifting its weight when it stands
    const br = Math.sin(this.time * (1.5 + .3 * W)) * (1 - clamp(this.g / 2, 0, 1)); y += br * .0022; chest += br * .004; const id = w[0] * step(2, 5, this.idle), R = this.rest; R.t -= dt; if (R.t < 0) { R.on = !R.on; R.t = R.on ? 9 + 9 * this.rnd() : 2 + 3 * this.rnd(); if (R.on) R.leg = R.leg ? 0 : 2 } R.x += ((R.on && id > .5 && still(this.turn * 3) ? 1 : 0) - R.x) * ease(id > .5 ? .45 : .12, dt); if (R.x > .001) { const k = R.x * (R.leg ? 1 : -1); loinRoll += k * .075; sway -= k * .02; y -= R.x * .008 } // rests one hind leg, then the other
    const L = this.lean, B = this.at.body, H = B.y, bp = this.bp, to = this.turn * clamp(this.len, 1, 4) * .045 * clamp(Math.abs(v) + .4, 0, 1.4)
    bp.x = sway + Math.sin(L) * H; bp.y = H + y + H * (Math.cos(L) - 1) * .9 - .11 * Math.abs(L); bp.z = B.z + surge; qe(this.body, pitch, yaw, -L * .95 + roll); this.pitch = pitch; const bend = clamp(this.turn * clamp(.4 + v * .1, .4, 1), -1.3, 1.3)
    qe(q1, loin * .5, -bend * .035 + loinYaw * .5, loinRoll * .4); qm(this.loin, this.body, q1); this.set('body', this.body); this.b.body.position.set(bp.x, bp.y, bp.z); this.set('loin', q1); this.join(this.lp, bp, this.body, 'body', 'loin')
    qe(q1, loin * .5, -bend * .035 + loinYaw * .5, loinRoll * .6); qm(this.hips, this.loin, q1); this.set('hips', q1); this.join(this.hp, this.lp, this.loin, 'loin', 'hips')
    qe(q1, chest, bend * .05, 0); qm(this.chest, this.body, q1); this.set('chest', q1); this.join(this.cp, bp, this.body, 'body', 'chest'); this.hipPitch = pitch + loin; this.chestPitch = pitch + chest; this.bending = bend
  }
  join(o, p, q, a, b) { const A = this.at[a], B = this.at[b], x = p.x, y = p.y, z = p.z; qv(o, q, B.x - A.x, B.y - A.y, B.z - A.z); o.x += x; o.y += y; o.z += z } // where bone b sits, hanging from a
  set(n, q) { this.b[n].quaternion.set(q.x, q.y, q.z, q.w) }

  /* ---------- over a fence ---------- */
  // The shape every jump aims for, `t` seconds after the hind feet leave: height, tilt, and how the back rounds in front (bow) and behind (bend).
  shape(t, o) {
    const j = this.jump, top = j.rise, u = clamp(t / j.dur, 0, 1), A0 = .1 + .43 * top, A1 = j.down = .08 + .31 * top, e = u < .5 ? .4 * top : j.end = .08 * top + .03, big = .4 + j.scope
    o.y = e + (top - e) * 4 * u * (1 - u); o.v = (top - e) * 4 * (1 - 2 * u) / j.dur; o.pitch = lerp(-A0, A1, u); if (t > j.dur) { o.y -= Math.min(o.y, 3 * (t - j.dur)); o.pitch *= clamp(1 - 2 * (t - j.dur), 0, 1) } o.turn = (A0 + A1) / j.dur
    o.bow = .1 * big * Math.sin(PI * clamp((u - .02) / .9, 0, 1)); o.bend = -.13 * big * Math.sin(PI * clamp(u / .75, 0, 1)) + (.084 + .19 * j.scope) * Math.sin(PI * clamp((u - .5) / .5, 0, 1)); return o
  }
  arc(dt, s) {
    const j = this.jump, hy = this.hy, hp = this.hp_, o = this.sh; this.bend = this.bow = 0
    if (j.on && j.t < j.dur) { // it starts from wherever the body is and flows into the shape
      this.shape(0, o); const y0 = j.y0 - o.y, v0 = j.v0 - o.v, p0 = j.p0 - o.pitch, w0 = j.pv0 - o.turn, k = 1 - clamp(j.t / (.42 * j.dur), 0, 1), m = 1 - clamp(j.t / (.4 * j.dur), 0, 1); this.shape(j.t, o)
      const y = o.y + y0 * k * k * (3 - 2 * k) + v0 * j.t * k * k, pi = o.pitch + p0 * m * m * (3 - 2 * m) + w0 * j.t * m * m; hy.v = (y - hy.x) / dt; hy.x = y; hp.v = (pi - hp.x) / dt; hp.x = pi; this.bow = o.bow; this.bend = o.bend
    } else if (j.on) { spring(hy, 0, 13, .72, dt); spring(hp, 0, 11.5, .85, dt); this.bend = -.16 * Math.sin(PI * clamp((j.t - Math.max(j.dur + .02, j.pastH || 0)) / .32, 0, 1)) * (.4 + j.scope) }
    else { const n = this.n, up = n != null && this.wait <= .05 && this.g > 2.3 ? clamp((.24 - n) / .24, 0, 1) : 0, big = s.rise > 0 ? s.rise / this.size : .7; spring(hy, .42 * big * up * up, up ? 34 : 13, up ? 1 : .8, dt); spring(hp, -(.1 + .43 * big) * sm(up), up ? 32 : 12, up ? 1 : .9, dt) } // the forehand comes up as the last stride ends
    if (j.on && j.raise > 0) this.bend += j.raise * Math.sin(PI * clamp((j.t - j.pastH + .26) / .4, 0, 1)) // and the quarters a little more over a wide one
  }
  // Worked out once as it takes off: how tightly each pair must fold to pass just over this fence, or to hit it, and when each is past.
  plan(s) {
    const j = this.jump, a = s.air, K = this.size, v = Math.max(3, this.v), top = a.rise / (j.trail ? .9 : 1), h = a.h > 0 ? a.h / K : (top + .12) / .74, wide = a.spread >= 0 ? a.spread / K : Math.max(0, j.dur > .366 + .215 * h ? j.dur * v - 2.3 - .25 * h : 0), far = a.far >= 0 ? a.far / K : Math.max(.95 + .12 * h, (v * j.dur - wide) / 2 - .12), own = .3 + .45 * j.scope, brush = j.tuck > .5 && j.tuck < .9
    const F = this.legs[1], H = this.legs[0], hitF = j.trail === 'fore', hitH = j.trail === 'hind', o = this.over
    const need = (l, make, front, back, want) => { // the least fold that does it
      for (let k = 0; k <= 1.001; k += .1) { make(k, l.td); let low = 9; for (let i = 0; i < 2; i++) { let tt = (far + (i ? back : front) - (l.hind ? -1.8 : .72)) / v; for (let n = 0; n < 3; n++) { this.at_(l, l.td, tt, o); tt = (far + (i ? back : front) - o.z) / v } low = Math.min(low, o.low - h) } o.t = (far + back - o.far) / v; o.short = low; if (low >= want) return k } return 1
    }
    const f = need(F, foldFore, 0, wide, hitF ? -.1 : brush ? .015 : .11), b = need(H, foldHind, 0, wide, hitH ? -.1 : brush ? .03 : .13), past = o.t; j.raise = hitH || brush ? 0 : clamp((.12 - o.short) / 1.2, 0, .17); j.kf = hitF ? Math.max(0, f - .1) : Math.max(own, f); j.kh = hitH ? Math.max(0, b - .1) : Math.max(own, b)
    j.pastF = (far + wide - .4) / v; j.overH = (far + .95) / v; j.pastH = hitH ? 0 : past + .012
  }
  // Lowest part of a leg with this shape at time t, and how far forward it is.
  at_(l, q, t, o) {
    const S = this.shape(t, this.sh), A = this.at, B = A.body, hind = l.hind; let y, z, tilt; const P = hind ? A.loin : A.chest; y = B.y - .034 + S.y + ry(P.y - B.y, P.z - B.z, S.pitch); z = B.z + rz(P.y - B.y, P.z - B.z, S.pitch)
    if (hind) { const m = S.pitch + S.bend / 2, H = A.hips; y += ry(H.y - P.y, H.z - P.z, m); z += rz(H.y - P.y, H.z - P.z, m); tilt = S.pitch + S.bend } else tilt = S.pitch + S.bow
    const base = hind ? A.hips : A.chest, v = l.v, n = v.length; y += ry(l.root.y - base.y, l.root.z - base.z, tilt); z += rz(l.root.y - base.y, l.root.z - base.z, tilt); o.low = o.far = 9; const see = (Y, Z) => { if (Y < o.low) { o.low = Y; o.z = Z } if (Z < o.far) o.far = Z }
    for (let i = 0; i < n; i++) { y += ry(v[i].y, v[i].z, q[i] + tilt); z += rz(v[i].y, v[i].z, q[i] + tilt); if (i >= n - 3) see(y - .05, z) } const e = TOE[hind ? 1 : 0], A_ = q[n] + tilt; see(y + ry(e[0], e[1], A_), z + rz(e[0], e[1], A_)); see(y + ry(-.07, -.035, A_), z + rz(-.07, -.035, A_)); return o
  }

  /* ---------- legs ---------- */
  // What the leg looks like with its hoof at (x, y, z) in the horse's frame. `tip` is how far the heel is up, `sink` how far the pastern has
  // turned, `sh` how far the shoulder blade has, and `k` how far the knee is bent (fore) or the hock over the stifle (hind).
  solve(l, x, y, z, tip, sink, out, sh, k, more = 0) {
    const hind = l.hind, p = hind ? this.hips : this.chest, a = hind ? this.hp : this.cp, A = hind ? this.at.hips : this.at.chest, R = l.root, toe = TOE[hind ? 1 : 0]
    if (tip) { y += toe[0] - ry(toe[0], toe[1], tip); z += toe[1] - rz(toe[0], toe[1], tip) }
    qi(q3, p); qv(t2, q3, x - a.x, y - a.y, z - a.z); const cx = t2.x - (R.x - A.x), cy = t2.y - (R.y - A.y), cz = t2.z - (R.z - A.z), py = -Math.sqrt(Math.max(.01, cx * cx + cy * cy - l.off * l.off)); out[6] = turn(Math.atan2(cy, cx) - Math.atan2(py, l.off))
    return this.plane(l, py, cz, hind ? this.hipPitch : this.chestPitch, tip, sink, out, sh, k, false, more)
  }
  // The same in the leg's own plane, the hoof at (py, pz) from the leg's first joint. Gives back how far out of reach it is.
  plane(l, py, pz, tilt, tip, sink, out, sh, k, fixed, more = 0) {
    const v = l.v, pa = v[v.length - 1], rp = sink - tilt, fy = py - ry(pa.y, pa.z, rp), fz = pz - rz(pa.y, pa.z, rp); let over
    if (l.hind) { over = reach(v[0].y + ry(v[2].y, v[2].z, k), v[0].z + rz(v[2].y, v[2].z, k), v[1].y, v[1].z, fy, fz, -1, .984); out[0] = two.a; out[1] = two.b; out[2] = two.a + k; out[3] = rp; out[4] = tip - tilt - (fixed ? 0 : this.slope); return over }
    const by = v[2].y + ry(v[3].y, v[3].z, k), bz = v[2].z + rz(v[3].y, v[3].z, k), arm = v[1], la = Math.hypot(arm.y, arm.z), lb = Math.hypot(by, bz), most = (la + lb) * .977, easy = Math.sqrt(la * la + lb * lb + 2 * la * lb * .755)
    if (!fixed) { const ls = Math.hypot(v[0].y, v[0].z), d = Math.hypot(fy, fz), to = turn(Math.atan2(fz, fy) - Math.acos(clamp((ls * ls + d * d - easy * easy) / (2 * ls * d), -1, 1)) - Math.atan2(v[0].z, v[0].y)); sh += clamp((to - sh) * .6, -.2, .2) + more }
    let sy = ry(v[0].y, v[0].z, sh), sz = rz(v[0].y, v[0].z, sh)
    if (!fixed && Math.hypot(fy - sy, fz - sz) > most) { // the shoulder blade gives a little to let it reach
      const ls = Math.hypot(v[0].y, v[0].z), d = Math.hypot(fy, fz), a = Math.atan2(fz, fy), r = Math.atan2(v[0].z, v[0].y), to = turn(a - Math.acos(clamp((ls * ls + d * d - most * most) / (2 * ls * d), -1, 1)) - r); sh += clamp(to - sh, -.32, .32); sy = ry(v[0].y, v[0].z, sh); sz = rz(v[0].y, v[0].z, sh)
    }
    over = reach(arm.y, arm.z, by, bz, fy - sy, fz - sz, 1, .977); out[0] = sh; out[1] = two.a; out[2] = two.b; out[3] = two.b + k; out[4] = rp; out[5] = tip - tilt - (fixed ? 0 : this.slope); return over
  }
  leg(l, dt, s) {
    const w = this.w, h = s.heading, si = Math.sin(h), co = Math.cos(h), K = this.size, q = l.q, hind = l.hind, n = hind ? 4 : 5, v = this.v, j = this.jump, g = clamp(this.g, 0, 4), tilt = hind ? this.hipPitch : this.chestPitch, toe = TOE[hind ? 1 : 0]; l.was.set(q); l.nz = hind ? lerp(-.84, -.78, w[0]) - .035 * w[2] : lerp(.2, .27, w[0]) + .04 * w[2] // a trotting hind foot lands where the forefoot has only just left, so they're set a little further apart
    // where this foot belongs under the body, and where it will meet the ground. Turning on the spot, one foot steps over in front of the other
    const nx = l.s * (l.nx - .003 * clamp(Math.abs(v), 0, 10)), tau = this.rate > .05 ? Math.min(.5, .5 * l.d / this.rate) : 0, half = clamp(.5 * l.d * this.len, 0, .75) * Math.sign(v || 1) * clamp(Math.abs(v) / .5, 0, 1), a = clamp(this.turn * tau, -.6, .6), spin = Math.min(1, Math.abs(this.turn) * 1.2) * clamp(1 - Math.abs(v) / .8, 0, 1), over = l.s * this.turn * (hind ? 1 : -1) > 0, nz = l.nz + spin * (over ? .13 : -.04) + (hind ? .36 : .3) * Math.min(1, s.refuse * 2) * (.25 + .75 * clamp(Math.abs(v) / 2, 0, 1)), out = l.s * (hind ? .06 : .015)
    const tx = nx * Math.cos(a) + nz * Math.sin(a) + half * Math.sin(a) * .5, tz = -nx * Math.sin(a) + nz * Math.cos(a) + half; l.tyaw = a + out
    const heavy = HEAVY[hind ? 1 : 0], gi = Math.min(3, g | 0), load = lerp(heavy[gi], heavy[gi + 1], g - gi)
    if (l.down) {
      const st = clamp(l.c / l.d, 0, 1), go = 1 - w[0], wt = step(0, .42, st) - step(.5, .98, st), late = v < 0 ? 0 : clamp((st - (hind ? .68 : .74)) / (hind ? .32 : .26), 0, 1) * go
      let tip = (hind ? .8 : .66) * Math.pow(late, 1.8), sink = -(load + (j.on && !hind ? .13 : 0)) * lerp(.35, wt, go) - .05 * (1 - st) * go + (hind ? .42 : .38) * Math.pow(clamp((st - .66) / .34, 0, 1), 1.5) * go, k = hind ? lerp(-.03, -.13, st) * go : -.09 + .3 * late * late * late, y
      if (this.fresh) { const x0 = still(v) ? nx : tx, z0 = still(v) ? nz : lerp(tz, nz - half, st); l.x = s.x + (x0 * co + z0 * si) * K; l.z = s.z + (z0 * co - x0 * si) * K; l.yaw = h + out; l.y = s.ground ? s.ground(l.x, l.z) : 0; l.ey = l.cs = l.ck = l.cr = l.ct = 0; l.first = false }
      let sh = 0
      if (l.first) { // it stays where it came down, and keeps the shape it had, which then eases into standing
        this.hoof(l, t1); this.root(l, t3); const kept = l.my && Math.abs(l.my - t3.y) < .2 ? .5 : 0; l.my = lerp(t3.y, l.my || 0, kept); l.mz = lerp(t3.z, l.mz || 0, kept); l.mt = lerp(tilt, l.mt || 0, kept); const t0 = q[n] + tilt + this.slope; t1.y -= toe[0] - ry(toe[0], toe[1], t0); t1.z -= toe[1] - rz(toe[0], toe[1], t0); l.x = s.x + (t1.x * co + t1.z * si) * K; l.z = s.z + (t1.z * co - t1.x * si) * K; l.yaw = h + l.tyaw; l.y = s.ground ? s.ground(l.x, l.z) : 0; l.ey = Math.max(-.003, t1.y - (l.y - s.y) / K - SOLE)
        l.cs = 0; if (!hind) { this.solve(l, t1.x, t1.y, t1.z, t0, q[n - 1] + tilt, l.td, -.19 * (t1.z - l.nz) / .6, q[3] - q[2]); l.cs = q[0] - l.td[0] } l.ck = (hind ? q[2] - q[0] : q[3] - q[2]) - k; l.cr = q[n - 1] + tilt - sink; l.ct = t0 - tip; l.first = false; if (this.onStep) this.onStep(l.name, l.x, l.z, clamp(l.hard, 0, 1))
      } else { const m = 1 - ease(.045, dt); l.ey *= m; l.cs *= m; l.ck *= m; l.cr *= m; l.ct *= 1 - ease(.025, dt) }
      const dx = l.x - s.x, dz = l.z - s.z; let x = (dx * co - dz * si) / K, z = (dx * si + dz * co) / K
      if (s.refuse > .02 && v > .1 && z < nz) { const m = Math.min(nz - z, v * dt * .96); l.x += si * m * K; l.z += co * m * K; z += m } // skidding to a stop
      y = (l.y - s.y) / K + SOLE + l.ey; if (hind && this.rest.leg === l.i && this.rest.x > .001) { tip += .62 * this.rest.x; sink += .5 * this.rest.x } tip += l.ct; sink += l.cr; k += l.ck; if (!hind) sh = -.19 * (z - l.nz) / .6
      let over = this.solve(l, x, y, z, tip, sink, q, sh, k, l.cs); const may = j.on ? 1 : clamp((l.nz + .1 - z) / .2, 0, 1); for (let i = 0; i < 4 && over > 1e-4 && tip < 1.25 && may > 0; i++) { const m = Math.min(over / .085, .5) * may; tip += m; sink += m * .5; over = this.solve(l, x, y, z, tip, sink, q, sh, k, l.cs) } // the heel comes up when the leg can't stretch any more
      l.over = over; l.gz = z; l.gx = x; l.gyaw = turn(l.yaw - h); l.touch = false; this.pose(l, 1, l.gyaw)
    } else {
      l.t += dt; if (l.quick === undefined || l.t <= dt * 1.5) l.quick = 1; l.quick += (clamp((1 - l.d) / Math.max(.4, l.rate || 1) / .33, .55, 1) - l.quick) * ease(.03, dt); const u = clamp((l.c - l.d) / (1 - l.d), 0, 1), E = sm(u), lo = l.lo, td = l.td, amp = clamp(.42 + .58 * clamp(Math.abs(v) / 1.3, 0, 1), .3, 1) * (1 + .1 * this.col) * (v < -.03 ? .7 : 1) * l.quick, wi = Math.min(2, Math.max(0, (g | 0) - 1)), wt = clamp(g - 1 - wi, 0, 1), F = hind ? HIND : FORE
      if (l.gy === undefined || (l.tick = (l.tick || 0) + 1) % 3 === 0 || u > .8) { l.gy = s.ground ? s.ground(s.x + (tx * co + tz * si) * K, s.z + (tz * co - tx * si) * K) : 0 }
      this.solve(l, tx, (l.gy - s.y) / K + SOLE, tz, -.04, -.05, td, hind ? 0 : -.19 * (tz - l.nz) / .6, hind ? -.03 : -.09)
      if (l.my) { this.root(l, t3); const f = Math.max(this.ready, step(.04, .16, Math.abs(l.my - t3.y)) * step(.5, .95, u)), my = lerp(l.my, t3.y, f), mz = lerp(l.mz, t3.z, f), mt = lerp(l.mt, tilt, f), y = (l.gy - s.y) / K + SOLE - my, z = tz - mz; l.short = this.plane(l, ry(y, z, -mt), rz(y, z, -mt), mt, -.04, -.05, td, hind ? 0 : -.19 * (tz - l.nz) / .6, hind ? -.03 : -.09) }
      if (!l.fly) {
        const c = l.t < .1 ? l.t * (1 - l.t / .1) * (1 - l.t / .1) : 0, V = l.vel // it carries on the way it was going for a moment
        if (hind) { q[0] = lerp(lo[0], td[0], E) + amp * bump(F.thigh, wi, wt, u) + V[0] * c; q[1] = lerp(lo[1], td[1], E) + amp * bump(F.gask, wi, wt, u) + V[1] * c; q[2] = lerp(lo[2], td[2], E) + amp * bump(F.cann, wi, wt, u) + V[2] * c } else { q[0] = lerp(lo[0], td[0], E) + V[0] * c; q[1] = lerp(lo[1], td[1], E) + amp * bump(F.arm, wi, wt, u) + V[1] * c; q[2] = lerp(lo[2], td[2], E) + amp * bump(F.fore, wi, wt, u) + V[2] * c; q[3] = q[2] + lerp(lo[3] - lo[2], td[3] - td[2], E) + amp * bump(F.knee, wi, wt, u) + (V[3] - V[2]) * c }
        const m = n - 1; q[m] = q[m - 1] + lerp(lo[m] - lo[m - 1], td[m] - td[m - 1], E) + amp * bump(F.fet, wi, wt, u) + (V[m] - V[m - 1]) * c; q[n] = q[m] + lerp(lo[n] - lo[m], td[n] - td[m], E) + amp * bump(F.hoof, wi, wt, u) + (V[n] - V[m]) * c; q[6] = lerp(lo[6], td[6], E); if (l.mend) { l.mend = false; for (let i = 0; i < 7; i++) { lo[i] += (l.was[i] - q[i]) / (1 - E); q[i] = l.was[i] } }
      } else this.fold(l, dt, s)
      // never through the ground: if the hoof would be, the leg bends a little more
      this.hoof(l, t1); const A = q[n] + tilt, floor = (lerp(l.y, l.gy, E) - s.y) / K, low = t1.y + Math.min(ry(toe[0], toe[1], A), ry(-.07, -.035, A)) - floor, want = l.fly ? 0 : .014 * Math.sin(PI * u); l.touch = low < .004
      if (low < want) { this.plane(l, l.py + want - low, l.pz, 0, q[n], q[n - 1], q, q[0], hind ? q[2] - q[0] : q[3] - q[2], true) }
      l.over = 0; this.pose(l, Math.max(1 - sm(u / .35), step(.55, 1, l.fly ? l.near : u)), lerp(l.loyaw, l.tyaw, E))
    }
  }
  // What a leg does in the air: from how it left the ground to folded, and then out again to meet the landing.
  fold(l, dt, s) {
    const j = this.jump, q = l.q, lo = l.lo, td = l.td, on = j.on, t = on ? j.t : -(this.n ?? .1), T = l.at, left = T - t, hind = l.hind, n = hind ? 4 : 5, F = this.f1, D = this.f2, A = this.at, B = A.body; l.near = on ? 1 - clamp(left / .3, 0, 1) : 0
    // the pose it will land in, worked out for the body as it will be then
    const tilt = hind ? .02 : j.down || .2, P = hind ? A.hips : A.chest, y0 = B.y - .034 + (hind ? 0 : (j.end || .1) - (l.role === 3 ? .05 : 0)) + ry(P.y - B.y + l.root.y - P.y, P.z - B.z + l.root.z - P.z, tilt), z0 = B.z + rz(l.root.y - B.y, l.root.z - B.z, tilt), y = SOLE - y0, z = (hind ? (l.role === 0 ? -.45 : -.36) : l.role === 1 ? .46 : .6) - z0
    this.plane(l, ry(y, z, -tilt), rz(y, z, -tilt), tilt, -.04, -.06, td, hind ? 0 : -.2, hind ? -.03 : -.09)
    if (!hind) {
      const k = on ? j.kf : .6, a = sm(l.t / .17), b = on ? step(Math.min(T - .14, Math.max(.46 * j.dur, j.pastF - .02)), T, t) : 0; foldFore(this.kf += (k - this.kf) * ease(.03, dt), F); const slow = step(.2, 1, b), quick = step(0, .88, b), open = Math.sin(PI * b)
      q[0] = lerp(lerp(lo[0], F[0], a), td[0], slow); q[1] = lerp(lerp(lo[1], F[1], a), td[1], slow); q[2] = lerp(lerp(lo[2], F[2], a), td[2], slow) - .12 * open; q[3] = q[2] + lerp(lerp(lo[3] - lo[2], F[3] - F[2], sm(l.t / .13)), td[3] - td[2], quick)
      q[4] = q[3] + lerp(lerp(lo[4] - lo[3], F[4] - F[3], sm(l.t / .12)), td[4] - td[3], step(.1, .95, b)); q[5] = q[4] + lerp(lerp(lo[5] - lo[4], F[5] - F[4], a), td[5] - td[4], b) - .2 * open; q[6] = lerp(lo[6], -.02 * l.s, b) + l.s * .03 * open
    } else {
      // left behind, folded under, flicked up behind, then swung forward
      const a = sm(l.t / .2), k = on ? j.kh : .5, f = step(.06, .24, t), upBy = Math.min(.7 * j.dur, j.overH || 9), m1 = step(Math.min(.3 * j.dur, upBy - .2), upBy, t), m2 = step(Math.min(T - .17, Math.max(.84 * j.dur, (j.pastH || 0) - .035)), T, t), swing = Math.sin(PI * m2); foldHind(k, D); under(k, F)
      for (let i = 0; i < 3; i++) q[i] = lerp(lerp(lo[i], lerp(lerp(AWAY[i], F[i], f), D[i], m1), a), td[i], m2) + SWING[i] * swing
      q[3] = q[2] + lerp(lerp(lo[3] - lo[2], lerp(lerp(.5, 1.1, f), .85, m1), a), td[3] - td[2], step(.3, 1, m2)); q[4] = q[3] + lerp(lerp(lo[4] - lo[3], .3, a), td[4] - td[3], step(.4, 1, m2)); q[6] = lerp(lo[6], -.02 * l.s, m2) + l.s * .05 * Math.sin(PI * clamp(t / j.dur, 0, 1))
    }
  }
  // Puts a leg's angles on its bones. `flat` is how much the hoof is kept level from side to side and pointing at `yaw`.
  pose(l, flat, yaw) {
    const q = l.q, b = l.bones, n = b.length, p = l.hind ? this.hips : this.chest; qe(q3, 0, 0, q[6]); qe(q2, q[0], 0, 0); qm(q1, q3, q2); b[0].quaternion.set(q1.x, q1.y, q1.z, q1.w)
    for (let i = 1; i < n - 1; i++) { const a = (q[i] - q[i - 1]) / 2; b[i].quaternion.set(Math.sin(a), 0, 0, Math.cos(a)) }
    const a = (q[n - 1] - q[n - 2]) / 2; q2.x = Math.sin(a); q2.y = q2.z = 0; q2.w = Math.cos(a)
    if (flat > 0) { qm(q1, p, q3); const e = q[n - 1] / 2; q3.x = Math.sin(e); q3.y = q3.z = 0; q3.w = Math.cos(e); qm(q1, q1, q3); qi(q1, q1); qe(q3, q[n - 1] + (l.hind ? this.hipPitch : this.chestPitch), yaw, 0); qm(q1, q1, q3); qs(q1, q1, flat); qm(q2, q2, q1) }
    b[n - 1].quaternion.set(q2.x, q2.y, q2.z, q2.w)
  }

  /* ---------- neck, head, ears ---------- */
  head(dt, s) {
    const w = this.w, p = this.phi, j = this.jump, c = w[3], ga = w[4], W = w[1], T = w[2], col = this.col, air = j.on && j.t < j.dur, q = 1 - this.ready * .85
    // the neck: low and swinging in walk, still in trot, down as the leading foreleg lands in canter
    let n1 = -.05 * w[0] + .1 * W - .02 * c + .2 * ga, up = .05 * ga, hd = -.02 * W - .1 * ga; n1 -= (col > 0 ? .17 : .13) * col; up += .12 * Math.max(0, col); hd += (col > 0 ? .2 : .1) * col
    n1 += osc(2 * p, .05 * W, .12) + osc(2 * p, -.02 * T, .4) + (osc(p, .125 * c, .6) + osc(p, .13 * ga, .52)) * q; hd += osc(2 * p, -.03 * W, .12) + (osc(p, -.07 * c, .66) + osc(p, -.07 * ga, .58)) * q
    n1 -= .13 * this.gather * (1 - this.ready); hd += .02 * this.gather
    if (air) { const u = j.t / j.dur, r = Math.sin(PI * clamp((u + .02) / .92, 0, 1)); n1 += .4 * (.35 + .75 * j.scope) * Math.pow(r, 1.2); up += .12 * (.3 + j.scope) * r; hd += -.26 * (.3 + .7 * j.scope) * r - .08 * step(.6, 1, u); n1 -= .3 * (.4 + j.scope) * step(.55, .95, u) } else if (j.on) { const t = this.landed, k = 1 - step(.1, .5, t); n1 -= .26 * (.4 + j.scope) * k; hd -= .1 * k }
    const r = s.refuse || 0; n1 -= .3 * r; hd -= .22 * r * clamp(this.v / 2 + .3, 0, 1); n1 += this.slope * .35
    // looking about while it stands
    let ly = 0; const id = w[0] * step(2.5, 5, this.idle), z = this.gaze, ts = this.toss; z.at -= dt; if (z.at < 0) { const r = this.rnd(); z.y = r < .4 ? 0 : (r < .7 ? 1 : -1) * (.25 + .5 * this.rnd()); z.p = this.rnd() < .3 ? .28 : .06; z.at = 2.5 + 5 * this.rnd() } if (id > 0) { ly = id * z.y; n1 += id * z.p } ts.at -= dt; if (ts.at < 0) { ts.at = 11 + 16 * this.rnd(); ts.t = 0 } ts.t += dt; if (ts.t < 1.05 && w[0] + w[1] > .5) { const k = Math.sin(PI * ts.t / 1.05) * (id + .4 * w[1]); n1 -= .1 * k * Math.cos(ts.t * 12); hd += .22 * k * Math.sin(ts.t * 12) } // looks round, and tosses its head once in a while
    const nk = this.neck, pl = this.poll; if (this.fresh) { nk.x = n1; pl.x = hd } spring(nk, n1, 26, .9, dt); spring(pl, hd, 28, .9, dt); spring(this.yaw, clamp(this.bending * .3, -.4, .4) + ly, id > .1 ? 3.6 : 9, 1, dt); const a = nk.x, y = this.yaw.x, roll = this.lean * .35
    const cq = this.nq, co = this.np; cq.x = this.chest.x; cq.y = this.chest.y; cq.z = this.chest.z; cq.w = this.chest.w; co.x = this.cp.x; co.y = this.cp.y; co.z = this.cp.z; this.on = 'chest'
    this.turnBone('neck1', a * .5 + up * .2, y * .2, roll * .4); this.turnBone('neck2', a * .22 + up * .3, y * .24, roll * .3); this.turnBone('neck3', a * .14 + up * .3, y * .24, roll * .2); this.turnBone('neck4', a * .14 + up * .2 + Math.max(0, col) * .05, y * .18, 0); this.turnBone('head', pl.x - a * .5, y * .14, 0); this.turnBone('jaw', .015 + .012 * Math.sin(this.time * 2.1) * w[0], 0, 0)
    // ears: forward to a fence, one back to the rider now and then
    const e = this.ear; e.at -= dt; if (e.at < 0) { const x = this.rnd(); e.l = x < .35 ? -1 : x < .5 ? -.5 : 0; const z = this.rnd(); e.r = z < .35 ? -1 : z < .5 ? -.5 : 0; e.at = .5 + 2.2 * this.rnd() } const on = this.n != null || air ? 1 : 0, back = on ? 0 : 1, fw = on ? .28 : .05
    const L = spring(this.ears[0], back * e.l + r * -.7, 16, .7, dt), Rr = spring(this.ears[1], back * e.r + r * -.7, 16, .7, dt); spring(this.ears[2], fw, 10, 1, dt); const f = this.ears[2].x; this.earTurn('earL', 1, L, f, r); this.earTurn('earR', -1, Rr, f, r)
  }
  // An ear turns about its own length: forward to look ahead, round towards the back to listen to the rider.
  earTurn(n, side, back, fwd, flat) { const a = -back * .8 * side - fwd * .25 * side, s = Math.sin(a / 2); q2.x = .247 * side * s; q2.y = .864 * s; q2.z = .494 * s; q2.w = Math.cos(a / 2); qe(q1, fwd * .8 + back * .3 - flat * .25, 0, back * side * .2); qm(q1, q1, q2); const b = this.b[n], A = this.at[n], H = this.at.head; b.quaternion.set(q1.x, q1.y, q1.z, q1.w); b.position.set(A.x - H.x + .006 * back * side, A.y - H.y + .016 * back, A.z - H.z + .004 * back) }
  turnBone(n, x, y, z) { qe(q1, x, y, z); const b = this.b[n]; if (b) b.quaternion.set(q1.x, q1.y, q1.z, q1.w); if (NECK.includes(n)) { this.join(this.np, this.np, this.nq, this.on, n); qm(this.nq, this.nq, q1); this.on = n; const i = NECK.indexOf(n); this.join(this.crests[i], this.np, this.nq, n, CREST[i]); this.npitch = (i ? this.npitch : this.chestPitch) + x; this.crestPitch[i] = this.npitch; if (n === 'head') { const A = this.at.head; qv(t1, this.nq, 0, 1.575 - A.y, 1.13 - A.z); this.bit.x = t1.x + this.np.x; this.bit.y = t1.y + this.np.y; this.bit.z = t1.z + this.np.z } } }

  /* ---------- tail and mane: they follow, late ---------- */
  hair(dt, s) {
    const w = this.w, p = this.phi, v = this.v, H = this.hp, T = this.tail, M = this.mane, pull = this.pull(this.dock, H.x, H.y, H.z, dt), lift = clamp((v - 1.2) * .11, 0, .95), air = this.jump.on ? Math.sin(PI * clamp(this.jump.t / (this.jump.dur + .15), 0, 1)) : 0
    // a swish now and then when it stands, and the swing of the quarters when it walks
    const c = this.sw; c.at -= dt; if (c.at < 0) { c.at = 3 + 6 * this.rnd(); c.t = 0; c.way = this.rnd() < .5 ? -1 : 1; c.big = .5 + .5 * this.rnd() } c.t += dt; const quiet = w[0] + .35 * w[1], flick = c.t < 1.1 ? quiet * c.way * c.big * Math.sin(c.t * 2 * PI / 1.1) * (1 - c.t / 1.1) : 0, way = this.side < 0 ? 1 : -1, sway = way * osc(p, .11 * w[1] + .09 * w[2] + .05 * w[3], .5)
    let pa = this.hipPitch, pb = -this.lean * .9, sum = pa, sb = pb; const n = Math.min(5, Math.max(1, Math.ceil(dt / .012))), h = dt / n
    for (let i = 0; i < 6; i++) { // each piece hangs from the one before, carried out behind by the wind and thrown about by the quarters
      const o = T[i], soft = TAIL_THROW[i], W = TAIL_W[i], to = lift * TAIL_LIFT[i] + (i < 2 ? .16 * air + .55 * pa * (i ? .5 : 1) : -.1 * air), side = -this.lean * .9 - this.turn * .05 * i + sway * (.4 + .25 * i) + flick * (i < 2 ? .35 : 1 + .12 * i), rest = TAIL_REST[i]
      for (let k = 0; k < n; k++) { const A = rest + o[0].x; o[0].v += (W * W * (to - o[0].x) - .75 * W * o[0].v + soft * (pull.z * Math.cos(A) - pull.y * Math.sin(A)) + (i ? 21 * (T[i - 1][0].x - o[0].x) : 0)) * h; o[0].x += o[0].v * h; o[1].v += (W * W * .8 * (side - o[1].x) - .7 * W * o[1].v + (i ? 22 * (T[i - 1][1].x - o[1].x) : 0) - soft * pull.x * .3) * h; o[1].x += o[1].v * h }
      o[0].x = clamp(o[0].x, i < 3 ? -.06 : -.2, 1.35); o[1].x = clamp(o[1].x, -1.1, 1.1); this.turnBone(TAILS[i], o[0].x - sum, 0, o[1].x - sb); sum = o[0].x; sb = o[1].x
    }
    for (let i = 0; i < 5; i++) { // the mane lifts off the neck as it drops, and falls back as it rises
      const o = M[i], C = this.crests[i], q = this.pull(o[2], C.x, C.y, C.z, dt), up = clamp(-q.y / 11, -.35, .9), a = clamp(-q.z * .02 + v * .018, -.25, .4); for (let k = 0; k < n; k++) { o[0].v += (170 * (a - o[0].x) - 9 * o[0].v) * h; o[0].x += o[0].v * h; o[1].v += (150 * (.02 + .5 * Math.max(0, up) - o[1].x) - 8 * o[1].v) * h; o[1].x += o[1].v * h } o[1].x = Math.max(-.03, o[1].x)
      if (i < 4) this.turnBone(MANE[i], o[0].x - this.crestPitch[i] * .8, 0, -o[1].x + this.lean * .3); else this.turnBone('forelock', -o[1].x * .45, 0, -this.lean * .3 + o[0].x * .1)
    }
  }
  // How hard something is being thrown about, from where it was the last two frames.
  pull(o, x, y, z, dt) { if (this.fresh) { o.px = x; o.py = y; o.pz = z; o.vx = o.vy = o.vz = o.x = o.y = o.z = 0; return o } const k = ease(.02, dt), vx = (x - o.px) / dt, vy = (y - o.py) / dt, vz = (z - o.pz) / dt; o.x += (clamp((vx - o.vx) / dt, -25, 25) - o.x) * k; o.y += (clamp((vy - o.vy) / dt, -25, 25) - o.y) * k; o.z += (clamp((vz - o.vz) / dt, -25, 25) - o.z) * k; o.vx = vx; o.vy = vy; o.vz = vz; o.px = x; o.py = y; o.pz = z; return o }

  /* ---------- rider ---------- */
  // Hips go with the saddle, feet stay in the stirrups, hands follow the horse's mouth, and the back and head stay quiet.
  rider(dt, s) {
    const R = this.R, A = this.at, b = this.r, w = this.w, j = this.jump, p = this.phi, B = A.body, air = j.on && j.t < j.dur, u = air ? j.t / j.dur : 0, f = this.fresh
    // how far out of the saddle, and how far folded forward
    const post = w[2] * (.5 + .5 * Math.cos((p - .2) * 2 * PI)); let up = .035 * w[3] + .1 * w[4], fold = .03 + .02 * w[1] + .12 * w[2] + .24 * w[3] + .62 * w[4] - .1 * this.col * w[3], back = .03 * w[3] + .07 * w[4]
    up += .1 * this.gather * (1 - this.ready) * .3; let over = this.ready; if (j.on && !air) over = 1 - step(.02, .42, this.landed); const sc = .35 + .65 * j.scope; const arc = air ? .55 + .45 * Math.sin(PI * clamp(u * 1.05, 0, 1)) : over * .55; up += .085 * sc * arc * (air ? 1 - .6 * step(.5, .95, u) : .4); fold += (.78 * sc * arc) + (j.on && !air ? -.1 * over : 0); back += .1 * sc * arc
    const r = s.refuse || 0; up *= 1 - r; fold = lerp(fold, .12 + .35 * r * (1 - r) * 4 * .5, r); fold -= this.slope * .5
    spring(R.fold, fold, 15, .95, dt); spring(R.hy, up + post * .1, 24, .9, dt); spring(R.hz, post * .055 - back - clamp(this.pitch * .55, -.12, .19) * Math.max(over, .4 * w[3] + .5 * w[4]), 20, .95, dt); if (f) { R.fold.x = fold; R.hy.x = up; R.hz.x = -back; R.fold.v = R.hy.v = R.hz.v = 0 }
    // the saddle, and the hips above it. Out of the saddle the knees and ankles soak up the bounce
    qv(t1, this.body, 0, A.r_hips.y - B.y, A.r_hips.z - B.z + R.hz.x); const sx = this.bp.x + t1.x, sy = this.bp.y + t1.y, sz = this.bp.z + t1.z, soft = clamp(R.hy.x / .06, 0, 1); const yo = this.hy.x; if (f) { R.y.x = sy - yo; R.z.x = sz } spring(R.y, sy - yo, 17, .9, dt); spring(R.z, sz, 16, 1, dt)
    const H = R.p; H.x = sx; H.y = Math.max(sy + .002, lerp(sy, clamp(R.y.x + yo, sy - .07, sy + .07), soft * .8) + R.hy.x); H.z = lerp(sz, clamp(R.z.x, sz - .05, sz + .05), soft * .6)
    const F = R.fold.x, roll = -this.lean * .82; qe(R.q, F * .62, this.bending * .06, roll); const q = b.r_hips.quaternion; q.set(R.q.x, R.q.y, R.q.z, R.q.w); b.r_hips.position.set(H.x, H.y, H.z)
    const cq = R.cq, cp = R.cp; this.join(cp, H, R.q, 'r_hips', 'r_spine'); qe(q1, F * .2 - .05 * post * w[2], this.bending * .05, 0); b.r_spine.quaternion.set(q1.x, q1.y, q1.z, q1.w); qm(cq, R.q, q1); this.join(cp, cp, cq, 'r_spine', 'r_chest'); qe(q1, F * .18, this.bending * .06, 0); b.r_chest.quaternion.set(q1.x, q1.y, q1.z, q1.w); qm(cq, cq, q1)
    const look = s.look, ly = clamp(look ? look.yaw : 0, -1.2, 1.2), lp = clamp(look ? look.pitch : 0, -.8, .8); qe(q1, -F * .42 - lp * .3, ly * .35, -roll * .3); b.r_neck.quaternion.set(q1.x, q1.y, q1.z, q1.w); qe(q1, -F * .5 - lp * .6, ly * .55, -roll * .3); b.r_head.quaternion.set(q1.x, q1.y, q1.z, q1.w)
    // legs: from the hip to the stirrup, knee against the saddle
    for (let k = 0; k < 2; k++) { const n = k ? 'R' : 'L', th = LIMB[k][0], shn = LIMB[k][1], ft = LIMB[k][2], a = A[ft]; this.join(t1, H, R.q, 'r_hips', th); qv(t2, this.body, a.x - B.x, a.y - B.y - .012, a.z - B.z + .02 * w[3] + .02 * over); t2.x += this.bp.x; t2.y += this.bp.y; t2.z += this.bp.z; this.limb(th, shn, ft, t1, t2, this.body, R.q, 0); const toe = -.1 - .16 * over - .06 * w[3]; qe(q1, toe, 0, 0); qm(q1, this.body, q1); qi(q2, this.eq); qm(q1, q2, q1); b[ft].quaternion.set(q1.x, q1.y, q1.z, q1.w) }
    // arms: from the shoulder to hands that go with the mouth
    const bit = this.bit; for (let k = 0; k < 2; k++) {
      const ua = LIMB[k][3], fa = LIMB[k][4], hd = LIMB[k][5], a = A[hd], side = k ? -1 : 1; this.join(t1, cp, cq, 'r_chest', ua); qv(t2, this.body, a.x - B.x, a.y - B.y + .02 + .05 * arc * over, a.z - B.z + .03); t2.x += this.bp.x; t2.y += this.bp.y; t2.z += this.bp.z
      const dx = bit.x + side * .055 - t2.x, dy = bit.y - t2.y, dz = bit.z - t2.z, d = Math.hypot(dx, dy, dz), give = clamp((d - .9) * .9 / d, -.12, .5) + .06 * arc * sc; t2.x += dx * give * .3; t2.y += dy * give * .6 + .05 * arc * sc; t2.z += dz * give
      { const rel = clamp(arc * sc * 1.15 * over, 0, 1), c1 = this.crests[0], c2 = this.crests[1], m = .35 + .4 * j.scope; t2.x = lerp(t2.x, lerp(c1.x, c2.x, m) + side * .085, rel); t2.y = lerp(t2.y, lerp(c1.y, c2.y, m) + .015, rel); t2.z = lerp(t2.z, lerp(c1.z, c2.z, m) - .06, rel) }
      { const dx = t2.x - t1.x, dy = t2.y - t1.y, dz = t2.z - t1.z, d = Math.hypot(dx, dy, dz), m = Math.max(0, .4 - d); t2.z += m * 1.1; t2.y -= m * .2 } // elbows never fold right up
      if (k) this.gesture(t2, s); const hs = R.hand[k], yo = this.hy.x; if (f) { hs[0].x = t2.x; hs[1].x = t2.y - yo; hs[2].x = t2.z; hs[0].v = hs[1].v = hs[2].v = 0 } t2.x = spring(hs[0], t2.x, 30, 1, dt); t2.y = spring(hs[1], t2.y - yo, 30, 1, dt) + yo; t2.z = spring(hs[2], t2.z, 30, 1, dt); this.limb(ua, fa, hd, t1, t2, this.body, cq, 1); b[hd].quaternion.set(0, 0, 0, 1)
    }
    if (s.fall > 0) this.tumble(dt, s); else R.down = false
  }
  gesture(t, s) { const p = s.pat || 0, v = s.wave || 0; if (p > 0) { const k = sm(p * 3) * (1), y = Math.abs(Math.sin(this.time * 9)) * .05; t.x = lerp(t.x, this.bp.x - .13 - y, k); t.y = lerp(t.y, this.bp.y + .3, k); t.z = lerp(t.z, .56, k) } if (v > 0) { const k = sm(v * 3); t.x = lerp(t.x, this.bp.x - .46 + .09 * Math.sin(this.time * 10), k); t.y = lerp(t.y, this.R.cp.y + .62, k); t.z = lerp(t.z, .12, k) } }
  // Two bones from `a` to `b`, bending the way they do at rest. `ref` is the frame the rest pose belongs to, `par` what the first bone hangs from.
  limb(n1, n2, n3, a, b, ref, par) {
    const A = this.at, P = A[n1], K = A[n2], E = A[n3], l1 = Math.hypot(K.x - P.x, K.y - P.y, K.z - P.z), l2 = Math.hypot(E.x - K.x, E.y - K.y, E.z - K.z); let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1; const most = (l1 + l2) * .985; if (d > most) { dx *= most / d; dy *= most / d; dz *= most / d; d = most }
    const ex = dx / d, ey = dy / d, ez = dz / d, along = clamp((l1 * l1 + d * d - l2 * l2) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - along * along)); qv(t3, ref, K.x - P.x, K.y - P.y, K.z - P.z); let m = t3.x * ex + t3.y * ey + t3.z * ez, px = t3.x - ex * m, py = t3.y - ey * m, pz = t3.z - ez * m; const pl = Math.hypot(px, py, pz) || 1
    const kx = ex * along + px / pl * h, ky = ey * along + py / pl * h, kz = ez * along + pz / pl * h // where the knee or elbow goes
    arcTo(q1, ref, K.x - P.x, K.y - P.y, K.z - P.z, kx, ky, kz); qi(q2, par); qm(q2, q2, q1); this.r[n1].quaternion.set(q2.x, q2.y, q2.z, q2.w); arcTo(q3, ref, E.x - K.x, E.y - K.y, E.z - K.z, dx - kx, dy - ky, dz - kz); qi(q2, q1); qm(q2, q2, q3); this.r[n2].quaternion.set(q2.x, q2.y, q2.z, q2.w); const e = this.eq; e.x = q3.x; e.y = q3.y; e.z = q3.z; e.w = q3.w
  }
  // Coming off: forward over the shoulder, one soft roll, and up to sitting while the horse canters on. It stays where it landed in the world.
  tumble(dt, s) {
    const R = this.R, b = this.r, f = this.off, K = this.size, h = s.heading, si = Math.sin(h), co = Math.cos(h), t = s.fall * 2.6; if (!R.down) { R.down = true; f.side = this.side; f.x = s.x + (R.p.x * co + R.p.z * si) * K; f.z = s.z + (R.p.z * co - R.p.x * si) * K; f.y = s.y; f.h = h; f.v = Math.max(1.5, s.speed); f.top = R.p.y; let i = 0; for (const n in b) { const q = b[n].quaternion; f.q[i++] = q.x; f.q[i++] = q.y; f.q[i++] = q.z; f.q[i++] = q.w } }
    const u = t / 1.5, sit = step(.95, 1.5, t), roll = step(.3, .55, t) * (1 - sit), go = f.v * (Math.min(t, .55) + .5 * Math.min(Math.max(t - .55, 0), .55) * (2 - Math.min(Math.max(t - .55, 0), .55) / .55) * .62), wide = f.side * .95 * step(.05, .65, t), fs = Math.sin(f.h), fc = Math.cos(f.h)
    const wx = f.x + go * fs + wide * fc * K, wz = f.z + go * fc - wide * fs * K, gy = s.ground ? s.ground(wx, wz) : f.y, dx = (wx - s.x) / K, dz = (wz - s.z) / K, H = R.p; H.x = dx * co - dz * si; H.z = dx * si + dz * co; H.y = (gy - s.y) / K + cur(FALL_Y, u) * (u < .15 ? f.top / 1.85 : 1)
    qe(R.q, cur(FALL_TURN, u), turn(f.h - h) + f.side * .35 * step(.1, .8, t), f.side * -.5 * Math.sin(PI * clamp(t / .9, 0, 1))); const m = step(0, .25, t)
    b.r_hips.position.set(H.x, H.y, H.z); let i = 0; const put = (n, x, y, z) => { qe(q1, x, y, z); const F = f.q, d = F[i] * q1.x + F[i + 1] * q1.y + F[i + 2] * q1.z + F[i + 3] * q1.w < 0 ? -1 : 1; q1.x = lerp(F[i] * d, q1.x, m); q1.y = lerp(F[i + 1] * d, q1.y, m); q1.z = lerp(F[i + 2] * d, q1.z, m); q1.w = lerp(F[i + 3] * d, q1.w, m); const l = 1 / Math.hypot(q1.x, q1.y, q1.z, q1.w); b[n].quaternion.set(q1.x * l, q1.y * l, q1.z * l, q1.w * l); i += 4 }
    for (const n in b) {
      const side = n.endsWith('R') ? -1 : 1, part = n.slice(2, -1); if (n === 'r_hips') { const x = cur(FALL_TURN, u); i = 0; put(n, x, turn(f.h - h) + f.side * .35 * step(.1, .8, t), f.side * -.5 * Math.sin(PI * clamp(t / .9, 0, 1))); if (m >= 1) b[n].quaternion.set(R.q.x, R.q.y, R.q.z, R.q.w) }
      else if (n === 'r_spine') put(n, .1 + .45 * roll + .22 * sit, 0, 0); else if (n === 'r_chest') put(n, .1 + .4 * roll + .12 * sit, 0, 0); else if (n === 'r_neck') put(n, .5 * roll - .12 * sit, 0, 0); else if (n === 'r_head') put(n, .45 * roll - .12 * sit + .1 * Math.sin(t * 2.6) * sit, .35 * Math.sin(t * 1.7) * sit, 0)
      else if (part === 'thigh') put(n, -.6 - .9 * roll - (.87 + (side > 0 ? .08 : 0)) * sit, 0, -side * .2 * sit); else if (part === 'shin') put(n, .5 + .9 * roll - (.1 - (side > 0 ? .1 : 0)) * sit, 0, 0); else if (part === 'foot') put(n, .2 * roll + (1.2 - (side > 0 ? .02 : 0)) * sit, 0, 0)
      else if (part === 'upperArm') put(n, -.9 - .5 * roll + .55 * sit, 0, side * (.25 + .1 * sit)); else if (part === 'foreArm') put(n, -.4 - .6 * roll + .1 * sit, 0, 0); else put(n, 0, 0, 0)
    }
    f.head = Math.max(.75, H.y + .55)
  }

  /* ---------- where a camera can sit ---------- */
  camera(dt, s) {
    const e = this.seat, o = this.eye, B = this.at.body, f = this.fresh, C = this.cam ||= { y: S(), z: S(), x: S(), p: S(), sy: S() }; qv(t1, this.body, 0, 1.7 - B.y, -.08 - B.z); const x = this.bp.x + t1.x, y = this.bp.y + t1.y, z = this.bp.z + t1.z, air = this.jump.on ? 1 : 0
    if (f) { C.sy.x = y; C.x.x = x; C.z.x = z; C.p.x = this.pitch } spring(C.sy, y, 24, 1, dt); spring(C.p, this.pitch, 14, 1, dt); e.x = x; e.y = C.sy.x; e.z = z; e.pitch = C.p.x; e.roll = -this.lean
    let hx = x, hy = y + .77, hz = z + .13; if (this.r) { const q = this.r.r_neck.quaternion; this.join(t1, this.R.cp, this.R.cq, 'r_chest', 'r_neck'); qe(q1, this.R.fold.x * .3, 0, -this.lean * .5); qv(t2, q1, 0, .2, .1); hx = t1.x + t2.x; hy = t1.y + t2.y; hz = t1.z + t2.z }
    if (this.R.down) { const f = this.off, k = step(.05, .7, s.fall); hx = lerp(x, this.R.p.x, k); hy = lerp(y + .6, (this.R.p.y - f.head) + f.head + .72, k); hz = lerp(z, this.R.p.z, k) }
    const E = this.ec ||= { x: S(), y: S(), z: S(), j: S() }, up = this.R.down ? 0 : this.hy.x; if (f) { E.x.x = hx; E.y.x = hy; E.z.x = hz } spring(E.x, hx, 16, 1, dt); spring(E.y, hy - up, 13, .95, dt); spring(E.j, up, 25, 1, dt); spring(E.z, hz, 12, 1, dt); o.x = E.x.x; o.y = E.y.x + E.j.x; o.z = E.z.x; // the bounce of the stride is smoothed away, the height of a jump isn't
     o.pitch = C.p.x * .22; o.roll = -this.lean * .55
  }
}
// The folded legs, from hardly (0) to as tight as they go (1).
function foldFore(k, q) { q[0] = lerp(-.2, -.44, k); q[1] = lerp(-.05, -.46, k); q[2] = lerp(-.5, -1.92, k); q[3] = q[2] + lerp(.9, 2.42, k); q[4] = q[3] + lerp(.7, 1.45, k); q[5] = q[4] + .3 }
function foldHind(k, q) { q[0] = lerp(.05, .58, k); q[1] = lerp(.7, 1.56, k); q[2] = lerp(.1, 1.36, k); q[3] = q[2] + lerp(1, .85, k); q[4] = q[3] + .3 }
function under(k, q) { q[0] = lerp(-.05, -.28, k); q[1] = lerp(.55, .92, k); q[2] = lerp(-.1, -.3, k) }
const AWAY = [.3, .62, .28], SWING = [-.22, .28, -.3]
// A forward roll in ten steps of .15 seconds: how high the hips are and how far they have gone round.
const FALL_Y = [1.85, 1.98, 1.72, 1.08, .66, .42, .22, .16, .13, .13, .13], FALL_TURN = [.25, .75, 1.6, 2.6, 3.5, 4.5, 5.45, 5.95, 6.1, 6.12, 6.12]
const LIMB = ['L', 'R'].map(s => ['r_thigh', 'r_shin', 'r_foot', 'r_upperArm', 'r_foreArm', 'r_hand'].map(n => n + s))
// The turn that takes a rest direction, carried by `ref`, the shortest way to a new one.
function arcTo(o, ref, ax, ay, az, bx, by, bz) { qv(tA, ref, ax, ay, az); const la = Math.hypot(tA.x, tA.y, tA.z) || 1, lb = Math.hypot(bx, by, bz) || 1, x = tA.x / la, y = tA.y / la, z = tA.z / la, X = bx / lb, Y = by / lb, Z = bz / lb; qA.x = y * Z - z * Y; qA.y = z * X - x * Z; qA.z = x * Y - y * X; qA.w = 1 + x * X + y * Y + z * Z; const l = Math.hypot(qA.x, qA.y, qA.z, qA.w) || 1; qA.x /= l; qA.y /= l; qA.z /= l; qA.w /= l; return qm(o, qA, ref) }
const tA = V(), qA = new Q()
const TAILS = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], TAIL_REST = [1.25, .464, .136, .02, 0, 0], TAIL_W = [17, 14, 8.5, 6.6, 5.6, 5.2], TAIL_LIFT = [.25, .6, .92, .88, .72, .58], TAIL_THROW = [0, 0, 3, 4.6, 5.6, 6.2]
const CREST = ['mane1', 'mane2', 'mane3', 'mane4', 'forelock']
const NECK = ['neck1', 'neck2', 'neck3', 'neck4', 'head'], MANE = ['mane1', 'mane2', 'mane3', 'mane4']
