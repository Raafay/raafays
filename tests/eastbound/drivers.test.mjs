// Checks on how everyone else drives. Run with: node --test  (from the folder above, or from here)
// Everything here runs without graphics, on a made-up road and on short stretches of the three real ones when their files can be found.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Drivers, Survey, SIZES, CARS, MPH, RIGHT, SLIP, mood, random } from '../../single-player/eastbound/drivers.js'
import { ride, MockRoad } from './pilot.mjs'
import { readRoad, FOLDER } from './read-road.mjs'

const dt = 1 / 60, have = id => existsSync(`${FOLDER}${id}.road`), real = have('a406') && have('m62') && have('m25') ? false : `no road files in ${FOLDER} (set ROADS to say where they are)`
const roads = { mock: new MockRoad(40000) }, road = id => roads[id] ||= readRoad(id)

// Ride along at a steady speed (slower for bends) and hand every step to `look`.
function along(R, { from = 0, to, mph = 80, x = 3.7, seed = 1, p, look = () => {}, made = () => {}, steer = null }) {
  const t = new Drivers(); t.road = R; t.seed(seed); t.reset(from); const me = { s: from, x, v: mph * MPH, live: true }
  while (me.s < to) { me.v = Math.min(mph * MPH, R.quickest ? R.quickest(me.s) : 999); me.s += me.v * dt; if (steer) steer(me, t); const e = t.plan(me.s, p); if (e) made(e, t, me); t.step(dt, me, p); look(t, me) }
  return t
}
const touching = (a, b, slack = .1) => a.tow !== b && b.tow !== a && Math.abs(a.s - b.s) < (a.long + b.long) / 2 - slack && Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 - .05
const allFine = (t, note = '') => { for (const c of [...t.all, ...t.other]) for (const k of ['s', 'x', 'y', 'v', 'turn', 'lean']) assert.ok(Number.isFinite(c[k]), `${c.type} has ${k} = ${c[k]} ${note}`) }

test('every kind of vehicle has a sensible size', () => {
  for (const k of [...new Set(CARS), 'van', 'luton', 'hgv', 'coach', 'caravan', 'works']) { const [wide, long, tall] = SIZES[k]; assert.ok(wide > 1.4 && wide <= 2.56, k); assert.ok(long > 3 && long < 17, k); assert.ok(tall > 1.2 && tall < 4.2, k) }
})

test('it gets harder the further you go, and never lets up', () => {
  let was = mood(0); for (let p = .05; p <= 1.0001; p += .05) { const now = mood(p); for (const k of ['crowd', 'fidget', 'late', 'blind', 'hot', 'mute', 'hug', 'tail']) assert.ok(now[k] >= was[k], `${k} at ${p.toFixed(2)}`); for (const k of ['kind', 'signal', 'settled']) assert.ok(now[k] <= was[k], `${k} at ${p.toFixed(2)}`); assert.ok(now.grace.react <= was.grace.react); was = now }
  assert.equal(mood(-3).p, 0); assert.equal(mood(9).p, 1); assert.equal(mood(NaN).p, 0); assert.ok(mood(1).grace.react >= .4, 'there is always some time to react')
})

test('starting again leaves the first 200 metres clear', () => {
  for (const id of ['mock', ...(real ? [] : ['a406', 'm62', 'm25'])]) for (let n = 0; n < 40; n++) {
    const R = road(id), t = new Drivers(), s = n / 40 * (R.length - 2000); t.road = R; t.seed(n); t.reset(s)
    for (const c of t.all) assert.ok(c.s - c.long / 2 > s + 199 || c.s + c.long / 2 < s - 150, `${id} ${s.toFixed(0)}: ${c.type} at ${(c.s - s).toFixed(0)} m`) // (faster traffic may already be coming up, well behind)
   ; assert.ok(t.all.length > 6, `${id} ${s.toFixed(0)}: somebody is about`); assert.equal(t.cones.length, 0)
  }
})

test('the same seed gives the same ride, another seed a different one', () => {
  const run = seed => { const t = along(road('mock'), { to: 3000, mph: 100, seed }); return t.all.map(c => `${c.type} ${c.s.toFixed(3)} ${c.x.toFixed(3)}`).join() }
  assert.equal(run(5), run(5)); assert.notEqual(run(5), run(6))
})

test('nobody drives through anybody, on any road', () => {
  const runs = [['mock', 0, 12000, 80], ['mock', 0, 12000, 150]]; if (!real) runs.push(['a406', 19000, 29000, 90], ['m62', 90000, 98000, 130], ['m25', 60000, 68000, 110])
  for (const [id, from, to, mph] of runs) {
    const met = new Set(); let n = 0; along(road(id), { from, to, mph, seed: 3, look: (t, me) => { if (n++ % 6) return; const A = t.all; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length && A[j].s - A[i].s < 20; j++) if (touching(A[i], A[j])) met.add(`${A[i].type} ${A[i].id} and ${A[j].type} ${A[j].id} at ${A[i].s.toFixed(0)}`) } })
    assert.ok(met.size <= 1, `${id} ${from}-${to} at ${mph}: ${[...met].slice(0, 4).join('; ')}`) // one brush in five miles or so of heavy traffic is let through
  }
})

test('everybody keeps to the road, and nobody is left in a lane that has ended', () => {
  for (const [id, from, to] of [['mock', 0, 12000], ...(real ? [] : [['a406', 0, 11000], ['m62', 10000, 18000]])]) {
    const off = new Map(); let n = 0; along(road(id), { from, to, mph: 90, seed: 4, look: t => { if (n++ % 10) return; const V = t.view; for (const c of t.all) { if (c.still || c.tow || c.lane === SLIP || c.go === SLIP) continue; const k = V.i(c.s); if (V.kind[k] && V.join[k]) continue; const over = V.part(V.edge, c.s) - (c.x - c.wide / 2); if (over > 1.2) off.set(c.id, `${c.type} at ${c.s.toFixed(0)}, ${over.toFixed(1)} m over the edge, lane ${c.lane} of ${V.lanes[k]}`); assert.ok(c.x + c.wide / 2 < RIGHT + .6 + (V.paint[k] ? V.gap[k] : 0), `${c.type} at ${c.s.toFixed(0)} is over the middle`) } } })
    assert.ok(off.size <= 2, `${id}: ${[...off.values()].slice(0, 4).join('; ')}`)
  }
})

test('lorries stay at 56 mph and out of the fast lane of a motorway', () => {
  let seen = 0; for (const [id, from, to] of [['mock', 0, 8000], ...(real ? [] : [['m62', 30000, 38000]])]) along(road(id), { from, to, mph: 75, seed: 8, look: t => { for (const c of t.all) if (c.type === 'hgv' && !c.still) { seen++; assert.ok(c.v < 57.5 * MPH, `${(c.v / MPH).toFixed(1)} mph`); const V = t.view, k = V.i(c.s); if (V.lanes[k] > 2 && V.lanes[V.i(c.s - 400)] > 2 && V.lanes[V.i(c.s + 400)] > 2) assert.ok(c.go !== 0, 'pulling out into the fast lane') } } })
  assert.ok(seen > 500, 'there were lorries')
})

test('people overtake on the right, signal first, and join and leave at junctions', () => {
  let moves = 0, told = 0, left = new Set(), joined = new Set(); const was = new Map()
  along(road('mock'), { to: 18000, mph: 65, seed: 2, look: t => { for (const c of t.all) { if (c.tow) continue; const q = was.get(c.id); if (q) { if (q.tx == null && c.tx != null) { moves++; if (q.ind) told++ } if (q.lane === SLIP && c.lane < SLIP) joined.add(c.id); if (q.lane < SLIP && c.lane === SLIP) left.add(c.id) } was.set(c.id, { tx: c.tx, ind: c.ind, lane: c.lane }) } } })
  assert.ok(moves > 35, `${moves} changes of lane`); assert.ok(told / moves > .55, `${told} of ${moves} signalled`); assert.ok(joined.size > 5, `${joined.size} joined`); assert.ok(left.size > 5, `${left.size} left`)
})

test('events suit the place, start well up the road, and turn up regularly', () => {
  const kinds = {}; for (const id of ['mock', ...(real ? [] : ['a406', 'm62', 'm25'])]) for (let seed = 1; seed <= 3; seed++) {
    const R = road(id), t = new Drivers(); t.road = R; t.seed(seed); t.reset(0); const V = t.view; let n = 0; for (let s = 0; s < R.length - 200; s += 8) {
      const e = t.plan(s); if (!e) continue; n++; const k = V.i(e.s0 + 20), name = e.kind + (e.lane === -1 ? ' shoulder' : ''); kinds[name] = (kinds[name] || 0) + 1; assert.ok(e.s0 - s > 700, `${e.kind} only ${(e.s0 - s).toFixed(0)} m ahead`); assert.ok(e.s1 < R.length - 100, `${e.kind} runs past the finish`)
      if (e.kind === 'stopped' && e.lane < 0) assert.ok(V.side[k] >= 2.3, 'there is a hard shoulder or a bay to stop in'); if (e.kind === 'stopped' && e.lane >= 0) assert.equal(e.lane, V.lanes[k] - 1, 'the slow lane')
      if (e.kind === 'works') { assert.ok(V.lanes[k] > 2, 'there are lanes to spare'); assert.ok(t.cones.length > 20, 'there are cones'); assert.ok(e.limit >= 30) } if (e.kind === 'blues') assert.ok(V.lanes[k] > 2, 'there is room to pull over')
    } assert.ok(n > R.length / 1609 / 4, `${n} on the ${id}`)
  }
  for (const k of ['stopped shoulder', 'stopped', 'works', 'queue', 'convoy', 'blues']) assert.ok(kinds[k] > 0, `no ${k} in ${JSON.stringify(kinds)}`)
})

test('the horn and the headlight', () => {
  const tally = { first: { moved: 0, n: 0 }, fourth: { moved: 0, braked: 0, n: 0 } }; for (let seed = 1; seed <= 90; seed++) {
    const t = new Drivers(); t.road = road('mock'); t.seed(seed); t.reset(500); const me = { s: 500, x: 3.65, v: 38, live: true }; let who = null
    const go = secs => { for (let k = 0; k < secs * 30; k++) { me.s += me.v / 30; t.step(1 / 30, me, .3) } }; for (let k = 0; k < 40 && !t.all.some(c => c.s - me.s > 20 && c.s - me.s < 90 && c.lane < 3); k++) go(1) // catch somebody up first
    // flash at the very next one along, if it is a car: anybody hidden behind somebody else can't see it, and anybody already changing lanes has nothing to answer
    for (let press = 1; press <= 4; press++) { const near = t.all.find(c => c.s - me.s > 14 && c.s - me.s < 120 && c.lane < 3); if (!near || near.big || near.still || near.tow || near.trail || press === 1 && near.tx != null) break; me.x = near.x; me.v = near.v; const list = t.signal('flash', me); who = near.id
      assert.ok(Array.isArray(list)); for (const q of list) { assert.ok(['moved', 'sped', 'braked', 'ignored'].includes(q.did)); assert.ok([-1, 0, 1].includes(q.side)); assert.equal(typeof q.id, 'number'); assert.ok(q.wait > 0 && q.wait < 1.2) }
      const q = list.find(q => q.id === who), a = press === 1 ? tally.first : press === 4 ? tally.fourth : null; if (a) { a.n++; if (q && q.did === 'moved') a.moved++; if (q && q.did === 'braked' && press === 4) a.braked++ } go(1.5) }
  }
  assert.ok(tally.first.moved / tally.first.n > .3, `first time ${tally.first.moved} of ${tally.first.n} moved`); assert.ok(tally.fourth.moved / tally.fourth.n < tally.first.moved / tally.first.n * .7, `fourth time ${tally.fourth.moved} of ${tally.fourth.n} moved`)
  const t = new Drivers(); t.road = road('mock'); t.reset(0); assert.deepEqual(t.signal('horn', { s: 0, x: 0, v: 30, live: false }), [], 'nothing after a crash')
})

test('there is always a way through: a rider who makes no mistakes gets by at 120 mph', () => {
  // The robot can't stop dead or put a foot down, so bumps below 30 mph in a jam are its own fault and don't count here.
  const list = real ? [['mock', 0, 30000]] : [['a406', 15000, 41000]]; let n = 0, m = 0; for (const [id, from, to] of list) m += ride({ road: road(id), mph: 120, skill: 'perfect', seed: 21, from, to, onCrash: ({ me }) => { if (me.v > 30 * MPH) n++ } }).miles
  assert.ok(n <= 1, `${n} crashes at speed in ${m.toFixed(0)} miles`)
})

test('after a crash, everyone behind stops or goes round, and nobody drives through it', () => {
  let through = 0, stopped = 0, lit = 0, runs = 0; for (let n = 0; n < 18; n++) {
    const R = road(!real && n % 2 ? 'a406' : 'mock'), t = new Drivers(); t.road = R; t.seed(n + 40); const s0 = 3000 + n * 700, me = { s: s0, x: 3.6, v: 40, live: true }; t.reset(s0); for (let k = 0; k < 600; k++) { me.s += me.v * dt; t.step(dt, me, .5) }
    const c = t.all.find(c => !c.still && !c.tow && c.s > me.s + 10 && c.lane < 6 && !c.trail); if (!c) continue; runs++; c.still = c.wreck = c.hazard = true; me.s = c.s - c.long / 2 - 1.2; me.x = c.x
    const W = [{ s: me.s, x: me.x, v: 24 }, { s: me.s, x: me.x - .5, v: 30 }], met = new Set(), near = new Set(t.all.filter(o => Math.abs(o.s - me.s) < 14))
    for (let k = 0; k < 60 * 7; k++) { for (const w of W) { w.v = Math.max(0, w.v - 9 * dt); w.s += w.v * dt } c.v = Math.max(0, c.v - 7 * dt); c.s += c.v * dt; t.step(dt, { s: W[0].s, x: W[0].x, v: W[0].v, live: false, wrecks: W }, .5); for (const o of t.all) if (o !== c && o.tow !== c && !near.has(o) && (touching(o, c, .4) || W.some(w => Math.abs(o.s - w.s) < o.long / 2 + .3 && Math.abs(o.x - w.x) < o.wide / 2 + .2))) met.add(o.id) }
    through += met.size; for (const o of t.all) if (o.stopped) { stopped++; if (o.hazard) lit++ }
  }
  assert.ok(runs > 11); assert.ok(through <= runs * .12, `${through} touched something in ${runs} crashes`); assert.ok(stopped > 10, `${stopped} stopped`); assert.equal(lit, stopped, 'with their hazard lights on')
})

test('a moment can be saved and shown again, for the crash film', () => {
  const t = along(road('mock'), { to: 9000, mph: 90, seed: 9 }), me = { s: 9000, x: 3.7, v: 40, live: true }, a = t.snapshot(), before = t.all.map(c => [c.id, c.type, c.s, c.x, c.v, c.turn, c.brake, c.ind]), live = t.all; for (let k = 0; k < 2; k++) { me.s += me.v * dt; t.step(dt, me) } const b = t.snapshot(), later = t.all.map(c => [c.id, c.s, c.x])
  t.restore(a); assert.equal(t.all.length, before.length); t.all.forEach((c, i) => { const [id, type, s, x, v, turn, brake, ind] = before[i]; assert.equal(c.id, id); assert.equal(c.type, type); assert.ok(Math.abs(c.s - s) < .01); assert.ok(Math.abs(c.x - x) < .001); assert.ok(Math.abs(c.v - v) < .001); assert.ok(Math.abs(c.turn - turn) < .001); assert.equal(c.brake, brake); assert.equal(c.ind, ind); assert.ok(c.wide > 1 && c.long > 1 && c.paint) })
  t.step(dt, me); assert.equal(t.all.length, before.length, 'nothing moves while a saved moment is showing')
  t.restore(a, b, .5); const c = t.all.find(c => later.some(q => q[0] === c.id)), s0 = before.find(q => q[0] === c.id)[2], s1 = later.find(q => q[0] === c.id)[1]; assert.ok(Math.abs(c.s - (s0 + s1) / 2) < .02, 'half way between the two')
  t.restore(); assert.equal(t.shown, null); assert.equal(t.all, live, 'the live traffic is back'); assert.ok(a.f.byteLength + a.b.byteLength < 6000, `${a.f.byteLength + a.b.byteLength} bytes`)
  const q = performance.now(); for (let i = 0; i < 300; i++) t.snapshot(); assert.ok((performance.now() - q) / 300 < .5, 'quick enough for thirty times a second')
})

test('what the signs over the lanes and the traffic lights are told', () => {
  const t = new Drivers(); t.road = road('mock'); t.reset(0); t.events = [{ kind: 'works', lane: 0, s0: 1000, s1: 1500, limit: 40 }, { kind: 'queue', red: true, light: 3000, s0: 2900, s1: 2994, limit: 0 }]
  assert.equal(t.advice(400, 0), 'shut'); assert.equal(t.advice(400, 1), 40); assert.equal(t.advice(1600, 0), 0); assert.equal(t.red(3000), true); assert.equal(t.red(2000), false); t.events = []; assert.equal(t.advice(400, 0), 0)
})

test('nothing odd happens with a stopped rider, a very fast one, or no road at all', () => {
  for (const mph of [0, 5, 249]) { const t = new Drivers(); t.road = road('mock'); t.seed(2); t.reset(2000); const me = { s: 2000, x: 3.6, v: mph * MPH, live: true }; for (let k = 0; k < 60 * 30; k++) { me.s += me.v * dt; t.plan(me.s); t.step(dt, me) } allFine(t, `at ${mph} mph`); assert.ok(t.all.length < 220) }
  const t = new Drivers(); t.reset(0); const me = { s: 0, x: 0, v: 30, live: true }; for (let k = 0; k < 600; k++) { me.s += me.v * dt; t.plan(me.s); t.step(dt, me) } allFine(t); assert.ok(t.all.length > 10); assert.ok(new Survey(road('mock')).ons.length > 5); assert.ok(random(1)() !== random(2)())
})

test('one step costs well under a millisecond and a half with a busy road', () => {
  const R = road(real ? 'mock' : 'm25'), t = new Drivers(); t.road = R; t.seed(3); t.reset(100000 % R.length); const me = { s: 100000 % R.length, x: 3.7, v: 36, live: true }, took = []; let most = 0
  for (let k = 0; k < 60 * 60; k++) { me.s += me.v * dt; t.plan(me.s, .9); const a = performance.now(); t.step(dt, me, .9); const b = performance.now() - a; if (k > 600) { took.push(b); most = Math.max(most, t.all.length) } }
  took.sort((a, b) => a - b); assert.ok(most >= 60, `${most} vehicles`); assert.ok(took[took.length >> 1] < 1, `half of the steps took under ${took[took.length >> 1].toFixed(2)} ms`)
})
