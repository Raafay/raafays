// The places a ride can go between, either way along the road, and the links people send each other.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { ROADS } from '../../single-player/eastbound/stops.js'
import { places, find, ends, trip, size, along, apart, ROUND } from '../../single-player/eastbound/places.js'
import { link, read, HOME, door } from '../../single-player/eastbound/share.js'
const IDS = Object.keys(ROADS), roads = Object.fromEntries(IDS.map(id => [id, new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url))))])), open = o => read(new URL(link(o)).search)

test('every place is where the road file has it, in the order you pass it', () => {
  for (const id of IDS) {
    const all = places(id), road = roads[id]; assert.equal(new Set(all.map(p => p.id)).size, all.length, `${id}: every place has its own id`); assert.equal(size(id), (road.count - 201) * 16, `${id}: the length agrees`)
    all.forEach((p, i) => { assert.ok(p.s >= 0 && p.s <= road.length && (!i || p.s > all[i - 1].s), `${id} ${p.name} is out of order`); if (p.ref) { const j = road.junctions.find(j => j.ref.toLowerCase() === p.ref.toLowerCase()); assert.ok(j && Math.abs(j.s - p.s) < 40, `${id} ${p.ref} ${p.name}: the road has it at ${j?.s}`) } })
  }
})
test('whatever is asked for, the ride it gives can be ridden, whichever way it goes', () => {
  for (const least of [900, 8000]) for (const id of IDS) {
    for (const a of [undefined, 'nowhere', ...places(id).map(p => p.id)]) for (const b of [undefined, 'nowhere', ...places(id).map(p => p.id)]) {
      const w = trip(id, a, b, least), { from, to } = w; assert.ok(to.s - from.s >= least, `${id} ${a} to ${b}: ${to.s - from.s}`); assert.ok(Math.abs(to.s - from.s - w.far) < 1 && from.s >= 0 && to.s <= size(id), `${id} ${a} to ${b} is on the road`)
      if (find(id, a)) { assert.equal(from.id, a); if (ends(id, find(id, a), least).some(p => p.id === b)) assert.equal(to.id, b) }
    }
  }
  assert.deepEqual([trip('m62').from.name, trip('m62').to.name], ['Rochdale', 'Huddersfield']); assert.equal(find('m62', 'J26').name, 'Bradford')
})
test('Manchester to Bradford, and Bradford to Manchester', () => {
  const on = trip('m62', 'j12', 'j26', 8000), back = trip('m62', 'j26', 'j12', 8000); assert.deepEqual([on.from.name, on.to.name, on.back], ['Manchester', 'Bradford', false]); assert.deepEqual([back.from.name, back.to.name, back.back], ['Bradford', 'Manchester', true]); assert.equal(on.far, back.far)
})
test('round the M25 it takes the short way', () => {
  const all = places('m25'), L = size('m25'); for (const a of all) for (const b of ends('m25', a)) { const { far, back } = apart('m25', a, b); assert.ok(far <= L / 2 + 16, `${a.name} to ${b.name}: ${far}`); assert.equal(apart('m25', b, a).far, far); if (far < L / 2 - 16) assert.equal(apart('m25', b, a).back, !back) }
  for (const o of [{}, { back: true }, { start: L / 2 }, { back: true, start: L / 2 }]) { const { there, home } = along(L, true, o); for (const s of [0, 307, 95000, L - 30]) assert.ok(Math.abs(home(there(s)) - s) < 1e-6 || Math.abs(Math.abs(home(there(s)) - s) - L) < 1e-6) } assert.ok(ROUND.m25)
})
test('a link says the same thing when it is opened', () => {
  assert.deepEqual(open({ road: 'm62', points: 48210, plate: 'AB12CDE' }), { road: 'm62', plate: 'AB12CDE', mode: 'high', points: 48210 })
  assert.deepEqual(open({ road: 'a406', ms: 1122345, plate: null }), { road: 'a406', plate: null, mode: 'time', ms: 1122300 })
  assert.equal(Math.round(open({ road: 'm25', metres: 22852 }).metres / 100), 229)
  for (const [a, b] of [['j26', 'j27'], ['j27', 'j26']]) assert.deepEqual(open({ road: 'm62', from: a, to: b, plate: 'BD24RAF' }), { road: 'm62', plate: 'BD24RAF', mode: 'easy', from: a, to: b }); assert.ok(link({ road: 'm62', points: 1 }).startsWith(HOME)); assert.equal(new URL(door('KRTB')).searchParams.get('lobby'), 'KRTB'); assert.equal(read('?lobby=KRTB'), null)
})
test('a link that makes no sense is ignored', () => {
  for (const q of ['', '?', '?road=m99&score=5', '?road=m62', '?road=m62&score=abc', '?road=m62&score=-4', '?road=m62&score=1e99', '?road=__proto__&score=5', '?road=m62&time=3', '?road=m62&miles=9999', '?road=m62&from=mars&to=j27']) assert.equal(read(q), null, q)
  assert.equal(read('?road=m62&score=500&by=%3Cscript%3E').plate, null); assert.equal(read('?road=M62&score=500.9').points, 500); assert.equal(read('?road=m62&from=j26&to=mars').from, 'j26')
})
