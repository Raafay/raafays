// The rules of a ride, tested with a pretend clock, so a whole show takes no time at all.   node --test room.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { Room, GRACE } from '../server/room.js'
import { VERSION, WAVE, SIZE, JUMPING, packHorse, unpackHorse, sizeAt } from '../both.js'
import { course } from '../../../game/src/course.js'
import { tally, readLog, write, order } from '../../../game/src/rules.js'
import { pack, FIRST } from '../../../game/src/look.js'
import { rude } from '../server/words.js'
import { ride } from '../../../test/robot.mjs'

const LOOK = pack(FIRST), passOf = n => n.toString(16).padStart(32, '0')
// A pretend server round one room: a clock that is moved by hand, and a list of everything each phone has been told.
class World {
  constructor() { this.now = 1.8e12; this.store = new Map(); this.said = new Map(); this.shut = []; this.pinged = new Map(); this.quiet = new Set(); this.make() }
  make() {
    const saved = this.store.has('room') ? { room: structuredClone(this.store.get('room')), riders: [...this.store].filter(([k]) => /^r\d/.test(k)).map(([, v]) => structuredClone(v)) } : {}
    this.room = new Room({
      send: (id, d) => this.hear(id, d), all: (d, not) => { for (const id of this.room.riders.keys()) if (id !== not && this.on.has(id)) this.hear(id, d) }, shut: (id, why) => { this.shut.push([id, why]); this.on.delete(id) }, save: (k, v) => this.store.set(k, structuredClone(v)), drop: k => this.store.delete(k), clear: () => this.store.clear(),
      alive: id => this.quiet.has(id) ? 0 : this.on?.has(id) ? this.now - 1000 : 0, course, rude: n => rude(n, ''), dice: () => .37, soon: fn => fn()
    }, saved, this.now); this.on ||= new Set()
  }
  hear(id, d) { if (!this.said.has(id)) this.said.set(id, []); this.said.get(id).push(typeof d === 'string' ? JSON.parse(d) : d) }
  told(id, what) { return (this.said.get(id) || []).filter(m => Array.isArray(m) && m[0] === what) }
  join(n, more = {}) { const r = this.room.hello({ v: VERSION, pass: passOf(n), name: 'Horse ' + String.fromCharCode(64 + n % 26 || 90) + (n > 25 ? 'x' + String.fromCharCode(64 + Math.floor(n / 26)) : ''), look: LOOK, ...more }, more.door || 'door' + n, this.now); if (r.id) { this.on.add(r.id); r.hi() } return r }
  say(id, ...m) { this.room.text(id, JSON.stringify(m), this.now) }
  pass(ms, step = 500) { for (const end = this.now + ms; this.now < end;) { this.now = Math.min(end, this.now + step); this.room.tick(this.now) } }
  drop(id) { this.on.delete(id); this.room.dropped(id, this.now) }
  get r() { return this.room.r }
}
const show = (rounds, n = 2) => { const w = new World(); w.room.open({ code: 'BCDFG', kind: 'show', rounds, maker: passOf(1) }, w.now); const ids = []; for (let i = 1; i <= n; i++) { ids.push(w.join(i).id); w.pass(1000) } return { w, ids } }
// Everything a robot does over some rounds of a show, as a list of [round, time since the round began, letter, ms].
const plans = new Map()
function plan(seed, luck, ms, most = 12) { const key = [seed, luck, ms].join(); if (plans.has(key)) return plans.get(key); const log = ride(seed, { ms, most }, luck).card.log, out = []; let round = 1, t = 3000; for (const [what, took, over] of log) { t += took; out.push([round, t, what, took, over]); if (what === 'e') { round++; t = 3000 } } plans.set(key, out); return out }
// Plays a show to its end with robots. Returns how long it took.
function play(w, robots, { until = () => false, lag = 80 } = {}) {
  const began = w.now, at = new Map([...robots.keys()].map(id => [id, 0])); for (let n = 0; n < 40000 && w.r.phase !== 'over' && !until(w); n++) {
    w.now += 100; for (const [id, list] of robots) { const x = w.room.riders.get(id); if (!x || !w.on.has(id) || w.r.phase !== 'round') continue; let i = at.get(id); while (i < list.length && list[i][0] === w.r.round && w.now - w.r.at >= list[i][1] + lag) { w.say(id, 'f', w.r.show, i, ...list[i].slice(2)); i++ } at.set(id, i) } w.room.tick(w.now)
  } return w.now - began
}
const robots = (w, ids, ms = [20, 70, 45, 110]) => new Map(ids.map((id, i) => [id, plan(w.r.seed, i + 1, ms[i % ms.length])]))
const sameAsTally = w => { for (const x of w.room.riders.values()) if (x.card.log.length) { const t = tally(readLog(write(x.card.log))); assert.ok(t); assert.equal(t.points, x.card.points); assert.equal(t.out, x.card.out) } }

test('a show of one round, from the first rider to the result', () => {
  const { w, ids: [a] } = show(1, 1); assert.equal(w.r.host, a); w.say(a, 'start'); assert.equal(w.told(a, 'no').length, 1, 'one rider alone is told to wait'); assert.equal(w.r.phase, 'gather')
  const b = w.join(2).id; w.say(b, 'start'); assert.equal(w.r.phase, 'gather', 'only the host can start'); w.say(a, 'start'); assert.equal(w.r.phase, 'countdown'); assert.equal(w.told(b, 'go')[0][1].left, 10000)
  w.pass(9900, 100); assert.equal(w.r.phase, 'countdown'); w.pass(200, 100); assert.equal(w.r.phase, 'round'); play(w, robots(w, [a, b])); assert.equal(w.r.phase, 'over'); sameAsTally(w)
  const { rows } = w.told(b, 'over')[0][1]; assert.equal(rows.length, 2); assert.deepEqual(rows.map(r => r.place), [1, 2]); assert.ok(order(rows[0], rows[1]) <= 0); for (const r of rows) { const p = plan(w.r.seed, r.id === a ? 1 : 2, r.id === a ? 20 : 70), end = p.findIndex(e => e[2] === 'e'), t = tally(p.slice(0, end < 0 ? p.length : end + 1).map(e => [e[2], e[3], 0])); assert.equal(r.fence, t.fence) }
  w.say(a, 'start'); assert.equal(w.r.phase, 'countdown', 'again'); assert.equal(w.r.show, 2); assert.ok([...w.room.riders.values()].every(x => x.in && !x.card.log.length && !x.card.points))
})
test('three rounds: points carry on, and only those still in ride the next', () => {
  const { w, ids } = show(3, 4); w.say(ids[0], 'start'); const list = robots(w, ids); play(w, list); sameAsTally(w); const ends = w.told(ids[0], 'end').map(m => m[1]); assert.ok(ends.length >= 1 && ends.length <= 3); assert.equal(w.r.phase, 'over')
  for (let i = 1; i < ends.length; i++) for (const r of ends[i].rows) { const before = ends[i - 1].rows.find(q => q.id === r.id); if (before.out) assert.deepEqual([r.points, r.fence, r.out], [before.points, before.fence, before.out], 'somebody who is out stays where they were') } assert.equal(ends.at(-1).more, false)
})
test('last one standing goes on until one is left', () => { const { w, ids } = show('last', 5); w.say(ids[0], 'start'); play(w, robots(w, ids, [15, 60, 40, 90, 60])); const { rows } = w.told(ids[1], 'over')[0][1]; assert.equal(w.r.phase, 'over'); assert.ok(rows.filter(r => !r.out).length <= 1 || w.r.round === 12); for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].round >= rows[i].round) })

test('people who arrive late watch, and join the next one', () => {
  const { w, ids } = show(1, 2); w.say(ids[0], 'start'); w.pass(3000); const early = w.join(3).id; assert.equal(w.room.riders.get(early).in, true, 'there was still time'); assert.equal(w.told(early, 'hi')[0][1].phase, 'countdown'); assert.equal(w.told(early, 'hi')[0][1].left, 7000)
  w.pass(5500); const late = w.join(4).id; assert.equal(w.room.riders.get(late).in, false); w.pass(3000); const watcher = w.join(5).id; assert.equal(w.told(watcher, 'hi')[0][1].phase, 'round'); w.say(watcher, 'f', w.r.show, 0, 'c', 3000); assert.equal(w.room.riders.get(watcher).card.log.length, 0, 'watching means watching')
  const list = robots(w, [...ids, early]); play(w, list); assert.equal(w.told(watcher, 'over')[0][1].rows.length, 3); w.say(ids[0], 'start'); assert.ok(w.room.riders.get(watcher).in && w.room.riders.get(late).in)
})
test('the host leaves, sleeps, and comes back', () => {
  const { w, ids: [a, b, c] } = show(1, 3); w.drop(a); w.pass(5000); assert.equal(w.r.host, a, 'a moment to come back'); w.pass(9000); assert.equal(w.r.host, b, 'then whoever has been there longest'); assert.ok(w.told(c, 'host').some(m => m[1] === b))
  w.on.add(a); assert.equal(w.join(1).id, a, 'the same rider'); assert.equal(w.r.host, a, 'and it is their ride again'); w.drop(a); w.pass(GRACE + 2000); assert.ok(!w.room.riders.has(a)); assert.equal(w.r.host, b); const again = w.join(1).id; assert.notEqual(again, a, 'too late to be the same rider'); assert.equal(w.r.host, again, 'but still their ride')
  w.say(again, 'bye'); assert.ok(!w.room.riders.has(again)); assert.equal(w.r.host, b); const back = w.join(1).id; assert.equal(w.r.host, b, 'they gave it up'); assert.ok(back)
})
test('the host\u2019s phone goes to sleep in the middle of a show', () => {
  const { w, ids } = show(3, 3); w.say(ids[0], 'start'); const list = robots(w, ids, [20, 20, 20]); play(w, list, { until: w => w.r.phase === 'round' && w.now - w.r.at > 20000 }); const had = w.room.riders.get(ids[0]).card.points; w.quiet.add(ids[0]); list.delete(ids[0]) // no goodbye: the line just goes quiet
  play(w, list, { until: w => w.r.host !== ids[0] }); assert.equal(w.r.host, ids[1]); assert.equal(w.room.riders.get(ids[0]).went > 0, true); play(w, list); assert.equal(w.r.phase, 'over'); const row = w.told(ids[1], 'over')[0][1].rows.find(r => r.id === ids[0]); assert.ok(row, 'still in the result'); assert.equal(row.points, had); assert.ok(['left', 'time'].includes(row.out)); assert.ok(w.shut.some(([id, why]) => id === ids[0] && why === 'away'))
})
test('a dropped phone comes back within a minute and loses nothing', () => {
  const { w, ids: [a, b] } = show(1, 2); w.say(a, 'start'); const pa = plan(w.r.seed, 1, 0), list = new Map([[a, pa], [b, plan(w.r.seed, 2, 45)]]); play(w, list, { until: w => w.room.riders.get(a).card.log.length === 3 }); const at = w.now; w.drop(a); play(w, list, { until: w => w.now - at > 30000 }); assert.equal(w.room.riders.get(a).card.log.length, 3)
  assert.equal(w.join(1).id, a); const hi = w.told(a, 'hi').at(-1)[1]; assert.equal(hi.log, 3, 'told how much the server has'); const done = pa.filter(e => e[0] === 1 && e[1] <= w.now - w.r.at - 80); for (let i = 1; i < done.length; i++) w.say(a, 'f', w.r.show, i, done[i][2], done[i][3]) // sends too much, on purpose
  assert.equal(w.room.riders.get(a).card.log.length, done.length, 'everything since has gone on, once'); play(w, list); sameAsTally(w); const row = w.told(b, 'over')[0][1].rows.find(r => r.id === a), t = tally(pa.slice(0, pa.findIndex(e => e[2] === 'e') + 1).map(e => [e[2], e[3], 0])); assert.equal(row.fence, t.fence); assert.equal(row.ms, t.ms)
})
test('a rider who stops is out of time, and one who never comes back is too', () => {
  const { w, ids: [a, b, c] } = show(1, 3); w.say(a, 'start'); const list = robots(w, [a], [0]); w.pass(11000); w.drop(c); play(w, list); assert.equal(w.r.phase, 'over'); const rows = w.told(a, 'over')[0][1].rows; assert.equal(rows.find(r => r.id === b).out, 'time'); assert.ok(['left', 'time'].includes(rows.find(r => r.id === c)?.out ?? 'left')); assert.equal(rows[0].id, a)
})
test('everybody goes in the middle of a show', () => { const { w, ids } = show(3, 2); w.say(ids[0], 'start'); w.pass(15000); for (const id of ids) w.drop(id); w.pass(GRACE + 5000); assert.equal(w.room.riders.size, 0); assert.equal(w.r.phase, 'gather'); const again = w.join(7).id; assert.equal(w.r.host, again); w.say(again, 'bye'); assert.ok(w.room.due(w.now) > w.now + 3600e3); w.pass(4 * 3600e3, 60000); assert.equal(w.room.r, null, 'and an empty ride tidies itself away'); assert.equal(w.store.size, 0); assert.equal(w.join(8).bye, 'gone') })
test('the others go during the countdown', () => { const { w, ids: [a, b] } = show(1, 2); w.say(a, 'start'); w.pass(2000); w.say(b, 'bye'); w.pass(9000); assert.equal(w.r.phase, 'gather'); assert.equal(w.told(a, 'off').length, 1) })

test('cheats get nowhere', () => {
  const { w, ids: [a, b, c] } = show(1, 3); w.say(a, 'start'); w.pass(10500); const points = () => w.room.riders.get(b).card.points, f = (...m) => w.say(b, 'f', w.r.show, ...m)
  f(0, 'c', 10); assert.equal(points(), 0, 'over a fence in no time'); w.pass(20000); f(0, 'j', 9000); assert.equal(points(), 0, 'a joker that isn\u2019t there'); f(0, 'e', 9000); assert.equal(points(), 0, 'finished before it began'); f(0, 'c', 60000); assert.equal(points(), 0, 'longer than the round has lasted')
  f(5, 'c', 4000); assert.equal(points(), 0, 'out of order'); f(0, ['c'], 4000); f(0, 'c', '4000'); f(0, 'cc', 4000); f(0, 'c', 1e99); f(0, 'c', -5); assert.equal(points(), 0); assert.equal(w.room.riders.get(b).card.out, 'retired', 'and somebody who keeps trying is retired')
  w.say(c, 'f', w.r.show + 1, 0, 'c', 4000); w.say(c, 'f', w.r.show, 0, 'c', 9000); assert.equal(w.room.riders.get(c).card.points, 1); w.say(c, 'f', w.r.show, 0, 'c', 9000); assert.equal(w.room.riders.get(c).card.points, 1, 'the same fence twice counts once'); assert.equal(w.room.riders.get(a).card.points, 0, 'nobody else\u2019s card has changed')
  for (let i = 1; i < 9; i++) w.say(c, 'f', w.r.show, i, 'c', 300); assert.ok(w.room.riders.get(c).card.points <= 3, 'a whole round in a moment')
})
test('a clock that has been slowed down is put right', () => { const { w, ids: [a] } = show(1, 2); w.say(a, 'start'); const list = plan(w.r.seed, 1, 0).filter(e => e[0] === 1); w.pass(10000, 100); let i = 0; for (const [, t, what, took, over] of list) { const at = w.r.at + t * 2; if (at > w.now) w.pass(at - w.now, 500); w.say(a, 'f', w.r.show, i++, what, took, over) } const c = w.room.riders.get(a).card, said = list.reduce((n, e) => n + e[3], 0); assert.equal(c.round, 2); assert.ok(c.ms > said * 2 - 30000 && c.ms > said, `said ${said}, counted ${c.ms}`) })
test('only what a horse could do is passed on, and only as yourself', () => {
  const { w, ids: [a, b, c] } = show(1, 3), d = new DataView(new ArrayBuffer(JUMPING)), s = { x: 10, z: -4, y: 0, heading: 1, speed: 5, turn: 0, gait: 3, phase: .4, lead: 1, collect: 0, near: null, air: null, look: { yaw: 0 } }, bin = id => (w.said.get(id) || []).filter(m => m instanceof Uint8Array), n = packHorse(d, s, 1000, 1.6); w.said.clear(); w.now += 50
  w.room.move(b, d.buffer.slice(0, n), w.now); assert.equal(bin(a).length, 1); assert.equal(bin(b).length, 0, 'not sent back to the one it came from'); const got = new DataView(bin(a)[0].buffer), o = {}; assert.equal(got.getUint8(0), b, 'marked by the server'); unpackHorse(got, 1, o); assert.ok(Math.abs(o.x - 10) < .02 && Math.abs(o.speed - 5) < .01)
  w.said.clear(); for (const bad of [new ArrayBuffer(0), new ArrayBuffer(5), new ArrayBuffer(SIZE + 1), new ArrayBuffer(5000)]) w.room.move(b, bad, w.now += 50); const fast = new DataView(new ArrayBuffer(JUMPING)); packHorse(fast, { ...s, speed: 30 }, 0, 1); w.room.move(b, fast.buffer.slice(0, SIZE), w.now += 50); packHorse(fast, { ...s, x: 5000 }, 0, 1); w.room.move(b, fast.buffer.slice(0, SIZE), w.now += 50); packHorse(fast, { ...s, air: { t: 0, dur: 30, rise: 2 } }, 0, 1); w.room.move(b, fast.buffer.slice(0, JUMPING), w.now += 50); assert.equal(bin(a).length, 0, 'nonsense goes no further')
  let sent = 0; for (let i = 0; i < 1000; i++) { w.room.move(c, d.buffer.slice(0, n), w.now += 1) } sent = bin(a).reduce((k, m) => { let q = 0; const v = new DataView(m.buffer); for (let at = 0; at < m.length; at += 1 + sizeAt(v, at + 1)) q++; return k + q }, 0); assert.ok(sent < 70, `a phone that shouts is only half heard (${sent} of 1000)`); assert.ok(!w.room.riders.has(c), 'and then shown out')
})
test('a ride holds forty, and nobody can fill it alone', () => {
  const w = new World(); w.room.open({ code: 'BCDFG', kind: 'casual', rounds: 1, maker: passOf(1) }, w.now); let n = 0; for (let i = 1; i <= 39; i++) if (w.join(i, { door: 'one house' }).id) n++; assert.equal(n, 30, 'thirty from one house'); for (let i = 40; i < 50; i++) assert.ok(w.join(i).id); assert.equal(w.room.riders.size, 40); assert.equal(w.join(60).bye, 'full')
  const [first] = w.room.riders.keys(); w.pass(2000); w.drop(first); const spare = w.join(61); assert.ok(spare.id, 'somebody who has dropped gives up their place when it is needed'); assert.equal(w.room.riders.size, 40); assert.equal(new Set([...w.room.riders.values()].map(x => x.name.toLowerCase())).size, 40, 'no two names the same')
  const text = JSON.stringify(w.told(spare.id, 'hi')[0]).length; assert.ok(text < 9000, 'the welcome is ' + text + ' letters')
})
test('names that aren\u2019t fit are changed, and nobody is kept out by one', () => {
  const w = new World(); w.room.open({ code: 'BCDFG', kind: 'casual', rounds: 1, maker: passOf(1) }, w.now); const name = (n, t) => w.room.riders.get(w.join(n, { name: t }).id).name; assert.equal(name(1, 'Midnight Express'), 'Midnight Express'); assert.equal(name(2, 'midnight express'), 'midnight express 2'); for (const [i, bad] of ['fuckwit', 'call 07493 320105', '<b>hi</b>', 'a@b.com', '', null, 'x'.repeat(50), '\u{1f434}\u{1f434}', 'www.example.com', { a: 1 }, { toString: 1 }].entries()) assert.match(name(3 + i, bad), /^Rider \d+$/, JSON.stringify(bad)); assert.equal(name(20, '\u2019Appy  Days'), "'Appy Days")
})
test('the host can shut the gate, and show somebody out', () => {
  const { w, ids: [a, b, c] } = show(1, 3); w.say(b, 'out', c); assert.ok(w.room.riders.has(c), 'only the host'); w.say(a, 'out', c); assert.ok(!w.room.riders.has(c)); assert.deepEqual(w.shut.at(-1), [c, 'shut']); assert.equal(w.join(3).bye, 'shut', 'and they can\u2019t just walk back in'); w.say(a, 'set', { open: false }); assert.equal(w.join(9).bye, 'shut'); w.drop(b); assert.equal(w.join(2).id, b, 'somebody who was in can still come back'); w.say(a, 'set', { open: true, rounds: 'last', kind: 'casual' }); assert.ok(w.join(9).id); assert.equal(w.r.rounds, 'last'); w.say(a, 'start'); assert.equal(w.r.phase, 'gather', 'a casual ride has nothing to start'); w.say(a, 'set', { rounds: 99, kind: 'war' }); assert.equal(w.r.rounds, 'last'); assert.equal(w.r.kind, 'casual')
})
test('calls come from the list, and not in a flood', () => { const { w, ids: [a, b] } = show(1, 2); w.say(b, 'say', WAVE); w.say(b, 'say', 0); assert.equal(w.told(a, 'say').length, 1); w.now += 1000; w.say(b, 'say', 0); assert.equal(w.told(a, 'say').length, 2); for (const bad of [99, -1, 1.5, 'hello', null, { toString: 1 }]) { w.now += 1000; w.say(b, 'say', bad) } assert.equal(w.told(a, 'say').length, 2) })
test('it can be put to sleep and woken at any moment', () => {
  const { w, ids } = show(3, 3); w.say(ids[0], 'start'); const list = robots(w, ids, [30, 50, 40]); let naps = 0, last = 0; play(w, list, { until: w => { if (w.now - last > 7000) { last = w.now; const before = JSON.stringify([...w.room.riders.values()].map(x => [x.id, x.name, x.card, x.in, x.lane])); w.make(); assert.equal(JSON.stringify([...w.room.riders.values()].map(x => [x.id, x.name, x.card, x.in, x.lane])), before); naps++ } return false } }); assert.ok(naps > 10); assert.equal(w.r.phase, 'over'); sameAsTally(w)
})
test('any old rubbish', () => {
  const { w, ids } = show('last', 4); let seed = 7; const rnd = n => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 >>> 0) % n, bits = ['f', 'say', 'me', 'bye', 'start', 'set', 'out', 'hi', 0, null, [], {}, 'c', 'd', 'j', 'k', 'r', 'e', 'f', 't', 'q', 1, 2, 3, 1000, 5000, -1, 1.5, 'x'.repeat(500), { kind: 'show', rounds: 3 }, { look: 5, name: {} }, { ready: 1 }, [[[]]], true, { toString: 1, valueOf: 2 }, { look: { toString: 1 }, name: { toString: 1 } }, { rounds: { toString: 1 }, kind: [] }]
  for (let n = 0; n < 30000; n++) { const id = ids[rnd(4)]; w.now += rnd(120); if (!w.on.has(id)) { const i = ids.indexOf(id), r = w.join(rnd(3) ? 100 + n : i + 1); if (r.id) ids[i] = r.id; continue } if (rnd(60) === 0) { w.drop(id); continue } if (rnd(5) === 0) w.room.move(id, crypto.getRandomValues(new Uint8Array(rnd(40))).buffer, w.now); else w.room.text(id, rnd(30) ? JSON.stringify(Array.from({ length: rnd(6) }, () => bits[rnd(bits.length)])) : '{"', w.now); w.room.tick(w.now); if (n % 500 === 0) sameAsTally(w) } assert.ok(w.r)
})
