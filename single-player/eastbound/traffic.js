// Draws everyone else on the road. How they drive is in drivers.js; this turns it into pictures, shadows and spray.
import { gl, mesh, draw, update, program, use } from './gl.js'
import * as sh from './shaders.js'
import { Drivers, MPH } from './drivers.js'
export { MPH }

const FLOATS = 13, SHADOWS = 130 // numbers for each vehicle drawn, and how many shadows there can be
// Slip roads climb and fall away from the motorway, so each vehicle also carries how far above our road it is.
const lift = (src, from, to) => src.includes('iLift') ? src : src.replace(from, to)
const carVS = lift(sh.car.vs, 'uniform vec3 uSize, uBase;', 'layout(location = 7) in float iLift; uniform vec3 uSize, uBase;').replace('iA.x, p.y, p.z * c', 'iA.x, p.y + iLift, p.z * c')
const shadowVS = sh.shadow.vs.replace('iA.x, .012, p.y * c', 'iA.x, .012 + iA.w, p.y * c')

export class Traffic extends Drivers {
  constructor(models, pics) {
    super(); this.pics = pics; this.size = {}; this.kinds = {}
    for (const [k, m] of Object.entries(models)) {
      if (k === 'bike') continue
      const max = k === 'hgv' ? 34 : 56, inst = new Float32Array(max * FLOATS), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW)
      const s = FLOATS * 4; this.kinds[k] = { m: mesh([...m.parts, { loc: 4, size: 4, buffer: ib, stride: s, offset: 0, div: 1 }, { loc: 5, size: 4, buffer: ib, stride: s, offset: 16, div: 1 }, { loc: 6, size: 4, buffer: ib, stride: s, offset: 32, div: 1 }, { loc: 7, size: 1, buffer: ib, stride: s, offset: 48, div: 1 }], m.index), inst, ib, n: 0, max, lo: m.lo, sz: m.sz }
      if (!k.endsWith('_far')) this.size[k] = { wide: Math.min(m.sz[0], { hgv: 2.55, coach: 2.55, van: 2.04, luton: 2.24, works: 2.5, caravan: 2.24 }[k] || m.sz[0] * .94), long: m.sz[2], tall: m.sz[1], mid: m.lo[2] + m.sz[2] / 2 }
    }
    const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), ix = new Uint16Array([0, 1, 2, 0, 2, 3]), dyn = n => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * 4, gl.DYNAMIC_DRAW); return b }
    this.sd = new Float32Array(SHADOWS * 8); this.sb = dyn(SHADOWS * 8); this.shadows = mesh([{ loc: 0, size: 2, data: quad }, { loc: 1, size: 4, buffer: this.sb, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.sb, stride: 32, offset: 16, div: 1 }], ix); this.sn = 0
    this.pd = new Float32Array(560 * 8); this.pb = dyn(560 * 8); this.puffs = mesh([{ loc: 0, size: 2, data: quad }, { loc: 1, size: 4, buffer: this.pb, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.pb, stride: 32, offset: 16, div: 1 }], ix); this.pn = 0
    this.pr = { car: program('car', carVS, sh.car.fs), shadow: program('shadow', shadowVS, sh.shadow.fs), puff: program('puff', sh.puff.vs, sh.puff.fs) }
    this.reset(0)
  }

  // ---------- drawing ----------
  // me: where it is seen from. `eye` is how high up that is when it is behind the bike, and then anything the camera is inside is left out.
  gather(me, time, wet, night, quality) {
    for (const k of Object.values(this.kinds)) k.n = 0; this.sn = 0
    const add = (kind, x, tilt, d, turn, rel, on, dirt, plate, paint, livery, y) => { const k = this.kinds[kind]; if (!k || k.n >= k.max) return; const o = k.n++ * FLOATS, a = k.inst; a[o] = x; a[o + 1] = tilt; a[o + 2] = d; a[o + 3] = turn; a[o + 4] = rel; a[o + 5] = on; a[o + 6] = dirt; a[o + 7] = plate; a[o + 8] = paint[0]; a[o + 9] = paint[1]; a[o + 10] = paint[2]; a[o + 11] = livery; a[o + 12] = y || 0 }
    const blink = (time * 1.45) % 1 < .55, gloom = night > .12 || wet > .35, near = quality > 1 ? 95 : quality > 0 ? 60 : 34
    const each = (c, back) => {
      const d = c.s - me.s; if (d > 1050 || d < -185 || me.eye && c.tall > me.eye - .5 && Math.abs(d) < c.long / 2 + .25 && Math.abs(c.x - me.x) < c.wide / 2 + .12) return; const l = c.lights || gloom || c.hazard
      let on = (c.brake || (c.still && false) ? 1 : 0) | (blink && (c.hazard || c.ind < 0) ? 2 : 0) | (blink && (c.hazard || c.ind > 0) ? 4 : 0) | (l ? 8 : 0) | (c.patrol === 9 ? 16 : 0) | (c.flash ? 32 : 0)
      const kind = Math.abs(d) > near && this.kinds[c.type + '_far'] ? c.type + '_far' : c.type
      add(kind, c.x, c.lean || 0, d - (back ? -c.mid : c.mid), back ? Math.PI : c.turn || 0, back ? me.v + c.v : me.v - c.v, on, c.dirt * (.5 + .5 * wet), c.plate, c.paint, c.patrol || c.livery, c.y)
      if (c.patrol && Math.abs(d) < 400) { const K = this.kinds.lightbar; if (K.n < K.max) { add('lightbar', c.x, 0, d - .2, 0, me.v - c.v, on, 0, 0, [c.tall - .06, 0, 0], 0, c.y) } }
      if (this.sn < SHADOWS && d < 420 && d > -60) { const o = this.sn++ * 8, a = this.sd; a[o] = c.x; a[o + 1] = back ? 0 : c.turn || 0; a[o + 2] = d; a[o + 3] = c.y || 0; a[o + 4] = c.wide / 2; a[o + 5] = c.long / 2; a[o + 6] = c.tall > 2.2 ? .84 : .78 }
    }
    for (const c of this.all) each(c, false); for (const c of this.other) each(c, true)
    for (const k of Object.values(this.kinds)) if (k.n) update(k.ib, k.inst, k.n * FLOATS); if (this.sn) update(this.sb, this.sd, this.sn * 8)
    this.spray(me, time, wet, quality)
  }
  under(list) { // shadows for anything that isn't a vehicle
    if (!list || !list.length) return; for (const q of list) if (this.sn < SHADOWS) { const o = this.sn++ * 8, a = this.sd; a[o] = q.x; a[o + 1] = q.turn || 0; a[o + 2] = q.d; a[o + 3] = q.y || 0; a[o + 4] = q.w; a[o + 5] = q.l; a[o + 6] = q.k } update(this.sb, this.sd, this.sn * 8)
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
