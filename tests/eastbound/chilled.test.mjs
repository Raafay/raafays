// A chilled ride with nobody touching the controls: it has to get there by itself, through the traffic and the red lights, without a scratch.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Rider, BIKES } from '../../single-player/eastbound/rider.js'
import { Road } from '../../single-player/eastbound/road.js'
import { Drivers, MPH } from '../../single-player/eastbound/drivers.js'
import { N, ROWS } from '../../single-player/eastbound/shaders.js'
import { trip } from '../../single-player/eastbound/places.js'
const D = new Float32Array(N * ROWS * 4), clamp = (x, a, b) => Math.max(a, Math.min(b, x))
for (const [id, a, b] of [['a406', 'chiswick', 'brent-cross'], ['a406', 'edmonton', 'redbridge'], ['m62', 'j20', 'j24'], ['m62', 'j25', 'j27'], ['m25', 'j13', 'j16']]) test(`${id}: ${a} to ${b}`, () => {
  const road = new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url)))), { from, to } = trip(id, a, b), r = new Rider(), T = new Drivers(), dt = 1 / 60
  T.calm = r.easy = true; T.road = road; T.seed(7); const s = from.s + 4, w = road.at(s, {}); r.reset(s, { bike: BIKES.sport, v: w.limit * MPH * .9 }); r.x = r.aim = w.right - w.lw * (Math.max(0, w.lanes - 2) + .5); T.reset(s); let t = 0, still = 0
  while (r.s < to.s) {
    road.send(D, r.s); const w = r.here; if (w && r.v > 9) r.aim += (w.right - w.lw * (clamp(Math.round((w.right - r.x) / w.lw - .5), 0, w.lanes - 1) + .5) - r.aim) * dt * .8 // as main.js does when nothing is pressed
    r.stick = r.gas = r.brake = 0; r.step(dt, road, T); T.plan(r.s, 0); T.step(dt, { s: r.s, x: r.x, v: r.v, t, live: r.live }, 0); t += dt; still = r.v < .5 ? still + dt : 0
    const bad = r.news.splice(0).find(n => ['crash', 'clip', 'scrape'].includes(n.kind)); assert.ok(!bad, `${bad?.kind} at ${r.s | 0}`); assert.ok(still < 60, `stuck at ${r.s | 0}`)
  }
  const mph = (r.s - s) / t / MPH; assert.ok(mph > 20 && mph < 76, `${mph.toFixed(0)} mph on average`)
})
