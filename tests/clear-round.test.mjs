// Checks the rules, the courses and the links behind Clear Round.
//   node --test tests/clear-round.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'
const src = '../single-player/clear-round/source/src/', { Card, tally, readLog, write, TALLEST, WIDEST, WIDEST_TRIPLE, WIDEST_WATER } = await import(src + 'rules.js'), { course } = await import(src + 'course.js'), { random, pack, unpack } = await import(src + 'look.js'), link = await import(src + 'link.js')

test('adds up an Accumulator', () => {
  const c = new Card(); for (let i = 0; i < 9; i++) c.add('c', 5000); assert.equal(c.points, 45); c.add('j', 5000); assert.equal(c.points, 65); c.add('e', 2000, 3); assert.equal(c.points, 62); c.add('d', 5000); assert.equal(c.points, 62); c.add('r', 5000); assert.equal(c.points, 58); c.add('r', 5000); assert.equal(c.out, 'refusals')
  const t = tally(readLog(write(c.log))); assert.equal(t.points, c.points); assert.equal(t.fence, c.fence); assert.equal(t.out, c.out); assert.equal(tally(readLog('j5000')), null)
})
test('lays out courses inside the rules for the weeks ahead', () => {
  const week = Math.floor((Date.now() / 864e5 + 3) / 7); for (let s = week; s < week + 12; s++) for (let r = 1; r <= 6; r++) { const c = course(s, r); assert.equal(c.fences.length, 10); assert.ok(c.length <= 600); for (const f of [...c.fences, c.joker]) { assert.ok(f.h <= TALLEST); assert.ok(f.spread <= (f.kind === 'water' ? WIDEST_WATER : f.kind === 'triple' ? WIDEST_TRIPLE : WIDEST)) } }
})
test('a look survives being written small, and so does a score in a link', () => {
  for (let i = 0; i < 200; i++) { const l = random(); assert.deepEqual(unpack(pack(l)), l); const r = link.read(new URL(link.scoreLink({ seed: 2973, points: 87, fence: 14, name: 'Copper Beech', look: l })).search); assert.equal(r.points, 87); assert.equal(r.name, 'Copper Beech'); assert.deepEqual(r.look, l) }
  assert.equal(link.read('?beat=-4&course=1'), null); assert.equal(link.read('?beat=9&course=2973&by=<b>x').name, null); assert.equal(link.read('?ride=b2cdf').code, 'B2CDF')
})
