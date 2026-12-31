// The way back. It has to be the same road the other way about: as long, joined up, with somewhere to ride all the way along it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { another } from '../../single-player/eastbound/back.js'
import { places, trip } from '../../single-player/eastbound/places.js'
const base = id => new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url)))), WAYS = [['a406', { back: true }], ['m62', { back: true }], ['m25', { back: true }], ['m25', { start: 95392 }], ['m25', { back: true, start: 95392 }]]
const all = WAYS.map(([id, how]) => { const b = base(id); return { id, how, b, r: another(b, how), name: `${id} ${JSON.stringify(how)}` } })

test('it runs over the same ground', () => {
  for (const { b, r, name } of all) {
    assert.ok(Math.abs(r.length - b.length) < 40, name); for (let s = 100; s < r.length - 100; s += 977) { const i = Math.round(s / 16) + 40, j = Math.round(r.home(s) / 16) + 40; assert.ok(Math.hypot(r.E[i] - b.E[j], r.Q[i] - b.Q[j]) < 125, `${name}: ${s} is ${Math.hypot(r.E[i] - b.E[j], r.Q[i] - b.Q[j]).toFixed(0)} m from home`); assert.ok(Math.abs(r.there(r.home(s)) - s) < 1) }
  }
})
test('there is always a lane to ride in, and nothing jumps', () => {
  for (const { r, name } of all) {
    const w = {}; let was = null; for (let i = 40; i < r.count - 41; i++) { const step = Math.hypot(r.E[i + 1] - r.E[i], r.Q[i + 1] - r.Q[i]); assert.ok(step > 9 && step < 25, `${name}: points ${step.toFixed(1)} m apart at ${(i - 40) * 16}`); assert.ok(Math.abs(r.H[i + 1] - r.H[i]) < 1.7, `${name}: a step of ${Math.abs(r.H[i + 1] - r.H[i]).toFixed(2)} m at ${(i - 40) * 16}`) }
    for (let s = 0; s < r.length; s += 16) { r.at(s, w); assert.ok(w.lanes >= 1 && w.n > .9 && w.limit >= 20 && w.limit <= 70, `${name}: ${JSON.stringify([s, w.lanes, w.n, w.limit])}`); if (was !== null) assert.ok(Math.abs(w.n - was) <= 1.05, `${name}: ${Math.abs(w.n - was).toFixed(1)} lanes go at once at ${s}`); was = w.n }
  }
})
test('every place is still there, in the other order', () => {
  for (const { id, how, r, name } of all) { const list = places(id).map(p => ({ ...p, s: r.there(p.s) })).sort((a, b) => a.s - b.s); assert.ok(list.every(p => p.s >= -1 && p.s <= r.length + 1), name); if (how.back && !how.start && id !== 'm25') assert.deepEqual(list.map(p => p.id), places(id).map(p => p.id).reverse()); for (let i = 1; i < r.things.length; i++) assert.ok(r.things[i].s >= r.things[i - 1].s, `${name}: things are in order`) }
  const w = trip('m62', 'j26', 'j12'), r = all.find(q => q.id === 'm62').r, near = r.junctions.filter(j => Math.abs(j.s - w.from.s) < 700 || Math.abs(j.s - w.to.s) < 700).map(j => String(j.ref).replace('J', '')); assert.ok(near.includes('26') && near.includes('12'), `J26 and J12 are where the ride says: ${near}`)
})
