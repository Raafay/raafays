// The lie of the land: heights, tracks, water, walls, trees, jumps and what a horse can't go through.
// No three.js in here, so the baking scripts can use it too. Everything is worked out from the lists below when the game loads.
export const X0 = -360, Z0 = -660, STEP = 2.5, N = 529, SIZE = STEP * (N - 1) // the land is a square of 1320 m
const { min, max, abs, floor, hypot, sqrt, sin, cos, atan2, PI } = Math
export const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
export function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const lattice = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function noise(x, z) { // smooth, -1..1
  const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10)
  return 2 * mix(mix(lattice(i, j), lattice(i + 1, j), a), mix(lattice(i, j + 1), lattice(i + 1, j + 1), a), b) - 1
}

// ---- What is where. Points are [x, z]. The showground is the flat rectangle in the middle left, its gate at (95, 0).
export const LANE = [[147, 336], [153, 300], [163, 262], [168, 238], [168, 214], [163, 190], [150, 120], [141, 50], [140, 0], [146, -70], [166, -140], [200, -205], [252, -258]]
export const TRACKS = [
  { name: 'gate', half: 1.9, at: [[93, 0], [104, 0], [122, 0], [139, 0]] },
  { name: 'ford', half: 1.35, at: [[141, 0], [172, 3], [215, 12], [268, 22], [318, 36], [368, 60], [425, 95], [470, 118], [505, 128], [556, 146], [612, 166], [655, 204], [690, 246], [702, 268]] },
  { name: 'gallop', half: 2.4, green: true, at: [[702, 268], [560, 268], [400, 268], [232, 268], [205, 262], [180, 251], [167, 247]] },
  { name: 'moor', half: 1.25, at: [[505, 128], [502, 80], [514, 20], [534, -50], [548, -112], [553, -160], [578, -232], [622, -306], [650, -372], [636, -412], [570, -432], [480, -414], [398, -368], [322, -306], [274, -270], [252, -258]] },
  { name: 'river', half: 1, green: true, at: [[163, 262], [140, 290], [60, 306], [-40, 296], [-120, 270], [-150, 190], [-150, 90], [-150, -40], [-140, -120], [-60, -132], [40, -128], [110, -140], [160, -132]] }
]
export const BECK = { half: 1.9, deep: 1.05, at: [[960, -330], [900, -300], [780, -232], [665, -188], [590, -140], [548, -112], [470, -74], [390, -18], [318, 36], [262, 92], [208, 160], [168, 214], [122, 262], [72, 300], [40, 352]] }
export const RIVER = { half: 11.5, deep: 2.6, at: [[960, 292], [820, 322], [690, 338], [540, 326], [420, 322], [290, 342], [147, 352], [40, 356], [-140, 334], [-260, 340], [-360, 352]] }
export const FORD = { x: 318, z: 36 }, HUMP = { x: 168, z: 214, heading: .06, long: 13, wide: 4.4, rise: .85 }, PLANKS = { x: 548, z: -112, heading: 3.05, long: 9, wide: 2.8, rise: .12 }
export const VILLAGE_BRIDGE = { x: 147.5, z: 352, heading: 0, long: 34, wide: 5.2, rise: 1.5 }
export const WOOD = [[402, 92], [430, 48], [480, 34], [548, 46], [604, 86], [632, 140], [610, 196], [560, 226], [486, 228], [430, 196], [398, 146]]
// the edge of where you can ride: every side is a wall, the river, a thick wood or a steep bank
export const EDGE = [[-196, 318], [-60, 332], [60, 336], [142, 330], [300, 322], [440, 303], [560, 306], [690, 317], [776, 306], [784, 200], [776, 80], [790, -40], [800, -170], [792, -300], [760, -440], [690, -500], [560, -512], [430, -486], [300, -420], [190, -330], [90, -268], [-60, -250], [-196, -236]]
// drystone walls round the fields. Gateways are cut by themselves wherever a track or the lane goes through
export const WALLS = [
  // round the showground
  [[104, -84], [104, 84], [30, 85], [-104, 84], [-104, -84], [10, -85], [104, -84]],
  // both sides of the lane
  [[133, 100], [134, 50], [133.5, 0], [139, -70], [158, -140], [192, -207], [224, -240]], [[156, 180], [143, 120], [133, 100]], [[170, 180], [157, 118], [148.5, 50], [147, 0], [153, -68], [173, -137], [207, -200], [240, -233]],
  [[104, 84], [133, 100]], [[104, -84], [139, -92]],
  // north pastures
  [[158, -140], [90, -170], [0, -180], [-104, -170], [-196, -180]], [[-104, -84], [-104, -170]], [[0, -85], [0, -180]], [[0, -180], [-8, -254]], [[90, -170], [98, -268]],
  [[-196, 318], [-196, 100], [-200, -80], [-196, -236], [-60, -250], [90, -268], [190, -330], [300, -420], [430, -486], [560, -512], [690, -500], [760, -440], [792, -300], [800, -170]],
  [[224, -240], [190, -330]],
  // south, down to the river
  [[-104, 84], [-138, 112], [-196, 130]], [[-20, 85], [-24, 190], [-20, 300]], [[104, 84], [84, 190], [66, 280]], [[-24, 190], [84, 190], [128, 200], [156, 180]],
  // between the lane and the beck
  [[148.5, 50], [215, 58], [262, 72]], [[173, -137], [250, -120], [330, -96], [402, -60]], [[250, -120], [262, -30], [268, 22], [262, 72]],
  // barn fields up to the moor wall
  [[240, -233], [330, -236], [420, -226], [505, -196], [553, -176], [612, -200], [700, -240], [792, -262]], [[330, -236], [330, -96]], [[420, -226], [402, -60]], [[318, -330], [330, -236]],
  // over the beck
  [[420, 40], [380, 100], [372, 168], [382, 240], [380, 300]], [[372, 168], [296, 160], [236, 150]], [[420, 40], [470, 0], [534, -50], [600, -78], [700, -92], [790, -60]], [[640, 130], [646, 40], [700, -92]], [[640, 130], [700, 140], [782, 150]],
  [[382, 240], [470, 246], [560, 244], [628, 226], [672, 226], [780, 240]], [[180, 236], [232, 246], [290, 252], [382, 240]], [[784, 200], [776, 80], [790, -40], [800, -170]], [[776, 306], [784, 200]]
]
export const HEDGES = [[[232, 284], [330, 286], [440, 290]], [[500, 288], [600, 292], [690, 300]], [[-138, 112], [-90, 180], [-24, 190]]]
export const BARNS = [{ x: 285, z: -288.5, heading: -.93, w: 7.5, l: 14, h: 4.6, kind: 'barn' }, { x: 60, z: 214, heading: 1.35, w: 6, l: 9, h: 4, kind: 'barn' }, { x: 470, z: -150, heading: .4, w: 6, l: 9.5, h: 4, kind: 'barn' }, { x: 700, z: 20, heading: 2.8, w: 6, l: 9, h: 4, kind: 'barn' }, { x: -160, z: -205, heading: .2, w: 6, l: 9, h: 4, kind: 'barn' }]
export const VILLAGE = { x: 215, z: 452 }
export const TRIG = { x: 648.5, z: -409 } // the white pillar map makers left on the top of the moor
// round bales in the two hay fields: x, z, which way they lie
export const BALES = [[-58, 118, .4], [-44, 131, 1.9], [-78, 140, .9], [-36, 158, 2.6], [-66, 168, 1.2], [20, 150, .3], [44, 128, 2.2], [36, 170, 1.4], [440, 178, .6], [462, 196, 2.3], [412, 206, 1.1], [700, 196, .5], [724, 208, 1.7], [746, 192, 2.8]]
export const PLACES = [
  { name: 'Showground gate', x: 113, z: 0, heading: PI / 2 }, { name: 'Beck ford', x: 296, z: 29, heading: 1.2 }, { name: 'Oak wood', x: 412, z: 87, heading: 1.0 }, { name: 'Long gallop', x: 694, z: 268, heading: -PI / 2 },
  { name: 'Moor top', x: 641, z: -398, heading: -1.0 }, { name: 'Old barn', x: 268, z: -262, heading: 2.2 }, { name: 'Hump bridge', x: 163, z: 192, heading: .15 }
]
export const FLOCKS = [[212, -58, 9], [330, 120, 8], [470, 10, 7], [350, -175, 9], [560, -250, 8], [60, -125, 7], [-60, 230, 8], [700, 170, 7], [280, 205, 6]] // x, z, how many
export const POSTS = [ // fingerposts: where, and [words, heading]
  { x: 136.6, z: 4.6, arms: [['Beck ford', 1.45], ['Old barn', 3.0], ['Hump bridge', .1], ['Showground', -1.57]] }, { x: 501.5, z: 124, arms: [['Moor top', 3.1], ['Long gallop', 1.3], ['Beck ford', -1.9]] },
  { x: 255.5, z: -252.6, arms: [['Moor top', 2.3], ['Showground', -.7]] }, { x: 171.5, z: 244, arms: [['Long gallop', 1.4], ['Showground', 3.1], ['Village', .1]] }, { x: 652.5, z: -375, arms: [['Oak wood', .4], ['Old barn', -2.1]] }, { x: 703.5, z: 263, arms: [['Long gallop', -1.57], ['Oak wood', -2.6]] }
]
// Natural fences. `heading` is the way most people come to them; every one can be jumped both ways.
export const JUMPS = [
  // home field and down to the ford
  ['log', 178, -14, 1.35, .55, .5, 4], ['rails', 214, -26, 1.2, .8, .2, 4], ['wall', 258, -48, 1.45, .75, .5, 3.6], ['log', 292, 2, 1.1, .6, .55, 4], ['rails', 236, 64.3, -.29, .9, .2, 3.8], ['wall', 196, 55.5, .12, .7, .5, 3.6],
  // from the ford to the wood
  ['log', 352, 34, .95, .6, .5, 4], ['wall', 401, 68, .95, .7, .5, 3.6],
  // in the wood, beside the track
  ['log', 444, 101, 1.2, .5, .45, 3.6], ['log', 487, 117, 1.3, .65, .6, 3.6], ['log', 531, 143, 1.15, .7, .6, 3.6], ['log', 497, 60, 3.0, .6, .5, 3.4], ['rails', 582, 150, 1.3, .8, .2, 3.6],
  // the long gallop: a line of hedges and rails to the side of the track
  ['hedge', 640, 262, -1.571, .9, .9, 5], ['rails', 586, 262, -1.571, .85, .2, 4.5], ['hedge', 520, 262, -1.571, 1, 1, 5], ['log', 455, 262, -1.571, .75, .6, 4.5], ['hedge', 344, 262, -1.571, 1.1, 1, 5], ['rails', 290, 261, -1.571, 1, .25, 4.5], ['wall', 381.5, 260, -1.571, .8, .5, 4],
  // ditch and banks in the river meadow
  ['ditch', 420, 281, -1.571, .5, 1.3, 5], ['bank', 480, 281, -1.571, .7, 9, 6], ['ditch', 250, 38, .3, .5, 1.2, 4.5],
  // up to the moor
  ['wall', 487, -11.5, 2.9, .75, .5, 3.6], ['rails', 547.5, -81, 3.0, .75, .2, 3.4], ['wall', 575, -186, 2.8, .8, .5, 3.6], ['log', 602, -262, 2.6, .6, .5, 3.6], ['bank', 520, -372, -1.75, .6, 8, 6],
  // home by the barn
  ['wall', 372, -231.5, .1, .8, .5, 3.6], ['log', 340, -300, -2.4, .65, .55, 3.8], ['rails', 330.5, -160, -1.5, .9, .2, 3.8], ['wall', 250.8, -104, -1.6, .85, .5, 3.6], ['log', 206, -94, -1.57, .6, .5, 3.8],
  // fields behind the showground
  ['wall', -104.5, -152, -1.57, .75, .5, 3.8], ['rails', 1, -156, -1.5, .8, .2, 3.8], ['log', -128, 20, 3.1, .6, .5, 3.8], ['wall', -23, 240, 1.5, .8, .5, 3.6], ['hedge', 20, 262, 1.6, .9, .9, 5]
].map(([kind, x, z, heading, h, spread, width], id) => ({ id, kind, x, z, heading, h, spread, width }))

// ---- helpers for lines
export function smoothLine(at, gap = 2) { // points every `gap` metres along a curve through the given ones: [x, z, distance along]
  const out = []; let run = 0, last = null
  for (let i = 0; i < at.length - 1; i++) {
    const a = at[max(0, i - 1)], b = at[i], c = at[i + 1], d = at[min(at.length - 1, i + 2)], n = max(1, Math.round(hypot(c[0] - b[0], c[1] - b[1]) / gap))
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)
      const p = [f(0), f(1), 0]; if (last) run += hypot(p[0] - last[0], p[1] - last[1]); p[2] = run; out.push(p); last = p
    }
  }
  return out
}
export function straightLine(at, gap = 2.5) { const out = []; let run = 0; for (let i = 0; i < at.length - 1; i++) { const [ax, az] = at[i], [bx, bz] = at[i + 1], l = hypot(bx - ax, bz - az), n = max(1, Math.round(l / gap)); for (let k = i ? 1 : 0; k <= n; k++) out.push([mix(ax, bx, k / n), mix(az, bz, k / n), run + l * k / n]); run += l } return out }
export function near(p, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = min(1, max(0, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1))); return [ax + dx * t, az + dz * t, t] }
export function inside(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c } return c }
const cross = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], k = rx * sz - rz * sx; if (abs(k) < 1e-9) return null; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null }

// Built in short steps, so the game can keep drawing while it happens
export function makeLand() { const g = steps(); let r; do r = g.next(); while (!r.done); return r.value }
export async function makeLandGently(rest) { const g = steps(); let r, t = performance.now(); while (!(r = g.next()).done) if (performance.now() - t > 9) { await rest(); t = performance.now() } return r.value }
function* steps() {
  const river = smoothLine(RIVER.at, 4), beck = smoothLine(BECK.at, 2), lane = smoothLine(LANE, 2), tracks = TRACKS.map(t => Object.assign(smoothLine(t.at, 2), { half: t.half, name: t.name, green: !!t.green }))
  // ---- Walls: cut where the lane, tracks, water and jumps go through
  const cutters = [[lane, 3.1], ...tracks.map(t => [t, t.name === 'gate' ? 3.4 : max(2.2, t.half + .7)])], wallRuns = [], gates = [], closeBy = new Map(), box = v => floor(v / 12)
  ;[...cutters, [beck, 3.4], [river, 15]].forEach(([line, half], w) => { for (let k = 0; k < line.length - 1; k++) { const q = box(line[k][0]) * 8192 + box(line[k][1]); if (!closeBy.has(q)) closeBy.set(q, []); closeBy.get(q).push([line, half, k, w >= cutters.length]) } })
  const cutLine = (points, kind) => {
    const l = straightLine(points, 2.5), total = l[l.length - 1][2], gaps = []
    const point = s => { let i = 0; while (i < l.length - 2 && l[i + 1][2] < s) i++; const a = l[i], b = l[i + 1], t = min(1, max(0, (s - a[2]) / (b[2] - a[2] || 1))); return [mix(a[0], b[0], t), mix(a[1], b[1], t), s, atan2(b[0] - a[0], b[1] - a[1])] }
    const add = (s, half, what, more) => gaps.push({ a: s - half, b: s + half, s, what, ...more })
    for (let i = 0; i < l.length - 1; i++) {
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const [line, half, k, wet] of closeBy.get((box(l[i][0]) + u) * 8192 + box(l[i][1]) + v) || []) {
        const t = cross(l[i], l[i + 1], line[k], line[k + 1]); if (t !== null) add(mix(l[i][2], l[i + 1][2], t), half, wet ? 'water' : 'gate', { track: atan2(line[k + 1][0] - line[k][0], line[k + 1][1] - line[k][1]), half })
      }
    }
    for (const j of JUMPS) {
      if (j.kind !== 'wall' && j.kind !== 'rails' && j.kind !== 'hedge') continue
      let best = 1e9, s = 0; for (let i = 0; i < l.length - 1; i++) { const q = near([j.x, j.z], l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]), d = hypot(q[0] - j.x, q[1] - j.z); if (d < best) { best = d; s = mix(l[i][2], l[i + 1][2], q[2]) } }
      if (best < (j.kind === 'wall' ? 4 : 2.2)) { const p = point(s); let h = p[3] + PI / 2; if (cos(h - j.heading) < 0) h += PI; j.x = p[0]; j.z = p[1]; j.heading = atan2(sin(h), cos(h)); j.inWall = true; add(s, j.width / 2, 'jump', { jump: j }) }
    }
    gaps.sort((a, b) => a.a - b.a)
    let from = 0; const run = (a, b) => { if (b - a < .6) return; const n = max(1, Math.round((b - a) / 2.5)), r = []; for (let k = 0; k <= n; k++) { const p = point(mix(a, b, k / n)); r.push([p[0], p[1], p[2]]) } r.kind = kind; wallRuns.push(r) }
    for (const g of gaps) { if (g.a > from) run(from, g.a); from = max(from, g.b); if (g.what === 'gate') { const p = point(g.s); gates.push({ x: p[0], z: p[1], along: p[3], half: g.half, kind }) } }
    run(from, total)
  }
  for (const w of WALLS) { cutLine(w, 'wall'); yield } for (const w of HEDGES) cutLine(w, 'hedge')

  const H = new Float32Array(N * N), at = (i, j) => j * N + i
  // ---- 1. The dale: river on the south, moor on the north, higher to the east
  const roll = (x, z) => noise(x / 170 + 3.1, z / 150 - 7.7) * 3.4 + noise(x / 74 - 11, z / 82 + 5) * 1.5 + noise(x / 31 + 40, z / 29) * .42 + noise(x / 11, z / 12 + 9) * .1
  const dale = (x, z) => {
    const up = -z, e = ease(-160, 620, x)
    let h = 12 * ease(60, 250, up) + (14 + 21 * e) * ease(185, 420, up) + (3 + 13 * e) * ease(370, 530, up) + 22 * ease(500, 700, up) + 8 * ease(95, 15, hypot(x - 638, z + 418))
    h += (10 * ease(330, 560, x) + 12 * ease(560, 760, x)) * ease(290, 150, z) * (1 - .6 * ease(60, 260, up)) // rising ground through the wood
    h += 52 * ease(770, 960, x) * ease(330, 200, z) + 26 * ease(-190, -360, x) * ease(330, 180, z) // steep banks at the ends
    h -= 2.2 * ease(120, 236, z) + 1.2 * ease(262, 330, z)
    h += 30 * ease(420, 660, z) + 5 * ease(368, 420, z) // the far side of the river
    const flat = 1 - .8 * ease(210, 240, z) * ease(345, 325, z) // river meadows are flat
    return h + (roll(x, z) + 1.2) * flat
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = hypot(max(0, abs(x) - 103), max(0, abs(z) - 83)); H[at(i, j)] = d ? dale(x, z) * ease(0, 85, d) : 0 }
    if (j % 24 === 0) yield
  }
  const soft = (x, z) => { // plain straight-line reading, for building only
    const u = min(N - 1.001, max(0, (x - X0) / STEP)), v = min(N - 1.001, max(0, (z - Z0) / STEP)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = at(i, j)
    return mix(mix(H[k], H[k + 1], a), mix(H[k + N], H[k + N + 1], a), b)
  }
  // press a line into the ground: `shape(height, distance, sample, x, z)` gives the new height
  const nearest = new Float32Array(N * N).fill(1e9), where = new Float32Array(N * N), touched = new Int32Array(N * N)
  const press = (line, reach, shape) => {
    let n = 0; const r2 = reach * reach
    for (let s = 0; s < line.length - 1; s++) {
      const ax = line[s][0], az = line[s][1], dx = line[s + 1][0] - ax, dz = line[s + 1][1] - az, l2 = dx * dx + dz * dz || 1, i0 = max(0, floor((ax + min(0, dx) - reach - X0) / STEP)), i1 = min(N - 1, floor((ax + max(0, dx) + reach - X0) / STEP) + 1), j0 = max(0, floor((az + min(0, dz) - reach - Z0) / STEP)), j1 = min(N - 1, floor((az + max(0, dz) + reach - Z0) / STEP) + 1)
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = X0 + i * STEP - ax, pz = Z0 + j * STEP - az, t = min(1, max(0, (px * dx + pz * dz) / l2)), ex = px - dx * t, ez = pz - dz * t, d = ex * ex + ez * ez, k = j * N + i
        if (d < r2 && d < nearest[k]) { if (nearest[k] > 9e8) touched[n++] = k; nearest[k] = d; where[k] = s + t }
      }
    }
    for (let q = 0; q < n; q++) { const k = touched[q]; H[k] = shape(H[k], sqrt(nearest[k]), where[k], X0 + k % N * STEP, Z0 + floor(k / N) * STEP); nearest[k] = 1e9 }
  }
  const along = (list, s) => { const i = min(list.length - 2, floor(s)); return mix(list[i], list[i + 1], s - i) }
  const level = (line, spread) => { // the height of the ground along a line, evened out
    const h = line.map(p => soft(p[0], p[1])), n = Math.round(spread / 2)
    for (let r = 0; r < 3; r++) { const c = h.slice(); for (let i = 0; i < h.length; i++) { let a = 0, m = 0; for (let k = -n; k <= n; k++) { const v = c[min(h.length - 1, max(0, i + k))]; a += v; m++ } h[i] = a / m } }
    return h
  }
  // ---- 2. Water. The bed only ever goes down hill.
  river.level = river.map((_, i) => -3.6 - 1.3 * i / river.length)
  press(river, 60, (h, d, s) => { const w = along(river.level, s), bank = w + 1.1 + max(0, d - 14) * .05; return d < 20 ? mix(w - RIVER.deep, mix(bank, h, ease(14, 60, d)), ease(6, 15.5, d)) : mix(min(h, bank + 1), h, ease(16, 60, d)) })
  { const h = level(beck, 10); let low = 1e9; beck.level = h.map(v => low = min(low - .004, v - BECK.deep + .32)); const end = river.level[floor(river.length * .7)]; for (let i = 0; i < beck.length; i++) beck.level[i] = max(beck.level[i], end + .05) } // water height
  for (const p of beck) { const d = hypot(p[0] - FORD.x, p[1] - FORD.z); p.wide = BECK.half * (1 + .28 * noise(p[2] / 17, 3) + 0.75 * ease(9, 2, d)); p.calm = ease(16, 4, d) }
  const wide = beck.map(p => p.wide), calm = beck.map(p => p.calm)
  press(beck, 30, (h, d, s) => {
    const w = along(beck.level, s), half = along(wide, s), q = along(calm, s), bed = w - mix(.42, .2, q), edge = mix(2.4, 7, q)
    const close = mix(bed, w + mix(.75, .3, q), ease(half * .55, half + edge, d))
    return d < half + edge ? min(close, max(h, bed)) : mix(min(h, w + mix(.75, .3, q) + (d - half - edge) * .22), h, ease(half + edge, 30, d))
  })
  // the ground either side of a fence is evened out, so nobody jumps off a side slope
  for (const j of JUMPS) { const c = cos(j.heading), s = sin(j.heading), l = straightLine([[j.x - s * 11, j.z - c * 11], [j.x + s * 11, j.z + c * 11]], 2), h = level(l, 6); press(l, j.width / 2 + 7, (o, d, q) => mix(o, along(h, q), 1 - ease(j.width / 2 + 1.5, j.width / 2 + 7, d))) }
  yield
  // ---- 3. Tracks and the lane sit level across the slope
  const crossing = (x, z) => min(hypot(x - HUMP.x, z - HUMP.z) - 8, hypot(x - PLANKS.x, z - PLANKS.z) - 6, hypot(x - FORD.x, z - FORD.z) - 9)
  for (const t of [lane, ...tracks]) {
    const half = t === lane ? 2.6 : t.half + .5, h = level(t, t === lane ? 16 : 10); t.height = h
    press(t, 14, (o, d, s, x, z) => mix(o, along(h, s) - .05, (1 - ease(half, half + 6, d)) * ease(0, 7, crossing(x, z)) * ease(0, 12, hypot(max(0, abs(x) - 100), max(0, abs(z) - 80)))))
    yield
  }
  // ditches are pressed in as well
  for (const j of JUMPS) if (j.kind === 'ditch') { const c = cos(j.heading), s = sin(j.heading), w = j.width / 2 + 3; press(straightLine([[j.x - c * w, j.z + s * w], [j.x + c * w, j.z - s * w]]), 5, (h, d) => h - 1.15 * ease(2.3, .4, d)) }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP; if (abs(x) <= 103 && abs(z) <= 83) H[at(i, j)] = 0 }

  // ---- The height anywhere: a smooth surface through the grid (cubic B-spline). The same sum is done on the graphics card.
  const plain = (x, z) => {
    let u = (x - X0) / STEP, v = (z - Z0) / STEP; u = u < 1 ? 1 : u > N - 3.001 ? N - 3.001 : u; v = v < 1 ? 1 : v > N - 3.001 ? N - 3.001 : v
    const i = u | 0, j = v | 0, a = u - i, b = v - j, a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b
    const p0 = 1 - 3 * a + 3 * a2 - a3, p1 = 4 - 6 * a2 + 3 * a3, p2 = 1 + 3 * a + 3 * a2 - 3 * a3, p3 = a3
    let k = (j - 1) * N + i - 1, r = (1 - 3 * b + 3 * b2 - b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N
    r += (4 - 6 * b2 + 3 * b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N
    r += (1 + 3 * b + 3 * b2 - 3 * b3) * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3]); k += N
    return (r + b3 * (p0 * H[k] + p1 * H[k + 1] + p2 * H[k + 2] + p3 * H[k + 3])) / 36
  }
  // things you ride over that aren't part of the ground: bridges and banks. u is along, v is across.
  const decks = []
  const deck = (b, kind) => { const c = cos(b.heading), s = sin(b.heading), a = b.long / 2, y0 = plain(b.x - s * a, b.z - c * a), y1 = plain(b.x + s * a, b.z + c * a); decks.push({ ...b, c, s, y0, y1, kind, top: u => mix(y0, y1, .5 + u / b.long) + b.rise * (1 - (2 * u / b.long) ** 2) }) }
  deck(HUMP, 'road'); deck(PLANKS, 'wood'); deck(VILLAGE_BRIDGE, 'road')
  for (const j of JUMPS) if (j.kind === 'bank') { const y = plain(j.x, j.z) + j.h; decks.push({ x: j.x, z: j.z, c: cos(j.heading), s: sin(j.heading), long: j.spread, wide: j.width, kind: 'grass', jump: j, top: () => y }) }
  const onDeck = (x, z, room = 0) => { for (const d of decks) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz > 420) continue; const u = dx * d.s + dz * d.c, v = dx * d.c - dz * d.s; if (abs(u) <= d.long / 2 + room && abs(v) <= d.wide / 2 + room) return d } return null }
  const deckHeight = (d, x, z) => d.top((x - d.x) * d.s + (z - d.z) * d.c)
  const ground = (x, z) => { if (x < 100 && x > -100 && z < 80 && z > -80) return 0; const h = plain(x, z), d = onDeck(x, z); return d ? max(h, deckHeight(d, x, z)) : h }

  // ---- Distance maps, 1.25 m apart: to the track, the lane and the water's edge. For surface() and for painting the ground.
  const M = 1057, CELL = SIZE / (M - 1), far = 12.75, toTrack = new Float32Array(M * M).fill(far), toLane = new Float32Array(M * M).fill(far), toWater = new Float32Array(M * M).fill(far), toGreen = new Float32Array(M * M).fill(far) // green ways: ridden grass, not stones
  const measure = (map, line, half, reach = far) => {
    for (let s = 0; s < line.length - 1; s++) {
      const [ax, az] = line[s], [bx, bz] = line[s + 1], h = typeof half === 'number' ? half : half(s), R = reach + h, i0 = max(0, floor((min(ax, bx) - R - X0) / CELL)), i1 = min(M - 1, floor((max(ax, bx) + R - X0) / CELL) + 1), j0 = max(0, floor((min(az, bz) - R - Z0) / CELL)), j1 = min(M - 1, floor((max(az, bz) + R - Z0) / CELL) + 1)
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1
      for (let j = j0; j <= j1; j++) { const z = Z0 + j * CELL; for (let i = i0; i <= i1; i++) { const x = X0 + i * CELL, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / l2)), ex = x - ax - dx * t, ez = z - az - dz * t, d = sqrt(ex * ex + ez * ez) - h, k = j * M + i; if (d < map[k]) map[k] = d } }
    }
  }
  yield; for (const t of tracks) { measure(t.green ? toGreen : toTrack, t, t.name === 'gate' ? q => mix(2.9, t.half, ease(3, 18, q)) : t.half, 6); yield } // the way out of the showground starts as wide as its gate
  for (const j of JUMPS) if (j.kind !== 'bank') { const s = sin(j.heading) * 8, c = cos(j.heading) * 8; measure(toGreen, [[j.x - s, j.z - c], [j.x + s, j.z + c]], j.width / 2 - .5, 3) } // horses keep the ground open before and after a fence
  measure(toLane, lane, 1.75, 6); measure(toWater, beck, s => wide[s] + .25, 6); measure(toWater, river, RIVER.half + .5, 8)
  const read = (map, x, z) => { const u = min(M - 1.001, max(0, (x - X0) / CELL)), v = min(M - 1.001, max(0, (z - Z0) / CELL)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * M + i; return mix(mix(map[k], map[k + 1], a), mix(map[k + M], map[k + M + 1], a), b) }
  // heather grows on the high ground, in patches lower down
  const heather = (x, z) => ease(38, 54, plain(x, z) + noise(x / 38, z / 42) * 10 + noise(x / 9, z / 10) * 4)
  const surface = (x, z) => {
    if (abs(x) <= 95 && abs(z) <= 75) return abs(x) <= 50 && abs(z) <= 32 ? 'sand' : 'grass'
    const d = onDeck(x, z); if (d) return d.kind
    if (read(toWater, x, z) < -.1) return 'water'
    if (read(toLane, x, z) < 0) return 'road'
    if (read(toTrack, x, z) < 0) return 'track'
    return z < -180 && heather(x, z) > .5 ? 'heather' : 'grass'
  }

  for (const j of JUMPS) j.y = plain(j.x, j.z)

  yield
  // ---- Trees. kind: oak, ash, thorn (hawthorn), pine
  const trees = [], rng = dice(7), cells = new Map(), key = (x, z) => floor(x / 8) * 4096 + floor(z / 8)
  const clear = (x, z, r) => {
    if (abs(x) < 100 + r && abs(z) < 80 + r) return false
    if (x > 96 && x < 262 && abs(z - 8) < 9 + (x - 96) * .09) return false // the first view, out of the gate and down to the beck, stays open
    if (min(read(toTrack, x, z), read(toGreen, x, z)) < r * .5 + .7 || read(toLane, x, z) < r * .5 + 1 || read(toWater, x, z) < .7) return false
    for (const j of JUMPS) { const dx = x - j.x, dz = z - j.z, u = dx * sin(j.heading) + dz * cos(j.heading), v = dx * cos(j.heading) - dz * sin(j.heading); if (abs(u) < 27 && abs(v) < j.width / 2 + 1.7) return false }
    for (const b of BARNS) if (hypot(x - b.x, z - b.z) < b.l * .6 + 2 + r) return false
    if (x > 78 && x < 332 && z > 372 && z < 508) return false // the village can be seen from this side of the river
    for (const p of PLACES) if (hypot(x - p.x, z - p.z) < 5) return false
    for (const p of BALES) if (hypot(x - p[0], z - p[1]) < 3 + r) return false
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of cells.get(key(x + a * 8, z + b * 8)) || []) if (hypot(t.x - x, t.z - z) < (t.r + r)) return false
    return true
  }
  const tree = (kind, x, z, size, r = 1.6) => { if (!clear(x, z, r)) return false; const t = { kind, x, z, y: plain(x, z) - .12, size, turn: rng() * PI * 2, r, trunk: (kind === 'oak' ? .42 : kind === 'ash' ? .3 : kind === 'pine' ? .24 : .17) * size }; trees.push(t); const k = key(x, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); return true }
  const scatter = (poly, count, pick) => { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), a = min(...xs), b = max(...xs), c = min(...zs), d = max(...zs); for (let n = 0, tries = 0; n < count && tries < count * 14; tries++) { const x = mix(a, b, rng()), z = mix(c, d, rng()); if (inside(poly, x, z)) { const [k, s, r] = pick(x, z); if (tree(k, x, z, s, r)) n++ } } }
  for (const [x, z, k, s] of [[196, 38, 'oak', 1.15], [232, -78, 'oak', 1.05], [122, 34, 'oak', 1], [118, -46, 'ash', 1], [284, 118, 'oak', 1.1], [332, 208, 'ash', 1.05], [-60, 140, 'oak', 1.1], [40, -112, 'oak', 1], [-150, -90, 'ash', 1.1], [330, -30, 'oak', 1.1], [300, -190, 'ash', .95], [680, 60, 'oak', 1.1], [560, -30, 'oak', 1], [450, -140, 'thorn', 1.2], [282, -266, 'ash', 1.12], [304, -302, 'ash', 1], [600, 252, 'oak', 1.05], [260, 236, 'oak', 1]]) tree(k, x, z, s, 2)
  scatter(WOOD, 185, () => { const u = rng(); return u < .72 ? ['oak', mix(.72, 1.08, rng()), 2.6] : u < .9 ? ['ash', mix(.75, 1.05, rng()), 2.2] : ['thorn', mix(.8, 1.2, rng()), 1.6] })
  // thick woods that close off the ends
  scatter([[-196, -236], [-196, 320], [-350, 320], [-350, -400], [-196, -330]], 230, () => rng() < .75 ? ['pine', mix(.8, 1.15, rng()), 2.1] : ['ash', mix(.8, 1.1, rng()), 2.6])
  scatter([[784, 200], [776, 80], [790, -40], [800, -170], [792, -300], [950, -320], [950, 280], [800, 290]], 210, () => rng() < .6 ? ['oak', mix(.8, 1.1, rng()), 3] : ['ash', mix(.8, 1.1, rng()), 2.6])
  // along the beck and the river
  for (const p of beck) if (p[0] < 700 && rng() < .19) { const s = rng() < .5 ? 1 : -1, d = p.wide + 1.6 + rng() * 5; tree(rng() < .5 ? 'thorn' : 'ash', p[0] + s * d * .75, p[1] + d * s * .65, mix(.6, .95, rng()), 1.8) }
  for (const p of river) { if (rng() < .3) tree(rng() < .7 ? 'ash' : 'oak', p[0] + rng() * 4, p[1] - 14.5 - rng() * 3, mix(.65, 1, rng()), 2.6); if (rng() < .75) tree(rng() < .6 ? 'ash' : 'oak', p[0] + rng() * 6, p[1] + 16 + rng() * 26, mix(.8, 1.1, rng()), 2.8) }
  // by the walls and out in the fields
  for (const w of wallRuns) if (w[0][0] < 770) for (const p of w) if (rng() < (p[1] < -300 ? .02 : .055)) { const a = rng() * 6.28; tree(p[1] < -220 ? 'thorn' : rng() < .42 ? 'thorn' : rng() < .6 ? 'ash' : 'oak', p[0] + sin(a) * 1.7, p[1] + cos(a) * 1.7, mix(.7, 1.12, rng()), 1.4) }
  scatter([[-190, -230], [120, -230], [420, -200], [420, -100], [700, -110], [770, -20], [770, 120], [650, 120], [620, 0], [420, 20], [240, 130], [130, 90], [-190, 90]], 26, () => rng() < .5 ? ['oak', mix(.9, 1.15, rng()), 3] : rng() < .5 ? ['thorn', mix(.8, 1.2, rng()), 2] : ['ash', mix(.85, 1.1, rng()), 3])
  scatter([[330, -480], [760, -460], [780, -270], [420, -260]], 22, () => ['thorn', mix(.6, .95, rng()), 2])
  yield
  // over the river, round the village and up the far bank
  scatter([[-350, 400], [950, 400], [950, 655], [-350, 655]], 330, () => rng() < .5 ? ['oak', mix(.85, 1.1, rng()), 3] : ['ash', mix(.8, 1.1, rng()), 3])
  scatter([[-190, -660], [950, -660], [950, -530], [300, -530], [100, -360], [-190, -330]], 60, () => rng() < .4 ? ['pine', mix(.8, 1.1, rng()), 2.4] : ['thorn', mix(.7, 1.1, rng()), 2])

  yield
  // boulders the ice left on the moor
  const rocks = []; for (let i = 0; i < 900 && rocks.length < 70; i++) { const x = mix(330, 780, rng()), z = mix(-490, -230, rng()), r = .22 + .75 * rng() ** 2.4; if (!inside(EDGE, x, z) || plain(x, z) < 34 || !clear(x, z, r) || hypot(x - TRIG.x, z - TRIG.z) < 5 || noise(x / 40, z / 40) < .1) continue; rocks.push({ x, z, y: plain(x, z), r, turn: rng() * 6.28 }) }
  // each gateway has a wooden gate standing open, on whichever side leaves the way clearest
  for (const g of gates) {
    if (g.half > 3.2) continue
    const long = min(3.4, g.half * 1.55); let best = -1e9
    for (const f of [1, -1]) for (const t of [1, -1]) { const x = g.x + sin(g.along) * f * (g.half - .08), z = g.z + cos(g.along) * f * (g.half - .08), h = g.along + t * 1.62 * f, ex = x + sin(h) * long, ez = z + cos(h) * long, room = min(read(toTrack, ex, ez), read(toLane, ex, ez), read(toGreen, ex, ez), read(toTrack, (x + ex) / 2, (z + ez) / 2)); if (room > best) { best = room; g.leaf = { x, z, h, long, ex, ez } } }
  }
  // ground worn bare in the gateways
  for (const g of gates) measure(toTrack, [[g.x - .01, g.z], [g.x + .01, g.z]], g.half * .85, 3)

  // ---- What stops a horse. Kept in 12 m squares so only the ones close by are looked at.
  const hash = new Map(), G = 12, put = (o, x0, z0, x1, z1) => { for (let i = floor((x0 - 2) / G); i <= floor((x1 + 2) / G); i++) for (let j = floor((z0 - 2) / G); j <= floor((z1 + 2) / G); j++) { const k = i * 8192 + j; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(o) } }
  const bar = (ax, az, bx, bz, half) => put({ t: 0, ax, az, bx, bz, r: half }, min(ax, bx) - half, min(az, bz) - half, max(ax, bx) + half, max(az, bz) + half)
  for (const w of wallRuns) for (let i = 0; i < w.length - 1; i++) bar(w[i][0], w[i][1], w[i + 1][0], w[i + 1][1], w.kind === 'wall' ? .3 : .55)
  for (const g of gates) if (g.leaf) bar(g.leaf.x, g.leaf.z, g.leaf.ex, g.leaf.ez, .06)
  for (const t of trees) put({ t: 0, ax: t.x, az: t.z, bx: t.x, bz: t.z, r: t.trunk }, t.x, t.z, t.x, t.z)
  for (const p of POSTS) put({ t: 0, ax: p.x, az: p.z, bx: p.x, bz: p.z, r: .1 }, p.x, p.z, p.x, p.z)
  for (const r of rocks) if (r.r > .38) put({ t: 0, ax: r.x, az: r.z, bx: r.x, bz: r.z, r: r.r * .8 }, r.x, r.z, r.x, r.z)
  for (const [x, z] of BALES) put({ t: 0, ax: x, az: z, bx: x, bz: z, r: .62 }, x, z, x, z)
  put({ t: 0, ax: TRIG.x, az: TRIG.z, bx: TRIG.x, bz: TRIG.z, r: .3 }, TRIG.x, TRIG.z, TRIG.x, TRIG.z)
  for (const b of BARNS) put({ t: 1, x: b.x, z: b.z, c: cos(b.heading), s: sin(b.heading), a: b.l / 2 + .1, b: b.w / 2 + .1 }, b.x - b.l, b.z - b.l, b.x + b.l, b.z + b.l)
  for (let i = 0; i < river.length - 1; i++) bar(river[i][0], river[i][1], river[i + 1][0], river[i + 1][1], RIVER.half - 1.2)
  for (const b of [HUMP, PLANKS]) { const c = cos(b.heading), s = sin(b.heading), a = b.long / 2; for (const v of [-1, 1]) { const o = v * (b.wide / 2 + .12); bar(b.x + c * o - s * a, b.z - s * o - c * a, b.x + c * o + s * a, b.z - s * o + c * a, .12) } }
  bar(143.4, 334, 151.6, 334, .1) // the gate on the village bridge is shut
  const blocks = (x, z, r = .5, out) => {
    let px = x, pz = z, hit = false
    for (let turn = 0; turn < 4; turn++) {
      let again = false
      const cell = hash.get(floor(px / G) * 8192 + floor(pz / G))
      if (cell) for (const o of cell) {
        if (o.t === 0) {
          const dx = o.bx - o.ax, dz = o.bz - o.az, l = dx * dx + dz * dz, t = l ? min(1, max(0, ((px - o.ax) * dx + (pz - o.az) * dz) / l)) : 0; let ex = px - o.ax - dx * t, ez = pz - o.az - dz * t; const R = o.r + r, d2 = ex * ex + ez * ez
          if (d2 < R * R) { let d = sqrt(d2), push = R - d + .002; if (d < 1e-4) { ex = dz || 1; ez = -dx; d = hypot(ex, ez); push = R + .002 } px += ex / d * push; pz += ez / d * push; again = hit = true }
        } else {
          const dx = px - o.x, dz = pz - o.z; let u = dx * o.s + dz * o.c, v = dx * o.c - dz * o.s; const a = o.a + r, b = o.b + r
          if (abs(u) < a && abs(v) < b) { if (a - abs(u) < b - abs(v)) u = u < 0 ? -a - .002 : a + .002; else v = v < 0 ? -b - .002 : b + .002; px = o.x + u * o.s + v * o.c; pz = o.z + u * o.c - v * o.s; again = hit = true }
        }
      }
      if (!inside(EDGE, px, pz)) { // off the edge of the ride: back to the nearest place on it
        let best = 1e9, bx = px, bz = pz; for (let i = 0; i < EDGE.length; i++) { const a = EDGE[i], b = EDGE[(i + 1) % EDGE.length], q = near([px, pz], a[0], a[1], b[0], b[1]), d = hypot(q[0] - px, q[1] - pz); if (d < best) { best = d; bx = q[0]; bz = q[1] } }
        const cx = 300 - bx, cz = -60 - bz, l = hypot(cx, cz); px = bx + cx / l * (r + .4); pz = bz + cz / l * (r + .4); again = hit = true
      }
      if (!again) break
    }
    if (hit && out) { out.x = px; out.z = pz }
    return hit
  }
  return { H, M, CELL, toTrack, toLane, toWater, toGreen, read, plain, ground, surface, blocks, heather, lane, tracks, beck, river, wallRuns, gates, trees, rocks, decks, jumps: JUMPS, places: PLACES, posts: POSTS }
}
