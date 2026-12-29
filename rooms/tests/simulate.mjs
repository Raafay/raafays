// Plays thousands of random games with badly behaved players.
//   node rooms/tests/simulate.mjs [games]
import { readFileSync } from 'node:fs'
import * as E from '../engine.js'
import { judge, bag, EMPTY, VALUE, BONUS, SIZE, CENTRE } from '../../social-games/tiles-rules.js'
import * as C from '../../social-games/chess-rules.js'

const root = new URL('../../social-games/', import.meta.url)
const packs = JSON.parse(readFileSync(new URL('packs.json', root))), quiz = JSON.parse(readFileSync(new URL('quiz.json', root)))
const alibi = JSON.parse(readFileSync(new URL('alibi.json', root)))
const wordSet = new Set(readFileSync(new URL('words.txt', root), 'utf8').trim().split('\n'))
const short = [...wordSet].filter(w => w.length <= 5)

let seed = 1
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const one = a => a[Math.floor(rand() * a.length)]
const assert = (ok, why) => { if (!ok) throw new Error(why) }

const RUNS = Number(process.argv[2] || 3000)
const stats = {}, oops = {}
for (let run = 0; run < RUNS; run++) {
  seed = run * 7919 + 1
  const chaos = run % 3 // 0 = polite, 1 = messy, 2 = awful
  const gameId = E.GAME_IDS[run % E.GAME_IDS.length]
  let now = 1e12
  const ctx = () => ({now, rand, packs, quiz, alibi, isWord: w => wordSet.has(w.toLowerCase())})
  const room = E.createRoom('TEST', gameId, now)
  let nextToken = 0
  const token = () => (++nextToken).toString(16).padStart(32, '0')
  const count = 3 + Math.floor(rand() * 9)
  for (let i = 0; i < count; i++) { E.join(room, {token: token(), name: 'P' + i}, ctx()).on = true }
  const send = (p, m) => {
    try { return E.act(room, p ? {player: p} : {}, m, ctx()) }
    catch (e) { if (!(e instanceof E.Oops)) throw e; oops[e.message.replace(/P\d+/g, 'P').replace(/^[A-Z]+( and [A-Z]+)* (isn|aren)/, 'WORD isn')] = 1; return e.message }
  }
  const check = () => {
    const c = ctx()
    JSON.stringify(room)
    const v = E.view(room, null, c), s = JSON.stringify(v)
    assert(!s.includes('"token"'), 'token leaked')
    assert(room.players.length <= 11, 'too many players')
    assert(new Set(room.players.map(p => p.piece)).size === room.players.length, 'two players share a piece')
    for (const p of room.players) assert(Number.isInteger(p.score) && p.score >= 0, 'bad score ' + p.score)
    for (const p of [null, ...room.players]) {
      const w = E.view(room, p, c), g = w.g
      if (room.game === 'quiz' && room.phase === 'ask') {
        assert(!('right' in g) && !('picked' in g) && !('gain' in g) && !JSON.stringify(g).includes('"right"'), 'quiz answer leaked')
        assert(g.a.length === 4 && g.q && g.n <= g.of && (!p || g.mine === room.g.picks[p.id]?.v), 'quiz question wrong')
      }
      if (room.game === 'quiz' && room.phase === 'reveal') assert(g.picked.flat().every(id => byId(id)) && g.a[g.right] !== undefined, 'quiz reveal wrong')
      if (room.game === 'bluff' && room.phase === 'pick') for (const o of g.options) assert(!('truth' in o) && !('by' in o) && !('house' in o), 'truth leaked')
      if (room.game === 'bluff' && room.phase === 'write') assert(!g.options, 'options early')
      if (room.game === 'forehead' && room.phase === 'guess') assert(p ? g.word : !g.word, 'forehead word wrong')
      if (room.game === 'sketch' && room.phase === 'draw') {
        const may = p && (p.id === room.g.who || room.g.got.includes(p.id))
        assert(may ? g.word === room.g.word : g.word === undefined, 'sketch word leaked')
        assert(!JSON.stringify(g.feed).includes(room.g.word) || room.g.feed.some(f => f.text?.includes(room.g.word)), 'word in feed')
      }
      if (room.game === 'alibi' && !['lobby', 'final'].includes(room.phase)) {
        const G = room.g, text = JSON.stringify(g), inside = p && G.in.includes(p.id) && G.where[p.id] != null, over = room.phase === 'result'
        assert(g.iDidIt === (p && G.in.includes(p.id) ? p.id === G.killer : undefined), 'told the wrong person they did it')
        if (!over) assert(!/"(killer|votes|tally|lies|missed|swaps|house|spare|accused|win)"/.test(text), 'secrets leaked')
        // Whatever is still hidden in the house stays hidden, unless you're standing in front of it.
        G.house.forEach((h, k) => h.rooms.forEach((r, i) => {
          const mine = room.phase === 'find' && k === G.k && inside && G.where[p.id] === i, shown = k <= G.lit
          if (!shown && !mine) assert(!text.includes(JSON.stringify(r.real.t)) || shownElsewhere(G, p, r.real.t), 'a find leaked early')
          if (shown && !over && r.swaps.length && r.out.t !== r.real.t && !(p && r.who.includes(p.id))) assert(!text.includes(JSON.stringify(r.real.t)) || shownElsewhere(G, p, r.real.t), 'the real find leaked')
        }))
        if (room.phase === 'find') assert(inside ? g.found && g.with.length + 1 === g.rooms[g.at].eyes : !('found' in g), 'found something from the hall')
        if (g.rooms) assert(g.rooms.reduce((n, r) => n + r.eyes, 0) === G.in.filter(id => G.where[id] != null).length, 'the eyes don’t add up')
        for (const h of g.log) for (const r of h.rooms) assert(r.who.length ? r.out && r.out.t : !r.out, 'an empty room has something in it')
        assert(g.in.length >= 3 && g.in.every(id => g.says[id] && g.cast[id].name && (over || byId(id))), 'someone who left is still a suspect')
      }
      if (room.game === 'chess' && room.phase !== 'lobby') {
        const G = room.g, all = [...G.w, ...G.b]
        assert(new Set(all).size === all.length, 'in two seats at once')
        assert(room.phase === 'result' || all.every(id => byId(id)), 'someone who left still has a seat')
        assert(G.pos.b.length === 64 && [...G.pos.b].filter(x => x === 'K').length === 1 && [...G.pos.b].filter(x => x === 'k').length === 1, 'a king went missing')
        assert(!C.inCheck(G.pos, C.other(G.pos.t)), 'someone moved into check')
        if (room.phase === 'turn') assert(G.w.length && G.b.length && g.who === G[G.pos.t][0] && (!g.left || (g.left.w > 0 && g.left.b > 0 && (room.deadline || room.frozen != null))), 'nobody can move, or a clock has stopped')
        if (room.phase === 'result') assert(G.over && (G.over.win || G.over.why !== 'mate'), 'over without an ending')
      }
      if (room.game === 'tiles' && room.phase === 'turn') {
        assert(!JSON.stringify({...g, rack: 0}).includes('"rack":['), 'rack leaked')
      }
    }
    if (room.game === 'tiles' && ['turn', 'final'].includes(room.phase)) {
      const g = room.g, total = bag(g.seats.length > 4 ? 2 : 1).length
      const onBoard = [...g.board].filter(x => x !== '.').length
      assert(g.pile.length + onBoard + g.seats.reduce((n, s) => n + s.rack.length, 0) === total, 'tiles went missing')
      const ns = [...g.pile, ...g.seats.flatMap(s => s.rack)].map(t => t.n)
      assert(new Set(ns).size === ns.length, 'same tile twice')
      for (const s of g.seats) assert(s.rack.length <= 7, 'rack too big')
      // every run of letters on the board is a real word
      for (let k = 0; k < SIZE; k++) {
        const rowText = g.board.slice(k * SIZE, k * SIZE + SIZE), colText = [...Array(SIZE)].map((_, r) => g.board[r * SIZE + k]).join('')
        for (const w of (rowText + '.' + colText).split('.')) if (w.length > 1) assert(wordSet.has(w.toLowerCase()), 'not a word on board: ' + w)
      }
    }
  }
  // A fake proof says the same thing as the real one, so the same words can turn up honestly somewhere else.
  const shownElsewhere = (G, p, t) => G.house.some((h, k) => h.rooms.some((r, i) => (k <= G.lit && r.out?.t === t) || (k <= G.lit && p && r.who.includes(p.id) && (r.real.t === t || r.swaps.some(x => x.id === p.id && x.out.t === t))) ||
    (k === G.k && room.phase === 'find' && p && G.where[p.id] === i && r.real.t === t))) || (p && G.done[p.id]?.out?.t === t)
  const tryWord = p => {
    const g = room.g, s = g.seats[g.turn], rack = s.rack
    for (let t = 0; t < 60; t++) {
      const w = one(short).toUpperCase(), across = rand() < .5
      const start = Math.floor(rand() * 169), step = across ? 1 : 13
      const cells = [...w].map((_, k) => start + k * step)
      if (cells.some(i => i >= 169) || (across && Math.floor(cells[0] / 13) !== Math.floor(cells.at(-1) / 13))) continue
      const left = rack.slice(), v = []
      let ok = true
      for (let k = 0; k < w.length && ok; k++) {
        const b = g.board[cells[k]]
        if (b !== '.') { ok = b.toUpperCase() === w[k]; continue }
        let j = left.findIndex(t => t.l === w[k]); if (j < 0) j = left.findIndex(t => t.l === '?')
        if (j < 0) { ok = false; break }
        const [t] = left.splice(j, 1); v.push({n: t.n, i: cells[k], l: w[k]})
      }
      if (!ok || !v.length || judge(g.board, v).err) continue
      return send(p, {a: 'place', s: room.stage, v})
    }
    const r = rand()
    send(p, r < .4 ? {a: 'swap', s: room.stage, v: rack.slice(0, 2).map(t => t.n)} : {a: 'pass', s: room.stage})
  }
  const byId = id => room.players.find(p => p.id === id)
  const move = () => {
    const p = one(room.players); if (!p) return
    const g = room.g, s = room.stage, host = byId(E.hostOf(room, now))
    const before = room.stage
    const doIt = m => { send(p, m); if (chaos && rand() < .3) { const st = room.stage; send(p, m); if (['next', 'skip', 'start', 'go'].includes(m.a) && before !== st) assert(room.stage === st, 'double tap moved twice') } }
    if (room.phase === 'lobby') {
      if (room.game === 'chess' && rand() < .6) return void send(host, one([{a: 'opt', k: 'sides', v: one(['one', 'teams'])}, {a: 'opt', k: 'mins', v: one([0, 3, 5, 10])}]))
      if (room.game === 'quiz' && rand() < .6) return void send(host, one([{a: 'opt', k: 'cats', v: one(Object.keys(quiz)), on: rand() < .7}, {a: 'opt', k: 'rounds', v: one([5, 10, 15, 20])}, {a: 'opt', k: 'secs', v: one([10, 15, 25])}, {a: 'opt', k: 'cats', v: 'all'}]))
      if (rand() < .3) send(host, {a: 'start', s})
      return
    }
    if (room.phase === 'final') return
    if (rand() < .02) return send(host, {a: 'skip', s})
    if (room.game === 'quiz') {
      if (room.phase === 'ask') doIt({a: 'answer', v: Math.floor(rand() * 4), s})
      else if (rand() < .4) doIt({a: 'next', s})
    } else if (room.game === 'alibi') {
      if (room.phase === 'brief') doIt({a: 'read', s})
      else if (room.phase === 'search') doIt({a: 'go', v: Math.floor(rand() * g.house[g.k].rooms.length), s})
      else if (room.phase === 'find') { const lie = rand() < .5; doIt(lie ? {a: 'swap', k: one(['proof', 'motive', 'rubbish']), id: one(room.players).id, s} : {a: 'keep', s}); if (lie) stats.alibiLies = (stats.alibiLies || 0) + 1 }
      else if (room.phase === 'vote') doIt({a: 'cast', id: one(room.players).id, s})
      else if (room.phase === 'talk') { if (rand() < .3) { doIt({a: 'next', s}) } }
      else if (rand() < .2) { stats.alibiCases = (stats.alibiCases || 0) + 1; send(host, rand() < .8 ? {a: 'next', s} : {a: 'lobby', s}) }
    } else if (room.game === 'bluff') {
      if (room.phase === 'write') doIt({a: 'lie', v: rand() < .1 ? g.list[g.n].truth : rand() < .2 ? 'same lie' : 'a lie by ' + p.name + Math.floor(rand() * 9), s})
      else if (room.phase === 'pick') doIt({a: 'choose', id: one(g.options).id, s})
      else if (rand() < .3) send(host, {a: 'next', s})
    } else if (room.game === 'forehead') {
      if (room.phase === 'ready') doIt({a: 'go', s})
      else if (room.phase === 'guess') { const c = g.cards.length - 1; doIt({a: rand() < .7 ? 'got' : 'pass', c, s}); assert(g.cards.length - 1 <= c + 1, 'a double tap skipped a card') }
      else if (rand() < .3) send(host, {a: 'next', s})
    } else if (room.game === 'chess') {
      if (room.phase === 'sit') rand() < .2 ? send(host, {a: 'go', s}) : doIt({a: 'sit', v: one(['w', 'b', 'w', 'b', null]), s})
      else if (room.phase === 'result') { const k = 'chess ' + g.over.why; stats[k] = (stats[k] || 0) + 1; if (rand() < .5) doIt({a: rand() < .9 ? 'next' : 'lobby', s}) }
      else if (rand() < .9) { const all = C.moves(g.pos), caps = all.filter(m => g.pos.b[m.t] !== '.'), before = g.moves.length; send(byId(g[g.pos.t][0]), {a: 'move', ...one(caps.length && rand() < .5 ? caps : all), s}); assert(room.g !== g || g.moves.length <= before + 1, 'moved twice') }
      else doIt(one([{a: 'draw', s}, {a: 'nodraw', s}, {a: 'claim', s}, {a: 'move', f: Math.floor(rand() * 70) - 3, t: Math.floor(rand() * 64), s}, ...(rand() < .1 ? [{a: 'resign', s}] : [])]))
    } else if (room.game === 'tiles') tryWord(byId(g.seats[g.turn].ids[0]) || p)
    else if (room.phase === 'choose') send(byId(g.who), {a: 'word', v: one(g.choices), s})
    else if (room.phase === 'draw') {
      if (p.id === g.who) { E.ink(room, p, {k: 'line', c: 1, w: 8, p: [1, 2, 3, 4], s}); E.ink(room, p, {k: 'more', p: [5, 6], s}) }
      else doIt({a: 'guess', v: rand() < .15 ? g.word : one(packs.sketch), s})
      assert(E.ink(room, one(room.players.filter(x => x.id !== g.who)) || null, {k: 'clear', s}) === null, 'someone else could draw')
    } else if (rand() < .3) send(host, {a: 'next', s})
  }
  const trouble = () => {
    const p = one(room.players), r = rand()
    if (r < .25 && p) { p.on = !p.on; if (!p.on) p.seen = now }
    else if (r < .3 && p) send(p, {a: 'leave'})
    else if (r < .34 && p) send(byId(E.hostOf(room, now)), {a: 'kick', id: p.id})
    else if (r < .45) { try { E.join(room, {token: token(), name: 'L' + nextToken}, ctx()).on = true } catch (e) { if (!(e instanceof E.Oops)) throw e } }
    else if (r < .5 && p && !p.on) { try { const back = E.join(room, {token: token(), name: p.name}, ctx()); back.on = true } catch (e) { if (!(e instanceof E.Oops)) throw e } }
    else if (r < .55) for (const q of room.players) { q.on = false; q.seen = now }
    else if (r < .62) for (const q of room.players) q.on = true
    else if (r < .9 && p) send(rand() < .3 ? null : p, one([
      {}, {a: 'place'}, {a: 'place', v: [{}]}, {a: 'place', v: [{n: 1, i: 1e9}]}, {a: 'place', v: 'x'}, {a: 'swap', v: [null, 1e9]}, {a: 'swap'}, {a: 'guess'}, {a: 'guess', v: {}}, {a: 'guess', v: '    '},
      {a: 'lie', v: ''}, {a: 'lie', v: '\u202e<b>'}, {a: 'lie', v: 'x'.repeat(500)}, {a: 'lie', v: ['a']}, {a: 'choose', id: '__proto__'}, {a: 'cast', id: '__proto__'}, {a: 'cast'}, {a: 'game', v: 'constructor'}, {a: 'game', v: 'spy'}, {a: 'game', v: 'bluff'},
      {a: 'go', v: -1}, {a: 'move'}, {a: 'move', f: 'x', t: {}}, {a: 'move', f: -9, t: 1e9, p: '__proto__'}, {a: 'sit'}, {a: 'sit', v: '__proto__'}, {a: 'sit', v: 'cast'}, {a: 'draw'}, {a: 'claim'}, {a: 'resign'}, {a: 'go', v: '0'}, {a: 'go', v: 1e9}, {a: 'read'}, {a: 'keep'}, {a: 'swap', k: 'proof', id: '__proto__'}, {a: 'swap', k: 'constructor'}, {a: 'swap', k: ['proof'], id: {}},
      {a: 'answer'}, {a: 'answer', v: '1'}, {a: 'answer', v: 9}, {a: 'opt', k: 'cats', v: '__proto__', on: true}, {a: 'opt', k: 'cats', v: 'constructor', on: true}, {a: 'opt', k: 'cats', v: ['food'], on: true}, {a: 'opt', k: 'cats'},
      {a: 'opt', k: '__proto__', v: 1}, {a: 'opt', k: 'secs', v: 60}, {a: 'got', c: -1}, {a: 'got', c: 'x'}, {a: 'word', v: 'x'}, {a: 'vote'}, {a: 'next'}, {a: 'skip'}, {a: 'go'}, {a: 'constructor'}, {a: 'toString'}, {a: 'piece'}, {a: 'lobby'}, {a: 'start'}, {a: 5}, {a: 'kick', id: 5}
    ]))
  }
  let finals = 0, steps = 0
  try {
    for (; steps < 1500 && !finals; steps++) {
      now += Math.floor(rand() * (rand() < .05 ? 40000 : 1500))
      E.tick(room, ctx())
      check()
      move(); check()
      if (chaos && rand() < (chaos === 2 ? .12 : .03)) { trouble(); check() }
      const at = E.wake(room, ctx())
      if (room.deadline) assert(at && at <= room.deadline, 'no alarm set for the deadline')
      if (room.phase === 'final') finals++
      if (!room.players.length) break
    }
    // Whatever state it ended in, coming back online must always get things moving again.
    if (room.players.length >= 3 && room.phase !== 'final') {
      for (const p of room.players) { p.on = true }
      for (let i = 0; i < 400 && room.phase !== 'final' && room.phase !== 'lobby'; i++) {
        now += 200000
        E.tick(room, ctx()); check()
        if (['alibi', 'chess'].includes(room.game) && room.phase === 'result') break // these carry on for as long as people want
        if (room.game === 'chess' && room.phase === 'sit') { send(room.players[0], {a: 'sit', v: 'w', s: room.stage}); send(room.players[1], {a: 'sit', v: 'b', s: room.stage}); send(byId(E.hostOf(room, now)), {a: 'go', s: room.stage}); continue }
        if (room.game === 'chess' && !room.deadline) { send(byId(room.g.w[0]), {a: 'resign', s: room.stage}); continue }
        const host = byId(E.hostOf(room, now))
        if (['reveal', 'turn', 'shown', 'ready', 'result'].includes(room.phase)) send(host, {a: room.phase === 'ready' ? 'skip' : room.game === 'tiles' ? 'skip' : 'next', s: room.stage})
      }
      assert(['final', 'lobby'].includes(room.phase) || (['alibi', 'chess'].includes(room.game) && room.phase === 'result'), 'stuck in ' + room.game + ' ' + room.phase)
    }
  } catch (e) { console.error('run', run, gameId, 'chaos', chaos, 'step', steps, 'phase', room.phase, '\n', e); process.exit(1) }
  const k = gameId + (finals ? ' finished' : ' other')
  stats[k] = (stats[k] || 0) + 1
}
console.log(stats)
if (process.argv[3]) console.log(Object.keys(oops).sort().join('\n'))
console.log('All', RUNS, 'games held together.')
