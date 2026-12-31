// A real road, read from its file: where it goes, how wide it is and what stands beside it.
// Distances are metres. s runs along the road from the start line, x runs across it (see at()).
import { gunzipSync } from './unzip.js'
import { N, STEP, BEHIND, ROWS, LOOP, RIGHT } from './shaders.js'

const TYPES = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, i32: Int32Array, u32: Uint32Array }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t
const BEFORE = 40, AFTER = 160 // spare points, so there is road in view behind the start line and past the finish
const LIT = 1, TUNNEL = 2, BRIDGE = 4, WALL_L = 8, WALL_R = 16, ROUND = 32, TOWN = 64

export class Road {
  // From the bytes of a road file, or from parts already worked out: back.js makes the way back out of those.
  constructor(from) { this.lay(from instanceof Uint8Array ? this.read(from) : from) }
  read(bytes) {
    let raw = gunzipSync(bytes); if (raw.byteOffset % 8) raw = raw.slice()
    const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = raw.byteOffset + 4 + n
    const file = k => { const a = head.arrays[k]; if (!a) return null; const v = new TYPES[a.t](raw.buffer, base + a.at, a.len), f = new Float32Array(a.len), m = a.k ?? 1; for (let i = 0; i < a.len; i++) f[i] = v[i] * m; return f }
    const dx = file('dx'), dn = file('dn'), h = file('h'), P = dx.length, E = new Float64Array(P), Q = new Float64Array(P); for (let i = 0, e = 0, q = 0; i < P; i++) { E[i] = e += dx[i]; Q[i] = q += dn[i]; h[i] += head.h0 || 0 }
    return { head, file, E, Q, H: h }
  }
  lay({ head, file, E: e_, Q: q_, H: h_ }) {
    const { id, label, name, from, to, length, lw, junctions = [], stops = [], areas = [], things = [] } = head
    Object.assign(this, { id, label, name, from, to, length, lw, junctions, stops, areas, credits: head.credits, head }); this.near = {}

    // the line on the map
    const P = e_.length, all = this.count = P + BEFORE + AFTER, E = this.E = new Float64Array(all), Q = this.Q = new Float64Array(all), H = this.H = new Float32Array(all); E.set(e_, BEFORE); Q.set(q_, BEFORE); H.set(h_, BEFORE)
    this.loop = Math.hypot(E[BEFORE + P - 1] - E[BEFORE], Q[BEFORE + P - 1] - Q[BEFORE]) < 60 // a full lap ends where it began
    const L = BEFORE + P - 1, laps = Math.round(length / STEP)
    this.from_ = i => i < BEFORE ? this.loop ? i + laps : BEFORE : i > L ? this.loop ? i - laps : L : i // which real point stands in for a spare one
    for (let i = BEFORE - 1; i >= 0; i--) { E[i] = E[i + 1] - (this.loop ? E[i + laps + 1] - E[i + laps] : E[BEFORE + 1] - E[BEFORE]); Q[i] = Q[i + 1] - (this.loop ? Q[i + laps + 1] - Q[i + laps] : Q[BEFORE + 1] - Q[BEFORE]); H[i] = H[this.from_(i)] }
    for (let i = L + 1; i < all; i++) { const a = this.loop ? i - laps : L; E[i] = E[i - 1] + E[a] - E[a - 1]; Q[i] = Q[i - 1] + Q[a] - Q[a - 1]; H[i] = H[this.from_(i)] }
    const T = this.T = new Float32Array(all), K = this.K = new Float32Array(all); let was = 0 // compass heading, never jumping by a whole turn, and how sharply it bends
    for (let i = 0; i < all; i++) { const a = Math.max(0, i - 1), b = Math.min(all - 1, i + 1); let t = Math.atan2(E[b] - E[a], Q[b] - Q[a]); if (i) t += Math.round((was - t) / 6.283185) * 6.283185; T[i] = was = t }
    for (let i = 1; i < all - 1; i++) K[i] = (T[i + 1] - T[i - 1]) / (2 * STEP)

    // how wide it is, and everything else that changes along the way
    const col = (k, d = 0) => { const f = file(k), o = new Float32Array(all); for (let i = 0; i < all; i++) o[i] = f ? f[this.from_(i) - BEFORE] : d; return o }, eight = k => { const f = file(k), o = new Float32Array(all * 8); if (f) for (let i = 0; i < all; i++) { const j = (this.from_(i) - BEFORE) * 8; for (let c = 0; c < 8; c++) o[i * 8 + c] = f[j + c] } return o }
    const C = this.C = { n: col('n', 3), sh: col('sh'), gap: col('gap', 3.45), n2: col('n2', 3), sh2: col('sh2'), div: col('div', 1), lim: col('lim', 70), fl: col('fl'), slx: col('slx'), slw: col('slw'), slh: col('slh'), slk: col('slk'), srx: col('srx'), srw: col('srw'), srh: col('srh'), srk: col('srk'), gl: eight('gl'), gr: eight('gr'), wl: col('wl'), wr: col('wr'), tl: col('tl'), tr: col('tr'), fm: col('fm'), h2: col('h2'), gm: col('gm') }
    for (const k of ['wl', 'wr', 'tl', 'tr', 'fm']) for (let i = 0; i < all; i++) C[k][i] /= 255
    if (label[0] === 'M') for (let i = 0; i < all; i++) C.fl[i] &= ~TOWN // motorways have no kerbs, pavements or red lines, whatever is built beside them
    this.hz = file('hz')
    const bs = file('bs'); this.homes = bs ? { n: bs.length, s: bs, x: file('bx'), y: file('bz'), l: file('bl'), d: file('bd'), h: file('bh'), a: file('ba'), k: file('bk'), t: file('bt') } : { n: 0, s: new Float32Array(0) }
    for (let i = 0; i < this.homes.n; i++) if (this.homes.x[i] > RIGHT + 5) this.homes.y[i] -= C.h2[clamp(Math.round(this.homes.s[i] / STEP) + BEFORE, 0, all - 1)] // over there, heights are measured from the other carriageway
    this.things = things.map(t => ({ ...t })).sort((a, b) => a.s - b.s)
    this.guards(); this.pace(); this.reach()
  }

  progress(s) { return clamp(s / this.length, 0, 1) }
  area(s) { let a = ''; for (const q of this.areas) { if (q.s > s + 1) break; a = q.name } return a }
  nextStop(s) { return this.stops.find(q => q.s > s + 1 && q.kind !== 'start') || this.stops[this.stops.length - 1] }
  lastStop(s) { let a = this.stops[0]; for (const q of this.stops) if (q.s <= s + 1 && q.kind !== 'finish') a = q; return a }

  // Steel barriers go wherever there is something to fall down or run into.
  guards() {
    const A = this.count, C = this.C, g = C.g = new Float32Array(A), r = C.g2 = new Float32Array(A)
    for (let i = 0; i < A; i++) { if (C.gl[i * 8] < -1.1 || C.gl[i * 8 + 1] < -2.4) g[i] = 1; if (C.gr[i * 8] < -1.1 || C.gr[i * 8 + 1] < -2.4) r[i] = 1; if (C.fl[i] & BRIDGE) g[i] = r[i] = 0; if (C.fl[i] & TOWN && C.lim[i] < 45 && !(C.gl[i * 8] < -2)) g[i] = 0 }
  }
  guard(a, b, right) { for (let i = Math.max(0, Math.floor(a / STEP) + BEFORE); i <= Math.min(this.count - 1, Math.ceil(b / STEP) + BEFORE); i++) (right ? this.C.g2 : this.C.g)[i] = 1 }

  // How far out the ground beside each point belongs to it, before some other bit of the road is nearer. Stops land folding over itself at tight bends.
  reach() {
    const A = this.count, E = this.E, Q = this.Q, T = this.T, l = this.C.capL = new Float32Array(A).fill(950), r = this.C.capR = new Float32Array(A).fill(950), W = 90
    for (let i = 0; i < A; i++) {
      const a = Math.max(0, i - W), b = Math.min(A - 1, i + W), c = Math.cos(T[i]), q = Math.sin(T[i])
      for (let j = a; j <= b; j++) { if (j > i - 2 && j < i + 2) continue; const x = E[j] - E[i], z = Q[j] - Q[i], side = x * c - z * q, dd = x * x + z * z, t = dd / (2 * Math.abs(side) + 1e-6); if (side < 0) { if (t < l[i]) l[i] = t } else if (t < r[i]) r[i] = t } // the circle through both that touches here
    }
    for (const f of [l, r]) for (let k = 0; k < 2; k++) { let p = f[0]; for (let i = 1; i < A - 1; i++) { const h = f[i]; f[i] = Math.min(h, (p + 2 * h + f[i + 1]) / 4); p = h } }
  }

  // The quickest anyone could take each bend: leaning as far as tyres allow, and braking in time for it.
  pace() {
    const A = this.count, v = this.fast = new Float32Array(A); for (let i = 0; i < A; i++) { const k = Math.max(Math.abs(this.K[i]), Math.abs(this.K[Math.max(0, i - 1)]), Math.abs(this.K[Math.min(A - 1, i + 1)])); v[i] = Math.min(140, Math.sqrt(10.2 / Math.max(k, 1e-5))) }
    for (let i = A - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 6.5 * STEP))
  }
  quickest(s) { const f = s / STEP + BEFORE, i = clamp(Math.floor(f), 0, this.count - 2); return mix(this.fast[i], this.fast[i + 1], f - i) }

  // The shape of the road at one distance along it.
  at(s, o = {}) {
    const C = this.C, f = clamp(s / STEP + BEFORE, 0, this.count - 1.001), i = Math.floor(f), t = f - i, v = a => a[i] + (a[i + 1] - a[i]) * t, j = t < .5 ? i : i + 1, fl = C.fl[j], n = v(C.n), lw = this.lw, left = RIGHT - n * lw, shoulder = v(C.sh)
    let slip = null; if (C.slk[j]) { const a = C.slk[i] ? i : j, b = C.slk[i + 1] ? i + 1 : j, w = C.slw[a] + (C.slw[b] - C.slw[a]) * t, off = C.slx[a] + (C.slx[b] - C.slx[a]) * t; slip = { kind: C.slk[j] === 1 ? 'off' : 'on', x: left - off, w, h: C.slh[a] + (C.slh[b] - C.slh[a]) * t, joined: off < w * .5 + .9 } }
    o.n = n; o.lanes = Math.max(1, Math.floor(n + .12)); o.lw = lw; o.right = RIGHT; o.left = left; o.shoulder = shoulder; o.outer = slip && slip.joined ? Math.min(left - shoulder, slip.x - slip.w / 2) : left - shoulder
    o.gap = v(C.gap); o.n2 = v(C.n2); o.shoulder2 = v(C.sh2); o.limit = C.lim[j]; o.lit = fl & LIT ? 1 : 0; o.tunnel = fl & TUNNEL ? 1 : 0; o.bridge = fl & BRIDGE ? 1 : 0; o.round = fl & ROUND ? 1 : 0; o.town = fl & TOWN ? 1 : 0; o.divider = C.div[j]; o.slip = slip; o.built = v(C.tl); o.moor = v(C.fm); return o
  }
  spline(a, f) { const i = Math.floor(f), t = f - i, p = a[i - 1], q = a[i], r = a[i + 1], u = a[i + 2]; return q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p))) }

  // Tell the graphics card what the road does around the rider: one column for every 16 metres, one row for each kind of fact.
  send(D, s) {
    const C = this.C, base = Math.floor(s / STEP), g = clamp(s / STEP + BEFORE, 1, this.count - 3), i0 = Math.floor(g), x0 = this.spline(this.E, g), z0 = this.spline(this.Q, g), h0 = this.spline(this.H, g), th = mix(this.T[i0], this.T[i0 + 1], g - i0), c = Math.cos(th), q = Math.sin(th), W = N * 4, last = this.count - 1
    for (let i = 0; i < N; i++) {
      const k = clamp(base + i - BEHIND + BEFORE, 0, last), dx = this.E[k] - x0, dz = this.Q[k] - z0, o = i * 4, left = RIGHT - C.n[k] * this.lw, far = RIGHT + C.gap[k], line = far + C.n2[k] * this.lw, fl = C.fl[k], joinL = C.slk[k] && C.slx[k] < C.slw[k] * .5 + .9, joinR = C.srk[k] && C.srx[k] < C.srw[k] * .5 + .9
      let r = o; D[r] = dx * c - dz * q; D[r + 1] = this.H[k] - h0; D[r + 2] = dz * c + dx * q; D[r + 3] = this.T[k] - th
      r += W; D[r] = left; D[r + 1] = C.sh[k]; D[r + 2] = joinL ? Math.min(left - C.sh[k], left - C.slx[k] - C.slw[k] / 2) : left - C.sh[k]; D[r + 3] = C.n[k]
      r += W; D[r] = far; D[r + 1] = C.n2[k]; D[r + 2] = C.sh2[k]; D[r + 3] = joinR ? Math.max(line + C.sh2[k], line + C.srx[k] + C.srw[k] / 2) : line + C.sh2[k]
      r += W; D[r] = C.div[k]; D[r + 1] = fl & LIT ? 1 : 0; D[r + 2] = fl & TUNNEL ? 1 : 0; D[r + 3] = fl & BRIDGE ? 1 + (C.open ? C.open[k] : 0) : 0
      r += W; D[r] = left - C.slx[k]; D[r + 1] = C.slw[k]; D[r + 2] = C.slh[k]; D[r + 3] = C.slk[k]
      r += W; D[r] = line + C.srx[k]; D[r + 1] = C.srw[k]; D[r + 2] = C.srh[k]; D[r + 3] = C.srk[k]
      for (let a = 0; a < 4; a++) { D[r + W + a] = C.gl[k * 8 + a]; D[r + 2 * W + a] = C.gl[k * 8 + 4 + a]; D[r + 3 * W + a] = C.gr[k * 8 + a]; D[r + 4 * W + a] = C.gr[k * 8 + 4 + a] }
      r += 5 * W; D[r] = C.wl[k]; D[r + 1] = C.wr[k]; D[r + 2] = C.tl[k]; D[r + 3] = C.tr[k]
      r += W; D[r] = C.fm[k]; D[r + 1] = fl & TOWN ? 1 : 0; D[r + 2] = fl & WALL_L ? 1 : 0; D[r + 3] = fl & WALL_R ? 1 : 0
      r += W; D[r] = C.g[k]; D[r + 1] = C.g2[k]; D[r + 2] = Math.max(0, C.capL[k] + D[o + W + 2]); D[r + 3] = Math.max(0, C.capR[k] - D[o + 2 * W + 3])
    }
    for (let i = 0, o = 14 * W; i < N; i++) { const k = clamp(base + i - BEHIND + BEFORE, 0, last); D[o + i * 4] = C.h2[k]; D[o + i * 4 + 1] = C.gm[k] }
    // the real hills on the horizon, one height for every five degrees of the compass
    if (this.hz) { const f = clamp(s / 512, 0, this.hz.length / 72 - 1.001), a = Math.floor(f), t = f - a, o = 13 * W; for (let i = 0; i < 72; i++) D[o + i * 4] = mix(this.hz[a * 72 + i], this.hz[(a + 1) * 72 + i], t) }
    const w = this.at(s, this.here ||= {}); this.now = { heading: th, height: h0, bend: mix(this.K[i0], this.K[i0 + 1], g - i0), slope: (this.H[i0 + 1] - this.H[i0]) / STEP, s, loop: s % LOOP, past: s - base * STEP, ...w }
    return this.now
  }
  // Everything standing between two distances. The things are in order, so start from roughly the right place.
  between(a, b) { const T = this.things; let lo = 0, hi = T.length; while (lo < hi) { const m = lo + hi >> 1; if (T[m].s < a) lo = m + 1; else hi = m } const o = []; for (let i = lo; i < T.length && T[i].s < b; i++) o.push(T[i]); return o }
  add(list) { this.things.push(...list); this.things.sort((a, b) => a.s - b.s) }
}
