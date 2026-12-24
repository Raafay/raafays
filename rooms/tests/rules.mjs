// Scores worked out by hand.   node rooms/tests/rules.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as E from '../engine.js'
import { judge, EMPTY, BONUS } from '../../social-games/tiles-rules.js'
const packs = JSON.parse(readFileSync(new URL('../../social-games/packs.json', import.meta.url)))
let now = 1e12
const ctx = () => ({now, rand: Math.random, packs, isWord: w => ['CAT', 'CATS', 'SO', 'AT'].includes(w)})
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
console.log('All the scores add up.')
