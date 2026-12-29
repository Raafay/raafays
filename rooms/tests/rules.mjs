// Scores worked out by hand.   node rooms/tests/rules.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as E from '../engine.js'
import { judge, EMPTY, BONUS } from '../../social-games/tiles-rules.js'
import { CATEGORIES } from '../../social-games/quiz-list.js'
import { FLOORS, HOUSE, lightsTake, roomsFor } from '../../social-games/alibi-rules.js'
import * as C from '../../social-games/chess-rules.js'
const packs = JSON.parse(readFileSync(new URL('../../social-games/packs.json', import.meta.url)))
const quiz = JSON.parse(readFileSync(new URL('../../social-games/quiz.json', import.meta.url)))
const alibi = JSON.parse(readFileSync(new URL('../../social-games/alibi.json', import.meta.url)))
let now = 1e12
const ctx = () => ({now, rand: Math.random, packs, quiz, alibi, isWord: w => ['CAT', 'CATS', 'SO', 'AT'].includes(w)})
const make = (game, names) => {
  const room = E.createRoom('TEST', game, now)
  const ps = names.map((name, i) => { const p = E.join(room, {token: String(i).padStart(32, '0'), name}, ctx()); p.on = true; return p })
  return [room, ps, (p, a, more = {}) => E.act(room, {player: p}, {a, s: room.stage, ...more}, ctx())]
}
const byName = (room, n) => room.players.find(p => p.name === n)

// Tiles. CAT through the middle: (3 + 1 + 1) x 2 = 10
const put = (word, i, step) => [...word].map((l, k) => ({l, i: i + k * step}))
let r = judge(EMPTY, put('CAT', 83, 1)); assert.equal(r.score, 10)
let board = [...EMPTY]; for (const t of put('CAT', 83, 1)) board[t.i] = t.l; board = board.join('')
// S on the end makes CATS (3+1+1, S sits on a plain square = 6) and SO going down, with the O tripled
assert.equal(BONUS[86], '.'); assert.equal(BONUS[99], '3')
r = judge(board, put('SO', 86, 13)); assert.deepEqual(r.words.map(w => [w.word, w.score]).sort(), [['CATS', 6], ['SO', 4]])
assert.equal(judge(board, [{l: 'S', i: 86, b: true}]).score, 5)                          // a blank scores nothing
assert.match(judge(EMPTY, put('CAT', 0, 1)).err, /middle/)
assert.match(judge(EMPTY, [{l: 'A', i: 84}]).err, /two letters/)
assert.match(judge(board, put('AT', 0, 1)).err, /Join/)
assert.match(judge(board, [{l: 'A', i: 87}, {l: 'T', i: 89}]).err, /gap/)
assert.match(judge(board, [{l: 'A', i: 86}, {l: 'T', i: 100}]).err, /straight/)
assert.match(judge(board, [{l: 'A', i: 84}]).err, /taken/)
assert.equal(judge(EMPTY, put('ABCDEFG', 82, 1)).all, true)
assert.ok(judge(board, [{l: 'S', i: 90}, {l: 'S', i: 91}]).err)                            // not touching anything
assert.ok(judge(EMPTY, [...put('CAT', 88, 1)]).err)                                        // words don't wrap round the edge

// Bluff: two people write the same lie, one person falls for it, one finds the truth
let [room, ps, go] = make('bluff', ['A', 'B', 'C', 'D']); go(ps[0], 'start')
go(ps[0], 'lie', {v: 'A  Tiny Hat!'}); go(ps[1], 'lie', {v: 'a tiny hat'}); go(ps[2], 'lie', {v: 'SHOUTING ANSWER'}); go(ps[3], 'lie', {v: 'mud'})
const o = t => room.g.options.find(x => t === true ? x.truth : x.text.toLowerCase().includes(t))
assert.equal(o('tiny').by.length, 2); assert.equal(o('shouting').text, 'Shouting answer')
assert.throws(() => go(ps[0], 'choose', {id: o('tiny').id}), /yours/)
go(ps[0], 'choose', {id: o(true).id}); go(ps[1], 'choose', {id: o('mud').id}); go(ps[2], 'choose', {id: o('tiny').id}); go(ps[3], 'choose', {id: o('tiny').id})
assert.deepEqual(ps.map(p => p.score), [2 + 2, 2, 0, 1])
// Every real answer and near-answer is refused as a lie; every decoy is allowed
for (const q of [...packs.words, ...packs.facts]) {
  room.g.list = [q, q]; room.g.n = -1; room.phase = 'reveal'; go(ps[0], 'next')
  assert.throws(() => go(ps[0], 'lie', {v: q.truth}), /Too close/, q.truth)
  assert.throws(() => go(ps[0], 'lie', {v: q.near[0] + ' thing'}), /Too close/, q.near[0])
  for (const d of q.decoys) go(ps[0], 'lie', {v: d})
}

// Sketch: 5, 4, then 3 for guessers; artist gets one more than the number who got it
;[room, ps, go] = make('sketch', ['A', 'B', 'C', 'D']); go(ps[0], 'start')
let artist = ps.find(p => p.id === room.g.who), fans = ps.filter(p => p !== artist)
go(artist, 'word', {v: room.g.choices[0]}); const word = room.g.word
assert.throws(() => go(fans[0], 'guess', {v: word.slice(0, -1) + (word.length > 4 ? '' : 'zz')}), word.length > 4 ? /close/ : /./)
for (const f of fans) go(f, 'guess', {v: ' ' + word.toUpperCase() + 's' })
assert.equal(room.phase, 'shown'); assert.deepEqual([artist, ...fans].map(p => p.score), [4, 5, 4, 3])

// Forehead: two people tapping together counts once
;[room, ps, go] = make('forehead', ['A', 'B', 'C']); go(ps[0], 'start')
const who = ps.find(p => p.id === room.g.who), [x, y] = ps.filter(p => p !== who); go(who, 'go'); now += 3100
go(x, 'got', {c: 0}); now += 400; go(y, 'got', {c: 1}); assert.equal(room.g.cards.filter(c => c.ok).length, 1)
now += 1500; go(y, 'got', {c: 1}); assert.equal(room.g.cards.filter(c => c.ok).length, 2)
now += 70000; E.tick(room, ctx()); assert.equal(who.score, 2); assert.equal(room.phase, 'turn')

// Everyone's Wi-Fi drops: the clock stops, then gives them time when they're back
;[room, ps, go] = make('tiles', ['A', 'B', 'C']); go(ps[0], 'start'); const turn = room.g.turn
for (const p of ps) { p.on = false; p.seen = now }
now += 600000; E.tick(room, ctx()); assert.equal(room.g.turn, turn); assert.equal(room.deadline, null)
ps[0].on = ps[1].on = ps[2].on = true; E.tick(room, ctx()); assert.equal(room.g.turn, turn); assert.ok(room.deadline >= now + 12000)
// Quiz: the list of names matches the questions, and every question is usable
assert.deepEqual(Object.keys(CATEGORIES), Object.keys(quiz))
const asked = new Set()
for (const [cat, levels] of Object.entries(quiz)) {
  assert.equal(levels.length, 3); assert.ok(levels[0].length > 8 && levels[1].length > 7 && levels[2].length > 5, cat + ' is short of questions')
  for (const card of levels.flat()) {
    assert.equal(card.length, 5, card[0]); assert.equal(new Set(card.slice(1).map(x => x.toLowerCase())).size, 4, card[0])
    assert.ok(card.every(x => x === x.trim() && x) && card[0].endsWith('?') && card[0].length <= 95 && card.slice(1).every(x => x.length <= 34), card[0])
    assert.ok(!asked.has(card[0].toLowerCase()), 'asked twice: ' + card[0]); asked.add(card[0].toLowerCase())
  }
}
// One person can play alone, but the other games still need three
;[room, ps, go] = make('quiz', ['A']); go(ps[0], 'opt', {k: 'rounds', v: 5}); go(ps[0], 'start'); assert.equal(room.phase, 'ask')
{ const [r2, p2, go2] = make('bluff', ['A', 'B']); assert.throws(() => go2(p2[0], 'start'), /at least 3/) }
// A right answer is worth 100 at the first moment, 50 at the last and nothing if it's wrong
;[room, ps, go] = make('quiz', ['A', 'B', 'C', 'D'])
go(ps[0], 'opt', {k: 'rounds', v: 5}); go(ps[0], 'opt', {k: 'secs', v: 10})
go(ps[0], 'opt', {k: 'cats', v: 'potter', on: true}); go(ps[0], 'opt', {k: 'cats', v: 'food', on: true}); go(ps[0], 'opt', {k: 'cats', v: 'food', on: true})
assert.deepEqual(room.opts.quiz.cats, ['potter', 'food'])
assert.throws(() => go(ps[1], 'opt', {k: 'cats', v: 'food', on: false}), /host/)
go(ps[0], 'opt', {k: 'cats', v: 'food', on: false}); assert.deepEqual(room.opts.quiz.cats, ['potter'])
go(ps[0], 'start'); assert.ok(room.g.list.length === 5 && room.g.list.every(q => q.cat === 'potter' && q.a[q.right] === quiz.potter.flat().find(c => c[0] === q.q)[1]))
const right = () => room.g.list[room.g.n].right, opens = () => room.deadline - 10000
assert.ok(opens() - now >= 2500 && opens() - now <= 6000)
now = opens(); go(ps[0], 'answer', {v: right()}); go(ps[0], 'answer', {v: (right() + 1) % 4})     // only the first tap counts
now += 5000; go(ps[1], 'answer', {v: right()}); go(ps[2], 'answer', {v: (right() + 1) % 4})
for (const p of ps) assert.ok(!('right' in E.view(room, p, ctx()).g) && !('picked' in E.view(room, p, ctx()).g))
assert.throws(() => go(ps[3], 'answer', {v: 4}), /four/); assert.throws(() => go(ps[3], 'answer', {}), /four/)
now += 4999; go(ps[3], 'answer', {v: right()})
assert.equal(room.phase, 'reveal'); assert.deepEqual(ps.map(p => p.score), [100, 75, 0, 50])
let v = E.view(room, ps[1], ctx()).g; assert.equal(v.right, right()); assert.deepEqual(v.first, {id: ps[0].id, secs: 0}); assert.equal(v.picked.flat().length, 4)
// Nobody answers: the clock ends it, and nothing is scored
go(ps[0], 'next'); now = room.deadline; E.tick(room, ctx()); assert.equal(room.phase, 'reveal'); assert.deepEqual(room.g.gain, {}); assert.equal(E.view(room, null, ctx()).g.first, undefined)
// The last question is worth double, then the winner is shown with how many each got right
for (let i = 0; i < 3; i++) { go(ps[0], 'next'); if (i < 2) { go(ps[0], 'skip'); assert.equal(room.phase, 'reveal') } }
assert.equal(E.view(room, null, ctx()).g.double, true); now = opens(); for (const p of ps) go(p, 'answer', {v: right()})
assert.deepEqual(ps.map(p => p.score), [300, 275, 200, 250]); go(ps[0], 'next'); assert.equal(room.phase, 'final')
v = E.view(room, null, ctx()).g; assert.deepEqual(ps.map(p => v.hits[p.id]), [2, 2, 1, 2]); assert.equal(v.of, 5)
// Four games in a row never repeat a question, and get harder as they go
const levelOf = q => quiz[q.cat].findIndex(l => l.some(c => c[0] === q.q)), seen = new Set()
for (let i = 0; i < 4; i++) {
  [room.phase, room.opts.quiz.rounds] = ['final', 10]; go(ps[0], 'start')
  assert.deepEqual(room.g.list.map(levelOf), [0, 0, 0, 0, 1, 1, 1, 1, 2, 2])
  for (const q of room.g.list) { assert.ok(!seen.has(q.q), 'repeated: ' + q.q); seen.add(q.q) }
}
// The longest game from one category never repeats itself, even when the pile runs out part way
for (const cat of Object.keys(quiz)) for (let i = 0; i < 6; i++) { room.phase = 'final'; room.opts.quiz = {cats: [cat], rounds: 20, secs: 10}; go(ps[0], 'start'); assert.equal(new Set(room.g.list.map(q => q.q)).size, 20, cat) }
// Everything: ten questions come from ten different categories. A category that has gone is skipped
room.phase = 'final'; room.opts.quiz = {cats: [], rounds: 10, secs: 10}; go(ps[0], 'start'); assert.equal(new Set(room.g.list.map(q => q.cat)).size, 10)
room.phase = 'final'; room.opts.quiz.cats = ['constructor', 'gone', 'food']; go(ps[0], 'start'); assert.ok(room.g.list.every(q => q.cat === 'food'))
room.phase = 'final'; room.opts.quiz.cats = ['gone']; go(ps[0], 'start'); assert.equal(room.g.list.length, 10)
// The right answer turns up in every position about equally often
{ const spots = [0, 0, 0, 0]; for (let i = 0; i < 400; i++) { room.phase = 'final'; room.opts.quiz.cats = []; go(ps[0], 'start'); for (const q of room.g.list) spots[q.right]++ }; assert.ok(spots.every(n => n > 850 && n < 1150), spots.join()) }
// A room opened before the quiz existed can still switch to it
;[room, ps, go] = make('bluff', ['A', 'B', 'C']); delete room.opts.quiz; go(ps[0], 'game', {v: 'quiz'}); assert.deepEqual(E.view(room, ps[0], ctx()).opts.cats, []); go(ps[0], 'start'); assert.equal(room.phase, 'ask')
// Coming late: you can answer straight away. Leaving: nobody waits for you
const late = E.join(room, {token: 'f'.repeat(32), name: 'Late'}, ctx()); late.on = true; now = room.deadline - 9000
for (const p of ps) go(p, 'answer', {v: right()}); assert.equal(room.phase, 'ask'); E.act(room, {player: late}, {a: 'leave'}, ctx()); assert.equal(room.phase, 'reveal')
// The questions fail to load: it says so, and the room is fine
;[room, ps, go] = make('quiz', ['A', 'B']); assert.throws(() => E.act(room, {player: ps[0]}, {a: 'start', s: room.stage}, {...ctx(), quiz: null}), /didn’t load/); assert.equal(room.phase, 'lobby'); go(ps[0], 'start')
// Playing alone, the phone sleeps in the middle: the clock waits, and there's time to answer after
;[room, ps, go] = make('quiz', ['A']); go(ps[0], 'start'); now = room.deadline - 9000; ps[0].on = false; ps[0].seen = now
now += 500000; E.tick(room, ctx()); assert.equal(room.phase, 'ask'); assert.equal(room.deadline, null); ps[0].on = true; E.tick(room, ctx())
assert.ok(room.deadline >= now + 9000); go(ps[0], 'answer', {v: right()}); assert.ok(ps[0].score >= 75 && ps[0].score <= 100)

// Alibi: every line makes sense for every victim, and there are enough of them for the biggest game
{
  const used = new Set()
  for (const t of [...alibi.stories.flat(), ...alibi.motives, ...alibi.rubbish, ...alibi.cases.flatMap(c => [c.who, c.how])]) {
    assert.ok(t === t.trim() && t && !/['"—–]/.test(t) && !used.has(t.toLowerCase()), t); used.add(t.toLowerCase())
  }
  for (const t of alibi.motives) assert.ok(!t.replace(/\{(he|him|his)\}/g, '').match(/[{}]|\b(he|him|his|she|her|they|their|my)\b/i), t)
  for (const c of alibi.cases) assert.ok(c.he && c.him && c.his && c.look)
  assert.ok(alibi.stories.length >= 22 && alibi.motives.length >= 24 && alibi.rubbish.length >= 15)
  assert.equal(new Set(Object.values(HOUSE).flat()).size, 18)
}
// Each innocent person has exactly one proof in the house, the killer has none, and the three blackouts are even
for (let n = 3; n <= 11; n++) for (let i = 0; i < 60; i++) {
  ;[room, ps, go] = make('alibi', Array.from({length: n}, (_, k) => 'P' + k)); go(ps[0], 'start')
  const g = room.g, all = g.house.flatMap(h => h.rooms), proofs = all.filter(r => r.real.ok), size = roomsFor(n)
  assert.ok(size <= n && all.length === size * 3 && all.every(r => r.real && r.real.t))
  assert.deepEqual(proofs.map(r => r.real.who).sort(), ps.map(p => p.id).filter(id => id !== g.killer).sort())
  for (const r of proofs) assert.equal(r.real.t, g.story[r.real.who][1])
  const each = g.house.map(h => h.rooms.filter(r => r.real.ok).length); assert.ok(Math.max(...each) - Math.min(...each) <= 1, each.join())
  assert.equal(new Set(all.map(r => r.real.t)).size, all.length); assert.ok(!all.some(r => /[{}]/.test(r.real.t)))
  assert.ok(all.some(r => r.real.ok === false) && all.some(r => !('ok' in r.real))); assert.deepEqual(g.house.map(h => h.floor), FLOORS)
}
// A whole case with five people, worked out by hand
;[room, ps, go] = make('alibi', ['A', 'B', 'C', 'D', 'E']); go(ps[0], 'start')
let see = p => E.view(room, p, ctx()).g, dead = ps.find(p => p.id === room.g.killer), [w, x2, y2, z] = ps.filter(p => p !== dead)
assert.equal(room.phase, 'brief'); assert.deepEqual(ps.map(p => see(p).iDidIt), ps.map(p => p === dead)); assert.equal(see(null).iDidIt, undefined)
for (const p of ps) go(p, 'read'); assert.equal(room.phase, 'search'); assert.equal(see(null).rooms.length, 4)
room.g.house[0].rooms[0].real = {ok: true, who: w.id, t: room.g.story[w.id][1]}; room.g.house[0].rooms[1].real = {t: 'Half a sandwich'}
go(w, 'go', {v: 2}); go(w, 'go', {v: 0}); go(dead, 'go', {v: 0}); go(x2, 'go', {v: 0}); go(y2, 'go', {v: 1})   // you can change your mind until everyone's in
assert.deepEqual(see(null).rooms.map(r => r.eyes), [3, 1, 0, 0]); assert.ok(!JSON.stringify(see(null).rooms).includes(w.id)); assert.equal(see(y2).at, 1); assert.equal(see(y2).found, undefined)
assert.throws(() => go(z, 'go', {v: 4}), /one of the rooms/); assert.throws(() => go(z, 'go', {v: '1'}), /one of the rooms/)
now += 25001; E.tick(room, ctx()); assert.equal(room.phase, 'find')                                               // z never chose, so they're in the hall
assert.equal(see(z).found, undefined); assert.throws(() => go(z, 'keep'), /hall/); assert.equal(see(null).found, undefined)
assert.deepEqual(see(x2).found, room.g.house[0].rooms[0].real); assert.deepEqual(see(x2).with.sort(), [w.id, dead.id].sort()); assert.deepEqual(see(null).done, [])
assert.throws(() => go(dead, 'swap', {k: 'proof', id: w.id}), /what you found/); assert.throws(() => go(dead, 'swap', {k: 'proof'}), /person/); assert.throws(() => go(dead, 'swap', {k: 'x', id: w.id}), /leave instead/)
assert.throws(() => go(y2, 'swap', {k: 'rubbish'}), /what you found/)
go(dead, 'swap', {k: 'motive', id: w.id}); const planted = see(dead).chose.out; assert.equal(planted.ok, false); assert.equal(planted.who, w.id)
assert.equal(see(w).chose, undefined); assert.ok(!JSON.stringify([see(w), see(x2), see(null)]).includes(planted.t))                                    // nobody sees it happen
go(dead, 'keep'); assert.deepEqual(see(dead).chose.out, planted); go(w, 'keep'); go(y2, 'swap', {k: 'proof', id: y2.id}); go(x2, 'swap', {k: 'rubbish'})
assert.equal(room.phase, 'talk'); let lit = see(null).log[0].rooms
assert.equal(lit[0].out.t, room.g.house[0].rooms[0].swaps[1].out.t); assert.ok(!('ok' in lit[0].out))                                                 // the last one to touch it wins
assert.deepEqual(lit[1].out, {ok: true, who: y2.id, t: room.g.story[y2.id][1]}); assert.deepEqual(lit[2], {id: lit[2].id, who: [], out: undefined}); assert.deepEqual(lit[1].who, [y2.id])
assert.equal(room.deadline - now, (lightsTake(2) + 75) * 1000)
assert.deepEqual(see(w).saw.map(s => [s.k, s.off, s.real.who, s.mine]), [[0, true, w.id, undefined]]); assert.deepEqual(see(dead).saw[0].mine, planted); assert.deepEqual(see(z).saw, [])
assert.ok(!JSON.stringify(see(null)).includes('"real"') && !JSON.stringify(see(null)).includes('swaps'))
assert.throws(() => go(ps[1], 'next'), /host/); go(ps[0], 'next'); assert.equal(room.phase, 'search'); assert.equal(room.g.k, 1); assert.equal(see(w).at, undefined)
// Second blackout: nobody goes anywhere. Third: one room each
now += 25001; E.tick(room, ctx()); assert.equal(room.phase, 'talk'); assert.equal(see(null).log.length, 2); assert.equal(room.deadline - now, 75000); go(ps[0], 'next')
ps.forEach((p, i) => go(p, 'go', {v: i % 4})); assert.equal(room.phase, 'find'); for (const p of ps) go(p, 'keep'); assert.equal(room.phase, 'talk'); go(ps[0], 'next'); assert.equal(room.phase, 'vote')
// Three of them get it right. x2 had a vote against them, so misses the extra point for looking innocent
assert.throws(() => go(w, 'cast', {id: w.id}), /somebody else/); assert.throws(() => go(w, 'cast', {id: '__proto__'}), /somebody else/)
go(w, 'cast', {id: dead.id}); go(x2, 'cast', {id: dead.id}); go(y2, 'cast', {id: dead.id}); go(z, 'cast', {id: x2.id}); assert.ok(!('votes' in see(null)) && !('killer' in see(w))); go(dead, 'cast', {id: x2.id})
assert.equal(room.phase, 'result'); assert.equal(room.g.win, 'group'); assert.deepEqual([w, x2, y2, z, dead].map(p => p.score), [3, 2, 3, 2, 0])
let end = see(null); assert.equal(end.killer, dead.id); assert.equal(end.accused, dead.id); assert.equal(end.lies.length, 3); assert.deepEqual(end.lies.map(l => l.by), [dead.id, x2.id, y2.id]); assert.deepEqual(end.lies[1].was, end.lies[0].was); assert.deepEqual(end.lies.map(l => l.then), [x2.id, undefined, undefined])
assert.ok(end.missed.every(m => m.who !== dead.id) && end.missed.length === room.g.house[1].rooms.filter(r => r.real.ok).length + room.g.house[0].rooms.slice(2).filter(r => r.real.ok).length + room.g.house[2].rooms.filter(r => r.real.ok && !r.who.length).length)
// A tie lets the killer go. They keep their three points, and one more because nobody voted for them
const quick = votes => { go(ps[0], room.phase === 'result' ? 'next' : 'start'); while (room.phase !== 'vote') go(ps[0], 'skip'); dead = ps.find(p => p.id === room.g.killer); [w, x2, y2, z] = ps.filter(p => p !== dead); for (const p of ps) p.score = 0; votes() }
quick(() => { go(w, 'cast', {id: x2.id}); go(x2, 'cast', {id: w.id}); go(y2, 'cast', {id: x2.id}); go(z, 'cast', {id: w.id}); go(dead, 'cast', {id: y2.id}) })
assert.equal(room.g.n, 2); assert.equal(room.g.accused, null); assert.equal(room.g.win, 'killer'); assert.deepEqual([w, x2, y2, z, dead].map(p => p.score), [0, 0, 0, 1, 4])
quick(() => { go(w, 'cast', {id: x2.id}); go(y2, 'cast', {id: x2.id}); go(x2, 'cast', {id: dead.id}); now += 76000; E.tick(room, ctx()) })    // two never vote
assert.equal(room.g.accused, x2.id); assert.equal(room.g.win, 'killer'); assert.deepEqual([w, x2, y2, z, dead].map(p => p.score), [1, 0, 1, 1, 3])
quick(() => { now += 76000; E.tick(room, ctx()) }); assert.deepEqual(room.g.gain, {[dead.id]: 3})                                                    // nobody votes at all
// Leaving. The killer going ends it, anyone else doesn't until there are too few
go(ps[0], 'next'); for (const p of ps) go(p, 'read'); dead = ps.find(p => p.id === room.g.killer); let rest = ps.filter(p => p !== dead)
const lateOne = E.join(room, {token: 'e'.repeat(32), name: 'Late'}, ctx()); lateOne.on = true; assert.equal(see(lateOne).watching, true); assert.equal(see(lateOne).iDidIt, undefined); assert.throws(() => go(lateOne, 'go', {v: 0}), /next case/)
rest.slice(1).forEach(p => go(p, 'go', {v: 0})); go(dead, 'go', {v: 0}); assert.equal(room.phase, 'search'); go(rest[0], 'leave'); assert.equal(room.phase, 'find')           // nobody waits for them
room.g.house[0].rooms[0].real = {t: 'Half a sandwich'}; go(rest[1], 'swap', {k: 'proof', id: rest[1].id}); assert.throws(() => go(rest[2], 'swap', {k: 'proof', id: rest[0].id}), /person/)
go(rest[1], 'leave'); assert.equal(room.phase, 'find'); go(rest[2], 'leave'); assert.equal(room.phase, 'lobby'); assert.match(room.note, /closed/)
;[room, ps, go] = make('alibi', ['A', 'B', 'C', 'D', 'E']); go(ps[0], 'start'); dead = ps.find(p => p.id === room.g.killer); go(dead, 'leave'); assert.equal(room.phase, 'lobby'); assert.match(room.note, /they were the killer/)
// The case fails to load: it says so, and the room is fine. A room from before this game existed can switch to it
;[room, ps, go] = make('bluff', ['A', 'B', 'C']); delete room.opts.alibi; go(ps[0], 'game', {v: 'alibi'}); assert.throws(() => E.act(room, {player: ps[0]}, {a: 'start', s: room.stage}, {...ctx(), alibi: null}), /didn’t load/); assert.equal(room.phase, 'lobby')
go(ps[0], 'opt', {k: 'talk', v: 120}); assert.throws(() => go(ps[0], 'opt', {k: 'talk', v: 5}), /isn’t available/); go(ps[0], 'start'); assert.equal(room.phase, 'brief')
// No victim twice in a row, and everyone gets a turn at being the killer
{ const seen = [], did = {}; for (let i = 0; i < 300; i++) { room.phase = 'result'; go(ps[0], 'next'); seen.push(room.g.victim.who); did[room.g.killer] = (did[room.g.killer] || 0) + 1 }
  assert.equal(new Set(seen.slice(0, 10)).size, 10); assert.ok(Object.keys(did).length === 3 && Object.values(did).every(n => n > 65), JSON.stringify(did)) }
// Spy was taken off. A room caught in the middle of it goes back to choosing a game, with everyone still in it
assert.deepEqual(E.GAME_IDS, ['alibi', 'quiz', 'bluff', 'forehead', 'tiles', 'sketch', 'chess']); assert.deepEqual(Object.keys(E.OPTIONS), E.GAME_IDS)
;[room, ps, go] = make('spy', ['A', 'B', 'C']); assert.equal(room.game, 'quiz')                                       // an old page asking for it gets a room anyway
for (const phase of ['lobby', 'talk', 'vote', 'last', 'result']) {
  Object.assign(room, {game: 'spy', phase, deadline: now - 1, span: 60000, g: {round: 1, in: ps.map(p => p.id), spy: ps[1].id, place: 'Airport', votes: {}}}); room.opts.spy = {mins: 6}
  const was = room.stage; E.mend(room, now); assert.equal(room.phase, 'lobby'); assert.ok(room.stage > was); assert.match(room.note, /taken off/); assert.equal(room.players.length, 3)
  E.tick(room, ctx()); for (const p of [null, ...ps]) { const s = E.view(room, p, ctx()); assert.equal(s.game, 'quiz'); assert.deepEqual(s.g, {}); assert.ok(s.opts) }
  assert.throws(() => go(ps[0], 'game', {v: 'spy'}), /isn’t here/); go(ps[0], 'game', {v: 'alibi'}); assert.equal(room.note, ''); go(ps[0], 'start'); assert.equal(room.phase, 'brief')
}
// Every other room is left exactly as it was
for (const id of E.GAME_IDS) { [room, ps, go] = make(id, ['A', 'B', 'C']); go(ps[0], 'start'); const was = JSON.stringify(room); E.mend(room, now); assert.equal(JSON.stringify(room), was, id) }

// ---------- Chess ----------
// How many positions can be reached in so many moves, against the published answers
const read = fen => { const [b, t, c, e] = fen.split(' '); return {b: b.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(n)), t, c: c.replace('-', ''), e: e === '-' ? null : 'abcdefgh'.indexOf(e[0]) + (8 - e[1]) * 8, h: 0} }
const count = (pos, d) => { const all = C.moves(pos); return d === 1 ? all.length : all.reduce((n, m) => n + count(C.play(pos, m), d - 1), 0) }
assert.equal(count(C.START, 3), 8902)
assert.equal(count(read('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 2), 2039)
assert.equal(count(read('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 4), 43238)
assert.equal(count(read('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), 3), 9467)
assert.equal(count(read('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -'), 2), 1486)
const at = name => 'abcdefgh'.indexOf(name[0]) + (8 - name[1]) * 8
const seat = v => ps.find(p => room.g[v][0] === p.id), moveTo = text => { for (const x of text.split(' ')) { const mover = ps.find(p => p.id === room.g[room.g.pos.t][0]); go(mover, 'move', {f: at(x), t: at(x.slice(2)), p: x[4]}) } }
// Two of you: it starts straight away. Fool's mate
;[room, ps, go] = make('chess', ['A', 'B']); assert.throws(() => { const [r1, p1, g1] = make('chess', ['A']); g1(p1[0], 'start') }, /at least 2/)
go(ps[0], 'start'); assert.equal(room.phase, 'turn'); assert.equal(room.deadline - now, 600000); let [w1, b1] = [seat('w'), seat('b')]
assert.throws(() => go(b1, 'move', {f: at('e7'), t: at('e5')}), /not your turn/); assert.throws(() => go(w1, 'move', {f: at('e2'), t: at('e5')}), /can’t go there/); assert.throws(() => go(w1, 'move', {f: at('e7'), t: at('e5')}), /can’t go there/); assert.throws(() => go(w1, 'move', {}), /can’t go there/)
now += 10000; moveTo('f2f3'); assert.equal(room.g.left.w, 590000); assert.equal(room.deadline - now, 600000); now += 4000; moveTo('e7e5'); assert.equal(room.deadline - now, 590000); assert.equal(E.view(room, w1, ctx()).g.left.b, 596000)
moveTo('g2g4 d8h4'); assert.equal(room.phase, 'result'); assert.deepEqual(room.g.over, {win: 'b', why: 'mate'}); assert.deepEqual([w1.score, b1.score], [0, 1]); assert.equal(room.g.moves.join(' '), 'f3 e5 g4 Qh4#'); assert.equal(room.deadline, null)
// Next game: you swap colours
go(ps[0], 'next'); assert.equal(room.phase, 'turn'); assert.equal(seat('w'), b1); assert.equal(seat('b'), w1); assert.equal(room.g.n, 2); assert.equal(room.g.pos.b, C.START.b)
// Draw offers: one per move, moving on turns it down, both agreeing ends it
go(b1, 'draw'); assert.throws(() => go(b1, 'draw'), /already asked/); assert.equal(room.g.offer, 'w'); go(w1, 'nodraw'); assert.equal(room.g.offer, null)
moveTo('e2e4'); go(b1, 'draw'); moveTo('e7e5'); assert.equal(room.g.offer, null); go(w1, 'draw'); moveTo('g1f3'); assert.equal(room.g.offer, null)
go(b1, 'draw'); go(w1, 'draw'); assert.deepEqual(room.g.over, {win: null, why: 'agreed'}); assert.deepEqual([w1.score, b1.score], [0, 1])
go(ps[0], 'next'); assert.equal(seat('w'), w1); go(w1, 'resign'); assert.deepEqual(room.g.over, {win: 'b', why: 'resign'}); assert.equal(b1.score, 2)
// Repeating yourself three times
go(ps[0], 'next'); moveTo('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1'); assert.equal(room.phase, 'turn'); moveTo('f6g8'); assert.deepEqual(room.g.over, {win: null, why: 'repeat'})
// The clock. Running out loses, unless the other side only has a king
go(ps[0], 'next'); moveTo('e2e4'); now += 600001; E.tick(room, ctx()); assert.deepEqual(room.g.over, {win: 'w', why: 'time'}); assert.equal(E.view(room, w1, ctx()).g.left.b, 0)
go(ps[0], 'next'); room.g.pos = read('k7/8/8/8/8/8/8/KQ6 w - -'); now += 600001; E.tick(room, ctx()); assert.deepEqual(room.g.over, {win: null, why: 'time'})
// Turning into something: you have to say what, and only what's allowed
go(ps[0], 'next'); room.g.pos = read('7k/P7/8/8/8/8/8/K7 w - -'); let q1 = seat('w'); assert.throws(() => go(q1, 'move', {f: at('a7'), t: at('a8')}), /can’t/); assert.throws(() => go(q1, 'move', {f: at('a7'), t: at('a8'), p: 'k'}), /can’t/)
go(q1, 'move', {f: at('a7'), t: at('a8'), p: 'n'}); assert.equal(room.g.pos.b[0], 'N'); assert.deepEqual(room.g.over, {win: null, why: 'bare'})
// En passant and castling are told apart from ordinary moves
go(ps[0], 'next'); moveTo('e2e4 a7a6 e4e5 d7d5 e5d6'); assert.equal(room.g.last.took, 'p'); assert.equal(room.g.moves.at(-1), 'exd6'); assert.equal(room.g.pos.b[at('d5')], '.'); moveTo('a6a5 g1f3 a5a4 f1e2 a4a3 e1g1'); assert.equal(room.g.last.castled, true); assert.equal(room.g.pos.b.slice(60), '.RK.')
// Everybody's phone drops: the clock stands still, and comes back where it was
{ const was = room.deadline - now; for (const p of ps) { p.on = false; p.seen = now } now += 16000; E.tick(room, ctx()); assert.equal(room.deadline, null); const held = room.frozen; assert.equal(held, was - 16000); now += 3e6; E.tick(room, ctx()); for (const p of ps) p.on = true; E.tick(room, ctx()); assert.equal(room.deadline - now, held) }
// One phone gone a whole minute: the other can take the win, not before
{ const mover = seat(room.g.pos.t), waiting = ps.find(p => p !== mover); mover.on = false; mover.seen = now; now += 30000; assert.throws(() => go(waiting, 'claim'), /still here/); assert.throws(() => go(waiting, 'claim'), /still here/); assert.ok(E.wake(room, ctx()) <= mover.seen + 60050); now += 30051
  assert.equal(E.view(room, waiting, ctx()).g.gone, room.g.pos.t); go(waiting, 'claim'); assert.equal(room.g.over.why, 'gone'); mover.on = true }
// Three or more: you find your own seat, the winner stays on with the other colour, and scores carry over
;[room, ps, go] = make('chess', ['A', 'B', 'C', 'D']); go(ps[0], 'opt', {k: 'mins', v: 0}); go(ps[0], 'start'); assert.equal(room.phase, 'sit'); go(ps[2], 'sit', {v: 'w'}); assert.throws(() => go(ps[1], 'sit', {v: 'w'}), /just sat/); go(ps[2], 'sit', {v: null}); go(ps[1], 'sit', {v: 'w'}); assert.throws(() => go(ps[1], 'sit', {v: 'x'}), /white or black/)
assert.throws(() => go(ps[0], 'go'), /Only the host/); go(ps[3], 'sit', {v: 'b'}); assert.equal(room.phase, 'turn'); assert.equal(room.deadline, null); assert.equal(E.view(room, ps[0], ctx()).g.left, null); assert.throws(() => go(ps[0], 'resign'), /watching/)
go(ps[1], 'resign'); go(ps[0], 'next'); assert.equal(room.phase, 'sit'); assert.deepEqual([room.g.w, room.g.b], [[ps[3].id], []]); ps[3].on = false; ps[3].seen = now; now += 15100; E.tick(room, ctx()); assert.deepEqual(room.g.w, []); ps[3].on = true
go(ps[3], 'sit', {v: 'w'}); go(ps[0], 'sit', {v: 'b'}); go(ps[0], 'leave'); assert.deepEqual(room.g.over, {win: 'w', why: 'left'}); assert.equal(ps[3].score, 2); assert.equal(E.view(room, ps[1], ctx()).g.cast[ps[0].id].name, 'A')
// Teams take turns to move, somebody late joins the smaller side, and a phone that's dropped off is passed over
;[room, ps, go] = make('chess', ['A', 'B', 'C', 'D', 'E']); go(ps[0], 'opt', {k: 'sides', v: 'teams'}); go(ps[0], 'start'); assert.equal(room.phase, 'sit'); assert.deepEqual([room.g.w.length, room.g.b.length], [3, 2])
{ const f = E.join(room, {token: 'f'.repeat(32), name: 'F'}, ctx()); f.on = true; ps.push(f); assert.equal(room.g.b.length, 3); assert.throws(() => go(ps[1], 'go'), /host/); go(ps[0], 'go'); assert.equal(room.phase, 'turn')
  const [a, b, c] = room.g.w.map(id => ps.find(p => p.id === id)); assert.throws(() => go(b, 'move', {f: at('e2'), t: at('e4')}), /on your team/); moveTo('e2e4 e7e5'); assert.equal(room.g.w[0], b.id); moveTo('g1f3 b8c6'); assert.equal(room.g.w[0], c.id)
  c.on = false; c.seen = now; now += 15100; E.tick(room, ctx()); assert.equal(room.g.w[0], a.id); moveTo('f1c4 f8c5'); assert.equal(room.g.w[0], b.id); go(b, 'leave'); assert.equal(room.g.w[0], a.id, 'the next one here'); const blacks = room.g.b.map(id => ps.find(p => p.id === id))
  c.on = true; go(a, 'resign'); assert.deepEqual(blacks.map(p => p.score), [1, 1, 1]); go(E.hostOf(room, now) === a.id ? a : ps.find(p => p.id === E.hostOf(room, now)), 'next'); assert.equal(room.phase, 'sit'); assert.deepEqual([...room.g.w].sort(), blacks.map(p => p.id).sort()) }
// Down to one person: back to the lobby
;[room, ps, go] = make('chess', ['A', 'B']); go(ps[0], 'start'); go(ps[1], 'leave'); assert.equal(room.phase, 'lobby'); assert.match(room.note, /B left/)
console.log('All the scores add up.')
