// Can every natural fence in the fields be jumped at walk, trot, canter and gallop, from both sides?
import { makeLand } from '../parts/country/land.js'
import { Horse } from '../src/ride.js'
const L = makeLand(), natural = j => { const s = Math.sin(j.heading), c = Math.cos(j.heading), at = (m, more) => ({ kind: j.kind, x: j.x + s * m, z: j.z + c * m, heading: j.heading, h: j.h, spread: j.spread, width: j.width || 3.5, both: true, ...more }); return j.kind === 'bank' ? [at(-j.spread / 2, { spread: .2 }), at(j.spread / 2 - .2, { spread: .2 })] : [at(-j.spread / 2)] }
const all = L.jumps.flatMap(natural); let bad = 0, n = 0
for (const j of L.jumps) for (const dir of [0, Math.PI]) for (const g of [1, 2, 3, 4]) {
  const h = new Horse({ ground: L.ground, surface: L.surface, blocks: L.blocks }), hd = j.heading + dir, m = 22 + j.spread / 2; h.free = true; h.in.gait = g; h.targets = all; const seen = []; h.on = (w, d) => { if (w !== 'ask' && w !== 'touch') seen.push(w + (d?.f?.kind ? ':' + d.f.kind : '')) }
  const p = { x: j.x - Math.sin(hd) * m, z: j.z - Math.cos(hd) * m, heading: hd }; h.put(p, [0, 1.6, 3.6, 5.8, 10][g]); let t = 0, past = false, worst = 0, y = h.s.y
  while (t < 40 && !past) { t += 1 / 60; h.step(1 / 60); worst = Math.max(worst, Math.abs(h.s.y - y)); y = h.s.y; const along = (h.s.x - j.x) * Math.sin(hd) + (h.s.z - j.z) * Math.cos(hd); if (along > 9 + j.spread / 2) past = true }
  n++; const jumped = seen.filter(e => e.startsWith('land')).length; if (!past || !jumped || worst > .16) { bad++; console.log(j.id, j.kind, dir ? 'back' : 'front', ['', 'walk', 'trot', 'canter', 'gallop'][g], past ? 'got past' : 'STUCK at ' + h.s.x.toFixed(1) + ',' + h.s.z.toFixed(1), 'jumps', jumped, 'biggest step in height', worst.toFixed(2), [...new Set(seen)].join(' ')) }
}
console.log(n, 'tries,', bad, 'odd')
