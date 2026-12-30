// Checks the rules behind the Eastbound ranking, on a pretend database.
//   node --experimental-sqlite --test tests/eastbound.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs'
import server from '../single-player/eastbound/server/worker.js'

const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../single-player/eastbound/server/schema.sql', import.meta.url), 'utf8'))
const prepare = (q, a = []) => ({ q, a, bind: (...b) => prepare(q, b), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => db.prepare(q).run(...a) })
const batch = async list => { db.exec('BEGIN'); try { for (const s of list) db.prepare(s.q).run(...s.a); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e } }
const env = { SECRET: 'x'.repeat(40), RUDE: '=arse rudeword', DB: { prepare, batch } }
const real = Date.now; let later = 0; Date.now = () => real() + later
const call = async (path, body, Origin = 'https://raafays.com') => { const r = await server.fetch(new Request('https://x/eastbound/' + path, body ? { method: 'POST', body: JSON.stringify(body), headers: { Origin } } : {}), env); return { status: r.status, body: await r.json() } }
const id = n => ('rider' + n + 'a'.repeat(20)).slice(0, 20)
async function ride(who, name, points, secs = 100, over = {}) { const { ticket } = (await call('start', { id: id(who) })).body; later += secs * 1000; const run = { points, secs, metres: secs * 55, top: 150, passes: 20, ...over, id: id(who), ticket, name }; return { ...(await call('finish', run)), run } }

test('keeps each rider\u2019s best and puts them in order', async () => {
  let r = await ride(1, 'Raafay', 9000); assert.equal(r.status, 200); assert.equal(r.body.rank, 1); assert.ok(r.body.better)
  for (let i = 2; i < 14; i++) await ride(i, 'Rider ' + i, 1000 * i)
  r = await ride(1, 'Raafay', 5000); assert.equal(r.body.points, 9000); assert.ok(!r.body.better); assert.equal(r.body.of, 13)
  r = await ride(1, 'Raafay', 11500); assert.equal(r.body.rank, 3); assert.ok(r.body.rows.some(q => q.me && q.name === 'Raafay'))
})
test('a ride counts once, for the rider who made it, and only if it could have happened', async () => {
  const { run } = await ride(1, 'Raafay', 700); assert.equal((await call('finish', run)).status, 409); assert.equal((await call('finish', { ...run, id: id(2) })).status, 403)
  assert.equal((await ride(9, 'Cheat', 900000)).status, 403); assert.equal((await ride(9, 'Cheat', 900, 100, { metres: 90000 })).status, 403); assert.equal((await ride(9, 'Cheat', 'lots')).status, 400)
  const { ticket } = (await call('start', { id: id(9) })).body; assert.equal((await call('finish', { points: 9000, secs: 100, metres: 5500, top: 150, passes: 20, id: id(9), ticket, name: 'Quick' })).status, 403)
})
test('names', async () => {
  for (const n of ['A', 'Rud3w0rd', 'RUUDEWORD', 'Arse', '<b>Bob</b>', 'ThisNameIsFarTooLong', '...']) { const r = await ride(20, n, 500); assert.equal(r.status, 400, n); assert.equal(r.body.about, 'name') }
  for (const n of ['Parsein', '\u0645\u062d\u0645\u062f', 'O\'Neil Jr.', 'Zo\u00eb']) assert.equal((await ride(20, n, 500)).status, 200, n)
})
test('the week starts again on Monday, other sites are refused and no one\u2019s number is given away', async () => {
  assert.ok((await call('top', { id: id(1), when: 'week' })).body.of > 0); later += 8 * 864e5; assert.equal((await call('top', { id: id(1), when: 'week' })).body.of, 0)
  assert.equal((await call('start', { id: id(1) }, 'https://example.com')).status, 404); assert.ok(!JSON.stringify((await call('top')).body).includes('"id"'))
})
