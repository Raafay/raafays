// Tries to cheat at How Much?!, and checks the scoring and the days. Everything priced here is made up.
//   node --experimental-sqlite --test tests/how-much.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs'
const at = f => new URL(`../single-player/how-much/${f}`, import.meta.url), { default: server, score } = await import(at('server/worker.js'))
let now = Date.parse('2027-02-03T12:00:00Z'); Date.now = () => now // the real clock is never used
const later = s => { now += s * 1000 }, quiet = f => async () => { const e = console.error; console.error = () => {}; try { await f() } finally { console.error = e } }

function world(days = ['2027-02-02', '2027-02-03', '2027-02-04']) {
  const sql = new DatabaseSync(':memory:'), photos = new Map(); sql.exec(readFileSync(at('server/schema.sql'), 'utf8'))
  const DB = { prepare: q => { const s = sql.prepare(q), n = Math.max(0, ...[...q.matchAll(/\?(\d+)/g)].map(m => +m[1])), go = a => ({ first: async () => s.get(...a) ?? null, all: async () => ({ results: s.all(...a) }), run: async () => ({ meta: s.run(...a) }) }); return { bind: (...a) => { assert.equal(a.length, n, q); return go(a) }, ...go([]) } } }
  days.forEach((day, d) => { for (let i = 0; i < 5; i++) { const photo = `photo${d}x${i}`.padEnd(16, '0'); sql.prepare("INSERT INTO items (day, i, clue, about, pence, name, fact, source, link, photo, src, credit, page) VALUES (?, ?, ?, 'about', ?, ?, 'SECRET fact', 'SECRET source', 'https://secret.example/', ?, 'https://secret.example/a.jpg', 'SECRET credit', 'https://secret.example/p')").run(day, i, `clue ${d}.${i}`, (i + 1) * 1000 + d, `SECRET name ${d}.${i}`, photo); photos.set(photo, { value: 'picture', metadata: { day, type: 'image/jpeg' } }) } })
  const env = { DB, PHOTOS: { getWithMetadata: async k => photos.get(k) || { value: null, metadata: null } }, LIMIT: { limit: async () => ({ success: true }) } }
  const call = (path, init) => server.fetch(new Request('https://x.example/' + path, init), env)
  const player = (id = [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, '0')).join('')) => async (what, more = {}) => { const r = await call(what, { method: 'POST', headers: { Origin: 'https://raafays.com', 'Content-Length': '99' }, body: JSON.stringify({ id, ...more }) }); return { status: r.status, text: await r.clone().text(), ...await r.json() } }
  return { env, sql, call, player }
}
const today = { day: '2027-02-03' }
async function whole(me, guesses = [1000, 2000, 3000, 4000, 5000], day = today) { let r; for (let i = 0; i < 5; i++) { await me('show', day); later(5); r = await me('guess', { ...day, i, pence: guesses[i] }) } return r }

test('scores by how close it is, however big the price', () => {
  assert.equal(score(1000, 1000), 100); assert.equal(score(500, 1000), 50); assert.equal(score(2000, 1000), 50); assert.equal(score(900, 1000), 90); assert.equal(score(5e9, 1e10), 50); assert.equal(score(null, 1000), 0); assert.equal(score(0, 1000), 0)
  assert.equal(score(990, 1000), 99); assert.equal(score(994, 1000), 99, 'only a bang-on guess gets 100'); assert.equal(score(1, 1e10), 0)
})
test('nothing about the answer is sent before the guess', async () => {
  const { player } = world(), me = player()
  for (const r of [await me('now'), await me('show', today), await me('now')]) { assert.equal(r.status, 200); assert.doesNotMatch(r.text, /SECRET|secret|pence|1001/) }
  const r = await me('guess', { ...today, i: 0, pence: 900 }); assert.equal(r.seen[0].pence, 1001); assert.match(r.seen[0].name, /SECRET/); assert.doesNotMatch(r.text, /name 1\.1|2001/, 'and nothing about the next one either')
})
test('the first guess is the one that counts', async () => {
  const { player } = world(), me = player(); await me('show', today); later(4); await me('guess', { ...today, i: 0, pence: 10 })
  const again = await me('guess', { ...today, i: 0, pence: 1001 }); assert.equal(again.seen[0].guess, 10); assert.equal(again.total, 1); assert.equal(again.step, 1)
  await me('show', today); const both = await Promise.all([20, 2001, 2001, 2001].map(pence => me('guess', { ...today, i: 1, pence }))); for (const r of both) { assert.equal(r.step, 2); assert.equal(r.seen.length, 2); assert.equal(r.seen[1].guess, 20) }
})
test('the clock can\u2019t be stopped by leaving, coming back or asking again', async () => {
  const { player } = world(), me = player(); await me('show', today); later(12); assert.equal((await me('now')).open.left, 8000); assert.equal((await me('show', today)).open.left, 8000)
  later(30); const r = await me('guess', { ...today, i: 0, pence: 1001 }); assert.equal(r.seen[0].guess, null); assert.equal(r.seen[0].points, 0, 'right, but far too late')
  await me('show', today); later(3600); const back = await me('now'); assert.equal(back.step, 2); assert.equal(back.open, undefined); assert.equal(back.seen[1].points, 0)
})
test('you can\u2019t skip ahead, go back or play one that isn\u2019t open', async () => {
  const { player } = world(), me = player(); assert.equal((await me('guess', { ...today, i: 0, pence: 5 })).status, 409); await me('show', today)
  for (const i of [1, 4, 5, -1, .5, '0', null]) assert.equal((await me('guess', { ...today, i, pence: 5 })).status, 409)
  for (const pence of ['1001', -4, 1e20, NaN, {}, 10.5]) { const you = player(); await you('show', today); assert.equal((await you('guess', { ...today, i: 0, pence })).seen[0].points, 0) }
})
test('the day comes from the server, and tomorrow can\u2019t be seen early', async () => {
  const { player, call } = world(), me = player()
  for (const day of ['2027-02-04', '2026-12-25', 'tomorrow', undefined, 7]) { const r = await player()('show', { day }); assert.equal(r.day, '2027-02-03'); assert.equal(r.open.clue, 'clue 1.0') }
  assert.equal((await me('guess', { day: '2027-02-04', i: 0, pence: 5 })).status, 409)
  assert.equal((await call('photo/photo1x0000000000'.slice(0, 22))).status, 200); assert.equal((await call('photo/photo2x0000000000'.slice(0, 22))).status, 404); assert.equal((await call('photo/nothing')).status, 404)
})
test('a shared score comes from the server and gives nothing away', async () => {
  const { player, call, sql } = world(), me = player(); await me('show', today); const code = sql.prepare('SELECT code FROM plays').get().code; assert.equal((await call('result/' + code)).status, 404, 'not until they have finished'); await me('guess', { ...today, i: 0, pence: 1001 })
  for (let i = 1; i < 5; i++) { await me('show', today); await me('guess', { ...today, i, pence: 500 }) }
  const r = await (await call('result/' + code)).text(); assert.deepEqual(JSON.parse(r), { day: '2027-02-03', points: [100, 25, 17, 12, 10], total: 164 }); assert.equal((await call('result/BBBBBBBB')).status, 404); assert.equal((await call("result/'OR1=1--")).status, 404)
  const end = await me('now'); assert.equal(end.done, true); assert.equal(end.code, code); assert.equal(end.total, 164)
})
test('everybody\u2019s scores add up', async () => {
  const { player } = world(); await whole(player(), [10, 10, 10, 10, 10]); await whole(player(), [500, 1000, 1500, 2000, 2500]); const r = await whole(player(), [1001, 2001, 3001, 4001, 5001]); assert.equal(r.total, 500); assert.equal(r.players, 3); assert.equal(r.under, 2)
})
test('starting just before midnight still counts, and then it\u2019s a new day', async () => {
  const { player } = world(), me = player(); now = Date.parse('2027-02-03T23:59:55Z'); assert.equal((await me('now')).next, 5000); await me('show', today); later(9); const r = await me('guess', { ...today, i: 0, pence: 1001 }); assert.equal(r.day, '2027-02-03'); assert.equal(r.seen[0].points, 100)
  const fresh = await me('now'); assert.equal(fresh.day, '2027-02-04'); assert.equal(fresh.step, 0); assert.equal((await player()('show', today)).day, '2027-02-04', 'but nobody can start yesterday')
  now = Date.parse('2027-07-01T22:30:00Z'); assert.equal((await quietly(() => world(['2027-07-01']).player()('now'))).next, 1800000, 'midnight is an hour earlier in summer'); now = Date.parse('2027-02-03T12:00:00Z')
})
const quietly = async f => { const e = console.error; console.error = () => {}; try { return await f() } finally { console.error = e } }
test('goes round again if nobody has added anything for today', quiet(async () => {
  const { player } = world(['2027-01-01', '2027-01-02', '2027-01-03']), seen = []; for (const day of ['04', '05', '06', '07']) { now = Date.parse(`2027-01-${day}T12:00:00Z`); seen.push((await player()('show')).open.clue) }
  assert.deepEqual(seen, ['clue 1.0', 'clue 2.0', 'clue 1.0', 'clue 2.0'], 'in order, and never the days before 2 January'); now = Date.parse('2027-02-03T12:00:00Z'); assert.equal((await world([]).player()('now')).status, 503)
}))
test('only our own pages can play', async () => {
  const { call } = world(), body = JSON.stringify({ id: 'a'.repeat(32) }), post = (Origin, path = 'show', b = body) => call(path, { method: 'POST', headers: { 'Content-Length': String(b.length), ...(Origin ? { Origin } : {}) }, body: b })
  assert.equal((await post('https://evil.example')).status, 404); assert.equal((await post('')).status, 404); assert.equal((await post('https://raafays.com.evil.example')).status, 404); assert.equal((await post('https://raafays.com')).status, 200); assert.equal((await post('https://raafays.com', 'items')).status, 404)
  assert.equal((await post('https://raafays.com', 'show', '{')).status, 400); assert.equal((await post('https://raafays.com', 'show', '{"id":"x"}')).status, 400); assert.equal((await call('show')).status, 404); assert.equal((await post('https://raafays.com', 'show', JSON.stringify({ id: 'a'.repeat(32), more: 'x'.repeat(600) }))).status, 413)
})
test('no prices are written down in the public code', () => {
  for (const f of ['game.js', 'index.html', 'style.css', 'server/worker.js', 'server/schema.sql', 'server/wrangler.jsonc']) assert.doesNotMatch(readFileSync(at(f), 'utf8'), /INSERT INTO items|"pence"\s*:/, f)
})
