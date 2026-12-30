// Builds the roadside: tarmac, banks, woods, barriers, bridges, gantries, signs and lamps, and decides what is in view.
import { gl, mesh, draw, update, program, use, texture } from './gl.js'
import * as sh from './shaders.js'
import { random } from './route.js'
import { Signs } from './signs.js'

// Rows across the road: close together near the rider, further apart in the distance.
const ROWS = (() => { const a = []; let d = -215; while (d < 1690) { a.push(d); d += d < -40 ? 14 : d < 130 ? 4 : Math.min(26, 4 + (d - 130) * .055) } a.push(1700); return a })()

function sheet(cols) { // a grid of points: cols across, ROWS along
  const p = [], ix = [], w = cols.length; for (const d of ROWS) for (const x of cols) p.push(x, d)
  for (let r = 0; r < ROWS.length - 1; r++) for (let c = 0; c < w - 1; c++) { const i = r * w + c; ix.push(i, i + 1, i + w + 1, i, i + w + 1, i + w) }
  return mesh([{ loc: 0, size: 2, data: new Float32Array(p) }], new Uint16Array(ix))
}
// A shape in section, pulled along the road.
function pulled(pts, col, a) {
  const p = [], n = [], c = [], ix = [], rows = ROWS.filter(d => d > -120 && d < 1300); let k = 0
  for (let j = 0; j < pts.length - 1; j++) {
    const [x0, y0] = pts[j], [x1, y1] = pts[j + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, q = pts[j][2] || col
    rows.forEach((d, r) => { p.push(x0, y0, d, x1, y1, d); n.push(nx, ny, 0, nx, ny, 0); for (let i = 0; i < 2; i++) c.push(q[0] * 255, q[1] * 255, q[2] * 255, a * 255); if (r) ix.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); k += 2 })
  }
  return mesh([{ loc: 0, size: 3, data: new Float32Array(p) }, { loc: 1, size: 3, data: new Float32Array(n) }, { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, norm: true, data: new Uint8Array(c) }], new Uint32Array(ix))
}

const CONCRETE = [.36, .355, .335], STEEL = [.42, .44, .45], DARK = [.035, .036, .038], LENS = [1, .86, .62], C = 0, S = .15, P = .5
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = [] }
  quad(v, n, col, m, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) { const k = this.p.length / 3; v.forEach((q, i) => { this.p.push(...q); this.n.push(...n); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, m * 255); this.t.push(...uv[i]) }); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this }
  box(x0, y0, z0, x1, y1, z1, col, m = P) {
    this.quad([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], [0, 0, -1], col, m); this.quad([[x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1]], [0, 0, 1], col, m)
    this.quad([[x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1]], [-1, 0, 0], col, m); this.quad([[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], [1, 0, 0], col, m)
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], col, m); return this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], col, m)
  }
  beam(a, b, w, col, m = S) { // a square bar between two points
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), f = d.map(v => v / l), u = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
    let r = x(f, u); const rl = Math.hypot(...r); r = r.map(v => v / rl); const v = x(r, f), at = (p, i, j) => p.map((q, k) => q + r[k] * i * w / 2 + v[k] * j * w / 2)
    for (const [n, i0, j0, i1, j1] of [[r, 1, -1, 1, 1], [r.map(q => -q), -1, 1, -1, -1], [v, 1, 1, -1, 1], [v.map(q => -q), -1, -1, 1, -1]]) this.quad([at(a, i0, j0), at(a, i1, j1), at(b, i1, j1), at(b, i0, j0)], n, col, m); return this
  }
  tube(x, y0, y1, z, r0, r1, col, m = P, n = 10) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, c0 = Math.cos(a), s0 = Math.sin(a), c1 = Math.cos(b), s1 = Math.sin(b), k = this.p.length / 3; for (const [c, s, r, y] of [[c0, s0, r0, y0], [c1, s1, r0, y0], [c1, s1, r1, y1], [c0, s0, r1, y1]]) { this.p.push(x + c * r, y, z + s * r); this.n.push(c, (r0 - r1) / Math.max(y1 - y0, .01), s); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, m * 255); this.t.push(0, 0) } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3) } return this }
  done(max) {
    const inst = new Float32Array(max * 14), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW)
    const s = 56, m = mesh([{ loc: 0, size: 3, data: new Float32Array(this.p) }, { loc: 1, size: 3, data: new Float32Array(this.n) }, { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, norm: true, data: new Uint8Array(this.c.map(v => Math.min(255, Math.round(v)))) }, { loc: 3, size: 2, data: new Float32Array(this.t) },
      { loc: 4, size: 4, buffer: ib, stride: s, offset: 0, div: 1 }, { loc: 5, size: 4, buffer: ib, stride: s, offset: 16, div: 1 }, { loc: 6, size: 4, buffer: ib, stride: s, offset: 32, div: 1 }, { loc: 7, size: 2, buffer: ib, stride: s, offset: 48, div: 1 }], new Uint16Array(this.i))
    return { m, inst, ib, n: 0, max }
  }
}
const put = (k, x, y, d, turn = 0, sx = 1, sy = 1, sz = 1, follow = 0, uv = null, lit = 0, spin = 0) => { if (k.n >= k.max) return; const o = k.n++ * 14, a = k.inst; a[o] = x; a[o + 1] = y; a[o + 2] = d; a[o + 3] = turn; a[o + 4] = sx; a[o + 5] = sy; a[o + 6] = sz; a[o + 7] = follow; if (uv) { a[o + 8] = uv[0]; a[o + 9] = uv[1]; a[o + 10] = uv[2]; a[o + 11] = uv[3] } a[o + 12] = lit; a[o + 13] = spin }

export class World {
  constructor(pics) {
    this.pics = pics; this.signs = new Signs()
    const LEFT = -8.775, RIGHT = 23.175
    this.road = sheet([LEFT, -7, -5.475, -1.825, 1.825, 5.475, 6.6, 7.8, 8.925, 12.575, 16.225, 19.875, RIGHT])
    this.banks = [sheet([-900, -420, -220, -130, -85, -58, -42, -32, -26, -21.8, -18.5, -16, -14, -12.4, -11, -10, LEFT]), sheet([RIGHT, 24.4, 25.4, 26.8, 28.4, 30.4, 32.9, 36.2, 40, 46, 56, 72, 98, 142, 230, 430, 900])]
    const st = sheet([0, 1]); this.strip = st
    this.strips = [ // where, how tall, what switches it on, lean | metres per repeat, offset, rows of the picture | tint, how far it is drawn
      { a: [-31, 17, 1, 0], b: [60, .43, 523 / 1432, 1067 / 1432], c: [.8, .86, .86], f: 0 }, { a: [46, 17, 2, 0], b: [60, .71, 523 / 1432, 1067 / 1432], c: [.8, .86, .86], f: 0 },
      { a: [-16.6, 14.8, 1, 1.4], b: [60, 0, 1 / 1432, 511 / 1432], c: [1, 1, 1], f: 0 }, { a: [31, 14.8, 2, -1.4], b: [60, .21, 1 / 1432, 511 / 1432], c: [1, 1, 1], f: 0 },
      { a: [-18.2, 2.9, 4, .3], b: [36, .3, 1079 / 1432, 1281 / 1432], c: [.9, .95, .85], f: 0 }, { a: [32.6, 2.9, 5, -.3], b: [36, .6, 1079 / 1432, 1281 / 1432], c: [.9, .95, .85], f: 0 },
      { a: [-9.85, .62, 0, .12], b: [9, .37, 1294 / 1432, 1427 / 1432], c: [.62, .72, .46], f: 190 }, { a: [-9.02, .36, 0, .08], b: [9, 0, 1294 / 1432, 1427 / 1432], c: [.62, .70, .46], f: 160 }, { a: [23.5, .5, 0, -.1], b: [9, .6, 1294 / 1432, 1427 / 1432], c: [.62, .72, .46], f: 170 }
    ]
    // concrete barrier down the middle, steel one on the left, stone walls on the moor, timber fences by houses
    const step = [[.30, 0], [.30, .08], [.17, .33], [.105, .90], [-.105, .90], [-.17, .33], [-.30, .08], [-.30, 0]].map(([x, y]) => [7.2 + x, y])
    this.middle = pulled(step.reverse(), [.40, .395, .375], C)
    const w = -9.62, wb = [[0, .43], [.045, .47], [.045, .53], [0, .57], [0, .63], [.045, .67], [.045, .73], [0, .77], [-.02, .77], [-.02, .43]].map(([x, y]) => [w + x, y]); this.left = pulled(wb.reverse(), STEEL, S)
    const wall = x => [[x - .28, -.1], [x - .20, 1.12], [x - .16, 1.26], [x + .16, 1.26], [x + .20, 1.12], [x + .28, -.1]]
    this.walls = [pulled(wall(-16.4), [.16, .15, .13], C), pulled(wall(30.2), [.16, .15, .13], C)]
    const fence = x => [[x - .05, -.2], [x - .05, 2.9], [x + .05, 2.9], [x + .05, -.2]]; this.fences = [pulled(fence(-13.4), [.17, .125, .085], .75), pulled(fence(28.2), [.17, .125, .085], .75)]
    this.kinds = this.furniture()
    // trees
    const tp = new Float32Array([-.5, 0, .5, 0, .5, 1, -.5, 1]); this.treeData = new Float32Array(420 * 8); this.treeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.treeBuf); gl.bufferData(gl.ARRAY_BUFFER, this.treeData.byteLength, gl.DYNAMIC_DRAW)
    this.trees = mesh([{ loc: 0, size: 2, data: tp }, { loc: 1, size: 4, buffer: this.treeBuf, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.treeBuf, stride: 32, offset: 16, div: 1 }], new Uint16Array([0, 1, 2, 0, 2, 3])); this.treeCount = 0
    this.pr = {}; for (const k of ['sky', 'road', 'verge', 'strip', 'tree', 'solid', 'rail']) this.pr[k] = program(k, sh[k].vs, sh[k].fs)
  }

  furniture() {
    const K = {}
    let b = new Build().box(-23, 5.75, -.5, 37, 6.95, .5, CONCRETE, C).box(-23, 5.55, -.46, 37, 5.75, -.30, CONCRETE, C).box(-23, 5.55, .30, 37, 5.75, .46, CONCRETE, C)
    for (const z of [-.485, .485]) { for (const y of [7.25, 7.62, 8.0]) b.beam([-23, y, z], [37, y, z], .07, STEEL); for (let x = -22; x < 37; x += 2.4) b.box(x - .04, 6.95, z - .006, x + .04, 8.02, z + .006, STEEL, S) }
    for (const x of [-11.2, 7.2, 25.6]) { b.box(x - .55, 5.05, -.46, x + .55, 5.75, .46, CONCRETE, C); for (const z of [-.33, 0, .33]) b.box(x - .42, -.2, z - .045, x + .42, 5.1, z + .045, CONCRETE, C) }
    b.box(-24.5, -.5, -.52, -21.2, 5.8, .52, CONCRETE, C).box(35.6, -.5, -.52, 39, 5.8, .52, CONCRETE, C); K.bridge = b.done(8)
    b = new Build().box(-23, 5.7, -1.2, 37, 5.92, 1.2, STEEL, S); for (const z of [-1.2, 1.2]) { b.beam([-23, 7.2, z], [37, 7.2, z], .12, STEEL).beam([-23, 5.8, z], [37, 5.8, z], .22, STEEL); for (let x = -23; x < 37; x += 2.4) { b.beam([x, 5.8, z], [x, 7.2, z], .08, STEEL); b.beam([x, 5.8, z], [x + 2.4, 7.2, z], .06, STEEL) } } for (const x of [-11, 7.2, 25.4]) b.box(x - .3, -.2, -.45, x + .3, 5.75, .45, CONCRETE, C); K.foot = b.done(8)
    b = new Build(); for (const y of [6.25, 7.75]) for (const z of [-.55, .55]) b.beam([-11, y, z], [7.3, y, z], .13, STEEL); for (let x = -11; x < 7.2; x += 1.83) for (const z of [-.55, .55]) { b.beam([x, 6.25, z], [x + .915, 7.75, z], .07, STEEL).beam([x + .915, 7.75, z], [x + 1.83, 6.25, z], .07, STEEL) } for (let x = -11; x < 7.4; x += 1.83) b.beam([x, 6.25, -.55], [x, 6.25, .55], .06, STEEL)
    b.box(-11, 6.1, .6, 7.3, 6.16, 1.3, STEEL, S); for (const x of [-10.9, 7.2]) { b.beam([x, 0, -.5], [x, 6.3, -.5], .24, STEEL).beam([x, 0, .5], [x, 6.3, .5], .24, STEEL); for (let y = .4; y < 6; y += 1.4) b.beam([x, y, -.5], [x, y + 1.4, .5], .08, STEEL) } K.gantry = b.done(8)
    K.face = new Build().quad([[-.5, .5, 0], [.5, .5, 0], [.5, -.5, 0], [-.5, -.5, 0]], [0, 0, -1], [1, 1, 1], .5).done(60)   // anything with writing on it
    K.back = new Build().box(-.5, -.5, .02, .5, .5, .10, [.30, .31, .32], S).done(60)
    K.black = new Build().box(-.5, -.5, .01, .5, .5, .35, DARK, P).done(60)
    K.leg = new Build().box(-.055, 0, -.055, .055, 1, .055, STEEL, S).done(60)
    b = new Build().tube(0, 0, 11.6, 0, .13, .075, STEEL, S, 8); for (const k of [-1, 1]) b.beam([0, 11.5, 0], [k * 2.1, 11.95, 0], .08, STEEL).box(k * 2.45 - .42, 11.86, -.16, k * 2.45 + .42, 12.0, .16, [.30, .31, .32], S).quad([[k * 2.45 - .36, 11.855, -.12], [k * 2.45 + .36, 11.855, -.12], [k * 2.45 + .36, 11.855, .12], [k * 2.45 - .36, 11.855, .12]], [0, -1, 0], LENS, .65); K.lamp = b.done(60)
    K.post = new Build().box(-.05, 0, -.03, .05, .95, .03, [.62, .62, .60], P).box(-.052, .62, -.034, .052, .84, -.030, [.01, .09, .32], P).box(-.035, .86, -.036, .035, .93, -.030, [.7, .02, .02], P).done(24)
    K.stump = new Build().box(-.05, -.3, -.04, .02, .78, .04, STEEL, S).done(120)
    K.phone = new Build().box(-.08, 0, -.08, .08, 1.0, .08, STEEL, S).box(-.24, 1.0, -.20, .24, 1.72, .20, [.75, .22, .01], P).box(-.20, 1.40, -.206, .20, 1.62, -.200, [.8, .8, .78], P).done(6)
    const O = [.78, .10, .012], W = [.72, .72, .70]; K.cone = new Build().box(-.24, 0, -.24, .24, .04, .24, [.03, .03, .03], P).tube(0, .04, .36, 0, .16, .115, O, P, 9).tube(0, .36, .60, 0, .115, .08, W, P, 9).tube(0, .60, .78, 0, .08, .05, O, P, 9).done(260)
    b = new Build(); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.beam([x * 3.2, 0, z * 3.2], [x * .9, 26, z * .9], .34, STEEL).beam([x * .9, 26, z * .9], [x * .25, 44, z * .25], .24, STEEL) } for (let y = 0; y < 42; y += 5.2) { const w = y < 26 ? 3.2 - y * .0885 : .9 - (y - 26) * .036, u = Math.max(.25, y + 5.2 < 26 ? 3.2 - (y + 5.2) * .0885 : .9 - (y - 20.8) * .036); for (const z of [-1, 1]) b.beam([-w, y, z * w], [u, y + 5.2, z * u], .15, STEEL).beam([w, y, z * w], [-u, y + 5.2, z * u], .15, STEEL) } for (const [y, w] of [[27, 7.5], [33.5, 9], [40, 6.5]]) b.beam([-w, y, 0], [w, y, 0], .30, STEEL).beam([-w, y, 0], [0, y + 2.2, 0], .16, STEEL).beam([w, y, 0], [0, y + 2.2, 0], .16, STEEL); K.pylon = b.done(12)
    K.tower = new Build().tube(0, 0, 62, 0, 1.9, 1.1, [.62, .63, .63], P, 12).box(-1.3, 61, -2.2, 1.3, 63.8, 4.5, [.62, .63, .63], P).done(12)
    b = new Build(); for (let i = 0; i < 3; i++) { const a = i * 2.0944, c = Math.cos(a), s = Math.sin(a), at = (r, w) => [c * r - s * w, s * r + c * w, 0]; b.quad([at(1, -.9), at(1, 1.1), at(34, .15), at(34, -.12)], [0, 0, -1], [.62, .63, .63], .35) } K.blades = b.done(12)
    const ST = [.20, .17, .125], RF = [.055, .055, .06]; b = new Build().box(-6, -1, -3.6, 6, 5.2, 3.6, ST, C); b.quad([[-6.4, 5.1, -4], [6.4, 5.1, -4], [6.4, 8, 0], [-6.4, 8, 0]], [0, .8, -.6], RF, P).quad([[6.4, 5.1, 4], [-6.4, 5.1, 4], [-6.4, 8, 0], [6.4, 8, 0]], [0, .8, .6], RF, P); for (const x of [-6, 6]) b.quad([[x, 5.2, -3.6], [x, 5.2, 3.6], [x, 8, 0], [x, 8, 0]], [Math.sign(x), 0, 0], ST, C); b.box(-5.6, 7, -.5, -4.6, 9.4, .5, ST, C); for (const x of [-4, -1.4, 1.4, 4]) for (const y of [1, 3.3]) for (const z of [-3.62, 3.60]) b.box(x - .5, y, z, x + .5, y + 1.2, z + .02, DARK, P); b.box(6, -1, -2.6, 13, 3.8, 2.6, ST, C).quad([[6, 3.8, -3], [13.4, 3.8, -3], [13.4, 6, 0], [6, 6, 0]], [0, .8, -.6], RF, P).quad([[13.4, 3.8, 3], [6, 3.8, 3], [6, 6, 0], [13.4, 6, 0]], [0, .8, .6], RF, P); K.house = b.done(16)
    K.sheds = [[.38, .40, .42], [.10, .17, .27], [.42, .41, .36], [.12, .20, .15]].map(col => { const q = new Build().box(-15, -2, -24, 15, 9, 24, col, S); q.quad([[-15.3, 9, -24.3], [0, 11, -24.3], [0, 11, 24.3], [-15.3, 9, 24.3]], [-.13, .99, 0], [.33, .34, .35], S).quad([[0, 11, -24.3], [15.3, 9, -24.3], [15.3, 9, 24.3], [0, 11, 24.3]], [.13, .99, 0], [.33, .34, .35], S); for (let z = -20; z < 22; z += 9) for (const x of [-15.05, 15.0]) q.box(x, 0, z, x + .05, 4.6, z + 4.2, [.20, .21, .22], P); for (const z of [-24.05, 24]) q.quad([[-15, 9, z], [15, 9, z], [0, 11, z], [0, 11, z]], [0, 0, Math.sign(z)], col, S).box(-9, 0, z, -4, 4.8, z + .05, [.20, .21, .22], P).box(3, 6.2, z, 12, 7.8, z + .05, [.55, .55, .52], P); return q.done(10) })
    return K
  }

  // Work out what stands within view of the rider.
  gather(route, s, time, night, limits) {
    const K = this.kinds, all = [...Object.values(K).flat()]; for (const k of all) k.n = 0
    const here = route.now, shade = []; const lit = here.land
    for (const t of route.between(s - 210, s + 1690)) {
      const d = t.s - s
      if (t.kind === 'bridge') { put(K.bridge, 0, 0, d, 0, 1, 1, t.wide); shade.push([d - t.wide / 2, d + t.wide / 2, .82, 5.6]) }
      else if (t.kind === 'foot') { put(K.foot, 0, 0, d); shade.push([d - 1.2, d + 1.2, .35, 5.6]) }
      else if (t.kind === 'gantry') {
        put(K.gantry, 0, 0, d)
        if (t.art && d > -4 && d < 900) { const big = t.art.type === 'ahead', w = big ? 5.6 : 5.2, h = big ? 3.7 : 2.0, x = big ? -2.4 : -6.0, y = big ? 9.75 : 9.0, q = this.signs.place(t.art); put(K.face, x, y, d - .75, 0, w, h, 1, 0, q.uv, q.lit); put(big ? K.back : K.black, x, y, d - .75, 0, w, h, 1) }
        for (let i = 0; i < 4; i++) { const x = [-7.1, -3.65, 0, 3.65][i], a = limits(t.s, i); if (d > -4 && d < 700) { const q = this.signs.place(a); put(K.face, x, 7.0, d - .95, 0, 1.55, 1.55, 1, 0, q.uv, 1) } put(K.black, x, 7.0, d - .95, 0, 1.75, 1.75, 1) }
      } else if (t.kind === 'sign' || t.kind === 'board' || t.kind === 'count' || t.kind === 'works') {
        const small = t.kind === 'count', x = t.x ?? (small ? -10.3 : -12.4 - t.w / 2 + 1.2), lift = small ? .9 : t.kind === 'works' ? .5 : 1.7, y = lift + t.h / 2
        if (d > -3 && d < (small ? 260 : 900)) { const q = this.signs.place(t.art); put(K.face, x, y, d - .06, small ? 0 : .06, t.w, t.h, 1, t.x === undefined ? 1 : 0, q.uv, q.lit) }
        put(t.kind === 'board' ? K.black : K.back, x, y, d - .05, small ? 0 : .06, t.w, t.h, 1, t.x === undefined ? 1 : 0)
        for (const k of small ? [0] : [-.32, .32]) put(K.leg, x + k * t.w, 0, d + .1, 0, small ? .7 : 1.4, lift + t.h * .9, 1.2, t.x === undefined ? 1 : 0)
      } else if (t.kind === 'phone') put(K.phone, -10.6, 0, d, 0, 1, 1, 1, 1)
      else if (t.kind === 'pylon') put(K.pylon, t.x, -.5, d, .1, 1, 1, 1, 1)
      else if (t.kind === 'turbine') { put(K.tower, t.x, -1, d, t.turn * .1, t.size, t.size, t.size, 1); put(K.blades, t.x, 62.4 * t.size - 1, d - 2.6 * t.size, 0, t.size, t.size, t.size, 1, null, 0, time * 1.1 + t.turn) }
      else if (t.kind === 'house' || t.kind === 'farm') put(K.house, t.x ?? 38, 0, d, t.turn ?? .4, t.size ?? 1.3, t.size ?? 1.3, t.size ?? 1.3, 1)
      else if (t.kind === 'shed') put(K.sheds[t.tone], t.x, 0, d, t.turn, t.size, t.size, t.size, 1)
    }
    for (let p = Math.ceil((s - 150) / 36) * 36; p < s + 1100; p += 36) if (this.landAt(route, p)[2] > .5) put(K.lamp, 7.2, .6, p - s)
    for (let p = Math.ceil((s - 40) / 100) * 100; p < s + 700; p += 100) put(K.post, -9.32, 0, p - s, 0, 1, 1, 1, 1)
    for (let p = Math.ceil((s - 20) / 3) * 3; p < s + 170; p += 3) if (this.landAt(route, p)[3] > .5) put(K.stump, -9.66, 0, p - s, 0, 1, 1, 1, 1)
    this.placeTrees(route, s); this.shade = shade.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0])).slice(0, 6)
  }
  landAt(route, s) { const i = Math.round(s / sh.STEP) - route.tail; return route.land2[Math.max(0, Math.min(route.land2.length - 1, i))] }
  placeTrees(route, s) {
    const D = this.treeData, H = [15.4, 16, 17, 16, 13, 11.8, 13.8, 4.2]; let n = 0
    for (let i = Math.floor((s + 1150) / 11); i > (s - 120) / 11 && n < 415; i--) {
      if (i < 0) continue
      const r = random(i * 2654435761 >>> 0), g = this.landAt(route, i * 11), l = route.land[Math.max(0, Math.round(i * 11 / sh.STEP) - route.tail)] || [0, 0, 0, 0]
      for (const side of [-1, 1]) {
        const a = r(), b = r(), c = r(), e = r(), f = r(), thick = side < 0 ? l[2] : l[3], keep = (.30 + .35 * (thick > .3)) * (1 - g[0] * .86); if (a > keep) continue
        const bush = b < .34; let kind = bush ? 7 : g[0] > .4 ? (b < .8 ? 3 : 5) : [0, 1, 3, 4, 5, 6, 0, 4][Math.floor(b * 997) % 8]
        const off = bush ? 3.8 + c * 10 : 8.6 + c * c * 44, x = side < 0 ? -8.8 - off : 23.2 + off, o = n++ * 8
        D[o] = x; D[o + 1] = i * 11 + e * 10 - s; D[o + 2] = H[kind] * (.68 + f * .46); D[o + 3] = kind; D[o + 4] = r() < .5 ? 1 : -1; D[o + 5] = r(); if (n >= 415) break
      }
    }
    this.treeCount = n; update(this.treeBuf, D, n * 8)
    for (const k of Object.values(this.kinds).flat()) if (k.n) update(k.ib, k.inst, k.n * 14)
  }

  draw(cam, refl, low) { // cam gives the sky its directions; refl is the wet road's mirror picture
    const P = this.pics, R = this.pr, mirrored = cam.pass === 2, small = cam.pass === 2 || cam.pass === 3
    const tex = { tEnv: P.env, tNoise: P.noise }
    if (!mirrored) { use(R.road, { ...tex, tTar: P.tarmac, tRefl: refl || P.noise }); gl.uniform1f(R.road.u.uMirrorOn, refl ? 1 : 0); draw(this.road) }
    use(R.verge, { ...tex, tGrass: P.grass }); for (const m of this.banks) draw(m)
    use(R.rail, { ...tex, tSigns: this.signs.t }); gl.uniform1f(R.rail.u.uSigns, 0); gl.uniform2f(R.rail.u.uR, 0, 0); draw(this.middle); gl.uniform2f(R.rail.u.uR, 1, 0); draw(this.left)
    if (!small) { gl.uniform2f(R.rail.u.uR, 2, 0); this.walls.forEach(m => draw(m)) } gl.uniform2f(R.rail.u.uR, 3, 0); this.fences.forEach(m => draw(m))
    use(R.solid, { ...tex, tSigns: this.signs.t }); gl.uniform1f(R.solid.u.uSigns, 0)
    for (const [k, v] of Object.entries(this.kinds)) if (k !== 'face') for (const q of [v].flat()) if (q.n && !(small && (k === 'stump' || k === 'post' || k === 'leg'))) draw(q.m, q.n)
    if (this.kinds.face.n) { gl.uniform1f(R.solid.u.uSigns, 1); draw(this.kinds.face.m, this.kinds.face.n) }
    // leaves use the extra samples to soften their edges
    const soften = cam.samples > 1; if (soften) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    use(R.strip, { ...tex, tStrips: P.strips }); for (const q of this.strips) { if (small && q.f) continue; gl.uniform4fv(R.strip.u.uS1, q.a); gl.uniform4fv(R.strip.u.uS2, q.b); gl.uniform4f(R.strip.u.uTint, ...q.c, 1); gl.uniform1f(R.strip.u.uFar, q.f); draw(this.strip) }
    use(R.tree, { ...tex, tTrees: P.trees }); draw(this.trees, small ? Math.min(this.treeCount, 400) : this.treeCount)
    if (soften) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    use(R.sky, { tSky: P.sky, tNoise: P.noise }); gl.uniform3fv(R.sky.u.uRight, cam.right); gl.uniform3fv(R.sky.u.uUp, cam.up); gl.uniform3fv(R.sky.u.uAhead, cam.ahead); gl.uniform4fv(R.sky.u.uHills, cam.hills); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); draw(SKY()); gl.depthMask(true)
  }
}
let one; const SKY = () => one ||= mesh([], null, { count: 3 })
