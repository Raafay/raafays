import { course, height } from '../src/course.js'
import * as R from '../src/rules.js'
import { writeFileSync } from 'node:fs'
let t = performance.now(), worst = 0, n = 0; const kinds = {}, len = [], strides = {}
for (let s = 0; s < 120; s++) for (let r = 1; r <= 7; r++) { const a = performance.now(), c = course(s * 7919 + 13, r), d = performance.now() - a; worst = Math.max(worst, d); n++; len.push(c.length)
  for (const f of [...c.fences, c.joker]) { kinds[f.kind] = (kinds[f.kind] || 0) + 1; if (f.h > R.TALLEST || f.spread > (f.kind === 'water' ? 4 : f.kind === 'triple' ? 2.2 : 2)) console.log('too big', f) }
  c.legs.forEach(l => strides[l.strides] = (strides[l.strides] || 0) + 1); if (c.length > 600) console.log('too long', c.length) }
console.log(n, 'courses', ((performance.now() - t) / n).toFixed(1), 'ms each, worst', worst.toFixed(0), 'length', Math.min(...len), len.reduce((a, b) => a + b) / n | 0, Math.max(...len), JSON.stringify(kinds), JSON.stringify(strides)); console.log([1, 5, 10, 15, 20, 30, 40, 50, 60].map(n => n + ':' + height(n).toFixed(2)).join(' '))
let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="980" font-family="Arial"><rect width="100%" height="100%" fill="#fff"/>'
for (let i = 0; i < 6; i++) { const c = course(1000 + i * 37, [1, 1, 2, 3, 4, 6][i]), ox = 250 + (i % 3) * 500, oy = 170 + (i / 3 | 0) * 490 - 0, k = 4.7, X = x => ox - x * k, Z = z => oy + z * k // seen from above with +x to the left, as the rider would draw it facing +z down the page
  svg += `<rect x="${X(50)}" y="${Z(-32)}" width="${100 * k}" height="${64 * k}" fill="#f3e7cf" stroke="#999"/><polyline fill="none" stroke="#c33" stroke-width="1.4" stroke-dasharray="5 3" points="${c.path.map(p => X(p.x) + ',' + Z(p.z)).join(' ')}"/>`
  for (const f of [...c.fences, c.joker]) { const co = Math.cos(f.heading), si = Math.sin(f.heading); for (const o of f.spread ? [0, f.spread] : [0]) { const x = f.x + si * o, z = f.z + co * o; svg += `<line x1="${X(x + co * 1.75)}" y1="${Z(z - si * 1.75)}" x2="${X(x - co * 1.75)}" y2="${Z(z + si * 1.75)}" stroke="${f.joker ? '#d90' : f.kind === 'water' ? '#28c' : '#123'}" stroke-width="3"/>` } svg += `<text x="${X(f.x - si * 2.4)}" y="${Z(f.z - co * 2.4) + 4}" font-size="13" text-anchor="middle" fill="#000">${f.joker ? 'J' : f.n}</text>` }
  for (const [l, q] of [['S', c.start], ['F', c.finish]]) svg += `<text x="${X(q.x)}" y="${Z(q.z)}" fill="#080" font-size="15" font-weight="bold">${l}</text>`; svg += `<circle cx="${X(c.from.x)}" cy="${Z(c.from.z)}" r="4" fill="#080"/>`
  svg += `<text x="${X(48)}" y="${Z(-32) - 8}" font-size="14">round ${c.round}, ${c.length} m, ${c.allowed / 1000} s at ${c.speed} m/min. ${c.fences.map(f => f.kind[0] + f.h.toFixed(2) + (f.spread ? '/' + f.spread.toFixed(1) : '')).join(' ').slice(0, 92)}</text>` }
writeFileSync('./plans.svg', svg + '</svg>')
