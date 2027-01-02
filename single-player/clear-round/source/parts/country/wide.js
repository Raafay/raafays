// The big land round the middle one: fells, a lake, farms, forests and Dragon Mountain, and the islands in the sky over it all.
// No three.js in here. It answers the same questions as land.js, for anywhere: how high the ground is, what it's made of, what's in the way.
// `L` is the middle square from land.js. The big one is three times as wide, and leaves the middle to L.
import { BECK, N, SIZE as INNER, X0 as IX, Z0 as IZ, dice, ease, inside, noise } from './land.js'
const { min, max, abs, floor, hypot, sqrt, sin, cos, atan2, PI } = Math, mix = (a, b, t) => a + (b - a) * t
export const WIDE = { X0: IX - INNER, Z0: IZ - INNER, STEP: INNER * 3 / (N - 1), SIZE: INNER * 3 }, MID = { x: IX + INNER / 2, z: IZ + INNER / 2 }, EDGE_OF_WORLD = 1850
export const PEAK = { x: -560, z: -1130, high: 395, nest: 322, room: 34 }, LAKE = { x: -900, z: 470, a: 420, b: 290, level: -5.6 }, ISLE = { x: -930, z: 450, r: 62, y: 5.2 }, RING = { x: 1330, z: 1060, r: 17 }
// Sky islands: where, how wide, and the height of the grass. The first has the castle on it.
export const ISLANDS = [{ x: 590, z: -40, r: 92, y: 236, seed: 3 }, { x: 425, z: 78, r: 36, y: 212, seed: 11 }, { x: 742, z: 128, r: 44, y: 262, seed: 23 }, { x: 690, z: -236, r: 40, y: 220, seed: 31 }, { x: 905, z: -70, r: 30, y: 286, seed: 47 }, { x: 398, z: -210, r: 27, y: 246, seed: 59 }]
// Rainbows you can ride across: from which island to which, and how high they arch
export const BOWS = [[0, 1, 15], [0, 2, 14], [0, 3, 17], [2, 4, 16], [0, 5, 16]]
export const SKY_PLACES = [{ name: 'Cloud castle', x: 600, z: 18, heading: PI, sky: true }, { name: 'Dragon Mountain', x: PEAK.x + 15, z: PEAK.z + 12, heading: .7, sky: true }, { name: 'Lake castle', x: ISLE.x + 36, z: ISLE.z + 22, heading: -2.1, sky: true }, { name: 'Stone ring', x: RING.x - 24, z: RING.z - 16, heading: .9, sky: true }]
const RIVER_IN = [[1985, 470], [1800, 430], [1620, 340], [1450, 350], [1290, 395], [1130, 330], [960, 292]], RIVER_OUT = [[-360, 352], [-430, 372], [-500, 400], [-560, 430], [-640, 450]]
const turnOf = (x, z) => atan2(x, z), fold = (x, z) => 1 - abs(noise(x, z))
// Rolling and ridged ground. Each finer layer is turned and the whole is pushed about, so that nothing lines up with the compass
const layers3 = (x, z, s, seed, f) => { const wx = x + s * .42 * noise(x / s * .9 + seed, z / s * .9 - seed), wz = z + s * .42 * noise(z / s * .9 + seed * 2, x / s * .9 + 7); let u = (wx * .8 - wz * .6) / s, v = (wx * .6 + wz * .8) / s, r = 0, k = .58; for (let i = 0; i < 3; i++) { r += k * f(u + seed * 3.7 + i * 9, v - seed); const a = (u * .6 - v * .8) * 2.07; v = (u * .8 + v * .6) * 2.07; u = a; k *= .46 } return r }
const roll3 = (x, z, s, seed) => layers3(x, z, s, seed, noise), ridge = (x, z, s, seed) => layers3(x, z, s, seed, fold)

/* ---------- the islands ---------- */
export const rim = (o, a) => o.r * (1 + .1 * noise(sin(a) * 1.7 + o.seed, cos(a) * 1.7 - o.seed) + .07 * noise(sin(a) * 4 + o.seed, cos(a) * 4) + .03 * noise(sin(a) * 11, cos(a) * 11 + o.seed))
export function islandTop(o, x, z) { // the grass on top: gently rolling, flat in the middle of the big one, rounded off at the brink
  const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz), e = d / rim(o, turnOf(dx, dz)), calm = o === ISLANDS[0] ? ease(34, 62, d) : ease(0, 12, d); return o.y + (1.5 * noise(x / 19 + o.seed, z / 17) + .8 * noise(x / 8, z / 9 + o.seed)) * calm * ease(1, .7, e) - 2.2 * ease(.86, 1.03, e) ** 2
}
export const islandDepth = (o, e) => o.r * (.16 + .95 * (1 - e) ** .75) // how far down the rock goes, `e` of the way out from the middle
export const onIsland = (x, z, more = 0) => { for (const o of ISLANDS) { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); if (d < o.r * 1.25 + more && d < rim(o, turnOf(dx, dz)) + more) return o } return null }
export const bows = BOWS.map(([a, b, rise]) => {
  const p = ISLANDS[a], q = ISLANDS[b], h = turnOf(q.x - p.x, q.z - p.z), s = sin(h), c = cos(h), ra = rim(p, h) - 7, rb = rim(q, h + PI) - 6, ax = p.x + s * ra, az = p.z + c * ra, bx = q.x - s * rb, bz = q.z - c * rb, long = hypot(bx - ax, bz - az), ya = islandTop(p, ax, az) - .1, yb = islandTop(q, bx, bz) - .1
  return { a: p, b: q, ax, az, bx, bz, heading: h, s, c, long, half: 3.6, x: (ax + bx) / 2, z: (az + bz) / 2, top: t => mix(ya, yb, t * t * (3 - 2 * t)) + rise * 4 * t * (1 - t) * (.35 + .65 * 4 * t * (1 - t)) } })
export const onBow = (x, z, more = 0) => { for (const b of bows) { const dx = x - b.ax, dz = z - b.az, u = dx * b.s + dz * b.c; if (u < 0 || u > b.long) continue; if (abs(dx * b.c - dz * b.s) < b.half + more) { b.at = u / b.long; return b } } return null }
// The surface up there under this spot, as long as it isn't above `y`. -1e9 if there's nothing
export function aloft(x, z, y) { let h = -1e9; const o = onIsland(x, z); if (o) { const t = islandTop(o, x, z); if (t <= y) h = t } const b = onBow(x, z); if (b) { const t = b.top(b.at); if (t <= y - 2.3 && t > h) h = t } return h } // from underneath a rainbow you stay underneath

/* ---------- castles ---------- */
// Round towers, square keeps and the walls between them, in the castle's own frame. Everything solid is listed here, and castle.js draws it.
export const CASTLES = [
  { x: 590, z: -52, y: 236, turn: 0, k: 1, sky: true, towers: [[-19, -15, 4.2, 21, 1], [19, -15, 4.2, 21, 1], [-19, 17, 3.7, 15, 1], [19, 17, 3.7, 15, 1], [0, -15, 6.4, 34, 1], [-8.5, -12, 3, 27, 1], [8.5, -12, 3, 27, 1], [-4.8, 17, 2.5, 11.5, 1], [4.8, 17, 2.5, 11.5, 1]], walls: [[-19, -15, 19, -15, 9.5], [-19, -15, -19, 17, 8], [19, -15, 19, 17, 8], [-19, 17, -4.8, 17, 8], [4.8, 17, 19, 17, 8]], arch: [-4.8, 17, 4.8, 17, 8.6, 5] },
  { x: ISLE.x - 2, z: ISLE.z - 6, y: ISLE.y, turn: .62, k: 1, towers: [[-17, -13, 4, 15, 0], [17, -13, 4, 13, 0], [-17, 14, 3.8, 12, 0], [17, 14, 3.8, 9, 0], [-4, -9, 5.6, 22, 0], [-4.6, 14, 2.6, 9.5, 0], [4.6, 14, 2.6, 9.5, 0]], walls: [[-17, -13, 17, -13, 7.5], [-17, -13, -17, 14, 6.5], [17, -13, 17, 14, 6.5], [-17, 14, -4.6, 14, 6.5], [4.6, 14, 17, 14, 6.5]], arch: [-4.6, 14, 4.6, 14, 7, 4.6] }
]
export const fromCastle = (c, u, v) => { const s = sin(c.turn), k = cos(c.turn); return [c.x + u * k + v * s, c.z - u * s + v * k] }

/* ---------- the land ---------- */
export async function makeWide(L, rest = async () => { }, { trees: many = 1 } = {}) {
  const { X0, Z0, STEP, SIZE } = WIDE, H = new Float32Array(N * N), at = (i, j) => j * N + i, outside = (x, z) => hypot(max(0, abs(x - MID.x) - INNER / 2), max(0, abs(z - MID.z) - INNER / 2)), t0 = { t: performance.now() }, pause = async () => { if (performance.now() - t0.t > 9) { await rest(); t0.t = performance.now() } }
  const line = (pts, x, z) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = hypot(x - ax - dx * t, z - az - dz * t); if (d < best) best = d } return best }
  const lakeEdge = (x, z) => { const u = (x - LAKE.x) / LAKE.a, v = (z - LAKE.z) / LAKE.b, a = turnOf(u, v); return hypot(u, v) / (1 + .13 * noise(sin(a) * 1.5 + 4, cos(a) * 1.5) + .06 * noise(sin(a) * 5, cos(a) * 5 + 2)) } // 1 at the shore
  const peak = (x, z) => { // Dragon Mountain: a steep cone with ribs of rock, and a hollow at the top with a gap in its rim to fly in by
    const dx = x - PEAK.x, dz = z - PEAK.z, d = hypot(dx, dz), a = turnOf(dx, dz); if (d > 680) return -1e9; const q = 1 - min(1, d / (560 + 110 * noise(sin(a) * 1.3 + 2, cos(a) * 1.3)))
    let h = PEAK.high * q ** 1.6 + (ridge(x, z, 210, 4) - .78) * 210 * ease(20, 190, d) * ease(660, 300, d) + roll3(x, z, 60, 8) * 16 * ease(30, 120, d); const gap = ease(.55, .95, cos(a - .85)), lip = PEAK.nest + 29 * (1 - gap) + 9 * noise(a * 2.3, 5)
    h = mix(h, lip, ease(96, 52, d)); return mix(h, PEAK.nest, ease(PEAK.room + 13, PEAK.room - 1, d))
  }
  const far = (x, z) => {
    const n = ease(-620, -1450, z), s = ease(560, 1500, z), e = ease(900, 1700, x), w = ease(-260, -1100, x), gap = Math.exp(-(((z - 380) / 170) ** 2)), roll = roll3(x, z, 150, 1) * 9 + noise(x / 33 + 4, z / 31) * .7
    const fell = n * (40 + 250 * ease(.45, 1.05, ridge(x, z, 760, 2)) + 40 * roll3(x, z, 260, 3)), east = e * (1 - .92 * gap) * (30 + 150 * ease(.5, 1.05, ridge(x, z, 620, 5)) + 26 * roll3(x, z, 220, 6)), south = s * (30 + 62 * roll3(x, z, 430, 7)), west = w * (1 - n) * (1 - s) * -10
    let h = 20 + 13 * roll3(x, z, 340, 9) + fell + east + south + west + roll; if (h > 90) { const t = floor(h / 23) * 23 + 23 * ease(.25, .95, h / 23 % 1); h = mix(h, t, .42) } return max(4, h) // limestone steps on the high ground
  }
  const edge = (x, z) => L.plain(min(IX + INNER - 2, max(IX + 2, x)), min(IZ + INNER - 2, max(IZ + 2, z)))
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, d = outside(x, z); if (!d) { H[at(i, j)] = L.plain(x, z); continue }
      let h = mix(edge(x, z), far(x, z), ease(0, 330, d)); const p = peak(x, z), h0 = h; if (p > h) h = p; else if (p > h - 30) h += (30 - h + p) ** 2 / 120 // where the mountain meets the land it's rounded
      if (x < IX) { // the lake, with an island in it
        const e = lakeEdge(x, z); if (e < 1.9) { const shore = LAKE.level + .9 + 9 * ease(1, 1.9, e); h = mix(shore, h, ease(1.05, 1.9, e)); if (e < 1.1) h = mix(LAKE.level - 9.5, h, ease(.72, 1.06, e)) }
        h = mix(h0, h, ease(0, 130, d)); const q = hypot(x - ISLE.x, z - ISLE.z); if (q < 110) h = max(h, mix(ISLE.y, LAKE.level - 7, ease(ISLE.r - 12, ISLE.r + 34, q + 7 * noise(x / 23, z / 21))))
      }
      if (abs(z - 380) < 260) for (const [pts, a, b] of [[RIVER_IN, 0, -3.6], [RIVER_OUT, -4.9, LAKE.level]]) { // the river, on its way in and out
        if (pts === RIVER_IN ? x < 940 : x > -340 || lakeEdge(x, z) < 1.02) continue; const q = line(pts, x, z); if (q > 90) continue; const t = pts === RIVER_IN ? ease(1985, 960, x) : ease(-360, -640, x), lv = mix(a, b, t), bank = lv + 1.3 + max(0, q - 14) * .09, r = q < 17 ? mix(lv - 2.6, bank, ease(5, 16, q)) : mix(min(h, bank), h, ease(18, 90, q)); h = mix(h, r, ease(0, 26, d)) }
      H[at(i, j)] = h
    }
    if (j % 6 === 0) await pause()
  }
  const plain = (x, z) => { // the same smooth surface as in land.js
    let u = (x - X0) / STEP, v = (z - Z0) / STEP; u = u < 1 ? 1 : u > N - 3.001 ? N - 3.001 : u; v = v < 1 ? 1 : v > N - 3.001 ? N - 3.001 : v; const i = u | 0, j = v | 0, a = u - i, b = v - j, a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, p0 = 1 - 3 * a + 3 * a2 - a3, p1 = 4 - 6 * a2 + 3 * a3, p2 = 1 + 3 * a + 3 * a2 - 3 * a3, p3 = a3
    let k = (j - 1) * N + i - 1, r = (1 - 3 * b + 3 * b2 - b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N; r += (4 - 6 * b2 + 3 * b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N; r += (1 + 3 * b + 3 * b2 - 3 * b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N; return (r + b3 * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3])) / 36
  }
  const mine = (x, z) => x > IX && x < IX + INNER && z > IZ && z < IZ + INNER, low = (x, z) => mine(x, z) ? L.ground(x, z) : plain(x, z)
  const ground = (x, z, y = -1e9) => { const h = low(x, z); return y > 150 ? max(h, aloft(x, z, y + 3)) : h }
  // How far from the water's edge, in metres, minus in the water. Good to about the shore's own slope
  const waterLevel = (x, z) => { if (x < IX && lakeEdge(x, z) < 1.12) return LAKE.level; if (x < IX && x > -660 && line(RIVER_OUT, x, z) < 17) return mix(-4.9, LAKE.level, ease(-360, -640, x)); if (x > IX + INNER && line(RIVER_IN, x, z) < 17) return mix(0, -3.6, ease(1985, 960, x)); return null }
  const toWater = (x, z) => { const l = waterLevel(x, z); return l === null ? 12 : max(-12, min(12, (plain(x, z) - l) * 3)) }
  const slope = (x, z) => hypot(plain(x + 5, z) - plain(x - 5, z), plain(x, z + 5) - plain(x, z - 5)) / 10
  await pause()

  // ---- Fields: a patchwork of crooked squares on the low, gentle ground, with walls round most of them
  const rng = dice(404), FX = 158, FZ = 124, knot = (i, j) => { const a = noise(i * 7.31, j * 3.77), b = noise(i * 2.93 + 50, j * 9.17); return [(i + .5 * a) * FX + (j & 1 ? FX * .5 : 0), (j + .42 * b) * FZ] }
  const wild = (x, z) => outside(x, z) < 14 || hypot(x - MID.x, z - MID.z) > 1900 || plain(x, z) > 84 || (x < IX && lakeEdge(x, z) < 1.16) || hypot(x - PEAK.x, z - PEAK.z) < 620 || hypot(x - RING.x, z - RING.z) < 70 || line(RIVER_IN, x, z) < 34 || line(RIVER_OUT, x, z) < 34
  const forest = (x, z) => { const f = noise(x / 260 + 20, z / 240) + .35 * noise(x / 70, z / 66), e = ease(880, 1150, x) * ease(330, 60, z) * ease(-1500, -900, z); if (outside(x, z) < 95 + 75 * noise(x / 60, z / 55) && (x < IX && z > -400 && z < 310 || x > IX + INNER && z > -330 && z < 250)) return true // the woods at the two ends of the middle square run on a little way
    return f > .5 - .62 * e } // a great forest in the east, and smaller woods all about
  const wallRuns = []; for (let j = floor(Z0 / FZ); j < (Z0 + SIZE) / FZ; j++) for (let i = floor(X0 / FX) - 1; i < (X0 + SIZE) / FX; i++) for (const q of [knot(i + 1, j), knot(i, j + 1)]) {
    const p = knot(i, j), l = hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 7.5); if (rng() < .2) continue; let run = []; const hole = floor(rng() * n), done = () => { if (run.length > 1) { run.kind = 'wall'; wallRuns.push(run) } run = [] }
    for (let k = 0; k <= n; k++) { const x = mix(p[0], q[0], k / n), z = mix(p[1], q[1], k / n); if (k === hole || wild(x, z) || forest(x, z) || slope(x, z) > .5) { done(); continue } run.push([x, z, l * k / n]) } done() }
  await pause()

  // ---- Trees
  const trees = [], cells = new Map(), key = (x, z) => floor(x / 10) * 4096 + floor(z / 10), clear = (x, z, r) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of cells.get(key(x + a * 10, z + b * 10)) || []) if (hypot(t.x - x, t.z - z) < t.r + r) return false; return true }
  const tree = (kind, x, z, size, r, y) => { if (!clear(x, z, r)) return false; if (y === undefined) { if (mine(x, z) || toWater(x, z) < 3 || slope(x, z) > .85) return false; y = plain(x, z) } const t = { kind, x, z, y: y - .15, size, turn: rng() * 6.283, r, trunk: (kind === 'oak' ? .42 : kind === 'ash' ? .3 : kind === 'pine' ? .24 : .17) * size }; trees.push(t); const k = key(x, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); return true }
  const scatter = (x0, z0, x1, z1, n, tries, fn) => { n *= many; for (let i = 0, t = 0; i < n && t < n * tries; t++) { const x = mix(x0, x1, rng()), z = mix(z0, z1, rng()), q = fn(x, z); if (q && tree(q[0], x, z, q[1], q[2])) i++ } }
  scatter(X0 + 40, Z0 + 40, X0 + SIZE - 40, Z0 + SIZE - 40, 1900, 9, (x, z) => { const h = plain(x, z); return h < 150 && forest(x, z) && hypot(x - PEAK.x, z - PEAK.z) > 560 && (rng() < (h > 70 ? .85 : .35) ? ['pine', mix(.85, 1.35, rng()), 2.3] : rng() < .5 ? ['oak', mix(.85, 1.15, rng()), 3] : ['ash', mix(.8, 1.15, rng()), 2.7]) }); await pause()
  scatter(PEAK.x - 640, PEAK.z - 640, PEAK.x + 640, PEAK.z + 640, 330, 8, (x, z) => { const h = plain(x, z); return h < 165 && slope(x, z) < .8 && noise(x / 90, z / 80) > -.1 && ['pine', mix(.8, 1.3, rng()), 2.2] })
  scatter(LAKE.x - 600, LAKE.z - 440, LAKE.x + 600, LAKE.z + 440, 230, 14, (x, z) => { const e = x < IX ? lakeEdge(x, z) : 9; return e > 1.06 && e < 1.3 && (rng() < .6 ? ['ash', mix(.7, 1.05, rng()), 2.5] : ['pine', mix(.9, 1.25, rng()), 2.2]) })
  for (const [u, v] of [[-44, 10], [-40, -16], [-26, -36], [8, -44], [32, -32], [45, 6], [-34, 32]]) tree('pine', ISLE.x + u, ISLE.z + v, mix(.7, 1, rng()), 2)
  for (const w of wallRuns) for (const p of w) if (rng() < .2 * many) tree(rng() < .35 ? 'thorn' : rng() < .5 ? 'ash' : 'oak', p[0] + 1.6, p[1] + 1.2, mix(.75, 1.12, rng()), 1.6)
  await pause()
  const sky = []; for (const o of ISLANDS) for (let n = 0, t = 0; n < (o.r > 80 ? 24 : 7) && t < 300; t++) { const a = rng() * 6.283, d = sqrt(rng()) * o.r * .8, x = o.x + sin(a) * d, z = o.z + cos(a) * d; if (o.r > 80 && (d < 46 || z > o.z + 20 && abs(x - 590) < 14) || onBow(x, z, 5) || bows.some(b => hypot(x - b.ax, z - b.az) < 11 || hypot(x - b.bx, z - b.bz) < 11) || d < 6) continue; const k = trees.length; if (tree(rng() < .6 ? 'thorn' : 'ash', x, z, mix(.75, 1.1, rng()), 2.6, islandTop(o, x, z))) { trees[k].sky = true; sky.push(trees[k]); n++ } }
  // farms, and a ring of standing stones
  const barns = []; for (let t = 0; t < 900 && barns.length < 13; t++) { const x = mix(X0 + 200, X0 + SIZE - 200, rng()), z = mix(Z0 + 500, Z0 + SIZE - 200, rng()); if (mine(x, z) || wild(x, z) || forest(x, z) || slope(x, z) > .16 || !clear(x, z, 11) || barns.some(b => hypot(b.x - x, b.z - z) < 260)) continue; barns.push({ x, z, heading: rng() * 3.1, w: 6.5, l: 11 + rng() * 4, h: 4.3, kind: 'barn' }) }
  const stones = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 2 * PI, x = RING.x + sin(a) * RING.r, z = RING.z + cos(a) * RING.r; return { x, z, y: plain(x, z), a, h: 3.3 + 1.6 * rng(), w: 1.15 + .5 * rng(), lean: (rng() - .5) * .12 } })

  // ---- What's in the way on foot, and what's in the way in the air
  const hash = new Map(), G = 12, put = (o, x0, z0, x1, z1) => { for (let i = floor((x0 - 2) / G); i <= floor((x1 + 2) / G); i++) for (let j = floor((z0 - 2) / G); j <= floor((z1 + 2) / G); j++) { const k = i * 8192 + j; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(o) } }
  const bar = (ax, az, bx, bz, r, y0 = -1e9, y1 = 1e9) => put({ ax, az, bx, bz, r, y0, y1 }, min(ax, bx) - r, min(az, bz) - r, max(ax, bx) + r, max(az, bz) + r)
  for (const w of wallRuns) for (let i = 0; i < w.length - 1; i++) { const h = plain(w[i][0], w[i][1]); bar(w[i][0], w[i][1], w[i + 1][0], w[i + 1][1], .32, h - 9, h + 1.3) }
  for (const t of trees) bar(t.x, t.z, t.x, t.z, t.trunk, t.y - 1, t.y + 6 * t.size); for (const b of barns) { const s = sin(b.heading) * (b.l - b.w) / 2, c = cos(b.heading) * (b.l - b.w) / 2; bar(b.x - s, b.z - c, b.x + s, b.z + c, b.w / 2 + .3, -1e9, plain(b.x, b.z) + 8) }
  for (const s of stones) bar(s.x, s.z, s.x, s.z, .8, -1e9, s.y + s.h)
  for (const c of CASTLES) { for (const [u, v, r, h] of c.towers) { const [x, z] = fromCastle(c, u, v); bar(x, z, x, z, r + .2, c.y - 6, c.y + h + r * 1.9) } for (const [a, b, d, e, h] of c.walls) { const p = fromCastle(c, a, b), q = fromCastle(c, d, e); bar(p[0], p[1], q[0], q[1], 1.1, c.y - 6, c.y + h + .8) } }
  const sweep = (x, z, r, y, tall, o) => { // pushed clear of anything solid between y and y + tall
    let px = x, pz = z, hit = false; for (let turn = 0; turn < 4; turn++) { let again = false; const cell = hash.get(floor(px / G) * 8192 + floor(pz / G)); if (cell) for (const b of cell) { if (y > b.y1 || y + tall < b.y0) continue; const dx = b.bx - b.ax, dz = b.bz - b.az, l = dx * dx + dz * dz, t = l ? min(1, max(0, ((px - b.ax) * dx + (pz - b.az) * dz) / l)) : 0; let ex = px - b.ax - dx * t, ez = pz - b.az - dz * t; const R = b.r + r, d2 = ex * ex + ez * ez; if (d2 >= R * R) continue; let d = sqrt(d2), push = R - d + .002; if (d < 1e-4) { ex = dz || 1; ez = -dx; d = hypot(ex, ez); push = R + .002 } px += ex / d * push; pz += ez / d * push; again = hit = true } if (!again) break }
    o.x = px; o.z = pz; return hit
  }
  const q = {}, rimmed = (x, z, o) => { const d = hypot(x - MID.x, z - MID.z); if (d < EDGE_OF_WORLD) return false; o.x = MID.x + (x - MID.x) / d * EDGE_OF_WORLD; o.z = MID.z + (z - MID.z) / d * EDGE_OF_WORLD; return true }
  // On foot. `y`: how high the feet are. `wings`: it can go off the edge of an island. Nobody swims: deep water turns you back to the shore
  const blocks = (x, z, r, out, y = -1e9, wings = false) => {
    let hit = sweep(x, z, r, y > -1e8 ? y : plain(x, z), 2.2, q), px = q.x, pz = q.z
    if (y > 150 && !mineOnly(y, px, pz)) { if (!wings && !stands(px, pz, y)) { const back = nearestUp(px, pz, y); if (back) { px = back.x; pz = back.z; hit = true } } }
    else if (!mine(px, pz)) { for (let k = 0; k < 5; k++) { const l = waterLevel(px, pz); if (l === null || l - plain(px, pz) < 1.15) break; const gx = plain(px + 2, pz) - plain(px - 2, pz), gz = plain(px, pz + 2) - plain(px, pz - 2), g = hypot(gx, gz) || 1; px += gx / g * .09; pz += gz / g * .09; hit = true } }
    if (rimmed(px, pz, q)) { px = q.x; pz = q.z; hit = true } if (out) { out.x = px; out.z = pz } return hit
  }
  const stands = (x, z, y) => { const i = onIsland(x, z, -1.6); if (i && abs(islandTop(i, x, z) - y) < 4) return true; const b = onBow(x, z, -.7); return !!b && abs(b.top(b.at) - y) < 1.9 } // well on to an island or a rainbow, and not underneath it
  const mineOnly = (y, x, z) => aloft(x, z, y + 3) < y - 6 && y - low(x, z) < 6 // up high, but on the mountain rather than an island
  const nearestUp = (x, z, y) => { let best = null, near = 14; for (const o of ISLANDS) { if (abs(o.y - y) > 14) continue; const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz) || 1, w = rim(o, turnOf(dx, dz)) - 1.7, e = d - w; if (e < near) { near = e; best = { x: o.x + dx / d * w, z: o.z + dz / d * w } } } for (const b of bows) { const dx = x - b.ax, dz = z - b.az, u = min(b.long, max(0, dx * b.s + dz * b.c)), v = dx * b.c - dz * b.s, e = max(0, abs(v) - b.half + .8); if (abs(b.top(u / b.long) - y) < 1.9 && e < near) { near = e; const k = Math.sign(v) * (b.half - .8); best = { x: b.ax + b.s * u + b.c * k, z: b.az + b.c * u - b.s * k } } } return best }
  // In the air. Gives the spot pushed clear of towers, trees and the undersides of the islands
  const airborne = (x, y, z, r, out) => {
    let hit = sweep(x, z, r, y - .5, 3, q), px = q.x, pz = q.z
    for (const o of ISLANDS) { const dx = px - o.x, dz = pz - o.z, d = hypot(dx, dz) || 1, w = rim(o, turnOf(dx, dz)) + r; if (d >= w || y > islandTop(o, px, pz) - 1.2) continue; const deep = o.y - y; if (deep > islandDepth(o, min(1, d / w)) + 4) continue; let e = d / w; while (e < 1 && islandDepth(o, e) + 4 > deep) e += .02; px = o.x + dx / d * w * e; pz = o.z + dz / d * w * e; hit = true }
    out.x = px; out.z = pz; return hit
  }
  const round = CASTLES.map(c => ({ c, t: c.towers.map(([u, v, r, h]) => [...fromCastle(c, u, v), r + .35, h]) })), tower = (x, z, y) => { for (const { c, t } of round) if (abs(x - c.x) < 40 && abs(z - c.z) < 40 && y > c.y - 4) for (const [a, b, r, h] of t) if (y < c.y + h && hypot(x - a, z - b) < r) return true; return false } // inside one of the castles' towers?
  const surface = (x, z, y = -1e9) => {
    if (y > 150) { const b = onBow(x, z); if (b && b.top(b.at) > y - 3 && b.top(b.at) < y + 3) return 'bridge'; const o = onIsland(x, z); if (o && abs(islandTop(o, x, z) - y) < 4) { const c = CASTLES[0]; return abs(x - c.x) < 19 && z > c.z - 15 && z < c.z + 17 ? 'road' : 'grass' } }
    if (mine(x, z)) return L.surface(x, z); const l = waterLevel(x, z); if (l !== null && plain(x, z) < l - .03) return 'water'; const h = plain(x, z); return h > 200 || slope(x, z) > .8 ? 'track' : h > 92 ? 'heather' : 'grass'
  }
  // The nearest dry land, for somebody left hanging over the water
  const bank = (x, z) => { for (let r = 10; r < 460; r *= 1.35) { let best = null; for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, s = sin(a), c = cos(a), px = x + s * r, pz = z + c * r; if (surface(px, pz) === 'water' || surface(px + s * 7, pz + c * 7) === 'water') continue; const k = slope(px, pz); if (!best || k < best.k) best = { x: px + s * 9, z: pz + c * 9, k } } if (best) return best } return null }
  return { H, N, plain, low, ground, surface, bank, blocks, airborne, tower, waterLevel, toWater, slope, outside, mine, wild, forest, lakeEdge, wallRuns, trees, sky, barns, stones, edge: rimmed, river: [RIVER_IN, RIVER_OUT] }
}
