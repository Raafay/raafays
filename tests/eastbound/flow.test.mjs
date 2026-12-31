// The traffic for riding together: the same cars for everyone, none of them driving through another, and room to set off.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { another } from '../../single-player/eastbound/back.js'
import { trip } from '../../single-player/eastbound/places.js'
import { Drivers } from '../../single-player/eastbound/drivers.js'
import { Flow } from '../../single-player/eastbound/flow.js'
import { Rider, BIKES } from '../../single-player/eastbound/rider.js'
import { LINE } from '../../single-player/eastbound/pack.js'
const base = {}, load = id => base[id] ||= new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url))))
const RIDES = [['m62', 'j12', 'j26'], ['m62', 'j26', 'j12'], ['a406', 'chiswick', 'beckton'], ['a406', 'beckton', 'hanger-lane'], ['m25', 'j28', 'j3'], ['m25', 'j3', 'j28']].map(([id, a, b]) => { const w = trip(id, a, b, 8000); return { w, name: `${id} ${a} to ${b}`, road: w.back || w.start ? another(load(id), w) : load(id) } })
const phone = ({ w, road }, seed = 5) => { const T = new Drivers(); T.road = road; T.reset(w.from.s); T.flow = new Flow(T.view, { seed, from: w.from.s + LINE, to: w.to.s }); return T }, free = s => ({ s, x: 0, v: 40, live: true, free: true })

test('two phones that have never spoken see the same cars in the same places', () => {
  for (const ride of RIDES) {
    const A = phone(ride), B = phone(ride), C = phone(ride, 6), { w } = ride; let same = 0, not = 0, other = 0
    for (let k = 1; k < 20; k++) {
      const me = free(w.from.s + w.far * k / 20); let t = k * 41.7; A.flow.t = t; A.reset(me.s); for (let i = 0; i < 60; i++) { t += 1 / 30; A.flow.t = t; me.s += 40 / 30; A.step(1 / 30, me) } // one has been riding along, the other has only just got there
      for (const T of [B, C]) { T.flow.t = t; T.reset(me.s + 130) } const mine = new Map(A.all.map(c => [c.key, c])), near = T => T.all.filter(c => c.s > me.s - 60 && c.s < me.s + 900); for (const c of near(B)) { const o = mine.get(c.key); if (o && Math.abs(o.s - c.s) < .05 && Math.abs(o.x - c.x) < .05 && o.type === c.type && o.paint[0] === c.paint[0]) same++; else not++ } for (const c of near(C)) if (mine.has(c.key)) other++
    }
    assert.ok(same > 100, `${ride.name}: only ${same} cars`); assert.ok(not <= same * .01, `${ride.name}: ${not} of ${same + not} are different`); assert.equal(other, 0, 'the next ride has traffic of its own')
  }
})
test('nobody drives through anybody else, or jumps across the road', () => {
  for (const ride of RIDES) {
    const T = phone(ride), { w, name } = ride; for (let k = 0; k < 24; k++) {
      const me = free(w.from.s + w.far * k / 24); T.flow.t = k * 29.3 + 1; T.reset(me.s); let was = null; for (let i = 0; i < 90; i++) {
        T.flow.t += 1 / 30; me.s += 40 / 30; T.step(1 / 30, me); if (was) for (const c of T.all) { const p = was.get(c); if (p && c.y === 0 && c.lane !== 6) assert.ok(Math.abs(c.x - p[0]) < .17 && Math.abs(c.s - p[1]) < 2, `${name}: a ${c.type} jumps at ${c.s | 0}`) } was = new Map(T.all.map(c => [c, [c.x, c.s]])); if (i % 10) continue
        for (let p = 0; p < T.all.length; p++) for (let q = p + 1; q < T.all.length && T.all[q].s - T.all[p].s < 20; q++) { const c = T.all[p], d = T.all[q]; assert.ok(Math.abs(c.s - d.s) >= (c.long + d.long) / 2 || Math.abs(c.x - d.x) >= (c.wide + d.wide) / 2, `${name}: a ${c.type} and a ${d.type} in one place at ${c.s | 0}`) }
      }
    }
  }
})
test('the road is clear where everyone lines up', () => {
  for (const ride of RIDES) { const T = phone(ride), line = ride.w.from.s + LINE; for (let t = -5; t <= 0; t += .5) { T.flow.t = t; T.reset(line + 24 * t); const w = ride.road.at(line, {}); for (const c of T.all) assert.ok(!(c.s > line - 170 && c.s < line + 60 && c.x > w.left - .5), `${ride.name}: a ${c.type} is on the grid at ${t} s`) } }
})
test('cars wait behind a slow rider instead of driving into him, and let him go by', () => {
  const ride = RIDES[0], T = phone(ride); T.flow.t = 300; const lane = ride.road.at(60000, {}), me = { s: 60000, x: lane.right - lane.lw * 1.5, v: 12, live: true }; T.reset(me.s); let close = 99, queue = 0; for (let i = 0; i < 60 * 40; i++) { T.flow.t += 1 / 60; me.s += me.v / 60; T.step(1 / 60, me); for (const c of T.all) if (Math.abs(c.x - me.x) < c.wide / 2 + .36) { const d = me.s - 1 - c.s - c.long / 2; if (d > -2 && d < close) close = d; if (d > 0 && d < 30 && c.v < 15) queue++ } } assert.ok(close > .4, `somebody got within ${close.toFixed(2)} m`); assert.ok(queue > 0, 'nobody ever had to wait')
})
test('a chilled rider with his hands off gets there without touching anybody', () => {
  for (const ride of RIDES.slice(0, 4)) {
    const T = phone(ride, 77), r = new Rider(), { w, road, name } = ride, D = new Float32Array(1 << 17), s = w.from.s + LINE, a = road.at(s, {}); T.calm = true; r.reset(s, { bike: BIKES.sport, v: 20, easy: true }); r.x = r.aim = a.right - a.lw * (Math.max(0, a.lanes - 2) + .5); T.flow.t = 0; T.reset(s); let t = 0
    while (r.s < Math.min(w.to.s, s + 22000)) { road.send(D, r.s); const q = r.here, lane = q ? q.right - q.lw * (Math.max(0, Math.min(q.lanes - 1, Math.round((q.right - r.x) / q.lw - .5))) + .5) : r.x; if (r.v > 9) r.aim += (lane - r.aim) * Math.min(1, .8 / 30); T.flow.t = t; r.step(1 / 30, road, T); T.step(1 / 30, { s: r.s, x: r.x, v: r.v, t, live: r.live }, 0); t += 1 / 30; for (const n of r.news.splice(0)) assert.ok(n.kind !== 'crash' && n.kind !== 'clip', `${name}: ${n.kind} at ${r.s | 0}`); assert.ok(t < 3000, `${name}: stuck at ${r.s | 0}`) }
  }
})
