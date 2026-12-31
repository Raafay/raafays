// The places a ride can go between, either way along the road, and the links people send each other.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { ROADS } from '../../single-player/eastbound/stops.js'
import { places, find, ends, trip, away, timed, course, size, along, apart, ROUND, LEAST } from '../../single-player/eastbound/places.js'
import { another } from '../../single-player/eastbound/back.js'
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
  const on = trip('m62', 'j12', 'j26', 8000), back = trip('m62', 'j26', 'j12', 8000); assert.deepEqual([on.from.name, on.to.name, on.back], ['Manchester', 'Bradford', false]); assert.deepEqual([back.from.name, back.to.name, back.back], ['Bradford', 'Manchester', true]); assert.ok(Math.abs(on.far - back.far) < 900, 'give or take where each sets off from')
})
test('round the M25 it takes the short way', () => {
  const all = places('m25'), L = size('m25'); for (const a of all) for (const b of ends('m25', a)) { const { far, back } = apart('m25', a, b); assert.ok(far <= L / 2 + 16, `${a.name} to ${b.name}: ${far}`); assert.ok(Math.abs(apart('m25', b, a).far - far) < 900); if (far < L / 2 - 900) assert.equal(apart('m25', b, a).back, !back) }
  for (const o of [{}, { back: true }, { start: L / 2 }, { back: true, start: L / 2 }]) { const { there, home } = along(L, true, o); for (const s of [0, 307, 95000, L - 30]) assert.ok(Math.abs(home(there(s)) - s) < 1e-6 || Math.abs(Math.abs(home(there(s)) - s) - L) < 1e-6) } assert.ok(ROUND.m25)
})
test('nobody sets off on a bend, or just before one, whichever way they go', () => {
  const tight = (r, a, b) => { let k = 0; for (let i = Math.floor(a / 16) + 40; i <= Math.floor(b / 16) + 40; i++) k = Math.max(k, Math.abs(r.K[i])); return 1 / Math.max(k, 1e-5) }, made = {}
  for (const id of IDS) for (const p of places(id)) for (const back of [false, true]) {
    const w = away(id, p.id, back); if (w.back !== back) continue; const r = w.back || w.start ? made[[id, w.back, w.start]] ||= another(roads[id], w) : roads[id], s = w.from.s, name = `${id} ${p.name} ${back ? 'back' : 'on'}`; assert.ok(s >= 0 && s < r.length, name)
    assert.ok(tight(r, s, s + 130) > 280, `${name}: ${tight(r, s, s + 130) | 0} m in the first 130 m`); assert.ok(tight(r, s, s + 270) > 190, `${name}: ${tight(r, s, s + 270) | 0} m in the first 270 m`); assert.ok(!r.at(s, {}).round, `${name} is on a roundabout`)
  }
  const w = away('a406'); assert.equal(w.from.name, 'Hanger Lane'); assert.ok(tight(roads.a406, w.from.s, w.from.s + 500) > 500 && tight(roads.a406, w.from.s + 130, w.from.s + 500) > 1000, 'the first ride most people have is all but straight to begin with')
})
test('a high score ride goes from any place, either way, unless the road is about to run out', () => {
  for (const id of IDS) for (const p of places(id)) for (const back of [false, true]) { const w = away(id, p.id, back); assert.equal(w.from.id, p.id); assert.ok(w.far >= 8000, `${id} ${p.name}`); assert.equal(w.to.s - w.from.s, w.far); if (ROUND[id]) assert.equal(w.back, back, 'the M25 never runs out') }
  assert.deepEqual([away('m62', 'j38', false).back, away('m62', 'j4', true).back, away('m62', 'j26', true).back, away('m62', 'j26').to.name], [true, false, true, 'Hull']); assert.equal(away('m62', 'nowhere').from.name, 'Liverpool')
})
test('a timed ride between any two places, saving at the services on the way', () => {
  const names = id => timed(id).stops.map(s => s.name); assert.deepEqual(timed('m62').stops, ROADS.m62.stops); assert.deepEqual(names('m62~j12~j26'), ['Manchester', 'Birch', 'Hartshead Moor', 'Bradford']); assert.deepEqual(names('m62~j26~j12'), ['Bradford', 'Hartshead Moor', 'Birch', 'Manchester']); assert.deepEqual(names('m25~j13~j3'), ['Staines', 'Cobham', 'Clacket Lane', 'Swanley'])
  for (const id of IDS) for (const a of places(id)) for (const b of ends(id, a, LEAST.time)) {
    const w = trip(id, a.id, b.id, LEAST.time), t = timed(course(id, w)); assert.equal(t.road, id); assert.equal(t.stops[0].s, w.from.s); assert.equal(t.stops.at(-1).s, w.to.s); t.stops.forEach((s, i) => assert.ok(!i || s.s - t.stops[i - 1].s >= 1400, `${t.id}: ${s.name} comes too soon`)); assert.ok(!t.id.includes('.'), 'a ticket is cut up at the dots')
  }
  for (const id of ['', 'm99', 'm62~', 'm62~j20', 'm62~j20~j20', 'm62~j20~j99', 'm62~j20~j24~j26', '__proto__', 'constructor~j20~j24', null, undefined, {}, 7]) assert.equal(timed(id), null, String(id)); assert.equal(course('m62', null), 'm62')
})
test('a link says the same thing when it is opened', () => {
  assert.deepEqual(open({ road: 'm62', points: 48210, plate: 'AB12CDE' }), { road: 'm62', plate: 'AB12CDE', mode: 'high', points: 48210 }); assert.deepEqual(open({ road: 'm62', points: 900, from: 'j26', back: true }), { road: 'm62', plate: null, mode: 'high', points: 900, from: 'j26', back: true })
  assert.deepEqual(open({ road: 'm62', ms: 412700, from: 'j20', to: 'j24' }), { road: 'm62', plate: null, mode: 'time', ms: 412700, from: 'j20', to: 'j24' }); assert.deepEqual(open({ road: 'm62', clock: true, from: 'j24', to: 'j20' }), { road: 'm62', plate: null, mode: 'time', from: 'j24', to: 'j20' })
  assert.deepEqual(open({ road: 'a406', ms: 1122345, plate: null }), { road: 'a406', plate: null, mode: 'time', ms: 1122300 })
  assert.equal(Math.round(open({ road: 'm25', metres: 22852 }).metres / 100), 229)
  for (const [a, b] of [['j26', 'j27'], ['j27', 'j26']]) assert.deepEqual(open({ road: 'm62', from: a, to: b, plate: 'BD24RAF' }), { road: 'm62', plate: 'BD24RAF', mode: 'easy', from: a, to: b }); assert.ok(link({ road: 'm62', points: 1 }).startsWith(HOME)); assert.equal(new URL(door('KRTB')).searchParams.get('lobby'), 'KRTB'); assert.equal(read('?lobby=KRTB'), null)
})
test('a link that makes no sense is ignored', () => {
  for (const q of ['', '?', '?road=m99&score=5', '?road=m62', '?road=m62&score=abc', '?road=m62&score=-4', '?road=m62&score=1e99', '?road=__proto__&score=5', '?road=m62&time=3', '?road=m62&miles=9999', '?road=m62&from=mars&to=j27']) assert.equal(read(q), null, q)
  assert.equal(read('?road=m62&score=500&by=%3Cscript%3E').plate, null); assert.equal(read('?road=M62&score=500.9').points, 500); assert.equal(read('?road=m62&from=j26&to=mars').from, 'j26')
})
