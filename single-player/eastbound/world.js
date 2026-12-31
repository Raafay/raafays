// Builds the roadside: tarmac, banks, woods, barriers, bridges, gantries, signs and lamps, and decides what is in view.
import { gl, mesh, draw, update, program, use, texture } from './gl.js'
import * as sh from './shaders.js'
import { Signs } from './signs.js'

export function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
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

const DEEP = .91 // how dark tunnels are. Anything under .9 lets grass and trees go dark as well (see `outside` in shaders.js)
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
    this.road = sheet([0, 1, 2, 3, 4, 5, 6, 7]); this.slips = sheet([8, 9])
    const out = [0, .2, .6, 1.5, 2.9, 4, 5.6, 8, 11, 16, 22, 32, 45, 64, 90, 128, 180, 256, 360, 512, 700, 950]; this.bank = sheet(out); this.between = sheet([0, .04, .15, .35, .5, .65, .85, .96, 1])
    const st = sheet([0, 1]); this.strip = st
    this.strips = [ // how far from the tarmac (left is negative), how tall, what switches it on (0 always, 1 woods, 2 hedges), lean | metres per repeat, offset, rows of the picture | tint, how far it is drawn
      { a: [-22.2, 17, 1, 0], b: [60, .43, 523 / 1432, 1067 / 1432], c: [.8, .86, .86], f: 0 }, { a: [22.8, 17, 1, 0], b: [60, .71, 523 / 1432, 1067 / 1432], c: [.8, .86, .86], f: 0 },
      { a: [-7.8, 14.8, 1, 1.4], b: [60, 0, 1 / 1432, 511 / 1432], c: [1, 1, 1], f: 0 }, { a: [7.8, 14.8, 1, -1.4], b: [60, .21, 1 / 1432, 511 / 1432], c: [1, 1, 1], f: 0 },
      { a: [-9.4, 2.9, 2, .3], b: [36, .3, 1079 / 1432, 1281 / 1432], c: [.9, .95, .85], f: 0 }, { a: [9.4, 2.9, 2, -.3], b: [36, .6, 1079 / 1432, 1281 / 1432], c: [.9, .95, .85], f: 0 },
      { a: [-1.07, .62, 0, .12], b: [9, .37, 1294 / 1432, 1427 / 1432], c: [.62, .72, .46], f: 190 }, { a: [-.25, .36, 0, .08], b: [9, 0, 1294 / 1432, 1427 / 1432], c: [.62, .70, .46], f: 160 }, { a: [.35, .5, 0, -.1], b: [9, .6, 1294 / 1432, 1427 / 1432], c: [.62, .72, .46], f: 170 }
    ]
    // Shapes pulled along the road. Each says what it is measured from, which fact switches it on and between which values.
    const GREY = [.40, .395, .375], STONE = [.16, .15, .13], WOOD = [.17, .125, .085], KERB = [.24, .235, .22], TILE = [.46, .45, .42]
    const step = [[.30, 0], [.30, .08], [.17, .33], [.105, .90], [-.105, .90], [-.17, .33], [-.30, .08], [-.30, 0]].reverse()
    const beam = (x, side) => { const b = [[0, .43], [.045, .47], [.045, .53], [0, .57], [0, .63], [.045, .67], [.045, .73], [0, .77], [-.02, .77], [-.02, .43]].map(([a, y]) => [x + a * side, y]); return side > 0 ? b.reverse() : b }
    const wall = x => [[x - .28, -.1], [x - .20, 1.12], [x - .16, 1.26], [x + .16, 1.26], [x + .20, 1.12], [x + .28, -.1]], fence = x => [[x - .05, -.2], [x - .05, 2.9], [x + .05, 2.9], [x + .05, -.2]], side = (p, k) => k < 0 ? p : p.map(([x, y]) => [-x, y]).reverse()
    const kerb = [[-.15, -.3], [-.15, .125], [-.015, .125], [0, .10], [0, -.05]], para = [[-.62, -1.2], [-.62, .95], [-.28, .95], [-.28, 0]], rail = [[-.5, 1.25], [-.5, 1.33], [-.40, 1.33], [-.40, 1.25], [-.5, 1.25]]
    const R = (pts, col, mat, r, follow = 0, small = 1) => ({ m: pulled(pts, col, mat), r, follow, small })
    this.rails = [
      R(step, GREY, C, [0, 0, .5, 1.5]), R(beam(.10, 1), STEEL, S, [0, 0, 1.5, 2.5]), R(beam(-.10, -1), STEEL, S, [0, 0, 1.5, 2.5]), R(beam(1.75, 1), STEEL, S, [3, 0, 2.5, 9]), R(beam(1.95, -1), STEEL, S, [3, 0, 2.5, 9]), R(beam(-1.75, -1), STEEL, S, [4, 0, 2.5, 9]), R(beam(-1.95, 1), STEEL, S, [4, 0, 2.5, 9]),
      R(beam(-.85, 1), STEEL, S, [1, 1, .5, 9]), R(beam(.85, -1), STEEL, S, [2, 2, .5, 9]),
      R(wall(-7.6), STONE, C, [1, 3, .5, 9], 1, 0), R(wall(7.2), STONE, C, [2, 3, .5, 9], 1, 0), R(fence(-3.4), WOOD, .75, [1, 5, .5, 9], 1), R(fence(3.4), WOOD, .75, [2, 6, .5, 9], 1),
      R(kerb, KERB, C, [1, 4, .5, 9]), R(side(kerb, 1), KERB, C, [2, 4, .5, 9]), R(para, GREY, C, [1, 7, .5, 1.5]), R(side(para, 1), GREY, C, [2, 7, .5, 1.5]), R(rail, STEEL, S, [1, 7, .5, 1.5]), R(side(rail, 1), STEEL, S, [2, 7, .5, 1.5]),
      R([[-1.1, -.2], [-1.1, 5.35], [26, 5.35]].reverse(), TILE, P, [1, 8, .5, 9]), R([[-.24, -.2], [-.24, 5.4]], TILE, P, [0, 8, .5, 9])
    ]
    this.kinds = this.furniture(); this.homes = this.houses(760)
    // trees
    const tp = new Float32Array([-.5, 0, .5, 0, .5, 1, -.5, 1]); this.treeData = new Float32Array(420 * 8); this.treeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.treeBuf); gl.bufferData(gl.ARRAY_BUFFER, this.treeData.byteLength, gl.DYNAMIC_DRAW)
    this.trees = mesh([{ loc: 0, size: 2, data: tp }, { loc: 1, size: 4, buffer: this.treeBuf, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.treeBuf, stride: 32, offset: 16, div: 1 }], new Uint16Array([0, 1, 2, 0, 2, 3])); this.treeCount = 0
    this.pr = {}; for (const k of ['sky', 'road', 'verge', 'strip', 'tree', 'solid', 'rail', 'block']) this.pr[k] = program(k, sh[k].vs, sh[k].fs, k === 'rail' ? '#define PULLED\n' : '')
  }

  // One box with a roof on it, used for every building.
  houses(max) {
    const p = [], n = [], ix = [], face = (v, m) => { const k = p.length / 3; v.forEach((q, i) => { p.push(...q); n.push(...(Array.isArray(m[0]) ? m[i] : m)) }); for (let i = 1; i < v.length - 1; i++) ix.push(k, k + i, k + i + 1) }
    for (const x of [-1, 1]) { face([[x, 0, -1], [x, 0, 1], [x, 1, 1], [x, 1, -1]], [x, 0, 0]); face([[x, 1, -1], [x, 1, 1], [0, 2, 1], [0, 2, -1]], [x * .3, 1, 0]) }
    for (const z of [-1, 1]) face([[-1, 0, z], [1, 0, z], [1, 1, z], [0, 2, z], [-1, 1, z]], [0, 0, z])
    const inst = new Float32Array(max * 12), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW)
    return { m: mesh([{ loc: 0, size: 3, data: new Float32Array(p) }, { loc: 1, size: 3, data: new Float32Array(n) }, { loc: 2, size: 4, buffer: ib, stride: 48, offset: 0, div: 1 }, { loc: 3, size: 4, buffer: ib, stride: 48, offset: 16, div: 1 }, { loc: 4, size: 4, buffer: ib, stride: 48, offset: 32, div: 1 }], new Uint16Array(ix)), inst, ib, n: 0, close: 0, max }
  }
  placeHomes(road, s) {
    const H = road.homes, B = this.homes; B.n = B.close = 0; if (!H.n) return; let lo = 0, hi = H.n; const from = s - 190; while (lo < hi) { const m = lo + hi >> 1; if (H.s[m] < from) lo = m + 1; else hi = m }
    for (let i = lo; i < H.n && B.n < B.max; i++) {
      const d = H.s[i] - s; if (d > 1500) break; const k = H.k[i]; if (d > 700 && H.h[i] < 7 && H.l[i] < 18) continue // small ones don't show that far off
      const o = B.n++ * 12, a = B.inst, deep = H.d[i] / 2, roof = k < 2 || k === 10 ? Math.min(4.2, deep * .78) : k === 7 ? Math.min(deep * 1.2, 8.5) : .06; a[o] = H.x[i]; a[o + 1] = H.y[i]; a[o + 2] = d; a[o + 3] = H.a[i] * 6.2831853 / 256; a[o + 4] = H.l[i] / 2; a[o + 5] = deep; a[o + 6] = H.h[i]; a[o + 7] = roof; a[o + 8] = k; a[o + 9] = H.t[i] / 256; a[o + 10] = a[o + 11] = 0; if (d < 420) B.close = B.n
    }
    if (B.n) update(B.ib, B.inst, B.n * 12)
  }

  furniture() {
    const K = {}
    // bridge parts are one metre across and get stretched to fit: the deck, its railings, legs, and the ends that sit in the bank
    let b = new Build().box(-.5, 0, -.5, .5, 1, .5, CONCRETE, C).box(-.5, -.18, -.46, .5, 0, -.30, CONCRETE, C).box(-.5, -.18, .30, .5, 0, .46, CONCRETE, C); K.deck = b.done(14)
    b = new Build(); for (const y of [.32, .68, 1.04]) b.box(-.5, y - .035, -.035, .5, y + .035, .035, STEEL, S); for (let x = -.5; x < .501; x += 1 / 26) b.box(x - .0008, 0, -.03, x + .0008, 1.06, .03, STEEL, S); K.hand = b.done(28)
    b = new Build(); for (const y of [0, 1.35]) b.box(-.5, y, -.08, .5, y + .16, .08, STEEL, S); for (let i = 0; i < 22; i++) { const x = -.5 + i / 22; b.beam([x, .1, 0], [x + 1 / 22, 1.4, 0], .0035, STEEL).box(x - .0012, .1, -.04, x + .0012, 1.4, .04, STEEL, S) } K.truss = b.done(20)
    K.leaf = new Build().box(-.45, 0, -.5, .45, 1, .5, CONCRETE, C).done(40); K.end = new Build().box(-2.2, -1, -.5, 2.2, 1, .5, CONCRETE, C).done(24)
    b = new Build(); for (const y of [0, 1.5]) for (const z of [-.55, .55]) b.box(-.5, y - .065, z - .065, .5, y + .065, z + .065, STEEL, S); for (let i = 0; i < 10; i++) { const x = -.5 + i / 10; for (const z of [-.55, .55]) b.beam([x, 0, z], [x + .05, 1.5, z], .006, STEEL).beam([x + .05, 1.5, z], [x + .1, 0, z], .006, STEEL); b.box(x - .002, -.03, -.55, x + .002, .03, .55, STEEL, S) } b.box(-.5, -.15, .6, .5, -.09, 1.3, STEEL, S); K.boom = b.done(10)
    b = new Build(); for (const z of [-.5, .5]) b.box(-.12, 0, z - .12, .12, 1, z + .12, STEEL, S); for (let y = .06; y < .95; y += .22) b.beam([0, y, -.5], [0, y + .22, .5], .08, STEEL); K.mastleg = b.done(20)
    K.face = new Build().quad([[-.5, .5, 0], [.5, .5, 0], [.5, -.5, 0], [-.5, -.5, 0]], [0, 0, -1], [1, 1, 1], .5).done(60)   // anything with writing on it
    K.back = new Build().box(-.5, -.5, .02, .5, .5, .10, [.30, .31, .32], S).done(60)
    K.black = new Build().box(-.5, -.5, .01, .5, .5, .35, DARK, P).done(60)
    K.leg = new Build().box(-.055, 0, -.055, .055, 1, .055, STEEL, S).done(60)
    b = new Build().tube(0, 0, 11.6, 0, .13, .075, STEEL, S, 8); for (const k of [-1, 1]) b.beam([0, 11.5, 0], [k * 2.1, 11.95, 0], .08, STEEL).box(k * 2.45 - .42, 11.86, -.16, k * 2.45 + .42, 12.0, .16, [.30, .31, .32], S).quad([[k * 2.45 - .36, 11.855, -.12], [k * 2.45 + .36, 11.855, -.12], [k * 2.45 + .36, 11.855, .12], [k * 2.45 - .36, 11.855, .12]], [0, -1, 0], LENS, .65); K.lamp = b.done(60)
    K.post = new Build().box(-.05, 0, -.03, .05, .95, .03, [.62, .62, .60], P).box(-.052, .62, -.034, .052, .84, -.030, [.01, .09, .32], P).box(-.035, .86, -.036, .035, .93, -.030, [.7, .02, .02], P).done(24)
    K.stump = new Build().box(-.05, -.3, -.04, .02, .78, .04, STEEL, S).done(120)
    K.phone = new Build().box(-.08, 0, -.08, .08, 1.0, .08, STEEL, S).box(-.24, 1.0, -.20, .24, 1.72, .20, [.75, .22, .01], P).box(-.20, 1.40, -.206, .20, 1.62, -.200, [.8, .8, .78], P).done(6)
    b = new Build().tube(0, 0, 9.6, 0, .11, .06, STEEL, S, 8).beam([0, 9.5, 0], [1.9, 9.9, 0], .07, STEEL).box(1.75, 9.80, -.15, 2.55, 9.94, .15, [.30, .31, .32], S).quad([[1.8, 9.795, -.11], [2.5, 9.795, -.11], [2.5, 9.795, .11], [1.8, 9.795, .11]], [0, -1, 0], LENS, .65); K.lamp1 = b.done(90)
    const O = [.78, .10, .012], W = [.72, .72, .70]; K.cone = new Build().box(-.24, 0, -.24, .24, .04, .24, [.03, .03, .03], P).tube(0, .04, .36, 0, .16, .115, O, P, 9).tube(0, .36, .60, 0, .115, .08, W, P, 9).tube(0, .60, .78, 0, .08, .05, O, P, 9).done(260)
    b = new Build(); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.beam([x * 3.2, 0, z * 3.2], [x * .9, 26, z * .9], .34, STEEL).beam([x * .9, 26, z * .9], [x * .25, 44, z * .25], .24, STEEL) } for (let y = 0; y < 42; y += 5.2) { const w = y < 26 ? 3.2 - y * .0885 : .9 - (y - 26) * .036, u = Math.max(.25, y + 5.2 < 26 ? 3.2 - (y + 5.2) * .0885 : .9 - (y - 20.8) * .036); for (const z of [-1, 1]) b.beam([-w, y, z * w], [u, y + 5.2, z * u], .15, STEEL).beam([w, y, z * w], [-u, y + 5.2, z * u], .15, STEEL) } for (const [y, w] of [[27, 7.5], [33.5, 9], [40, 6.5]]) b.beam([-w, y, 0], [w, y, 0], .30, STEEL).beam([-w, y, 0], [0, y + 2.2, 0], .16, STEEL).beam([w, y, 0], [0, y + 2.2, 0], .16, STEEL); K.pylon = b.done(12)
    K.tower = new Build().tube(0, 0, 62, 0, 1.9, 1.1, [.62, .63, .63], P, 12).box(-1.3, 61, -2.2, 1.3, 63.8, 4.5, [.62, .63, .63], P).done(12)
    b = new Build(); for (let i = 0; i < 3; i++) { const a = i * 2.0944, c = Math.cos(a), s = Math.sin(a), at = (r, w) => [c * r - s * w, s * r + c * w, 0]; b.quad([at(1, -.9), at(1, 1.1), at(34, .15), at(34, -.12)], [0, 0, -1], [.62, .63, .63], .35) } K.blades = b.done(12)
    return K
  }

  // Work out what stands within view of the rider.
  gather(road, s, time, night, limits) {
    const K = this.kinds, all = [...Object.values(K).flat()]; for (const k of all) k.n = 0
    const shade = [], w = {}, turn = q => (q || 0) * .0174533
    for (const t of road.between(s - 230, s + 1690)) {
      const d = t.s - s, k = t.k; road.at(t.s, w); const L = w.outer, R = w.right + w.gap + w.n2 * w.lw + w.shoulder2, mid = w.right + w.gap / 2
      if (k === 'over') { // a bridge over the road
        const a = turn(t.skew), foot = t.use === 'foot', wide = Math.max(foot ? 2.4 : 5, t.w || 9), y = t.clear || 5.4, x0 = L - (foot ? 5 : 9), x1 = R + (foot ? 5 : 9), span = (x1 - x0) / Math.cos(a), cx = (x0 + x1) / 2, thick = foot ? .5 : t.use === 'rail' ? 1.7 : 1.25, zc = d + (cx - mid) * -Math.tan(a)
        if (!t.own) { put(K.deck, cx, y, zc, a, span, thick, wide); for (const z of [-1, 1]) { const ox = Math.sin(a) * z * wide / 2, oz = Math.cos(a) * z * wide / 2; put(foot ? K.truss : K.hand, cx + ox, y + thick, zc + oz, a, span, foot ? .9 : 1, 1) }
        const leg = x => put(K.leaf, x, -.3, d - (x - mid) * Math.tan(a), a, foot ? .6 : .8, y + .3, foot ? 1 : wide * .86); if (w.gap > 2.2) leg(mid); leg(L - 1.6); leg(R + 1.6); for (const x of [x0, x1]) put(K.end, x, y, d - (x - mid) * Math.tan(a), a, 1, thick, wide) }
        shade.push([d - wide / 2 - Math.abs(Math.tan(a)) * 6, d + wide / 2 + Math.abs(Math.tan(a)) * 6, foot ? .3 : clamp(.36 + wide * .017, .45, .8), y - .1]) // a wide bridge lets less light in from the sides
      } else if (k === 'gantry') { // across our side only
        const x0 = L - 1.9, x1 = w.gap > 1.5 ? w.right + Math.min(1.7, w.gap / 2) : R + 1.9, cx = (x0 + x1) / 2; put(K.boom, cx, 6.25, d, 0, x1 - x0, 1, 1); for (const x of [x0, x1]) put(K.mastleg, x, 0, d, 0, 1, 6.3, 1)
        if (t.art && d > -4 && d < 900) { const q = this.signs.place(t.art), x = t.x ?? L + t.w / 2; put(K.face, x, 7.75 + t.h / 2 - .6, d - .75, 0, t.w, t.h, 1, 0, q.uv, q.lit); put(q.lit ? K.black : K.back, x, 7.75 + t.h / 2 - .6, d - .75, 0, t.w, t.h, 1) }
        if (t.lanes !== false) for (let i = 0; i < w.lanes; i++) { const x = w.right - w.lw * (i + .5), a = limits(t.s, i, w); if (d > -4 && d < 700) { const q = this.signs.place(a); put(K.face, x, 7.0, d - .95, 0, 1.55, 1.55, 1, 0, q.uv, 1) } put(K.black, x, 7.0, d - .95, 0, 1.75, 1.75, 1) }
      } else if (k === 'sign' || k === 'board') { // t.x: how far out from the edge of the tarmac (left is negative), or from the right-hand line if t.right
        const small = t.w < 1.4, x = t.right ? w.right + t.x : t.x > 0 ? R + t.x + t.w / 2 : L + (t.x ?? -1.6) - t.w / 2, lift = t.lift ?? (small ? .9 : 1.7), y = lift + t.h / 2, a = t.a ?? (small ? 0 : t.x > 0 ? -.06 : .06), fol = t.right ? 0 : 1
        if (d > -3 && d < (small ? 300 : 900)) { const q = this.signs.place(t.art); put(K.face, x, y, d - .06, a, t.w, t.h, 1, fol, q.uv, q.lit) }
        put(k === 'board' ? K.black : K.back, x, y, d - .05, a, t.w, t.h, 1, fol); for (const j of small || t.a != null ? [0] : [-.32, .32]) put(K.leg, x + j * t.w, 0, d + .1, 0, small ? .7 : 1.4, lift + t.h * .9, 1.2, fol)
      } else if (k === 'phone') put(K.phone, L - 1.8, 0, d, 0, 1, 1, 1, 1)
      else if (k === 'pylon') put(K.pylon, t.x, -.5, d, .1, 1, (t.h || 45) / 46, 1, 1)
      else if (k === 'turbine') { const z = (t.h || 90) / 62 * .7; put(K.tower, t.x, -1, d, .2, z, z, z, 1); put(K.blades, t.x, 62.4 * z - 1, d - 2.6 * z, 0, z, z, z, 1, null, 0, time * 1.1 + t.s) }
    }
    const f = {}; let lamp = 0
    for (let p = Math.ceil((s - 150) / 36) * 36; p < s + 1100; p += 36) { road.at(p, f); if (!f.lit || f.tunnel || f.round) continue; if (f.gap > 2.2 && f.gap < 9 && f.limit > 45) put(K.lamp, f.right + f.gap / 2, .6, p - s); else { put(K.lamp1, f.outer - .7, 0, p - s, 0, 1, 1, 1, 0); put(K.lamp1, f.right + f.gap + f.n2 * f.lw + f.shoulder2 + .7, 0, p + 18 - s, Math.PI, 1, 1, 1, 0) } }
    for (let p = Math.ceil((s - 40) / 100) * 100; p < s + 700; p += 100) { if (road.label[0] !== 'M') break; road.at(p, f); if (!f.town && !f.bridge && !f.tunnel && f.limit > 45) put(K.post, f.outer - .55, 0, p - s, 0, 1, 1, 1, 1) }
    const g = road.C.g; for (let p = Math.ceil((s - 20) / 3) * 3; p < s + 170; p += 3) if (g[Math.round(p / sh.STEP) + 40] > .5) { road.at(p, f); put(K.stump, f.outer - .89, 0, p - s, 0, 1, 1, 1, 1) }
    // tunnels are dark from end to end
    const mouth = i => { const p = (i - 40) * sh.STEP, d = p - s; if (d < -30 || d > 1300) return; road.at(p, w); const x0 = w.outer - 1.6, x1 = w.gap < 6 ? w.right + w.gap + w.n2 * w.lw + w.shoulder2 + 1.6 : w.right + w.gap / 2 + .6; put(K.deck, (x0 + x1) / 2, 5.32, d, 0, x1 - x0, 1.5, .9) } // a beam across each end
    const C = road.C.fl; let i = Math.max(0, Math.floor((s - 200) / sh.STEP) + 40), start = null; for (; i < Math.min(road.count, (s + 1700) / sh.STEP + 40); i++) { const dark = C[i] & 2; if (dark && start === null) { start = i; mouth(i - .5) } if (!dark && start !== null) { mouth(i - .5); shade.push([(start - 40) * sh.STEP - s, (i - 41) * sh.STEP - s, DEEP, 6]); start = null } } if (start !== null) shade.push([(start - 40) * sh.STEP - s, 1700, DEEP, 6])
    this.placeTrees(road, s); this.placeHomes(road, s); this.placeMarks(s, road, time); this.shade = shade.sort((a, b) => Math.min(Math.abs(a[0]), Math.abs(a[1])) - Math.min(Math.abs(b[0]), Math.abs(b[1]))).slice(0, 6)
    for (const k of all) if (k.n) update(k.ib, k.inst, k.n * 14)
  }
  // The well-known things along one road: their shapes, and where each one stands.
  landmarks(mod) { this.marks = mod ? { shapes: mod.shapes(Build), places: mod.places, most: Math.max(1, ...mod.places.map(p => p.far || 1200)) } : null }
  placeMarks(s, road, time = 0) { this.time = time
    const M = this.marks; if (!M) return; for (const k of Object.values(M.shapes)) k.n = 0; const L = M.places; let lo = 0, hi = L.length; while (lo < hi) { const m = lo + hi >> 1; if (L[m].s < s - 260) lo = m + 1; else hi = m }
    for (let i = lo; i < L.length && L[i].s < s + M.most; i++) { const p = L[i], k = M.shapes[p.shape]; if (p.lamp && (p.lamp === 'red') !== !!this.red?.(p.light ?? p.s)) continue; if (k && p.e != null) { this.standFar(k, p, s, road); continue } if (k && p.s - s < (p.far || 1200)) put(k, p.x, p.y || 0, p.s - s, p.turn || 0, p.sx || 1, p.sy || 1, p.sz || 1, p.follow ?? 1, [0, 0, 1, 1], 0, (p.spin || 0) + (p.turns || 0) * time) }
    for (const k of Object.values(M.shapes)) if (k.n) update(k.ib, k.inst, k.n * 14)
  }
  // Something so far off that the road's own bends must not move it: e and n are metres east and north, h is its foot above the sea, turn is a compass heading. nearer draws it closer and smaller, so haze hides less of it.
  standFar(k, p, s, road) {
    if (p.from > s || p.to < s) return
    const w = road.now, g = s / 16 + 40, x = p.e - road.spline(road.E, g), z = p.n - road.spline(road.Q, g), c = Math.cos(w.heading), q = Math.sin(w.heading), D = Math.hypot(x, z), f = p.near ? Math.min(1, p.near / D) : p.nearer || 1, d = z * c + x * q; if (d < -300 || Math.hypot(x, z) > (p.far || 4000) || s < (p.from ?? -1e9) || s > (p.to ?? 1e9)) return; let hide = p.cut ? 1.24 + (p.h + p.cut - w.height - 1.24) * f : 0
    if (p.hill && road.hz) { const b = ((Math.atan2(x, z) * 11.459156) % 72 + 72) % 72, u = Math.max(0, Math.min(road.hz.length / 72 - 1.001, s / 512)), k = Math.floor(u), i = Math.floor(b), j = (i + 1) % 72, h = a => road.hz[a * 72 + i] * (1 - b + i) + road.hz[a * 72 + j] * (b - i); hide = 1.24 + Math.tan((h(k) * (1 - u + k) + h(k + 1) * (u - k)) * p.hill * .0174533) * Math.hypot(x, z) * f }
    const g2 = p.star ? p.star * D / 1000 : 1; put(k, (x * c - z * q) * f, 1.24 + (p.h - w.height - 1.24) * f, d * f, (p.turn || 0) - w.heading, (p.sx || 1) * f * g2, (p.sy || 1) * f * g2, (p.sz || 1) * f * g2, 2, [0, 0, 1, 1], hide, (p.spin || 0) + (p.turns || 0) * this.time)
  }
  placeTrees(road, s) {
    const D = this.treeData, H = [15.4, 16, 17, 16, 13, 11.8, 13.8, 4.2], f = this.spot ||= {}; let n = 0
    for (let i = Math.floor((s + 1150) / 11); i > (s - 120) / 11 && n < 415; i--) {
      if (i < 0) continue
      const r = random(i * 2654435761 >>> 0), j = clamp(Math.round(i * 11 / sh.STEP) + 40, 0, road.count - 1), C = road.C, moor = C.fm[j]; if (C.fl[j] & 6) continue; road.at(i * 11, f); const R = f.right + f.gap + f.n2 * f.lw + f.shoulder2
      for (const side of [-1, 1]) {
        const a = r(), b = r(), c = r(), e = r(), h = r(), thick = side < 0 ? C.wl[j] : C.wr[j], town = side < 0 ? C.tl[j] : C.tr[j], keep = (.30 + .35 * (thick > .3)) * (1 - moor * .86) * (1 - town * .55); if (a > keep) continue
        const bush = b < .34 && town < .5; let kind = bush ? 7 : moor > .4 ? (b < .8 ? 3 : 5) : [0, 1, 3, 4, 5, 6, 0, 4][Math.floor(b * 997) % 8]
        const off = town > .5 ? 1.2 + c * 7 : bush ? 3.8 + c * 10 : 8.6 + c * c * 44, x = side < 0 ? f.outer - off : R + off; if (side < 0 && f.slip && Math.abs(x - f.slip.x) < f.slip.w / 2 + 3) continue; if (side > 0 && C.srk[j] && Math.abs(off - C.srx[j]) < C.srw[j] / 2 + 3) continue
        const o = n++ * 8; D[o] = x; D[o + 1] = i * 11 + e * 10 - s; D[o + 2] = H[kind] * (.68 + h * .46) * (town > .5 ? .62 : 1); D[o + 3] = kind; D[o + 4] = r() < .5 ? 1 : -1; D[o + 5] = r(); if (n >= 415) break
      }
    }
    this.treeCount = n; update(this.treeBuf, D, n * 8)
  }

  draw(cam, refl) { // cam gives the sky its directions; refl is the wet road's mirror picture
    const P = this.pics, R = this.pr, mirrored = cam.pass === 2, small = cam.pass === 2 || cam.pass === 3, tex = { tEnv: P.env, tNoise: P.noise }
    if (!mirrored) { use(R.road, { ...tex, tTar: P.tarmac, tRefl: refl || P.noise }); gl.uniform1f(R.road.u.uMirrorOn, refl ? 1 : 0); gl.uniform1f(R.road.u.uSlip, 0); draw(this.road); for (const k of [1, 2]) { gl.uniform1f(R.road.u.uSlip, k); draw(this.slips) } }
    use(R.verge, { ...tex, tGrass: P.grass }); for (const k of [0, 1]) { gl.uniform1f(R.verge.u.uSide, k); draw(this.bank) } gl.uniform1f(R.verge.u.uSide, 2); draw(this.between)
    use(R.rail, { ...tex, tSigns: this.signs.t }); gl.uniform1f(R.rail.u.uSigns, 0); for (const q of this.rails) { if (small && !q.small) continue; gl.uniform4fv(R.rail.u.uR, q.r); gl.uniform1f(R.rail.u.uFollow, q.follow); draw(q.m) }
    use(R.solid, { ...tex, tSigns: this.signs.t }); gl.uniform1f(R.solid.u.uSigns, 0)
    for (const [k, v] of Object.entries(this.kinds)) if (k !== 'face') for (const q of [v].flat()) if (q.n && !(small && (k === 'stump' || k === 'post' || k === 'leg'))) draw(q.m, q.n)
    if (this.marks) for (const q of Object.values(this.marks.shapes)) if (q.n) draw(q.m, q.n)
    if (this.kinds.face.n) { gl.uniform1f(R.solid.u.uSigns, 1); draw(this.kinds.face.m, this.kinds.face.n) }
    if (this.homes.n) { use(R.block, tex); draw(this.homes.m, small ? this.homes.close : this.homes.n) }
    // leaves use the extra samples to soften their edges
    const soften = cam.samples > 1; if (soften) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    use(R.strip, { ...tex, tStrips: P.strips }); for (const q of this.strips) { if (small && q.f) continue; gl.uniform4fv(R.strip.u.uS1, q.a); gl.uniform4fv(R.strip.u.uS2, q.b); gl.uniform4f(R.strip.u.uTone, ...q.c, 1); gl.uniform1f(R.strip.u.uFar, q.f); draw(this.strip) }
    use(R.tree, { ...tex, tTrees: P.trees }); if (this.treeCount) draw(this.trees, this.treeCount)
    if (soften) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    use(R.sky, { tSky: P.sky, tNoise: P.noise }); gl.uniform3fv(R.sky.u.uRight, cam.right); gl.uniform3fv(R.sky.u.uUp, cam.up); gl.uniform3fv(R.sky.u.uAhead, cam.ahead); gl.uniform4fv(R.sky.u.uHills, cam.hills); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); draw(SKY()); gl.depthMask(true)
  }
}
let one; const SKY = () => one ||= mesh([], null, { count: 3 })
