// What happens in a crash, worked out in small steps: the bike as a solid thing that can tumble, the rider as joints held
// apart by bones, the vehicle that was hit, and the pieces that come off. Nothing is drawn in here.
// x is across the road, y is up, z is along the road from where the bike was at the moment of impact.
const G = 9.81, clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const spin = (q, v) => { const [x, y, z, w] = q, t = cross([x, y, z], v).map(k => 2 * k), c = cross([x, y, z], t); return [v[0] + w * t[0] + c[0], v[1] + w * t[1] + c[1], v[2] + w * t[2] + c[2]] }
const back = (q, v) => spin([-q[0], -q[1], -q[2], q[3]], v), mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const unit = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l) }, about = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)] }
let seed = 1; const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * (seed / 2147483647) }

// A solid body with a few points that can touch things.
class Body {
  constructor(o) { Object.assign(this, { p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1], w: [0, 0, 0], m: 200, i: [1, 1, 1], pts: [], grip: .5, bounce: .2, hits: 0, rest: 0 }, o) }
  turn(L) { const l = back(this.q, L); return spin(this.q, [l[0] / this.i[0], l[1] / this.i[1], l[2] / this.i[2]]) }
  push(J, r) { this.v = add(this.v, J, 1 / this.m); this.w = add(this.w, this.turn(cross(r, J))) }
  at(r) { return add(this.v, cross(this.w, r)) }
  give(n, r) { const c = cross(r, n); return 1 / this.m + dot(cross(this.turn(c), r), n) } // how easily that point moves along n
  move(dt) { this.p = add(this.p, this.v, dt); const w = this.w, l = Math.hypot(...w); if (l > 1e-6) this.q = unit(mul(about(w.map(k => k / l), l * dt), this.q)) }
  // Touch a flat surface: the ground or a barrier.
  touch(n, off, dt, grip = this.grip, bounce = this.bounce) {
    let most = 0
    for (const k of this.pts) {
      const r = spin(this.q, k), d = dot(add(this.p, r), n) - off; if (d > 0) continue
      const v = this.at(r), vn = dot(v, n), j = Math.max(0, (-(vn < -1.2 ? 1 + bounce : 1) * vn + Math.min(3, -d * .18 / dt)) / this.give(n, r)); if (j <= 0) continue
      this.push(n.map(q => q * j), r); const u = this.at(r), t = add(u, n, -dot(u, n)), l = Math.hypot(...t)
      if (l > 1e-4) { const d2 = t.map(q => -q / l), f = Math.min(grip * j, l / this.give(d2, r)); this.push(d2.map(q => q * f), r); most = Math.max(most, l * j / (this.m * dt * G)) }
    }
    return most // how hard it is scraping, for sparks and sound
  }
}

// The vehicle that was hit: a box that slides and turns on the road.
class Car {
  constructor(c, v0) { this.wide = c.wide; this.long = c.long; this.tall = c.tall; this.m = c.tall > 3 ? 18000 : c.tall > 2.2 ? 2700 : 1150 + 210 * c.long * .7; this.i = this.m * (c.long ** 2 + c.wide ** 2) / 12; this.x = c.x; this.z = 0; this.vx = 0; this.vz = c.v; this.a = c.turn || 0; this.w = 0; this.t = 0; this.v0 = c.v }
  local(p) { const c = Math.cos(this.a), s = Math.sin(this.a), x = p[0] - this.x, z = p[2] - this.z; return [x * c - z * s, p[1], x * s + z * c] }
  world(v) { const c = Math.cos(this.a), s = Math.sin(this.a); return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s] }
  // If a point is inside the box, the quickest way out.
  inside(p, pad = 0) {
    const l = this.local(p), X = this.wide / 2 + pad - Math.abs(l[0]), Z = this.long / 2 + pad - Math.abs(l[2]), top = this.tall * (Math.abs(l[2]) > this.long * .28 && this.tall < 2 ? .72 : 1) + pad, Y = top - l[1]; if (X < 0 || Z < 0 || Y < 0 || l[1] < .12) return null
    const m = Math.min(X, Z, Y * 1.1); return m === X ? { n: this.world([Math.sign(l[0]) || 1, 0, 0]), d: X } : m === Z ? { n: this.world([0, 0, Math.sign(l[2]) || 1]), d: Z } : { n: [0, 1, 0], d: Y }
  }
  speed(p) { return [this.vx + this.w * (p[2] - this.z), 0, this.vz - this.w * (p[0] - this.x)] }
  give(n, p) { const c = n[0] * (p[2] - this.z) - n[2] * (p[0] - this.x); return 1 / this.m + c * c / this.i }
  push(J, p) { this.vx += J[0] / this.m; this.vz += J[2] / this.m; this.w += (J[0] * (p[2] - this.z) - J[2] * (p[0] - this.x)) / this.i }
  step(dt, wall) { // the driver stands on the brakes after a moment, and tyres stop it sliding sideways
    this.t += dt; const c = Math.cos(this.a), s = Math.sin(this.a), ahead = this.vx * s + this.vz * c, side = this.vx * c - this.vz * s, hard = this.t > .35 ? (this.m > 9000 ? 5.2 : 7.4) : .4, slip = Math.min(1, dt * (Math.abs(this.w) > .5 ? 2.2 : 6))
    const a2 = Math.sign(ahead) * Math.max(0, Math.abs(ahead) - hard * dt), s2 = side * (1 - slip); this.vx = a2 * s + s2 * c; this.vz = a2 * c - s2 * s; this.w *= 1 - Math.min(1, dt * (this.t > .35 ? 2.4 : 1)); this.x += this.vx * dt; this.z += this.vz * dt; this.a += this.w * dt
    const e = this.wide / 2 + Math.abs(Math.sin(this.a)) * this.long * .42; if (this.x + e > wall.right) { this.x = wall.right - e; if (this.vx > 0) { this.vx *= -.15; this.w *= .5 } } if (this.x - e < wall.left) { this.x = wall.left + e; if (this.vx < 0) { this.vx *= -.15; this.w *= .5 } }
  }
}

// The rider: sixteen joints. Bones keep them the right distance apart, so the body folds and rolls the way a body does.
export const JOINTS = ['pelvis', 'chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hiL', 'hiR', 'knL', 'knR', 'foL', 'foR']
export const SEAT = { // crouched on the bike: across, up, forward
  pelvis: [0, .92, -.38], chest: [0, 1.14, -.08], neck: [0, 1.27, .10], head: [0, 1.36, .25], shL: [-.19, 1.22, .06], shR: [.19, 1.22, .06], elL: [-.33, 1.00, .16], elR: [.33, 1.00, .16], haL: [-.30, .90, .42], haR: [.30, .90, .42],
  hiL: [-.11, .88, -.36], hiR: [.11, .88, -.36], knL: [-.23, .72, .04], knR: [.23, .72, .04], foL: [-.20, .38, -.34], foR: [.20, .38, -.34]
}
const BONES = [['pelvis', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['neck', 'shL'], ['neck', 'shR'], ['chest', 'shL'], ['chest', 'shR'], ['shL', 'shR'], ['shL', 'elL'], ['shR', 'elR'], ['elL', 'haL'], ['elR', 'haR'], ['pelvis', 'hiL'], ['pelvis', 'hiR'], ['hiL', 'hiR'], ['chest', 'hiL'], ['chest', 'hiR'], ['hiL', 'knL'], ['hiR', 'knR'], ['knL', 'foL'], ['knR', 'foR']]
const LIMITS = [['head', 'chest', .26], ['shL', 'hiL', .34], ['shR', 'hiR', .34], ['haL', 'shL', .22], ['haR', 'shR', .22], ['foL', 'hiL', .30], ['foR', 'hiR', .30], ['knL', 'knR', .16], ['foL', 'foR', .12], ['elL', 'elR', .30], ['knL', 'shL', .30], ['knR', 'shR', .30]] // never closer than this
const FAT = { head: .15, neck: .10, chest: .16, pelvis: .16, shL: .11, shR: .11, hiL: .11, hiR: .11, elL: .06, elR: .06, haL: .05, haR: .05, knL: .08, knR: .08, foL: .06, foR: .06 }

export class Crash {
  // o: v speed, u sideways speed, lean, x where the bike is; car: the vehicle hit, with ds how far ahead its middle is; wall: { left, right } where the barriers are; seat: joint places on this bike
  constructor(o) {
    seed = (Math.floor((o.v * 977 + o.x * 3571 + (o.car ? o.car.id * 131 : 0)) * 7) % 2147483000 + 2147483000) % 2147483000 + 1
    const c = o.car, closing = o.v - (o.headOn ? -c.v : c.v); this.t = 0; this.wall = o.wall; this.bend = -(o.bend || 0); this.closing = closing; this.side = Math.sign(o.x - c.x) || 1; this.frames = []; this.sparks = []
    this.car = new Car({ ...c, v: o.headOn ? -c.v : c.v, turn: o.headOn ? Math.PI : c.turn }); this.car.z = o.ds
    const q = unit(mul(about([0, 1, 0], Math.atan2(o.u, o.v) * .8), about([0, 0, 1], -o.lean)))
    this.bike = new Body({ p: [o.x, .56, 0], v: [o.u, 0, o.v], q, w: [0, 0, 0], m: 212, i: [36, 33, 9], grip: .46, bounce: .24, pts: [[0, -.56, .70], [0, -.56, -.70], [0, .04, 1.0], [0, .10, -.98], [-.36, .34, .46], [.36, .34, .46], [-.26, -.18, .02], [.26, -.18, .02], [0, .44, .30], [0, .34, -.60], [-.24, .10, .55], [.24, .10, .55], [-.17, .16, -.7], [.17, .16, -.7], [0, .60, .62]] })
    const seat = this.seat = o.seat || SEAT, P = this.P = {}, dt = this.h = 1 / 240; this.len = BONES.map(([a, b]) => [a, b, Math.hypot(...add(seat[a], seat[b], -1))])
    for (const j of JOINTS) { const r = spin(q, add(seat[j], [0, -.56, 0])), p = add(this.bike.p, r), v = [o.u, 0, o.v]; P[j] = { p, o: add(p, v, -dt) } }
    this.held = .24; this.frontal = false; this.v0 = o.v; this.flung = false; this.bits = []; this.wheel = [0, 0]; this.roll = o.v / .31; this.steer = 0; this.keep()
  }
  // Pieces fly off where the bike struck.
  shed(at, n, v) { for (let k = 0; k < n; k++) this.bits.push(new Body({ kind: this.bits.length % 8, p: add(at, [rnd(-.2, .2), rnd(-.1, .3), rnd(-.2, .1)]), v: [rnd(-1, 1) * (1.5 + this.closing * .08) + this.side * 1.2, rnd(1.2, 3.2 + this.closing * .05), v[2] * rnd(.35, .95)], w: [rnd(-24, 24), rnd(-24, 24), rnd(-24, 24)], m: .4, i: [.004, .004, .004], pts: [[.09, 0, .05], [-.09, 0, -.05], [0, .03, .08], [0, -.03, -.08]], grip: .42, bounce: .38 })) }
  spark(p, n, v) { if (this.sparks.length < 900) for (let k = 0; k < n; k++) this.sparks.push({ t: this.t, p: p.slice(), v: [rnd(-1.8, 1.8) + v[0] * .4, rnd(.4, 3), v[2] * rnd(.45, .95)], life: rnd(.18, .6) }) }

  step() {
    const h = this.h, B = this.bike, C = this.car, P = this.P, up = [0, 1, 0]; this.t += h
    // the bike
    B.v = add(B.v, [this.bend * B.v[2] * Math.abs(B.v[2]) * h * (this.hit === undefined ? 0 : 1), -G * h, 0]); const upright = spin(B.q, up)[1], fast = Math.hypot(B.v[0], B.v[2]); let grind = 0
    if (upright > .82 && this.t < .5 && this.hit === undefined) B.w = B.w.map(k => k * .98) // still rolling on its wheels
    for (let k = 0; k < 2; k++) grind = Math.max(grind, B.touch(up, 0, h, upright > .80 && Math.abs(spin(B.q, [1, 0, 0])[1]) < .35 ? .10 : B.grip))
    B.touch([-1, 0, 0], -this.wall.right, h, .25, .35); B.touch([1, 0, 0], this.wall.left, h, .25, .35)
    for (const k of B.pts) {
      const r = spin(B.q, k), p = add(B.p, r), q = C.inside(p); if (!q) continue
      const rel = add(B.at(r), C.speed(p), -1), vn = dot(rel, q.n), j = Math.max(0, (-(1.10) * vn + Math.min(4, q.d * .25 / h * .1)) / (B.give(q.n, r) + C.give(q.n, p))); if (j <= 0) continue
      const J = q.n.map(a => a * j); B.push(J, r); C.push(J.map(a => -a), p); const u = add(B.at(r), C.speed(p), -1), t = add(u, q.n, -dot(u, q.n)), l = Math.hypot(...t); if (l > .05) { const d = t.map(a => -a / l), f = Math.min(.35 * j, l / (B.give(d, r) + C.give(d, p))); B.push(d.map(a => a * f), r); C.push(d.map(a => -a * f), p) }
      if (vn < -4 && this.hit === undefined) { this.hit = this.t; this.shed(p, clamp(Math.round(this.closing / 5), 4, 14), B.v); this.spark(p, 26, B.v); this.frontal = this.closing > 5; if (this.frontal) this.held = .012; const up_ = clamp(this.closing * .16, 1.2, 6.2) * rnd(.85, 1.15); B.w = add(B.w, [up_, rnd(-.7, .7) - this.side * clamp(this.closing * .03, .3, 1.6), -this.side * rnd(.5, 1.7)]); B.v = add(B.v, [0, up_ * .70, 0]) } else if (vn < -2) this.spark(p, 3, B.v)
    }
    if (this.hit === undefined && this.t > .05) { this.hit = this.t; this.shed(add(B.p, [-this.side * .3, .1, .4]), 4, B.v); B.w = add(B.w, [rnd(-.5, .5), this.side * rnd(-1.6, -.6), this.side * rnd(-3.4, -2)]); B.v[0] += this.side * rnd(1, 2.4) } // a glancing blow: the bars are knocked away and it goes down
    const most = 26, wl = Math.hypot(...B.w); if (wl > most) B.w = B.w.map(k => k * most / wl); B.w = B.w.map(k => k * (1 - h * .25)); if (fast < 1.5 && B.p[1] < .7) { B.v = B.v.map(k => k * (1 - h * 5)); B.w = B.w.map(k => k * (1 - h * 7)) }
    if (B.v[1] > 7) B.v[1] = 7 // two or three metres up is as high as they go
    const grass = this.wall.edge != null && B.p[0] < this.wall.edge - .2 && B.p[1] < 1 && this.wall.left < this.wall.edge - 1; if (grass) { B.v[0] *= 1 - h * 3.2; B.v[2] *= 1 - Math.min(.5, h * 5 / Math.max(fast, 1)); B.w = B.w.map(k => k * (1 - h * .8)) } // it digs in
    const wind = Math.min(.5, h * 9.81 * fast / 5600); B.v[0] *= 1 - wind; B.v[2] *= 1 - wind; B.move(h); if (!grass && grind > .12 && fast > 4 && rnd() < clamp(grind * fast * .006, 0, .8)) { let low = null; for (const k of B.pts) { const p = add(B.p, spin(B.q, k)); if (!low || p[1] < low[1]) low = p } this.spark([low[0], .04, low[2]], 1 + Math.floor(fast / 16), B.v) } this.grind = grind * Math.min(1, fast / 12)
    this.wheel[0] += this.roll * h * (this.hit !== undefined ? .25 : 1); this.wheel[1] += this.roll * h; if (this.hit !== undefined) this.roll *= 1 - h * .55; this.steer += ((this.hit !== undefined ? -this.side * .55 : 0) - this.steer) * Math.min(1, h * 14)
    C.step(h, this.wall); if (this.car.m > 9000) C.w *= .9

    // the rider: carried along until the bike stops short, then on his own
    this.held -= h; const on = this.held > 0
    for (const j of JOINTS) {
      const k = P[j]; if (on) { const p = add(B.p, spin(B.q, add(this.seat[j], [0, -.56, 0]))); k.o = add(p, B.at(add(p, B.p, -1)), -h); k.p = p; continue }
      const v = k.p.map((a, i) => (a - k.o[i])); const air = 1 - Math.min(.02, 9.81 * Math.abs(v[2]) / 3000); k.o = k.p; k.p = [k.p[0] + v[0] * .99995 + this.bend * v[2] * Math.abs(v[2]), k.p[1] + v[1] - G * h * h, k.p[2] + v[2] * air]
    }
    if (!on && !this.flung) { // he keeps the speed the bike has just lost, so he goes over the front, turning as he goes. A tall vehicle stops him, and he drops to one side of it
      this.flung = true; const c = Math.max(0, this.closing), f = this.frontal, tall = f && C.tall > 2.1, lift = (f ? tall ? 1.3 : clamp(1.7 + c * .075, 2.2, 5.2) : 1.1) * rnd(.9, 1.1), out = this.side * (f ? tall ? clamp(.8 + c * .13, 1, 6.5) : clamp(.4 + c * .03, .5, 2.2) : 1.6), keep = this.v0 - c * (tall ? .72 : .20), spin_ = f ? clamp(c * .11, .6, 4.2) : .5
      for (const j of JOINTS) { const k = P[j], hgt = k.p[1] - .95, v = k.p.map((a, i) => a - k.o[i]); k.o = [k.p[0] - (v[0] + (out + rnd(-.25, .25)) * h), k.p[1] - (f ? (lift + rnd(-.2, .25)) * h : v[1] + lift * h), k.p[2] - (f ? (keep + hgt * spin_) * h : v[2] + hgt * spin_ * h)] }
    }
    if (!on) for (let n = 0; n < 7; n++) {
      for (const [a, b, l] of this.len) { const p = P[a].p, q = P[b].p, d = add(q, p, -1), L = Math.hypot(...d) || 1e-6, k = (L - l) / L * .5; P[a].p = add(p, d, k); P[b].p = add(q, d, -k) }
      for (const [a, b, l] of LIMITS) { const p = P[a].p, q = P[b].p, d = add(q, p, -1), L = Math.hypot(...d) || 1e-6; if (L < l) { const k = (L - l) / L * .35; P[a].p = add(p, d, k); P[b].p = add(q, d, -k) } }
      for (const j of JOINTS) {
        const k = P[j], f = FAT[j]; if (k.p[1] < f) { const v = add(k.p, k.o, -1), l = Math.hypot(v[0], v[2]), drop = f - k.p[1], bite = Math.min(l, .55 * (drop * .55 + G * h * h) * (n ? 0 : 1)); k.p = [k.p[0] - (l ? v[0] / l * bite : 0), f, k.p[2] - (l ? v[2] / l * bite : 0)]; if (!n && v[1] < 0) k.o[1] = k.p[1] + v[1] * .22 }
        if (k.p[0] > this.wall.right - f) { k.p[0] = this.wall.right - f; k.o[0] = k.p[0] + (k.p[0] - k.o[0]) * .2 } if (k.p[0] < this.wall.left + f) { k.p[0] = this.wall.left + f; k.o[0] = k.p[0] + (k.p[0] - k.o[0]) * .2 }
        const q = C.inside(k.p, f * .6); if (q && !n) { if (C.tall < 2.1 && k.p[1] > C.tall * .42) { q.n = [0, 1, 0]; q.d = Math.min(.08, C.tall + f - k.p[1]) } const cv = C.speed(k.p), v = add(k.p, k.o, -1); k.p = add(k.p, q.n, Math.min(q.d, .06)); const rel = add(v, cv, -h), vn = dot(rel, q.n); if (vn < 0) k.o = add(k.p, add(v, q.n, -vn * 1.12), -1); else k.o = add(k.p, v, -1) }
      }
    }
    // the pieces
    for (const b of this.bits) { if (b.rest > .6) continue; b.v = add(b.v, [0, -G * h, 0]); b.touch(up, 0, h); b.touch([-1, 0, 0], -this.wall.right, h); b.touch([1, 0, 0], this.wall.left, h); b.w = b.w.map(k => k * (1 - h * .8)); b.move(h); b.rest = Math.hypot(...b.v) < .25 && b.p[1] < .15 ? b.rest + h : 0 }
  }
  keep() { const P = this.P; this.frames.push({ t: this.t, bike: { p: this.bike.p.slice(), q: this.bike.q.slice(), v: this.bike.v.slice() }, wheel: this.wheel.slice(), steer: this.steer, grind: this.grind || 0, rider: JOINTS.map(j => P[j].p.slice()), car: { x: this.car.x, z: this.car.z, a: this.car.a, v: Math.hypot(this.car.vx, this.car.vz) }, bits: this.bits.map(b => ({ kind: b.kind, p: b.p.slice(), q: b.q.slice() })) }) }
  // Work out the whole thing at once, keeping sixty pictures a second.
  run(secs = 6) { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) this.step(); this.keep() } return this }
}
export { mul, about, unit, back }
