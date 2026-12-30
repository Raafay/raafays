// Everyone else on the road: how they drive, what goes wrong ahead, and how they are drawn.
import { gl, mesh, draw, update, program, use } from './gl.js'
import * as sh from './shaders.js'

export const MPH = .44704
const LANES = [-3.65, 0, 3.65], SHOULDER = -7.15, OTHER = [10.75, 14.4, 18.05]
const PAINTS = [[.60, .61, .61], [.60, .61, .61], [.018, .019, .021], [.018, .019, .021], [.018, .019, .021], [.10, .105, .11], [.10, .105, .11], [.24, .25, .255], [.24, .25, .255], [.030, .055, .16], [.018, .035, .10], [.36, .018, .018], [.22, .010, .012], [.045, .11, .22], [.03, .07, .05], [.30, .28, .23], [.42, .10, .015]]
const VANS = [[.62, .62, .61], [.62, .62, .61], [.62, .62, .61], [.24, .25, .255], [.018, .019, .021], [.03, .055, .16]]
const CABS = [[.60, .61, .61], [.36, .018, .018], [.03, .06, .20], [.02, .02, .022], [.03, .10, .06], [.50, .22, .01]]
const CARS = ['hatch', 'hatch', 'hatch', 'compact', 'saloon', 'saloon', 'estate', 'suv', 'suv', 'mpv', 'fourby', 'coupe']
const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x))

export class Traffic {
  constructor(models, pics) {
    this.pics = pics; this.size = {}; this.kinds = {}
    for (const [k, m] of Object.entries(models)) {
      if (k === 'bike') continue
      const max = k === 'hgv' ? 26 : 34, inst = new Float32Array(max * 12), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW)
      const s = 48; this.kinds[k] = { m: mesh([...m.parts, { loc: 4, size: 4, buffer: ib, stride: s, offset: 0, div: 1 }, { loc: 5, size: 4, buffer: ib, stride: s, offset: 16, div: 1 }, { loc: 6, size: 4, buffer: ib, stride: s, offset: 32, div: 1 }], m.index), inst, ib, n: 0, max, lo: m.lo, sz: m.sz }
      if (!k.endsWith('_far')) this.size[k] = { wide: Math.min(m.sz[0], { hgv: 2.55, coach: 2.55, van: 2.04, luton: 2.24, works: 2.5, caravan: 2.24 }[k] || m.sz[0] * .94), long: m.sz[2], tall: m.sz[1], mid: m.lo[2] + m.sz[2] / 2 }
    }
    const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), ix = new Uint16Array([0, 1, 2, 0, 2, 3]), dyn = n => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * 4, gl.DYNAMIC_DRAW); return b }
    this.sd = new Float32Array(90 * 8); this.sb = dyn(90 * 8); this.shadows = mesh([{ loc: 0, size: 2, data: quad }, { loc: 1, size: 4, buffer: this.sb, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.sb, stride: 32, offset: 16, div: 1 }], ix); this.sn = 0
    this.pd = new Float32Array(560 * 8); this.pb = dyn(560 * 8); this.puffs = mesh([{ loc: 0, size: 2, data: quad }, { loc: 1, size: 4, buffer: this.pb, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.pb, stride: 32, offset: 16, div: 1 }], ix); this.pn = 0
    this.pr = { car: program('car', sh.car.vs, sh.car.fs), shadow: program('shadow', sh.shadow.vs, sh.shadow.fs), puff: program('puff', sh.puff.vs, sh.puff.fs) }
    this.reset(0)
  }

  reset(s) {
    this.all = []; this.other = []; this.events = []; this.edge = [s + 150, s + 190, s + 240]; this.otherEdge = [s - 100, s - 60, s - 140]; this.nextEvent = s + 2300; this.lastEvent = ''; this.id = 0; this.cones = []
  }

  make(type, o) {
    const z = this.size[type] || this.size.hatch, big = type === 'hgv' || type === 'coach', van = type === 'van' || type === 'luton'
    return Object.assign({ id: this.id++, type, s: 0, x: 0, lane: 1, v: 25, want: 28, wide: z.wide, long: z.long, tall: z.tall, mid: z.mid, paint: type === 'hgv' ? pick(CABS) : van ? pick(VANS) : type === 'coach' ? [.62, .62, .61] : pick(PAINTS), livery: type === 'hgv' ? Math.floor(Math.random() * 4) : 0, plate: Math.floor(Math.random() * 8), drift: rnd(-.2, .2), sway: .07, wander: Math.random() * 9, dirt: big || van ? rnd(.4, 1) : rnd(.05, .75), lights: Math.random() < .5, ind: 0, wait: 0, tx: null, hold: rnd(2, 9), brake: false, lean: 0, passed: false, near: 9, clip: false }, o)
  }

  // How busy and how awkward the road is. Level counts junctions passed; it keeps climbing but never quite gets impossible.
  static mood(level) {
    const k = 1 - Math.exp(-level / 5.5)
    return { gap: [66 - 20 * k, 82 - 34 * k, 114 - 58 * k], fidget: .10 + .60 * k, blind: .06 + .62 * k, lorries: .34 + .22 * k, hug: .19 + .19 * k, sway: .05 + .09 * k, signal: 1.7 - .75 * k }
  }

  spawn(s, level) {
    const M = Traffic.mood(level), far = s + 980
    for (let l = 0; l < 3; l++) while (this.edge[l] < far) {
      const at = this.edge[l], ev = this.events.find(e => at > e.s0 - 60 && at < e.s1 + 30), r = Math.random(); let type
      if (l === 0) type = r < M.lorries ? 'hgv' : r < M.lorries + .05 ? 'coach' : r < M.lorries + .15 ? 'van' : r < M.lorries + .20 ? 'luton' : r < M.lorries + .235 ? 'tow' : pick(CARS)
      else if (l === 1) type = r < M.lorries * .34 ? 'hgv' : r < .30 ? 'van' : r < .33 ? 'coach' : pick(CARS)
      else type = r < .11 ? 'van' : pick(CARS)
      let gap = M.gap[l] * rnd(.45, 1.65)
      if (ev && ev.kind === 'queue') gap = rnd(3.2, 8)
      const tow = type === 'tow', v = [58, 68, 78][l] * MPH * rnd(.95, 1.06) * (type === 'hgv' && l === 1 ? .90 : 1), c = this.make(tow ? pick(['suv', 'estate', 'fourby']) : type, { lane: l, x: LANES[l], v, want: v })
      if (ev && ev.kind === 'works' && ev.lane === l) { this.edge[l] = ev.s1 + rnd(30, 90); continue }
      if (ev && ev.kind === 'queue') c.v = ev.v
      else { // plenty of people drive right on the white line, and a few wander about
        const room = (3.65 - c.wide) / 2; if (Math.random() < M.hug) c.drift = (Math.random() < .5 ? -1 : 1) * (room - rnd(.02, .16)); else if (Math.random() < M.sway) c.sway = room * rnd(.6, .9)
      }
      c.s = at + c.long / 2; this.all.push(c); this.edge[l] = at + c.long + gap
      if (tow) { const q = this.make('caravan', { lane: l, x: LANES[l], s: c.s - c.long / 2 - 3.9, v, want: v, tow: c, plate: c.plate }); this.all.push(q); c.s += 7.6; q.s = c.s - c.long / 2 - 3.7; this.edge[l] += 8 }
    }
    for (let l = 0; l < 3; l++) while (this.otherEdge[l] < s + 1050) {
      const r = Math.random(), type = l === 2 ? (r < .5 ? 'hgv' : r < .65 ? 'van' : pick(CARS)) : l === 1 ? (r < .16 ? 'hgv' : pick(CARS)) : pick(CARS)
      const c = this.make(type, { x: OTHER[l] + rnd(-.2, .2), v: [80, 70, 58][l] * MPH * rnd(.94, 1.06), s: this.otherEdge[l], lights: true }); this.other.push(c); this.otherEdge[l] += c.long + [70, 58, 50][l] * rnd(.5, 1.9)
    }
  }

  // Something to deal with further up the road.
  plan(s, level) {
    if (s + 1000 < this.nextEvent) return null
    const at = this.nextEvent, r = Math.random(); let e
    const options = ['stopped']; if (level >= 1) options.push('works', 'stopped'); if (level >= 2) options.push('queue', 'works'); if (level >= 4) options.push('queue')
    let kind = pick(options); if (kind === this.lastEvent && options.length > 1) kind = pick(options.filter(k => k !== kind)); this.lastEvent = kind
    if (kind === 'stopped') { // broken down on the hard shoulder, sometimes with help behind
      e = { kind, s0: at, s1: at + 40 }; const c = this.make(pick([...CARS, 'van', 'hgv']), { x: SHOULDER, lane: -1, s: at + 20, v: 0, want: 0, hazard: true, still: true }); this.all.push(c)
      if (r < .55) this.all.push(this.make('suv', { x: SHOULDER + .1, lane: -1, s: at + 20 - c.long / 2 - 13, v: 0, want: 0, still: true, patrol: 10, flash: true, paint: [.66, .68, .03], dirt: .15, lights: true }))
      this.nextEvent = at + rnd(900, 1500)
    } else if (kind === 'works') {
      const lane = r < .5 ? 2 : 0, long = 430 + Math.min(level, 10) * 32; e = { kind, lane, s0: at, s1: at + long }
      const edge = lane ? 1.825 + .35 : -1.825 - .35, out = lane ? 5.4 : -5.6
      for (let q = 0; q <= 1; q += 1 / 13) this.cones.push({ s: at + q * 110, x: out + (edge - out) * q })
      for (let q = at + 119; q < e.s1; q += 9) this.cones.push({ s: q, x: edge })
      this.all.push(this.make('works', { x: LANES[lane], lane: lane + 5, s: at + 142, v: 0, want: 0, still: true, flash: true, paint: [.60, .42, .01], lights: true, dirt: .5 })); this.all.push(this.make('van', { x: LANES[lane] + (lane ? .5 : -.5), lane: lane + 5, s: e.s1 - 60, v: 0, want: 0, still: true, flash: true, paint: [.60, .42, .01], dirt: .5 }))
      this.nextEvent = e.s1 + rnd(800, 1300)
    } else { e = { kind, s0: at, s1: at + 260 + Math.min(level, 14) * 26, v: rnd(17, 27) * MPH }; this.nextEvent = e.s1 + rnd(900, 1500) }
    this.events.push(e); return e
  }

  step(dt, me, level) {
    const M = Traffic.mood(level), A = this.all
    this.spawn(me.s, level)
    A.sort((a, b) => a.s - b.s)
    for (let i = 0; i < A.length; i++) {
      const c = A[i]; if (c.still) continue
      if (c.tow) { const d = c.tow.s - c.tow.long / 2 - 3.7; c.s = d; c.v = c.tow.v; c.x += (c.tow.x - c.x) * Math.min(1, dt * 2.2); c.lane = c.tow.lane; c.ind = c.tow.ind; c.brake = c.tow.brake; continue }
      let want = c.want
      for (const e of this.events) if (e.kind === 'queue' && c.s > e.s0 - 330 && c.s < e.s1) want = Math.min(want, e.v + Math.max(0, (e.s0 - c.s) / 330) * (c.want - e.v))
      else if (e.kind === 'works' && c.s > e.s0 - 420 && c.s < e.s1) want = Math.min(want, 50 * MPH)
      // follow whoever is in front, in this lane or the one being moved into
      let lead = null; for (let j = i + 1; j < A.length; j++) { const o = A[j]; if (o.s - c.s > 190) break; if (o === c || o.tow === c) continue; if (Math.abs(o.x - (c.tx ?? c.x)) < 1.9 || Math.abs(o.x - c.x) < 1.75) { lead = o; break } }
      let gap = lead ? lead.s - c.s - (lead.long + c.long) / 2 : 999, lv = lead ? lead.v : 0
      const em = this.events.find(e => e.kind === 'works' && e.lane === c.lane && c.tx == null && c.s < e.s0 + 6 && e.s0 - c.s < 320); if (em && em.s0 - c.s - c.long / 2 < gap) { gap = Math.max(.5, em.s0 - 4 - c.s - c.long / 2); lv = 0 }
      const mine = me.s - c.s - (c.long / 2 + 1); if (me.live && mine > 0 && mine < gap && Math.abs(me.x - c.x) < 1.2 && me.v < c.v + 4) { gap = mine; lv = me.v } // they do try not to run the rider over from behind
      const T = c.type === 'hgv' ? 1.25 : .95, dv = c.v - lv, star = 2.2 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(1.6 * 3))), acc = clamp(1.5 * (1 - (c.v / Math.max(want, .5)) ** 4 - (gap < 990 ? (star / Math.max(gap, .4)) ** 2 : 0)), -7.5, 1.6)
      c.v = Math.max(0, c.v + acc * dt); c.s += c.v * dt; c.brake = acc < -1.1 || (c.brake && acc < -.35); c.hazard = c.type !== 'caravan' && c.v < 11 && c.brake
      // changing lanes: look, signal, then go
      c.hold -= dt
      if (c.tx == null && !c.ind && c.hold < 0) {
        c.hold = rnd(.6, 2.2); const must = em ? (c.lane === 0 ? 1 : 1) : null, slow = lead && gap < 46 && lead.v < c.want - 1.2, idle = Math.random() < M.fidget * .16
        const go = must ?? (slow ? c.lane + (c.lane < 2 && !(c.type === 'hgv' && c.lane === 1) ? 1 : -1) : idle || (c.lane > 0 && !slow && Math.random() < .10) ? c.lane + (Math.random() < .62 ? -1 : 1) : null)
        if (go != null && go >= 0 && go < 3 && !(c.type === 'hgv' && go === 2) && !this.events.some(e => e.kind === 'works' && e.lane === go && c.s > e.s0 - 420 && c.s < e.s1) && !this.events.some(e => e.kind === 'queue' && c.s > e.s0 - 120 && c.s < e.s1) && this.clear(c, go, me, M)) { c.go = go; c.ind = Math.sign(LANES[go] - c.x) || 1; c.wait = (must ? 1 : M.signal) * rnd(.85, 1.25) }
      }
      if (c.ind && c.tx == null) { c.wait -= dt; if (c.wait < 0) { if (this.clear(c, c.go, me, M)) c.tx = LANES[c.go]; else c.ind = 0 } }
      if (c.tx != null) { const d = c.tx - c.x, r = (c.type === 'hgv' || c.type === 'coach' ? 1.05 : 1.55) * (em ? 1.3 : 1), sp = Math.sign(d) * Math.min(r, Math.abs(d) * 1.5 + .12); c.x += sp * dt; c.turn = Math.atan2(sp, Math.max(c.v, 8)); c.lean = -sp * .010; if (Math.abs(d) < .06) { c.lane = c.go; c.tx = null; c.ind = 0; c.hold = rnd(3, 10); c.turn = 0; c.lean = 0 } }
      else { const q = LANES[c.lane] + c.drift + Math.sin(me.t * (c.sway > .2 ? 1.1 : .5) + c.wander) * c.sway; c.x += (q - c.x) * Math.min(1, dt * .8) }
    }
    for (const c of this.other) c.s -= c.v * dt
    for (let l = 0; l < 3; l++) { this.otherEdge[l] -= [80, 70, 58][l] * MPH * dt; this.edge[l] += [58, 68, 78][l] * MPH * dt }
    this.all = A.filter(c => c.s > me.s - 190); this.other = this.other.filter(c => c.s > me.s - 170); this.cones = this.cones.filter(c => c.s > me.s - 60); this.events = this.events.filter(e => e.s1 > me.s - 200)
  }
  // Is there room? Careful drivers wait for the bike too. The others don't always look.
  clear(c, go, me, M) {
    const x = LANES[go]; for (const o of this.all) if (o !== c && o.tow !== c && c.tow !== o && Math.abs(o.x - x) < 2.4 && Math.abs(o.s - c.s) < (o.long + c.long) / 2 + 6 + Math.max(0, (o.s < c.s ? o.v - c.v : c.v - o.v) * 1.6)) return false
    if (me.live && Math.abs(me.x - x) < 3) { const d = c.s - me.s, t = d / Math.max(me.v - c.v, 1); if (Math.abs(d) < c.long / 2 + 3) return false; if (d > 0 && t < (c.blind ??= Math.random() < M.blind) ? t < .95 : d > 0 && t < 2.3) return false }
    return true
  }

  // ---------- drawing ----------
  gather(me, time, wet, night, quality) {
    for (const k of Object.values(this.kinds)) k.n = 0; this.sn = 0
    const add = (kind, x, tilt, d, turn, rel, on, dirt, plate, paint, livery) => { const k = this.kinds[kind]; if (!k || k.n >= k.max) return; const o = k.n++ * 12, a = k.inst; a[o] = x; a[o + 1] = tilt; a[o + 2] = d; a[o + 3] = turn; a[o + 4] = rel; a[o + 5] = on; a[o + 6] = dirt; a[o + 7] = plate; a[o + 8] = paint[0]; a[o + 9] = paint[1]; a[o + 10] = paint[2]; a[o + 11] = livery }
    const blink = (time * 1.45) % 1 < .55, gloom = night > .12 || wet > .35, near = quality > 1 ? 95 : quality > 0 ? 60 : 34
    const each = (c, back) => {
      const d = c.s - me.s; if (d > 1050 || d < -185) return; const l = c.lights || gloom || c.hazard
      let on = (c.brake || (c.still && false) ? 1 : 0) | (blink && (c.hazard || c.ind < 0) ? 2 : 0) | (blink && (c.hazard || c.ind > 0) ? 4 : 0) | (l ? 8 : 0) | (c.patrol === 9 ? 16 : 0) | (c.flash ? 32 : 0)
      const kind = Math.abs(d) > near && this.kinds[c.type + '_far'] ? c.type + '_far' : c.type
      add(kind, c.x, c.lean || 0, d - (back ? -c.mid : c.mid), back ? Math.PI : c.turn || 0, back ? me.v + c.v : me.v - c.v, on, c.dirt * (.5 + .5 * wet), c.plate, c.paint, c.patrol || c.livery)
      if (c.patrol && Math.abs(d) < 400) { const K = this.kinds.lightbar; if (K.n < K.max) { add('lightbar', c.x, 0, d - .2, 0, me.v - c.v, on, 0, 0, [c.tall - .06, 0, 0], 0) } }
      if (this.sn < 90 && d < 420 && d > -60) { const o = this.sn++ * 8, a = this.sd; a[o] = c.x; a[o + 1] = back ? 0 : c.turn || 0; a[o + 2] = d; a[o + 4] = c.wide / 2; a[o + 5] = c.long / 2; a[o + 6] = c.tall > 2.2 ? .84 : .78 }
    }
    for (const c of this.all) each(c, false); for (const c of this.other) each(c, true)
    for (const k of Object.values(this.kinds)) if (k.n) update(k.ib, k.inst, k.n * 12); if (this.sn) update(this.sb, this.sd, this.sn * 8)
    this.spray(me, time, wet, quality)
  }
  // Water thrown up behind wheels, hanging in the air while the vehicle drives on.
  spray(me, time, wet, quality) {
    this.pn = 0; this.mist = 0; if (wet < .12) return
    const out = [], one = (c, sign) => {
      const d = c.s - me.s, big = c.tall > 2.9 ? 1 : c.tall > 2.2 ? .5 : .22; if (d > 330 || d < -70 || c.v < 9) return
      const n = Math.round((big > .9 ? 15 : big > .4 ? 8 : 5) * (quality > 1 ? 1 : quality > 0 ? .75 : .45)), life = big > .9 ? 1.25 : .7, pow = (c.v / 27) ** 2
      for (let i = 0; i < n; i++) {
        const ph = ((time / life + i / n + c.id * .37) % 1), age = ph * life, side = i % 2 ? 1 : -1, h = ((i * 7.3 + c.id * 3.1) % 1), z = d - sign * (c.long / 2 - (big > .9 ? 2.4 : .6)) - sign * c.v * age * .55
        const size = (big > .9 ? .8 : .42) + ph * (big > .9 ? 2.7 : 1.15), a = wet * pow * (big > .9 ? .40 : big > .4 ? .26 : .17) * Math.sin(Math.PI * Math.min(1, ph * 1.25 + .06)) * (1 - ph * .35)
        if (z > -8 && z < 330 && a > .008) out.push([c.x + side * (c.wide * .36 + ph * .75) + (h - .5) * .5, .30 + size * .46 + ph * (big > .9 ? 1.1 : .35), z, size, a, i * 1.7 + c.id + time * .5 * side, 1.25, 0])
        if (sign > 0 && z > -2 && z < 9 && Math.abs(c.x - me.x) < 2.6) this.mist += a * .12
      }
    }
    for (const c of this.all) one(c, 1); for (const c of this.other) if (c.s - me.s < 170) one(c, -1)
    out.sort((a, b) => b[2] - a[2]); const D = this.pd; for (const q of out.slice(-560)) { D.set(q, this.pn * 8); this.pn++ } if (this.pn) update(this.pb, D, this.pn * 8)
  }
  draw(pass) {
    const P = this.pics, R = this.pr
    if (pass < 2 && this.sn && pass === 0) { use(R.shadow, {}); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); draw(this.shadows, this.sn); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND) }
    use(R.car, { tEnv: P.env, tNoise: P.noise, tCars: P.cars, tParts: P.parts })
    for (const k of Object.values(this.kinds)) if (k.n) { gl.uniform3fv(R.car.u.uSize, k.sz); gl.uniform3fv(R.car.u.uBase, k.lo); draw(k.m, k.n) }
  }
  drawSpray() { if (!this.pn) return; use(this.pr.puff, { tNoise: this.pics.noise, tEnv: this.pics.env }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); draw(this.puffs, this.pn); gl.depthMask(true); gl.disable(gl.BLEND) }
}
