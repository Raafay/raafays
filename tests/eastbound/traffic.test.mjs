// The drawing half, checked without a graphics card: pretend graphics calls stand in for gl.js, and everything handed to them is looked at.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { MockRoad } from './mock-road.mjs'
import { Drivers, SIZES, MPH } from '../../single-player/eastbound/drivers.js'

const sent = globalThis.sent = { cars: [], shadows: 0, puffs: 0, draws: 0, programs: {} }
const shaders = ['../../single-player/eastbound/shaders.js'].map(p => p[0] === '/' ? pathToFileURL(p) : new URL(p, import.meta.url)).find(u => existsSync(u)) // the game's own, when they are about
const fake = {
  'gl.js': `const s = globalThis.sent, noop = () => ({}); export const gl = new Proxy({}, { get: (_, k) => /^[A-Z_0-9]+$/.test(k) ? 1 : noop }); export const mesh = () => ({}), draw = () => { s.draws++ }, use = () => {}; export const program = (n, vs, fs) => (s.programs[n] = { vs, fs }, { u: {} }); export const update = (b, data, n) => { s.last = { data, n }; s.cars.push(Float32Array.from(data.subarray(0, n))) }`,
  'shaders.js': `const p = { vs: '', fs: '' }; export const car = p, shadow = p, puff = p`
}
registerHooks({
  resolve(name, from, next) { const k = name.split('/').pop(); if (k === 'gl.js' || k === 'shaders.js' && !shaders) return { url: 'fake:' + k, shortCircuit: true }; if (k === 'shaders.js' && from.parentURL && from.parentURL.endsWith('/traffic.js')) return { url: shaders.href, shortCircuit: true }; return next(name, from) },
  load(url, about, next) { return url.startsWith('fake:') ? { format: 'module', source: fake[url.slice(5)], shortCircuit: true } : url === shaders?.href ? { ...next(url, { ...about, format: 'module' }), format: 'module' } : next(url, about) }
})
const { Traffic, MPH: again } = await import('../../single-player/eastbound/traffic.js')
const models = Object.fromEntries([...Object.entries(SIZES), ['lightbar', [1.2, .3, .2, 0]]].flatMap(([k, [wide, long, tall, mid]]) => { const m = { parts: [], sz: [wide, tall, long], lo: [-wide / 2, 0, mid - long / 2] }; return k === 'lightbar' ? [[k, m]] : [[k, m], [k + '_far', m]] }))

test('Traffic is Drivers with pictures, and keeps every method the game calls', () => {
  const t = new Traffic(models, {}); assert.ok(t instanceof Drivers); assert.equal(again, MPH)
  for (const k of ['gather', 'under', 'spray', 'draw', 'drawSpray', 'reset', 'plan', 'step', 'signal', 'snapshot', 'restore', 'advice', 'red']) assert.equal(typeof t[k], 'function', k)
  for (const [k, [wide, long]] of Object.entries(SIZES)) { assert.ok(Math.abs(t.size[k].long - long) < .001, k); assert.ok(t.size[k].wide > wide * .9 && t.size[k].wide <= wide + .001, k) } // the sizes used for driving are the ones on the screen
})

test('everything drawn is a real number and fits in the space set aside for it', () => {
  const t = new Traffic(models, {}); t.road = new MockRoad(40000); t.seed(4); t.reset(0); const me = { s: 0, x: 3.7, v: 40, live: true }; let most = 0
  for (let k = 0; k < 60 * 120; k++) {
    me.s += me.v / 60; t.plan(me.s, .8); t.step(1 / 60, me, .8); if (k % 30) continue
    sent.cars.length = 0; t.gather(me, k / 60, k % 60 ? .8 : 0, .5, 2); t.under([{ x: 1, d: 5, w: .4, l: 1, k: .8 }]); for (const a of sent.cars) for (const v of a) if (!Number.isFinite(v)) assert.fail(`not a number at ${me.s.toFixed(0)}`)
    let n = 0; for (const K of Object.values(t.kinds)) { assert.ok(K.n <= K.max); n += K.n } most = Math.max(most, n); assert.ok(t.sn <= 131 && t.pn <= 560); t.draw(0); t.draw(1); t.drawSpray()
  }
  assert.ok(most > 60, `${most} vehicles drawn at once`); assert.ok(sent.draws > 100)
})

test('vehicles on slip roads are lifted to the height of the slip road', { skip: shaders ? false : 'the game\'s shaders are not here' }, () => { new Traffic(models, {}); assert.match(sent.programs.car.vs, /p\.y \+ iLift/); assert.match(sent.programs.shadow.vs, /\.012 \+ iA\.w/) })
