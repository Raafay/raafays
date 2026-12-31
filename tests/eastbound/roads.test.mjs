// Checks the timed rides, the ranking and who owns which plate, with the real server code and the real phone code.
//   node --experimental-sqlite --test tests/roads.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'
import { world, phone, ride, begin, skip, settle, clock, ROADS, BIKES } from './pretend.mjs'
import { SLICE } from '../../single-player/eastbound/stops.js'
import { MOST } from '../../single-player/eastbound/plates.js'
import { vouch } from '../../single-player/eastbound/server/lobby/rules.js'

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m || ''} ${a} should be within ${d} of ${b}`)
const caught = async p => { try { await p } catch (e) { return e } assert.fail('that should have been refused') }
const steps = p => p.sent.filter(q => q.path === 'roads/step'), last = p => steps(p).at(-1)
async function owned(w, plate = 'AB12 CDE') { const p = await phone(w); await p.use().claim(plate); await settle(); return p }
async function whole(p, road = 'a406', bike = 'sport', fast = .8) { await begin(p, road, bike); await ride(p, { fast }); const r = await p.use().finish(); await settle(); return r }

test('a ride from end to end goes on the ranking with the time on the screen', async () => {
  const w = world(), p = await owned(w), t0 = clock.now, r = await whole(p)
  assert.equal(r.ms, p.view.ms); near(r.ms, ROADS.a406.stops.at(-1).s / (.8 * 186 * .44704) * 1000, 60); near(r.ms, clock.now - t0, 100)
  assert.deepEqual([r.place, r.better, r.best], [1, true, r.ms]); assert.deepEqual(r.rows, [{ place: 1, plate: 'AB12CDE', bike: 'sport', ms: r.ms, me: true }])
  assert.equal(steps(p).length, 7); assert.ok(steps(p).every(q => q.status === 200 && JSON.stringify(q.body).length < 900)); assert.equal(p.scores.mine.rides.length, 0); assert.equal(p.scores.mine.best['AB12CDE a406'], r.ms)
  for (const [road, bike] of [['m62', 'super'], ['m25', 'super'], ['m62', 'sport']]) { const q = await whole(p, road, bike, 1); assert.equal(q.ms, p.view.ms); near(q.ms, ROADS[road].stops.at(-1).s / (BIKES[bike].mph * .44704) * 1000, 60, 'flat out all the way is allowed') }
})
test('a timed ride between two junctions has a ranking of its own', async () => {
  const w = world(), id = 'm62~j20~j26', p = await owned(w), r = await whole(p, id, 'super', .6); assert.equal(r.ms, p.view.ms); assert.equal(p.view.legs, 2); assert.deepEqual([p.view.from.name, r.place, r.better], ['Bradford', 1, true]); assert.equal(p.scores.mine.best[`AB12CDE ${id}`], r.ms)
  const q = await owned(w, 'AB12 CDF'); await begin(q, id, 'super'); await ride(q, { until: 'save' }); await ride(q, { metres: 3000 }); assert.equal(q.use().crash().from.name, 'Birch'); assert.equal(q.use().left(id).leg, 1); assert.equal(q.use().left('m62'), null); q.view = q.use().carryOn(id); await ride(q, { from: q.view.from.s, fast: .6 }); const z = await q.use().finish(); assert.equal(z.place, 2)
  assert.deepEqual((await p.use().table(id)).rows.map(r => r.plate), ['AB12CDE', 'AB12CDF']); for (const other of ['m62', 'm62~j26~j20', 'm62~j20~j25']) assert.equal((await p.use().table(other)).rows.length, 0, other); assert.equal((await w.call('roads/top?road=m62~j20~j26')).body.rows.length, 2)
  const key = p.scores.mine.key; for (const road of ['m62~j20', 'm62~j20~j99', 'm62~j20~j26~x', 'm62~j20~j20']) assert.equal((await w.call('roads/start', { key, road, bike: 'super' })).status, 400, road); assert.equal((await w.call('roads/go', { key, road: id, bike: 'super' })).status, 400, 'high scores are for whole roads')
  const s = await owned(w, 'AB12 CDG'); await begin(s, id, 'super'); await ride(s, { until: 'save' }); s.use().leave(); await settle(); const c = s.use().code('AB12CDG'), t = await phone(w); await t.use().bring('AB12 CDG', c); assert.equal(t.use().left(id).leg, 1, 'and goes with the plate to another phone')
})
test('the same ride counts the same on a slow phone and a fast one', async () => {
  const w = world(), times = []; for (const fps of [7, 24, 60, 120]) { const p = await owned(w, `AB12 C${'DEFG'[times.length]}E`); await begin(p); await ride(p, { fps, fast: s => .7 + .25 * Math.sin(s / 900) }); times.push((await p.use().finish()).ms) }
  for (const t of times) near(t, times[2], 700)
})
test('coming off sends you back, and the time already spent still counts', async () => {
  const w = world(), p = await owned(w); await begin(p); await ride(p, { until: 'save' }); const at = p.view.ms
  await ride(p, { metres: 3000 }); assert.equal(p.view.leg, 1); let v = p.use().crash(); assert.equal(v.from.s, 5600); assert.equal(v.falls, 1); near(v.ms - at, 3000 / (.8 * 83.15) * 1000, 120); const spent = v.ms
  await skip(20000); assert.equal(p.use().tick({ s: 8100, live: false }).ms, spent, 'lying in the road costs nothing more')
  await ride(p, { from: 5600, metres: 1000 }); p.use().tick({ s: 6600, live: false }); await settle(); assert.equal(p.use().carryOn('a406').falls, 2) // told about it through `live` instead
  await ride(p, { from: 5600 }); const r = await p.use().finish(); near(r.ms, (41400 + 3000 + 1000) / (.8 * 83.15) * 1000, 400); assert.equal(r.ms, p.view.ms)
  assert.match(w.rows('SELECT notes FROM road_rides')[0].notes, /^\d+\/0%\/0s x\d{5} x\d{5} \d+\/0%\/0s /) // both falls are on record
})
test('pausing stops the clock', async () => {
  const w = world(), p = await owned(w); await begin(p); await ride(p, { metres: 2000 }); const at = p.view.ms; p.use().pause(); await skip(10 * MIN); await ride(p, { from: p.at }); const r = await p.use().finish(); near(r.ms, 41400 / (.8 * 83.15) * 1000, 100); assert.ok(at < r.ms)
  const q = await owned(w, 'AB12 CDF'); await begin(q); await ride(q, { metres: 2000 }); await skip(10 * MIN); await ride(q, { from: q.at }); near((await q.use().finish()).ms, 41400 / (.8 * 83.15) * 1000 + 250, 100, 'even if the game forgets to say so')
})
test('a ride can be left and carried on days later, but the time since the last save point counts', async () => {
  const w = world(); let p = await owned(w); await begin(p, 'm62', 'super'); await ride(p, { until: 'save' }); await ride(p, { until: 'save' }); await ride(p, { metres: 9000 }); const at = p.view.ms; p.use().leave(); await settle()
  await skip(3 * DAY); p = await p.reopen(); const v = p.use().left('m62'); assert.deepEqual([v.leg, v.bike, v.from.name], [2, 'super', 'Birch']); near(v.ms, at, 2); assert.equal(p.use().left('m25'), null)
  p.view = p.use().carryOn('m62'); await ride(p); const r = await p.use().finish(); assert.equal(r.ms, p.view.ms); near(r.ms, (172000 + 9000) / (.8 * 249 * .44704) * 1000, 200); assert.equal(r.place, 1)
})
test('closing the game to dodge a crash doesn\u2019t give the time back', async () => {
  const w = world(); let p = await owned(w); await begin(p); await ride(p, { until: 'save' }); const saved = p.view.ms; await ride(p, { metres: 5000 }); const at = p.view.ms
  p = await p.reopen(); const v = p.use().left('a406'); assert.ok(v.ms <= at && v.ms > at - SLICE - 100, 'all but the last two seconds'); assert.ok(v.ms > saved + 50000); assert.equal(w.rows('SELECT ms FROM road_rides')[0].ms, v.ms, 'and the server is told as soon as the game opens')
})
test('the server hears about a fall straight away, so it can\u2019t be wiped off the phone afterwards', async () => {
  const w = world(); let p = await owned(w); await begin(p); await ride(p, { until: 'save' }); const before = new Map(p.box), saved = p.view.ms; await ride(p, { metres: 4000 }); const now = p.use().crash().ms; await settle(); assert.equal(w.rows('SELECT ms FROM road_rides')[0].ms, now)
  p.box.clear(); for (const [k, v] of before) p.box.set(k, v); await skip(5000); p = await p.reopen(); near(p.use().left('a406').ms, saved, 50, 'they put back what the phone remembered before the fall')
  p.view = p.use().carryOn('a406'); await ride(p, { until: 'save' }); assert.equal(last(p).status, 409); assert.match(p.use().tick({ s: p.at, live: true }).refused, /gone on from there/); p.use().leave()
  const v = p.use().left('a406'); assert.deepEqual([v.leg, v.ms], [1, now], 'and get the ride back as it really stands'); p.view = p.use().carryOn('a406'); await ride(p); near((await p.use().finish()).ms, (41400 + 4000) / (.8 * 83.15) * 1000, 200)
})
test('falls while there is no signal are saved up and sent together', async () => {
  const w = world(), p = await owned(w); await begin(p); await ride(p, { until: 'save' }); p.signal = false; const at = p.view.ms; for (let i = 0; i < 5; i++) { await ride(p, { from: 5600, metres: 1000 }); p.use().crash(); await settle() }
  assert.ok(p.scores.mine.rides[0].out.length <= 2); p.signal = true; await ride(p, { from: 5600 }); const r = await p.use().finish(); assert.equal(r.ms, p.view.ms); near(r.ms - at, (35800 + 5000) / (.8 * 83.15) * 1000, 400); assert.equal(p.view.falls, 5)
  const q = await owned(w, 'AB12 CDF'); await begin(q); await ride(q, { until: 'save' }); q.dropAnswers = 1; for (let i = 0; i < 2; i++) { await ride(q, { from: 5600, metres: 1000 }); q.use().crash(); await settle(); q.signal = false } // the server has the first fall, but the phone doesn't know that
  q.signal = true; await ride(q, { from: 5600 }); const z = await q.use().finish(); assert.equal(z.ms, q.view.ms); assert.match(w.rows("SELECT notes FROM road_rides WHERE plate = 'AB12CDF'")[0].notes, / x\d+ x\d+ /)
})
test('the same ride open in two windows', async () => {
  const w = world(), a = await owned(w); await begin(a); await ride(a, { until: 'save' }); a.use().leave(); await settle(); const b = await a.reopen(); a.view = a.use().carryOn('a406'); await ride(a, { until: 'save' }); await ride(a, { until: 'save' }); a.use().leave(); await settle()
  b.view = b.use().carryOn('a406'); assert.equal(b.view.leg, 1); await ride(b, { until: 'save', fast: .9 }); assert.equal(last(b).status, 409); b.use().leave(); assert.equal(b.use().left('a406').leg, 3); b.view = b.use().carryOn('a406'); await ride(b); const r = await b.use().finish(); near(r.ms, 41400 / (.8 * 83.15) * 1000, 300)
})
test('losing signal at save points loses nothing', async () => {
  const w = world(); let p = await owned(w); await begin(p); await ride(p, { until: 'save' }); p.signal = false
  await ride(p, { until: 'save' }); await ride(p, { until: 'save' }); assert.equal(p.scores.mine.rides[0].out.length, 2); await ride(p, { metres: 1000 }); p.signal = true; await ride(p, { until: 'save' }); assert.equal(p.scores.mine.rides[0].out.length, 0)
  p.signal = false; await ride(p); const e = await caught(p.use().finish()); assert.ok(e.offline); assert.equal(p.use().waiting(), 1); const ms = p.view.ms
  await skip(2 * DAY); p.signal = true; const kept = p.box; p = await p.reopen(); await settle(); assert.equal(p.use().waiting(), 0); const { rows } = await p.use().table('a406'); assert.equal(rows[0].ms, ms); assert.ok(kept.size)
})
test('an answer that gets lost on the way back loses nothing, and nothing is counted twice', async () => {
  const w = world(), p = await owned(w); let told = null; p.use().news.sent = r => { told = r }; await begin(p); p.dropAnswers = 1; await ride(p, { until: 'save' }); assert.equal(p.scores.mine.rides[0].out.length, 1)
  await ride(p, { until: 'save' }); assert.equal(p.scores.mine.rides[0].out.length, 0); assert.equal(w.rows('SELECT leg FROM road_rides')[0].leg, 2)
  while (p.view.leg < 6) await ride(p, { until: 'save' }); p.dropAnswers = 1; await ride(p); assert.ok((await caught((async () => { p.dropAnswers = 1; return p.use().finish() })())).offline)
  assert.equal(w.rows("SELECT * FROM road_times WHERE week = 'all'").length, 1); await skip(MIN); assert.equal(told.ms, p.view.ms); assert.equal(told.place, 1); assert.equal(told.better, true); assert.equal(p.use().waiting(), 0); assert.equal(w.rows("SELECT * FROM road_times WHERE week = 'all'").length, 1)
})
test('a ride that began with no signal still counts, once as much time has passed as it took', async () => {
  const w = world(), p = await owned(w); p.signal = false; await begin(p); await ride(p, { metres: 15000 }); p.signal = true; await skip(40000); await ride(p, { from: p.at }); const ms = p.view.ms
  const e = await caught(p.use().finish()); assert.ok(e.later); assert.match(e.say, /in about \d min/); assert.equal(p.use().waiting(), 1); let told; p.use().news.sent = r => { told = r }; await skip(6 * MIN); assert.equal(told.ms, ms); assert.equal(p.use().waiting(), 0)
  const q = await owned(w, 'AB12 CDF'); q.signal = false; await begin(q); await ride(q, { metres: 300 }); q.signal = true; await q.use().send(); await settle(); await ride(q, { from: q.at }); const soon = q.use().finish(); await skip(9000); assert.equal((await soon).ms, q.view.ms, 'a few seconds are waited out')
})
test('riding first and choosing a plate afterwards', async () => {
  const w = world(), p = await phone(w); await begin(p); await ride(p); let e = await caught(p.use().finish()); assert.equal(e.about, 'plate'); await skip(HOUR); e = await caught(p.use().finish()); assert.equal(e.about, 'plate')
  await p.use().claim('R44 FAY'); const r = await p.use().finish(); assert.equal(r.ms, p.view.ms); assert.equal(r.rows[0].plate, 'R44FAY')
})

/* ---------- cheating ---------- */
const forge = (metres, top, k = 1) => { // a made-up trace: the whole leg at one speed
  const each = top * k * SLICE / 1000, bytes = []; let far = 0, t = 0; while (metres - far > each) { t += each; const m = Math.round(t) - far; bytes.push(m); far += m } bytes.push(metres - far); return { run: btoa(String.fromCharCode(...bytes)), rest: Math.max(1, Math.round((metres - far) / (top * k) * 1000)), held: 0 }
}
const V = { sport: 186 * .44704, super: 249 * .44704 }
async function cheat(w, plate = 'CH24 TER') { const p = await owned(w, plate), key = p.scores.mine.key, call = (what, b) => w.call('roads/' + what, { key, ...b }); return { p, key, call, start: async (road = 'a406', bike = 'sport') => (await call('start', { road, bike })).body.ticket } }
const leg0 = ROADS.a406.stops[1].s

test('cheat: changing the time', async () => {
  const w = world(), { p } = await cheat(w); await begin(p); p.change = (path, b) => { if (path === 'roads/step') return { ...b, run: b.run.slice(0, Math.floor(b.run.length / 8) * 4) } } // half the trace
  await ride(p, { until: 'save' }); assert.equal(last(p).status, 403); assert.match(p.use().tick({ s: p.at, live: true }).refused, /could not be checked/)
  let n = 0; for (const change of [b => ({ ...b, rest: 1 }), b => ({ ...b, rest: 0 }), b => ({ ...b, rest: -500 }), b => ({ ...b, run: '' }), b => ({ ...b, run: '!!' }), b => ({ ...b, run: 7 }), b => ({ ...b, run: null }), b => ({ ...b, rest: '900' }), b => ({ ...b, held: undefined }), ...[{ lost: 0, fell: 1 }, { lost: -60000, fell: 1 }, { lost: 1.5, fell: 1 }, { lost: 9000, fell: -1 }, { lost: 9000 }, {}].map(q => b => ({ ...q, ticket: b.ticket, held: b.held }))]) {
    const c = await cheat(w, `CH25 X${'ABCDEFGHJKLMNOPRST'[n++]}R`), ticket = await c.start(); await skip(5 * MIN); const b = { ...forge(leg0, V.sport, .5), ticket, held: 5 * MIN }, r = await c.call('step', change(b))
    if (change(b).rest === 1) assert.ok(r.status === 200 && r.body.ms > leg0 / V.sport * 1000 * .99, 'cutting the last slice short gains less than two seconds'); else assert.equal(r.status, 403, JSON.stringify(change(b)).slice(0, 90))
  }
})
test('cheat: going faster than the bike can, or a distance that isn\u2019t the leg', async () => {
  const w = world(), c = await cheat(w), go = async (body, bike = 'sport') => { const ticket = await c.start('a406', bike); await skip(10 * MIN); return (await c.call('step', { ...body, held: 10 * MIN, ticket })).status }
  assert.equal(await go(forge(leg0, V.sport, 1)), 200); assert.equal(await go(forge(leg0, V.sport, 1.03)), 403); assert.equal(await go(forge(leg0, V.sport, 1.4)), 403)
  assert.equal(await go(forge(leg0, V.super, 1), 'super'), 200); assert.equal(await go(forge(leg0, V.super, 1), 'sport'), 403, 'the quick bike\u2019s speeds on the slower one')
  for (const [off, status] of [[-300, 403], [-15, 403], [-8, 200], [8, 200], [15, 403], [300, 403]]) assert.equal(await go(forge(leg0 + off, V.sport, 1)), status, `${off} m out`)
  const quick = forge(leg0, V.sport, 1), b = atob(quick.run); assert.equal(await go({ ...quick, run: btoa(b.slice(0, 5) + '\xff\xff\xff' + b.slice(8, -2)) }), 403, 'a jump in the middle')
})
test('cheat: skipping legs, going back, or handing in the same leg again', async () => {
  const w = world(), c = await cheat(w), S = ROADS.a406.stops, t0 = await c.start(); await skip(HOUR); const a = { ...forge(leg0, V.sport, .9), ticket: t0, held: HOUR }, r = await c.call('step', a); assert.equal(r.status, 200)
  assert.equal((await c.call('step', { ...a, ...forge(leg0, V.sport, 1), held: HOUR })).status, 409, 'a better go at a leg already in'); const again = await c.call('step', a); assert.equal(again.status, 200); assert.equal(again.body.ms, r.body.ms, 'the same thing again changes nothing')
  assert.equal((await c.call('step', { ...forge(S.at(-1).s - S.at(-2).s, V.sport, 1), ticket: r.body.ticket, held: 0, plate: 'CH24 TER' })).status, 403, 'the last leg straight after the first')
  const [id, road, bike, , ms, began, made, sig] = r.body.ticket.split('.'), fake = (...x) => [...x, sig].join('.')
  for (const t of [fake(id, road, bike, 6, ms, began, made), fake(id, road, bike, 1, 1000, began, made), fake(id, road, 'super', 1, ms, began, made), fake(id, 'm62', bike, 1, ms, began, made), fake(id, road, bike, 1, ms, +began - HOUR, made), fake('0'.repeat(16), road, bike, 1, ms, began, made), '', null, 'x', 7, r.body.ticket.slice(0, -1) + (r.body.ticket.endsWith('0') ? '1' : '0')]) assert.equal((await c.call('step', { ...forge(S[2].s - S[1].s, V.sport, 1), ticket: t, held: 0 })).status, 403, String(t))
  await c.call('step', { ...forge(S[2].s - S[1].s, V.sport, 1), ticket: r.body.ticket, held: 0 }); assert.equal((await c.call('step', a)).status, 409, 'going back to an old ticket')
})
test('cheat: using someone else\u2019s ticket or plate, or one ride for two plates', async () => {
  const w = world(), c = await cheat(w), d = await cheat(w, 'CH24 TED'), S = ROADS.a406.stops; let ticket = await c.start(); await skip(HOUR); assert.equal((await d.call('step', { ...forge(leg0, V.sport, 1), ticket, held: HOUR })).status, 403)
  for (let i = 0; i < 6; i++) ticket = (await c.call('step', { ...forge(S[i + 1].s - S[i].s, V.sport, .9), ticket, held: i ? 0 : HOUR })).body.ticket
  const end = { ...forge(S[7].s - S[6].s, V.sport, .9), ticket, held: 0 }; let r = await c.call('step', { ...end, plate: 'CH24 TED' }); assert.equal(r.status, 403); assert.equal(r.body.about, 'plate'); assert.equal((await c.call('step', { ...end, plate: 'ZZ' })).status, 403); assert.equal((await c.call('step', end)).status, 403)
  await c.call('claim', { plate: 'CH24 TEE', code: 'CDFGHJKM' }); r = await c.call('step', { ...end, plate: 'CH24 TER' }); assert.equal(r.status, 200); assert.equal((await c.call('step', { ...end, plate: 'CH24 TEE' })).status, 409); assert.equal(w.rows("SELECT * FROM road_times WHERE week = 'all'").length, 1)
})
test('cheat: making the whole thing up in one go has to take as long as the ride', async () => {
  const w = world(), c = await cheat(w), S = ROADS.m62.stops; let ticket = await c.start('m62', 'super'), r, waited = 0
  for (let i = 0; i < 5; i++) { for (;;) { r = await c.call('step', { ...forge(S[i + 1].s - S[i].s, V.super, 1), ticket, held: 1e9, plate: 'CH24 TER' }); if (r.status !== 429) break; assert.ok(r.body.wait > 0); await skip(r.body.wait); waited += r.body.wait } assert.equal(r.status, 200); ticket = r.body.ticket }
  near(waited, 172000 / (V.super * 1.01) * 1000, 20000); assert.ok(r.body.ms >= 172000 / (V.super * 1.01) * 1000 - 2000)
})
test('cheat: slowing the phone down', async () => {
  const w = world(), p = await owned(w); await begin(p); p.change = (path, b) => path === 'roads/step' ? { ...b, held: b.held / 2 } : b // the phone's clock ran at half speed, so it thinks half as long has gone by
  await ride(p, { until: 'save' }); assert.equal(last(p).status, 429); assert.match(last(p).body.say, /clock ran slow/); await ride(p); const f = caught(p.use().finish()); for (let i = 0; i < 4; i++) await skip(2000); const e = await f; assert.ok(e.refused); assert.match(e.say, /clock ran slow/); assert.equal(p.use().waiting(), 0)
  const q = await owned(w, 'AB12 CDF'); await begin(q); q.change = (path, b) => path === 'roads/step' ? { ...b, held: b.held - 15000 } : b; await ride(q); assert.ok((await q.use().finish()).place, 'a slow signal is not a slow clock')
  const r = await owned(w, 'AB12 CDG'); let n = 0; await begin(r); r.change = (path, b) => path === 'roads/step' && !n++ ? { ...b, held: b.held - 90000 } : b; await ride(r); assert.ok((await r.use().finish()).place, 'and one message held up on the way is forgiven')
})
test('tickets run out, and the old game\u2019s tickets are no use here or the other way round', async () => {
  const w = world(), c = await cheat(w), t = await c.start(); await skip(46 * DAY); assert.match((await c.call('step', { ...forge(leg0, V.sport, 1), ticket: t, held: 46 * DAY })).body.say, /too long ago/)
  const id = 'rider1' + 'a'.repeat(14), old = (await w.call('eastbound/start', { id })).body.ticket, now = await c.start(); await skip(10 * MIN)
  assert.equal((await c.call('step', { ...forge(leg0, V.sport, 1), ticket: old, held: 10 * MIN })).status, 403); assert.equal((await w.call('eastbound/finish', { id, ticket: now, name: 'Bob', points: 10, secs: 100, metres: 5000, top: 100, passes: 1 })).status, 403)
})
test('other websites, other methods and rubbish are refused', async () => {
  const w = world(), key = '0'.repeat(32); assert.equal((await w.call('roads/start', { key, road: 'a406', bike: 'sport' }, { origin: 'https://example.com' })).status, 404); assert.equal((await w.call('roads/start')).status, 404)
  for (const b of [{ key, road: 'a1', bike: 'sport' }, { key, road: 'constructor', bike: 'sport' }, { key, road: 'a406', bike: 'hasOwnProperty' }, { key, road: 'a406' }, { key: 'x', road: 'a406', bike: 'sport' }, { road: 'a406', bike: 'sport' }, [], 7]) assert.equal((await w.call('roads/start', b)).status, 400)
  assert.equal((await w.call('roads/top', { key, road: 'nowhere' })).status, 400); assert.equal((await w.call('roads/nothing', { key })).status, 404); assert.equal((await w.call('roads/step', { key, run: 'A'.repeat(30000) })).status, 413)
})

/* ---------- the ranking ---------- */
test('best time for each plate, ties to whoever was first, the top ten and the riders either side', async () => {
  const w = world(), put = (plate, ms, at, week = 'all') => w.db.prepare('INSERT INTO road_times VALUES (?, ?, ?, ?, ?, ?, ?)').run('a406', week, plate, 'super', ms, at, plate)
  for (let i = 0; i < 20; i++) put(`AB12CA${'ABCDEFGHJKLMNOPRSTUV'[i]}`, 600000 + i * 1000, 1000 + i); put('AB12DAA', 600000, 999); put('AB12DAB', 600000, 1001) // the first of these was before AB12 CAA, the other after
  const p = await owned(w, 'ME12 ABC'); let { rows } = await p.use().table('a406'); assert.equal(rows.length, 10); assert.deepEqual(rows.slice(0, 4).map(r => r.plate), ['AB12DAA', 'AB12CAA', 'AB12DAB', 'AB12CAB']); assert.ok(!rows.some(r => r.me))
  const at = async (ms, n) => { w.db.prepare("DELETE FROM road_times WHERE plate = 'ME12ABC'").run(); put('ME12ABC', ms, 5000); rows = (await p.use().table('a406')).rows; assert.deepEqual(rows.map(r => r.place), n); assert.equal(rows.find(r => r.me).plate, 'ME12ABC'); return rows }
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; await at(1, ten); await at(605500, ten); await at(606500, [...ten, 11]); await at(607500, [...ten, 11, 12]); await at(608500, [...ten, 11, 12, 13]); await at(611500, [...ten, 14, 15, 16]); await at(900000, [...ten, 22, 23])
  assert.equal((await at(611500, [...ten, 14, 15, 16]))[10].ms, 611000); const open = await w.call('roads/top?road=a406'); assert.equal(open.status, 200); assert.equal(open.body.rows.length, 10); assert.deepEqual(Object.keys(open.body.rows[0]), ['place', 'plate', 'bike', 'ms'])
})
test('only a better time replaces one, with the bike it was done on, and the week starts again on Monday', async () => {
  const w = world(), p = await owned(w); while (new Date(clock.now).getUTCDay() !== 5) await skip(DAY); const a = await whole(p, 'a406', 'super', .5), b = await whole(p, 'a406', 'super', .4); assert.equal(b.better, false); assert.equal(b.best, a.ms); assert.equal(b.place, 1); assert.ok(b.ms > a.ms)
  const c = await whole(p, 'a406', 'sport', .9); assert.equal(c.better, true); assert.deepEqual((await p.use().table('a406')).rows.map(r => [r.bike, r.ms]), [['sport', c.ms]]); assert.equal((await p.use().table('a406', 'week')).rows.length, 1)
  await skip(3 * DAY); assert.equal((await p.use().table('a406', 'week')).rows.length, 0); assert.equal((await p.use().table('a406')).rows.length, 1); const d = await whole(p, 'a406', 'sport', .6); assert.equal(d.best, c.ms); assert.equal((await p.use().table('a406', 'week')).rows[0].ms, d.ms, 'this week\u2019s best is its own')
  assert.equal((await p.use().table('m62')).rows.length, 0)
})

/* ---------- plates ---------- */
test('the first to claim a plate has it, and a phone can hold several', async () => {
  const w = world(), p = await owned(w, 'ab12cde'), q = await phone(w); assert.equal(p.scores.mine.plate, 'AB12CDE'); let e = await caught(q.use().claim('AB12 CDE')); assert.equal(e.about, 'taken'); assert.equal(e.say, 'That plate is taken.'); assert.deepEqual(q.scores.plates(), [])
  await p.use().claim('AB12 CDE'); await p.use().claim('R44 FAY'); assert.deepEqual(p.scores.plates().sort(), ['AB12CDE', 'R44FAY']); assert.equal(p.scores.mine.plate, 'R44FAY'); p.use().choose('AB12CDE'); assert.equal(p.scores.mine.plate, 'AB12CDE')
  assert.equal((await caught(q.use().claim('AB27 CDE'))).say, '27 plates come out in March 2027.'); assert.equal(q.sent.filter(s => s.path === 'roads/claim').length, 1, 'a bad plate is caught on the phone'); assert.equal((await w.call('roads/claim', { key: '1'.repeat(32), plate: 'AB27 CDE', code: 'CDFGHJKM' })).status, 400, 'and by the server')
  assert.equal((await w.call('roads/claim', { key: '1'.repeat(32), plate: 'RU12 RUD', code: 'CDFGHJKM' })).status, 200); assert.equal((await w.call('roads/claim', { key: '1'.repeat(32), plate: 'RUD3 WRD', code: 'CDFGHJKM' })).status, 400)
})
test('a phone can hold five plates and no more, however it goes about it', async () => {
  const w = world(), p = await owned(w), held = key => w.rows('SELECT plate FROM road_plates WHERE owner = (SELECT owner FROM road_plates WHERE plate = ?)', key).length; assert.equal(MOST, 5); for (let i = 1; i < MOST; i++) await p.use().claim(`AB12 CF${'ABCDEF'[i]}`); assert.equal(p.scores.plates().length, 5)
  let e = await caught(p.use().claim('R44 FAY')); assert.equal(e.about, 'plate'); assert.equal(e.say, 'One phone can hold 5 plates. Give one up first.'); assert.equal(p.scores.plates().length, 5); assert.ok(await p.use().newCode('AB12CDE'), 'its own plates still work as before')
  const q = await owned(w, 'K7 KTM'), code = q.use().code('K7KTM'); e = await caught(p.use().bring('K7 KTM', code)); assert.equal(e.about, 'plate', 'nor can it bring a sixth from another phone'); assert.deepEqual(await q.use().refresh(), [], 'which stays where it was')
  await p.use().giveUp('AB12CFB'); assert.equal(await p.use().claim('R44 FAY'), 'R44FAY'); assert.equal(held('R44FAY'), 5)
  const key = '7'.repeat(32), all = await Promise.all([...'ABCDEFGHJK'].map(c => w.call('roads/claim', { key, plate: `YK12 AB${c}`, code: 'CDFGHJKM' }))); assert.equal(all.filter(r => r.status === 200).length, 5, 'ten at the same moment'); assert.equal(held(all.find(r => r.status === 200).body.plate), 5)
})
test('two people sharing a phone each have their own rides and times', async () => {
  const w = world(), p = await owned(w, 'AB12 CDE'); await p.use().claim('R44 FAY'); await begin(p); await ride(p, { until: 'save' }); p.use().leave(); p.use().choose('AB12CDE'); assert.equal(p.use().left('a406'), null); const r = await whole(p); assert.equal(r.rows[0].plate, 'AB12CDE')
  p.use().choose('R44FAY'); p.view = p.use().carryOn('a406'); assert.equal(p.view.leg, 1); await ride(p, { fast: .9 }); const q = await p.use().finish(); assert.deepEqual(q.rows.map(x => [x.plate, !!x.me]), [['R44FAY', true], ['AB12CDE', false]])
})
test('moving a plate to a new phone with its code, along with a ride left part way', async () => {
  const w = world(), a = await owned(w, 'AB12 CDE'), b = await phone(w); await begin(a); await ride(a, { until: 'save' }); await ride(a, { until: 'save' }); a.use().leave(); await settle(); const code = a.use().code('AB12CDE'); assert.match(code, /^[CDFGHJKMNPQRTWXY34679]{4} [CDFGHJKMNPQRTWXY34679]{4}$/)
  assert.equal((await caught(b.use().bring('AB12 CDE', 'CCCC CCCC'))).about, 'code'); assert.equal((await caught(b.use().bring('AB12 CDF', code))).about, 'code'); assert.equal((await caught(b.use().bring('AB12 CDE', 'nonsense'))).about, 'code')
  assert.equal(await b.use().bring('ab12 cde', code.toLowerCase()), 'AB12CDE'); assert.equal(b.scores.mine.plate, 'AB12CDE'); assert.notEqual(b.use().code('AB12CDE'), code); const v = b.use().left('a406'); assert.equal(v.leg, 2)
  assert.deepEqual(await a.use().refresh(), ['AB12CDE']); assert.deepEqual(a.use().plates(), []); assert.equal((await caught(a.use().bring('AB12 CDE', code))).about, 'code', 'a code works once')
  b.view = b.use().carryOn('a406'); await ride(b); assert.equal((await b.use().finish()).place, 1)
  const c = await phone(w), code2 = b.scores.code('AB12CDE'); c.dropAnswers = 1; assert.ok((await caught(c.use().bring('AB12 CDE', code2))).offline); assert.equal(await c.use().bring('AB12 CDE', code2), 'AB12CDE', 'trying again after a lost answer')
  const code3 = c.scores.code('AB12CDE'), d = await phone(w); assert.equal(await d.use().bring('AB12 CDE', code3), 'AB12CDE', 'and the code it shows then is the right one')
  const first = d.scores.code('AB12CDE'); d.dropAnswers = 1; assert.ok((await caught(d.use().newCode('AB12CDE'))).offline); await d.use().refresh(); const second = d.scores.code('AB12CDE'); assert.notEqual(second, first); const f = await phone(w); assert.equal((await caught(f.use().bring('AB12 CDE', first))).about, 'code'); assert.equal(await f.use().bring('AB12 CDE', second), 'AB12CDE', 'a new code that got lost on the way is put right')
})
test('a finished ride whose plate has moved away asks for another plate', async () => {
  const w = world(), a = await owned(w, 'AB12 CDE'), b = await phone(w), code = a.use().code('AB12CDE'); await begin(a); a.signal = false; await ride(a); await b.use().bring('AB12 CDE', code); a.use(); a.signal = true; const e = await caught(a.scores.finish()); assert.equal(e.about, 'plate'); assert.deepEqual(a.scores.plates(), []); await a.use().claim('R44 FAY'); assert.equal((await a.use().finish()).rows[0].plate, 'R44FAY')
})
test('a lobby shows a plate only on the phone that the ranking says it belongs to', async () => {
  const w = world(), a = await owned(w, 'M4 HAM'), b = await phone(w), of = p => p.scores.mine.key, shows = async (plate, key) => (await vouch(w.env.DB, { plate, key })).plate; assert.equal(await shows('M4HAM', of(a)), 'M4HAM'); assert.equal(await shows('M4HAM', of(b)), null); assert.equal(await shows('R44FAY', of(a)), null, 'nobody has claimed it')
  assert.equal((await vouch(w.env.DB, { plate: 'M4HAM', key: of(a) })).phone, w.rows('SELECT owner FROM road_plates')[0].owner, 'both servers know the phone by the same number'); for (const odd of [undefined, null, 5, '', of(a).toUpperCase(), `${of(a)}0`]) assert.equal(await shows('M4HAM', odd), null)
  await b.use().bring('M4 HAM', a.use().code('M4HAM')); assert.deepEqual([await shows('M4HAM', of(a)), await shows('M4HAM', of(b))], [null, 'M4HAM'], 'it goes with the plate')
})
test('guessing a code gets nowhere', async () => {
  const w = world(), a = await owned(w, 'AB12 CDE'), key = '2'.repeat(32); let n = 0; for (let i = 0; i < 30; i++) { const r = await w.call('roads/bring', { key, plate: 'AB12 CDE', code: 'CDFGHJK' + 'CDFGHJKMNPQRTWXY34679'[i % 21], next: 'CDFGHJKM' }, { ip: `203.0.113.${i}` }); if (r.status === 403) n++; else assert.equal(r.status, 429) } assert.equal(n, 12)
  assert.equal((await w.call('roads/bring', { key, plate: 'AB12 CDE', code: a.scores.code('AB12CDE').replace(' ', ''), next: 'CDFGHJKM' }, { ip: '203.0.113.99' })).status, 429); await skip(DAY + MIN); const b = await phone(w); assert.equal(await b.use().bring('AB12 CDE', a.scores.code('AB12CDE')), 'AB12CDE', 'and the owner can still move it the next day')
})
test('claiming is slowed down for each address, and addresses are never kept with anyone\u2019s plate', async () => {
  const w = world(), L = 'ABCDEFGHJKLMNOPRSTUVWXY'; let n = 0; for (let i = 0; i < 70; i++) { const r = await w.call('roads/claim', { key: String(i).padStart(32, '0'), plate: `AB12 X${L[i % 23]}${L[Math.floor(i / 23)]}`, code: 'CDFGHJKM' }, { ip: `2001:db8:1:2:${i.toString(16)}::1` }); if (r.status === 200) n++; else assert.equal(r.status, 429) } assert.equal(n, 60)
  assert.equal((await w.call('roads/claim', { key: 'a'.repeat(32), plate: 'AB12 YYY', code: 'CDFGHJKM' }, { ip: '2001:db8:1:3::1' })).status, 200); assert.ok(!JSON.stringify(w.rows('SELECT * FROM road_tries')).includes('2001:')); assert.deepEqual(Object.keys(w.rows('SELECT * FROM road_plates')[0]), ['plate', 'owner', 'code', 'at'])
})
test('giving a plate up takes its times away and lets someone else have it', async () => {
  const w = world(), p = await owned(w); await whole(p); const t = (await w.call('roads/start', { key: p.scores.mine.key, road: 'a406', bike: 'sport' })).body.ticket; await skip(10 * MIN); const a = { key: p.scores.mine.key, ...forge(leg0, V.sport, .8), ticket: t, held: 10 * MIN, plate: 'AB12 CDE' }; await w.call('roads/step', a)
  assert.equal((await w.call('roads/giveup', { key: '3'.repeat(32), plate: 'AB12CDE' })).status, 403); await p.use().giveUp('AB12CDE'); assert.deepEqual(p.scores.plates(), []); assert.equal(p.scores.mine.plate, null); assert.equal((await p.use().table('a406')).rows.length, 0); const q = await phone(w); assert.equal(await q.use().claim('AB12 CDE'), 'AB12CDE')
  assert.equal((await w.call('roads/step', { ...a, ...forge(leg0, V.sport, 1), held: 10 * MIN })).status, 409, 'and it doesn\u2019t make old tickets good again')
})
test('nothing secret is stored or given out', async () => {
  const w = world(), p = await owned(w); await whole(p); const { key } = p.scores.mine, code = p.use().code('AB12CDE').replace(' ', ''), all = JSON.stringify(['road_plates', 'road_rides', 'road_times', 'road_tries'].map(t => w.rows(`SELECT * FROM ${t}`)))
  for (const secret of [key, code, p.ip]) assert.ok(!all.includes(secret)); const out = JSON.stringify([await p.use().table('a406'), (await w.call('roads/top?road=a406')).body]), own = w.rows('SELECT owner FROM road_plates')[0].owner; assert.ok(!out.includes(own)); assert.ok(!out.includes(key))
})
test('old rows are cleared out, and never a ride that is still good', async () => {
  const w = world(), p = await owned(w); await whole(p); await begin(p, 'm62'); await ride(p, { until: 'save' }); p.use().leave(); await skip(40 * DAY); await begin(p, 'm25'); await ride(p, { until: 'save' }); p.use().leave(); await skip(10 * DAY); const luck = Math.random; Math.random = () => 0; await whole(p, 'a406', 'sport', .9); await owned(w, 'R44 FAY'); Math.random = luck
  assert.deepEqual(w.rows('SELECT road, leg FROM road_rides ORDER BY road').map(r => r.road), ['a406', 'm25']); assert.equal(w.rows("SELECT * FROM road_times WHERE week <> 'all'").length, 1); assert.equal(w.rows('SELECT * FROM road_tries').length, 1, 'only today\u2019s'); assert.equal((await p.use().table('a406')).rows.length, 1)
})
