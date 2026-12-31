// Everyone else on the road: what the phones tell each other, where each bike is drawn between messages, and who is winning.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { Road } from '../../single-player/eastbound/road.js'
import { write, read, Mate, slot, order, LINE, SIZE, BRAKE, DOWN, DONE, AWAY } from '../../single-player/eastbound/pack.js'
const bundle = (...all) => { const b = new Uint8Array(1 + all.length * SIZE); all.forEach(([id, o], i) => { b.set(new Uint8Array(write(o)), 1 + i * SIZE); b[1 + i * SIZE] = id }); return b.buffer }

test('a place comes out as it went in', () => {
  const a = { t: 1234.567, s: 190768.123, x: -7.42, v: 83.21, u: -6.5, lean: -.83, push: -9.4, flags: BRAKE | DONE }, b = { t: -3.2, s: -41.5, x: 12.3, v: 0, u: 0, lean: 0, push: 0, flags: 0 }, [p, q] = read(bundle([7, a], [200, b]))
  assert.equal(p.id, 7); assert.equal(q.id, 200); for (const [o, m] of [[a, p], [b, q]]) { assert.equal(m.flags, o.flags); for (const [k, d] of [['t', .001], ['s', .001], ['x', .006], ['v', .006], ['u', .006], ['lean', .006], ['push', .06]]) assert.ok(Math.abs(m[k] - o[k]) <= d, `${k}: ${m[k]} for ${o[k]}`) } assert.deepEqual(read(new Uint8Array([1]).buffer), [])
})
// A rider who weaves and speeds up and slows down, seen through messages that come so often, late, and now and then not at all.
function seen({ every, late, lose = 0 }) {
  const real = t => ({ s: 100 + 45 * t + 60 * Math.sin(t * .35), v: 45 + 21 * Math.cos(t * .35), push: -7.35 * Math.sin(t * .35), x: 3 * Math.sin(t * .9), u: 2.7 * Math.cos(t * .9) }), m = new Mate(2), post = []; let next = 0, worst = 0, side = 0, jump = 0, was = null, n = 0
  for (let t = 0; t < 40; t += 1 / 60) { if (t >= next) { next = t + every; if (!(lose && (n++ % lose) === 0)) post.push([t + late, { ...real(t), t, lean: 0, flags: 0 }]) } while (post.length && post[0][0] <= t) m.hear(post.shift()[1], t); m.move(t, 1 / 60); if (t < 2 || !m.on) continue; const q = real(t); worst = Math.max(worst, Math.abs(m.s - q.s)); side = Math.max(side, Math.abs(m.x - q.x)); if (was) jump = Math.max(jump, Math.abs(m.s - was.s - q.v / 60), Math.abs(m.x - was.x) - .06); was = { s: m.s, x: m.x } }
  return { worst, side, jump }
}
test('a bike is drawn where it really is, even though the news is late', () => {
  let q = seen({ every: .11, late: .06 }); assert.ok(q.worst < .5 && q.side < .3 && q.jump < .2, `good line: ${JSON.stringify(q)}`)
  q = seen({ every: .22, late: .15 }); assert.ok(q.worst < 1.2 && q.side < .55 && q.jump < .3, `slow line: ${JSON.stringify(q)}`); q = seen({ every: .12, late: .2, lose: 4 }); assert.ok(q.worst < 1.6 && q.side < .8 && q.jump < .4, `bad line: ${JSON.stringify(q)}`)
})
test('somebody who stops sending goes, unless they have parked', () => {
  const m = new Mate(3); m.hear({ t: 5, s: 100, x: 0, v: 30, u: 0, lean: 0, push: 0, flags: 0 }, 5); m.move(6, .1); assert.ok(m.on); m.move(11, .1); assert.ok(!m.on); m.hear({ t: 12, s: 400, x: 0, v: 0, u: 0, lean: 0, push: 0, flags: DONE }, 12); m.move(90, .1); assert.ok(m.on && m.done && m.s === 400)
  m.hear({ t: 91, s: 400, x: 0, v: 20, u: 0, lean: 0, push: 0, flags: AWAY }, 91); m.move(91, .1); assert.ok(!m.on); m.hear({ t: 92, s: 420, x: 0, v: 20, u: 0, lean: .1, push: 0, flags: DOWN }, 92); for (let i = 0; i < 60; i++) m.move(92 + i / 60, 1 / 60); assert.ok(m.lean > 1.2, 'down on its side'); m.hear({ t: 91.5, s: 5, x: 0, v: 0, u: 0, lean: 0, push: 0, flags: 0 }, 93); assert.equal(m.last.s, 420, 'old news is ignored')
})
test('everyone has a place of their own on the grid', () => {
  for (const id of ['a406', 'm62', 'm25']) { const road = new Road(new Uint8Array(readFileSync(new URL(`../../single-player/eastbound/roads/${id}.road`, import.meta.url)))); for (const from of [0, 9295, 37726]) { const all = Array.from({ length: 100 }, (_, i) => slot(road, from, i)), w = road.at(from + LINE, {}); for (const [i, a] of all.entries()) { assert.ok(a.x > w.left && a.x < w.right, `${id}: ${a.x}`); assert.ok(a.s <= from + LINE && a.s > from + LINE - 400); for (const b of all.slice(0, i)) assert.ok(Math.abs(a.x - b.x) > 1.5 || Math.abs(a.s - b.s) > 4, `${id}: two riders in one place`) } } }
})
test('who is winning', () => {
  const s = { 1: 500, 2: 900, 3: 0, 4: 1200, 5: 300 }, who = [{ id: 1, end: 0 }, { id: 2, end: 91000 }, { id: 3, end: 0, out: true }, { id: 4, end: 88000 }, { id: 5, end: 0 }]; assert.deepEqual(order(who, id => s[id]).map(q => q.id), [4, 2, 1, 5, 3])
})
