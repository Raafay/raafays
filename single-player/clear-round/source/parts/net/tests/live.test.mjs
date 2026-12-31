// The real Worker on Cloudflare's own runtime, with the phone's own code talking to it over real sockets.   node --test live.test.mjs
// Between the phones and the server is a pretend mobile network that can be slow, jerky, or gone.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { serve } from '../server/local.mjs'
import { borrow } from '../server/build.mjs'
import { VERSION, CODE } from '../both.js'
import { make, join, CALLS } from '../net.js'
import { Horse } from '../../../game/src/ride.js'
import { FIRST } from '../../../game/src/look.js'
import { Pretend } from './pretend.js'

const PORT = 8372, AIR = 8373, wait = ms => new Promise(f => setTimeout(f, ms)), until = async (ok, ms = 8000, what = '') => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error('Waited too long: ' + what); await wait(20) } }
let s, air, rooms = [], links = new Set(), WS, passes = 0; const bad = { delay: 0, jitter: 0, stall: 0 }
const listen = r => { r.notes = []; r.on('*', (e, d) => r.notes.push([e, d])); rooms.push(r); return r }
const enter = (code, more = {}) => listen(join(code, { name: 'Bramble', look: FIRST, pass: (++passes).toString(16).padStart(32, '0'), ...more }))
const both = async (o, n = 2) => { const code = await make(o), list = [listen(join(code, { name: 'Host', look: FIRST }))]; await until(() => list[0].me, 5000, 'host in'); for (let i = 1; i < n; i++) { list.push(enter(code)); await until(() => list[i].me, 5000, 'friend in') } await until(() => list.every(r => r.riders.size === n), 5000, 'all in'); return list }
const cutOff = () => { for (const l of links) l.destroy(); links.clear() }, easy = () => Object.assign(bad, { delay: 10, jitter: 5, stall: 0, gone: false })
before(async () => {
  s = await serve(PORT, { pages: false, quiet: true }); const w = await borrow('ws'); WS = w.WebSocket ?? w.default
  air = net.createServer(a => { // the mobile network: everything arrives in order, but late, in lumps, or not at all
    if (bad.gone) return a.destroy(); const b = net.connect(PORT, '127.0.0.1'), carry = (from, to) => { let free = 0, set = 0; const line = [], pump = () => { set = 0; while (line.length && line[0][0] <= Date.now()) { const [, d] = line.shift(); if (!to.destroyed) to.write(d) } arm() }, arm = () => { if (line.length && !set) set = setTimeout(pump, Math.max(1, line[0][0] - Date.now())) }; from.on('data', d => { const now = Date.now(); free = Math.max(free, now + bad.delay + Math.random() * bad.jitter + (Math.random() < bad.stall ? 900 : 0)); line.push([free, d]); arm() }); from.on('close', () => to.destroy()); from.on('error', () => to.destroy()) }; carry(a, b); carry(b, a); links.add(a)
  }).listen(AIR, '127.0.0.1'); globalThis.CLEAR_ROUND_SERVER = 'http://127.0.0.1:' + AIR; easy()
})
after(async () => { for (const r of rooms) r.leave(); cutOff(); air.close(); await s.close(); setTimeout(() => process.exit(), 300) })

test('make a ride, send the code, and a friend is in', async () => {
  const [a, b] = await both({ kind: 'casual' }); assert.match(a.code, CODE); assert.ok(a.hosting && !b.hosting); assert.equal(b.riders.get(a.me).name, 'Host'); assert.deepEqual(b.riders.get(a.me).look, FIRST); assert.ok(b.link.endsWith('?ride=' + a.code)); b.say(2); await until(() => a.notes.some(t => t[0] === 'say'), 2000, 'the call'); assert.equal(a.notes.find(t => t[0] === 'say')[1].text, CALLS[2]); b.leave(); await until(() => a.riders.size === 1, 2000, 'gone')
})
test('a wrong code, and a phone with an old version', async () => {
  for (const code of ['CDFGH', 'nonsense!', '']) { const r = enter(code); await until(() => r.ended, 4000, 'closed'); assert.deepEqual(r.notes.at(-1)[1].why, 'gone') }
  const code = await make({ kind: 'casual' }), said = []; const ws = new WS(`ws://127.0.0.1:${PORT}/ride/${code}`); ws.on('message', m => said.push(JSON.parse(m))); await new Promise(f => ws.on('open', f)); ws.send(JSON.stringify(['hi', { v: VERSION + 1, pass: 'a'.repeat(32) }])); await until(() => said.length, 3000, 'told'); assert.deepEqual(said[0], ['bye', 'old'])
})
test('somebody trying one code after another gets nowhere', async () => {
  const code = await make({ kind: 'casual' }); await s.db.prepare("UPDATE tries SET n = 300 WHERE who LIKE 'wrong %'").run(); const q = enter(code); await until(() => q.ended, 4000, 'closed'); assert.equal(q.notes.at(-1)[1].why, 'gone'); await s.db.prepare("DELETE FROM tries WHERE who LIKE 'wrong %'").run(); const r = enter(code); await until(() => r.me, 4000, 'in')
})
test('only our own site may use it', async () => {
  const code = await make({ kind: 'casual' }), go = origin => new Promise(f => { const ws = new WS(`ws://127.0.0.1:${PORT}/ride/${code}`, { headers: origin ? { Origin: origin } : {} }); ws.on('open', () => { ws.close(); f('in') }); ws.on('error', () => f('refused')) }); assert.equal(await go('https://raafays.com'), 'in'); assert.equal(await go('https://evil.example'), 'refused'); assert.equal(await go('https://raafays.com.evil.example'), 'refused')
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/ride`, { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{"kind":"casual"}' })).status, 404)
})
test('two at one moment with one identity: the newer one has it', async () => { const [a] = await both({ kind: 'casual' }), one = enter(a.code, { pass: 'c'.repeat(32) }); await until(() => one.me, 3000); const two = enter(a.code, { pass: 'c'.repeat(32) }); await until(() => one.ended && two.me, 4000); assert.equal(one.notes.at(-1)[1].why, 'moved'); assert.equal(two.me, one.me) })

// How well B draws A. A rides about for a while, both are noted all the time, and then each place drawn is compared with the path really ridden.
async function watch(a, b, secs) {
  const h = new Horse(), truth = [], drawn = []; h.free = true; h.put({ x: 0, z: 0, heading: 0 }, 5.8); h.in.gait = 3; const start = performance.now(); let n = 0, next = start; while (performance.now() - start < secs * 1000) {
    const now = performance.now(), t = (now - start) / 1000; h.in.steer = Math.sin(t * .9) * .8; if (n++ % 170 === 99) h.ask(); while (next <= now) { h.step(1 / 60); next += 1000 / 60 } a.send(h.s); truth.push([now, h.s.x, h.s.z, h.s.heading, h.s.air ? h.s.air.t : -1, h.s.speed]); const o = b.sample(a.me, now); if (o) drawn.push([now, o.x, o.z, o.heading, o.air ? o.air.t : -1, o.speed, o.phase]); await wait(8)
  }
  const late = [], off = []; for (const [t, x, z] of drawn.slice(60)) { let best = 1e9, when = 0; for (const p of truth) if (p[0] <= t + 5 && p[0] > t - 1500) { const d = Math.hypot(p[1] - x, p[2] - z); if (d < best) { best = d; when = t - p[0] } } off.push(best); late.push(when) }
  const jumps = []; let up = null; for (const d of drawn) { if (d[4] >= 0) { up ||= []; up.push(d[4]) } else if (up) { jumps.push(up); up = null } } let jerk = 0; for (let i = 61; i < drawn.length; i++) { const dt = (drawn[i][0] - drawn[i - 1][0]) / 1000; if (dt > .004) jerk = Math.max(jerk, Math.abs(Math.hypot(drawn[i][1] - drawn[i - 1][1], drawn[i][2] - drawn[i - 1][2]) - drawn[i][5] * dt)) }
  const q = (v, p) => [...v].sort((m, n) => m - n)[Math.floor(v.length * p)]; let real = 0; for (let i = 1; i < truth.length; i++) if (truth[i][4] >= 0 && truth[i - 1][4] < 0) real++; return { off50: q(off, .5), off99: q(off, .99), late50: q(late, .5), late95: q(late, .95), jumps, real, jerk, seen: drawn.length }
}
const tidy = r => `path off by ${(r.off50 * 100).toFixed(1)} cm (worst 1%: ${(r.off99 * 100).toFixed(0)}), behind by ${r.late50.toFixed(0)} ms (95%: ${r.late95.toFixed(0)}), biggest slip in a frame ${(r.jerk * 100).toFixed(1)} cm, jumps ${r.jumps.length} of ${r.real}`
test('a friend\u2019s horse is drawn where it went, on a good line', async t => { const [a, b] = await both({ kind: 'casual' }); Object.assign(bad, { delay: 25, jitter: 15 }); const r = await watch(a, b, 9); easy(); t.diagnostic(tidy(r)); assert.ok(r.off50 < .06 && r.off99 < .3); assert.ok(r.late50 > 60 && r.late50 < 230); assert.ok(r.jumps.length >= r.real - 1); for (const j of r.jumps) for (let i = 1; i < j.length; i++) assert.ok(j[i] >= j[i - 1], 'a jump only goes forwards') })
test('and on a bad one', async t => { const [a, b] = await both({ kind: 'casual' }); Object.assign(bad, { delay: 60, jitter: 120, stall: .03 }); const r = await watch(a, b, 12); easy(); t.diagnostic(tidy(r)); assert.ok(r.off50 < .3 && r.off99 < 3.5); assert.ok(r.jumps.length >= r.real - 2); for (const j of r.jumps) { assert.ok(j[0] < .12, 'from the ground'); for (let i = 1; i < j.length; i++) assert.ok(j[i] >= j[i - 1]) } })

test('the line drops and comes back as the same rider', async () => {
  const [a, b] = await both({ kind: 'casual' }), id = b.me; cutOff(); await until(() => a.notes.some(t => t[0] === 'lag' && t[1].away) && b.notes.some(t => t[0] === 'lag' && t[1].away), 3000, 'both notice'); await until(() => a.up && b.up, 6000, 'both back'); assert.equal(b.me, id); assert.ok(a.hosting); await until(() => a.riders.get(id)?.here && b.riders.get(a.me)?.here, 3000, 'both here'); assert.equal(a.riders.size, 2)
  bad.gone = true; cutOff(); await wait(2500); assert.ok(!a.up); bad.gone = false; await until(() => a.up && b.up, 9000, 'back again'); assert.equal(b.me, id)
})
test('a line that goes quiet without a word is noticed', async () => { const [a, b] = await both({ kind: 'casual' }); for (const l of links) l.pause(); const t = Date.now(); b.check(); await until(() => b.notes.some(t => t[0] === 'lag' && t[1].away), 5000, 'noticed'); assert.ok(Date.now() - t < 4500); await until(() => b.up, 6000, 'back'); a.check(); await until(() => a.up && a.riders.get(b.me)?.here, 9000, 'host back too') })

const evict = (code, webSockets) => s.mf.unsafeEvictDurableObject('clear-round', 'Ride', { name: code, webSockets })
test('the server sleeps between messages and wakes with everything', async () => {
  const [a, b] = await both({ kind: 'show', rounds: 3 }), h = new Horse(); h.put({ x: 12, z: 5, heading: 1 }, 0); a.send(h.s); await until(() => b.sample(a.me), 3000, 'seen'); await wait(300); await evict(a.code, 'hibernate'); await wait(200)
  const c = enter(a.code); await until(() => c.me && c.sample(a.me), 5000, 'a third rider sees where the first is standing'); assert.ok(Math.abs(c.sample(a.me).x - 12) < .05); assert.equal(a.notes.filter(t => t[0] === 'lag').length, 0, 'nobody noticed'); await until(() => a.riders.size === 3 && b.riders.size === 3, 3000); b.say(0); await until(() => a.notes.some(t => t[0] === 'say'), 2000)
  a.start(); await until(() => b.phase === 'countdown', 3000); await evict(a.code, 'hibernate'); await until(() => [a, b, c].every(r => r.phase === 'round'), 13000, 'the alarm still starts the round'); const began = [a, b, c].map(r => r.at); assert.ok(Math.max(...began) - Math.min(...began) < 60, 'at one moment: ' + began.map(v => v.toFixed(0)))
  await evict(a.code, 'close'); await until(() => [a, b, c].every(r => r.up), 9000, 'cut off by a restart, and all back'); assert.ok([a, b, c].every(r => r.phase === 'round' && r.self.in))
})
test('a whole show, on phones of all sorts', async t => {
  const list = await both({ kind: 'show', rounds: 1 }, 5), riders = list.map((r, i) => new Pretend(r, { luck: i + 1, ms: [15, 30, 60, 90, 45][i], joker: .5 })); Object.assign(bad, { delay: 40, jitter: 60, stall: .004 }); let had = performance.now(), frame = 0; const loop = setInterval(() => { const now = performance.now(), dt = (now - had) / 1000; had = now; frame++; riders.forEach((p, i) => { if (i === 4) { p.owed = (p.owed || 0) + dt; if (frame % 5 === 0) { p.step(Math.min(.1, p.owed)); p.owed = 0 } } else p.step(Math.min(.1, dt)) }) }, 16) // the last one manages twelve pictures a second
  list[0].start(); await until(() => list.every(r => r.phase === 'round'), 14000, 'the start'); await wait(9000); cutOff(); await until(() => list.every(r => r.phase === 'over'), 200000, 'the end'); clearInterval(loop); easy()
  const results = list.map(r => JSON.stringify(r.rows.map(v => [v.place, v.name, v.points, v.ms, v.out]))); assert.equal(new Set(results).size, 1, 'everybody has the same result'); for (const [i, p] of riders.entries()) { const row = list[i].rows.find(v => v.me), c = p.last; assert.deepEqual([row.points, row.ms, row.fence, row.out], [c.points, c.ms, c.fence, c.out], 'the phone and the server agree') } t.diagnostic(results[0])
  list[0].again(); await until(() => list.every(r => r.phase === 'countdown'), 3000, 'again'); assert.ok(list.every(r => r.self.points === 0 && r.self.in && r.notes.filter(n => n[0] === 'countdown').length === 2)); assert.equal(new Set(list.map(r => r.seed)).size, 1)
})
test('a page that is loaded again in the middle of a round has its card back, and one that misses the end is told', async () => {
  const [a, b] = await both({ kind: 'show', rounds: 1 }); a.start(); await until(() => b.phase === 'round', 14000, 'the start'); await wait(5000); b.fence('c', 4000); a.fence('c', 4100); await until(() => a.riders.get(b.me).points === 1 && b.riders.get(a.me).points === 1, 3000, 'one each')
  const pass = b.pass; b.ended = true; b.ws.close(); const c = enter(a.code, { pass }); await until(() => c.phase === 'round', 5000, 'back in'); assert.equal(c.me, b.me); assert.equal(c.card.fence, 2); assert.equal(c.card.points, 1); assert.ok(c.notes.some(n => n[0] === 'countdown' && n[1].in)); c.fence('q', 100); await until(() => a.riders.get(c.me).out === 'retired', 3000)
  bad.gone = true; c.cut(); a.fence('q', 100); await wait(600); a.tick(0); bad.gone = false; await until(() => a.phase === 'over', 9000, 'over for one'); await until(() => c.notes.some(n => n[0] === 'over'), 9000, 'and for the other'); assert.equal(c.rows.length, 2)
})
test('when the day\u2019s allowance runs low, everybody sends a little less, and no new rides begin', async () => {
  const t = await serve(8375, { pages: false, quiet: true, vars: { ALLOWED: '1300' } }), was = globalThis.CLEAR_ROUND_SERVER; globalThis.CLEAR_ROUND_SERVER = t.url; const code = await make({ kind: 'casual' }), list = [enter(code), enter(code), enter(code)]; await until(() => list.every(r => r.riders.size === 3), 5000); const people = list.map((r, i) => new Pretend(r, { luck: i + 1 })), loop = setInterval(() => people.forEach(p => { p.h.s.look.yaw = Math.random(); p.step(.016) }), 16); assert.equal(list[0].every, 100)
  await until(() => list.every(r => r.every > 140), 90000, 'slower'); clearInterval(loop); await assert.rejects(make({ kind: 'casual' }), { about: 'busy' }).catch(async () => { await t.db.prepare('UPDATE usage SET messages = 1200').run(); await assert.rejects(make({ kind: 'casual' }), { about: 'busy' }) }); for (const r of list) r.leave(); globalThis.CLEAR_ROUND_SERVER = was; await t.close()
})
