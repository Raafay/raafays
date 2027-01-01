// The rules of a ride and its games, tested with a pretend clock, so a whole game takes no time at all.   node --test room.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { Room, GRACE } from '../server/room.js'
import { VERSION, WAVE, SIZE, JUMPING, GAMES, chasers, packHorse, unpackHorse, sizeAt } from '../both.js'
import { pack, FIRST } from '../../../src/look.js'
import { dice } from '../../../src/track.js'
import { rude } from '../server/words.js'

const LOOK = pack(FIRST), passOf = n => n.toString(16).padStart(32, '0'), D = new DataView(new ArrayBuffer(JUMPING))
// A pretend server round one room: a clock that is moved by hand, and a list of everything each phone has been told.
class World {
  constructor(roll = () => .37) { this.now = 1.8e12; this.roll = roll; this.store = new Map(); this.said = new Map(); this.shut = []; this.quiet = new Set(); this.make() }
  make() {
    const saved = this.store.has('room') ? { room: structuredClone(this.store.get('room')), riders: [...this.store].filter(([k]) => /^r\d/.test(k)).map(([, v]) => structuredClone(v)) } : {}
    this.room = new Room({
      send: (id, d) => this.hear(id, d), all: (d, not) => { for (const id of this.room.riders.keys()) if (id !== not && this.on.has(id)) this.hear(id, d) }, shut: (id, why) => { this.shut.push([id, why]); this.on.delete(id) }, save: (k, v) => this.store.set(k, structuredClone(v)), drop: k => this.store.delete(k), clear: () => this.store.clear(),
      alive: id => this.quiet.has(id) ? 0 : this.on?.has(id) ? this.now - 1000 : 0, rude: n => rude(n, ''), dice: () => this.roll()
    }, saved, this.now); this.on ||= new Set()
  }
  hear(id, d) { if (!this.said.has(id)) this.said.set(id, []); this.said.get(id).push(typeof d === 'string' ? JSON.parse(d) : d) }
  told(id, what) { return (this.said.get(id) || []).filter(m => Array.isArray(m) && m[0] === what) }
  join(n, more = {}) { const r = this.room.hello({ v: VERSION, pass: passOf(n), name: 'Horse ' + String.fromCharCode(64 + n % 26 || 90) + (n > 25 ? 'x' + String.fromCharCode(64 + Math.floor(n / 26)) : ''), look: LOOK, ...more }, more.door || 'door' + n, this.now); if (r.id) { this.on.add(r.id); r.hi() } return r }
  say(id, ...m) { this.room.text(id, JSON.stringify(m), this.now) }
  // Puts a horse somewhere. Standing still, unless it is given a speed.
  put(id, x, z, speed = 0, heading = 0) { const n = packHorse(D, { x, z, y: 0, heading, speed, turn: 0, gait: speed ? 3 : 0, phase: 0, lead: 1, collect: 0, near: null, air: null, look: { yaw: 0 } }, this.now, 0); this.room.move(id, D.buffer.slice(0, n), this.now) }
  pass(ms, step = 500) { for (const end = this.now + ms; this.now < end;) { this.now = Math.min(end, this.now + step); this.room.tick(this.now) } }
  drop(id) { this.on.delete(id); this.room.dropped(id, this.now) }
  get r() { return this.room.r }
  get g() { return this.room.r.game }
  get chasing() { return Object.keys(this.g.who).filter(id => this.g.who[id].on).map(Number) }
  get free() { return Object.keys(this.g.who).filter(id => !this.g.who[id].on).map(Number) }
}
// A ride with so many in it, all standing twenty metres apart and ready to play.
const ride = (n = 2, roll) => { const w = new World(roll); w.room.open({ code: 'BCDFG', maker: passOf(1) }, w.now); const ids = []; for (let i = 1; i <= n; i++) { ids.push(w.join(i).id); w.pass(300); w.put(ids.at(-1), i * 20, 0) } return { w, ids } }
const last = (w, id) => w.told(id, 'game').at(-1)

test('only the host starts a game, and it takes two', () => {
  const { w, ids: [a] } = ride(1); w.say(a, 'play', 'tag'); assert.equal(w.g, null); assert.equal(w.told(a, 'no').length, 1, 'one rider alone is told'); const b = w.join(2).id; w.say(a, 'play', 'tag'); assert.equal(w.g, null, 'a phone that is still loading isn\u2019t in yet'); w.put(b, 9, 9)
  w.say(b, 'play', 'tag'); assert.equal(w.g, null, 'only the host'); for (const bad of ['chess', '', null, 5, {}, 'toString', '__proto__']) w.say(a, 'play', bad); assert.equal(w.g, null); w.say(a, 'play', 'tag'); assert.equal(w.g.kind, 'tag'); assert.equal(w.g.phase, 'ready')
  const [, s, e] = last(w, b); assert.equal(s.left, GAMES.tag.ready); assert.equal(e.what, 'start'); assert.equal(s.who.length, 2); assert.equal(s.who.filter(v => v[1]).length, 1); w.pass(1000); w.say(a, 'play', 'hide'); assert.equal(w.g.kind, 'tag', 'one game at a time')
  w.say(b, 'stop'); assert.ok(w.room.on); w.say(a, 'stop'); assert.equal(w.g.phase, 'over'); assert.equal(w.g.rows, null); w.say(a, 'play', 'hide'); assert.equal(w.g.kind, 'hide')
})
test('tag: a catch swaps the two over, and there is no catching straight back', () => {
  const { w, ids } = ride(3); w.say(ids[0], 'play', 'tag'); let [on] = w.chasing, [x, y] = w.free; w.put(on, 0, 0); w.put(x, 2, 0); w.put(y, 40, 0); w.say(on, 'got', x); assert.equal(w.g.who[x].on, 0, 'not before it starts')
  w.pass(GAMES.tag.ready); assert.equal(w.g.phase, 'play'); assert.equal(last(w, x)[2].what, 'go'); w.say(x, 'got', y); w.say(on, 'got', 999); w.say(on, 'got', on); w.say(on, 'got', y); assert.deepEqual(w.chasing, [on], 'somebody forty metres away isn\u2019t caught')
  w.say(on, 'got', x); assert.deepEqual(w.chasing, [x]); assert.deepEqual(last(w, y)[2], { what: 'got', by: on, who: x }); w.say(x, 'got', on); assert.deepEqual(w.chasing, [x]); w.pass(2600); w.say(x, 'got', on); assert.deepEqual(w.chasing, [x], 'whoever caught you is safe for a moment'); w.put(y, 3, 0); w.say(x, 'got', y); assert.deepEqual(w.chasing, [y], 'but nobody else is')
  w.pass(5000); w.say(y, 'got', on); assert.deepEqual(w.chasing, [on]); const g = w.g; w.pass(g.ends - w.now + 600); assert.equal(w.g.phase, 'over'); assert.equal(w.g.why, 'time'); const rows = w.g.rows; assert.equal(rows.length, 3); assert.ok(rows[0].time <= rows[1].time && rows[1].time <= rows[2].time, 'least time chasing comes first'); assert.deepEqual(rows.map(r => r.place), [1, 2, 3])
  assert.ok(Math.abs(rows.reduce((n, r) => n + r.time, 0) - GAMES.tag.lasts) < 700, 'somebody was chasing the whole time'); assert.equal(rows.reduce((n, r) => n + r.got, 0), 3)
})
test('a moving horse is caught where it is now, not where it was last heard of', () => { const { w, ids } = ride(2); w.say(ids[0], 'play', 'tag'); const [on] = w.chasing, [x] = w.free; w.pass(9500); w.put(on, 0, 0, 6, 0); w.put(x, 0, 11, 1.5, 0); w.now += 500; w.say(on, 'got', x); assert.deepEqual(w.chasing, [x]) }) // eleven metres apart half a second ago, and under nine now
test('hide and seek: whoever is found helps to look, until everyone is', () => {
  const { w, ids } = ride(4); w.say(ids[0], 'play', 'hide'); const [on] = w.chasing, [x, y, z] = w.free; w.put(on, 0, 0); w.put(x, 4, 0); w.say(on, 'got', x); assert.equal(w.g.who[x].on, 0, 'no looking while they hide'); w.pass(GAMES.hide.ready + 100); assert.equal(w.g.phase, 'play')
  w.pass(10000); w.say(on, 'got', x); assert.deepEqual(w.chasing.sort(), [on, x].sort()); w.put(y, 6, 0); w.put(z, 90, 0); w.pass(8000); w.say(x, 'got', y); assert.equal(w.room.on, true); w.put(y, 88, 0); w.pass(4000); w.say(y, 'got', z); assert.equal(w.g.phase, 'over'); assert.equal(w.g.why, 'all'); assert.deepEqual(last(w, on)[2], { what: 'over', by: y, who: z })
  assert.deepEqual(w.g.rows.map(r => r.id), [z, y, x, on], 'hidden longest comes first, and whoever looked comes last'); assert.deepEqual(w.g.rows.map(r => r.place), [1, 2, 3, 0]); assert.equal(w.g.rows[3].got, 1); assert.ok(w.g.rows[0].found > w.g.rows[1].found)
})
test('somebody who is never found wins', () => { const { w, ids } = ride(3); w.say(ids[0], 'play', 'hide'); const [on] = w.chasing, [x, y] = w.free; w.put(on, 0, 0); w.put(x, 3, 0); w.pass(GAMES.hide.ready + 5000); w.say(on, 'got', x); while (w.room.on) { w.pass(9000); w.put(on, 0, 0, 1) } assert.equal(w.g.why, 'time'); assert.deepEqual(w.g.rows.map(r => [r.id, r.place, !!r.found]), [[y, 1, false], [x, 2, true], [on, 0, false]]) })
test('everybody has a turn at going first', () => {
  const rng = dice(5), { w, ids } = ride(5, rng), went = new Map(); for (let i = 0; i < 10; i++) { w.say(ids[0], 'play', i % 2 ? 'tag' : 'hide'); const [on] = w.chasing; went.set(on, (went.get(on) || 0) + 1); if (i === 4) assert.equal(went.size, 5, 'five games, five different people'); w.pass(1000); w.say(ids[0], 'stop') } assert.ok([...went.values()].every(n => n === 2))
  const late = w.join(9).id; w.put(late, 0, 0); w.say(ids[0], 'play', 'tag'); assert.deepEqual(w.chasing, [late], 'somebody new goes soon'); w.pass(1000); w.say(ids[0], 'stop'); w.say(ids[0], 'play', 'tag'); assert.notDeepEqual(w.chasing, [late], 'but not again and again')
})
test('the chaser leaves, and somebody else takes over', () => {
  for (const kind of ['tag', 'hide']) { const { w, ids } = ride(4); w.say(ids[0], 'play', kind); w.pass(GAMES[kind].ready + 1000); const [on] = w.chasing; w.say(on, 'bye'); assert.equal(w.chasing.length, 1); assert.ok(!w.chasing.includes(on)); assert.equal(last(w, w.chasing[0])[2].what, 'swap'); const [now] = w.chasing; w.drop(now); w.pass(3000); assert.deepEqual(w.chasing, [now], 'a moment to get a signal back'); w.pass(4000); assert.ok(w.chasing.some(id => id !== now), kind + ': and then it is passed on') }
})
test('a chaser who has put the phone down is relieved', () => {
  for (const [kind, ms] of [['tag', 12000], ['hide', 30000]]) { const { w, ids } = ride(4); w.say(ids[0], 'play', kind); const [on] = w.chasing, [x] = w.free, G = GAMES[kind], stir = t => { for (const end = w.now + t; w.now < end;) { w.pass(2000); for (const id of ids) if (id !== on) w.put(id, id * 20, 0, 1) } }; stir(G.ready + ms - 3000); assert.deepEqual(w.chasing, [on], kind); stir(6000); assert.ok(w.chasing.some(id => id !== on)); assert.equal(last(w, x)[2].what, 'swap'); if (kind === 'tag') assert.ok(!w.chasing.includes(on)) }
  const { w, ids } = ride(3); w.say(ids[0], 'play', 'tag'); const [on] = w.chasing; w.pass(60000); assert.deepEqual(w.chasing, [on], 'but not by somebody who has put theirs down too')
})
test('it stops when there is nobody left to play with', () => { for (const kind of ['tag', 'hide']) { const { w, ids } = ride(2); w.say(ids[0], 'play', kind); w.pass(2000); w.say(ids[1], 'bye'); assert.equal(w.g.phase, 'over'); assert.equal(w.g.why, 'few'); assert.equal(w.g.rows, null) } const { w, ids } = ride(3); w.say(ids[0], 'play', 'tag'); w.pass(9000); for (const id of ids) w.drop(id); w.pass(GRACE + 3000); assert.equal(w.room.riders.size, 0); assert.equal(w.g, null) })
test('people who arrive in the middle', () => {
  const { w, ids } = ride(2); w.say(ids[0], 'play', 'hide'); w.pass(5000); const early = w.join(3).id; w.put(early, 9, 9); assert.equal(w.g.who[early].on, 0, 'there is still time to hide'); w.pass(GAMES.hide.ready); const late = w.join(4).id; assert.equal(w.told(late, 'hi')[0][1].game.phase, 'play'); assert.ok(!w.g.who[late], 'not until it is riding'); w.put(late, 9, 9); assert.equal(w.g.who[late].on, 1, 'or they help to look'); assert.equal(last(w, ids[0])[2].what, 'in')
  while (w.room.on) { w.pass(9000); for (const id of w.chasing) w.put(id, 0, 0, 1) } assert.equal(w.g.rows.at(-1).place, 0); const t = ride(2); t.w.say(t.ids[0], 'play', 'tag'); t.w.pass(20000); const b = t.w.join(3).id; t.w.put(b, 0, 0); assert.equal(t.w.g.who[b].on, 0); t.w.pass(GAMES.tag.lasts); assert.equal(t.w.g.rows.find(r => r.id === b).place, 0, 'nobody wins by turning up at the end')
})
test('a dropped phone comes back to the same game as the same rider', () => { const { w, ids } = ride(3); w.say(ids[0], 'play', 'hide'); w.pass(GAMES.hide.ready + 1000); const [x] = w.free, n = ids.indexOf(x) + 1; w.drop(x); w.pass(20000); assert.ok(w.room.on); assert.equal(w.join(n).id, x); const hi = w.told(x, 'hi').at(-1)[1]; assert.equal(hi.game.phase, 'play'); assert.equal(hi.game.who.find(v => v[0] === x)[1], 0, 'still hidden') })
test('a page from before the games can ride along, and is told to refresh', () => {
  const { w, ids } = ride(2), old = w.join(7, { v: 2 }).id; assert.ok(old); const hi = w.told(old, 'hi')[0][1]; assert.equal(hi.phase, 'gather'); assert.equal(hi.kind, 'casual'); assert.equal(hi.rows, null); w.put(old, 1, 1); w.say(ids[0], 'play', 'tag'); assert.ok(!w.g.who[old]); assert.ok(w.told(old, 'no').some(m => /Refresh/.test(m[1]))); assert.equal(w.join(8, { v: 1 }).bye, 'old'); assert.equal(w.join(8, { v: VERSION + 1 }).bye, 'old')
})
test('a full lobby has more than one chaser', () => { assert.deepEqual([2, 5, 10, 18, 27, 40].map(chasers), [1, 1, 1, 2, 3, 4]); const { w, ids } = ride(40); w.say(ids[0], 'play', 'tag'); assert.equal(w.chasing.length, 4); assert.ok(JSON.stringify(last(w, ids[3])).length < 1600); w.pass(GAMES.tag.ready + GAMES.tag.lasts + 1000); assert.equal(w.g.rows.length, 40); assert.ok(JSON.stringify(last(w, ids[3])).length < 8000) })
test('everyone has a balloon of their own colour, the same on every phone', () => { const { w, ids } = ride(12); const c = id => w.room.riders.get(id).c; assert.equal(new Set(ids.map(c)).size, 12); assert.deepEqual(ids.map(c), [...Array(12).keys()]); w.say(ids[4], 'bye'); const next = w.join(30).id; assert.equal(c(next), 4, 'the colour that came free'); assert.equal(w.told(ids[0], '+').at(-1)[1].c, 4) })

test('the host leaves, sleeps, and comes back', () => {
  const { w, ids: [a, b, c] } = ride(3); w.drop(a); w.pass(5000); assert.equal(w.r.host, a, 'a moment to come back'); w.pass(9000); assert.equal(w.r.host, b, 'then whoever has been there longest'); assert.ok(w.told(c, 'host').some(m => m[1] === b))
  w.on.add(a); assert.equal(w.join(1).id, a, 'the same rider'); assert.equal(w.r.host, a, 'and it is their ride again'); w.drop(a); w.pass(GRACE + 2000); assert.ok(!w.room.riders.has(a)); assert.equal(w.r.host, b); const again = w.join(1).id; assert.notEqual(again, a, 'too late to be the same rider'); assert.equal(w.r.host, again, 'but still their ride')
  w.say(again, 'bye'); assert.ok(!w.room.riders.has(again)); assert.equal(w.r.host, b); const back = w.join(1).id; assert.equal(w.r.host, b, 'they gave it up'); assert.ok(back)
})
test('a phone that goes quiet without a word has dropped', () => { const { w, ids: [a, b] } = ride(2); w.quiet.add(b); w.pass(13000); assert.ok(w.room.riders.get(b).went); assert.ok(w.told(a, 'here').some(m => m[1] === b && m[2] === 0)); w.pass(GRACE); assert.ok(!w.room.riders.has(b)); assert.deepEqual(w.shut.at(-1), [b, 'away']) })
test('an empty ride waits a while, and then tidies itself away', () => { const { w, ids } = ride(2); for (const id of ids) w.say(id, 'bye'); assert.equal(w.room.riders.size, 0); const again = w.join(7).id; assert.equal(w.r.host, again); w.say(again, 'bye'); assert.ok(w.room.due(w.now) > w.now + 3600e3); w.pass(4 * 3600e3, 60000); assert.equal(w.room.r, null); assert.equal(w.store.size, 0); assert.equal(w.join(8).bye, 'gone') })
test('only what a horse could do is passed on, and only as yourself', () => {
  const { w, ids: [a, b, c] } = ride(3), d = new DataView(new ArrayBuffer(JUMPING)), s = { x: 10, z: -4, y: 0, heading: 1, speed: 5, turn: 0, gait: 3, phase: .4, lead: 1, collect: 0, near: null, air: null, look: { yaw: 0 } }, bin = id => (w.said.get(id) || []).filter(m => m instanceof Uint8Array), n = packHorse(d, s, 1000, 1.6); w.pass(1000); w.said.clear(); w.now += 50
  w.room.move(b, d.buffer.slice(0, n), w.now); assert.equal(bin(a).length, 1); assert.equal(bin(b).length, 0, 'not sent back to the one it came from'); const got = new DataView(bin(a)[0].buffer), o = {}; assert.equal(got.getUint8(0), b, 'marked by the server'); unpackHorse(got, 1, o); assert.ok(Math.abs(o.x - 10) < .02 && Math.abs(o.speed - 5) < .01)
  w.said.clear(); for (const bad of [new ArrayBuffer(0), new ArrayBuffer(5), new ArrayBuffer(SIZE + 1), new ArrayBuffer(5000)]) w.room.move(b, bad, w.now += 50); const fast = new DataView(new ArrayBuffer(JUMPING)); packHorse(fast, { ...s, speed: 30 }, 0, 1); w.room.move(b, fast.buffer.slice(0, SIZE), w.now += 50); packHorse(fast, { ...s, x: 5000 }, 0, 1); w.room.move(b, fast.buffer.slice(0, SIZE), w.now += 50); packHorse(fast, { ...s, air: { t: 0, dur: 30, rise: 2 } }, 0, 1); w.room.move(b, fast.buffer.slice(0, JUMPING), w.now += 50); assert.equal(bin(a).length, 0, 'nonsense goes no further')
  packHorse(fast, { ...s, x: 1900, y: 412.5, fly: 1, speed: 30, vy: -6.25, work: .5, beat: .25, pitch: 0, trick: true }, 0, 1.3); w.room.move(b, fast.buffer.slice(0, SIZE), w.now += 50); assert.equal(bin(a).length, 1, 'something with wings may go faster, and further'); { const o = {}; unpackHorse(new DataView(bin(a)[0].buffer), 1, o); assert.ok(o.fly && o.trick && Math.abs(o.y - 412.5) < .03 && Math.abs(o.vy + 6.25) < .2 && Math.abs(o.work - .5) < .03 && Math.abs(o.phase - .25) < .01 && Math.abs(o.speed - 30) < .01) } w.said.clear()
  let sent = 0; for (let i = 0; i < 1000; i++) { w.room.move(c, d.buffer.slice(0, n), w.now += 1) } sent = bin(a).reduce((k, m) => { let q = 0; const v = new DataView(m.buffer); for (let at = 0; at < m.length; at += 1 + sizeAt(v, at + 1)) q++; return k + q }, 0); assert.ok(sent < 70, `a phone that shouts is only half heard (${sent} of 1000)`); assert.ok(!w.room.riders.has(c), 'and then shown out')
})
test('a ride holds forty, and nobody can fill it alone', () => {
  const w = new World(); w.room.open({ code: 'BCDFG', maker: passOf(1) }, w.now); let n = 0; for (let i = 1; i <= 39; i++) if (w.join(i, { door: 'one house' }).id) n++; assert.equal(n, 30, 'thirty from one house'); for (let i = 40; i < 50; i++) assert.ok(w.join(i).id); assert.equal(w.room.riders.size, 40); assert.equal(w.join(60).bye, 'full')
  const [first] = w.room.riders.keys(); w.pass(2000); w.drop(first); const spare = w.join(61); assert.ok(spare.id, 'somebody who has dropped gives up their place when it is needed'); assert.equal(w.room.riders.size, 40); assert.equal(new Set([...w.room.riders.values()].map(x => x.name.toLowerCase())).size, 40, 'no two names the same')
  const text = JSON.stringify(w.told(spare.id, 'hi')[0]).length; assert.ok(text < 9000, 'the welcome is ' + text + ' letters')
})
test('names that aren\u2019t fit are changed, and nobody is kept out by one', () => {
  const w = new World(); w.room.open({ code: 'BCDFG', maker: passOf(1) }, w.now); const name = (n, t) => w.room.riders.get(w.join(n, { name: t }).id).name; assert.equal(name(1, 'Midnight Express'), 'Midnight Express'); assert.equal(name(2, 'midnight express'), 'midnight express 2'); for (const [i, bad] of ['fuckwit', 'call 07493 320105', '<b>hi</b>', 'a@b.com', '', null, 'x'.repeat(50), '\u{1f434}\u{1f434}', 'www.example.com', { a: 1 }, { toString: 1 }].entries()) assert.match(name(3 + i, bad), /^Rider \d+$/, JSON.stringify(bad)); assert.equal(name(20, '\u2019Appy  Days'), "'Appy Days")
})
test('the host can shut the gate, and show somebody out', () => {
  const { w, ids: [a, b, c] } = ride(3); w.say(b, 'out', c); assert.ok(w.room.riders.has(c), 'only the host'); w.say(a, 'out', c); assert.ok(!w.room.riders.has(c)); assert.deepEqual(w.shut.at(-1), [c, 'shut']); assert.equal(w.join(3).bye, 'shut', 'and they can\u2019t just walk back in'); w.say(a, 'set', { open: false }); assert.equal(w.join(9).bye, 'shut'); w.drop(b); assert.equal(w.join(2).id, b, 'somebody who was in can still come back'); w.say(a, 'set', { open: true, kind: 'show' }); assert.ok(w.join(9).id); assert.equal(w.r.kind, undefined)
})
test('calls come from the list, and not in a flood', () => { const { w, ids: [a, b] } = ride(2); w.say(b, 'say', WAVE); w.say(b, 'say', 0); assert.equal(w.told(a, 'say').length, 1); w.now += 1000; w.say(b, 'say', 0); assert.equal(w.told(a, 'say').length, 2); for (const bad of [99, -1, 1.5, 'hello', null, { toString: 1 }]) { w.now += 1000; w.say(b, 'say', bad) } assert.equal(w.told(a, 'say').length, 2) })
test('it can be put to sleep and woken at any moment', () => {
  for (const kind of ['tag', 'hide']) { const { w, ids } = ride(5); w.say(ids[0], 'play', kind); const see = () => JSON.stringify([w.r, [...w.room.riders.values()].map(x => [x.id, x.name, x.c, x.ready, x.went])]); for (let i = 0; w.room.on && i < 900; i++) { w.pass(500); const before = see(); w.make(); assert.equal(see(), before); if (i % 9 === 8) { const [on] = w.chasing, [x] = w.free; if (x) { for (const id of ids) w.put(id, id * 20, 0); w.put(on, 0, 0); w.put(x, 1, 0); w.say(on, 'got', x) } } } assert.equal(w.g.phase, 'over'); assert.ok(w.g.rows.length === 5) }
})
test('a ride that was going on when the games arrived carries on', () => { const { w, ids } = ride(2); const old = { code: 'BCDFG', kind: 'show', rounds: 3, open: true, maker: passOf(1), host: ids[0], phase: 'round', show: 2, round: 1, seed: 5, at: w.now - 9000, ends: w.now + 9000, next: 3, empty: 0, past: [], rows: null }; w.store.set('room', old); for (const id of ids) { const x = w.store.get('r' + id); w.store.set('r' + id, { id: x.id, pass: x.pass, name: x.name, look: x.look, since: x.since, in: true, lane: 0, ready: true, went: 0, heard: 5, log: 'c4000' }) } w.make(); assert.deepEqual([...w.room.riders.values()].map(x => x.c), [0, 1]); w.pass(5000); w.say(ids[0], 'play', 'tag'); assert.equal(w.g.kind, 'tag') })
test('any old rubbish', () => {
  let seed = 7; const { w, ids } = ride(4, () => (seed = Math.imul(seed ^ seed >>> 13, 3266489917) + 7 >>> 0) / 4294967296), rnd = n => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 >>> 0) % n, bits = ['got', 'say', 'me', 'bye', 'play', 'play', 'stop', 'start', 'set', 'out', 'hi', 0, null, [], {}, 'tag', 'hide', 'c', 1, 2, 3, 4, 5, 6, 1000, 5000, -1, 1.5, 'x'.repeat(500), { kind: 'show', rounds: 3 }, { look: 5, name: {} }, { ready: 1 }, [[[]]], true, { toString: 1, valueOf: 2 }, { look: { toString: 1 }, name: { toString: 1 } }, { open: { toString: 1 } }]; let games = 0
  for (let n = 0; n < 40000; n++) {
    const id = ids[rnd(4)]; w.now += rnd(400); if (!w.on.has(id)) { const i = ids.indexOf(id), r = w.join(rnd(3) ? 100 + n : i + 1); if (r.id) ids[i] = r.id; continue } if (rnd(90) === 0) { w.drop(id); continue }
    if (rnd(3) === 0) w.put(id, rnd(30), rnd(30), rnd(8)); else if (rnd(6) === 0) w.room.move(id, crypto.getRandomValues(new Uint8Array(rnd(40))).buffer, w.now); else if (rnd(9) === 0) w.say(w.r.host, 'play', rnd(2) ? 'tag' : 'hide'); else w.room.text(id, rnd(30) ? JSON.stringify(Array.from({ length: rnd(6) }, () => bits[rnd(bits.length)])) : '{"', w.now); w.room.tick(w.now); if (rnd(400) === 0) w.make()
    if (w.room.on) { const here = Object.keys(w.g.who); assert.ok(here.every(i => w.room.riders.has(+i))); if (w.now - w.room.looked < 1) assert.ok(w.chasing.length || here.length < 2) } else if (w.g) games = Math.max(games, w.g.n); assert.ok(w.room.due(w.now) > w.now)
  } assert.ok(games > 60, games + ' games'); assert.ok(w.r)
})
