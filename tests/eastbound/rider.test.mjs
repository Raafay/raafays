// Riding with no help: nothing slows the bike for a bend, moves it over or keeps it on the road.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Rider, BIKES } from '../../single-player/eastbound/rider.js'
import { Road } from '../../single-player/eastbound/road.js'
import { N, ROWS } from '../../single-player/eastbound/shaders.js'
const MPH = .44704, quiet = () => ({ all: [], other: [], cones: [], events: [] }), D = new Float32Array(N * ROWS * 4)
const roads = Object.fromEntries(['a406', 'm62', 'm25'].map(id => [id, new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url))))]))
const place = (id, s, mph, o = {}) => { const r = new Rider(), road = roads[id]; r.reset(s, { bike: BIKES.super, v: mph * MPH }); r.wet = .3; const w = road.at(s, {}); r.x = w.right - w.lw * ((o.lane ?? 1) + .5); return [r, road] }
const ride = (r, road, secs, how = () => { }) => { const news = [], T = quiet(); for (let i = 0; i < secs * 60 && !r.down; i++) { road.send(D, r.s); how(r, road, i / 60); r.step(1 / 60, road, T); news.push(...r.news.splice(0)) } return news }
const bendiest = (road, from, to, r0, r1) => { for (let i = Math.floor(from / 16) + 40; i < to / 16 + 40; i++) { let ok = true; for (let j = i; j < i + 14; j++) { const R = 1 / Math.abs(road.K[j]); if (R < r0 || R > r1 || Math.sign(road.K[j]) !== Math.sign(road.K[i])) ok = false } if (ok) return [(i - 40) * 16, Math.sign(road.K[i])] } }

test('let go of the throttle and it slows down by itself', () => { const [r, road] = place('m62', 100000, 70); ride(r, road, 6); assert.ok(r.v < 60 * MPH && r.v > 20 * MPH, `${(r.v / MPH).toFixed(0)} mph`); const [q] = place('m62', 100000, 200); ride(q, road, 3); assert.ok(q.v < 175 * MPH, 'the wind does most of it at speed') })
test('a bend carries it outwards unless the rider leans in, and further the faster it goes', () => {
  const [s, way] = bendiest(roads.m62, 60000, 150000, 900, 2200), drift = mph => { const [r, road] = place('m62', s, mph), x = r.x; ride(r, road, 1.2, r => { r.gas = .3 }); return (r.x - x) * -way }
  assert.ok(drift(70) > .1, 'some at 70'); assert.ok(drift(150) > drift(70) * 2, 'much more at 150')
})
test('leaning the right way holds the line', () => { const [s] = bendiest(roads.m62, 60000, 150000, 900, 2200), [r, road] = place('m62', s, 110), x = r.x; ride(r, road, 2, r => { r.gas = .35; r.stick = Math.max(-1, Math.min(1, r.stick + (-(r.x - x) * .8 - r.u * .9) * .12)) }); assert.ok(!r.down && Math.abs(r.x - x) < .9, `${(r.x - x).toFixed(2)} m off its line`) })
test('nothing eases off for a bend that is too sharp, so it ends badly', () => { const road = roads.a406, i = road.fast.findIndex((v, k) => k > 60 && v < 24), [r] = place('a406', (i - 40) * 16 - 60, 90, { lane: 0 }), news = ride(r, road, 8, r => { r.gas = r.v < 90 * MPH ? 1 : .2 }); assert.ok(news.some(n => n.kind === 'crash' && n.car.none), 'he comes off'); assert.ok(!news.some(n => n.kind === 'ease'), 'and nobody slowed him down') })
test('where a lane ends he is told, not moved', () => {
  const road = roads.m62; let s = 0; for (let q = 3000; q < road.length - 3000 && !s; q += 16) { const a = road.at(q, {}), b = road.at(q + 400, {}); if (a.n - b.n > .9 && !a.slip && !b.slip && Math.abs(a.shoulder - b.shoulder) < .5) s = q } assert.ok(s, 'a lane ends somewhere'); const w = road.at(s, {}), r = new Rider(); r.reset(s, { bike: BIKES.sport, v: 60 * MPH }); r.x = w.left + 1.2
  const news = ride(r, road, 30, (r, road) => { r.gas = r.v < 60 * MPH ? .6 : .1; r.stick = 0; r.u += Math.max(-1, Math.min(1, r.v * r.v * road.now.bend)) / 60 * (Math.abs(road.now.bend) > 0 ? 1 : 0) }); assert.ok(news.some(n => n.kind === 'ends' || n.kind === 'leaving' || n.kind === 'crash' || n.kind === 'off'), 'something is said about it')
})
test('ask too much of the tyres for too long and they let go', () => { const [r, road] = place('m62', 100000, 120); r.wet = 1; const news = ride(r, road, 6, (r, road, t) => { r.stick = Math.floor(t / .7) % 2 ? 1 : -1; r.brake = .9 }); assert.ok(news.some(n => n.kind === 'crash' && n.car.type === 'slide') || news.some(n => n.kind === 'skid'), 'they slide') })
test('one quick swerve is fine', () => { const [r, road] = place('m25', 150000, 100), news = ride(r, road, 1.1, (r, road, t) => { r.gas = .3; r.stick = t < .45 ? .8 : t < .8 ? -.6 : 0 }); assert.ok(!r.down && !news.some(n => n.kind === 'crash')) })
test('manual gears stay where they are put', () => {
  const [r, road] = place('m62', 100000, 40, {}); r.manual = true; r.gear = 1; ride(r, road, 12, (r, road) => { r.gas = 1; r.u = 0; r.x = 2 }); assert.equal(r.gear, 1); assert.ok(r.v / MPH < BIKES.super.tops[0] * 1.05, 'it runs into the limiter'); assert.ok(r.change(1)); assert.equal(r.gear, 2)
  r.gear = 6; r.v = 200 * MPH; for (let g = 0; g < 5; g++) r.change(-1); assert.ok(r.gear > 3, 'and it will not go down far enough to blow up')
})
test('the rider behind the start screen is still looked after', () => { const [r, road] = place('a406', 3000, 80); r.auto = true; r.aim = r.x; const news = ride(r, road, 60, r => { r.gas = .5 }); assert.ok(!r.down && !news.some(n => n.kind === 'crash')) })
