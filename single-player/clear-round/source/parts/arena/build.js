// Builds meshes by hand from posts, boards, poles and cut-out cards. Everything lands in one set of lists, so a whole fence or a whole
// stand is one draw. All of it shares one picture, show.webp, and one material.
import * as T from 'three'

// Where each thing sits in show.webp (2048 square): left, top, width, height in pixels, then metres to a pixel.
// The first eight run the full width of the picture, so they can repeat for ever lengthways.
export const SKIN = {
  paint: [0, 0, 2048, 256, .0035], raw: [0, 256, 2048, 128, .0035], log: [0, 384, 2048, 128, .0035], brush: [0, 512, 2048, 256, .0024],
  red: [0, 768, 2048, 128, .0024], yellow: [0, 896, 2048, 128, .0024], purple: [0, 1024, 2048, 128, .0024], hedge: [0, 1152, 2048, 192, .0024],
  brick: [0, 1344, 512, 256, .0035], stone: [512, 1344, 512, 256, .0035], rose: [0, 1600, 256, 256, .002], canvas: [256, 1600, 512, 448, .008], roof: [768, 1600, 256, 256, .008], plain: [784, 1872, 224, 160, .01],
  ring: [1024, 1600, 512, 128, .004], collecting: [1536, 1600, 512, 128, .004], members: [1024, 1728, 512, 128, .004], secretary: [1536, 1728, 512, 128, .004], teas: [1024, 1856, 512, 128, .004], judges: [1536, 1856, 512, 128, .004], tuft: [1024, 1984, 1024, 64, .005], fern: [0, 1856, 256, 192, .0028]
}
'0123456789JSFABCDE'.split('').forEach((c, i) => { SKIN['g' + c] = [1026 + (i % 10) * 100, 1344 + Math.floor(i / 10) * 128, 96, 128, .004] })

const THIN = { canvas: 90, red: 70, yellow: 70, purple: 70, hedge: 40, tuft: 90, fern: 90 } // how much sun comes through, 0 to 255. Flags set their own
const col = new T.Color(), memo = new Map()
// A colour ready to store: the square root of its brightness fits a byte far better than the brightness itself.
export function ink(c) { if (typeof c !== 'string') return c; let v = memo.get(c); if (!v) { col.set(c); v = [col.r, col.g, col.b].map(x => Math.round(Math.sqrt(x) * 255)); memo.set(c, v) } return v }

const TMP = new T.Matrix4(), TMP2 = new T.Matrix4(), VX = new T.Vector3(), VY = new T.Vector3(), VZ = new T.Vector3()
const LISTS = [['P', Float32Array, 3], ['N', Int8Array, 4], ['U', Float32Array, 2], ['C', Uint8Array, 4], ['M', Uint8Array, 4], ['I', Uint32Array, 3]]

export class Pile {
  constructor(size = 16000) { for (const [k, A, w] of LISTS) this[k] = new A(size * w); this.size = size; this.m = new T.Matrix4(); this.e = this.m.elements; this.stack = []; this.clear() }
  clear(seed = 1) { this.n = this.k = 0; this.stack.length = 0; this.m.identity(); this.flip = false; this.part = 0; this.seed = seed; this.s0 = this.t0 = 0; this.look('paint', '#ffffff'); return this }
  rnd() { this.seed = (this.seed * 16807 + 11) % 2147483647; return this.seed / 2147483647 }
  room(n, k) { while (this.n + n + 40 > this.size || this.k + k + 240 > this.I.length) this.grow() }
  grow() { this.size *= 2; for (const [k, A, w] of LISTS) { const a = new A(this.size * w); a.set(this[k]); this[k] = a } }
  // What the next pieces are made of: a skin, a colour over it, how rough, how metal, how much the wind moves it (0..1)
  look(skin, colour = '#ffffff', rough = .55, metal = 0, sway = 0) { this.sk = SKIN[skin]; this.mpp = this.sk[4]; this.thin = THIN[skin] || 0; this.colour(colour); this.rough = Math.round(rough * 255); this.metal = Math.round(metal * 255); this.sway = Math.round(sway * 255); return this }
  colour(c, dim = 1) { c = ink(c); const d = Math.sqrt(dim); this.r = Math.min(255, c[0] * d); this.g = Math.min(255, c[1] * d); this.b = Math.min(255, c[2] * d); return this }
  wind(w) { this.sway = Math.round(w * 255) }
  // The frame the next pieces are placed in
  use(m) { this.m.copy(m); this.flip = m.determinant() < 0; return this }
  push(m) { this.stack.push(this.m.clone(), this.flip); this.m.multiply(m); this.flip = this.m.determinant() < 0; return this }
  pop() { this.flip = this.stack.pop(); this.m.copy(this.stack.pop()); return this }
  at(x, y, z, turn = 0, sx = 1) { TMP.makeRotationY(turn); TMP.setPosition(x, y, z); if (sx !== 1) TMP.multiply(TMP2.makeScale(sx, 1, 1)); return this.push(TMP) }
  // One corner. s runs along the grain and t up it, in metres
  v(x, y, z, nx, ny, nz, s, t) {
    if (this.n + 40 > this.size || this.k + 240 > this.I.length) this.grow()
    const e = this.e, i = this.n++, p = i * 3, q = i * 4, P = this.P, N = this.N, C = this.C, M = this.M, sk = this.sk
    P[p] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[p + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[p + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    const a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz, l = 127 / (Math.hypot(a, b, c) || 1); N[q] = a * l; N[q + 1] = b * l; N[q + 2] = c * l
    let v = t / this.mpp, u = s / this.mpp; v = v < 1.5 ? 1.5 : v > sk[3] - 1.5 ? sk[3] - 1.5 : v; if (sk[2] < 2048) u = u < 1.5 ? 1.5 : u > sk[2] - 1.5 ? sk[2] - 1.5 : u
    this.U[i * 2] = (sk[0] + u) / 2048; this.U[i * 2 + 1] = (sk[1] + sk[3] - v) / 2048
    C[q] = this.r; C[q + 1] = this.g; C[q + 2] = this.b; C[q + 3] = 255 - this.thin; M[q] = this.rough; M[q + 1] = this.metal; M[q + 2] = this.sway; M[q + 3] = this.part; return i
  }
  tri(a, b, c) { const I = this.I; I[this.k++] = a; if (this.flip) { I[this.k++] = c; I[this.k++] = b } else { I[this.k++] = b; I[this.k++] = c } }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d) }
  // A flat four-cornered face, corners [x, y, z] anticlockwise seen from the front. st: metres along and up for each corner
  face(a, b, c, d, st, both = false) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    const q = [a, b, c, d].map((p, i) => this.v(p[0], p[1], p[2], nx, ny, nz, st[i * 2], st[i * 2 + 1])); this.quad(q[0], q[1], q[2], q[3])
    if (both) { const r = [a, b, c, d].map((p, i) => this.v(p[0], p[1], p[2], -nx, -ny, -nz, st[i * 2], st[i * 2 + 1])); this.quad(r[3], r[2], r[1], r[0]) }
  }
  // Somewhere in the skin to start, so no two boards have the same knots
  shift(across) { const sk = this.sk, room = sk[3] * this.mpp - across; this.s0 = sk[2] === 2048 ? this.rnd() * 7 : 0; this.t0 = room > 0 ? this.rnd() * room : 0 }
  // A plain box centred on (x, y, z). The grain runs along its longest side unless told otherwise (0 x, 1 y, 2 z). skip: faces nobody sees, like 'y-z+'
  box(x, y, z, w, h, d, grain = w >= h && w >= d ? 0 : h >= d ? 1 : 2, skip = '') {
    const H = [w / 2, h / 2, d / 2], O = [x, y, z], p = [0, 0, 0], n = [0, 0, 0]; this.shift(grain === 0 ? Math.max(h, d) : grain === 1 ? Math.max(w, d) : Math.max(w, h))
    for (let a = 0; a < 3; a++) for (let s = -1; s < 2; s += 2) {
      if (skip && skip.includes('xyz'[a] + (s > 0 ? '+' : '-'))) continue
      const b = (a + 1) % 3, c = (a + 2) % 3, id = [0, 0, 0, 0]; n[0] = n[1] = n[2] = 0; n[a] = s
      for (let k = 0; k < 4; k++) {
        const i = k === 1 || k === 2 ? 1 : -1, j = k > 1 ? 1 : -1; p[a] = O[a] + s * H[a]; p[b] = O[b] + i * H[b]; p[c] = O[c] + j * H[c]
        const flat = c === grain, al = flat ? H[c] + j * H[c] : H[b] + i * H[b], ac = flat ? H[b] + i * H[b] : H[c] + j * H[c]; id[k] = this.v(p[0], p[1], p[2], n[0], n[1], n[2], this.s0 + al, this.t0 + ac)
      }
      s > 0 ? this.quad(id[0], id[1], id[2], id[3]) : this.quad(id[3], id[2], id[1], id[0])
    }
  }
  // A length of timber with its long edges eased, w wide and d deep, standing on (0,0,0) and going up `len`. It looks rounded where the light catches it
  timber(w, d, len, ease = .006, cap = true) {
    const a = w / 2, b = d / 2, e = Math.min(ease, a * .5, b * .5), ring = [[a, -b + e, 1, 0], [a, b - e, 1, 0], [a - e, b, 0, 1], [-a + e, b, 0, 1], [-a, b - e, -1, 0], [-a, -b + e, -1, 0], [-a + e, -b, 0, -1], [a - e, -b, 0, -1]], per = [0, d, d, d + w, d + w, d * 2 + w, d * 2 + w, 2 * (d + w)]
    this.shift(Math.min(.8, 2 * (w + d))); const i0 = this.n
    for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const r = ring[i]; this.v(r[0], k * len, r[1], r[2], 0, r[3], this.s0 + k * len, this.t0 + per[i]) }
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.quad(i0 + i, i0 + 8 + i, i0 + 8 + j, i0 + j) }
    if (cap) for (let k = 0; k < 2; k++) { const c = this.n; for (const r of ring) this.v(r[0], k * len, r[1], 0, k ? 1 : -1, 0, this.s0 + r[0], this.t0 + a + r[1]); for (let i = 1; i < 7; i++) k ? this.tri(c, c + i + 1, c + i) : this.tri(c, c + i, c + i + 1) }
  }
  // The same from point a to point b. `wide` is measured across, `deep` towards the front
  bar(ax, ay, az, bx, by, bz, wide, deep, ease) {
    VY.set(bx - ax, by - ay, bz - az); const len = VY.length(); VY.divideScalar(len); VZ.set(0, 0, 1); if (Math.abs(VY.z) > .9) VZ.set(1, 0, 0); VX.crossVectors(VY, VZ).normalize(); VZ.crossVectors(VX, VY); TMP.makeBasis(VX, VY, VZ).setPosition(ax, ay, az)
    this.push(TMP); this.timber(wide, deep, len, ease); this.pop()
  }
  // A round pole along x, centred on nothing, len long. bands: [[where it ends 0..1, colour], ...]
  pole(len, r, bands, sides = 10) {
    this.shift(6.3 * r); const x0 = -len / 2, e = .012, ring = (x, rr, nx, s) => { const i0 = this.n; for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); this.v(x, c * rr, n * rr, nx, c, n, this.s0 + s, this.t0 + i / sides * 6.283 * r) } return i0 }
    const join = (a, b) => { for (let i = 0; i < sides; i++) this.quad(a + i, a + i + 1, b + i + 1, b + i) }
    const end = (sx, c) => { this.colour(c); const s = sx > 0 ? len : 0, a = ring(sx * (len / 2 - e), r, 0, s), b = ring(sx * len / 2, r - e, sx * 1.2, s); sx > 0 ? join(a, b) : join(b, a); this.disc(sx * len / 2, r - e, sx, sides) }
    let from = e / len; end(-1, bands[0][1]); for (const [to, c] of bands) { const t = Math.min(to, 1 - e / len); this.colour(c); const a = ring(x0 + from * len, r, 0, from * len), b = ring(x0 + t * len, r, 0, t * len); join(a, b); from = t } end(1, bands[bands.length - 1][1])
  }
  disc(x, r, sx, sides) { const f = this.n; for (let i = 0; i < sides; i++) { const g = i / sides * Math.PI * 2; this.v(x, Math.cos(g) * r, Math.sin(g) * r, sx, 0, 0, this.s0 + Math.cos(g) * r, this.t0 + r + Math.sin(g) * r) } for (let i = 1; i < sides - 1; i++) sx > 0 ? this.tri(f, f + i, f + i + 1) : this.tri(f, f + i + 1, f + i) }
  // A pole with stripes that wind round it like a barber's
  twist(len, r, c1, c2, turns = 3, sides = 12) {
    this.shift(6.3 * r); const rings = Math.ceil(turns * 7), pt = (j, i) => { const t = j / rings, a = (i / sides + t * turns) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); return this.v(-len / 2 + t * len, c * r, n * r, 0, c, n, this.s0 + t * len, this.t0 + i / sides * 6.283 * r) }
    for (let i = 0; i < sides; i++) { this.colour(Math.floor(i / (sides / 4)) % 2 ? c1 : c2); let a = pt(0, i), b = pt(0, i + 1); for (let j = 1; j <= rings; j++) { const c = pt(j, i), d = pt(j, i + 1); this.quad(a, b, d, c); a = c; b = d } }
    this.colour(c1); this.disc(-len / 2, r, -1, sides); this.disc(len / 2, r, 1, sides)
  }
  // Something turned on a lathe: its outline as [radius, height] from the bottom up. wrap: metres of skin to take round it, for leaves
  turned(outline, sides = 12, wrap = 0) {
    this.shift(.3); let s = 0, prev = -1; const last = outline.length - 1, R = Math.max(...outline.map(o => o[0]))
    for (let j = 0; j <= last; j++) {
      const [r, y] = outline[j], a = outline[Math.max(0, j - 1)], b = outline[Math.min(last, j + 1)], tx = b[0] - a[0], ty = b[1] - a[1], i0 = this.n; if (j) s += Math.hypot(r - outline[j - 1][0], y - outline[j - 1][1])
      for (let i = 0; i <= sides; i++) { const g = i / sides * Math.PI * 2, c = Math.cos(g), n = Math.sin(g); wrap ? this.v(c * r, y, n * r, c * ty, -tx, n * ty, this.s0 + i / sides * wrap, s) : this.v(c * r, y, n * r, c * ty, -tx, n * ty, this.s0 + s, this.t0 + i / sides * 6.283 * Math.min(R, .1)) }
      if (prev >= 0) for (let i = 0; i < sides; i++) this.quad(prev + i, i0 + i, i0 + i + 1, prev + i + 1); prev = i0
    }
  }
  // A board cut to a curve: between x0 and x1 it stands from lo(x) up to hi(x), `deep` thick. edge: [width, colour] paints a line that follows the top
  cut(x0, x1, z, deep, lo, hi, steps, edge = null) {
    this.shift(.6); const h = deep / 2, own = [this.r, this.g, this.b], s = this.s0 - x0, t = this.t0
    const strip = (f, a, b) => { let p = -1; for (let i = 0; i <= steps; i++) { const x = x0 + (x1 - x0) * i / steps, i0 = this.v(x, a(x), z + f * h, 0, 0, f, s + x, t + a(x)); this.v(x, b(x), z + f * h, 0, 0, f, s + x, t + b(x)); if (p >= 0) f > 0 ? this.quad(p, i0, i0 + 1, p + 1) : this.quad(p, p + 1, i0 + 1, i0); p = i0 } }
    const inner = edge ? x => Math.max(lo(x), hi(x) - edge[0]) : hi; for (const f of [1, -1]) { strip(f, lo, inner); if (edge) { this.colour(edge[1]); strip(f, inner, hi); this.colour(own) } }
    if (edge) this.colour(edge[1]); let p = -1; for (let i = 0; i <= steps; i++) { const x = x0 + (x1 - x0) * i / steps, k = (hi(x + .01) - hi(x - .01)) / .02, i0 = this.v(x, hi(x), z + h, -k, 1, 0, s + x, t); this.v(x, hi(x), z - h, -k, 1, 0, s + x, t + deep); if (p >= 0) this.quad(p, i0, i0 + 1, p + 1); p = i0 }
    this.colour(own); for (const [x, skip] of [[x0 + .001, 'x+y+y-z+z-'], [x1 - .001, 'x-y+y-z+z-']]) this.box(x, (lo(x) + hi(x)) / 2, z, .002, hi(x) - lo(x), deep, 1, skip)
  }
  // Cut-out greenery standing across x from x0 to x1, y0 to y1, seen from both sides and lit from above. Only its top moves in the wind
  card(x0, x1, y0, y1, z, sway = .1, lean = 0, t0 = 0) {
    const sk = this.sk, s = this.rnd() * (sk[2] === 2048 ? 5 : Math.max(0, sk[2] * this.mpp - x1 + x0)), t = y1 - y0
    for (const f of [1, -1]) { this.wind(0); const a = this.v(x0, y0, z, 0, .75, f * .66, s, t0), b = this.v(x1, y0, z, 0, .75, f * .66, s + x1 - x0, t0); this.wind(sway); const c = this.v(x1, y1, z + lean, 0, .9, f * .45, s + x1 - x0, t0 + t), d = this.v(x0, y1, z + lean, 0, .9, f * .45, s, t0 + t); f > 0 ? this.quad(a, b, c, d) : this.quad(d, c, b, a) } this.wind(0)
  }
  // One picture (a number, a letter, a sign, the rose) on a flat square facing +z, centred on (x, y)
  mark(skin, x, y, z, w, h, colour = '#ffffff') {
    const was = [this.sk, this.mpp, this.r, this.g, this.b], sk = SKIN[skin]; this.sk = sk; this.mpp = 1; this.colour(colour); const a = this.v(x - w / 2, y - h / 2, z, 0, 0, 1, 0, 0), b = this.v(x + w / 2, y - h / 2, z, 0, 0, 1, sk[2], 0), c = this.v(x + w / 2, y + h / 2, z, 0, 0, 1, sk[2], sk[3]), d = this.v(x - w / 2, y + h / 2, z, 0, 0, 1, 0, sk[3])
    this.quad(a, b, c, d);[this.sk, this.mpp, this.r, this.g, this.b] = was
  }
  // Turns the lists into a geometry of its own
  geometry() {
    const g = new T.BufferGeometry(), n = this.n; g.setAttribute('position', new T.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(this.U.slice(0, n * 2), 2))
    g.setAttribute('tint', new T.BufferAttribute(this.C.slice(0, n * 4), 4, true)); g.setAttribute('stuff', new T.BufferAttribute(this.M.slice(0, n * 4), 4, false)); g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.k)) : this.I.slice(0, this.k), 1)); g.computeBoundingSphere(); return g
  }
}

// ---- the one material ----
// `stuff` holds roughness, metalness and wind (0..255) and which loose part a corner belongs to. Loose parts have a place and a turn of their own.
const VERT = `attribute vec4 tint, stuff; uniform float time; uniform vec4 partP[16], partQ[16];
vec3 turned(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 placed(vec3 p, float t) {
  int k = int(stuff.w + .5); p = turned(partQ[k], p) + partP[k].xyz; float w = stuff.z / 255.;
  if (w > 0.) { float a = t * 5.5 + p.x * 7. + p.z * 5. + p.y * 4. + modelMatrix[3].x; p += w * w * vec3(sin(a) * .05, sin(a * .7 + 1.) * .035, cos(a * .9) * .07); p += w * .018 * vec3(sin(t * 1.3 + modelMatrix[3].z), 0., cos(t * 1.1 + modelMatrix[3].x)); }
  return p;
}
`
// Far from the player there is no shadow map, so the inside of the members' stand works out for itself where the sun gets in under the roof
const ROOF = `#if defined(FAR_SHADE) && NUM_DIR_LIGHTS > 0
if (abs(vWorld.x) < 23.6 && vWorld.z < -36.4 && vWorld.z > -45.8 && vWorld.y < 7.5) { vec3 L = (vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz; farShade = smoothstep(.12, -.12, vWorld.y + L.y * (-36.5 - vWorld.z) / max(L.z, .08) - 5.2) * step(.05, L.z); }
#endif`
export function showMaterial(maps, parts, quality, time, roof = false) {
  const fix = (s, depth) => {
    s.uniforms.time = time; s.uniforms.partP = parts.P; s.uniforms.partQ = parts.Q
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (depth ? '' : 'varying vec4 vStuff; varying vec3 vTint, vWorld;\n') + VERT).replace('#include <begin_vertex>', 'vec3 transformed = placed(position, time);' + (depth ? '' : ' vStuff = vec4(stuff.xyz / 255., 1. - tint.a); vTint = tint.rgb * tint.rgb; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;'))
    if (depth) return
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turned(partQ[int(stuff.w + .5)], normal);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float time; varying vec4 vStuff; varying vec3 vTint, vWorld;`)
      .replace('#include <map_fragment>', `vec4 pic = texture2D(map, vMapUv); vec2 px = fwidth(vMapUv) * 2048.; pic.a *= 1. + .22 * max(0., log2(max(px.x, px.y))); // thin leaves and letters keep their body far away
bool water = vStuff.x < .02; if (water) pic = vec4(1.); diffuseColor *= pic;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vTint;
float dust = smoothstep(.2, .0, vWorld.y) * .22; if (!water) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .33, .22), dust * (1. - vStuff.z)); // sand thrown up against the bottom of everything`)
      .replace('#include <roughnessmap_fragment>', quality ? 'vec3 bumps = texture2D(normalMap, vMapUv).rgb; float roughnessFactor = water ? .07 : clamp(vStuff.x + (bumps.b - .5) * .45 + dust * .8, .05, 1.);' : 'float roughnessFactor = water ? .07 : vStuff.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStuff.y;')
      .replace('#include <normal_fragment_maps>', `${quality ? 'vec3 mapN = vec3((bumps.xy * 2. - 1.) * vec2(normalScale.x, -normalScale.y), 0.); mapN.z = sqrt(1. - min(.9, dot(mapN.xy, mapN.xy))); if (!water) normal = normalize(tbn * mapN);' : ''}
if (water) { vec2 p = vWorld.xz; float t = time; vec2 g = .035 * vec2(cos(p.x * 5. + t * 1.3 + sin(p.y * 3.1 + t)), cos(p.y * 6.3 - t * 1.1 + sin(p.x * 2.7 - t * .7))) + .022 * vec2(cos(p.x * 13. - t * 2.1 + p.y * 7.), cos(p.y * 15. + t * 1.9 - p.x * 9.)); normal = normalize((viewMatrix * vec4(-g.x, 1., -g.y, 0.)).xyz); }`)
      .replace('#include <lights_fragment_begin>', `${roof ? ROOF : ''}
#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
if (vStuff.w > .01) reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor) * directionalLights[0].color * max(0., .15 - dot(normal, directionalLights[0].direction)) * vStuff.w * 1.6; // sun coming through from the other side
#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if (vStuff.w > .01) { reflectedLight.directSpecular *= .25; reflectedLight.indirectSpecular *= .25; } // cloth and leaves hardly shine`)
  }
  const m = new T.MeshStandardMaterial({ map: maps.show, normalMap: quality ? maps.bumps : null, alphaTest: .42, roughness: 1, metalness: 0 }); m.normalScale.set(.8, .8); m.onBeforeCompile = s => fix(s, false); m.customProgramCacheKey = () => 'show' + quality + roof
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: maps.show, alphaTest: .42 }); d.onBeforeCompile = s => fix(s, true); d.customProgramCacheKey = () => 'showdepth'
  return { m, d }
}
export const stillParts = () => { const P = new Float32Array(64), Q = new Float32Array(64); for (let i = 0; i < 16; i++) Q[i * 4 + 3] = 1; return { P: { value: P }, Q: { value: Q } } }

// Loads the shared picture and its bumps, once, however many ask. Quality 0 gets a half-size picture and no bumps. Hand them back with `freeMaps` when done
const held = new Map()
export function loadMaps(o) { const key = new URL(o.base, location.href).href + o.quality; let h = held.get(key); if (!h) held.set(key, h = { users: 0, maps: fetchMaps(o) }); h.users++; return h.maps }
export function freeMaps(maps) { for (const [k, h] of held) h.maps.then(m => { if (m === maps && --h.users <= 0) { m.show.dispose(); m.bumps?.dispose(); held.delete(k) } }) }
async function fetchMaps({ renderer, base, quality }) {
  const o = { renderer, base, half: !quality, sharp: quality ? 4 * quality : 1 }; const [show, bumps] = await Promise.all([picture('show.webp', { ...o, colour: true }), quality ? picture('show_n.webp', o) : null]); return { show, bumps }
}
// One picture file as a texture. half: make it a quarter of the memory. sharp: how well it holds up seen edge-on
export async function picture(file, { renderer, base, colour = false, half = false, sharp = 1 }) {
  let t = await new T.TextureLoader().loadAsync(new URL(file, new URL(base, location.href)).href)
  if (half) { const i = t.image, w = i.width / 2, h = i.height / 2; try { t = new T.Texture(await createImageBitmap(i, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium', premultiplyAlpha: 'none' })) } catch { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); t = new T.CanvasTexture(c) } }
  t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = Math.min(sharp, renderer?.capabilities.getMaxAnisotropy() || 1); t.needsUpdate = true; return t
}
