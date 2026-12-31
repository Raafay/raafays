// High scores, from the points on the bike to the ranking.
//   node --experimental-sqlite --test tests/eastbound/high.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { DatabaseSync } from 'node:sqlite'
import { clock, skip, world, phone } from './pretend.mjs'
import { Points, chase } from '../../single-player/eastbound/points.js'
const MPH = .44704, fails = (p, about) => assert.rejects(p, e => { for (const k in about) assert.equal(e[k], about[k], e.say); return true })
// So many seconds at so many mph, passing somebody close every so often.
function ridden(secs, mph, { close = 0, fps = 60 } = {}) { const p = new Points(), v = typeof mph === 'function' ? mph : () => mph; for (let i = 0; i < secs * fps; i++) { p.ride(1 / fps, v(i / fps) * MPH / fps); if (close && i % (close * fps) === fps) p.pass(i % 2 ? 1 : -1) } return p }
const go = async (who, road = 'm62', bike = 'super') => { const r = who.use().go(road, bike); await r.ready; return r }

test('points: one a metre at 70 mph, two at 140, and close passes on top', () => {
  assert.ok(Math.abs(ridden(100, 70).total / (7000 * MPH) - 1) < .001); assert.ok(Math.abs(ridden(100, 140).total / (14000 * MPH) / 2 - 1) < .001); assert.ok(Math.abs(ridden(100, 140, { fps: 23 }).total / ridden(100, 140).total - 1) < .001, 'the same on a slow phone')
  const p = new Points(); assert.deepEqual(p.pass(1), { won: 60, two: false }); assert.deepEqual([p.pass(1).won, p.pass(-1)], [120, { won: 450, two: true }]); p.ride(3, 100); p.pass(1); p.ride(1, 30); p.pass(1); assert.equal(p.times, 5); assert.equal(p.pass(1).won, 300); assert.equal(p.times, 5, 'five times is the most'); p.ride(4.1, 100); assert.equal(p.times, 1, 'and it runs out'); p.pass(1); p.touch(); assert.equal(p.times, 1)
  const q = new Points(); q.ride(5, 200, true); assert.equal(q.total, 0, 'the hard shoulder scores nothing'); assert.equal(q.metres, 200)
})
test('the trace says how far and how long, whatever the frame rate', () => {
  for (const fps of [60, 31, 9]) { const p = ridden(37.3, t => 60 + 40 * Math.sin(t / 5), { fps }), t = p.trace(), bytes = [...atob(t.run)].map(c => c.charCodeAt(0)); assert.ok(Math.abs(bytes.reduce((a, b) => a + b) - p.metres) <= 1); assert.ok(Math.abs((bytes.length - 1) * 2000 + t.rest - p.ms) <= 1); assert.equal(p.trace(), t, 'and stays the same if asked again') }
})
test('who to chase next: a friend from a link first, then whoever is just above', () => {
  const rows = [{ plate: 'A1', points: 900 }, { plate: 'B2', points: 500 }, { plate: 'ME', points: 400 }], c = chase(rows, { plate: 'ME', best: 450, dare: { plate: 'C3', points: 300 } })
  assert.deepEqual([0, 300, 301, 450, 451, 501, 901].map(n => { const q = c.next(n); return q && (q.mine ? 'mine' : q.plate) }), ['C3', 'C3', 'mine', 'mine', 'B2', 'A1', null]); assert.equal(chase([], {}).next(0), null)
})
test('a score goes on the ranking, and only the best one counts', async () => {
  const w = world(), a = await phone(w), b = await phone(w); await a.use().claim('AB12 CDE'); await b.use().claim('BD24 RAF')
  let r = await go(a), p = ridden(120, 130, { close: 7 }); await skip(120000); let got = await a.use().over(r, p.trace()); assert.deepEqual([got.place, got.better, got.points], [1, true, p.score])
  r = await go(b); assert.deepEqual(r.rows, [{ plate: 'AB12CDE', points: p.score }], 'he can see who there is to beat'); const more = ridden(200, 130, { close: 7 }); await skip(200000); got = await b.use().over(r, more.trace()); assert.deepEqual([got.place, got.better], [1, true])
  r = await go(a); const less = ridden(30, 100); await skip(30000); got = await a.use().over(r, less.trace()); assert.deepEqual([got.place, got.better, got.points, got.best], [2, false, less.score, p.score]); assert.equal(a.use().high('m62'), p.score)
  const { rows } = await a.use().table('m62', 'all', 'high'); assert.deepEqual(rows.map(r => [r.place, r.plate, r.points, !!r.me]), [[1, 'BD24RAF', more.score, false], [2, 'AB12CDE', p.score, true]]); assert.equal((await a.use().table('m62', 'week', 'high')).rows.length, 2); assert.deepEqual((await a.use().table('m62', 'all', 'time')).rows, [])
  await skip(8 * 864e5); assert.deepEqual((await a.use().table('m62', 'week', 'high')).rows, [], 'a new week starts empty'); assert.equal((await a.use().table('m62', 'all', 'high')).rows.length, 2)
  await a.use().giveUp('AB12CDE'); assert.equal((await b.use().table('m62', 'all', 'high')).rows.length, 1, 'a plate given up takes its scores with it')
})
test('losing the answer on the way back does no harm', async () => {
  const w = world(), a = await phone(w); await a.use().claim('AB12 CDE'); const r = await go(a), p = ridden(60, 120); await skip(60000); a.dropAnswers = 1; await fails(a.use().over(r, p.trace()), { offline: true }); assert.equal(a.scores.mine.owed.length, 1)
  await a.use().owed(); assert.equal(a.scores.mine.owed.length, 0); assert.deepEqual(w.rows('SELECT points FROM road_scores WHERE week = ?', 'all'), [{ points: p.score }])
})
test('no signal, or no plate yet: it waits on the phone', async () => {
  const w = world(), a = await phone(w); let r = await go(a), p = ridden(60, 120); await skip(60000); await fails(a.use().over(r, p.trace()), { about: 'plate' }); assert.equal(a.use().high('m62'), p.score)
  await a.use().claim('AB12 CDE'); assert.equal(a.use().high('m62'), p.score, 'the score follows him to his new plate'); assert.equal((await a.use().pay(r)).place, 1)
  r = await go(a); const q = ridden(90, 120); await skip(90000); a.signal = false; await fails(a.use().over(r, q.trace()), { offline: true }); a.signal = true; const again = await a.reopen(); await skip(5000); assert.equal(again.scores.mine.owed.length, 0, 'sent when the game is next opened'); assert.equal(w.rows('SELECT points FROM road_scores WHERE week = ?', 'all')[0].points, q.score)
  a.use(); a.signal = false; const none = await go(a); await skip(1000); await fails(a.use().over(none, ridden(5, 80).trace()), { offline: true })
})
test('made-up scores are turned away', async () => {
  const w = world(), a = await phone(w), b = await phone(w); await a.use().claim('AB12 CDE'); const p = ridden(60, 120, { close: 9 }), send = async (change, wait = 60000, bike = 'sport') => { const r = await go(a, 'm62', bike); await skip(wait); const t = { ...p.trace(), ...change(r) }; return a.use().over(r, t) }, no = (change, ...more) => fails(send(change, ...more), { status: 403 })
  await no(() => ({ points: p.score * 2 })); await no(() => ({ close: 5000, points: 900000 })); await no(() => ({}), 20000) // ridden for longer than it has been
  await no(() => ({ run: btoa(String.fromCharCode(...Array(30).fill(250))), points: 100 })); await no(() => ({ run: btoa(String.fromCharCode(...Array(900).fill(210))), points: 100 }), 2e6, 'super') // too fast for the bike, and longer than the road
  await no(r => { r.ticket = r.ticket.replace('m62', 'm25') }); await no(() => ({ run: '***' })); await no(() => ({ points: 1.5 })); const mine = await go(b); await skip(60000); await no(r => { r.ticket = mine.ticket })
  assert.equal(w.rows('SELECT COUNT(*) AS n FROM road_scores')[0].n, 0); await no(() => ({}), 25 * 36e5); assert.equal((await send(() => ({}))).place, 1, 'and an honest one is let in')
})
test('hard riding, all throttle and brakes, is still believed', async () => {
  const w = world(), a = await phone(w); await a.use().claim('AB12 CDE'); for (const f of [t => 90 + 85 * Math.sin(t * 1.1), t => t % 6 < 3 ? 40 + t % 6 * 25 : 115 - (t % 6 - 3) * 25]) { const r = await go(a, 'm62', 'sport'), p = ridden(300, f, { close: 2 }); await skip(300000); assert.equal((await a.use().over(r, p.trace())).points, p.score) }
})
test('upgrade.sql adds the table to a server that is already running', () => {
  const at = f => readFileSync(new URL(`../../single-player/eastbound/server/${f}`, import.meta.url), 'utf8'), a = new DatabaseSync(':memory:'), b = new DatabaseSync(':memory:'), shape = d => d.prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE 'road_%' ORDER BY name").all().map(r => ({ ...r })); a.exec(at('schema.sql')); b.exec(at('upgrade.sql')); b.exec(at('upgrade.sql')); assert.deepEqual(shape(b), shape(a)); assert.ok(shape(a).some(r => r.name === 'road_scores'))
})
