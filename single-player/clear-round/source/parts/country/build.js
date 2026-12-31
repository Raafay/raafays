// Small mesh builder: push corners and faces, get one geometry out. Used for walls, barns, jumps, posts and bridges.
// `skin` says which picture: 0 drystone, 1 mortared stone, 2 stone slates, 3 timber, 4 plain. `tint` is a colour laid over it.
import { BufferAttribute, BufferGeometry } from 'three'
export class Build {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.w = [] }
  get size() { return this.p.length / 3 }
  // four corners going round the face, seen from outside: bottom left, bottom right, top right, top left. uv in metres unless given
  quad(a, b, c, d, { skin = 0, tint = [1, 1, 1], uv, scale = 1, dark = [1, 1, 1, 1], sway = 0 } = {}) {
    const k = this.size, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l)
    const lu = Math.hypot(...u) / scale, lv = Math.hypot(...v) / scale, t = uv || [[0, 0], [lu, 0], [lu, lv], [0, lv]]
    ;[a, b, c, d].forEach((q, j) => { this.p.push(...q); this.n.push(...n); this.uv.push(t[j][0], t[j][1]); this.c.push(tint[0] * dark[j], tint[1] * dark[j], tint[2] * dark[j]); this.w.push(skin, sway) })
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this
  }
  // a beam from a to b. up is which way its height goes
  beam(a, b, wide, high, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); const f = d.map(v => v / l); let s = [f[2], 0, -f[0]]; const sl = Math.hypot(...s); s = sl < 1e-3 ? [1, 0, 0] : s.map(v => v / sl); const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]]
    const P = (e, x, y) => [e[0] + s[0] * x * wide / 2 + u[0] * y * high / 2, e[1] + s[1] * x * wide / 2 + u[1] * y * high / 2, e[2] + s[2] * x * wide / 2 + u[2] * y * high / 2], q = (x0, y0, x1, y1) => { const w = Math.hypot((x1 - x0) * wide / 2, (y1 - y0) * high / 2); this.quad(P(b, x0, y0), P(a, x0, y0), P(a, x1, y1), P(b, x1, y1), { uv: [[l, 0], [0, 0], [0, w], [l, w]], ...o }) }
    q(1, -1, 1, 1); q(1, 1, -1, 1); q(-1, 1, -1, -1); q(-1, -1, 1, -1)
    this.quad(P(a, 1, -1), P(a, -1, -1), P(a, -1, 1), P(a, 1, 1), o); this.quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), o); return this
  }
  // a round pole that can taper, bend and be a bit lumpy
  round(points, radius, sides, o = {}) {
    const { skin = 3, tint = [1, 1, 1], cap = true, lumps = 0, seed = 1, hoop = false } = o, k = this.size, R = i => typeof radius === 'function' ? radius(i / (points.length - 1)) : radius; let run = 0
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), f = d.map(v => v / l); let s = Math.abs(f[1]) > .95 ? [1, 0, 0] : [f[2], 0, -f[0]]; const sl = Math.hypot(...s); s = s.map(v => v / sl); const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]]
      if (i) run += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1], p[2] - points[i - 1][2])
      for (let j = 0; j <= sides; j++) { const t = j / sides * Math.PI * 2, r = R(i) * (1 + lumps * Math.sin(t * 3 + seed + i * 1.7) * .6 + lumps * Math.sin(t * 2 - seed * 2 + i) * .5), c = Math.cos(t), e = Math.sin(t), n = [s[0] * c + u[0] * e, s[1] * c + u[1] * e, s[2] * c + u[2] * e]; this.p.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); this.n.push(...n); hoop ? this.uv.push(j / sides * 6.283 * R(0), run) : this.uv.push(run, j / sides * 6.283 * R(0)); this.c.push(...tint); this.w.push(skin, 0) }
    })
    const W = sides + 1; for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < sides; j++) { const a = k + i * W + j; this.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) }
    if (cap) for (const e of [0, points.length - 1]) { const m = this.size, base = k + e * W, f = e ? 1 : -1, a = points[e ? e - 1 : 0], b = points[e ? e : 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = [f * (b[0] - a[0]) / l, f * (b[1] - a[1]) / l, f * (b[2] - a[2]) / l]; const pale = (o.end || [1.5, 1.35, 1.1]).map((v, q) => v * tint[q]); this.p.push(...points[e]); this.n.push(...n); this.uv.push(0, 0); this.c.push(...pale); this.w.push(9, 0); for (let j = 0; j <= sides; j++) { this.p.push(...this.p.slice((base + j) * 3, (base + j) * 3 + 3)); this.n.push(...n); this.uv.push(0, 0); this.c.push(...pale); this.w.push(9, 0) } for (let j = 0; j < sides; j++) e ? this.i.push(m, m + 1 + j, m + 2 + j) : this.i.push(m, m + 2 + j, m + 1 + j) }
    return this
  }
  add(o) { const k = this.size; for (const q of ['p', 'n', 'uv', 'c', 'w']) for (const v of o[q]) this[q].push(v); for (const v of o.i) this.i.push(v + k); return this }
  geometry() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Int8Array(this.n.map(v => Math.round(v * 127))), 3, true)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2))
    g.setAttribute('color', new BufferAttribute(new Uint8Array(this.c.map(v => Math.max(0, Math.min(255, Math.round(v * 127))))), 3, true)); g.setAttribute('skin', new BufferAttribute(new Uint8Array(this.w.map((v, i) => i & 1 ? Math.round(v * 255) : v)), 2)); g.setIndex(this.size > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g
  }
}
