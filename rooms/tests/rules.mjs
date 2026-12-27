// Scores worked out by hand.   node rooms/tests/rules.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as E from '../engine.js'
import { judge, EMPTY, BONUS } from '../../social-games/tiles-rules.js'
import { CATEGORIES } from '../../social-games/quiz-list.js'
const packs = JSON.parse(readFileSync(new URL('../../social-games/packs.json', import.meta.url)))
const quiz = JSON.parse(readFileSync(new URL('../../social-games/quiz.json', import.meta.url)))
let now = 1e12
const ctx = () => ({now, rand: Math.random, packs, quiz, isWord: w => ['CAT', 'CATS', 'SO', 'AT'].includes(w)})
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

// Spy: voters who were right get 2, everyone else in the group 1
let [room, ps, go] = make('spy', ['A', 'B', 'C', 'D']); go(ps[0], 'start')
let spy = ps.find(p => p.id === room.g.spy), crew = ps.filter(p => p !== spy)
go(crew[0], 'vote'); go(crew[0], 'cast', {id: spy.id}); go(crew[1], 'cast', {id: spy.id}); go(crew[2], 'cast', {id: crew[0].id}); go(spy, 'cast', {id: crew[1].id})
assert.equal(room.phase, 'last'); now += 31000; E.tick(room, ctx()); assert.equal(room.g.win, 'group')
assert.deepEqual([spy, ...crew].map(p => p.score), [0, 2, 2, 1])
// A tie lets the spy off
go(ps[0], 'next'); spy = ps.find(p => p.id === room.g.spy); crew = ps.filter(p => p !== spy)
go(crew[0], 'vote'); go(crew[0], 'cast', {id: spy.id}); go(crew[1], 'cast', {id: spy.id}); go(crew[2], 'cast', {id: crew[0].id}); go(spy, 'cast', {id: crew[0].id})
assert.equal(room.g.how, 'split'); assert.equal(room.g.win, 'spy')

// Bluff: two people write the same lie, one person falls for it, one finds the truth
;[room, ps, go] = make('bluff', ['A', 'B', 'C', 'D']); go(ps[0], 'start')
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
{ const [r2, p2, go2] = make('spy', ['A', 'B']); assert.throws(() => go2(p2[0], 'start'), /at least 3/) }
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
;[room, ps, go] = make('spy', ['A', 'B', 'C']); delete room.opts.quiz; go(ps[0], 'game', {v: 'quiz'}); assert.deepEqual(E.view(room, ps[0], ctx()).opts.cats, []); go(ps[0], 'start'); assert.equal(room.phase, 'ask')
// Coming late: you can answer straight away. Leaving: nobody waits for you
const late = E.join(room, {token: 'f'.repeat(32), name: 'Late'}, ctx()); late.on = true; now = room.deadline - 9000
for (const p of ps) go(p, 'answer', {v: right()}); assert.equal(room.phase, 'ask'); E.act(room, {player: late}, {a: 'leave'}, ctx()); assert.equal(room.phase, 'reveal')
// The questions fail to load: it says so, and the room is fine
;[room, ps, go] = make('quiz', ['A', 'B']); assert.throws(() => E.act(room, {player: ps[0]}, {a: 'start', s: room.stage}, {...ctx(), quiz: null}), /didn’t load/); assert.equal(room.phase, 'lobby'); go(ps[0], 'start')
// Playing alone, the phone sleeps in the middle: the clock waits, and there's time to answer after
;[room, ps, go] = make('quiz', ['A']); go(ps[0], 'start'); now = room.deadline - 9000; ps[0].on = false; ps[0].seen = now
now += 500000; E.tick(room, ctx()); assert.equal(room.phase, 'ask'); assert.equal(room.deadline, null); ps[0].on = true; E.tick(room, ctx())
assert.ok(room.deadline >= now + 9000); go(ps[0], 'answer', {v: right()}); assert.ok(ps[0].score >= 75 && ps[0].score <= 100)
console.log('All the scores add up.')
