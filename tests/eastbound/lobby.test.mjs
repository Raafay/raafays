// The rules of a lobby, as the server keeps them.
import test from 'node:test'; import assert from 'node:assert/strict'
import * as L from '../../single-player/eastbound/server/lobby/rules.js'
import { PAINTS } from '../../single-player/eastbound/film.js'
import { BIKES } from '../../single-player/eastbound/rider.js'
const key = n => String(n).padStart(32, 'a'), T = 1e12, room = (n = 1, set) => { const r = L.open('KRTB', T, set); const who = Array.from({ length: n }, (_, i) => L.join(r, { token: key(i), plate: `AB1${i % 10}CDE`, coat: 'pink', bike: 'super' }, T + i)); return { r, who } }
let seed = 1; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, no = (f, words) => assert.throws(f, e => { assert.ok(e instanceof L.Oops && words.test(e.message), e.stack); return true })

test('whoever makes the lobby is its host, and gets it back when they return', () => {
  const { r, who: [a, b, c] } = room(3); assert.equal(r.host, a.id); no(() => L.choose(r, b, { road: 'm25' }, T), /Only the host/); no(() => L.start(r, b, T, rand), /Only the host/)
  a.on = false; a.seen = T; L.tidy(r, T + 5000); assert.equal(r.host, a.id, 'a moment without signal changes nothing'); L.tidy(r, T + 25000); assert.equal(r.host, b.id, 'the next to come takes over'); assert.equal(L.join(r, { token: key(0) }, T + 30000), a); assert.equal(r.host, a.id); L.leave(r, a, T); assert.equal(r.host, b.id); assert.equal(L.find(r, a.id), undefined); void c
})
test('a phone keeps its place, and nobody is told the number it goes by', () => {
  const { r, who: [a, b] } = room(2); b.on = false; b.seen = T; L.tidy(r, T + 60000); assert.equal(L.join(r, { token: key(1), coat: 'blue' }, T + 61000).id, b.id); b.on = false; b.seen = T; L.tidy(r, T + 95000); assert.equal(r.riders.length, 1); assert.equal(L.join(r, { token: key(5) }, T).id, 2, 'numbers are used again')
  assert.ok(!JSON.stringify(L.view(r, a, T)).includes(key(0).slice(0, 20))); const odd = L.join(r, { token: key(9), plate: '<img>', coat: 'mauve', bike: 'jet' }, T); assert.deepEqual([odd.plate, odd.coat, odd.bike], [null, 'black', 'sport'])
})
test('no two phones can show the same plate, and nobody is told whose phone is whose', () => {
  const r = L.open('KRTB', T, {}), one = '1'.repeat(32), two = '2'.repeat(32), a = L.join(r, { token: key(0), plate: 'M4HAM', phone: one }, T), b = L.join(r, { token: key(1), plate: null, phone: two }, T), tab = L.join(r, { token: key(2), plate: 'M4HAM', phone: one }, T)
  assert.deepEqual(r.riders.map(q => q.plate), ['M4HAM', null, 'M4HAM'], 'two tabs on one phone are the same person'); L.dress(r, b, { coat: 'red' }, T); assert.equal(a.plate, 'M4HAM'); L.dress(r, b, { plate: 'M4HAM', phone: two }, T); assert.deepEqual(r.riders.map(q => q.plate), [null, 'M4HAM', null], 'it has moved to the second phone')
  L.dress(r, b, { plate: null, phone: null }, T); assert.equal(b.plate, null); assert.ok(!/1{20}|2{20}/.test(JSON.stringify(L.view(r, tab, T))))
})
test('a race waits for as many riders as the host asks for', () => {
  const { r, who: [a, b, c] } = room(3, { need: 4 }); no(() => L.start(r, a, T, rand), /Waiting for 1 more/); L.choose(r, a, { need: 3 }, T); c.on = false; no(() => L.start(r, a, T, rand), /Waiting for 1 more/); c.on = true; L.start(r, a, T, rand); assert.equal(r.ride.n, 1); assert.ok(r.ride.go > T + 4000); assert.deepEqual(r.ride.who.map(q => q.id).sort(), [1, 2, 3]); void b
  L.choose(r, a, { need: 1 }, T); assert.equal(r.set.need, 2, 'nobody races alone'); L.choose(r, a, { need: 1e9 }, T); assert.equal(r.set.need, L.MOST); L.choose(r, a, { race: false }, T); assert.doesNotThrow(() => L.start(room(1, { race: false }).r, { id: 1 }, T, rand), 'a casual ride can set off with one')
})
test('the host picks any two places, either way round, as long as it is far enough', () => {
  const { r, who: [a] } = room(2), set = o => { L.choose(r, a, o, T); return [r.set.road, r.set.from, r.set.to].join(' ') }; assert.equal(set({ race: true, road: 'm62', from: 'j12', to: 'j26' }), 'm62 j12 j26'); assert.equal(set({ from: 'j26', to: 'j12' }), 'm62 j26 j12'); assert.equal(set({ race: false, from: 'j26', to: 'j27' }), 'm62 j26 j27')
  assert.notEqual(set({ race: true }), 'm62 j26 j27', 'four miles is too short for a race'); assert.equal(set({ road: 'a406', from: 'beckton', to: 'wembley' }), 'a406 beckton wembley'); assert.match(set({ road: 'moon' }), /^m62/); assert.match(set({ road: '__proto__', from: {}, to: [] }), /^m62/)
})
test('finishing, leaving and coming back', () => {
  const { r, who: [a, b, c] } = room(3); L.start(r, a, T, rand); const go = r.ride.go, far = r.ride.far; no(() => L.finish(r, b, 1000, go + 60000), /could not be checked/); const t = Math.round(far / 60 * 1000)
  assert.ok(L.finish(r, b, t, go + t + 80)); assert.equal(r.ride.who.find(q => q.id === b.id).end, Math.round(t)); assert.ok(!L.finish(r, b, 5, go + t), 'once is enough'); L.finish(r, a, 5, go + t + 9000); assert.equal(r.ride.who.find(q => q.id === a.id).end, Math.round(t + 5000), 'nobody can say they were much quicker than the clock'); assert.ok(!r.ride.over); no(() => L.enter(r, c, T), /next one/)
  L.stop(r, c, T); assert.ok(r.ride.over); const q = room(3).r, [x, y, z] = q.riders; L.start(q, x, T, rand); L.finish(q, y, t, q.ride.go + t + 40000, q.ride.go + t); assert.ok(Math.abs(q.ride.who.find(w => w.id === y.id).end - t) <= 1, 'out of reach at the finish, and says so afterwards'); L.leave(q, x, T); z.on = false; z.seen = T; L.tidy(q, T + 200000); assert.ok(!q.ride.over, 'a tunnel is not the end of the race'); L.tidy(q, T + 400000); assert.ok(q.ride.over)
})
test('friends can join a casual ride on the way', () => {
  const { r, who: [a] } = room(1, { race: false }); L.start(r, a, T, rand); const b = L.join(r, { token: key(7) }, T); L.enter(r, b, T); assert.deepEqual(r.ride.who.at(-1), { id: b.id, end: 0, out: false, late: true }); L.stop(r, b, T); L.enter(r, b, T); assert.equal(r.ride.who.length, 2); assert.equal(r.ride.who[1].out, false); L.stop(r, a, T); L.stop(r, b, T); no(() => L.enter(r, b, T), /finished/)
})
test('full, taken out, and forgotten', () => {
  const { r, who } = room(L.MOST), [a, b] = who; no(() => L.join(r, { token: key(999) }, T), /full/); assert.equal(new Set(who.map(w => w.id)).size, L.MOST); assert.ok(Math.max(...who.map(w => w.id)) < 256, 'a number has to fit in one byte'); no(() => L.remove(r, b, a.id, T), /Only the host/); assert.equal(L.remove(r, a, a.id, T), null); L.remove(r, a, b.id, T); no(() => L.join(r, { token: b.token }, T), /took you out/)
  assert.ok(L.tidy(room(1).r, T) >= T + L.LIFE); L.start(r, a, T, rand); assert.equal(r.ride.who.length, L.MOST - 1); assert.ok(JSON.stringify(L.view(r, a, T)).length < 20000)
})
test('the page and the server agree', async () => {
  globalThis.document ||= { querySelector: () => null }; const F = await import('../../single-player/eastbound/friends.js'); assert.deepEqual(F.LEAST, L.LEAST); assert.equal(F.MOST, L.MOST); assert.deepEqual(L.COATS, Object.keys(PAINTS)); assert.deepEqual(L.BIKES, Object.keys(BIKES))
})
