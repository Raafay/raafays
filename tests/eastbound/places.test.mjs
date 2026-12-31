// The places a chilled ride can go between, and the links people send each other.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { ROADS } from '../../single-player/eastbound/stops.js'
import { places, find, starts, ends, trip } from '../../single-player/eastbound/places.js'
import { link, read, HOME } from '../../single-player/eastbound/share.js'
const IDS = Object.keys(ROADS), roads = Object.fromEntries(IDS.map(id => [id, new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url))))])), open = o => read(new URL(link(o)).search)

test('every place is where the road file has it, in the order you pass it', () => {
  for (const id of IDS) {
    const all = places(id), road = roads[id]; assert.equal(new Set(all.map(p => p.id)).size, all.length, `${id}: every place has its own id`)
    all.forEach((p, i) => { assert.ok(p.s >= 0 && p.s <= road.length && (!i || p.s > all[i - 1].s), `${id} ${p.name} is out of order`); if (p.ref) { const j = road.junctions.find(j => j.ref.toLowerCase() === p.ref.toLowerCase()); assert.ok(j && Math.abs(j.s - p.s) < 40, `${id} ${p.ref} ${p.name}: the road has it at ${j?.s}`) } })
  }
})
test('whatever is asked for, the ride it gives can be ridden', () => {
  for (const id of IDS) {
    for (const a of [undefined, 'nowhere', ...places(id).map(p => p.id)]) for (const b of [undefined, 'nowhere', ...places(id).map(p => p.id)]) { const { from, to } = trip(id, a, b); assert.ok(to.s - from.s >= 900, `${id} ${a} to ${b}`); if (starts(id).some(p => p.id === a)) { assert.equal(from.id, a); if (ends(id, from).some(p => p.id === b)) assert.equal(to.id, b) } }
  }
  assert.deepEqual([trip('m62').from.name, trip('m62').to.name], ['Rochdale', 'Huddersfield']); assert.equal(find('m62', 'J26').name, 'Bradford')
})
test('a link says the same thing when it is opened', () => {
  assert.deepEqual(open({ road: 'm62', points: 48210, plate: 'AB12CDE' }), { road: 'm62', plate: 'AB12CDE', mode: 'high', points: 48210 })
  assert.deepEqual(open({ road: 'a406', ms: 1122345, plate: null }), { road: 'a406', plate: null, mode: 'time', ms: 1122300 })
  assert.equal(Math.round(open({ road: 'm25', metres: 22852 }).metres / 100), 229)
  const way = trip('m62', 'j26', 'j27'), back = open({ road: 'm62', from: way.from, to: way.to, plate: 'BD24RAF' }); assert.deepEqual([back.mode, back.from.name, back.to.name], ['easy', 'Bradford', 'Leeds']); assert.ok(link({ road: 'm62', points: 1 }).startsWith(HOME))
})
test('a link that makes no sense is ignored', () => {
  for (const q of ['', '?', '?road=m99&score=5', '?road=m62', '?road=m62&score=abc', '?road=m62&score=-4', '?road=m62&score=1e99', '?road=__proto__&score=5', '?road=m62&time=3', '?road=m62&miles=9999', '?road=m62&from=mars&to=j27']) assert.equal(read(q), null, q)
  assert.equal(read('?road=m62&score=500&by=%3Cscript%3E').plate, null); assert.equal(read('?road=M62&score=500.9').points, 500); assert.ok(read('?road=m62&from=j26&to=mars').to.s > read('?road=m62&from=j26').from.s)
})
