// Hopping about on the islands and the rainbows, and landing on hillsides. Nobody should ever fall through, hang about in the air or come down with a bump.
//   node tests/land.mjs
import { Horse } from '../src/ride.js'
import { dice } from '../src/track.js'
import { flier } from '../src/look.js'
import { makeLand } from '../parts/country/land.js'
import { ISLANDS, makeWide, bows } from '../parts/country/wide.js'
const L = makeLand(), W = await makeWide(L), o = {}, world = { ground: W.ground, surface: W.surface, airborne: W.airborne, bank: W.bank, brink: () => ({ out: 0 }), blocks: (x, z, r, out, y, wings) => { let hit = false; if (W.mine(x, z) && !(y > 150) && L.blocks(x, z, r, o)) { x = o.x; z = o.z; hit = true } if (W.blocks(x, z, r, o, y, wings)) { x = o.x; z = o.z; hit = true } if (hit) { out.x = x; out.z = z } return hit } }
// A hop every second and a half, standing on an island or riding along a rainbow
let fell = 0, hops = 0, where = []; const hop = (h, name, secs = 12) => { const y0 = h.s.y; let low = 0; for (let i = 0; i < 60 * secs; i++) { if (i % 90 === 40) { h.ask(); hops++ } h.step(1 / 60); low = Math.max(low, W.ground(h.s.x, h.s.z, 1e9) - h.s.y) } if (low > 2 || h.s.y < 150) { fell++; where.push(`${name} from ${y0.toFixed(0)} to ${h.s.y.toFixed(0)}`) } }
for (const ride of ['own', 'unicorn', 'dragon-fire']) { for (const [i, q] of ISLANDS.entries()) { const h = new Horse(world); h.free = true; h.wings = ride === 'own' ? null : flier({ ride }); h.put({ x: q.x + 6, z: q.z + q.r * .35, heading: i, sky: true }, 0); h.in.gait = 3; h.in.steer = .55; hop(h, `${ride}, island ${i}`) }
  for (const [i, b] of bows.entries()) { const h = new Horse(world); h.free = true; h.wings = ride === 'own' ? null : flier({ ride }); h.put({ x: b.ax + b.s * b.long * .1, z: b.az + b.c * b.long * .1, heading: b.heading, y: 1e9 }, 0); h.in.gait = 2; hop(h, `${ride}, rainbow ${i}`, 9) } }
console.log(`hops ${hops}, fell through ${fell} of ${3 * (ISLANDS.length + bows.length)}`, where.slice(0, 4).join('; '))
// Let go over every sort of hillside, on everything that flies, going along at different speeds
const rows = new Map(), slopeAt = (x, z) => Math.hypot(W.low(x + 3, z) - W.low(x - 3, z), W.low(x, z + 3) - W.low(x, z - 3)) / 6; let late = 0, all = 0, bump = 0, jolt = 0
for (const ride of ['unicorn', 'pegasus', 'dragon-fire']) for (let k = 0; k < 700; k++) {
  const rng = dice(k * 13 + ride.length), a = rng() * 6.283, r = Math.sqrt(rng()) * 1500, x = 300 + Math.sin(a) * r, z = Math.cos(a) * r; if (W.surface(x, z) === 'water') continue; const h = new Horse(world), s = h.s; h.free = true; h.wings = flier({ ride }); h.put({ x, z, heading: rng() * 6.283 }, 0); h.up(); h.in.gait = 3; h.in.lift = .5; for (let i = 0; i < 60 * 3; i++) h.step(1 / 60); h.in.lift = 0; for (let i = 0; i < 60 * 1; i++) h.step(1 / 60)
  h.in.gait = 0; let t = 0, hit = 0, py = s.y, pv = null, worst = 0, high = s.y - W.ground(s.x, s.z, s.y); while (h.flying && t < 60) { const v0 = s.vy; h.step(1 / 60); t += 1 / 60; if (!h.flying) hit = v0 - 0; const v = (s.y - py) * 60; if (pv !== null) worst = Math.max(worst, Math.abs(v - pv)); pv = v; py = s.y } if (W.surface(s.x, s.z) === 'water') continue
  const sl = slopeAt(s.x, s.z), b = sl < .1 ? 'flat' : sl < .25 ? 'gentle' : sl < .5 ? 'hill' : sl < .9 ? 'steep' : 'very steep', g = rows.get(b) || { n: 0, t: [], late: 0, jolt: [], high: [] }; rows.set(b, g); g.n++; g.t.push(t); g.high.push(high); g.jolt.push(worst); if (t > 14) g.late++; all++; if (t > 14) late++
}
const mid = (a, p = .5) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)]
for (const b of ['flat', 'gentle', 'hill', 'steep', 'very steep']) { const g = rows.get(b); if (g) console.log(`${b.padEnd(11)} ${String(g.n).padStart(4)}  from ${mid(g.high).toFixed(0)} m up, down in ${mid(g.t).toFixed(1)} s, nine in ten within ${mid(g.t, .9).toFixed(1)}, longest ${mid(g.t, 1).toFixed(0)}. Over 14 s: ${g.late}. Biggest jerk, metres a second in one frame: usually ${mid(g.jolt).toFixed(2)}, worst ${mid(g.jolt, 1).toFixed(2)}`) }
if (fell || late > all * .012) process.exitCode = 1
