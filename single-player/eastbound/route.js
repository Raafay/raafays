// The road itself: the M62 going east, from the Manchester side over the Pennines to Hull.
// The junctions, roads and place names are real. The gaps between them are squeezed to about a mile each.
import { N, STEP, BEHIND, LOOP, SLOT } from './shaders.js'

// moor, town, woods, hills, lamps, cuttings
export const JUNCTIONS = [
  { j: '18', name: 'Simister', to: ['M60', 'M66'], land: [0, .15, .95, .3, 0, .55] },
  { j: '19', name: 'Heywood', to: ['Middleton', 'Heywood'], road: 'A6046', land: [0, .4, .8, .3, 1, .45], services: 'Birch' },
  { j: '20', name: 'Rochdale', to: ['Rochdale', 'Oldham'], road: 'A627(M)', land: [0, .6, .45, .5, 1, .4] },
  { j: '21', name: 'Milnrow', to: ['Milnrow', 'Shaw'], road: 'A640', land: [.45, .1, .3, .9, 0, .7] },
  { j: '22', name: 'Saddleworth Moor', to: ['Saddleworth', 'Ripponden'], road: 'A672', land: [1, 0, 0, 1, 0, 1], long: 2500, summit: true, farm: true },
  { j: '23', name: 'Huddersfield (West)', to: ['Huddersfield (W)'], road: 'A640', land: [.55, 0, .35, .85, 0, .8] },
  { j: '24', name: 'Ainley Top', to: ['Huddersfield', 'Halifax'], road: 'A629', land: [.1, .15, .85, .7, 1, .9] },
  { j: '25', name: 'Brighouse', to: ['Brighouse', 'Dewsbury'], road: 'A644', land: [0, .15, .8, .5, 0, .6], services: 'Hartshead Moor' },
  { j: '26', name: 'Bradford', to: ['Bradford', 'Cleckheaton'], road: 'M606', land: [0, .65, .5, .45, 1, .5], gantries: true },
  { j: '27', name: 'Leeds', to: ['Leeds', 'Batley'], road: 'M621', land: [0, .55, .45, .4, 1, .4], gantries: true },
  { j: '28', name: 'Tingley', to: ['Dewsbury', 'Morley'], road: 'A653', land: [0, .5, .5, .35, 1, .4], gantries: true },
  { j: '29', name: 'Lofthouse', to: ['The NORTH', 'The SOUTH'], road: 'M1', land: [0, .4, .6, .25, 1, .4], gantries: true },
  { j: '30', name: 'Rothwell', to: ['Rothwell', 'Wakefield'], road: 'A642', land: [0, .15, .6, .25, 0, .4] },
  { j: '31', name: 'Castleford', to: ['Castleford', 'Normanton'], road: 'A655', land: [0, .5, .4, .2, 1, .3] },
  { j: '32', name: 'Pontefract', to: ['Pontefract', 'Castleford'], road: 'A639', land: [0, .3, .5, .2, 0, .3] },
  { j: '33', name: 'Ferrybridge', to: ['Ferrybridge', 'Knottingley'], road: 'A162', land: [0, .3, .3, .12, 1, .1], services: 'Ferrybridge' },
  { j: '34', name: 'Selby', to: ['Selby', 'Doncaster'], road: 'A19', land: [0, 0, .35, .06, 0, 0] },
  { j: '35', name: 'Langham', to: ['Doncaster', 'Scunthorpe'], road: 'M18', land: [0, 0, .3, .05, 0, 0] },
  { j: '36', name: 'Goole', to: ['Goole'], road: 'A614', land: [0, .25, .25, .35, 1, 0] },
  { j: '37', name: 'Howden', to: ['Howden', 'York'], road: 'A614', land: [0, 0, .35, .05, 0, 0] },
  { j: '38', name: 'North Cave', to: ['Hull', 'Beverley'], road: 'A63', land: [0, .1, .4, .15, 0, .1] }
]
const LEEDS = 9, HULL = [73, 70, 66, 64, 60, 53, 51, 48, 44, 40, 37, 34, 32, 29, 26, 22, 18, 14, 11, 8, 3]

export function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => t * t * (3 - 2 * t)

export class Route {
  constructor() {
    this.stages = []; this.from = 0
    this.heading = []; this.X = []; this.Z = []; this.H = []; this.land = []; this.land2 = []   // one entry every STEP metres
    this.things = []                                                                             // bridges, signs and so on, in order
    this.tail = -BEHIND - 4
    this.grow(0)
  }
  // Each stage runs from one junction to the next, and is laid out when the rider gets near it.
  grow(i) {
    while (this.stages.length <= i) {
      const n = this.stages.length, k = JUNCTIONS[n % JUNCTIONS.length], next = JUNCTIONS[(n + 1) % JUNCTIONS.length], r = random(7919 * (n + 3))
      const start = n ? this.stages[n - 1].end : 0, end = start + (k.long || 1650 + Math.floor(r() * 6) * 50)
      const st = { n, k, next, start, end, bends: [], hills: [], left: [], right: [], woodsL: [], woodsR: [] }
      let s = start + (n ? 40 : 420), sign = r() < .5 ? 1 : -1
      while (s < end - 260) { // bends you can feel but not brake for
        const len = 280 + r() * 420, rad = 1050 + r() * 1700; st.bends.push([s, s + len, sign / rad]); s += len + 60 + r() * 260; sign *= r() < .72 ? -1 : 1
      }
      s = start
      while (s < end) { const len = 380 + r() * 420; st.hills.push([s, s + len, (r() - .5) * 2 * .052 * k.land[3]]); s += len }
      const seg = (out, f, a, b) => { let q = start; while (q < end) { const len = a + r() * b; out.push([q, q + len, f()]); q += len } }
      const cut = k.land[5], bank = () => { const v = r(); return v < cut * .62 ? 2.5 + r() * (3.5 + 7 * k.land[0]) : v < cut * .62 + .3 ? -(1.2 + r() * 3.4) : r() * 1.4 }
      seg(st.left, bank, 170, 330); seg(st.right, bank, 170, 330)
      const wood = () => r() < k.land[2] ? .72 + r() * .42 : 0; seg(st.woodsL, wood, 130, 340); seg(st.woodsR, wood, 130, 340)
      this.stages.push(st); this.furnish(st, r)
    }
  }
  stageAt(s) { let i = 0; while (true) { this.grow(i + 1); if (s < this.stages[i].end) return this.stages[i]; i++ } }

  // Everything that stands at one particular place along the road.
  furnish(st, r) {
    const add = (s, kind, o = {}) => this.things.push({ s, kind, ...o }), { start, end, k, next, n } = st, L = end - start
    const has = (s, gap) => this.things.some(t => t.big && Math.abs(t.s - s) < gap)
    if (n) add(start - 10, 'bridge', { big: true, wide: 13, number: k.j })
    else add(560, 'bridge', { big: true, wide: 12 })
    // the junction ahead: one mile, half a mile, then three, two, one
    add(end - 1609, 'sign', { big: true, art: { type: 'ahead', j: next.j, road: next.road, to: next.to, dist: '1 m' }, w: 5.6, h: 3.7 })
    add(end - 805, k.gantries ? 'gantry' : 'sign', { big: true, art: { type: 'ahead', j: next.j, road: next.road, to: next.to, dist: '½ m' }, w: 5.6, h: 3.7 })
    for (const [d, c] of [[274, 3], [183, 2], [91, 1]]) add(end - d, 'count', { art: { type: 'count', n: c }, w: 1.05, h: 1.7 })
    const h = HULL[n % HULL.length], past = (n % JUNCTIONS.length) >= LEEDS
    add(start + 330, 'sign', { big: true, art: { type: 'dist', rows: past ? [['Hull', h]] : [['Leeds', Math.max(2, h - 38)], ['Hull', h]] }, w: 4.2, h: past ? 1.9 : 2.7 })
    if (k.services) add(start + 620, 'sign', { big: true, art: { type: 'services', name: k.services }, w: 4.6, h: 3.4 })
    if (k.summit) add(start + 700, 'sign', { big: true, art: { type: 'summit' }, w: 4.8, h: 2.6 })
    if (k.farm) add(start + 1500, 'farm', { big: true })
    if (k.gantries) for (let s = start + 520; s < end - 900; s += 480) if (!has(s, 120)) add(s, 'gantry', { big: true, art: { type: 'words', n: Math.floor(r() * 6) } })
    if (!k.gantries && r() < .8) { const s = start + 900 + r() * 260; if (!has(s, 110)) add(s, 'board', { big: true, art: { type: 'words', n: Math.floor(r() * 6) }, w: 5.2, h: 2.0 }) }
    for (let i = 0; i < 3; i++) { const s = start + 260 + r() * (L - 620); if (!has(s, 170)) add(s, r() < .72 ? 'bridge' : 'foot', { big: true, wide: 8 + r() * 5 }) }
    if (k.land[0] > .8) for (let i = 0; i < 5; i++) add(start + r() * L, 'turbine', { x: (r() < .5 ? -1 : 1) * (170 + r() * 330), size: .9 + r() * .4, turn: r() * 6 })
    if (k.land[0] < .4) { const side = r() < .5 ? -1 : 1, x = side * (75 + r() * 60); for (let i = 0; i < 6; i++) add(start + 160 + i * 330, 'pylon', { x: x + i * side * 9 }) }
    for (let i = 0; i < Math.round(k.land[1] * 9); i++) { const side = r() < .5 ? -1 : 1; add(start + r() * L, 'shed', { x: side < 0 ? -(48 + r() * 70) : 62 + r() * 70, size: .7 + r() * .9, turn: (r() - .5) * .5, tone: Math.floor(r() * 4) }) }
    for (let i = 0; i < Math.round((1 - k.land[1]) * 3); i++) add(start + r() * L, 'house', { x: (r() < .5 ? -1 : 1) * (70 + r() * 110) + 7, size: .9 + r() * .4, turn: r() * 6 })
    for (let s = Math.ceil(start / 1500) * 1500; s < end; s += 1500) add(s + 60, 'phone')
    this.things.sort((a, b) => a.s - b.s)
    // banks rise to meet the bridges, and barriers guard anything solid
    for (const t of this.things) if (t.s >= start - 20 && t.s < end && (t.kind === 'bridge' || t.kind === 'foot')) t.lift = 5.7
  }

  // Lay down the road up to grid point n.
  lay(n) {
    while (this.X.length <= n - this.tail) {
      const i = this.X.length, g = i + this.tail, s = g * STEP, st = this.stageAt(Math.max(s, 0)), span = this.stages.slice(Math.max(0, st.n - 1), st.n + 2)
      let kap = 0, slope = 0
      for (const q of span) {
        for (const [a, b, v] of q.bends) if (s > a && s < b) kap += v * Math.sin(Math.PI * (s - a) / (b - a)) ** 2 * 1.35
        for (const [a, b, v] of q.hills) { const m = (a + b) / 2, w = (b - a); const t = clamp(1 - Math.abs(s - m) / w, 0, 1); slope += v * ease(t) }
      }
      const pick = key => { let v = 0; for (const q of span) for (const [a, b, h] of q[key]) if (s >= a && s < b) v = h; return v }
      if (!i) { this.heading.push(0); this.X.push(0); this.Z.push(0); this.H.push(0) }
      else {
        const h0 = this.heading[i - 1], h1 = h0 + kap * STEP, hm = (h0 + h1) / 2
        this.heading.push(h1); this.X.push(this.X[i - 1] + Math.sin(hm) * STEP); this.Z.push(this.Z[i - 1] + Math.cos(hm) * STEP); this.H.push(this.H[i - 1] + slope * STEP)
      }
      const K = st.k.land, near = st.next.land, f = clamp((s - st.end + 300) / 300, 0, 1), at = j => mix(K[j], near[j], f)
      let bl = pick('left'), br = pick('right'), wl = pick('woodsL'), wr = pick('woodsR'), guard = 0
      for (const t of this.things) {
        const d = Math.abs(t.s - s); if (d > 90) continue
        if (t.lift && d < 42) { bl = br = t.lift; wl *= .5; wr *= .5 }
        if (t.big && t.kind !== 'farm' && t.s - s < 70 && t.s - s > -26) guard = 1
        if ((t.kind === 'sign' || t.kind === 'board') && t.s - s > -20 && t.s - s < 85) { wl = 0; bl = clamp(bl, -1.5, 1.2) }
      }
      if (bl < -1.1) guard = 1
      this.land.push([bl, br, wl, wr]); this.land2.push([at(0), at(1), at(4), guard])
    }
  }
  spline(a, g) { const f = g - this.tail, i = Math.floor(f), t = f - i, p = a[i - 1], q = a[i], r = a[i + 1], u = a[i + 2]; return q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p))) }

  // Tell the graphics card what the road does around the rider.
  send(frame, s) {
    const base = Math.floor(s / STEP), D = frame.data; this.lay(base + N + 4)
    const g = s / STEP, x0 = this.spline(this.X, g), z0 = this.spline(this.Z, g), h0 = this.spline(this.H, g), i0 = base - this.tail, th = mix(this.heading[i0], this.heading[i0 + 1], g - base), c = Math.cos(th), q = Math.sin(th)
    for (let i = 0; i < N; i++) {
      const j = i0 + i - BEHIND, k = Math.max(j, 0), dx = this.X[k] - x0, dz = this.Z[k] - z0, o = SLOT.curve + i * 4
      D[o] = dx * c - dz * q; D[o + 1] = this.H[k] - h0; D[o + 2] = dz * c + dx * q; D[o + 3] = this.heading[k] - th
      D.set(this.land[k], SLOT.land + i * 4); D.set(this.land2[k], SLOT.land2 + i * 4)
    }
    D[SLOT.road] = s % LOOP; D[SLOT.road + 1] = s - base * STEP
    this.now = { heading: th, height: h0, bend: (this.heading[i0 + 1] - this.heading[i0]) / STEP, slope: (this.H[i0 + 1] - this.H[i0]) / STEP, land: this.land2[i0] }
    return this.now
  }
  between(a, b) { this.grow(this.stageAt(Math.max(b, 0)).n + 1); return this.things.filter(t => t.s > a && t.s < b) }
}
