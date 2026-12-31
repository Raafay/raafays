// Works out where a ride should set off from near each place, going each way: the nearest spot that is straight to begin with and stays easy for as long
// as possible with the throttle held open. It has to suit somebody on their own, from the spot itself, and a race, whose start line is 140 m further on.
//   node tools/starts.mjs        prints the CLEAR table for places.js, which has to be emptied first
import { readFileSync } from 'node:fs'
import { Road } from '../road.js'
import { another } from '../back.js'
import { places, size, along, ROUND } from '../places.js'
import { BIKES, pull } from '../rider.js'
const MPH = .44704, B = BIKES.super, ENOUGH = 6, WORTH = .8
const tight = (r, a, b) => { let k = 1e-5; for (let i = Math.max(1, Math.floor(a / 16) + 40); i <= Math.floor(b / 16) + 40; i++) k = Math.max(k, Math.abs(r.K[i])); return 1 / k } // the sharpest it gets, as the radius in metres
function open(r, s, v) { // seconds of full throttle before a bend pulls at more than 4.5 m/s2
  let t = 0; for (; t < 14 && s < r.length; t += .05) { const i = Math.max(1, Math.floor(s / 16) + 40); if (v * v * Math.max(Math.abs(r.K[i]), Math.abs(r.K[i + 1])) > 4.5) return t; v = Math.min(B.top * MPH, v + Math.max(0, pull(B, v)) * .05); s += v * .05 } return 14
}
const drops = (r, a, b) => { let was = r.at(a, {}).n; for (let s = a; s <= b; s += 16) { const n = r.at(s, {}).n; if (n < was - .2) return true; was = Math.max(was, n) } return false } // whether a lane ends
function score(r, s) {
  if (s < 0 || s > r.length - 700) return -20; const near = tight(r, s, s + 130), next = tight(r, s + 130, s + 270), w = {}; let q = Math.min(open(r, s + 4, 22), open(r, s + 140, 24) + .8, 9)
  if (near < 420) q -= 1 + (420 - near) / 60; if (next < 300) q -= (300 - next) / 60; for (const d of [0, 60, 120, 200]) { r.at(s + d, w); if (w.tunnel) q -= .8; if (w.round) q -= 2 } return drops(r, s, s + 260) ? q - 1.2 : q
}
const out = {}; for (const id of ['a406', 'm62', 'm25']) {
  const base = new Road(new Uint8Array(readFileSync(new URL(`../roads/${id}.road`, import.meta.url)))), L = size(id), P = places(id), round = ROUND[id], made = {}; out[id] = {}
  for (const p of P) for (const back of [false, true]) {
    const o = (round ? [0, L / 2] : [0]).map(start => ({ back, start })).sort((a, b) => { const q = o => { const s = along(L, round, o).there(p.s); return Math.min(s, L - s) }; return q(b) - q(a) })[0], r = back || o.start ? made[[back, o.start]] ||= another(base, o) : base, s0 = along(L, round, o).there(p.s), was = score(r, s0)
    if (!round && was < -19 && p === (back ? P[0] : P.at(-1))) continue // the end of the road: nobody sets off from there
    let best = null; for (let d = 0; d <= 880; d += 16) for (const k of d && d <= 208 ? [1, -1] : [1]) { const raw = score(r, s0 + k * d), q = Math.min(raw, ENOUGH) - d * .0015; if (!best || q > best.q + 1e-6) best = { q, raw, d: k * d } }
    if (best.d && best.raw > was + WORTH) (out[id][p.id] ||= [0, 0])[back ? 1 : 0] = best.d
  }
}
console.log(Object.entries(out).map(([id, o]) => `  ${id}: { ${Object.entries(o).map(([k, v]) => `${/^\w+$/.test(k) ? k : `'${k}'`}: [${v.join(', ')}]`).join(', ')} }`).join(',\n'))
