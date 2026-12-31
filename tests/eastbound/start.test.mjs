// The first few seconds of a ride, from every place there is and going each way: whatever somebody does with the controls, or doesn't do, they stay on.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Rider, BIKES } from '../../single-player/eastbound/rider.js'
import { Road } from '../../single-player/eastbound/road.js'
import { another } from '../../single-player/eastbound/back.js'
import { Drivers, MPH } from '../../single-player/eastbound/drivers.js'
import { N, ROWS } from '../../single-player/eastbound/shaders.js'
import { ROADS } from '../../single-player/eastbound/stops.js'
import { places, away } from '../../single-player/eastbound/places.js'
const D = new Float32Array(N * ROWS * 4), EMPTY = { all: [], other: [], cones: [], seed() { }, reset() { }, plan() { }, step() { } }, LED = 3.5, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), base = {}, made = {}
const lay = (id, w) => { base[id] ||= new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url)))); return w?.back || w?.start ? made[[id, w.back, w.start]] ||= another(base[id], w) : base[id] }
// Sets off the way main.js does, with somebody at the controls who does as `hand` says. Gives back what went wrong, if anything did.
function setOff(road, s, v, secs, hand, T) {
  const r = new Rider(), dt = 1 / 60, w = road.at(s, {}); T.road = road; T.seed(11); T.reset(s); r.reset(s, { bike: BIKES.super, v, led: LED, set: v }); r.x = r.aim = w.right - w.lw * (w.lanes - .5)
  for (let t = 0; t < secs; t += dt) {
    road.send(D, r.s); const [stick, gas, brake] = hand(t, r, road); Object.assign(r, { stick, gas, brake }); if (r.led > 0) { const q = r.stick, w = road.at(r.s, {}); if (Math.abs(q) > .05) r.aim = r.x + r.u * .08 + Math.sign(q) * (.3 * Math.abs(q) + .7 * q * q) * 1.7; else r.aim += (w.right - w.lw * (clamp(Math.round((w.right - r.x) / w.lw - .5), 0, w.lanes - 1) + .5) - r.aim) * dt * .8 }
    r.step(dt, road, T); T.plan(r.s, 0); T.step(dt, { s: r.s, x: r.x, v: r.v, t, live: r.live }, 0); const n = r.news.splice(0).find(n => n.kind === 'crash'); if (n) return `came off after ${t.toFixed(1)} s, ${(r.s - s) | 0} m along, at ${(r.spill.v / MPH) | 0} mph (${n.how || 'hit something'})`
  }
  return ''
}
const nothing = () => [0, 0, 0], flat = () => [0, 1, 0], sway = (t, r) => [r.led > 0 ? Math.sin(t * 5) * .8 : 0, .6, 0], shove = (t, r) => [r.led > 0 ? -1 : 0, 1, 0]
// Somebody who has the idea: leans against the bend, keeps to the middle, and holds it to a sensible speed.
const sensible = (t, r, road) => { if (r.led > 1) return [0, 1, 0]; const k = road.K[Math.floor((r.s + r.v * .25) / 16) + 40], w = road.at(r.s, {}), to = w.right - w.lw * (clamp(Math.round((w.right - r.x) / w.lw - .5), 0, w.lanes - 1) + .5); return [clamp(r.v * r.v * k / 11 + (to - r.x) * .25 - r.u * .2, -1, 1), r.v < 31 ? .6 : 0, 0] }

test('nobody comes off while the bike is looking after itself, whatever they do', () => {
  const T = new Drivers(); for (const id of ['a406', 'm62', 'm25']) for (const p of places(id)) for (const back of [false, true]) { const w = away(id, p.id, back); if (w.back !== back) continue; const road = lay(id, w); for (const [name, hand] of Object.entries({ nothing, flat, sway, shove })) assert.equal(setOff(road, w.from.s + 4, 22, LED, hand, T), '', `${id} ${p.name} ${back ? 'back' : 'on'}, ${name}`) }
})
test('and somebody sensible is still on the road after ten seconds', () => {
  const T = EMPTY; for (const id of ['a406', 'm62', 'm25']) for (const p of places(id)) for (const back of [false, true]) { const w = away(id, p.id, back); if (w.back !== back) continue; assert.equal(setOff(lay(id, w), w.from.s + 4, 22, 10, sensible, T), '', `${id} ${p.name} ${back ? 'back' : 'on'}`) }
})
test('the whole road against the clock starts on the first bend of the A406, and that can be ridden too', () => {
  const T = new Drivers(); for (const id of ['a406', 'm62', 'm25']) for (const stop of ROADS[id].stops.slice(0, -1)) for (const [name, hand] of Object.entries({ nothing, flat, sway, sensible })) assert.equal(setOff(lay(id), stop.s + 4, stop.s ? 22 : 14, name === 'sensible' ? 8 : LED, hand, name === 'sensible' ? EMPTY : T), '', `${id} ${stop.name}, ${name}`)
})
