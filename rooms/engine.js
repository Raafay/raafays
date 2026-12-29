// The referee for the social games. No network code in here: every function
// takes the room and changes it, so whole games can be played in tests.
//
// ctx = {now, rand, packs, quiz, alibi, isWord}
//   now     the time in milliseconds
//   rand    returns a number from 0 up to 1
//   packs   the contents of social-games/packs.json (needed to start a round)
//   quiz    the contents of social-games/quiz.json (needed to start a quiz)
//   alibi   the contents of social-games/alibi.json (needed to open a case)
//   isWord  checks a word for Tiles (needed to play a word)

import { EMPTY, RACK, VALUE, bag, judge } from '../social-games/tiles-rules.js'
import { FLOORS, HOUSE, lightsTake, roomsFor } from '../social-games/alibi-rules.js'
import * as chessRules from '../social-games/chess-rules.js'

export class Oops extends Error {}
export const MIN = 3, MAX = 11
export const AWAY = 15000      // a phone gone this long stops holding everyone up
export const FRESH = 6000             // a phone that checks in by polling counts as here for this long

const need = (ok, message) => { if (!ok) throw new Oops(message) }
const pick = (list, ctx) => list[Math.floor(ctx.rand() * list.length)]
const shuffle = (list, ctx) => {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(ctx.rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const makeId = ctx => Array.from({length: 8}, () => Math.floor(ctx.rand() * 36).toString(36)).join('')
export const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(a|an|the|to) (?=.)/, '')
const tidy = (s, max) => (typeof s === 'string' ? s : '').replace(/[\x00-\x1f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export const OPTIONS = {
  alibi: {talk: [45, 75, 120]},
  quiz: {rounds: [5, 10, 15, 20], secs: [10, 15, 25]},
  bluff: {rounds: [3, 5, 8], kind: ['mix', 'words', 'facts']},
  forehead: {secs: [45, 60, 90], pack: ['Mixed', 'Animals', 'Food', 'Places', 'Jobs', 'Around the house', 'Act it out']},
  tiles: {secs: [60, 90, 150], length: ['short', 'long'], sides: ['auto', 'solo', 'teams']},
  sketch: {secs: [60, 80, 120], turns: [1, 2]},
  chess: {mins: [0, 3, 5, 10], sides: ['one', 'teams']}
}
const DEFAULTS = {
  alibi: {talk: 75},
  quiz: {cats: [], rounds: 10, secs: 15},
  bluff: {rounds: 5, kind: 'mix'}, forehead: {secs: 60, pack: 'Mixed'},
  tiles: {secs: 90, length: 'short', sides: 'auto'}, sketch: {secs: 80, turns: 1},
  chess: {mins: 10, sides: 'one'}
}

// ---------- The room ----------

export function createRoom(code, game, now) {
  return {
    code, game: Object.hasOwn(GAMES, game) ? game : 'quiz', phase: 'lobby', stage: 1, deadline: null, span: 0, since: now,
    players: [], removed: [], opts: structuredClone(DEFAULTS), used: {}, g: {}, note: '', touched: now
  }
}

export const here = (p, now) => p.on || now - p.seen < FRESH
export const away = (p, now) => !p.on && now - p.seen > AWAY
const byId = (room, id) => room.players.find(p => p.id === id)
const present = (room, ctx) => room.players.filter(p => !away(p, ctx.now))
export const hostOf = (room, now) => (room.players.find(p => !away(p, now)) || room.players[0])?.id

export function join(room, {token, name}, ctx) {
  const known = room.players.find(p => p.token === token)
  if (known) return known
  name = tidy(name, 60)
  need(name, 'Type your name first.')
  need(name.length <= 14, 'Keep your name to 14 letters.')
  const same = room.players.find(p => p.name.toLowerCase() === name.toLowerCase())
  if (same) {
    // Same name and that phone has gone: this is them coming back on another phone.
    need(!here(same, ctx.now), `Someone here is already called ${same.name}. Add an initial.`)
    same.token = token
    same.seen = ctx.now
    return same
  }
  need(room.players.length < MAX, `This room is full. ${MAX} is the most you can have.`)
  const taken = room.players.map(p => p.piece)
  const free = Array.from({length: MAX}, (_, i) => i).filter(i => !taken.includes(i))
  const me = {id: makeId(ctx), name, token, piece: pick(free, ctx), on: false, seen: ctx.now, score: 0}
  room.removed = room.removed.filter(t => t !== token)
  room.players.push(me)
  room.touched = ctx.now
  if (room.phase !== 'lobby') GAMES[room.game].joined?.(room, me, ctx)
  return me
}

function go(room, phase, seconds, ctx) {
  room.phase = phase
  room.stage++
  room.since = ctx.now
  room.span = seconds ? seconds * 1000 : 0
  room.deadline = seconds ? ctx.now + room.span : null
  room.frozen = undefined
}

function toLobby(room, ctx, note = '') {
  go(room, 'lobby', 0, ctx)
  room.g = {}
  room.note = note
}

// A room still open on a game that has since been taken off goes back to choosing one.
export function mend(room, now) {
  if (Object.hasOwn(GAMES, room.game)) return
  room.game = 'quiz'
  toLobby(room, {now}, 'That game’s been taken off. Pick another one.')
}

function drop(room, p, ctx) {
  room.players = room.players.filter(x => x !== p)
  room.removed = [...room.removed.slice(-30), p.token]
  if (room.phase === 'lobby') return
  const game = GAMES[room.game]
  if (room.phase !== 'final' && room.players.length < game.floor)
    return toLobby(room, ctx, `${p.name} left, so there aren’t enough of you to carry on.`)
  if (room.phase !== 'final') game.left?.(room, p, ctx)
}

// Moves the game on when a clock runs out or nobody is left to wait for.
export function tick(room, ctx) {
  let changed = false
  for (let i = 0; i < 40 && room.phase !== 'lobby'; i++) {
    // If every phone has dropped, stop the clock until somebody is back.
    if (!present(room, ctx).length) {
      if (room.deadline) {
        room.frozen = Math.max(0, room.deadline - ctx.now)
        room.deadline = null
        changed = true
      }
      break
    }
    if (room.frozen != null) {
      room.deadline = ctx.now + Math.max(room.frozen, 12000)
      room.frozen = undefined
      changed = true
    }
    const game = GAMES[room.game]
    if (room.deadline && ctx.now >= room.deadline) {
      room.deadline = null
      game.timeout(room, ctx)
      changed = true
    } else if (game.check?.(room, ctx)) changed = true
    else break
  }
  return changed
}

// The next moment the room needs looking at, even if nobody touches a phone.
export function wake(room, ctx) {
  const times = [room.deadline, ...(room.phase === 'draw' ? room.g.hints || [] : [])]
  for (const p of room.players) if (!p.on) times.push(p.seen + FRESH + 50, p.seen + AWAY + 50, ...(room.game === 'chess' ? [p.seen + LONG_GONE + 50] : []))
  const next = times.filter(t => t && t > ctx.now)
  return next.length ? Math.min(...next) : null
}

export function act(room, who, m, ctx) {
  tick(room, ctx)
  room.touched = ctx.now
  // A tap meant for a screen that has already moved on is ignored, so double
  // taps and late messages can never skip a round.
  if (m.s != null && m.s !== room.stage) return 'stale'
  const me = who.player
  const host = !me || me.id === hostOf(room, ctx.now)
  const boss = () => need(host, 'Only the host can do that.')
  const game = GAMES[room.game]

  if (m.a === 'leave') { need(me, 'You’re not playing.'); drop(room, me, ctx) }
  else if (m.a === 'kick') {
    boss()
    const out = byId(room, m.id)
    need(out, 'They’ve already gone.')
    need(out !== me, 'Use Leave room instead.')
    drop(room, out, ctx)
  }
  else if (m.a === 'piece') {
    need(me, 'You’re not playing.')
    for (let i = 1; i < MAX; i++) {
      const n = (me.piece + i) % MAX
      if (!room.players.some(p => p.piece === n)) { me.piece = n; break }
    }
  }
  else if (m.a === 'game') {
    boss()
    need(room.phase === 'lobby', 'Finish this game first.')
    need(typeof m.v === 'string' && Object.hasOwn(GAMES, m.v), 'That game isn’t here.')
    room.game = m.v
    room.opts[m.v] ||= structuredClone(DEFAULTS[m.v]) // a room opened before this game was added
    room.note = ''
  }
  else if (m.a === 'opt') {
    boss()
    need(room.phase === 'lobby', 'You can change that between games.')
    const allowed = OPTIONS[room.game], now = room.opts[room.game]
    if (room.game === 'quiz' && m.k === 'cats') now.cats = switchCategory(now.cats, m)
    else {
      need(typeof m.k === 'string' && Object.hasOwn(allowed, m.k) && allowed[m.k].includes(m.v), 'That setting isn’t available.')
      now[m.k] = m.v
    }
  }
  else if (m.a === 'start') {
    boss()
    need(['lobby', 'final'].includes(room.phase), 'You’ve already started.')
    const ready = present(room, ctx).length, least = game.min || MIN
    need(ready >= least, room.players.length >= least ? `Some phones have dropped off. You need ${least} connected.` : least > 1 ? `You need at least ${least} players.` : 'Somebody needs to join first.')
    for (const p of room.players) p.score = 0
    room.note = ''
    room.g = {}
    game.start(room, ctx)
  }
  else if (m.a === 'lobby') { boss(); if (room.phase !== 'lobby') toLobby(room, ctx) }
  else {
    need(room.phase !== 'lobby' && room.phase !== 'final', 'The game hasn’t started.')
    if (m.a === 'skip' || m.a === 'next') boss()
    need(game.act(room, me, m, ctx, host) !== false, 'You can’t do that right now.')
  }
  tick(room, ctx)
}

// Everything one device is allowed to know.
export function view(room, me, ctx) {
  const game = GAMES[room.game]
  return {
    t: 'state', now: ctx.now, code: room.code, stage: room.stage, phase: room.phase, game: room.game,
    since: room.since, deadline: room.deadline, span: room.span, paused: room.frozen != null, note: room.note,
    host: hostOf(room, ctx.now), me: me ? me.id : null, tv: !!ctx.tv, opts: room.opts[room.game],
    players: room.players.map(p => ({id: p.id, name: p.name, piece: p.piece, score: p.score, on: here(p, ctx.now)})),
    g: room.phase === 'lobby' ? {} : game.view(room, me, ctx)
  }
}

// ---------- Helpers the games share ----------

// Deals cards nobody in this room has seen, until the pile runs out.
function fresh(room, key, size, count, ctx) {
  let seen = room.used[key] || []
  let left = Array.from({length: size}, (_, i) => i).filter(i => !seen.includes(i))
  if (left.length < count) {
    seen = []
    left = Array.from({length: size}, (_, i) => i)
  }
  const dealt = shuffle(left, ctx).slice(0, count)
  room.used[key] = [...seen, ...dealt]
  return dealt
}
const packs = ctx => { need(ctx.packs, 'The cards didn’t load. Try again.'); return ctx.packs }

// True once everyone who is still connected has done their bit.
const allIn = (room, ids, done, ctx) => ids.every(id => {
  const p = byId(room, id)
  return !p || done(id) || away(p, ctx.now)
})
const others = (room, id) => room.players.filter(p => p.id !== id)

// ---------- Alibi ----------

// There are three kinds of thing to find in a room:
//   {ok: true, who, t}   proof that clears somebody
//   {ok: false, who, t}  a motive that makes somebody look bad
//   {t}                  rubbish
const alibi = {
  floor: 3,
  start(room, ctx) {
    const A = ctx.alibi
    need(A, 'The case didn’t load. Try again.')
    const ids = present(room, ctx).map(p => p.id), killer = pick(ids, ctx), size = roomsFor(ids.length)
    const deal = (key, count) => fresh(room, 'alibi ' + key, A[key].length, count, ctx).map(i => A[key][i])
    const [victim] = deal('cases', 1), say = t => t.replace(/\{(\w+)\}/g, (_, k) => victim[k])
    const story = Object.fromEntries(deal('stories', ids.length).map((s, i) => [ids[i], s]))
    const house = FLOORS.map(floor => ({floor, rooms: shuffle(HOUSE[floor], ctx).slice(0, size).map(id => ({id}))}))
    // Spreads things evenly over the three blackouts, in rooms picked at random.
    let turn = Math.floor(ctx.rand() * 3)
    const hide = thing => {
      for (let i = 0; i < 3; i++) {
        const free = house[turn++ % 3].rooms.filter(r => !r.real)
        if (free.length) return void (pick(free, ctx).real = thing)
      }
    }
    // Every innocent person has exactly one proof somewhere in the house. The killer has none.
    const good = shuffle(ids.filter(id => id !== killer), ctx)
    for (const id of good) hide({ok: true, who: id, t: story[id][1]})
    const left = size * 3 - good.length, motives = Math.round(left * .72)
    const about = Array.from({length: Math.ceil(motives / ids.length)}, () => shuffle(ids, ctx)).flat()
    const reasons = deal('motives', motives), rubbish = deal('rubbish', left - motives)
    reasons.forEach((t, i) => hide({ok: false, who: about[i], t: say(t)}))
    for (const t of rubbish) hide({t})
    room.g = {
      n: (room.g.n || 0) + 1, in: ids, killer, victim: {who: victim.who, how: victim.how, look: victim.look}, story, house, k: -1, lit: -1,
      cast: Object.fromEntries(ids.map(id => { const p = byId(room, id); return [id, {name: p.name, piece: p.piece}] })),
      // What people leave behind when they swap something. None of it is already in the house.
      spare: {motive: shuffle(A.motives.filter(t => !reasons.includes(t)), ctx).slice(0, 12).map(say), rubbish: shuffle(A.rubbish.filter(t => !rubbish.includes(t)), ctx).slice(0, 12)},
      where: {}, done: {}, votes: {}
    }
    go(room, 'brief', 90, ctx)
  },
  dark(room, ctx) {
    const g = room.g
    g.k++
    g.where = {}
    g.done = {}
    go(room, 'search', 25, ctx)
  },
  enter(room, ctx) {
    room.g.done = {}
    // If nobody went anywhere, there's nothing to look at.
    if (!Object.keys(room.g.where).length) return alibi.lights(room, ctx)
    go(room, 'find', 40, ctx)
  },
  lights(room, ctx) {
    const g = room.g, {rooms} = g.house[g.k]
    rooms.forEach((r, i) => {
      r.who = g.in.filter(id => g.where[id] === i)
      r.swaps = r.who.filter(id => g.done[id]?.out).sort((a, b) => g.done[a].n - g.done[b].n).map(id => ({id, out: g.done[id].out}))
      // If two people swap the same thing, the last one to touch it wins.
      if (r.who.length) r.out = r.swaps.length ? r.swaps.at(-1).out : r.real
    })
    g.lit = g.k
    go(room, 'talk', lightsTake(rooms.filter(r => r.who.length).length) + room.opts.alibi.talk, ctx)
  },
  count(room, ctx) {
    const g = room.g, tally = {}
    for (const v of Object.values(g.votes)) tally[v] = (tally[v] || 0) + 1
    const top = Math.max(0, ...Object.values(tally)), leaders = Object.keys(tally).filter(id => tally[id] === top)
    g.tally = tally
    g.accused = leaders.length === 1 ? leaders[0] : null
    g.win = g.accused === g.killer ? 'group' : 'killer'
    g.gain = {}
    for (const id of g.in) {
      const points = (id === g.killer ? g.win === 'killer' ? 3 : 0 : g.win === 'killer' ? 0 : g.votes[id] === g.killer ? 2 : 1) +
        (top && !tally[id] ? 1 : 0) // and one more if nobody suspected you
      const p = byId(room, id)
      if (p && points) { p.score += points; g.gain[id] = points }
    }
    go(room, 'result', 0, ctx)
  },
  act(room, me, m, ctx) {
    const g = room.g, phase = room.phase
    if (m.a === 'skip' || (m.a === 'next' && phase === 'talk')) return alibi.timeout(room, ctx)
    if (m.a === 'next' && phase === 'result') {
      need(present(room, ctx).length >= MIN, 'You need at least 3 phones connected.')
      return alibi.start(room, ctx)
    }
    if (!['read', 'go', 'keep', 'swap', 'cast'].includes(m.a)) return false
    need(me && g.in.includes(me.id), 'You’re in from the next case.')
    if (m.a === 'read' && phase === 'brief') return void (g.done[me.id] = true)
    if (m.a === 'go' && phase === 'search') {
      need(Number.isInteger(m.v) && g.house[g.k].rooms[m.v], 'Pick one of the rooms.')
      g.where[me.id] = m.v
      return
    }
    if ((m.a === 'keep' || m.a === 'swap') && phase === 'find') {
      const {real} = g.house[g.k].rooms[g.where[me.id]] || {}, n = Object.keys(g.done).length
      need(real, 'You stayed in the hall, so there’s nothing to hand in.')
      if (g.done[me.id]) return // there's no changing your mind
      if (m.a === 'keep') return void (g.done[me.id] = {n})
      need(['proof', 'motive', 'rubbish'].includes(m.k), 'Pick what to leave instead.')
      need(m.k === 'rubbish' || g.in.includes(m.id), 'Pick a person.')
      const out = m.k === 'rubbish' ? {t: ''} : {ok: m.k === 'proof', who: m.id, t: g.story[m.id][1]}
      need(out.ok !== real.ok || out.who !== real.who, 'That’s what you found. Hand it in, or leave something else.')
      if (m.k !== 'proof') { out.t = g.spare[m.k].shift(); g.spare[m.k].push(out.t) }
      g.done[me.id] = {n, out}
      return
    }
    if (m.a === 'cast' && phase === 'vote') {
      need(g.in.includes(m.id) && byId(room, m.id) && m.id !== me.id, 'Pick somebody else.')
      g.votes[me.id] = m.id
      return
    }
    return false
  },
  timeout(room, ctx) {
    const g = room.g
    if (room.phase === 'brief') alibi.dark(room, ctx)
    else if (room.phase === 'search') alibi.enter(room, ctx)
    else if (room.phase === 'find') alibi.lights(room, ctx)
    else if (room.phase === 'talk') g.k < FLOORS.length - 1 ? alibi.dark(room, ctx) : go(room, 'vote', 75, ctx)
    else if (room.phase === 'vote') alibi.count(room, ctx)
  },
  check(room, ctx) {
    const g = room.g, inside = g.in.filter(id => g.where[id] != null)
    const ready = {
      brief: () => allIn(room, g.in, id => g.done[id], ctx), search: () => allIn(room, g.in, id => g.where[id] != null, ctx),
      find: () => allIn(room, inside, id => g.done[id], ctx), vote: () => allIn(room, g.in, id => g.votes[id], ctx)
    }[room.phase]?.()
    if (ready) alibi.timeout(room, ctx)
    return !!ready
  },
  left(room, p, ctx) {
    const g = room.g
    if (room.phase === 'result') return
    if (p.id === g.killer) return toLobby(room, ctx, `${p.name} left, and they were the killer. Start another case.`)
    g.in = g.in.filter(id => id !== p.id)
    if (g.in.length < 3) return toLobby(room, ctx, `${p.name} left, so that case is closed.`)
    for (const list of [g.done, g.where, g.votes]) delete list[p.id]
    for (const id in g.votes) if (g.votes[id] === p.id) delete g.votes[id]
  },
  view(room, me) {
    const g = room.g, phase = room.phase, mine = me && g.in.includes(me.id), now = g.house[g.k]
    const dark = phase === 'search' || phase === 'find', at = mine && dark ? g.where[me.id] : undefined
    const past = g.house.slice(0, g.lit + 1)
    return {
      n: g.n, victim: g.victim, in: g.in, cast: g.cast, says: Object.fromEntries(Object.entries(g.story).map(([id, s]) => [id, s[0]])),
      k: g.k, of: FLOORS.length, floor: now?.floor, secs: room.opts.alibi.talk,
      watching: me ? !mine : undefined, iDidIt: mine ? me.id === g.killer : undefined,
      // In the dark you can see how many people are in a room, but not who they are.
      rooms: dark ? now.rooms.map((r, i) => ({id: r.id, eyes: g.in.filter(id => g.where[id] === i).length})) : undefined, at, inside: dark ? Object.keys(g.where) : undefined,
      ...(phase === 'find' && at != null && {
        with: g.in.filter(id => id !== me.id && g.where[id] === at), found: now.rooms[at].real, chose: g.done[me.id] && {out: g.done[me.id].out}
      }),
      // Nobody is told who's taking a long time over what they found.
      done: phase === 'find' ? [] : Object.keys(phase === 'brief' ? g.done : phase === 'search' ? g.where : phase === 'vote' ? g.votes : {}),
      log: past.map(h => ({floor: h.floor, rooms: h.rooms.map(({id, who, out}) => ({id, who, out}))})),
      saw: mine ? past.flatMap((h, k) => h.rooms.filter(r => r.who.includes(me.id)).map(r => ({k, id: r.id, real: r.real, off: r.swaps.length > 0, mine: r.swaps.find(x => x.id === me.id)?.out}))) : undefined,
      mine: me ? g.votes[me.id] : undefined,
      ...(phase === 'result' && {
        killer: g.killer, win: g.win, accused: g.accused, tally: g.tally, votes: g.votes, gain: g.gain,
        // If somebody else swapped it again afterwards, "then" says who.
        lies: past.flatMap((h, k) => h.rooms.flatMap(r => r.swaps.map((x, i) => ({k, id: r.id, by: x.id, was: r.real, out: x.out, then: r.swaps[i + 1]?.id})))),
        missed: past.flatMap((h, k) => h.rooms.filter(r => !r.who.length && r.real.ok).map(r => ({k, id: r.id, who: r.real.who})))
      })
    }
  }
}

// ---------- Quiz ----------

// Categories are switched on or off one at a time, and none on means all of them.
// Only the website knows their names, so adding one needs no change here.
function switchCategory(list, m) {
  if (m.v === 'all') return []
  need(typeof m.v === 'string' && /^[a-z]{2,20}$/.test(m.v) && list.length < 60, 'That category isn’t available.')
  const rest = list.filter(c => c !== m.v)
  return m.on ? [...rest, m.v] : rest
}

const quiz = {
  min: 1, floor: 1,
  start(room, ctx) {
    need(ctx.quiz, 'The questions didn’t load. Try again.')
    const {cats, rounds} = room.opts.quiz, all = Object.keys(ctx.quiz), wanted = cats.filter(c => all.includes(c))
    const from = shuffle(wanted.length ? wanted : all, ctx)
    // The categories take turns, and the questions get harder as it goes on.
    const slots = Array.from({length: rounds}, (_, i) => ({cat: from[i % from.length], level: i < rounds * .4 ? 0 : i < rounds * .75 ? 1 : 2}))
    const list = []
    for (const cat of from) for (const level of [0, 1, 2]) {
      const spots = slots.flatMap((s, i) => s.cat === cat && s.level === level ? [i] : []), pile = ctx.quiz[cat][level]
      if (spots.length) fresh(room, `quiz ${cat} ${level}`, pile.length, spots.length, ctx).forEach((card, i) => {
        const [q, right, ...wrong] = pile[card], a = shuffle([right, ...wrong], ctx)
        list[spots[i]] = {cat, q, a, right: a.indexOf(right)}
      })
    }
    room.g = {list: list.filter(Boolean), n: -1, hits: {}}
    quiz.ask(room, ctx)
  },
  ask(room, ctx) {
    const g = room.g
    g.n++
    if (g.n >= g.list.length) return go(room, 'final', 0, ctx)
    g.in = present(room, ctx).map(p => p.id)
    g.picks = {}
    g.gain = {}
    // A few seconds to read the question before the answers show, longer for a longer one.
    const reading = Math.min(6, Math.max(2.5, Math.round(2.4 + g.list[g.n].q.split(' ').length * .56) / 2))
    go(room, 'ask', reading + room.opts.quiz.secs, ctx)
  },
  reveal(room, ctx) {
    const g = room.g, q = g.list[g.n], most = g.n === g.list.length - 1 ? 200 : 100
    for (const id in g.picks) if (g.picks[id].v === q.right) {
      // Half the points for being right, and the rest for being quick.
      g.gain[id] = Math.round(most * (1 + g.picks[id].left) / 2)
      g.hits[id] = (g.hits[id] || 0) + 1
      const p = byId(room, id)
      if (p) p.score += g.gain[id]
    }
    go(room, 'reveal', 0, ctx)
  },
  act(room, me, m, ctx) {
    const g = room.g
    if (m.a === 'answer' && room.phase === 'ask') {
      need(me && g.in.includes(me.id), 'You’re in from the next question.')
      need([0, 1, 2, 3].includes(m.v), 'Pick one of the four.')
      // The first tap is the one that counts.
      g.picks[me.id] ||= {v: m.v, left: Math.max(0, Math.min(1, (room.deadline - ctx.now) / (room.opts.quiz.secs * 1000)))}
      return
    }
    if (m.a === 'skip' && room.phase === 'ask') return quiz.reveal(room, ctx)
    if (m.a === 'next' && room.phase === 'reveal') return quiz.ask(room, ctx)
    return false
  },
  timeout(room, ctx) { if (room.phase === 'ask') quiz.reveal(room, ctx) },
  check(room, ctx) {
    if (room.phase !== 'ask' || !allIn(room, room.g.in, id => room.g.picks[id], ctx)) return false
    quiz.reveal(room, ctx)
    return true
  },
  joined(room, p) { if (room.phase === 'ask') room.g.in.push(p.id) },
  left(room, p) {
    room.g.in = room.g.in.filter(id => id !== p.id)
    delete room.g.picks[p.id]
  },
  view(room, me) {
    const g = room.g, of = g.list.length
    if (room.phase === 'final') return {of, hits: g.hits}
    const q = g.list[g.n], over = room.phase === 'reveal', secs = room.opts.quiz.secs
    const first = over && Object.keys(g.gain).filter(id => g.picks[id]).sort((a, b) => g.picks[b].left - g.picks[a].left)[0]
    return {
      n: g.n + 1, of, cat: q.cat, q: q.q, a: q.a, secs, double: g.n === of - 1, in: g.in, done: over ? [] : Object.keys(g.picks),
      watching: me ? !g.in.includes(me.id) : undefined, mine: me ? g.picks[me.id]?.v : undefined,
      ...(over && {
        right: q.right, gain: g.gain, picked: q.a.map((_, i) => Object.keys(g.picks).filter(id => g.picks[id].v === i)),
        first: first && {id: first, secs: secs * (1 - g.picks[first].left)}
      })
    }
  }
}

// ---------- Bluff ----------

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const bluff = {
  floor: 2,
  start(room, ctx) {
    const {rounds, kind} = room.opts.bluff, p = packs(ctx)
    const words = kind === 'facts' ? 0 : kind === 'words' ? rounds : Math.ceil(rounds / 2)
    const chosen = [
      ...fresh(room, 'words', p.words.length, words, ctx).map(i => ({kind: 'word', ...p.words[i]})),
      ...fresh(room, 'facts', p.facts.length, rounds - words, ctx).map(i => ({kind: 'fact', ...p.facts[i]}))
    ]
    // Mixed games take turns: a word, then a fact.
    const w = chosen.filter(c => c.kind === 'word'), f = chosen.filter(c => c.kind === 'fact')
    const list = []
    while (w.length || f.length) { if (w.length) list.push(w.shift()); if (f.length) list.push(f.shift()) }
    room.g = {list, n: -1}
    bluff.ask(room, ctx)
  },
  ask(room, ctx) {
    const g = room.g
    g.n++
    if (g.n >= g.list.length) return go(room, 'final', 0, ctx)
    g.in = present(room, ctx).map(p => p.id)
    g.lies = {}
    g.picks = {}
    g.gain = {}
    g.options = null
    go(room, 'write', 90, ctx)
  },
  options(room, ctx) {
    const g = room.g, q = g.list[g.n], map = new Map()
    for (const id of g.in) {
      const text = g.lies[id]
      if (!text) continue
      const key = norm(text)
      if (map.has(key)) map.get(key).by.push(id)
      else map.set(key, {text, by: [id]})
    }
    const all = [...map.values()]
    for (const text of shuffle(q.decoys, ctx))
      if (all.length < 4 && !map.has(norm(text))) all.push({text, by: [], house: true})
    all.push({text: q.truth, by: [], truth: true})
    g.options = shuffle(all, ctx).map((o, i) => ({id: LETTERS[i], ...o}))
    go(room, 'pick', 60, ctx)
  },
  reveal(room, ctx) {
    const g = room.g
    for (const [id, choice] of Object.entries(g.picks)) {
      const o = g.options.find(x => x.id === choice)
      if (o.truth) g.gain[id] = (g.gain[id] || 0) + 2
      for (const liar of o.by) g.gain[liar] = (g.gain[liar] || 0) + 1
    }
    for (const id in g.gain) { const p = byId(room, id); if (p) p.score += g.gain[id] }
    go(room, 'reveal', 0, ctx)
  },
  act(room, me, m, ctx) {
    const g = room.g, q = g.list[g.n]
    if (m.a === 'lie' && room.phase === 'write') {
      need(me && g.in.includes(me.id), 'You’re in from the next question.')
      let text = tidy(m.v, 200).replace(/[.\s]+$/, '')
      need(text.length >= 2 && norm(text), 'Write something first.')
      need(text.length <= 70, 'Keep it to 70 letters.')
      const n = norm(text)
      need(n !== norm(q.truth) && !(q.near || []).some(k => (' ' + n + ' ').includes(' ' + norm(k))),
        'Too close to the real answer. Make something up instead.')
      if (text.length > 4 && text === text.toUpperCase()) text = text.toLowerCase()
      g.lies[me.id] = text[0].toUpperCase() + text.slice(1)
      return
    }
    if (m.a === 'choose' && room.phase === 'pick') {
      need(me && g.in.includes(me.id), 'You’re in from the next question.')
      const o = g.options.find(x => x.id === m.id)
      need(o, 'Pick one from the list.')
      need(!o.by.includes(me.id), 'That one’s yours. Pick another.')
      g.picks[me.id] = o.id
      return
    }
    if (m.a === 'skip') return bluff.timeout(room, ctx)
    if (m.a === 'next' && room.phase === 'reveal') return bluff.ask(room, ctx)
    return false
  },
  timeout(room, ctx) {
    if (room.phase === 'write') bluff.options(room, ctx)
    else if (room.phase === 'pick') bluff.reveal(room, ctx)
  },
  check(room, ctx) {
    const g = room.g
    if (room.phase === 'write' && allIn(room, g.in, id => g.lies[id], ctx)) bluff.options(room, ctx)
    else if (room.phase === 'pick' && allIn(room, g.in, id => g.picks[id], ctx)) bluff.reveal(room, ctx)
    else return false
    return true
  },
  left(room, p) { room.g.in = room.g.in.filter(id => id !== p.id) },
  view(room, me) {
    if (room.phase === 'final') return {}
    const g = room.g, q = g.list[g.n], over = room.phase === 'reveal'
    return {
      n: g.n + 1, of: g.list.length, kind: q.kind, q: q.q, in: g.in, watching: me ? !g.in.includes(me.id) : undefined,
      done: Object.keys(room.phase === 'write' ? g.lies : room.phase === 'pick' ? g.picks : {}),
      lie: me ? g.lies[me.id] : undefined, choice: me ? g.picks[me.id] : undefined,
      options: g.options?.map(o => over
        ? {id: o.id, text: o.text, by: o.by, truth: o.truth, house: o.house, picked: Object.keys(g.picks).filter(id => g.picks[id] === o.id)}
        : {id: o.id, text: o.text, mine: me ? o.by.includes(me.id) : undefined}),
      gain: over ? g.gain : undefined
    }
  }
}

// ---------- Turns, for Forehead and Sketch ----------

// Moves to the next person who is actually here. People who join late go to the back of the line.
function nextTurn(room, ctx) {
  const g = room.g
  for (const p of room.players) if (!g.order.includes(p.id)) for (let i = 0; i < g.laps; i++) g.order.push(p.id)
  do g.t++
  while (g.t < g.order.length && !(byId(room, g.order[g.t]) && !away(byId(room, g.order[g.t]), ctx.now)))
  g.who = g.order[g.t]
  return g.t < g.order.length
}
const turnsLeft = (room, ctx) => room.g.order.slice(room.g.t + 1).filter(id => { const p = byId(room, id); return p && !away(p, ctx.now) }).length

// ---------- Forehead ----------

const LEAD_IN = 3
const forehead = {
  floor: 2,
  start(room, ctx) {
    packs(ctx)
    room.g = {order: shuffle(present(room, ctx).map(p => p.id), ctx), laps: 1, t: -1}
    forehead.ready(room, ctx)
  },
  ready(room, ctx) {
    if (!nextTurn(room, ctx)) return go(room, 'final', 0, ctx)
    room.g.cards = []
    go(room, 'ready', 0, ctx)
  },
  deal(room, ctx) {
    const {pack} = room.opts.forehead, all = packs(ctx).forehead
    const names = pack === 'Mixed' ? Object.keys(all).filter(k => k !== 'Act it out') : [pack]
    const name = pick(names, ctx)
    const [i] = fresh(room, 'forehead ' + name, all[name].length, 1, ctx)
    room.g.cards.push({w: all[name][i]})
  },
  close(room, ctx) {
    const g = room.g, p = byId(room, g.who)
    g.cards = g.cards.filter(c => c.ok != null)
    if (p) p.score += g.cards.filter(c => c.ok).length
    go(room, 'turn', 0, ctx)
  },
  act(room, me, m, ctx, host) {
    const g = room.g
    if (m.a === 'go' && room.phase === 'ready') {
      need(host || me?.id === g.who, `Wait for ${byId(room, g.who)?.name}.`)
      forehead.deal(room, ctx)
      go(room, 'guess', LEAD_IN + room.opts.forehead.secs, ctx)
      return
    }
    if ((m.a === 'got' || m.a === 'pass') && room.phase === 'guess') {
      need(me && me.id !== g.who, 'Someone else has to tap that.')
      // Two people tapping at once both send the same card number, so it only counts once.
      if (m.c !== g.cards.length - 1 || ctx.now < room.since + LEAD_IN * 1000) return
      // They might also tap a moment apart, after the next word has already come up.
      const since = ctx.now - (g.tap?.at || 0)
      if (since < (g.tap?.id === me.id ? 250 : 1300)) return
      g.tap = {id: me.id, at: ctx.now}
      g.cards[m.c].ok = m.a === 'got'
      forehead.deal(room, ctx)
      return
    }
    if (m.a === 'skip') return room.phase === 'ready' ? forehead.ready(room, ctx) : room.phase === 'guess' ? forehead.close(room, ctx) : false
    if (m.a === 'next' && room.phase === 'turn') return forehead.ready(room, ctx)
    return false
  },
  timeout(room, ctx) { if (room.phase === 'guess') forehead.close(room, ctx) },
  check(room, ctx) {
    const p = byId(room, room.g.who)
    if (room.phase !== 'ready' || (p && !away(p, ctx.now))) return false
    forehead.ready(room, ctx)
    return true
  },
  left(room, p, ctx) { if (p.id === room.g.who && ['ready', 'guess'].includes(room.phase)) forehead.ready(room, ctx) },
  view(room, me, ctx) {
    if (room.phase === 'final') return {}
    const g = room.g, live = room.phase === 'guess', c = g.cards.length - 1
    return {
      who: g.who, left: turnsLeft(room, ctx), go: live ? room.since + LEAD_IN * 1000 : undefined,
      got: g.cards.filter(x => x.ok).length, act: room.opts.forehead.pack === 'Act it out',
      c: live ? c : undefined, word: live && me ? g.cards[c].w : undefined,
      cards: room.phase === 'turn' ? g.cards : undefined, done: []
    }
  }
}

// ---------- Tiles ----------

const tiles = {
  floor: 2,
  start(room, ctx) {
    const {sides, length} = room.opts.tiles
    const ids = shuffle(present(room, ctx).map(p => p.id), ctx)
    const teams = sides === 'teams' || (sides === 'auto' && ids.length > 4)
    const count = teams ? (ids.length < 5 ? 2 : ids.length < 8 ? 3 : 4) : ids.length
    const seats = Array.from({length: count}, () => ({ids: [], rack: [], score: 0, turns: 0}))
    ids.forEach((id, i) => seats[i % count].ids.push(id))
    let n = 0
    const pile = shuffle(bag(count > 4 ? 2 : 1), ctx).map(l => ({n: n++, l}))
    for (const s of seats) s.rack = pile.splice(0, RACK)
    room.g = {teams, seats, pile, board: EMPTY, turn: 0, idle: 0, limit: length === 'short' ? 6 : 0, last: null}
    go(room, 'turn', room.opts.tiles.secs, ctx)
  },
  seatOf: (g, id) => g.seats.find(s => s.ids.includes(id)),
  name: (room, s) => s.ids.map(id => byId(room, id)?.name).filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' & $1'),
  advance(room, ctx) {
    const g = room.g, live = g.seats.filter(s => !s.out)
    g.seats[g.turn].turns++
    if (live.length < 2 || g.idle >= live.length * 2 || (g.limit && live.every(s => s.turns >= g.limit))) return tiles.finish(room, ctx)
    do g.turn = (g.turn + 1) % g.seats.length
    while (g.seats[g.turn].out)
    go(room, 'turn', room.opts.tiles.secs, ctx)
  },
  finish(room, ctx, out) {
    const g = room.g
    // Going out wins the value of every tile the others are still holding.
    if (out) for (const s of g.seats) if (s !== out && !s.out) {
      const held = s.rack.reduce((n, t) => n + VALUE[t.l], 0)
      s.score = Math.max(0, s.score - held)
      out.score += held
    }
    for (const s of g.seats) for (const id of s.ids) { const p = byId(room, id); if (p) p.score = s.score }
    go(room, 'final', 0, ctx)
  },
  pass(room, ctx, why) {
    const g = room.g
    g.idle++
    g.last = {seat: g.turn, why}
    tiles.advance(room, ctx)
  },
  act(room, me, m, ctx) {
    const g = room.g, s = g.seats[g.turn]
    if (m.a === 'skip') return tiles.pass(room, ctx, 'skipped')
    need(me && tiles.seatOf(g, me.id), 'You’re in from the next game.')
    need(s.ids.includes(me.id), 'It’s not your turn yet.')
    if (m.a === 'pass') return tiles.pass(room, ctx, 'passed')
    if (m.a === 'swap') {
      const ids = Array.isArray(m.v) ? [...new Set(m.v)] : []
      const chosen = s.rack.filter(t => ids.includes(t.n))
      need(chosen.length && chosen.length === ids.length, 'Pick the letters you want to swap.')
      need(g.pile.length >= chosen.length, g.pile.length ? `Only ${g.pile.length} letters left to swap with.` : 'There are no letters left to swap with.')
      s.rack = s.rack.filter(t => !chosen.includes(t)).concat(g.pile.splice(0, chosen.length))
      for (const t of chosen) g.pile.splice(Math.floor(ctx.rand() * (g.pile.length + 1)), 0, t)
      return tiles.pass(room, ctx, 'swapped')
    }
    if (m.a !== 'place') return false
    need(Array.isArray(m.v) && m.v.length && m.v.length <= RACK, 'Put some tiles on the board first.')
    const used = new Set()
    const placed = m.v.map(x => {
      const t = s.rack.find(r => r.n === x?.n)
      need(t && !used.has(t.n) && Number.isInteger(x.i), 'Those tiles aren’t on your rack.')
      used.add(t.n)
      if (t.l !== '?') return {i: x.i, l: t.l}
      need(typeof x.l === 'string' && /^[A-Z]$/.test(x.l), 'Choose a letter for the blank tile.')
      return {i: x.i, l: x.l, b: true}
    })
    const r = judge(g.board, placed)
    need(!r.err, r.err)
    need(ctx.isWord, 'The word list didn’t load. Try again.')
    const bad = r.words.filter(w => !ctx.isWord(w.word))
    need(!bad.length, bad.length > 1 ? `${bad.map(b => b.word).join(' and ')} aren’t in the word list.` : `${bad[0]?.word} isn’t in the word list.`)
    const cells = g.board.split('')
    for (const t of placed) cells[t.i] = t.b ? t.l.toLowerCase() : t.l
    g.board = cells.join('')
    s.score += r.score
    for (const id of s.ids) { const p = byId(room, id); if (p) p.score = s.score }
    s.rack = s.rack.filter(t => !used.has(t.n)).concat(g.pile.splice(0, used.size))
    g.idle = 0
    g.last = {seat: g.turn, words: r.words, score: r.score, all: r.all, cells: placed.map(t => t.i)}
    if (!s.rack.length) return tiles.finish(room, ctx, s)
    tiles.advance(room, ctx)
  },
  timeout(room, ctx) { if (room.phase === 'turn') tiles.pass(room, ctx, 'timeout') },
  check(room, ctx) {
    if (room.phase !== 'turn') return false
    const s = room.g.seats[room.g.turn]
    if (!s.ids.every(id => { const p = byId(room, id); return !p || away(p, ctx.now) })) return false
    tiles.pass(room, ctx, 'away')
    return true
  },
  joined(room, p) {
    // With teams, someone who arrives late helps the smallest one.
    const g = room.g
    if (room.phase !== 'turn' || !g.teams) return
    const s = g.seats.filter(x => !x.out).sort((a, b) => a.ids.length - b.ids.length)[0]
    s.ids.push(p.id)
    p.score = s.score
  },
  left(room, p, ctx) {
    const g = room.g, s = tiles.seatOf(g, p.id)
    if (!s) return
    s.ids = s.ids.filter(id => id !== p.id)
    if (s.ids.length) return
    s.out = true
    s.label = p.name
    g.pile = shuffle(g.pile.concat(s.rack), ctx)
    s.rack = []
    if (g.seats.filter(x => !x.out).length < 2) return tiles.finish(room, ctx)
    if (g.seats[g.turn] === s) { g.last = {seat: g.turn, why: 'left'}; tiles.advance(room, ctx) }
  },
  view(room, me) {
    const g = room.g, mine = me && tiles.seatOf(g, me.id)
    return {
      teams: g.teams, board: g.board, turn: g.turn, pile: g.pile.length, limit: g.limit, last: g.last,
      seats: g.seats.map(s => ({ids: s.ids, name: tiles.name(room, s) || s.label, score: s.score, held: s.rack.length, turns: s.turns, out: s.out})),
      seat: mine ? g.seats.indexOf(mine) : undefined, rack: mine ? mine.rack : undefined, watching: me ? !mine : undefined, done: []
    }
  }
}

// ---------- Chess ----------

// Two sides, each a list of people. Whoever is first in the list makes the next
// move, then goes to the back of it, so a team takes turns. Most games it's one each.
const LONG_GONE = 60000               // after this, the other side can take the win
const chess = {
  min: 2, floor: 2,
  start(room, ctx) {
    const ids = shuffle(present(room, ctx).map(p => p.id), ctx), all = room.opts.chess.sides === 'teams' || ids.length === 2
    room.g = {n: 0, w: all ? ids.filter((_, i) => i % 2 === 0) : [], b: all ? ids.filter((_, i) => i % 2) : []}
    chess.sit(room, ctx)
  },
  // Everyone finds a seat. With only two of you there's nothing to choose, so it starts.
  sit(room, ctx) {
    const g = room.g
    Object.assign(g, {pos: chessRules.START, moves: [], last: null, offer: null, asked: {}, over: null})
    if (present(room, ctx).length === 2 && g.w.length === 1 && g.b.length === 1) return chess.begin(room, ctx)
    go(room, 'sit', 0, ctx)
  },
  begin(room, ctx) {
    const g = room.g, ms = room.opts.chess.mins * 60000
    Object.assign(g, {
      n: g.n + 1, seen: [chessRules.key(g.pos)], left: ms ? {w: ms, b: ms} : null,
      cast: Object.fromEntries([...g.w, ...g.b].map(id => { const p = byId(room, id); return [id, {name: p.name, piece: p.piece}] }))
    })
    chess.turn(room, ctx)
  },
  // How long the side to move has left. If everyone's phone dropped, their clock is standing still.
  ticking: (room, ctx) => Math.max(1, room.deadline ? room.deadline - ctx.now : room.frozen ?? room.g.left[room.g.pos.t]),
  turn(room, ctx) {
    const {left, pos} = room.g
    go(room, 'turn', left ? left[pos.t] / 1000 : 0, ctx)
    if (left) room.span = room.opts.chess.mins * 60000
  },
  end(room, win, why, ctx) {
    const g = room.g
    if (g.left && why !== 'time') g.left[g.pos.t] = chess.ticking(room, ctx)
    g.over = {win, why}
    g.offer = null
    for (const id of g[win] || []) { const p = byId(room, id); if (p) p.score++ }
    go(room, 'result', 0, ctx)
  },
  next(room, ctx) {
    const g = room.g, ids = present(room, ctx).map(p => p.id), here = side => g[side].filter(id => ids.includes(id))
    need(ids.length >= 2, 'You need 2 phones connected.')
    let w = here('b'), b = here('w') // everybody swaps colours
    if (room.opts.chess.sides === 'teams') {
      for (const id of ids) if (!w.includes(id) && !b.includes(id)) (w.length <= b.length ? w : b).push(id)
    } else if (ids.length === 2) {
      const spare = ids.filter(id => !w.includes(id) && !b.includes(id))
      w = w.slice(0, 1)
      b = b.slice(0, 1)
      if (!w.length) w = spare.splice(0, 1)
      if (!b.length) b = spare.splice(0, 1)
    } else {
      // The winner stays on. After a draw both of them get up.
      if (g.over.win !== 'b') w = []
      if (g.over.win !== 'w') b = []
    }
    g.w = w
    g.b = b
    chess.sit(room, ctx)
  },
  sideOf: (g, me) => me && (g.w.includes(me.id) ? 'w' : g.b.includes(me.id) ? 'b' : null),
  gone(room, ctx) {
    // A side that has left the other one waiting, with nobody connected for a whole minute.
    return ['w', 'b'].find(side => room.g[side].every(id => { const p = byId(room, id); return !p || (!p.on && ctx.now - p.seen > LONG_GONE) }))
  },
  act(room, me, m, ctx) {
    const g = room.g, teams = room.opts.chess.sides === 'teams', side = chess.sideOf(g, me)
    if (m.a === 'next' && room.phase === 'result') return chess.next(room, ctx)
    if (room.phase === 'sit') {
      if (m.a === 'go') {
        need(teams && me && me.id === hostOf(room, ctx.now), 'Only the host can do that.')
        need(g.w.length && g.b.length, 'Each side needs at least one of you.')
        return chess.begin(room, ctx)
      }
      if (m.a !== 'sit') return false
      need(me, 'Sit down from your own phone.')
      need([null, 'w', 'b'].includes(m.v), 'Pick white or black.')
      if (m.v === side) return
      need(!m.v || teams || !g[m.v].length, 'Somebody’s just sat there.')
      for (const s of ['w', 'b']) g[s] = g[s].filter(id => id !== me.id)
      if (m.v) g[m.v].push(me.id)
      if (!teams && g.w.length && g.b.length) chess.begin(room, ctx)
      return
    }
    if (room.phase !== 'turn' || !['move', 'draw', 'nodraw', 'resign', 'claim'].includes(m.a)) return false
    need(side, 'You’re watching this one.')
    const them = chessRules.other(side)
    if (m.a === 'resign') return chess.end(room, them, 'resign', ctx)
    if (m.a === 'claim') {
      need(chess.gone(room, ctx) === them, 'They’re still here.')
      return chess.end(room, side, 'gone', ctx)
    }
    if (m.a === 'nodraw') { if (g.offer === them) g.offer = null; return }
    if (m.a === 'draw') {
      if (g.offer === them) return chess.end(room, null, 'agreed', ctx)
      // One offer for each move, so nobody can pester.
      need(g.asked[side] !== g.moves.length, 'You’ve already asked. Ask again after the next move.')
      g.asked[side] = g.moves.length
      g.offer = side
      return
    }
    need(g.pos.t === side && g[side][0] === me.id, g.pos.t === side ? `It’s ${byId(room, g[side][0])?.name}’s turn on your team.` : 'It’s not your turn yet.')
    const p = m.p || undefined, move = chessRules.moves(g.pos).find(x => x.f === m.f && x.t === m.t && x.p === p)
    need(move, 'That piece can’t go there.')
    const {b} = g.pos, kind = b[move.f].toLowerCase(), castled = kind === 'k' && Math.abs(move.t - move.f) === 2
    const took = b[move.t] !== '.' ? b[move.t].toLowerCase() : kind === 'p' && (move.t - move.f) % 8 ? 'p' : undefined
    if (g.left) g.left[side] = chess.ticking(room, ctx)
    g.moves.push(chessRules.write(g.pos, move))
    g.last = {...move, kind, took, castled: castled || undefined, by: me.id}
    g.pos = chessRules.play(g.pos, move)
    if (g.offer === them) g.offer = null // playing on turns it down
    g[side].push(g[side].shift())
    // Once a pawn has moved or something's been taken, no earlier position can come back.
    const k = chessRules.key(g.pos)
    g.seen = g.pos.h ? [...g.seen, k] : [k]
    const why = chessRules.ending(g.pos, g.seen.filter(x => x === k).length)
    if (why) return chess.end(room, why === 'mate' ? side : null, why, ctx)
    chess.turn(room, ctx)
  },
  timeout(room, ctx) {
    if (room.phase !== 'turn') return
    const g = room.g, them = chessRules.other(g.pos.t)
    g.left[g.pos.t] = 0
    // Running out of time only loses if the other side has something left to win with.
    const lone = [...g.pos.b].every(p => chessRules.sideOf(p) !== them || p.toLowerCase() === 'k')
    chess.end(room, lone ? null : them, 'time', ctx)
  },
  check(room, ctx) {
    const g = room.g, out = id => { const p = byId(room, id); return !p || away(p, ctx.now) }
    if (room.phase === 'sit') {
      if (![...g.w, ...g.b].some(out)) return false
      for (const s of ['w', 'b']) g[s] = g[s].filter(id => !out(id))
      return true
    }
    // In a team, if it's your move and you've gone, somebody else takes it.
    const team = room.phase === 'turn' ? g[g.pos.t] : []
    if (!team.length || !out(team[0]) || team.every(out)) return false
    while (out(team[0])) team.push(team.shift())
    return true
  },
  joined(room, p) {
    const g = room.g
    if (room.phase === 'sit' && room.opts.chess.sides === 'teams') (g.w.length <= g.b.length ? g.w : g.b).push(p.id)
  },
  left(room, p, ctx) {
    const g = room.g, side = chess.sideOf(g, p)
    if (!side || room.phase === 'result') return
    g[side] = g[side].filter(id => id !== p.id)
    if (room.phase === 'turn' && !g[side].length) chess.end(room, chessRules.other(side), 'left', ctx)
  },
  view(room, me, ctx) {
    const g = room.g, live = room.phase === 'turn', left = g.left && {...g.left}
    if (live && left) left[g.pos.t] = chess.ticking(room, ctx)
    return {
      n: g.n, teams: room.opts.chess.sides === 'teams', w: g.w, b: g.b, cast: g.cast, mine: me ? chess.sideOf(g, me) : undefined,
      pos: g.pos, ply: g.moves.length, moves: g.moves.slice(-24), last: g.last, left, mins: room.opts.chess.mins,
      who: live ? g[g.pos.t][0] : undefined, offer: g.offer, asked: me ? g.asked[chess.sideOf(g, me)] === g.moves.length : undefined,
      gone: live ? chess.gone(room, ctx) : undefined, over: g.over, done: []
    }
  }
}

// ---------- Sketch ----------

const INK_LIMIT = 40000
const near = (a, b) => {
  // One letter wrong, missing, added or swapped round.
  if (a === b || Math.abs(a.length - b.length) > 1 || b.length < 4) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const x = a.slice(i), y = b.slice(i)
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}
const squash = s => norm(s).replace(/ /g, '')
const singular = s => s.replace(/s$/, '')

const sketch = {
  floor: 2,
  start(room, ctx) {
    packs(ctx)
    const ids = shuffle(present(room, ctx).map(p => p.id), ctx), laps = room.opts.sketch.turns
    room.g = {order: Array.from({length: laps}, () => ids).flat(), laps, t: -1}
    sketch.choose(room, ctx)
  },
  choose(room, ctx) {
    if (!nextTurn(room, ctx)) return go(room, 'final', 0, ctx)
    const all = packs(ctx).sketch, g = room.g
    g.choices = fresh(room, 'sketch', all.length, 3, ctx).map(i => all[i])
    Object.assign(g, {word: null, got: [], feed: [], gain: {}, hints: [], ink: [], inkId: (g.inkId || 0) + 1, dropped: false})
    go(room, 'choose', 20, ctx)
  },
  draw(room, word, ctx) {
    const g = room.g, secs = room.opts.sketch.secs
    g.word = word
    go(room, 'draw', secs, ctx)
    g.hints = [0.5, 0.75].slice(0, squash(word).length > 4 ? 2 : 1).map(f => Math.round(ctx.now + secs * f * 1000))
    const spots = [...word].map((c, i) => /\p{L}/u.test(c) ? i : -1).filter(i => i >= 0)
    g.show = shuffle(spots, ctx).slice(0, g.hints.length)
  },
  close(room, ctx) {
    const g = room.g
    g.got.forEach((id, i) => { g.gain[id] = [5, 4, 3][i] || 2 })
    if (g.got.length) g.gain[g.who] = Math.min(5, g.got.length + 1)
    for (const id in g.gain) { const p = byId(room, id); if (p) p.score += g.gain[id] }
    go(room, 'shown', 0, ctx)
  },
  act(room, me, m, ctx) {
    const g = room.g
    if (m.a === 'word' && room.phase === 'choose') {
      need(me?.id === g.who, 'It’s not your turn to draw.')
      need(g.choices.includes(m.v), 'Pick one of the three.')
      return sketch.draw(room, m.v, ctx)
    }
    if (m.a === 'guess' && room.phase === 'draw') {
      need(me && me.id !== g.who, 'You’re drawing this one.')
      need(!g.got.includes(me.id), 'You’ve already got it.')
      const text = tidy(m.v, 40)
      need(squash(text), 'Type a guess first.')
      const a = squash(text), b = squash(g.word)
      if (a === b || singular(a) === singular(b)) {
        g.got.push(me.id)
        g.feed.push({id: me.id, ok: true})
        return
      }
      // A near miss would give the answer away, so the others only see that it was close.
      const close = near(a, b) || (b.length > 3 && a.includes(b))
      g.feed.push(close ? {id: me.id, near: true} : {id: me.id, text})
      g.feed = g.feed.slice(-40)
      need(!close, 'So close! Check your spelling.')
      return
    }
    if (m.a === 'skip') return room.phase === 'choose' ? sketch.choose(room, ctx) : room.phase === 'draw' ? sketch.close(room, ctx) : false
    if (m.a === 'next' && room.phase === 'shown') return sketch.choose(room, ctx)
    return false
  },
  timeout(room, ctx) {
    if (room.phase === 'choose') sketch.draw(room, room.g.choices[0], ctx)
    else if (room.phase === 'draw') sketch.close(room, ctx)
  },
  check(room, ctx) {
    const g = room.g, p = byId(room, g.who)
    if (room.phase === 'choose' && (!p || away(p, ctx.now))) { sketch.choose(room, ctx); return true }
    if (room.phase !== 'draw') return false
    if (!p || away(p, ctx.now)) { g.dropped = true; sketch.close(room, ctx); return true }
    const guessers = others(room, g.who)
    if (!g.got.length || !allIn(room, guessers.map(x => x.id), id => g.got.includes(id), ctx)) return false
    sketch.close(room, ctx)
    return true
  },
  left(room, p, ctx) {
    if (p.id === room.g.who && ['choose', 'draw'].includes(room.phase)) return sketch.choose(room, ctx)
    room.g.got = room.g.got.filter(id => id !== p.id)
  },
  view(room, me, ctx) {
    if (room.phase === 'final') return {}
    const g = room.g, mine = me?.id === g.who, over = room.phase === 'shown'
    const knows = over || mine || (me && g.got.includes(me.id))
    const open = g.show?.slice(0, g.hints.filter(t => ctx.now >= t).length) || []
    return {
      who: g.who, left: turnsLeft(room, ctx), inkId: g.inkId, choices: room.phase === 'choose' && mine ? g.choices : undefined,
      word: g.word && knows ? g.word : undefined,
      blanks: room.phase === 'draw' ? [...g.word].map((c, i) => /\p{L}/u.test(c) ? open.includes(i) ? c.toUpperCase() : '_' : c).join('') : undefined,
      done: g.got, feed: g.feed.slice(-12), gain: over ? g.gain : undefined, dropped: g.dropped
    }
  }
}

// Drawing goes round the main rules: it arrives many times a second and
// only needs passing on. Returns the message for the other screens, or null.
export function ink(room, me, m) {
  const g = room.g
  if (room.game !== 'sketch' || room.phase !== 'draw' || me?.id !== g.who || m.s !== room.stage) return null
  const whole = n => Number.isInteger(n)
  const points = p => Array.isArray(p) && p.length % 2 === 0 && p.length <= 4000 && p.every(n => whole(n) && n >= -100 && n <= 1100)
  const size = () => g.ink.reduce((n, s) => n + s.p.length, 0)
  const good = s => s && whole(s.c) && s.c >= 0 && s.c < 12 && whole(s.w) && s.w > 0 && s.w < 120 && points(s.p) && s.p.length
  if (m.k === 'line') {
    if (!good(m) || g.ink.length > 1500 || size() > INK_LIMIT) return null
    g.ink.push({c: m.c, w: m.w, p: m.p.slice()})
    return {t: 'ink', k: 'line', c: m.c, w: m.w, p: m.p}
  }
  if (m.k === 'more') {
    if (!g.ink.length || !points(m.p) || size() > INK_LIMIT) return null
    g.ink.at(-1).p.push(...m.p)
    return {t: 'ink', k: 'more', p: m.p}
  }
  if (m.k === 'undo') { g.ink.pop(); return {t: 'ink', k: 'undo'} }
  if (m.k === 'clear') { g.ink = []; return {t: 'ink', k: 'clear'} }
  if (m.k === 'from') {
    if (!whole(m.from) || m.from < 0 || m.from > g.ink.length || !Array.isArray(m.v) || m.from + m.v.length > 1500 || !m.v.every(good)) return null
    const v = m.v.map(s => ({c: s.c, w: s.w, p: s.p.slice()}))
    g.ink = g.ink.slice(0, m.from).concat(v)
    return {t: 'ink', k: 'from', from: m.from, v}
  }
  if (m.k === 'all') {
    // After a dropped connection the artist's phone sends the whole picture again.
    if (!Array.isArray(m.v) || m.v.length > 1500 || !m.v.every(good) || m.v.reduce((n, s) => n + s.p.length, 0) > INK_LIMIT + 4000) return null
    g.ink = m.v.map(s => ({c: s.c, w: s.w, p: s.p.slice()}))
    return allInk(room)
  }
  return null
}
export const allInk = room => ({t: 'ink', k: 'all', id: room.g.inkId, v: room.g.ink || []})

const GAMES = {alibi, quiz, bluff, forehead, tiles, sketch, chess}
export const GAME_IDS = Object.keys(GAMES)
