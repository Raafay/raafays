// More roadside things that any of the motorways can use, to go with landmarks-common.js: cooling towers, tall stacks, parked cars and lorries, tall yard lamps,
// wind turbines, tower blocks, glasshouses, cranes, sheep, and the pieces that services are made of.
//
// shapes(Build, only)  ready-made shapes in metres, standing on y = 0. Turn 0 faces a rider who is coming towards it.
// pieces               things drawn straight into a site() from landmarks-common.js: halls, canopies, churches, sheds, car parks.
// lakes(K, list)       water beside the road, from strips measured off the map.
import { C, S, P, RIB, DAY, PANES, GREY, STEEL, CONCRETE, WHITE, DARK, KERB, TAR } from './landmarks-common.js'
export const GLOW = 1 // a lamp that glows after dark wherever it stands, even where the road itself has no lights
const { PI, sin, cos, hypot, abs, min, max, floor, ceil, round, atan2 } = Math, TAU = 2 * PI
export const RED = [1, .03, .015], SODIUM = [1, .62, .26], COOL = [.80, .90, 1], WARM = [1, .80, .52]
const GLASSY = [.16, .17, .175], ROOF = [.105, .105, .11], BRICK = [.165, .078, .050], STONE = [.200, .175, .135], SOOT = [.085, .076, .064]

const plate = (b, x0, y0, x1, y1, z, col, m = P) => b.quad([[x0, y1, z], [x1, y1, z], [x1, y0, z], [x0, y0, z]], [0, 0, -1], col, m)
// A box with only the sides that can be seen: n near, f far, l, r, t top.
function crate(b, x0, y0, z0, x1, y1, z1, col, m = P, sides = 'nflrt') {
  if (sides.includes('n')) b.quad([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], [0, 0, -1], col, m); if (sides.includes('f')) b.quad([[x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1]], [0, 0, 1], col, m)
  if (sides.includes('l')) b.quad([[x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1]], [-1, 0, 0], col, m); if (sides.includes('r')) b.quad([[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], [1, 0, 0], col, m)
  if (sides.includes('t')) b.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], col, m); return b
}
const turned = (b, rings, col, m = P, n = 12, x = 0, z = 0) => { for (let i = 0; i < rings.length - 1; i++) b.tube(x, rings[i][0], rings[i + 1][0], z, rings[i][1], rings[i + 1][1], rings[i][2] || col, m, n); return b }
const lid = (b, y, r, col, m = P, n = 12, x = 0, z = 0) => { for (let i = 1; i < n - 1; i += 2) { const at = k => [x + cos(k / n * TAU) * r, y, z + sin(k / n * TAU) * r]; b.quad([at(0), at(i), at(i + 1), at(min(i + 2, n))], [0, 1, 0], col, m) } return b }
const lamps = (b, y, r, n = 4, w = .9) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + .4; crate(b, sin(a) * r - w / 2, y, cos(a) * r - w / 2, sin(a) * r + w / 2, y + w, cos(a) * r + w / 2, RED, GLOW) } return b }

const PAINTS = [[.42, .42, .42], [.03, .03, .035], [.20, .21, .22], [.34, .02, .02], [.02, .05, .19], [.50, .50, .48], [.09, .10, .11], [.05, .10, .06]]
const MAKE = {
  // ---------- power ----------
  cooling: [24, b => { // 114 m to the rim, like the ones at Drax and Ferrybridge
    const G = [.395, .385, .355]; turned(b, [[0, 41, [.035, .035, .035]], [9, 40.5]], G, P, 20); turned(b, [[7.5, 45.6], [20, 41.2], [38, 35.6], [58, 30.6], [78, 27.8], [94, 27.2], [107, 28.2], [114, 29.2]], G, C, 20)
    turned(b, [[108, 27.6], [114, 29]], [.10, .10, .095], P, 20); lid(b, 108.4, 28, [.06, .06, .06], P, 20); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, c = (i + 1) / 20 * TAU; b.beam([cos(a) * 47, 0, sin(a) * 47], [cos((a + c) / 2) * 45, 8, sin((a + c) / 2) * 45], 1.1, G, C) }
  }],
  stack: [10, b => { // a plain round chimney 100 m tall, for stretching: sy is its height in hundreds of metres
    const G = [.40, .39, .365]; turned(b, [[0, 3.5], [40, 2.9], [80, 2.5], [93, 2.4], [93, 2.55, [.12, .115, .11]], [100, 2.55]], G, P, 14); lid(b, 99.6, 2.4, [.03, .03, .03], P, 14); lamps(b, 96.5, 2.7); lamps(b, 55, 2.9)
  }],
  turbine: [64, b => { const W = [.42, .43, .44]; turned(b, [[0, 2.1], [40, 1.65], [79, 1.15]], W, P, 10); crate(b, -1.7, 78.2, -3.4, 1.7, 81.8, 6.2, W, P, 'nflrt'); crate(b, -.35, 81.8, 3.6, .35, 82.6, 4.3, RED, GLOW, 'nlrt') }],
  blades: [64, b => { const W = [.42, .43, .44]; for (let i = 0; i < 3; i++) { const a = i * TAU / 3, c = cos(a), s = sin(a), at = (r, w, z = -4) => [c * r - s * w, s * r + c * w, z]; b.quad([at(1.4, -1.1), at(9, -1.9), at(9, 1.5), at(1.4, 1.1)], [0, 0, -1], W, .35).quad([at(9, -1.9), at(41, -.28), at(41, .18), at(9, 1.5)], [0, 0, -1], W, .35) } b.quad([[-1.3, 1.3, -4.4], [1.3, 1.3, -4.4], [1.3, -1.3, -4.4], [-1.3, -1.3, -4.4]], [0, 0, -1], W, P) }],
  beacon: [40, b => crate(b, -.5, -.5, -.5, .5, .5, .5, RED, GLOW)], // a red warning light, for far-off things: use it with star
  glint: [60, b => crate(b, -.5, -.5, -.5, .5, .5, .5, [.9, .62, .36], GLOW)], // a far-off yellowish light
  // ---------- masts ----------
  lattice: [6, b => { const STEEL = [.215, .225, .235], S = P // a big square steel tower for microwave links: 60 m, dishes and horns on two decks
    const W = y => y < 34 ? 6.2 - y * .118 : 2.2, L = [0, 7, 13.5, 19.5, 25, 30, 34, 38.5, 43, 47.5, 52, 56]; for (let i = 0; i < L.length - 1; i++) { const y = L[i], u = L[i + 1], w = W(y), v = W(u); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam([x * w, y, z * w], [x * v, u, z * v], .42, STEEL, S)
      for (const k of [-1, 1]) { b.beam([-w, y, k * w], [v, u, k * v], .20, STEEL, S).beam([w, y, k * w], [-v, u, k * v], .20, STEEL, S).beam([k * w, y, -w], [k * v, u, v], .20, STEEL, S).beam([k * w, y, w], [k * v, u, -v], .20, STEEL, S) } if (i && i < 7 || i > 7) for (const k of [-1, 1]) b.beam([-w, y, k * w], [w, y, k * w], .18, STEEL, S) }
    for (const y of [36.5, 46.5]) crate(b, -3.5, y, -3.5, 3.5, y + .35, 3.5, [.30, .31, .31], P); const D = [.60, .61, .60], dish = (x, y, z, r, f) => { const n = 8, q = Array.from({ length: n }, (_, i) => [x + cos(i / n * TAU) * r, y + sin(i / n * TAU) * r, z]); b.quad([q[0], q[1], q[2], q[3]], [0, 0, f], D).quad([q[0], q[3], q[4], q[7]], [0, 0, f], D).quad([q[4], q[5], q[6], q[7]], [0, 0, f], D) }
    dish(-1.4, 39.3, -3.3, 1.9, -1); dish(2.1, 38.4, -3.2, 1.2, -1); dish(1.2, 49.6, -3.0, 1.5, -1); dish(-1.6, 49, -3.0, 1.1, -1); dish(.4, 42.6, -2.6, 1.1, -1); dish(-1, 39.4, 3.3, 1.8, 1); dish(1.6, 49.4, 3, 1.4, 1); for (const [z, y] of [[-1.5, 38], [1.6, 38.2], [-1.2, 48.2]]) for (const k of [-1, 1]) crate(b, k * 3.4 - .5, y, z - 1, k * 3.4 + .5, y + 2.6, z + 1, D)
    b.beam([0, 56, 0], [0, 61, 0], .2, STEEL, S); lamps(b, 55.8, 1.9, 4, .55); lamps(b, 33.6, 2.6, 4, .5)
  }],
  gridtower: [40, b => { // a lighter pylon than the one in landmarks-common.js, for roads with a great many: same 44 m, same wires
    const G = [.30, .315, .32], W = y => y < 25 ? 3.2 - y * .09 : .95 - (y - 25) * .034, L = [0, 9, 17, 25, 33.5, 44]; for (let i = 0; i < 5; i++) { const y = L[i], u = L[i + 1], a = W(y), c = W(u), t = i < 3 ? .34 : .24; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam([x * a, y, z * a], [x * c, u, z * c], t, G, P); b.beam([-a, y, -a], [c, u, -c], .16, G, P).beam([a, y, -a], [-c, u, -c], .16, G, P); if (i < 4) b.beam([-a, y, a], [-c, u, -c], .16, G, P).beam([a, y, a], [c, u, -c], .16, G, P) }
    for (const [y, r] of [[27, 7.2], [33.5, 8.7], [40, 6.2]]) for (const k of [-1, 1]) b.beam([k * W(y), y + .2, 0], [k * r, y + .2, 0], .24, G, P).beam([k * W(y + 2), y + 2.3, 0], [k * r, y + .3, 0], .16, G, P)
  }],
  // ---------- town ----------
  flats: [30, b => { // a tower block of the 1960s: 24 m square, 60 m high, lit windows after dark
    const W = [.34, .335, .315]; for (const [p, q, n] of [[[-12, -12], [12, -12], [0, 0, -1]], [[12, -12], [12, 12], [1, 0, 0]], [[12, 12], [-12, 12], [0, 0, 1]], [[-12, 12], [-12, -12], [-1, 0, 0]]]) b.quad([[p[0], 60, p[1]], [q[0], 60, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]], n, W, PANES, [[0, 60], [24, 60], [24, 0], [0, 0]])
    b.quad([[-12, 60, 12], [12, 60, 12], [12, 60, -12], [-12, 60, -12]], [0, 1, 0], ROOF); crate(b, -4, 60, -4, 4, 63.5, 4, [.22, .22, .215]); crate(b, -.4, 63.5, -.4, .4, 64.3, .4, RED, GLOW)
  }],
  brickstack: [8, b => { // a cotton mill's round brick chimney, 60 m
    const B = [.200, .085, .052]; turned(b, [[0, 3.4], [30, 2.6], [54, 2.0]], B, P, 14); turned(b, [[54, 2.5], [55.2, 2.75], [57.6, 2.6], [58, 2.1], [60, 1.95]], [.150, .066, .043], P, 14); lid(b, 59.8, 1.9, [.02, .02, .02], P, 14)
  }],
  // ---------- churches ----------
  spirechurch: [12, b => { // a stone church 40 m long with a west tower and a tall spire, 50 m in all
    const W = [.19, .165, .130], R = [.075, .078, .085]; crate(b, -4.5, 0, -12, 4.5, 8, 20, W, P, 'nflr'); b.quad([[-5, 8, -12], [0, 14, -12], [0, 14, 20], [-5, 8, 20]], [-.77, .64, 0], R).quad([[0, 14, -12], [5, 8, -12], [5, 8, 20], [0, 14, 20]], [.77, .64, 0], R).quad([[5, 8, 20], [0, 14, 20], [0, 14, 20], [-5, 8, 20]], [0, 0, 1], W); for (const k of [-1, 1]) { crate(b, k * 6.5 - 2, 0, -10, k * 6.5 + 2, 4.6, 14, W); }
    crate(b, -3.4, 0, -19, 3.4, 22, -12, W); for (const [x, z] of [[-3.4, -19], [3.4, -19], [3.4, -12], [-3.4, -12]]) b.tube(x, 20, 26, z, .55, .05, W, P, 4); b.tube(0, 22, 50, -15.5, 3.3, .08, [.165, .145, .115], P, 8); for (const f of [-1, 1]) plate(b, -.8, 15.5, .8, 19.5, f < 0 ? -19.03 : -19.03, [.03, .03, .03])
  }],
  towerchurch: [12, b => { // the same with a square battlemented tower, 23 m high
    const W = [.20, .175, .138], R = [.075, .078, .085]; crate(b, -4.5, 0, -11, 4.5, 7.5, 20, W, P, 'nflr'); b.quad([[-5, 7.5, -11], [0, 12.5, -11], [0, 12.5, 20], [-5, 7.5, 20]], [-.7, .7, 0], R).quad([[0, 12.5, -11], [5, 7.5, -11], [5, 7.5, 20], [0, 12.5, 20]], [.7, .7, 0], R).quad([[5, 7.5, 20], [0, 12.5, 20], [0, 12.5, 20], [-5, 7.5, 20]], [0, 0, 1], W); for (const k of [-1, 1]) crate(b, k * 6.5 - 2, 0, -9, k * 6.5 + 2, 4.4, 14, W)
    crate(b, -3.7, 0, -18, 3.7, 21, -11, W); for (const x of [-3.7, -1.5, .7, 2.9]) for (const z of [-18, -11.7]) crate(b, x, 21, z, x + .9, 22.2, z + .7, W, P, 'nflrt'); for (const [x, z] of [[-3.4, -17.7], [3.4, -17.7], [3.4, -11.3], [-3.4, -11.3]]) b.tube(x, 21, 25, z, .45, .04, W, P, 4); plate(b, -.8, 14.5, .8, 18.5, -18.03, [.03, .03, .03])
  }],
  // ---------- yards and car parks ----------
  docks: [40, b => { // forty metres of loading bays: ten shutters under a lamp each, with trailers backed up to six of them
    for (let i = 0; i < 10; i++) { const x = (i - 4.5) * 4; plate(b, x - 1.5, 1.1, x + 1.5, 4.4, -.06, [.14, .145, .15]); crate(b, x - 1.8, 4.6, -.7, x + 1.8, 4.8, 0, [.20, .205, .21], P, 'nt'); b.quad([[x - .4, 5.2, -.35], [x + .4, 5.2, -.35], [x + .4, 5.0, -.35], [x - .4, 5.0, -.35]], [0, -.3, -1], COOL, GLOW); if ([1, 2, 4, 6, 7, 9].includes(i)) { const q = [[.52, .52, .50], [.03, .08, .20], [.44, .43, .40], [.30, .03, .03], [.50, .50, .49], [.12, .20, .14]][i % 6]; crate(b, x - 1.25, 1.1, -13.9, x + 1.25, 4.05, -.8, q, P, 'nlrt'); crate(b, x - 1.1, .15, -12.6, x + 1.1, 1.1, -9.6, [.02, .02, .022], P, 'nlr') } }
  }],
  cars: [60, b => { for (let i = 0; i < 12; i++) { const x = (i - 5.5) * 2.55, q = PAINTS[(i * 5 + 3) % 8], z = (i * 7 % 5) * .06; if (i === 4 || i === 9) continue; crate(b, x - .86, .28, z - 2.1, x + .86, .84, z + 2.1, q); crate(b, x - .74, .84, z - 1.05, x + .74, 1.42, z + 1.25, [.035, .04, .045], S, 'nflr'); b.quad([[x - .74, 1.42, z + 1.25], [x + .74, 1.42, z + 1.25], [x + .74, 1.42, z - 1.05], [x - .74, 1.42, z - 1.05]], [0, 1, 0], q) } }], // a row of twelve bays, noses towards us
  lorries: [50, b => { const T = [[.55, .55, .53], [.02, .07, .22], [.50, .49, .45], [.36, .02, .02], [.10, .20, .13], [.56, .56, .55]]; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 3.9, q = T[i]; if (i === 3) continue; crate(b, x - 1.27, 1.05, -4.6, x + 1.27, 4.0, 9, q); crate(b, x - 1.22, .55, -7.4, x + 1.22, 3.7, -5.1, T[(i + 2) % 6]); plate(b, x - 1.05, 2.05, x + 1.05, 3.0, -7.42, [.03, .035, .04], S); crate(b, x - 1.15, .1, -7, x + 1.15, 1.05, 8.6, [.02, .02, .022], P, 'nflr') } }],
  yardlamp: [60, b => { b.tube(0, 0, 14, 0, .16, .09, STEEL, S, 6); for (const [x, z] of [[-1, 0], [1, 0]]) { b.beam([0, 13.9, 0], [x * 1.1, 14.1, z], .08, STEEL, S); crate(b, x * 1.35 - .35, 13.98, -.2, x * 1.35 + .35, 14.12, .2, [.3, .31, .32], S); b.quad([[x * 1.35 - .33, 13.96, -.19], [x * 1.35 + .33, 13.96, -.19], [x * 1.35 + .33, 13.96, .19], [x * 1.35 - .33, 13.96, .19]], [0, -1, 0], COOL, GLOW) } }],
  boxes: [24, b => { const Q = [[.32, .03, .02], [.03, .10, .25], [.36, .16, .03], [.05, .18, .11], [.30, .30, .29], [.22, .05, .10]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - i % 2; j++) crate(b, (i - 2) * 2.6, j * 2.6, -6.1, (i - 2) * 2.6 + 2.44, j * 2.6 + 2.56, 6.1, Q[(i * 2 + j * 3 + 1) % 6], RIB) }], // a stack of shipping containers
  // ---------- farms ----------
  sheep: [160, b => { const W = [.44, .42, .36]; crate(b, -.24, .42, -.52, .24, .72, .50, W); crate(b, -.16, .72, -.44, .16, .86, .42, W, P, 'nflrt'); crate(b, -.17, .30, -.44, .17, .42, .42, [.26, .245, .21], P, 'nflr'); crate(b, -.09, .56, -.80, .09, .84, -.50, [.05, .045, .04], P, 'nlrt'); for (const [x, z] of [[-.12, -.34], [.12, .32]]) crate(b, x - .05, 0, z - .05, x + .05, .32, z + .05, [.06, .055, .05], P, 'nlr') }],
  glasshouse: [30, b => { const G = [.34, .40, .38]; for (let i = 0; i < 4; i++) { const x = (i - 2) * 8; b.quad([[x, 4, -20], [x + 4, 6.2, -20], [x + 4, 6.2, 20], [x, 4, 20]], [-.48, .87, 0], G, S).quad([[x + 4, 6.2, -20], [x + 8, 4, -20], [x + 8, 4, 20], [x + 4, 6.2, 20]], [.48, .87, 0], G, S).quad([[x, 4, -20], [x + 4, 6.2, -20], [x + 4, 6.2, -20], [x + 8, 4, -20]], [0, 0, -1], G, S) } crate(b, -16, 0, -20, 16, 4, 20, G, S, 'nflr') }], // 32 m by 40 m, for repeating
  // ---------- docks ----------
  dockcrane: [6, b => { const G = [.05, .13, .22], Y = [.52, .36, .04]; for (const [x, z] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) b.beam([x, 0, z], [x * .75, 9, z * .75], .7, G, P); crate(b, -3.6, 9, -3.6, 3.6, 10, 3.6, G); b.tube(0, 10, 17, 0, 1.6, 1.4, G, P, 8); crate(b, -2.4, 17, -3, 2.4, 21, 5.5, Y); b.beam([-1, 20, -2.5], [-.4, 43, -24], .55, Y, P).beam([1, 20, -2.5], [.4, 43, -24], .55, Y, P).beam([0, 21, 3], [0, 28, 2], .5, Y, P).beam([0, 28, 2], [0, 43, -24], .16, DARK, P).beam([0, 43, -24], [0, 14, -24], .10, DARK, P); for (let i = 1; i < 6; i++) { const t = i / 6; b.beam([-1 + .6 * t, 20 + 23 * t, -2.5 - 21.5 * t], [1 - .6 * t, 20 + 23 * t, -2.5 - 21.5 * t], .25, Y, P) } crate(b, -.4, 43, -24.4, .4, 43.8, -23.6, RED, GLOW) }],
}
export function shapes(Build, only) { const o = {}; for (const [k, [most, draw]] of Object.entries(MAKE)) if (!only || only[k]) { const b = new Build(); draw(b); o[k] = b.done(only ? min(most, only[k]) : most) } return o }

// ---------- pieces for a site ----------
// T is what site() gives back. Its own metres are [right, up, ahead].
export const pieces = {
  // Follows a line of stations [across, top, bottom] and gives it thickness between two distances ahead: arches, decks, beams.
  band(T, pts, z0, z1, col, m = P, sides = 'tbnf') {
    const at = z => typeof z === 'function' ? z : () => z, a = at(z0), b = at(z1)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, t0, b0] = pts[i], [x1, t1, b1] = pts[i + 1], dx = x1 - x0, nt = [-(t1 - t0), dx], nb = [b1 - b0, -dx], l = hypot(...nt) || 1, k = hypot(...nb) || 1
      if (sides.includes('t')) T.face([[x0, t0, b(x0)], [x1, t1, b(x1)], [x1, t1, a(x1)], [x0, t0, a(x0)]], [nt[0] / l, nt[1] / l, 0], col, m); if (sides.includes('b')) T.face([[x0, b0, a(x0)], [x1, b1, a(x1)], [x1, b1, b(x1)], [x0, b0, b(x0)]], [nb[0] / k, nb[1] / k, 0], col, m)
      if (sides.includes('n')) T.face([[x0, t0, a(x0)], [x1, t1, a(x1)], [x1, b1, a(x1)], [x0, b0, a(x0)]], [0, 0, -1], col, m); if (sides.includes('f')) T.face([[x1, t1, b(x1)], [x0, t0, b(x0)], [x0, b0, b(x0)], [x1, b1, b(x1)]], [0, 0, 1], col, m)
    } return T
  },
  // An open railing along the same kind of line: tops of the deck as [across, height], at one distance ahead.
  railing(T, pts, z, h, col, m = S, step = 3, rails = [1, .55]) {
    for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; for (const r of rails) for (const f of [-1, 1]) T.face([[x0, y0 + h * r, z + f * .03], [x1, y1 + h * r, z + f * .03], [x1, y1 + h * r - .09, z + f * .03], [x0, y0 + h * r - .09, z + f * .03]], [0, .3, f], col, m)
      const n = max(1, round((x1 - x0) / step)); for (let k = 0; k < n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; T.face([[x, y + h, z - .03], [x + .09, y + h, z - .03], [x + .09, y, z - .03], [x, y, z - .03]], [0, 0, -1], col, m) } } return T
  },
  // A distribution shed, its middle at 0, 0 and its long side running ahead. bands: colours from the ground up. Long walls are cut in pieces so that they stay straight beside a bend.
  bigshed(T, L, W, h, o = {}) {
    const B = o.bands || [[.36, .375, .385], [.46, .475, .48], [.56, .57, .57]], n = max(1, ceil(L / 90)), roof = o.roof || [.30, .31, .315]; B.forEach((c, i) => { const y0 = h * i / B.length, y1 = h * (i + 1) / B.length; for (let k = 0; k < n; k++) T.box(-W / 2, y0, -L / 2 + L * k / n, W / 2, y1, -L / 2 + L * (k + 1) / n, c, RIB, k ? k === n - 1 ? 'lrf' : 'lr' : n === 1 ? 'lrnf' : 'lrn') })
    for (let k = 0; k < n; k++) T.box(-W / 2, h - .1, -L / 2 + L * k / n, W / 2, h, -L / 2 + L * (k + 1) / n, roof, P, 't'); return T
  },
  // A glass-fronted hall for a services: brick or panel walls, lit glass on the side that faces -x (or +x with flip), and a thick flat roof that sails over it.
  hall(T, x0, z0, x1, z1, h, o = {}) { const w = o.wall || [.30, .29, .27], f = o.fascia || [.50, .50, .48]; T.box(x0, 0, z0, x1, h, z1, w, P, o.flip ? 'nfl' : 'nfr'); T.box(o.flip ? x1 - .1 : x0, 0, z0, o.flip ? x1 : x0 + .1, h, z1, GLASSY, PANES, o.flip ? 'r' : 'l'); T.box(x0 - (o.flip ? .6 : 2.4), h, z0 - .8, x1 + (o.flip ? 2.4 : .6), h + 1.1, z1 + .8, f, P); return T },
  // A house or barn: walls with a pitched roof, its ridge running ahead.
  house(T, x0, z0, x1, z1, h, rise, wall, roof, o = {}) {
    T.box(x0, 0, z0, x1, h, z1, wall, o.windows ? PANES : P, 'lr'); T.box(x0, 0, z0, x1, h, z1, wall, P, 'nf'); T.gable(x0 - .25, z0 - .2, x1 + .25, z1 + .2, h, rise, roof, wall)
    for (const [x, z] of o.stacks || []) T.box(x - .45, h + rise * .6, z - .4, x + .45, h + rise + 1.3, z + .4, wall); return T
  }
}

// ---------- water ----------
// list: { h: how high the water stands above the sea, r: rows of [how far along the road, where it starts across, where it ends] }, one row every so many metres.
export function lakes(K, list, step, col = [.23, .26, .28]) {
  for (const w of list) { const by = new Map(); for (const [s, a, b] of w.r) { if (!by.has(s)) by.set(s, []); by.get(s).push([a, b]) }
    for (const [s, runs] of by) for (const [a, b] of runs) { const next = (by.get(s + step) || []).find(([c, d]) => d > a - 25 && c < b + 25), prev = (by.get(s - step) || []).some(([c, d]) => d > a - 25 && c < b + 25), y = q => w.h + .35 - K.height(q); if (next) K.flat(K.LONG, [[a, y(s), s], [next[0], y(s + step), s + step], [next[1], y(s + step), s + step], [b, y(s), s]], [0, 1, 0], col, S); if (!next || !prev) { const e = next ? s - step * .5 : s + step * .5, m = (a + b) / 2, k = (b - a) * .25; K.flat(K.LONG, [[a, y(s), s], [m - k, y(e), e], [m + k, y(e), e], [b, y(s), s]], [0, 1, 0], col, S) } } }
}
