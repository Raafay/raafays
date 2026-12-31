// Turns a moment of the crash into things to draw: the bike in its parts, the rider limb by limb, and the pieces that came off.
import { JOINTS, spin } from './crash.js'
export const J = Object.fromEntries(JOINTS.map((k, i) => [k, i]))
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], one = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const flip = p => [-p[0], p[1], p[2]], frame = (x, y, z, p) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1])
const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o }
const at = (m, p) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]), way = (m, v) => [0, 1, 2].map(i => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2])
const turned = (q, p) => frame(spin(q, [1, 0, 0]), spin(q, [0, 1, 0]), spin(q, [0, 0, 1]), p), shift = (x, y, z) => frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z])
const about = (axis, a, p) => { const [x, y, z] = one(axis), c = Math.cos(a), s = Math.sin(a), t = 1 - c, m = frame([t * x * x + c, t * x * y + s * z, t * x * z - s * y], [t * x * y - s * z, t * y * y + c, t * y * z + s * x], [t * x * z + s * y, t * y * z - s * x, t * z * z + c], [0, 0, 0]); return p ? times(times(shift(...p), m), shift(-p[0], -p[1], -p[2])) : m }

// ---------- the bike, and the slower one the game used to have: where the wheels are and what the bars turn about ----------
const D = Math.PI / 180, head = (front, R, rake, trail) => { const a = rake * D, off = R * Math.sin(a) - trail * Math.cos(a); return { p: [0, front[1] - Math.sin(a) * off, front[2] - Math.cos(a) * off], u: [0, Math.cos(a), -Math.sin(a)] } }
export const SHAPES = { sport: { front: [0, .300, .715], rear: [0, .318, -.715], turn: head([0, .300, .715], .300, 24, .100) }, super: { front: [0, .300, .735], rear: [0, .330, -.735], turn: head([0, .300, .735], .300, 24.5, .103) } }

// ---------- the rider: how far each joint is from the one before it, in metres ----------
const HIP = [.090, -.010, .005], SHOULDER = [.178, .425, .040], NECK = [0, .505, .072], GRIP = [-.020, -.336, 0], CHEST = [0, .300, .030], CROWN = [0, .155, .030], ANKLE = [0, -.420, 0]
const hints = {}, poses = {}
// The pose file says how he sits on each bike. From it come the places of his joints, and which way his hands, elbows and knees point.
export function learn(file) {
  for (const [k, p] of Object.entries(file)) {
    const T = p.rider_torso, id = k.replace('bike_', ''), R = { pelvis: at(T, [0, 0, 0]), chest: at(T, CHEST), neck: at(T, NECK), head: at(p.rider_head, CROWN), shR: at(T, SHOULDER), elR: at(p.rider_fore, [0, 0, 0]), haR: at(p.rider_fore, GRIP), hiR: at(T, HIP), knR: at(p.rider_shin, [0, 0, 0]), foR: at(p.rider_shin, ANKLE) }
    for (const j of ['sh', 'el', 'ha', 'hi', 'kn', 'fo']) R[j + 'L'] = flip(R[j + 'R']); poses[id] = R
    const local = v => [0, 1, 2].map(i => T[i * 4] * v[0] + T[i * 4 + 1] * v[1] + T[i * 4 + 2] * v[2]); hints[id] = { head: local([p.rider_head[8], p.rider_head[9], p.rider_head[10]]), arm: local([p.rider_arm[8], p.rider_arm[9], p.rider_arm[10]]), fore: local([p.rider_fore[8], p.rider_fore[9], p.rider_fore[10]]), thigh: local([p.rider_thigh[8], p.rider_thigh[9], p.rider_thigh[10]]), shin: local([p.rider_shin[8], p.rider_shin[9], p.rider_shin[10]]) }
  }
}
export const seat = id => poses[id] || poses.sport
// A frame at a, whose own direction `loc` points at b and whose z lies as near as it can to `z`.
function hang(a, b, loc, z) { const e = one(loc), s = one(sub([0, 0, 1], [e[0] * e[2], e[1] * e[2], e[2] * e[2]])), V = one(sub(b, a)), W = one(add(z, V, -dot(z, V))), c = cross(e, s), C = cross(V, W), col = i => [0, 1, 2].map(r => V[r] * e[i] + W[r] * s[i] + C[r] * c[i]); return frame(col(0), col(1), col(2), a) }

function body(P, h) {
  const mid = (a, b) => [(P[J[a]][0] + P[J[b]][0]) / 2, (P[J[a]][1] + P[J[b]][1]) / 2, (P[J[a]][2] + P[J[b]][2]) / 2], pelvis = mid('hiL', 'hiR'), neck = P[J.neck], across = one(add(sub(P[J.shR], P[J.shL]), sub(P[J.hiR], P[J.hiL]))), up = one(sub(neck, pelvis)), x = one(add(across, up, -dot(across, up))), z = cross(x, up), a = Math.atan2(NECK[2], NECK[1]), y = add(up.map(v => v * Math.cos(a)), z, -Math.sin(a)), f = add(up.map(v => v * Math.sin(a)), z, Math.cos(a)), T = frame(x, y, f, add(pelvis, y, .010))
  const out = [['rider_torso', T], ['rider_head', hang(neck, P[J.head], CROWN, way(T, h.head))]]
  for (const s of ['R', 'L']) { // both sides are worked out as his right, then the left is turned round
    const k = s === 'L', p = j => k ? flip(P[J[j + s]]) : P[J[j + s]], t = k ? frame(flip(x).map(v => -v), flip(y), flip(f), [0, 0, 0]) : T, w = v => way(t, v), put = (name, m) => { if (k) for (let i = 0; i < 16; i += 4) m[i] = -m[i]; out.push([name, m]) }
    put('rider_arm', hang(p('sh'), p('el'), [0, -1, 0], w(h.arm))); put('rider_fore', hang(p('el'), p('ha'), GRIP, w(h.fore)))
    const H = p('hi'), K = p('kn'), F = p('fo'), bend = sub(K, add(H, sub(F, H), dot(sub(K, H), sub(F, H)) / Math.max(dot(sub(F, H), sub(F, H)), 1e-4))), l = Math.hypot(...bend), q = Math.min(1, l / .08), front = one(add(w(h.thigh).map(v => v * (1 - q)), one(bend), q)) // knees only bend one way, so his shins point the way they bend
    put('rider_thigh', hang(H, K, [0, -1, 0], front)); put('rider_shin', hang(K, F, ANKLE, one(add(front, w(h.shin), .4))))
  }
  return out
}

// ---------- everything for one picture ----------
// Where a bike stands, which way it faces and how far over it is, for a bike drawn in one piece.
export const stand = (m, o) => times(turned(m.bike.q, [m.bike.p[0], m.bike.p[1], m.bike.p[2] + o.at - o.s]), shift(0, -.56, 0))
export function dress(m, o) {
  const list = [], z = o.at - o.s, S = SHAPES[o.bike] || SHAPES.sport, up = [m.bike.p[0], m.bike.p[1], m.bike.p[2] + z], B = times(turned(m.bike.q, up), shift(0, -.56, 0)), rel = o.v - (m.bike.v[2] || 0), n = 'bike_' + o.bike, dark = o.dark = []
  const bent = m.flung ? Math.min(.24, (o.closing || 0) * .007) * Math.min(1, (m.t ?? 9) / .06) : 0, bars = times(about(S.turn.u, -(m.steer || 0), S.turn.p), bent ? about([1, 0, 0], bent, [0, .95, .42]) : shift(0, 0, 0)), F = times(B, bars), on = (m.off ? 0 : 8) | (m.brake ? 1 : 0)
  list.push({ name: n, at: B, on, rel, kind: 0 }, { name: n + '_front', at: F, on, rel }, { name: n + '_wheel_f', at: times(times(F, shift(...S.front)), about([1, 0, 0], m.wheel[0] % 6.2832)), on, rel }, { name: n + '_wheel_r', at: times(times(B, shift(...S.rear)), about([1, 0, 0], m.wheel[1] % 6.2832)), on, rel })
  const fw = spin(m.bike.q, [0, 0, 1]), side = spin(m.bike.q, [1, 0, 0]), low = Math.max(0, 1 - Math.max(0, up[1] - .6) * .8); dark.push({ x: up[0], d: up[2], turn: Math.atan2(fw[0], fw[2]), w: .16 + .40 * Math.abs(side[1]), l: .55 + .45 * Math.hypot(fw[0], fw[2]), k: .72 * low })
  if (o.rider !== false) {
    const s = seat(o.bike), P = (m.rider || JOINTS.map(j => { const p = spin(m.bike.q, add(s[j], [0, -.56, 0])); return [p[0] + m.bike.p[0], p[1] + m.bike.p[1], p[2] + m.bike.p[2]] })).map(p => [p[0], p[1], p[2] + z]), v = m.rider ? o.v - (m.ran || 0) : rel; for (const [name, at] of body(P, hints[o.bike] || hints.sport)) list.push({ name, at, on: 0, rel: v })
    if (m.rider) { const c = P[J.chest], h = P[J.hiR], a = P[J.neck], b = P[J.foR]; dark.push({ x: (c[0] + h[0]) / 2, d: (c[2] + h[2]) / 2, turn: Math.atan2(a[0] - b[0], a[2] - b[2]), w: .18, l: .6, k: .62 * Math.max(0, 1 - Math.max(0, c[1] - .25) * .7) }) }
  }
  for (const b of m.bits) list.push({ name: 'bit_' + b.kind, at: turned(b.q, [b.p[0], b.p[1], b.p[2] + z]), on: 0, rel: o.v })
  return list
}
