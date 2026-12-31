// Roadside things that any of the roads can use, and the tools for fitting one-off things to a real road.
//
// shapes(Build)  ready-made shapes, all in metres, standing on y = 0. Unless it says otherwise a shape faces a rider who is coming towards it:
//                its front looks back down the road when turn is 0. Turn it by PI for the other carriageway, by PI / 2 or -PI / 2 for a street across.
// plan(road)     works out positions: metres east and north into metres along and across, the height of the ground, buildings with square corners
//                of their own that don't bend with the road, and paint, kerbs and walls gathered into stretches so that each stretch is one thing to draw.
const STEP = 16, SPARE = 40, RIGHT = 5.475, { PI, sin, cos, hypot, abs, min, max, floor, ceil, round, atan2 } = Math
const clamp = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)
// What a surface is made of (the last number of a colour): concrete, steel, plain, lamp that glows after dark, ribbed boards, lamp that glows by day too, rows of windows, brickwork, clipped leaves.
export const C = 0, S = .15, P = .5, NIGHT = .65, RIB = .75, DAY = .85, PANES = .9, BRICKS = .58, LEAF = .445
export const PAINT = [.46, .47, .46], TAR = [.058, .058, .060], KERB = [.23, .225, .21], DARK = [.022, .023, .025], POST = [.085, .09, .095], GREY = [.30, .31, .32], STEEL = [.42, .44, .45], CONCRETE = [.36, .355, .335], WHITE = [.62, .62, .60]

// ---------- ready-made shapes ----------
const plate = (b, x0, y0, x1, y1, z, col, m = P) => b.quad([[x0, y1, z], [x1, y1, z], [x1, y0, z], [x0, y0, z]], [0, 0, -1], col, m)
const round_ = (b, x, y, z, r, col, m) => { const v = Array.from({ length: 8 }, (_, i) => [x + sin((i + .5) / 4 * PI) * r, y + cos((i + .5) / 4 * PI) * r, z]); for (const [i, j, k] of [[1, 2, 3], [3, 4, 5], [5, 6, 7]]) b.quad([v[0], v[i], v[j], v[k]], [0, 0, -1], col, m) }
const HEADS = [2.95, 5.6] // how high the middle lamp is, on an ordinary post and on top of a tall one
function head(b, y) { // three dark lamps in a black box on a white-edged board
  b.box(-.17, y - .56, -.10, .17, y + .56, .12, DARK); plate(b, -.44, y - .78, .44, y + .78, .0, DARK); for (const [x0, y0, x1, y1] of [[-.44, .73, .44, .78], [-.44, -.78, .44, -.73], [-.44, -.73, -.39, .73], [.39, -.73, .44, .73]]) plate(b, x0, y + y0, x1, y + y1, -.006, WHITE)
  for (const [i, off] of [[1, [.10, .012, .010]], [0, [.10, .055, .008]], [-1, [.008, .06, .025]]]) { const h = y + i * .35; round_(b, 0, h, -.104, .145, off, P); b.quad([[-.16, h + .15, -.10], [.16, h + .15, -.10], [.13, h + .16, -.30], [-.13, h + .16, -.30]], [0, 1, 0], DARK, P); for (const s of [-1, 1]) b.quad([[s * .16, h + .15, -.10], [s * .13, h + .16, -.30], [s * .16, h - .04, -.10], [s * .16, h - .04, -.10]], [s, 0, 0], DARK, P) }
}
const lit = (heads, i, col) => b => { for (const y of heads) round_(b, 0, y + i * .35, -.115, .145, col, DAY) }, RED = [1, .03, .015], GREEN = [.02, 1, .30], AMBER = [1, .42, .02]
const MAKE = { // how many of each can be in view at once, then how it is made
  signal: [60, b => { b.tube(0, 0, 3.62, .16, .057, .057, POST, P, 6); head(b, HEADS[0]); b.box(-.10, .95, .02, .10, 1.28, .11, [.45, .33, .03]) }],
  signaltall: [40, b => { b.tube(0, 0, 6.3, .16, .075, .06, POST, P, 6); for (const y of HEADS) head(b, y) }],
  redlamp: [60, lit([HEADS[0]], 1, RED)], greenlamp: [60, lit([HEADS[0]], -1, GREEN)], amberlamp: [60, lit([HEADS[0]], 0, AMBER)],
  redlamps: [40, lit(HEADS, 1, RED)], greenlamps: [40, lit(HEADS, -1, GREEN)], amberlamps: [40, lit(HEADS, 0, AMBER)],
  bollard: [40, b => { b.box(-.16, 0, -.11, .16, 1.05, .11, [.60, .58, .50]); round_(b, 0, .74, -.118, .135, [.02, .10, .42], P); b.quad([[-.075, .80, -.124], [-.045, .83, -.124], [.075, .69, -.124], [.045, .66, -.124]], [0, 0, -1], WHITE, P); b.box(-.18, 0, -.13, .18, .10, .13, DARK) }],
  rail: [120, b => { for (const y of [.14, 1.0]) b.box(-.025, y, 0, .025, y + .05, 6, GREY, S); for (let z = 0; z <= 6; z += 2) b.box(-.03, 0, z - .03, .03, 1.02, z + .03, GREY, S); for (let z = .16; z < 6; z += .16) b.quad([[0, 1, z - .012], [0, 1, z + .012], [0, .16, z + .012], [0, .16, z - .012]], [-1, 0, 0], GREY, S) }],
  fence: [90, b => { const G = [.045, .055, .05]; for (const y of [.25, 1.86]) b.box(-.025, y, 0, .025, y + .06, 12, G); for (let z = 0; z < 12; z += 3) b.box(-.04, 0, z - .04, .04, 1.95, z + .04, G); for (let z = .15; z < 12; z += .15) b.quad([[0, 1.9, z - .02], [0, 1.9, z + .02], [0, .25, z + .02], [0, .25, z - .02]], [-1, 0, 0], G, P) }],
  busflag: [30, b => { b.tube(0, 0, 3.1, 0, .05, .05, [.40, .40, .39], P, 6); b.box(-.52, 2.35, -.02, -.05, 2.95, .02, [.62, .02, .02]); b.box(-.50, 2.46, -.026, -.07, 2.84, .026, WHITE); b.box(-.28, 1.0, -.03, .28, 1.75, .03, [.30, .30, .30]) }],
  shelter: [30, b => {
    for (const z of [-2, 0, 2]) { b.box(-.70, 0, z - .04, -.62, 2.35, z + .04, DARK); b.box(.60, 0, z - .04, .66, 2.35, z + .04, DARK) } b.box(-.85, 2.35, -2.2, .85, 2.47, 2.2, [.30, .015, .015]); b.box(-.8, 2.47, -2.1, .8, 2.50, 2.1, DARK); b.quad([[-.7, 2.34, -2.1], [.7, 2.34, -2.1], [.7, 2.34, 2.1], [-.7, 2.34, 2.1]], [0, -1, 0], [.20, .19, .17], NIGHT)
    b.box(-.62, .3, 2.0, .62, 2.1, 2.14, [.09, .16, .20]); plate(b, -.55, .45, .55, 2.0, 1.985, [.20, .30, .34], NIGHT); b.box(-.55, .45, -.9, -.25, .52, 1.5, [.35, .02, .02]); for (const y of [.35, 1.2, 2.1]) b.box(-.68, y, -2, -.64, y + .04, 2, GREY, S)
  }],
  camera: [8, b => { b.tube(0, 0, 2.75, .1, .07, .07, [.35, .35, .34], P, 6); const Y = [.62, .44, .015]; b.box(-.24, 2.55, -.30, .24, 3.35, .42, Y); plate(b, -.20, 3.02, .20, 3.28, -.306, DARK); round_(b, 0, 2.80, -.308, .11, [.03, .03, .035], P); b.box(-.27, 3.35, -.33, .27, 3.40, .45, Y) }],
  phonemast: [12, b => { b.tube(0, 0, 15.2, 0, .24, .15, [.36, .38, .38], P, 8); b.tube(0, 12.6, 15.2, 0, .34, .34, [.42, .43, .42], P, 8); for (let i = 0; i < 3; i++) { const a = i * 2.0944; b.box(sin(a) * .46 - .13, 12.9, cos(a) * .46 - .10, sin(a) * .46 + .13, 14.9, cos(a) * .46 + .10, [.46, .47, .46]) } b.box(-1.6, 0, .8, -.4, 1.5, 1.5, [.10, .16, .11]); b.box(-.2, 0, .8, 1.3, 1.7, 1.5, [.10, .16, .11]) }],
  latticemast: [8, b => { const W = y => 1.3 - y * .021; for (let y = 0; y < 40; y += 4) { const w = W(y), u = W(y + 4); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam([x * w, y, z * w], [x * u, y + 4, z * u], .13, STEEL, S); b.beam([-w, y, -w], [u, y + 4, -u], .08, STEEL, S).beam([w, y, -w], [w * .8, y + 4, u], .08, STEEL, S).beam([w, y, w], [-u, y + 4, u], .08, STEEL, S).beam([-w, y, w], [-u, y + 4, -u], .08, STEEL, S) } for (const [y, r, x] of [[31, .9, -.9], [34.5, 1.1, .8], [37, .7, -.6]]) b.box(x - r, y - r, -1.2, x + r, y + r, -.8, [.50, .51, .50]); b.box(-.3, 40, -.3, .3, 40.7, .3, [.9, .03, .015], NIGHT) }],
  chimney: [6, b => { const G = [.40, .39, .36]; for (const [y0, y1, r0, r1, c] of [[0, 30, 3.3, 2.9, G], [30, 62, 2.9, 2.55, G], [62, 92, 2.55, 2.3, G], [92, 100, 2.3, 2.3, [.16, .15, .15]]]) b.tube(0, y0, y1, 0, r0, r1, c, y0 < 92 ? C : P, 14); for (const y of [60, 97]) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4, r = 2.7; b.box(sin(a) * r - .25, y, cos(a) * r - .25, sin(a) * r + .25, y + .5, cos(a) * r + .25, [.9, .03, .015], NIGHT) } }],
  gasholder: [4, b => { const F = [.40, .165, .105], n = 22, at = i => [sin(i / n * 2 * PI), cos(i / n * 2 * PI)]; for (let i = 0; i < n; i++) { const [x, z] = at(i), [u, w] = at(i + 1); b.beam([x, 0, z], [x, 1, z], .022, F, P); for (const y of [.34, .67, 1]) b.beam([x, y - .008, z], [u, y - .008, w], .017, F, P); b.beam([x, .69, z], [u, .98, w], .006, F, P).beam([u, .69, w], [x, .98, z], .006, F, P) } b.tube(0, 0, .10, 0, .95, .95, [.20, .21, .20], P, 22) }],
  canopy: [10, b => { // petrol station: a lit roof on posts over the pumps, a shop behind and a price board by the road
    const W = [.52, .52, .50], T = [.03, .16, .30]; b.box(-8, 4.7, -12, 8, 5.6, 12, W); for (const [x0, z0, x1, z1] of [[-8.05, -12.05, 8.05, -12], [-8.05, 12, 8.05, 12.05], [-8.05, -12, -8, 12], [8, -12, 8.05, 12]]) b.box(x0, 4.85, z0, x1, 5.35, z1, T); for (const x of [-4.6, 0, 4.6]) b.quad([[x - .7, 4.69, -10.5], [x + .7, 4.69, -10.5], [x + .7, 4.69, 10.5], [x - .7, 4.69, 10.5]], [0, -1, 0], [.62, .64, .62], NIGHT)
    for (const x of [-4, 4]) for (const z of [-7.5, 0, 7.5]) { b.box(x - .15, 0, z - .15, x + .15, 4.7, z + .15, W); b.box(x - .6, 0, z - 2.6, x + .6, .14, z + 2.6, KERB); for (const q of [-1.6, 1.6]) { b.box(x - .28, .14, z + q - .45, x + .28, 1.75, z + q + .45, T); b.box(x - .285, 1.05, z + q - .32, x + .285, 1.5, z + q + .32, [.10, .11, .11]) } }
    b.box(-15.5, 0, -7, -10.5, 3.6, 7, W); b.box(-10.5, .4, -6.4, -10.45, 2.9, 6.4, [.16, .17, .16], NIGHT); b.box(8.6, 0, -13.6, 10.3, 5.2, -13.2, T); for (const y of [1.6, 2.5, 3.4]) { plate(b, 8.8, y, 10.1, y + .6, -13.62, DARK); for (let i = 0; i < 4; i++) plate(b, 8.95 + i * .27, y + .12, 9.12 + i * .27, y + .48, -13.63, [.75, .42, .05], DAY) }
  }],
  water: [40, b => b.quad([[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]], [0, 1, 0], [.25, .28, .30], S)],
  wires: [40, b => { const n = 8, y = t => -4 * t * (1 - t); for (const [z, h] of [[-7, 27], [7, 27], [-8.5, 33.5], [8.5, 33.5], [-6, 40], [6, 40], [0, 44]]) for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, w = .045; b.quad([[a, h + y(a) * 7 + w, z], [c, h + y(c) * 7 + w, z], [c, h + y(c) * 7 - w, z], [a, h + y(a) * 7 - w, z]], [0, 0, 1], [.05, .05, .055], P); b.quad([[a, h + y(a) * 7, z - w], [c, h + y(c) * 7, z - w], [c, h + y(c) * 7, z + w], [a, h + y(a) * 7, z + w]], [0, 1, 0], [.05, .05, .055], P) } }],
  pylon: [14, b => { // cross-arms stick out left and right, wires at 27, 33.5 and 40 m
    const G = [.33, .345, .35], w = y => y < 26 ? 3.2 - y * .0885 : .9 - (y - 26) * .036, L = [0, 6, 11.5, 16.5, 21, 26, 30, 33.5, 37, 40, 44]; for (let i = 0; i < L.length - 1; i++) { const y = L[i], u = L[i + 1], a = w(y), c = w(u); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam([x * a, y, z * a], [x * c, u, z * c], i < 5 ? .30 : .20, G, S); for (const z of [-1, 1]) { b.beam([-a, y, z * a], [c, u, z * c], .13, G, S).beam([a, y, z * a], [-c, u, z * c], .13, G, S); b.beam([z * a, y, -a], [z * c, u, c], .13, G, S) } }
    for (const [y, r] of [[27, 7.2], [33.5, 8.7], [40, 6.2]]) for (const k of [-1, 1]) { b.beam([k * w(y), y + .2, -w(y)], [k * r, y + .2, 0], .17, G, S).beam([k * w(y), y + .2, w(y)], [k * r, y + .2, 0], .17, G, S).beam([k * w(y + 2), y + 2.1, 0], [k * r, y + .3, 0], .15, G, S); b.beam([k * r, y + .2, 0], [k * r, y - 1.6, 0], .12, [.10, .06, .05], P) } }],
}
export function shapes(Build, only) { const o = {}; for (const [k, [most, draw]] of Object.entries(MAKE)) if (!only || only[k]) { const b = new Build(); draw(b); o[k] = b.done(most) } return o }

// ---------- fitting things to a road ----------
// { exact: true } makes ground(), site() and wires() follow slip roads, the dip in a wide middle and another carriageway that is higher or lower than ours, as the game draws them. Without it heights are the plain survey, from our own road.
export function plan(R, { exact = false } = {}) {
  const places = [], w_ = {}, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }, column = (a, s) => { const f = clamp(s / STEP + SPARE, 0, R.count - 1.001), i = floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i) }
  // How much the game lifts whatever stands on the other side of the road at (s, x), because that side is higher or lower than ours.
  const level = (s, x) => { if (!exact || x < RIGHT + 1 || !R.C.h2) return 0; const h = column(R.C.h2, s); return h ? h * smooth(RIGHT + 1, max(RIGHT + column(R.C.gap, s) - 1, RIGHT + 1.5), x) : 0 }
  // Metres east and north of the start line turned into metres along the road and across it: the sums the graphics card does, backwards. near is roughly how many metres along to look.
  function fit(e, n, near, reach = 640) {
    const E = R.E, Q = R.Q, last = R.count - 161, a = near == null ? SPARE : clamp(floor((near - reach) / STEP) + SPARE, SPARE, last), b = near == null ? last : clamp(floor((near + reach) / STEP) + SPARE, SPARE, last)
    let k = a, far = 1e18; for (let i = a; i <= b; i++) { const u = E[i] - e, v = Q[i] - n, d = u * u + v * v; if (d < far) { far = d; k = i } }
    let f = k, i, t, h, bend; const look = () => { i = clamp(floor(f), 1, R.count - 3); t = f - i; h = mix(R.T[i], R.T[i + 1], t); bend = (R.T[i + 1] - R.T[i]) / STEP; return [e - R.spline(E, i + t), n - R.spline(Q, i + t)] }
    for (let go = 0; go < 4; go++) { const [u, v] = look(), x = u * cos(h) - v * sin(h); f = clamp(f + (u * sin(h) + v * cos(h)) / STEP / max(.25, 1 - x * bend), a - 1, b + 1) }
    const [u, v] = look(); let x = u * cos(h) - v * sin(h); const y = x * bend; if (y > .02) x = .85 * Math.atanh(min(.985, y / .85)) / bend // the inside of a tight bend is squeezed when it is drawn, so allow for that
    return { s: (f - SPARE) * STEP, x, h }
  }
  const heading = s => { const f = clamp(s / STEP + SPARE, 0, R.count - 2), i = floor(f); return mix(R.T[i], R.T[i + 1], f - i) }, height = s => R.spline(R.H, clamp(s / STEP + SPARE, 1, R.count - 3)) // compass heading, and metres above the sea
  const spot = (s, x) => { const f = clamp(s / STEP + SPARE, 1, R.count - 3), h = heading(s); return [R.spline(R.E, f) + x * cos(h), R.spline(R.Q, f) - x * sin(h)] } // the other way about
  // The road's cross-section with both edges of the tarmac worked out: L ours, R the far one.
  function cross(s, o = {}) { R.at(s, o); const C = R.C, f = clamp(s / STEP + SPARE, 0, R.count - 1.001), i = floor(f), t = f - i, v = a => a[i] + (a[i + 1] - a[i]) * t, line = RIGHT + o.gap + o.n2 * o.lw; o.L = o.outer; o.R = C.srk[t < .5 ? i : i + 1] && v(C.srx) < v(C.srw) * .5 + .9 ? max(line + o.shoulder2, line + v(C.srx) + v(C.srw) / 2) : line + o.shoulder2; return o }
  // How far the ground stands above or below the road, the way the game draws it.
  const lift = (a, i, t) => { if (t < 4) return mix(-.05, a[i], ease(clamp((t - .5) / 3.5, 0, 1))); const f = min(Math.log2(t) - 2, 6.999), j = floor(f), k = f - j; return mix(a[i + j], a[i + j + 1], ease(k) * .5 + k * .5) }
  function ground(s, x, w = cross(s, w_)) {
    if (x >= w.L && x <= w.R) { if (!exact || w.gap <= 8 || x <= RIGHT || x >= RIGHT + w.gap) return 0; const k = clamp((x - RIGHT - 1) / (w.gap - 2), 0, 1), g = column(R.C.gm, s); return (k < .5 ? g * smooth(0, .5, k) : mix(g, column(R.C.h2, s), smooth(.5, 1, k))) - level(s, x) - .04 }
    let y = survey(s, x, w); if (!exact) return y; const C = R.C, left = x < w.L, i = clamp(round(s / STEP) + SPARE, 0, R.count - 1), kind = (left ? C.slk : C.srk)[i]; if (kind) { const c = left ? w.left - column(C.slx, s) : RIGHT + w.gap + w.n2 * w.lw + column(C.srx, s), wide = column(left ? C.slw : C.srw, s) / 2; y = mix(y, column(left ? C.slh : C.srh, s) - .07, 1 - smooth(wide + .6, wide + 5, abs(x - c))) } return y - level(s, x)
  }
  function survey(s, x, w) { const f = clamp(s / STEP + SPARE, 0, R.count - 1.001), i = floor(f), g = x < w.L ? R.C.gl : R.C.gr, t = x < w.L ? w.L - x : x - w.R; return mix(lift(g, i * 8, t), lift(g, i * 8 + 8, t), f - i) }

  // One-off things are gathered into stretches of road, so that each stretch is one thing to draw: LONG for walls and buildings, SHORT for paint and kerbs.
  const LONG = { size: 640, far: 1500, name: 'a', all: new Map() }, SHORT = { size: 256, far: 460, name: 'b', all: new Map() }, stretch = (kind, s) => { const i = floor(s / kind.size); let t = kind.all.get(i); if (!t) kind.all.set(i, t = { end: (i + 1) * kind.size, q: [] }); return t.q }
  // A flat four-cornered piece in the road's own terms: corners are [across, up, along], n is which way it faces, uv is metres along and up for walls with windows.
  const flat = (kind, v, n, col, m = P, uv) => { stretch(kind, (v[0][2] + v[2][2]) / 2).push([v, n, col, m, uv]) }

  // A building, or anything with square corners of its own: made in its own metres [right, up, ahead], then stood on the map at e, n facing a compass heading (radians). Every corner is fitted, so it doesn't bend with the road.
  // o.near: roughly how far along the road | o.size: drawn this many times larger | o.level: height of its foot above the sea (otherwise the ground there) | o.up: added to that | o.deck: stands on the road's own level
  // o.skew: for a bridge that crosses at an angle: how far it is turned from square, so that its legs and side walls still run along the road
  function site(e, n, turn, o = {}) {
    const at = fit(e, n, o.near), base = o.level ?? height(at.s) + (o.deck ? 0 : ground(at.s, at.x) + level(at.s, at.x)) + (o.up || 0), c = cos(turn), q = sin(turn), c2 = cos(turn - (o.skew || 0)), q2 = sin(turn - (o.skew || 0)), big = o.size || 1, into = stretch(o.kind || LONG, at.s), seen = new Map(), hd = heading(at.s)
    const put = v => { const x = v[0] * big, y = v[1] * big, z = v[2] * big, key = round(x * 100) + ',' + round(z * 100); let p = seen.get(key); if (!p) { const f = fit(e + x * c + z * q2, n - x * q + z * c2, at.s, 200); seen.set(key, p = [f.x, height(f.s) + level(f.s, f.x), f.s]) } return [p[0], base + y - p[1], p[2]] }
    const face = (v, [a, b, d], col, m = P, uv) => { const E = a * c2 + d * q, N = -a * q2 + d * c; into.push([v.map(put), [E * cos(hd) - N * sin(hd), b, E * sin(hd) + N * cos(hd)], col, m, uv]); return T }
    const T = {
      at, base, face,
      // which sides to draw: n near (faces back), f far, l, r, t top, b bottom
      box(x0, y0, z0, x1, y1, z1, col, m = P, sides = 'nflrt') {
        const u = m === PANES, W = x1 - x0, H = y1 - y0, D = z1 - z0, t = a => u ? [[0, H], [a, H], [a, 0], [0, 0]] : null
        if (sides.includes('n')) face([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], [0, 0, -1], col, m, t(W)); if (sides.includes('f')) face([[x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1]], [0, 0, 1], col, m, t(W))
        if (sides.includes('l')) face([[x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1]], [-1, 0, 0], col, m, t(D)); if (sides.includes('r')) face([[x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0]], [1, 0, 0], col, m, t(D))
        if (sides.includes('t')) face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], u ? [.12, .12, .125] : col, u ? P : m); if (sides.includes('b')) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], col, u ? P : m); return T
      },
      // walls round an outline of [x, z] corners, clockwise from above; skip leaves some out
      walls(pts, y0, y1, col, m = P, skip = []) { let run = 0; pts.forEach((p, i) => { const r = pts[(i + 1) % pts.length], dx = r[0] - p[0], dz = r[1] - p[1], l = hypot(dx, dz) || 1; if (!skip.includes(i)) face([[p[0], y1, p[1]], [r[0], y1, r[1]], [r[0], y0, r[1]], [p[0], y0, p[1]]], [-dz / l, 0, dx / l], col, m, m === PANES ? [[run, y1 - y0], [run + l, y1 - y0], [run + l, 0], [run, 0]] : null); run += l }); return T },
      // a lid over an outline that has no dents in it
      lid(pts, y, col, m = P) { for (let i = 1; i < pts.length - 1; i += 2) { const a = pts[0], b = pts[i], d = pts[i + 1], e = pts[i + 2] || a; face([[a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [e[0], y, e[1]]], [0, 1, 0], col, m) } return T },
      // a round thing standing up: its radius at the foot and at the top; a0 to a1 is how far round it goes
      tube(x, z, y0, y1, r0, r1, col, m = P, k = 10, a0 = 0, a1 = 2 * PI) { for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * i / k, b = a0 + (a1 - a0) * (i + 1) / k; face([[x + sin(a) * r1, y1, z + cos(a) * r1], [x + sin(b) * r1, y1, z + cos(b) * r1], [x + sin(b) * r0, y0, z + cos(b) * r0], [x + sin(a) * r0, y0, z + cos(a) * r0]], [sin((a + b) / 2), (r0 - r1) / max(.01, y1 - y0) * .7, cos((a + b) / 2)], col, m, m === PANES ? [[a * r0, y1 - y0], [b * r0, y1 - y0], [b * r0, 0], [a * r0, 0]] : null) } return T },
      disc(x, z, y, r, col, m = P, k = 10) { return T.lid(Array.from({ length: k }, (_, i) => [x + sin(i / k * 2 * PI) * r, z + cos(i / k * 2 * PI) * r]), y, col, m) },
      turned(x, z, rings, col, m = P, k = 10) { for (let i = 0; i < rings.length - 1; i++) T.tube(x, z, rings[i][0], rings[i + 1][0], rings[i][1], rings[i + 1][1], col, m, k); return T }, // a dome or a spire: rings of [height, radius] from the bottom up
      bar(a, b, w, col, m = S) { // a square bar between two points
        const d = b.map((v, i) => v - a[i]), l = hypot(...d) || 1, f = d.map(v => v / l), u = abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let r = X(f, u); const k = hypot(...r); r = r.map(v => v / k); const v = X(r, f), g = (p, i, j) => p.map((q, h) => q + r[h] * i * w / 2 + v[h] * j * w / 2)
        for (const [n, i0, j0, i1, j1] of [[r, 1, -1, 1, 1], [r.map(q => -q), -1, 1, -1, -1], [v, 1, 1, -1, 1], [v.map(q => -q), -1, -1, 1, -1]]) face([g(a, i0, j0), g(a, i1, j1), g(b, i1, j1), g(b, i0, j0)], n, col, m); return T
      },
      // a pitched roof over a rectangle, with its ridge running ahead, and the two ends
      gable(x0, z0, x1, z1, y, h, col, end = col) { const m = (x0 + x1) / 2, l = hypot(m - x0, h); face([[x0, y, z0], [m, y + h, z0], [m, y + h, z1], [x0, y, z1]], [-h / l, (m - x0) / l, 0], col); face([[m, y + h, z0], [x1, y, z0], [x1, y, z1], [m, y + h, z1]], [h / l, (m - x0) / l, 0], col); face([[x0, y, z0], [m, y + h, z0], [m, y + h, z0], [x1, y, z0]], [0, 0, -1], end); return face([[x1, y, z1], [m, y + h, z1], [m, y + h, z1], [x0, y, z1]], [0, 0, 1], end) }
    }
    return T
  }
  // Take ordinary buildings away where a proper one is going to stand, or put them right. change(b) gives back nothing to leave it, null to remove it. It is all done in one go by finish().
  const fixes = [], extra = [], homes = (change, more = []) => { if (change) fixes.push(change); extra.push(...more) }
  function rehouse() {
    const H = R.homes, keep = [], K = ['s', 'x', 'y', 'l', 'd', 'h', 'a', 'k', 't']; for (let i = 0; i < H.n; i++) { const q = {}; for (const k of K) q[k] = H[k][i]; if (!fixes.some(f => f(q) === null)) keep.push(q) }
    keep.push(...extra); keep.sort((a, b) => a.s - b.s); H.n = keep.length; for (const k of K) H[k] = Float32Array.from(keep, q => q[k])
  }
  const put = (shape, s, x, o = {}) => { const p = { shape, s, x, y: 0, turn: 0, sx: 1, sy: 1, sz: 1, follow: 1, far: 500, ...o }; places.push(p); return p }
  // Wires from one pylon to the next, both given as { s, x, h }.
  function wires(a, b) { const dx = b.x - a.x, ds = b.s - a.s, l = hypot(dx, ds), ya = height(a.s) + ground(a.s, a.x) + level(a.s, a.x), yb = height(b.s) + ground(b.s, b.x) + level(b.s, b.x), k = a.h / 44; if (l < 620) put('wires', a.s, a.x, { y: ground(a.s, a.x) - .5, turn: atan2(-ds, dx), sx: l, sy: k, sz: k, spin: atan2(yb - ya + height(a.s) - height(b.s), l), follow: 0, far: 1500 }) }
  // Everything gathered so far, as shapes and places. Call finish() at the end of extras() and bake(Build) from shapes().
  const MOST = 720 // flat pieces in one shape, so that none has more than 1,440 triangles
  function finish(into) { if (fixes.length || extra.length) rehouse(); for (const kind of [LONG, SHORT]) for (const [i, t] of kind.all) for (let k = 0; k * MOST < t.q.length; k++) places.push({ shape: kind.name + i + '_' + k, s: t.end, x: 0, y: 0, turn: 0, follow: 0, far: kind.size + kind.far }); places.sort((a, b) => a.s - b.s); into.length = 0; into.push(...places) }
  // `turn` is for the way back (back.js): it is given each piece in the road's own terms and says where its corners go and which way it faces.
  function bake(Build, o = {}, turn = (kind, end, v, n) => [v.map(p => [p[0], p[1], p[2] - end]), n]) { for (const kind of [LONG, SHORT]) for (const [i, t] of kind.all) for (let k = 0; k * MOST < t.q.length; k++) { const b = new Build(); for (const [v, n, c, m, uv] of t.q.slice(k * MOST, (k + 1) * MOST)) b.quad(...turn(kind.name, t.end, v, n), c, m, uv || undefined); o[kind.name + i + '_' + k] = b.done(1) } return o }
  return { R, places, fit, spot, heading, height, level, cross, ground, LONG, SHORT, flat, site, homes, put, wires, finish, bake }
}
