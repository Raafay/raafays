// The same road the other way. The road files hold both carriageways: ours, and the one coming towards us with its own lanes, slip roads,
// heights and banks. Here the two change places. s runs from the other end, left becomes right, and everything standing beside the road is
// turned round with it. On a road that goes in a circle, the start line can be moved too, so that nobody ever has to ride across it.
import { Road } from './road.js'
import { along } from './places.js'
import { RIGHT, STEP } from './shaders.js'
const SPARE = 40, WALL_L = 8, WALL_R = 16, { max, min, abs, round, floor, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t
const OURS = new Set(['sign', 'board', 'phone', 'ends']) // put up for riders going the first way, so no use to anyone coming back

// Takes the corners off a line of numbers: no point ends up more than `most` out of line with its neighbours. Only looks at what still needs doing.
function ease(a, most, at, last) {
  let list = [], next = []; const seen = new Int32Array(a.length), bend = i => a[at(i - 1)] + a[at(i + 1)] - 2 * a[i]; for (let i = 0; i < last; i++) if (abs(bend(i)) > most) list.push(i)
  for (let n = 1; list.length && n < 9000; n++) { for (const i of list) { const d = bend(i); if (abs(d) > most) a[i] += (d - Math.sign(d) * most) * .4 } for (const i of list) for (let k = -1; k < 2; k++) { const j = at(i + k); if (seen[j] !== n && abs(bend(j)) > most * 1.001) { seen[j] = n; next.push(j) } } const was = list; list = next; next = was; next.length = 0 }
}

// `back` turns the road round. `start` is where the start line goes on a circular road, in metres along the road file.
export function another(road, { back = false, start = 0 } = {}) {
  const C = road.C, P = road.count - SPARE - 160, loop = road.loop, last = P - 1, lw = road.lw, k0 = round(start / STEP), L = last * STEP, { there, home } = along(L, loop, { back, start: k0 * STEP })
  const from = j => { const i = back ? last - j + k0 : j + k0; return loop ? ((i % last) + last) % last : i } // which point of the old road is point j of the new one

  // How far the other carriageway is from ours, eased so that nobody has to swerve. Where there isn't one, or where it goes off on its
  // own, the way back uses our side of the road instead.
  const none = new Uint8Array(P), gap = new Float32Array(P), c = new Float32Array(P), rise = new Float32Array(P)
  for (let i = 0; i < P; i++) { gap[i] = C.gap[i + SPARE]; none[i] = C.n2[i + SPARE] < .5 ? 1 : 0 }
  const at = i => loop ? ((i % last) + last) % last : clamp(i, 0, last)
  for (let i = 0; i < P; i++) if (none[i] === 1) for (const way of [-1, 1]) for (let n = 1; n < 90; n++) { const j = at(i + way * n), few = n < 45 && C.n2[j + SPARE] < C.n[j + SPARE] - .5; if (none[j] === 1 || !few && gap[j] < 20 && gap[at(j + way * 3)] < 20) break; none[j] = 2 }
  if (loop) none[last] = none[0] = max(none[0], none[last]); for (let i = 0; i < P; i++) { rise[i] = none[i] ? 0 : C.h2[i + SPARE]; c[i] = 2 * RIGHT + (none[i] ? -round(C.n[i + SPARE]) * lw : gap[i]) }
  if (back) { ease(c, road.label[0] === 'M' ? .20 : .55, at, last); ease(rise, .12, at, last); if (loop) { c[last] = c[0]; rise[last] = rise[0] } }

  // ---------- the line on the map, and what changes along it ----------
  const E = new Float64Array(P), Q = new Float64Array(P), H = new Float32Array(P), cols = {}, col = (k, f, wide = 1) => { const o = cols[k] = new Float32Array(P * wide); for (let j = 0; j < P; j++) { const i = from(j); if (wide === 1) o[j] = f(i + SPARE, i); else for (let q = 0; q < wide; q++) o[j * wide + q] = f(i + SPARE, i, q) } }
  const up = i => rise[i], apart = i => c[i] - 2 * RIGHT, joined = i => none[i] || apart(i) < min(1, gap[i] - .8) // how much higher the way back is than our side, how far it is from it, and whether the two are the same bit of road
  for (let j = 0; j < P; j++) { const i = from(j), k = i + SPARE, t = road.T[k], x = back ? c[i] : 0; E[j] = road.E[k] + x * Math.cos(t); Q[j] = road.Q[k] - x * Math.sin(t); H[j] = road.H[k] + (back ? up(i) : 0) }
  if (!back) for (const k of ['n', 'sh', 'gap', 'n2', 'sh2', 'div', 'lim', 'fl', 'slx', 'slw', 'slh', 'slk', 'srx', 'srw', 'srh', 'srk', 'h2', 'gm']) col(k, i => C[k][i])
  else {
    const swap = { sh: 'sh2', sh2: 'sh', slx: 'srx', slw: 'srw', slk: 'srk', srx: 'slx', srw: 'slw', srk: 'slk' }; for (const [k, was] of Object.entries(swap)) col(k, i => C[was][i])
    for (const k of ['div', 'lim']) col(k, i => C[k][i]); col('fl', i => { const f = C.fl[i]; return f & ~(WALL_L | WALL_R) | (f & WALL_L ? WALL_R : 0) | (f & WALL_R ? WALL_L : 0) })
    col('n', (k, i) => none[i] ? C.n[k] : max(1, C.n2[k])); col('n2', (k, i) => joined(i) ? 0 : C.n[k]);
    const N_ = cols.n, edge = j => j > 0 && j < P && !!none[from(j)] !== !!none[from(j - 1)]; for (let j = 1; j < P; j++) if (edge(j)) { const a = max(0, j - 40), b = min(P - 1, j + 40); for (let q = a + 1; q <= b; q++) N_[q] = min(N_[q], N_[q - 1] + .2); for (let q = b - 1; q >= a; q--) N_[q] = min(N_[q], N_[q + 1] + .2) } // where it goes over to our side of the road, lanes come and go gradually
    col('gap', (k, i) => joined(i) ? 2 : max(.3, apart(i))); col('h2', (k, i) => -up(i)); col('gm', (k, i) => C.gm[k] - up(i)); col('slh', (k, i) => C.srh[k] - up(i)); col('srh', (k, i) => C.slh[k] - up(i))
  }
  for (const [k, was] of back ? [['wl', 'wr'], ['wr', 'wl'], ['tl', 'tr'], ['tr', 'tl'], ['fm', 'fm']] : ['wl', 'wr', 'tl', 'tr', 'fm'].map(k => [k, k])) col(k, i => C[was][i] * 255)
  col('gl', (k, i, q) => back ? C.gr[k * 8 + q] - up(i) : C.gl[k * 8 + q], 8); col('gr', (k, i, q) => back ? C.gl[k * 8 + q] - up(i) : C.gr[k * 8 + q], 8)
  if (road.hz) { const n = road.hz.length / 72, m = cols.hz = new Float32Array(road.hz.length); for (let a = 0; a < n; a++) { const s = (back ? L - a * 512 : a * 512) + k0 * STEP, w = loop ? ((s % L) + L) % L : clamp(s, 0, L), f = clamp(w / 512, 0, n - 1.001), i = floor(f), t = f - i; for (let q = 0; q < 72; q++) m[a * 72 + q] = mix(road.hz[i * 72 + q], road.hz[(i + 1) * 72 + q], t) } }

  // ---------- where anything beside the road has got to ----------
  // Things keep their distance from the carriageway they stand next to. Only where the way back has been eased a long way over do they stay put on the map.
  const part = (a, s) => { const f = clamp(loop ? ((s % L) + L) % L : s, 0, L) / STEP, i = min(last - 1, floor(f)); return mix(a[i], a[i + 1], f - i) }
  const across = back ? (s, x) => { const g = part(gap, s), d = part(c, s) - 2 * RIGHT - g, far = g + d * clamp((abs(d) - 4) / 8, 0, 1), t = clamp((x - RIGHT) / max(g, .5), 0, 1); return 2 * RIGHT + mix(g + d, far, t) - x } : (s, x) => x
  const turn = back ? PI : 0, twice = (s, o, add) => { add(s, o); if (!loop) return; if (s < 1700) add(s + L, o); if (s > L - 700) add(s - L, o) } // on a circle, both ends show a little of what is past the join

  const N = road.homes, homes = [], w = {}; for (let i = 0; i < N.n; i++) {
    const s0 = N.s[i]; if (loop && (s0 >= L || s0 < 0)) continue; twice(there(s0), i, s => { const x = across(s0, N.x[i]); homes.push({ s, x, y: N.y[i] + (x > RIGHT + 5 ? cols.h2[at(round(s / STEP))] : 0), l: N.l[i], d: N.d[i], h: N.h[i], a: (N.a[i] + (back ? 128 : 0)) % 256, k: N.k[i], t: N.t[i] }) })
  }
  const things = [], move = t => {
    const o = { ...t }; if (t.x != null) o.x = t.k === 'place' && abs(t.x) < 15 ? 0 : across(t.s, t.x); if (t.x0 != null) { const a = across(t.s, t.x0), b = across(t.s, t.x1); o.x0 = min(a, b); o.x1 = max(a, b) } if (back) { if (t.side) o.side = { l: 'r', r: 'l' }[t.side] || t.side; if (t.k === 'gantry') { delete o.art; delete o.lanes } }
    const long = (t.s1 ?? t.s) - t.s; return [there(back ? t.s + long : t.s), o, long]
  }
  for (const t of road.bare || road.things) { if (back && OURS.has(t.k) || loop && (t.s >= L || t.s < 0)) continue; const [s, o, long] = move(t); twice(s, o, s => things.push({ ...o, s, ...(t.s1 != null ? { s1: s + long } : {}) })) }

  // ---------- junctions, places and stops ----------
  const near = (code, s, ways) => ways.filter(q => q.code === code && abs(q.mid - s) < 1500 && (code === 1 ? q.mid > s - 300 : q.mid < s + 300)), ranges = [] // the other side's slip roads: where each runs along beside the road
  if (back) for (let i = SPARE; i < SPARE + P; i++) if (C.srk[i]) { let z = i, a = -1, b = -1; while (z + 1 < SPARE + P && C.srk[z + 1] === C.srk[i]) z++; for (let q = i; q <= z; q++) if (C.srx[q] < C.srw[q] * .5 + .9) { if (a < 0) a = q; b = q } if (a >= 0) ranges.push({ code: C.srk[i], mid: ((i + z) / 2 - SPARE) * STEP, a: (a - SPARE) * STEP - 8, b: (b - SPARE) * STEP + 8 }); i = z }
  const mine = new Map(); for (const q of ranges) { let best = null; for (const j of road.junctions) if (near(q.code, j.s, [q]).length && (!best || abs(j.s - q.mid) < abs(best.s - q.mid))) best = j; if (best) (mine.get(best) || mine.set(best, []).get(best)).push(q) }
  const junctions = road.junctions.map(j => {
    if (!back) { const by = there(j.s) - j.s; return { ...j, s: j.s + by, off: j.off && j.off.map(v => v + by), on: j.on && j.on.map(v => v + by) } }
    const all = mine.get(j) || [], pick = (code, last_) => { const l = all.filter(q => q.code === code).sort((p, q) => p.a - q.a), q = last_ ? l[0] : l.at(-1); return q ? [L - q.b, L - q.a].map(v => v + (there(j.s) - (L - j.s))) : null }; return { ...j, s: there(j.s), off: pick(1), on: pick(2, true) }
  }).sort((a, b) => a.s - b.s)
  const list = road.areas, areas = list.map((q, i) => ({ name: q.name, s: back ? there(min(L, list[i + 1]?.s ?? L)) : there(q.s) })).sort((a, b) => a.s - b.s); if (areas[0]?.s > 0) areas.unshift({ name: loop ? areas.at(-1).name : areas[0].name, s: 0 })
  const stops = road.stops.filter(q => q.kind !== 'start' && q.kind !== 'finish').map(q => ({ ...q, s: there(q.s) })).sort((a, b) => a.s - b.s), ends = [road.stops[0], road.stops.at(-1)]; if (back) ends.reverse(); if (loop && k0) ends.fill({ name: '' }); stops.unshift({ s: 0, name: ends[0].name, kind: 'start' }); stops.push({ s: L, name: ends[1].name, kind: 'finish' })

  const K = ['s', 'x', 'y', 'l', 'd', 'h', 'a', 'k', 't'], F = ['bs', 'bx', 'bz', 'bl', 'bd', 'bh', 'ba', 'bk', 'bt']; homes.sort((a, b) => a.s - b.s); K.forEach((k, i) => { cols[F[i]] = Float32Array.from(homes, q => q[k]) })
  const r = new Road({ head: { id: road.id, label: road.label, name: road.name, from: ends[0].name, to: ends[1].name, length: L, lw, junctions, stops, areas, things, credits: road.credits }, file: k => cols[k] || null, E, Q, H })
  Object.assign(r, { back, start: k0 * STEP, there, home })

  // barriers and open bridges as they were, but on the other hand
  for (const [k, was] of back ? [['g', 'g2'], ['g2', 'g']] : [['g', 'g'], ['g2', 'g2']]) for (let i = 0; i < r.count; i++) r.C[k][i] = C[was][from(r.from_(i) - SPARE) + SPARE]
  if (C.open) { r.C.open = new Float32Array(r.count); for (let i = 0; i < r.count; i++) r.C.open[i] = C.open[from(r.from_(i) - SPARE) + SPARE] }
  // houses that would now stand in the road have to go
  if (back) { const B = r.homes, keep = []; for (let i = 0; i < B.n; i++) { r.at(B.s[i], w); const q = Math.hypot(B.l[i], B.d[i]) * .42, R = RIGHT + w.gap + w.n2 * lw + w.shoulder2; if (B.x[i] + q < w.outer - .6 || B.x[i] - q > (w.n2 ? R : RIGHT) + .6 || w.gap > 30 && B.x[i] - q > RIGHT + 2 && B.x[i] + q < RIGHT + w.gap - 2) keep.push(i) } if (keep.length < B.n) { for (const k of K) B[k] = Float32Array.from(keep, i => B[k][i]); B.n = keep.length } }
  r.marks = marks(road.marks, { there, across, turn, L, loop, back, twice }); return r
}

// ---------- the landmarks ----------
// Most are shapes that stand somewhere, and only need turning round. Walls, kerbs, paint and buildings are gathered into long pieces that
// follow the road, so those are made again corner by corner.
const LONG = { a: 640, b: 256 }
function marks(was, { there, across, turn, L, loop, back, twice }) {
  if (!was) return null; let made = null; const strip = n => /^[ab]\d+_\d+$/.test(n), places = []
  for (const p of was.places) {
    const s0 = p.s, live = k => Object.getOwnPropertyDescriptor(p, k)?.get, get = (o, k, f) => Object.defineProperty(o, k, { get: f, enumerable: true, configurable: true })
    if (strip(p.shape)) { const [, kind, n] = /^([ab])(\d+)/.exec(p.shape), size = LONG[kind]; if (s0 === (+n + 1) * size) twice(there(back ? s0 - size : s0), p, s => places.push({ ...p, s })); continue }
    if (loop && p.e == null && !live('s') && (s0 >= L || s0 < 0)) continue // the start of the lap over again, which twice() sees to
    const make = by => { // some of them move, so they are asked where they are every time
      const q = {}; for (const k of Object.keys(p)) if (live(k)) get(q, k, () => p[k]); else q[k] = p[k]
      if (live('s') || live('x')) { get(q, 's', () => there(p.s) + by); get(q, 'x', () => across(p.s, p.x)) } else { q.s = there(s0) + by; if (p.x != null) q.x = across(s0, p.x) }
      if (p.e == null) { if (live('turn')) get(q, 'turn', () => (p.turn || 0) + turn); else q.turn = (p.turn || 0) + turn; if (p.light != null) q.light = there(p.light) + by }
      if (p.from != null) q.from = there(s0) + by - (s0 - p.from); if (p.to != null) q.to = there(s0) + by + (p.to - s0); places.push(q) // seen from as far off as it was the other way
    }; if (p.e == null) twice(there(s0), p, s => make(s - there(s0))); else make(0)
  }
  places.sort((a, b) => a.s - b.s)
  return { places, extras: null, shapes: Build => made ||= back ? { ...was.shapes(Build), ...was.strips(Build, (kind, end, v, n) => { const size = kind === 'a' ? LONG.a : LONG.b; return [v.map(p => [across(p[2], p[0]), p[1], end - size - p[2]]), [-n[0], n[1], -n[2]]] }) } : was.shapes(Build) }
}
