// Checks the real save points in stops.js, and that they match the road files if those are on this machine.
//   node --test tests/stops.test.mjs        (ROADS=<folder> says where the road files are)
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'
import { ROADS, BIKES, SLICE } from '../../single-player/eastbound/stops.js'
test('each road starts at nought, ends at its finish, and is about as long as it should be', () => {
  for (const [id, miles, least] of [['a406', 25.7, 5], ['m62', 107, 4], ['m25', 117, 4]]) {
    const { stops, label } = ROADS[id], end = stops.at(-1); assert.equal(label.toLowerCase(), id); assert.deepEqual([stops[0].s, stops[0].kind, end.kind], [0, 'start', 'finish']); assert.ok(Math.abs(end.s / 1609.344 / miles - 1) < .015, `${id} is ${(end.s / 1609.344).toFixed(1)} miles`)
    assert.ok(stops.length - 2 >= least, `${id} has ${stops.length - 2} save points`); stops.forEach((q, i) => { assert.ok(Number.isInteger(q.s) && q.name && (!i || q.s - stops[i - 1].s >= 500), `${id} ${q.name}`); assert.equal(i && i < stops.length - 1 ? /^(services|fuel)$/.test(q.kind) : true, true) })
  }
  assert.deepEqual(Object.entries(BIKES).map(([k, b]) => [k, b.mph]), [['sport', 186], ['super', 249]]); assert.ok(249 * .44704 * 1.01 * SLICE / 1000 < 255, 'a slice at top speed fits in one byte')
})
test('they match the road files', { skip: !existsSync(process.env.ROADS || fileURLToPath(new URL('../../single-player/eastbound/roads', import.meta.url))) }, () => {
  try { execFileSync(process.execPath, [fileURLToPath(new URL('../../single-player/eastbound/tools/stops.mjs', import.meta.url)), process.env.ROADS || fileURLToPath(new URL('../../single-player/eastbound/roads', import.meta.url)), '--check'], { encoding: 'utf8' }) } catch (e) { assert.fail(`stops.js is behind the road files. Run tools/stops.mjs again.\n${e.stdout}`) }
})
