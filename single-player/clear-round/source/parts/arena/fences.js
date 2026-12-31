// Every fence on the course. A Fence is one mesh however it is dressed, and its poles, planks and blocks can come off it for real:
// they fall, bounce and roll as solid things and come to rest on the sand.
// A fence is ridden towards +z in its own frame, so the rider's left (white flag) is +x and right (red flag) is -x.
import * as T from 'three'
import { Pile, showMaterial, stillParts, loadMaps, freeMaps } from './build.js'

const R = .05, POST = .09, IN = .012 // a pole is 10 cm through, a post 9 cm square, and there is 12 mm to spare between them
const WHITE = '#f3f0e6', RED = '#a80f19', TIN = '#878c92'
const WIND = Math.atan2(.85, .5) // flags blow this way over the showground

// Twelve ways to dress a fence. a, b and c are paints that go together
const STYLES = [
  { a: '#13285c', b: WHITE, c: '#13285c', pole: 'five', wing: 'picket', fill: 'flowers', flower: 'yellow', bush: 'cone' },
  { a: '#930c13', b: WHITE, c: '#930c13', pole: 'seven', wing: 'ladder', fill: 'none', flower: 'red', bush: '' },
  { a: '#8a6a45', b: '#c9a878', c: '#5d7a45', pole: 'log', wing: 'rustic', fill: 'logs', flower: 'yellow', bush: 'fern' },
  { a: '#0f4527', b: '#ebddb8', c: '#0f4527', pole: 'ends', wing: 'swan', fill: 'hedge', flower: 'red', bush: 'cone' },
  { a: '#123f94', b: WHITE, c: '#d39a24', pole: 'rings', wing: 'rose', fill: 'wave', flower: 'yellow', bush: 'ball' },
  { a: '#560d1d', b: '#ebddb8', c: '#560d1d', pole: 'five', wing: 'stone', fill: 'wall', flower: 'red', bush: '' },
  { a: '#3f86c0', b: WHITE, c: '#13285c', pole: 'trio', wing: 'swan', fill: 'wave', flower: 'yellow', bush: 'ball' },
  { a: '#5f3d96', b: WHITE, c: '#9d82c9', pole: 'ends', wing: 'lattice', fill: 'flowers', flower: 'purple', bush: '' },
  { a: '#96391c', b: '#ebddb8', c: '#0f4527', pole: 'seven', wing: 'brick', fill: 'wall', flower: 'red', bush: '' },
  { a: '#d18f0c', b: '#13285c', c: WHITE, pole: 'trio', wing: 'fan', fill: 'chevron', flower: 'yellow', bush: 'ball' },
  { a: '#c04474', b: WHITE, c: '#5b6068', pole: 'rings', wing: 'picket', fill: 'picket', flower: 'purple', bush: 'cone' },
  { a: '#084e55', b: '#ebddb8', c: '#c2641b', pole: 'five', wing: 'ladder', fill: 'roll', flower: 'red', bush: 'cone' }
]
const JOKER = { a: '#37145f', b: '#d18f0c', c: '#0a5a3d', pole: 'twist', wing: 'jester', fill: 'jester', flower: 'purple', bush: '' }
const even = (n, c1, c2) => Array.from({ length: n }, (_, i) => [(i + 1) / n, i % 2 ? c2 : c1])
const BANDS = { // how a pole is painted, from end to end. `odd` poles have their colours the other way round
  five: (a, b) => even(5, a, b), seven: (a, b) => even(7, a, b), ends: (a, b) => [[.13, a], [.43, b], [.57, a], [.87, b], [1, a]],
  rings: (a, b) => [[.09, a], [.14, b], [.2, a], [.46, b], [.54, a], [.8, b], [.86, a], [.91, b], [1, a]], trio: (a, b, c) => [[.14, a], [.28, b], [.4, c], [.6, a], [.72, c], [.86, b], [1, a]], log: () => [[1, '#ffffff']]
}
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// ---- wings. Each stands on the origin with its inside post there and spreads towards +x. H is the height of the post, W how wide it is
const W = .62
const foot = (b, x, len) => b.box(x, .03, 0, .07, .06, len, 2, 'y-')
const post = (b, x, h, w = POST, cap = 0) => { b.at(x, 0, 0); b.timber(w, w, h, .008, !cap); b.pop(); if (cap) b.box(x, h + .011, 0, w + .03, .022, w + .03) }
const pale = (b, x, y0, y1, w, z, d = .02) => b.cut(x - w / 2, x + w / 2, z, d, () => y0, v => y1 - Math.abs(v - x) * .8, 2) // an upright slat with a point
const rod = (b, ax, ay, az, bx, by, bz, r, c, sides = 7) => { X.set(bx - ax, by - ay, bz - az); const len = X.length(); M.makeRotationFromQuaternion(Q.setFromUnitVectors(XAXIS, X.divideScalar(len))).setPosition((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); b.push(M); b.pole(len, r, [[1, c]], sides); b.pop() }
const X = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), XAXIS = new T.Vector3(1, 0, 0)
const WINGS = {
  picket(b, s, H) {
    b.look('paint', s.a, .5); post(b, 0, H, POST, 1); post(b, W, H * .6, .07, 1); foot(b, 0, .72); foot(b, W, .5); b.colour(s.b); b.bar(0, H * .88, 0, W, H * .54, 0, .08, .028); b.bar(0, .2, 0, W, .2, 0, .08, .028)
    for (let i = 1; i < 5; i++) { b.colour(i % 2 ? s.b : s.a); pale(b, W * i / 5, .1, lerp(H * .88, H * .54, i / 5) + .1, .088, -.025) }
  },
  ladder(b, s, H) {
    b.look('paint', s.b, .5); post(b, 0, H, POST, 1); post(b, W, H * .74, .07, 1); foot(b, 0, .72); foot(b, W, .5); const n = Math.round(H / .27)
    for (let i = 0; i < n; i++) { const y = .2 + i * (H * .74 - .3) / (n - 1), up = .16 * i / (n - 1); b.colour(i % 2 ? s.b : s.a); b.bar(0, y + up, 0, W, y, 0, .085, .03) }
  },
  swan(b, s, H) {
    b.look('paint', s.b, .5); post(b, 0, H, POST, 1); foot(b, 0, .72); foot(b, W - .03, .5); b.colour(s.a); b.cut(.045, W + .06, 0, .035, () => .06, x => lerp(H * .4, H * .95, Math.pow(1 - (x - .045) / (W + .015), 2.1)), 9, [.055, s.b])
  },
  rose(b, s, H) {
    b.look('paint', s.a, .5); const t = H * .74; b.cut(.045, W - .035, 0, .035, () => .08, x => t + .2 * Math.sin(Math.PI * clamp((x - .045) / (W - .08), 0, 1)), 10, [.05, s.b]); b.colour(s.b); post(b, 0, H, POST, 1); post(b, W, t + .06, .07, 1); foot(b, 0, .72); foot(b, W, .5)
    for (const f of [0, Math.PI]) { b.at(W / 2 + .005, t - .16, 0, f); b.mark('rose', 0, 0, .027, .44, .44); b.pop() }
  },
  stone(b, s, H, skin = 'stone') {
    const c = skin === 'brick' ? '#f0e4c4' : '#cfc8b8'; b.look(skin, '#ffffff', .8); b.box(.175, (H - .16) / 2, 0, .44, H - .16, .44, 0, 'y+y-'); b.look('paint', c, .75); b.box(.175, .06, 0, .5, .12, .5, 0, 'y-'); b.box(.175, H - .13, 0, .52, .07, .52, 0); b.box(.175, H - .075, 0, .4, .05, .4, 0, 'y-')
    b.at(.175, H - .05, 0); b.turned([[.05, 0], [.06, .03], [.115, .08], [.135, .14], [.115, .2], [.06, .25], [.001, .27]], 10); b.pop()
  },
  brick(b, s, H) { WINGS.stone(b, s, H, 'brick') },
  lattice(b, s, H) {
    b.look('paint', s.b, .5); const x0 = .045, x1 = W - .035, y0 = .16, y1 = H * .82; post(b, 0, H, POST, 1); post(b, W, y1 + .07, .07, 1); foot(b, 0, .72); foot(b, W, .5); b.colour(s.a); b.bar(0, y1, 0, W, y1, 0, .07, .04); b.bar(0, y0, 0, W, y0, 0, .07, .04); b.colour(s.b)
    for (const k of [1, -1]) for (let o = -1; o < 14; o++) { // thin strips both ways, cut off at the frame
      const c = k > 0 ? y0 - (x1 - x0) + .1 + o * .17 : y0 + .1 + o * .17, at = x => k > 0 ? c + (x - x0) : c + (x1 - x0) - (x - x0), pts = []; for (const x of [x0, x1]) { const y = at(x); if (y >= y0 && y <= y1) pts.push([x, y]) } for (const y of [y0, y1]) { const x = k > 0 ? x0 + y - c : x1 - (y - c); if (x > x0 && x < x1) pts.push([x, y]) }
      if (pts.length > 1) { const [p, q] = pts; b.bar(p[0], p[1], k * .006, q[0], q[1], k * .006, .03, .01, .001) }
    }
    b.look(s.flower, '#ffffff', .85); for (const z of [-.05, .05]) { b.card(-.05, W + .08, .02, .32, z, .1); b.card(.12, W + .06, .26, .5, z * 1.3, .12) }
  },
  fan(b, s, H) {
    b.look('paint', s.b, .5); post(b, 0, H, POST, 1); foot(b, 0, .72); foot(b, W - .05, .5); post(b, W - .02, .3, .07); const n = 7, rx = W + .02, ry = H * .84, y0 = .14, pt = a => [.03 + Math.cos(a) * rx, y0 + Math.sin(a) * ry]
    for (let i = 0; i < n; i++) { const a0 = (i + .06) / n * 1.5, a1 = (i + .94) / n * 1.5, p = pt(a0), q = pt(a1), r = .12; b.colour(i % 2 ? s.c : s.a); b.shift(.3); const A = [.03 + (p[0] - .03) * r, y0 + (p[1] - y0) * r, .012], B = [p[0], p[1], .012], C = [q[0], q[1], .012], D = [.03 + (q[0] - .03) * r, y0 + (q[1] - y0) * r, .012]; b.face(A, B, C, D, [b.s0, b.t0, b.s0 + .8, b.t0, b.s0 + .8, b.t0 + .15, b.s0, b.t0 + .03]); for (const v of [A, B, C, D]) v[2] = -.012; b.face(D, C, B, A, [b.s0, b.t0 + .03, b.s0 + .8, b.t0 + .15, b.s0 + .8, b.t0, b.s0, b.t0]) }
    b.colour(s.b); for (let i = 0; i < n; i++) { const p = pt(i / n * 1.5), q = pt((i + 1) / n * 1.5); b.bar(p[0], p[1], 0, q[0], q[1], 0, .045, .04, .004) } b.bar(0, y0, 0, W, y0, 0, .07, .035)
  },
  rustic(b, s, H) {
    b.look('log', '#ffffff', .85); rod(b, 0, 0, 0, 0, H, 0, .05, '#fff'); rod(b, W, 0, .0, W, H * .72, 0, .045, '#eee'); rod(b, 0, .05, -.36, 0, .05, .36, .045, '#ddd'); rod(b, W, .045, -.25, W, .045, .25, .04, '#ddd'); rod(b, -.03, .3, .07, W + .08, .3, .07, .035, '#eee'); rod(b, -.03, H * .84, .07, W + .08, H * .62, .07, .035, '#fff'); rod(b, .02, .34, .1, W - .02, H * .62, .1, .03, '#eee'); rod(b, .02, H * .74, .13, W - .02, .34, .13, .03, '#e6e6e6')
  },
  jester(b, s, H) {
    const y0 = .1, y1 = H * .86, x0 = .045, x1 = W - .035; harlequin(b, x0, x1, y0, y1, 0, .03, 2, Math.round((y1 - y0) / .27), [s.a, s.b, s.c, '#930c13']); b.look('paint', s.b, .4); post(b, 0, H, POST); post(b, W, y1 + .08, .07); foot(b, 0, .72); foot(b, W, .5); b.bar(0, y1, 0, W, y1, 0, .06, .05); b.bar(0, y0, 0, W, y0, 0, .06, .05)
    b.look('paint', '#e2a417', .35); b.at(W, y1 + .08, 0); b.turned([[.02, 0], [.05, .02], [.06, .06], [.04, .1], [.001, .12]], 8); b.pop()
  }
}
// A board of diamonds, both sides
function harlequin(b, x0, x1, y0, y1, z, d, nx, ny, c) {
  b.look('paint', c[0], .5); b.box((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, d, 0, 'z+z-'); const w = (x1 - x0) / nx, h = (y1 - y0) / ny
  for (const f of [1, -1]) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const X0 = x0 + i * w, Y0 = y0 + j * h, xm = X0 + w / 2, ym = Y0 + h / 2, X1 = X0 + w, Y1 = Y0 + h, zz = z + f * d / 2, V = (x, y) => b.v(x, y, zz, 0, 0, f, b.s0 + x - x0, b.t0 + (y - y0) * .7), T3 = (p, q, r) => f > 0 ? b.tri(p, q, r) : b.tri(p, r, q)
    b.shift(.6); b.colour(c[1 + (i + j) % (c.length - 1)]); let p = V(X0, ym), q = V(xm, Y0), r = V(X1, ym), t = V(xm, Y1); T3(p, q, r); T3(p, r, t); b.colour(c[0]); p = V(X0, ym); q = V(xm, Y0); r = V(X1, ym); t = V(xm, Y1); T3(V(X0, Y0), q, p); T3(V(X1, Y0), r, q); T3(V(X1, Y1), t, r); T3(V(X0, Y1), p, t)
  }
}
// The plain upright that holds the back pole of a spread
function upright(b, s, H) { b.look('paint', s.pole === 'log' ? '#8a6a45' : s.b, .5); post(b, 0, H, POST, 1); foot(b, 0, .8); b.bar(0, .06, .3, 0, .46, .02, .05, .04); b.bar(0, .06, -.3, 0, .46, -.02, .05, .04); b.box(.17, .03, 0, .34, .06, .07, 0, 'y-') }
// The shallow cup a pole sits in, on the inside of a post
function cup(b, y, flat, lite) {
  b.look('plain', TIN, .38, .85); const x1 = -POST / 2, x0 = x1 - .052; b.box(x1 - .004, y - .02, 0, .008, .12, .05); if (lite) return
  if (flat) return b.box((x0 + x1) / 2, y - .004, 0, .052, .008, .06)
  const r = R + .004, n = 5, P = i => { const a = lerp(-1.25, 1.25, i / n); return [Math.sin(a), -Math.cos(a)] }
  for (const f of [1, -1]) { let p = -1; for (let i = 0; i <= n; i++) { const [s, c] = P(i), rr = r + (f > 0 ? .004 : 0), i0 = b.v(x0, y + R + c * rr, s * rr, 0, f * c, f * s, 0, 0); b.v(x1, y + R + c * rr, s * rr, 0, f * c, f * s, .05, .05); if (p >= 0) f > 0 ? b.quad(p, i0, i0 + 1, p + 1) : b.quad(p, p + 1, i0 + 1, i0); p = i0 } }
}
// A flag on a thin stick from height y. It streams the way the wind goes whichever way the fence faces
function flag(b, x, y, z, colour, turn, tall = .78) {
  b.look('plain', '#f3f0e6', .5); rod(b, x, y, z, x, y + tall, z, .011, '#f3f0e6', 5); b.look('plain', colour, .8); b.thin = colour === RED ? 45 : 210; const n = 4, dx = Math.sin(WIND - turn), dz = Math.cos(WIND - turn), top = y + tall - .012
  for (const f of [1, -1]) { let p = -1; for (let i = 0; i <= n; i++) { const t = i / n, d = t * .36, s = t * t * .09; b.wind(t); const i0 = b.v(x + dx * d, top - .26 - s, z + dz * d, -dz * f, .5, dx * f, t, 0); b.v(x + dx * d, top - s * .8, z + dz * d, -dz * f, .5, dx * f, t, 1); if (p >= 0) f > 0 ? b.quad(p, p + 1, i0 + 1, i0) : b.quad(p, i0, i0 + 1, p + 1); p = i0 } } b.wind(0)
}
function sayNumber(b, text, y, tall, colour, z) { const n = text.length, h = n > 2 ? tall * .72 : n > 1 ? tall * .9 : tall, w = h * .75, step = w * .66; for (let i = 0; i < n; i++) b.mark('g' + text[i], (i - (n - 1) / 2) * step, y, z, w, h, colour) }
// The number beside a fence, facing whoever is riding at it
function board(b, x, z, text, s, joker) {
  b.at(x, 0, z, Math.PI); const w = .54, h = .54, y = .5; b.look('paint', joker ? '#e2a417' : s.pole === 'log' ? '#6b4d2e' : s.a, .5); b.box(-.2, .14, -.01, .04, .28, .05, 1, 'y-'); b.box(.2, .14, -.01, .04, .28, .05, 1, 'y-'); b.box(0, y, 0, w, h, .045, 0); b.colour(joker ? '#2c0f52' : '#fbf9f2'); b.box(0, y, .024, w - .06, h - .06, .004, 0, 'z-'); sayNumber(b, text, y, .5, joker ? '#ffc93a' : '#0c0c0e', .037); b.pop()
  if (joker) { b.look('paint', '#e2a417', .35); for (const k of [-1, 0, 1]) { b.at(x + k * .21, y + h / 2, z); b.turned([[.001, 0], [.07, .0], [.03, .1], [.004, .19]], 6); b.turned([[.001, .17], [.026, .195], [.001, .22]], 6); b.pop() } }
}
// ---- greenery
function trough(b, x0, x1, z, colour, flower, y = 0, deep = .2) { b.look('paint', colour, .55); b.box((x0 + x1) / 2, y + .09, z, x1 - x0, .18, deep, 0, 'y-y+'); b.look('plain', '#3a2a1c', .95); b.box((x0 + x1) / 2, y + .16, z, x1 - x0 - .02, .004, deep - .02, 0, 'y-x+x-z+z-'); b.look(flower, '#ffffff', .85); for (let i = 0; i < 3; i++) b.card(x0 + .015, x1 - .015, y + .13, y + .43, z + (i - 1) * deep * .3, .1, (i - 1) * .05) }
function bush(b, x, z, kind) {
  if (kind === 'fern') { b.look('fern', '#ffffff', .85); for (let i = 0; i < 3; i++) { b.at(x, -.02, z, i * 1.05 + x); b.card(-.36, .36, 0, .53, 0, .16); b.pop() } return }
  b.look('paint', WHITE, .55); b.at(x, 0, z); b.box(0, .15, 0, .34, .3, .34, 0, 'y-y+'); for (const s of [1, -1]) { b.box(s * .165, .29, 0, .035, .04, .37, 2); b.box(0, .29, s * .165, .37, .04, .035, 0) } b.look('plain', '#3a2a1c', .95); b.box(0, .27, 0, .3, .004, .3, 0, 'y-x+x-z+z-')
  if (kind === 'cone') { b.look('hedge', '#dfeccb', .8); b.mpp = .0052; b.turned([[.14, .27], [.235, .36], [.215, .55], [.15, .85], [.08, 1.1], [.012, 1.3]], 11, 1.4) } else { b.look('raw', '#8a6a4a', .85); rod(b, 0, .27, 0, 0, .72, 0, .02, '#7a5a3c', 6); b.look('hedge', '#dfeccb', .8); b.mpp = .0048; b.turned([[.02, .66], [.17, .71], [.25, .84], [.265, .95], [.235, 1.08], [.14, 1.19], [.015, 1.24]], 12, 1.5) } b.pop()
}
// ---- what stands under the poles. Each gives back how high it reaches
const FILL = {
  none: (b, s, w) => { b.look('paint', s.a, .5); b.at(0, R, -.34); b.pole(w - .1, R, BANDS[s.pole === 'twist' ? 'five' : s.pole](s.b, s.a, s.c), 8); b.pop(); return .12 },
  flowers: (b, s, w, h, z) => { const g = .06, L = (w - .24) / 2; trough(b, -g / 2 - L, -g / 2, z - .16, s.b, s.flower); trough(b, g / 2, g / 2 + L, z - .16, s.b, s.flower); return .34 },
  wave: (b, s, w, h, z) => { const y = clamp(h * .42, .3, .56), x = w / 2 - .04; b.look('paint', s.a, .5); b.cut(-x, x, z, .03, () => .03, v => y - .07 + .07 * Math.cos(v / x * Math.PI * 3), 24, [.05, s.b]); b.colour(s.b); for (const k of [-.8, 0, .8]) b.box(k * x, .02, z, .06, .04, .4, 2); return y },
  picket: (b, s, w, h, z) => { const y = clamp(h * .45, .34, .58), n = 21, x = w / 2 - .09; b.look('paint', s.b, .5); b.box(0, y * .72, z + .02, 2 * x + .08, .05, .025); b.box(0, y * .28, z + .02, 2 * x + .08, .05, .025); for (let i = 0; i < n; i++) { b.colour(i % 5 === 0 ? s.a : s.b); pale(b, lerp(-x, x, i / (n - 1)), .02, y, .085, z - .004, .018) } return y },
  hedge: (b, s, w, h, z) => { const y = clamp(h * .42, .32, .52); greens(b, -w / 2 + .05, w / 2 - .05, z - .17, z + .13, y, s.b); return y + .04 },
  wall: (b, s, w, h, z) => { const y = clamp(h * .42, .32, .52), x = w / 2 - .03, skin = s.wing === 'brick' ? 'brick' : 'stone'; for (let i = 0; i < 2; i++) { b.look(skin, '#ffffff', .8); b.box((i - .5) * x, y / 2 - .02, z, x, y - .04, .24, 0, 'y-y+' + (i ? 'x-' : 'x+')) } b.look('paint', s.b, .6); b.box(0, y - .02, z, 2 * x + .02, .05, .3); return y },
  roll: (b, s, w, h, z) => { const y = clamp(h * .4, .3, .5), x = w / 2 - .05, n = 7; b.look('hedge', '#9fc07a', .95); b.mpp = .0021; const A = i => { const a = i / n * Math.PI; return [y * Math.sin(a), z - .02 - Math.cos(a) * y * .55, a] }; let p = -1; b.shift(.2); for (let i = 0; i <= n; i++) { const [yy, zz, a] = A(i), i0 = b.v(-x, yy, zz, 0, Math.sin(a), -Math.cos(a), b.s0, .02 + i * .045); b.v(x, yy, zz, 0, Math.sin(a), -Math.cos(a), b.s0 + 2 * x, .02 + i * .045); if (p >= 0) b.quad(p, i0, i0 + 1, p + 1); p = i0 } b.look('paint', s.a, .5); for (const e of [-1, 0, 1]) { b.at(e * x, 0, z - .02); b.push(M.makeRotationY(Math.PI / 2)); b.cut(-y * .57, y * .57, 0, .035, () => 0, v => y * 1.03 * Math.sqrt(Math.max(0, 1 - (v / y / .58) ** 2)), 10); b.pop(); b.pop() } return y + .02 },
  logs: (b, s, w, h, z) => { b.look('log', '#ffffff', .85); const L = w - .1, r = .085; for (const [zz, y, k] of [[-.09, r, 0], [.09, r, .4], [0, r * 2.7, -.3]]) { b.at(k * .2, y, z + zz); b.mpp = .0052; b.pole(L - Math.abs(k) * .2, r, [[1, y > .1 ? '#f2f2f2' : '#dcdcdc']], 10); b.pop() } for (const x of [-1.25, .2, 1.4]) bush(b, x, z - .2 + Math.abs(x) * .03, 'fern'); return .32 },
  chevron: (b, s, w, h, z) => { const y = clamp(h * .4, .26, .44); b.at(0, y / 2 + .03, z); plank(b, w - .06, y, .035, 'slant', s); b.pop(); b.look('paint', s.b, .5); for (const k of [-1, 1]) b.box(k * (w / 2 - .4), .015, z, .06, .03, .4, 2); return y + .04 },
  jester: (b, s, w, h, z) => { const y = clamp(h * .42, .32, .5), x = w / 2 - .04; harlequin(b, -x, x, .03, y, z, .03, 12, 2, [s.a, s.b, s.c, '#930c13']); b.look('paint', s.b, .4); b.box(0, y + .01, z, 2 * x + .02, .04, .05); for (const k of [-.8, 0, .8]) b.box(k * x, .015, z, .06, .03, .4, 2); return y + .04 }
}
// A clipped hedge in a low white box
function greens(b, x0, x1, z0, z1, y, colour) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; b.look('paint', colour, .55); b.box(x, .07, z, w, .14, d + .03, 0, 'y-y+'); b.look('hedge', '#e2efd0', .85); b.mpp = Math.max(.0024, y / 165)
  b.box(x, (y + .1) / 2, z, w, y - .1, d, 0, 'y-y+'); const s = b.s0; b.face([x0, y - .02, z1], [x1, y - .02, z1], [x1, y - .02, z0], [x0, y - .02, z0], [s, .05, s + w, .05, s + w, .05 + d, s, .05 + d]); const f = 34 * b.mpp, t = 192 * b.mpp - f * 1.3; for (let i = 0; i < 4; i++) b.card(x0, x1, y - .06, y - .06 + f * 1.3, lerp(z0 + .005, z1 - .005, i / 3), .06, (i - 1.5) * .01, t)
}
// A painted plank around its own middle: long along x, tall along y
function plank(b, L, H, d, how, s) {
  b.look('paint', s.a, .5); b.box(0, 0, 0, L, H, d, 0, 'z+z-'); const n = how === 'diamond' ? 7 : 13, w = L / n, h = H / 2, x0 = -L / 2
  for (const f of [1, -1]) {
    const Z = f * d / 2, V = (x, y) => b.v(x, y, Z, 0, 0, f, b.s0 + x - x0, b.t0 + y + h), T3 = (p, q, r) => f > 0 ? b.tri(p, q, r) : b.tri(p, r, q); b.shift(H)
    if (how === 'diamond') for (let i = 0; i < n; i++) { const a = x0 + i * w, m = a + w / 2, c = a + w; b.colour(s.b); let p = V(a, 0), q = V(m, -h), r = V(c, 0), t = V(m, h); T3(p, q, r); T3(p, r, t); b.colour(i % 2 ? s.a : s.c); p = V(a, 0); q = V(m, -h); r = V(c, 0); t = V(m, h); T3(V(a, -h), q, p); T3(V(c, -h), r, q); T3(V(c, h), t, r); T3(V(a, h), p, t) }
    else if (how === 'slant') for (let i = 0; i <= n; i++) { const k = H * .9, c = v => clamp(v, x0, -x0), sx = f, A = c(x0 + (i - .5) * w - k / 2), B = c(A === x0 && i === 0 ? x0 + w * .5 - k / 2 : x0 + (i + .5) * w - k / 2), C = c(x0 + (i + .5) * w + k / 2), D = c(x0 + (i - .5) * w + k / 2); b.colour(i % 2 ? s.b : s.a); const p = V(A, -h), q = V(B, -h), r = V(C, h), t = V(D, h); T3(p, q, r); T3(p, r, t) }
    else for (let i = 0; i < 5; i++) { const e = [0, .14, .4, .6, .86, 1], a = x0 + e[i] * L, c = x0 + e[i + 1] * L; b.colour(i % 2 ? s.b : s.a); const p = V(a, -h), q = V(c, -h), r = V(c, h), t = V(a, h); T3(p, q, r); T3(p, r, t) }
  }
}
// ---- water. A sheet at height y with a colour that deepens towards z0
function pond(b, x, z0, z1, y, deep, light) { b.look('plain', light, 0); const p = b.v(-x, y, z1, 0, 1, 0, 0, 0), q = b.v(x, y, z1, 0, 1, 0, 0, 0); b.colour(deep); b.quad(p, q, b.v(x, y, z0, 0, 1, 0, 0, 0), b.v(-x, y, z0, 0, 1, 0, 0, 0)) }
function tray(b, w, z0, z1) { const x = w / 2 - .02, z = (z0 + z1) / 2, d = z1 - z0; b.look('plain', '#1c5fa8', .45); for (const s of [1, -1]) { b.box(0, .035, s > 0 ? z1 : z0, 2 * x + .09, .07, .09, 0, 'y-'); b.box(s * x, .035, z, .09, .07, d, 2, 'y-z+z-') } pond(b, x - .04, z0 + .04, z1 - .04, .042, '#0f4f8c', '#1d74b4') }
// Birch, packed tight in a painted box
function birch(b, w, z0, z1, h, colour) {
  const x = w / 2 - .04, d = z1 - z0, z = (z0 + z1) / 2; b.look('paint', colour, .55); b.box(0, .11, z, 2 * x + .04, .22, d + .05, 0, 'y-y+'); b.box(0, .235, z0 - .03, 2 * x + .06, .05, .05); b.box(0, .235, z1 + .03, 2 * x + .06, .05, .05)
  // the picture is solid for its first 190 dots and loose tips above that
  b.look('brush', '#ffffff', .92); const m = b.mpp = Math.max(.0011, (h - .15) / 250), body = .2 + 190 * m, s = b.rnd() * 5, L = 2 * x, lean = .03, T = 190 * m
  b.face([x, .2, z0], [-x, .2, z0], [-x, body, z0 + lean], [x, body, z0 + lean], [s, 0, s + L, 0, s + L, T, s, T]); b.face([-x, .2, z1], [x, .2, z1], [x, body, z1 - lean], [-x, body, z1 - lean], [s + 2, 0, s + 2 + L, 0, s + 2 + L, T, s + 2, T])
  for (const k of [-1, 1]) b.face([k * x, .2, k > 0 ? z1 : z0], [k * x, .2, k > 0 ? z0 : z1], [k * x, body, k > 0 ? z0 + lean : z1 - lean], [k * x, body, k > 0 ? z1 - lean : z0 + lean], [s, 0, s + d, 0, s + d, T, s, T])
  b.colour('#5a5048'); b.face([-x, body - .02, z1 - lean], [x, body - .02, z1 - lean], [x, body - .02, z0 + lean], [-x, body - .02, z0 + lean], [s, .1, s + L, .1, s + L, .1 + d, s, .1 + d]); b.colour('#ffffff'); const n = d > .4 ? 6 : 5; for (let i = 0; i < n; i++) b.card(-x, x, body - .07, .2 + 255 * m, lerp(z0 + lean, z1 - lean, i / (n - 1)), .07, lerp(-.025, .025, i / (n - 1)), T - .07)
}
// The rounded stones along the top of a wall, around their own middle
function coping(b, L, H, d) { const n = 7; b.shift(.3); const x = L / 2 - .003, P = i => { const a = i / n * Math.PI; return [-Math.cos(a) * d / 2, -H / 2 + H * Math.pow(Math.sin(a), .75)] }; let p = -1; for (let i = 0; i <= n; i++) { const [z, y] = P(i), a = i / n * Math.PI, i0 = b.v(-x, y, z, 0, Math.sin(a) + .05, -Math.cos(a), b.s0, b.t0 + i * .07); b.v(x, y, z, 0, Math.sin(a) + .05, -Math.cos(a), b.s0 + L, b.t0 + i * .07); if (p >= 0) b.quad(p, i0, i0 + 1, p + 1); p = i0 } for (const k of [-1, 1]) { const c = b.n; for (let i = 0; i <= n; i++) { const [z, y] = P(i); b.v(k * x, y, z, k, 0, 0, b.s0 + z + .3, b.t0 + y + .1) } for (let i = 1; i < n; i++) k > 0 ? b.tri(c, c + i, c + i + 1) : b.tri(c, c + i + 1, c + i) } b.face([-x, -H / 2, -d / 2], [x, -H / 2, -d / 2], [x, -H / 2, d / 2], [-x, -H / 2, d / 2], [0, 0, L, 0, L, d, 0, d]) }

// ---- the kinds ----
const KINDS = {
  vertical(f, b, s, h, w) { f.stand(b, s, 0, h); const y = FILL[f.can(s.fill, h)](b, s, w, h, 0); f.poles(b, s, 0, 0, h, y); f.plane(0, h) },
  cross(f, b, s, h, w) {
    const top = h * 2 - 3 * R, a = Math.asin(clamp((top - R) / w, 0, .8)); f.stand(b, s, 0, Math.max(top, .9)); trough(b, -.8, .8, -.3, s.b, s.flower)
    for (const k of [1, -1]) { const o = f.loosen(b, 'pole', 0, k * (w / 2 - Math.cos(a) * w / 2), (top + R) / 2, k * .054, [w / 2, R, R], k * a); f.paint(b, s, w, k > 0 ? 0 : 1); o.high = k; b.part = 0; f.cups(b, 0, top - R, k) } f.plane(0, h)
  },
  planks(f, b, s, h, w) {
    f.stand(b, s, 0, h); const H = .215, gap = .055, n = Math.max(2, Math.min(4, Math.floor((h - .2) / (H + gap)))); let y = h; for (let i = 0; i < n; i++) { f.loosen(b, 'plank', 0, 0, y - H / 2, 0, [w / 2, H / 2, .0175]); plank(b, w, H, .035, i ? 'bands' : s.pole === 'trio' || s.pole === 'seven' ? 'slant' : 'diamond', i % 2 ? { a: s.b, b: s.a, c: s.c } : s); b.part = 0; f.cups(b, 0, y - H + .004, 0, true); y -= H + gap }
    if (y > .3) FILL.flowers(b, s, w, h, 0); else FILL.none(b, s, w); f.plane(0, h)
  },
  gate(f, b, s, h, w) {
    f.stand(b, s, 0, h); const H = clamp(h - .16, .5, 1.02), L = w - .02, l = L / 2, t = H / 2, log = s.pole === 'log'; f.loosen(b, 'gate', 0, 0, h - t, 0, [w / 2, t, .03]); b.look(log ? 'raw' : 'paint', log ? '#ffffff' : s.b, .5); const n = H > .8 ? 5 : 4
    for (let i = 0; i < n; i++) { const y = -t + .045 + (H - .09) * Math.pow(i / (n - 1), .86); b.bar(-l, y, 0, l, y, 0, i === n - 1 ? .1 : .075, i === n - 1 ? .055 : .028, .005) } for (const x of [-l + .05, l - .05]) { b.at(x, -t, 0); b.timber(.1, .06, H, .006); b.pop() } if (!log) b.colour(s.a); b.bar(0, -t + .02, -.024, 0, t - .02, -.024, .08, .022, .004); b.bar(-l + .1, -t + .06, .024, -.04, t - .08, .024, .075, .02, .004); b.bar(l - .1, -t + .06, .024, .04, t - .08, .024, .075, .02, .004)
    b.part = 0; f.cups(b, 0, h - .1, 0, true); if (h - H > .3) FILL.hedge(b, s, w, (h - H) * 1.6, -.3); else trough(b, -.9, .9, -.32, s.b, s.flower); f.plane(0, h)
  },
  wall(f, b, s, h, w) {
    const d = .4, z = d / 2, top = .19, row = h > .95 ? .24 : 0, y0 = h - top - row, skin = s.wing === 'brick' || s.pole === 'seven' ? 'brick' : 'stone', plain = s.pole !== 'log' && !['brick', 'stone'].includes(s.wing), n = 7, L = w / n
    b.look(skin, '#ffffff', .8); for (let i = 0; i < 2; i++) b.box((i - .5) * w / 2, y0 / 2, z, w / 2, y0, d, 0, 'y-y+' + (i ? 'x-' : 'x+')); b.look('paint', '#8f8574', .8); b.box(0, y0 - .003, z, w, .004, d, 0, 'y-x+x-z+z-'); b.look('paint', s.b, .6); b.box(0, .05, z, w + .02, .1, d + .05, 0, 'y-')
    for (let i = 0; i < n; i++) { const o = f.loosen(b, 'block', 0, -w / 2 + (i + .5) * L, h - top / 2, z, [L / 2, top / 2, d / 2 + .02]); o.row = 0; b.look('paint', plain ? i % 2 ? s.b : s.a : '#e9e2d2', .6); coping(b, L, top, d + .05) }
    if (row) for (let i = 0; i <= n; i++) { const x0 = Math.max(-w / 2, -w / 2 + (i - .5) * L), x1 = Math.min(w / 2, -w / 2 + (i + .5) * L), o = f.loosen(b, 'block', 0, (x0 + x1) / 2, y0 + row / 2, z, [(x1 - x0) / 2, row / 2, d / 2]); o.row = 1; b.look(skin, '#ffffff', .8); b.box(0, 0, 0, x1 - x0 - .004, row - .004, d, 0) }
    b.part = 0; const H = h + .1; for (const k of [1, -1]) { b.at(k * (w / 2 + .03), 0, z, 0, k); b.at(.045, 0, 0); WINGS[skin](b, s, H + .16); b.pop(); b.pop(); f.flags.push([k * (w / 2 + .1), h - .1, z - .3, k, 1.02]) }
    f.solid = { x: w / 2, z0: 0, z1: d, top: (x, me) => me.row === 0 && row && f.loose.some(o => o.row === 1 && !o.off && Math.abs(x - o.home.x) < o.half[0]) ? y0 + row : y0 }; f.plane(z, h)
  },
  oxer(f, b, s, h, w, d) { const low = s.pole === 'ends' || s.pole === 'trio' ? h - Math.min(.08, h * .07) : h; f.stand(b, s, 0, low); f.stand(b, s, d, h, true); const y = FILL[f.can(s.fill, low)](b, s, w, low, 0); f.poles(b, s, 0, 0, low, y); f.poles(b, s, 1, d, h, h - .2, 1); f.plane(0, low); f.plane(d, h) },
  triple(f, b, s, h, w, d) { const h0 = h * .46, h1 = h * .75; f.stand(b, s, 0, Math.max(h0, .8), false, .82); f.stand(b, s, d / 2, h1, true); f.stand(b, s, d, h, true); const y = h0 > .5 && s.fill !== 'none' ? FILL[s.fill === 'flowers' ? 'flowers' : f.can(s.fill, h0)](b, s, w, h0 * .8, 0) : FILL.none(b, s, w); f.poles(b, s, 0, 0, h0, h0 - .2, 1); f.poles(b, s, 1, d / 2, h1, h1 - .2, 1, 1); f.poles(b, s, 2, d, h, h - .2, 1); f.plane(0, h0); f.plane(d / 2, h1); f.plane(d, h) },
  liverpool(f, b, s, h, w, d) {
    f.stand(b, s, 0, h); if (d > .3) { tray(b, w - .16, -.16, Math.min(d + .05, 1.8)); f.stand(b, s, d, h, true); f.poles(b, s, 0, 0, h, .16); f.poles(b, s, 1, d, h, h - .2, 1); f.plane(0, h); f.plane(d, h) } else { tray(b, w - .16, -.95, .4); f.poles(b, s, 0, 0, h, .16); f.plane(0, h) }
    for (const k of [1, -1]) trough(b, k * (w / 2 + .72) - .3, k * (w / 2 + .72) + .3, -.5, s.b, s.flower)
  },
  water(f, b, s, h, w, d) {
    const x = f.half = clamp(d * .65, w / 2, 2.42), t = .34; birch(b, x * 2, 0, t, h, s.a); b.look('plain', '#23303a', .9); for (const k of [1, -1]) b.box(k * (x + .05), .012, (t + d) / 2, .1, .024, d - t, 2, 'y-'); pond(b, x, t, d - .07, .016, '#08283c', '#2f7f9c')
    b.look('plain', '#fbfaf5', .7); b.box(0, .012, d - .035, 2 * x + .1, .024, .07, 0, 'y-'); for (const k of [1, -1]) { bush(b, k * (x + .32), .12, s.bush === 'fern' ? 'fern' : 'cone'); f.flags.push([k * (x + .1), 0, -.04, k, 1.5], [k * (x + .1), 0, d + .02, k, 1.25]) } f.plane(t / 2, h); f.plane(d, 0)
  },
  brush(f, b, s, h, w) { const d = .42, z = d / 2, y = h - .15; f.stand(b, s, z, h); birch(b, w - .04, 0, d, y, s.pole === 'log' ? '#6b4d2e' : s.a); f.poles(b, s, 0, z, h, h - .2, 1); f.solid = { x: w / 2 - .02, z0: 0, z1: d, top: () => y - .06 }; f.plane(z, h) }
}

// ---- a fence ----
export async function loadFences({ renderer, base, quality = 1 }) { const maps = await loadMaps({ renderer, base, quality }); return { ...fenceKit(maps, quality), dispose() { freeMaps(maps) } } }
export const fenceKit = (maps, quality, time = { value: 0 }) => ({ maps, quality, pile: new Pile(), time, scuff: scuffs(), puff: null })
// Sand cut up by hooves in front and behind, and the shade under a fence: a picture that darkens what is below it
function scuffs() {
  const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, blot = (x, y, rx, ry, a, col) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore() }
  for (const [y, k] of [[70, 1], [186, .85]]) { blot(128, y, 74, 46, .10 * k, '150,120,86'); for (let i = 0; i < 240; i++) { const a = r() * 6.28, d = Math.sqrt(-Math.log(r() + .001)) * .56, x = 128 + Math.cos(a) * d * 56, yy = y + Math.sin(a) * d * 34; blot(x, yy, 2 + r() * 2.4, 2 + r() * 3, .04 + r() * .12, '118,90,62'); if (r() < .5) blot(x + 1.5, yy - 3, 2 + r() * 2, 1.4 + r(), .2, '255,250,240') } }
  blot(128, 128, 116, 9, .42, '74,56,38'); blot(128, 128, 122, 20, .2, '74,56,38'); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshBasicMaterial({ map: t, blending: T.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); return { material: m, geometry: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) }
}
const V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), V4 = new T.Vector3(), QC = new T.Quaternion(), ZAXIS = new T.Vector3(0, 0, 1)

export class Fence {
  constructor(kit) {
    this.kit = kit; this.group = new T.Group(); this.parts = []; this.loose = []; this.spec = null; this.busy = false; this.down = false; this.half = 1.75; this.blocks = []; this.onLand = null // onLand(kind, strength, x, z): something has hit the sand, for the sound
    this.still = stillParts(); const { m, d } = showMaterial(kit.maps, this.still, kit.quality, kit.time); this.mesh = new T.Mesh(new T.BufferGeometry(), m); this.mesh.customDepthMaterial = d; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.onBeforeRender = () => { kit.time.value = performance.now() / 1000 % 5000 }
    this.mark = new T.Mesh(kit.scuff.geometry, kit.scuff.material); this.mark.renderOrder = -1; this.group.add(this.mesh, this.mark); this.mesh.visible = this.mark.visible = false
  }
  set(spec) {
    const s = this.spec, same = s && ['n', 'kind', 'h', 'spread', 'width', 'style', 'joker', 'heading'].every(k => s[k] === spec[k]); this.spec = { ...spec }; this.group.position.set(spec.x, 0, spec.z); this.group.rotation.y = spec.heading; this.mend(); this.where(); if (same) return this
    const st = spec.joker ? JOKER : STYLES[((spec.style | 0) % 12 + 12) % 12], b = this.kit.pile.clear(1 + spec.n * 977 + (spec.style | 0) * 131), w = this.width = spec.width || 3.5, d = spec.spread || 0; this.parts = []; this.loose = []; this.flags = []; this.solid = null; this.half = w / 2
    ;(KINDS[spec.kind] || KINDS.vertical)(this, b, st, spec.h, w, d); b.part = 0
    for (const [x, y, z, k, tall] of this.flags) flag(b, x, y, z, k > 0 ? '#faf8f2' : RED, spec.heading, tall); if (spec.n) board(b, -(this.half + .52), -.55, spec.joker ? 'J' : String(spec.n), st, spec.joker)
    if (st.bush && !['water', 'liverpool'].includes(spec.kind)) for (const k of [1, -1]) bush(b, k * (w / 2 + .58), k > 0 ? -.42 : .42, st.bush); this.fill(b); this.where()
    const deep = d + 7; this.mark.scale.set(w * 1.12, 1, deep); this.mark.position.set(0, .004, d / 2); this.mark.visible = this.mesh.visible = true; return this
  }
  // Circles a horse can't go through: the wings, in world metres
  where() { const { x, z, heading: a } = this.spec, c = Math.cos(a), s = Math.sin(a), at = (px, pz) => ({ x: x + c * px + s * pz, z: z - s * px + c * pz, r: .34 }); this.blocks = this.parts.length ? [1, -1].flatMap(k => this.parts.flatMap(p => [at(k * (this.half + .34), p.z)])) : [] }
  plane(z, h) { this.parts.push({ z, h }) }
  can(fill, h) { return h < .55 ? 'none' : h < .72 && !['none', 'flowers', 'logs'].includes(fill) ? 'flowers' : fill } // a low fence only has room for something low
  // Wings or plain uprights either side at z, tall enough for a pole at h
  stand(b, s, z, h, back = false, scale = 1) { const H = Math.max(h + .16, 1.12 * scale); for (const k of [1, -1]) { b.at(k * (this.width / 2 + IN + POST / 2), 0, z, 0, k); back ? upright(b, s, H) : WINGS[s.wing](b, s, H); b.pop(); const pillar = !back && (s.wing === 'stone' || s.wing === 'brick'); this.flags.push([k * (this.width / 2 + IN + POST / 2), pillar ? H - .1 : H + .02, z + (pillar ? -.24 : 0), k, pillar ? .9 : .74]) } }
  cups(b, z, y, only = 0, flat = false) { for (const k of [1, -1]) if (!only || only === k) { b.at(k * (this.width / 2 + IN + POST / 2), 0, z, 0, k); cup(b, y - (flat ? 0 : R), flat, !this.kit.quality); b.pop() } }
  // Starts a piece that can come off. Everything drawn until b.part goes back to 0 belongs to it, around its own middle
  loosen(b, kind, plane, x, y, z, half, tilt = 0) { const o = { i: this.loose.length + 1, kind, plane, half, home: new T.Vector3(x, y, z), turn: new T.Quaternion().setFromAxisAngle(ZAXIS, tilt), p: new T.Vector3(x, y, z), q: new T.Quaternion(), v: new T.Vector3(), w: new T.Vector3(), off: false, awake: false, quiet: 0, wait: 0, hold: 0, shake: 0 }; o.q.copy(o.turn); this.loose.push(o); b.part = o.i; this.place(o); return o }
  paint(b, s, len, i) { const log = s.pole === 'log', n = [8, 10, 14][this.kit.quality]; b.look(log ? 'log' : 'paint', '#ffffff', log ? .85 : .46); if (s.pole === 'twist') b.twist(len, R, s.a, i % 2 ? s.c : s.b, 3, 12); else b.pole(len, R, i % 2 ? BANDS[s.pole](s.b, s.a, s.c) : BANDS[s.pole](s.a, s.b, s.c), n) }
  // Poles from height `top` down to `low`, about 29 cm apart
  poles(b, s, plane, z, top, low, most = 6, odd = 0) { const n = clamp(Math.round((top - low) / .29), 1, most), gap = (top - low) / n; for (let i = 0; i < n; i++) { const y = top - i * gap - R; this.loosen(b, 'pole', plane, 0, y, z, [this.width / 2, R, R]); this.paint(b, s, this.width, i + odd); b.part = 0; this.cups(b, z, y) } }
  fill(b) { // hands the finished lists to the graphics card, using the same space again when it fits
    let g = this.mesh.geometry; if (!g.index || g.room < b.n || g.roomI < b.k) { g.dispose(); g = this.mesh.geometry = new T.BufferGeometry(); const n = g.room = Math.ceil(b.n * 1.3), k = g.roomI = Math.ceil(b.k * 1.3); for (const [name, A, w, norm] of [['position', Float32Array, 3], ['normal', Int8Array, 4, true], ['uv', Float32Array, 2], ['tint', Uint8Array, 4, true], ['stuff', Uint8Array, 4]]) g.setAttribute(name, new T.BufferAttribute(new A(n * w), w, !!norm)); g.setIndex(new T.BufferAttribute(new Uint16Array(k), 1)); g.boundingSphere = new T.Sphere() }
    const a = g.attributes; a.position.array.set(b.P.subarray(0, b.n * 3)); a.normal.array.set(b.N.subarray(0, b.n * 4)); a.uv.array.set(b.U.subarray(0, b.n * 2)); a.tint.array.set(b.C.subarray(0, b.n * 4)); a.stuff.array.set(b.M.subarray(0, b.n * 4)); g.index.array.set(b.I.subarray(0, b.k)); for (const k in a) a[k].needsUpdate = true; g.index.needsUpdate = true; g.setDrawRange(0, b.k)
    const d = this.spec.spread || 0; g.boundingSphere.center.set(0, 1, d / 2); g.boundingSphere.radius = 3.6 + d
  }
  place(o) { const i = o.i * 4, P = this.still.P.value, Q = this.still.Q.value; P[i] = o.p.x; P[i + 1] = o.p.y; P[i + 2] = o.p.z; Q[i] = o.q.x; Q[i + 1] = o.q.y; Q[i + 2] = o.q.z; Q[i + 3] = o.q.w }
  // Puts everything back up
  mend() { for (const o of this.loose) { o.p.copy(o.home); o.q.copy(o.turn); o.v.set(0, 0, 0); o.w.set(0, 0, 0); o.off = o.awake = false; o.wait = o.hold = o.shake = 0; this.place(o) } this.busy = this.down = false; if (this.spray) this.spray.stop(); return this }

  // Something hits the fence. side: 1 the near (left) end goes first, -1 the off end, 0 both. speed in m/s. part: 'front', 'back' or 'top'.
  // Gives back what came down ('pole', 'plank', 'gate', 'block', 'water') or null if there was nothing left to fall
  knock({ side = 0, speed = 6, part = 'top', x = 0 } = {}) {
    if (!this.spec) return null; if (this.spec.kind === 'water') { this.splash(x, this.spec.spread - .35, speed); return 'water' }
    const last = this.parts.length - 1, plane = part === 'front' ? 0 : part === 'back' ? last : this.parts.reduce((m, p, i) => p.h >= this.parts[m].h ? i : m, 0); let here = this.loose.filter(o => !o.off && o.plane === plane); if (!here.length) here = this.loose.filter(o => !o.off); if (!here.length) return null; const kind = here[0].kind, push = clamp(speed * (.2 + Math.random() * .16), 1, 3.1)
    if (kind === 'block') { const mid = side ? side * this.width * .22 : x || (Math.random() - .5) * .8, n = speed > 6.5 ? 3 : 2, near = here.filter(o => o.row === 0).sort((a, b) => Math.abs(a.home.x - mid) - Math.abs(b.home.x - mid)); near.slice(0, n).forEach((o, i) => this.fling(o, push * (1.25 - i * .25), i * .03)); if (!near.length || speed > 7.5) here.filter(o => o.row === 1).sort((a, b) => Math.abs(a.home.x - mid) - Math.abs(b.home.x - mid)).slice(0, near.length ? 1 : 2).forEach((o, i) => this.fling(o, push * .9, .07 + i * .03)) }
    else { here.sort((a, b) => b.home.y - a.home.y); this.tip(here[0], side, push, 0); if (here[1] && kind !== 'gate' && plane === 0 && (speed > 7.4 || Math.random() < .28)) this.tip(here[1], side, push * .7, .09) }
    this.busy = this.down = true; return kind
  }
  // A brush that stays up: it jumps in its cups and settles
  rattle({ part = 'top', strength = .5 } = {}) { const last = this.parts.length - 1, plane = part === 'front' ? 0 : part === 'back' ? last : this.parts.reduce((m, p, i) => p.h >= this.parts[m].h ? i : m, 0), o = this.loose.filter(o => !o.off && o.plane === plane).sort((a, b) => b.home.y - a.home.y)[0]; if (o && o.kind !== 'block') { o.shake = strength; o.at = 0; this.busy = true } }
  tip(o, side, push, wait) { const L = o.half[0]; o.off = o.awake = true; o.age = o.said = 0; o.shake = 0; o.wait = wait; o.quiet = 0; o.side = side; o.hold = side ? .1 + Math.random() * .13 : 0; o.v.set((Math.random() - .5) * .12, .1 + Math.random() * .3, side ? push / 2 : push); o.w.set(o.kind === 'pole' ? push / R * .5 : push * (o.kind === 'gate' ? 1.1 : 2), side ? -side * push / (2 * L) : (Math.random() - .5) * .25, (Math.random() - .5) * .2); o.pin = -side * L }
  fling(o, push, wait) { o.off = o.awake = true; o.age = o.said = 0; o.wait = wait; o.quiet = 0; o.hold = 0; o.v.set((Math.random() - .5) * .7, .5 + Math.random() * .7, push * (.8 + Math.random() * .4)); o.w.set(1.5 + Math.random() * 4, (Math.random() - .5) * 3, (Math.random() - .5) * 2.5) }
  splash(x, z, speed) { this.puffs().burst(x, .03, z, 26, 'water', clamp(speed / 6, .6, 1.4)); this.busy = this.down = true }
  puffs() { if (!this.spray) { this.spray = new Spray(this.kit); this.group.add(this.spray.mesh) } return this.spray }

  update(dt) {
    if (!this.busy) return; dt = Math.min(dt, .1); let any = false
    for (const o of this.loose) {
      if (o.shake > 0) { o.at += dt; const k = o.shake * Math.exp(-o.at * 5), a = o.at * 38; o.p.set(o.home.x, o.home.y + Math.abs(Math.sin(a)) * .022 * k, o.home.z + Math.sin(a * .5) * .012 * k); o.q.copy(o.turn).premultiply(QC.setFromAxisAngle(ZAXIS, Math.sin(a * .7) * .008 * k)); if (k < .02) { o.shake = 0; o.p.copy(o.home); o.q.copy(o.turn) } this.place(o); any = true }
      if (!o.awake) continue; any = true; let t = dt; if (o.wait > 0) { o.wait -= dt; if (o.wait > 0) continue; t = -o.wait } const n = Math.ceil(t / .0056); for (let i = 0; i < n && o.awake; i++) this.step(o, t / n); this.place(o)
    }
    if (this.spray?.update(dt)) any = true; this.busy = any
  }
  // One small step of a solid thing falling: gravity, then every corner that has gone into the sand (or the wall, or the birch) is pushed back out, with a bounce and some grip
  step(o, dt) {
    const { p, q, v, w, half } = o, pole = o.kind === 'pole', box = this.solid; v.y -= 9.81 * dt; o.said -= dt
    if (o.hold > 0) { o.hold -= dt; V1.set(o.pin, 0, 0).applyQuaternion(q); V2.copy(w).cross(V1).add(v); for (const [x, y, z] of AXES) { V3.set(x, y, z); this.kick(o, V1, V3, -(x * V2.x + y * V2.y + z * V2.z) / this.give(o, V1, V3)) } }
    p.addScaledVector(v, dt); QC.set(w.x * dt / 2, w.y * dt / 2, w.z * dt / 2, 0).multiply(q); q.set(q.x + QC.x, q.y + QC.y, q.z + QC.z, q.w + QC.w).normalize(); let touch = 0
    for (let c = 0; c < (pole ? 3 : 8); c++) {
      if (pole) { V1.set(ENDS[c] * half[0], 0, 0).applyQuaternion(q); V4.set(1, 0, 0).applyQuaternion(q); const dy = V4.y; V4.multiplyScalar(dy); V4.y -= 1; const l = V4.length(); if (l > .05) V1.addScaledVector(V4, R / l) } else V1.set(c & 1 ? half[0] : -half[0], c & 2 ? half[1] : -half[1], c & 4 ? half[2] : -half[2]).applyQuaternion(q)
      const x = p.x + V1.x, y = p.y + V1.y, z = p.z + V1.z; if (y < 0) { touch++; p.y -= y * .4; this.bump(o, 0, 1, 0, true) }
      else if (box && Math.abs(x) < box.x && z > box.z0 && z < box.z1) { const up = box.top(x, o) - y; if (up > 0) { const back = box.z1 - z, front = z - box.z0; touch++; if (up < back && up < front) { p.y += up * .4; this.bump(o, 0, 1, 0) } else { const s = back < front ? 1 : -1; p.z += s * Math.min(back, front) * .4; this.bump(o, 0, 0, s) } } }
    }
    if (o.kind === 'block') for (const k of this.loose) if (k !== o && k.off && k.kind === 'block') { V4.subVectors(p, k.p); const d = V4.length(), least = .3; if (d < least && d > .001) { V4.divideScalar(d); p.addScaledVector(V4, (least - d) * .1); const s = v.dot(V4); if (s < 0) v.addScaledVector(V4, -s); k.awake = k.awake || !k.quiet } } // blocks don't land inside one another
    const drag = touch ? Math.exp(-dt * (pole ? 1.5 + 2.2 * Math.max(0, o.age - .9) : 4.5)) : 1; w.multiplyScalar(drag); if (touch) { v.x *= drag; v.z *= drag } const tired = 1 + 8 * Math.max(0, (o.age += dt) - 1.1) ** 2; if (touch && v.lengthSq() < .006 * tired && w.lengthSq() < .05 * tired) { if ((o.quiet += dt) > .16) o.awake = false } else o.quiet = 0 // the longer it has been rocking, the readier it is to lie still
  }
  // Point V1 of a thing is pressing into something whose face looks along (nx, ny, nz)
  bump(o, nx, ny, nz, sand = false) {
    V6.set(nx, ny, nz); V2.copy(o.w).cross(V1).add(o.v); const into = V2.dot(V6); if (into >= 0) return; const j = -(into < -.8 ? 1.34 : 1) * into / this.give(o, V1, V6); this.kick(o, V1, V6, j)
    if (sand && into < -1.3 && !(o.said > 0)) { const x = o.p.x + V1.x, z = o.p.z + V1.z, a = this.spec.heading, c = Math.cos(a), s = Math.sin(a); o.said = .09; this.onLand?.(o.kind, clamp(-into / 5, .15, 1), this.spec.x + c * x + s * z, this.spec.z - s * x + c * z); if (this.kit.quality) this.puffs().burst(x, .02, z, into < -3 ? 7 : 4, 'dust', clamp(-into / 4, .3, 1)) }
    V2.copy(o.w).cross(V1).add(o.v); V2.addScaledVector(V6, -V2.dot(V6)); const sl = V2.length(); if (sl > .001) { V3.copy(V2).divideScalar(sl); this.kick(o, V1, V3, -Math.min(sl / this.give(o, V1, V3), j * .62)) }
  }
  // How easily point r of a thing gives way in direction n, and a push there. A pole of any weight moves alike, so everything weighs 1
  give(o, r, n) { return 1 + this.turnBy(o, V5.crossVectors(r, n)).cross(r).dot(n) }
  kick(o, r, n, j) { o.v.addScaledVector(n, j); o.w.addScaledVector(this.turnBy(o, V5.crossVectors(r, n)), j) }
  turnBy(o, t) { const [a, b, c] = o.half; Q2.copy(o.q).conjugate(); t.applyQuaternion(Q2); if (o.kind === 'pole') { t.x *= 2 / (R * R); t.y *= 3 / (a * a); t.z *= 3 / (a * a) } else { t.x *= 3 / (b * b + c * c); t.y *= 3 / (a * a + c * c); t.z *= 3 / (a * a + b * b) } return t.applyQuaternion(o.q) }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.customDepthMaterial.dispose(); this.spray?.dispose(); this.group.removeFromParent() }
}
const V5 = new T.Vector3(), V6 = new T.Vector3(), Q2 = new T.Quaternion(), AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], ENDS = [-1, 1, 0]

// ---- dust off the sand and drops of water: soft dots that fly, fall and fade, all in one draw and only while there are any
const MOST = 72
class Spray {
  constructor(kit) {
    this.clock = 0; this.until = 0; this.next = 0; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = MOST
    this.from = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.go = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.how = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); g.setAttribute('from', this.from); g.setAttribute('go', this.go); g.setAttribute('how', this.how); this.now = { value: 0 }
    const m = kit.puff ||= new T.MeshLambertMaterial({ transparent: true, depthWrite: false }); this.mat = m.clone(); this.mat.onBeforeCompile = s => { s.uniforms.now = this.now; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 from, go, how; uniform float now; varying vec3 vPuff; varying float vWet;').replace('#include <project_vertex>', `float age = (now - from.w) / go.w; bool on = age >= 0. && age < 1.; float s = now - from.w; vWet = how.y; vec3 c = from.xyz + go.xyz * (how.y > .5 ? s : (1. - exp(-s * 3.)) / 3.) - vec3(0., how.y > .5 ? 4.9 * s * s : 0., 0.);
vec4 mvPosition = modelViewMatrix * vec4(c, 1.); mvPosition.xy += position.xy * how.x * (how.y > .5 ? 1. : .5 + age * 1.6) * (on ? 1. : 0.); gl_Position = projectionMatrix * mvPosition; vPuff = vec3(position.xy, on ? (how.y > .5 ? 1. - age * age : (1. - age) * (1. - age)) * how.z : 0.);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPuff; varying float vWet;').replace('#include <color_fragment>', 'float d = dot(vPuff.xy, vPuff.xy); if (d > 1.) discard; diffuseColor.a = vPuff.z * (1. - d) * (vWet > .5 ? 1.4 : 1. - d); diffuseColor.rgb = vWet > .5 ? vec3(.82, .9, .95) : vec3(.5, .42, .31);') }
    this.mat.customProgramCacheKey = () => 'puff'; this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3
  }
  burst(x, y, z, n, kind, k) {
    const wet = kind === 'water'; for (let i = 0; i < n; i++) { const j = this.next = (this.next + 1) % MOST, a = Math.random() * 6.283, r = Math.random(); this.from.setXYZW(j, x + (Math.random() - .5) * (wet ? .5 : .2), y, z + (Math.random() - .5) * (wet ? .4 : .12), this.clock); wet ? this.go.setXYZW(j, Math.cos(a) * r * 1.4 * k, (1.4 + Math.random() * 2.4) * k, Math.sin(a) * r * 1.1 * k + .7, .45 + Math.random() * .4) : this.go.setXYZW(j, Math.cos(a) * (.2 + r * .7) * k, .15 + Math.random() * .5 * k, Math.sin(a) * (.2 + r * .6) * k, .7 + Math.random() * .8); this.how.setXYZW(j, wet ? .012 + Math.random() * .03 : .09 + Math.random() * .14, wet ? 1 : 0, wet ? .85 : .25 + .3 * k, 0) }
    this.from.needsUpdate = this.go.needsUpdate = this.how.needsUpdate = true; this.until = this.clock + 1.6; this.mesh.visible = true
  }
  update(dt) { this.clock += dt; this.now.value = this.clock; const on = this.clock < this.until; if (this.mesh.visible !== on) this.mesh.visible = on; return on }
  stop() { this.until = 0; this.mesh.visible = false }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose() }
}

// The start and finish: a red flag on the right, a white one on the left, and a board with S or F by each. Put its group where the line is, heading the way it is crossed
export function makeLine(kit, letter, width = 9) {
  const group = new T.Group(), still = stillParts(), { m, d } = showMaterial(kit.maps, still, kit.quality, kit.time); const mesh = new T.Mesh(new T.BufferGeometry(), m); mesh.customDepthMaterial = d; mesh.castShadow = mesh.receiveShadow = true; mesh.onBeforeRender = () => { kit.time.value = performance.now() / 1000 % 5000 }; group.add(mesh)
  // Moves it: line.set({ x, z, heading, width })
  group.set = ({ x = 0, z = 0, heading = 0, width: w = width } = {}) => {
    const b = kit.pile.clear(9); for (const k of [1, -1]) { const X = k * w / 2; b.look('paint', '#f3f0e6', .5); b.at(X, 0, 0); b.turned([[.17, 0], [.17, .03], [.05, .06], [.025, .1]], 10); b.pop(); flag(b, X, .05, 0, k > 0 ? '#faf8f2' : RED, heading, 1.75); b.at(X + k * .5, 0, 0, Math.PI); b.look('paint', '#12502f', .5); b.box(-.18, .16, 0, .04, .32, .05, 1, 'y-'); b.box(.18, .16, 0, .04, .32, .05, 1, 'y-'); b.box(0, .56, 0, .5, .5, .045); b.colour('#fbf9f2'); b.box(0, .56, .024, .45, .45, .004, 0, 'z-'); sayNumber(b, letter, .56, .44, '#0c0c0e', .037); b.pop() }
    mesh.geometry.dispose(); mesh.geometry = b.geometry(); group.position.set(x, 0, z); group.rotation.y = heading; return group
  }
  group.dispose = () => { mesh.geometry.dispose(); m.dispose(); d.dispose(); group.removeFromParent() }; return group.set()
}
