// One ride with friends: who is in it, whose ride it is, and the games they play together. There is nothing of Cloudflare's in here, so it
// can all be tested with a pretend clock. worker.js gives it the real sockets, storage and alarm, through `out`:
//   send(id, data)  all(data, except)  shut(id, why)  save(key, value)  drop(key)  clear()  alive(id)  rude(name)  dice()
// and `house`, how many can come from one address, if not thirty.
import { VERSION, OLDEST, MOST, CALLS, GAMES, chasers, checkName, sound, unpackHorse, carry, words } from '../both.js'
import { pack, unpack } from '../../../src/look.js'

export const GRACE = 60000      // a dropped phone has this long to come back as the same rider
const QUIET = 10000             // a phone that has said nothing for this long has dropped, even if its line still looks open
const HANDOVER = 12000          // how long the host can be away before somebody else looks after the ride
const MISSED = 5000             // how long a game waits for somebody whose signal has gone
const DOZING = { tag: 12000, hide: 30000 } // somebody who is chasing and hasn't moved for this long has put the phone down, so somebody else takes over
const SLACK = 6                 // each phone sees the others a little late, so the server allows this many metres more than the phones do
const KEEP = 3 * 3600e3         // an empty ride is kept this long, for a friend who opens the link late
const HOUSE = 30                // riders from one address, so that one phone can never fill a ride
export const paces = n => n <= 4 ? 100 : n <= 8 ? 120 : n <= 16 ? 160 : n <= 28 ? 200 : 240 // the shortest time between messages from one phone, for so many riders
const PASS = /^[0-9a-f]{32}$/, clamp = (v, a, b) => v < a ? a : v > b ? b : v

export class Room {
  constructor(out, saved = {}, now = Date.now()) {
    this.out = out; const r = saved.room; this.riders = new Map(); this.r = r ? { code: r.code, open: r.open, maker: r.maker, host: r.host, next: r.next, empty: r.empty, banned: r.banned, game: r.game || null, games: r.games || 0, went: r.went || {} } : null; this.fresh()
    for (const x of saved.riders || []) this.riders.set(x.id, this.rider(x, now)); for (const x of this.riders.values()) x.c ??= this.colour()
  }
  fresh() { this.queue = []; this.flushed = this.last = this.ticked = this.looked = 0; this.gap = 100; this.slow = 1; this.told = 0; this.banned = new Set(this.r?.banned) }
  // A rider, as kept in storage, with what only matters while the ride is awake: the last place it was, and how much it may still say.
  rider(x, now) { return { ...x, door: '', seen: now, wire: null, at: 0, talk: 30, moves: 40, filled: now, bad: 0, said: 0 } }
  get here() { let n = 0; for (const x of this.riders.values()) if (!x.went) n++; return n }
  save() { this.out.save('room', this.r) }
  keep(x) { this.out.save('r' + x.id, { id: x.id, pass: x.pass, name: x.name, look: x.look, c: x.c, since: x.since, ready: x.ready, went: x.went, old: x.old }) }
  tell(...what) { this.out.all(JSON.stringify(what)) }
  say(id, ...what) { this.out.send(id, JSON.stringify(what)) }
  view(x) { return { id: x.id, name: x.name, look: x.look, c: x.c, ready: x.ready, here: !x.went } }
  colour() { const used = new Set([...this.riders.values()].map(x => x.c)); let c = 0; while (used.has(c)) c++; return c } // the first balloon nobody has

  // Makes the ride. False if that code is in use.
  open({ code, maker }, now) { if (this.r) return false; this.r = { code, open: true, maker: PASS.test(maker) ? maker : '', host: 0, next: 1, empty: now, game: null, games: 0, went: {} }; this.fresh(); this.save(); return true }

  /* ---------- coming and going ---------- */
  // A phone says hello. Gives back { id } or { bye: why }.
  hello(m, door, now) {
    const r = this.r; if (!r) return { bye: 'gone' }; if (!m || !(m.v >= OLDEST && m.v <= VERSION)) return { bye: 'old' }; if (!PASS.test(m.pass) || this.banned.has(m.pass)) return { bye: 'shut' }
    let x = [...this.riders.values()].find(x => x.pass === m.pass); const back = !!x
    if (x) { x.seen = now; x.went = 0; x.old = m.v < 3; if (m.look) x.look = pack(unpack(words(m.look))) }
    else {
      if (!r.open && m.pass !== r.maker) return { bye: 'shut' }
      if ([...this.riders.values()].filter(x => x.door === door && !x.went).length >= (this.out.house || HOUSE)) return { bye: 'full' }
      if (this.riders.size >= MOST) { const old = [...this.riders.values()].filter(x => x.went).sort((a, b) => a.went - b.went)[0]; if (!old) return { bye: 'full' }; this.remove(old, now, 'away') }
      while (this.riders.has(r.next) || !r.next) r.next = (r.next + 1) % 250; const id = r.next; r.next = (r.next + 1) % 250; delete r.went[id]
      x = this.rider({ id, pass: m.pass, name: '', look: pack(unpack(words(m.look))), c: this.colour(), since: now, ready: false, went: 0, old: m.v < 3 }, now); x.name = this.name(m.name, x); this.riders.set(id, x); r.empty = 0; this.save()
    }
    x.door = door; x.seen = now; this.keep(x); this.out.all(JSON.stringify(['+', this.view(x)]), x.id); this.lead(now)
    return { id: x.id, back, hi: () => { this.welcome(x, now); this.pace(); this.check(now) } }
  }
  welcome(x, now) {
    const r = this.r, before = x.old ? { kind: 'casual', rounds: 1, phase: 'gather', show: 0, round: 0, seed: 0, left: 0, log: 0, mine: '', rows: null } : {} // what a page from before the games expects to be told
    this.say(x.id, 'hi', { v: VERSION, me: x.id, code: r.code, open: r.open, host: r.host, every: this.every, game: this.state(now), riders: [...this.riders.values()].map(x => this.view(x)), ...before })
    const last = [...this.riders.values()].filter(y => y.wire && y !== x); if (last.length) this.out.send(x.id, this.frame(last.map(y => [y.id, y.wire]))) // where everybody is
  }
  // A name that is rude, silly or already in this ride is changed, not refused. Nobody should be kept out by it.
  name(text, x) {
    const c = checkName(text), used = new Set([...this.riders.values()].filter(y => y !== x).map(y => y.name.toLowerCase())); let name = c.say || this.out.rude(c.name) ? 'Rider ' + x.id : c.name; if (used.has(name.toLowerCase())) for (let i = 2; ; i++) if (!used.has(`${name} ${i}`.toLowerCase())) { name += ' ' + i; break }
    return name
  }
  dropped(id, now) { const x = this.riders.get(id); if (!x || x.went) return; x.went = now; this.keep(x); this.tell('here', id, 0); this.lead(now) }
  back(x, now) { x.seen = now; x.went = 0; this.keep(x); this.tell('here', x.id, 1); this.lead(now) }
  remove(x, now, why) {
    if (!this.riders.has(x.id)) return; this.riders.delete(x.id); this.out.drop('r' + x.id); const r = this.r; if (r.game?.who[x.id]) { delete r.game.who[x.id]; this.save() }
    this.tell('-', x.id); if (why) this.out.shut(x.id, why); if (!this.riders.size) { r.empty = now; r.game = null; this.save() } else { this.lead(now); this.pace(); this.looked = 0; this.check(now) }
  }
  // Whoever made the ride looks after it. While they are away it is whoever has been there longest.
  lead(now) {
    const r = this.r, all = [...this.riders.values()], here = all.filter(x => !x.went).sort((a, b) => a.since - b.since), had = this.riders.get(r.host), maker = here.find(x => x.pass === r.maker)
    const to = maker || (had && (!had.went || now - had.went < HANDOVER) ? had : here[0] || had); if (to && to.id !== r.host) { r.host = to.id; this.save(); this.tell('host', to.id) }
  }
  get every() { return Math.round(paces(this.here) * this.slow) }
  pace() { const e = this.every; if (e !== this.told) { this.told = e; this.tell('pace', e) } }

  /* ---------- moving about ---------- */
  // Every phone may send sixteen places and four other things a second, with some to spare after a gap. One that keeps shouting is shown out.
  fill(x, now) { const s = Math.max(0, now - x.filled) / 1000; x.filled = now; x.moves = Math.min(40, x.moves + s * 16); x.talk = Math.min(40, x.talk + s * 4); x.bad = Math.max(0, x.bad - s * 3) }
  // Where a horse is. It goes out to everyone else as it came, marked with the rider's number, which the phone has no say in.
  move(id, bytes, now) {
    const x = this.riders.get(id); if (!x) return; this.fill(x, now); if (x.moves < 1 || !sound(new DataView(bytes))) { if (++x.bad > 400) this.remove(x, now, 'shut'); return } x.moves--
    x.seen = now; if (x.went) this.back(x, now); if (!x.ready) { x.ready = true; this.keep(x); this.tell('+', this.view(x)) } this.enter(x, now)
    x.wire = new Uint8Array(bytes); x.at = now; this.queue.push([id, x.wire]); this.gap += (Math.min(500, now - this.last) - this.gap) * .08; this.last = now
    if (this.gap > 33 || now - this.flushed >= 40) this.flush(now); this.tick(now) // in a busy ride several horses share a message. The next one is along at once, so nothing waits on a timer
  }
  frame(list) { const b = new Uint8Array(list.reduce((n, [, w]) => n + w.length + 1, 0)); let at = 0; for (const [id, w] of list) { b[at] = id; b.set(w, at + 1); at += w.length + 1 } return b }
  flush(now) { if (!this.queue.length) return; const only = this.queue.every(q => q[0] === this.queue[0][0]) ? this.queue[0][0] : 0; this.out.all(this.frame(this.queue), only); this.queue = []; this.flushed = now }
  // Where a horse has got to by now, from the last that was heard of it.
  place(x, now) { if (!x.wire) return null; const w = x.wire, a = {}; unpackHorse(new DataView(w.buffer, w.byteOffset, w.byteLength), 0, a); return carry(a, clamp((now - x.at) / 1000, 0, .6), {}) }

  /* ---------- everything else a phone can say ---------- */
  text(id, text, now) {
    const x = this.riders.get(id), r = this.r; if (!x || !r) return; this.fill(x, now); if (x.talk < 1 || text.length > 600) { if (++x.bad > 400) this.remove(x, now, 'shut'); return } x.talk--; x.seen = now; if (x.went) this.back(x, now)
    let m; try { m = JSON.parse(text) } catch { return } if (!Array.isArray(m)) return; const [what, a] = m, host = id === r.host, no = say => this.say(id, 'no', say)
    if (what === 'got') { if (Number.isInteger(a)) this.got(x, a, now); return this.tick(now) }
    if (what === 'say') { if (Number.isInteger(a) && CALLS[a] && now - x.said > 900) { x.said = now; this.tell('say', id, a) } return }
    if (what === 'me' && a && typeof a === 'object') { if (a.look) x.look = pack(unpack(words(a.look))); if (a.name) x.name = this.name(a.name, x); if ('ready' in a) x.ready = !!a.ready; this.keep(x); this.tell('+', this.view(x)); return }
    if (what === 'bye') { if (x.pass === r.maker) { r.maker = ''; this.save() } this.remove(x, now, 'left'); return }
    if (['play', 'stop', 'set', 'out', 'start'].includes(what)) {
      if (!host) return no('Only the host can do that.')
      if (what === 'out') { const y = this.riders.get(a); if (y && y !== x) { this.banned.add(y.pass); r.banned = [...this.banned].slice(-50); this.save(); this.remove(y, now, 'shut') } return }
      if (what === 'set' && a && typeof a === 'object') { if ('open' in a) r.open = !!a.open; this.save(); this.tell('set', { open: r.open }); return }
      if (what === 'start') return no('Shows have gone. Refresh the page for the new games.')
      if (what === 'stop') this.finish('stop', now)
      if (what === 'play' && Object.keys(GAMES).includes(a) && !this.on) { const who = this.players; if (who.length < 2) return no('You need at least two riders.'); this.begin(a, who, now) }
    }
    this.tick(now)
  }

  /* ---------- games ---------- */
  // r.game: { kind, n, phase: 'ready' | 'play' | 'over', at: when it's on, ends, why: what ended it, rows, who: { rider: { on, since, time, got, times, found, first, late } } }
  //   on: chasing, or looking    since: when they began to    time: how long they have chased for    got: how many they have caught    times: how often they have been
  //   caught    found: how long they stayed hidden    first: started by looking    late: came in the middle
  get on() { return !!this.r?.game && this.r.game.phase !== 'over' }
  get players() { return [...this.riders.values()].filter(x => x.ready && !x.went && !x.old) }
  begin(kind, who, now) {
    const r = this.r, G = GAMES[kind], g = r.game = { kind, n: ++r.games, phase: 'ready', at: now + G.ready, ends: now + G.ready + G.lasts, why: '', rows: null, who: {} }
    for (const x of who) g.who[x.id] = { on: 0, since: g.at, time: 0, got: 0, times: 0, found: 0, first: 0, late: 0 }
    // Everybody has a turn at going first: it goes to whoever has waited longest for one
    for (const [, , x] of who.map(x => [r.went[x.id] || 0, this.out.dice(), x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, chasers(who.length))) { Object.assign(g.who[x.id], { on: 1, first: 1 }); r.went[x.id] = g.n }
    this.changed('start', now); for (const x of this.riders.values()) if (x.old && !x.went) this.say(x.id, 'no', 'Refresh the page to play. Clear Round has new games.')
  }
  // Somebody who arrives in the middle. In hide and seek there's nowhere left to hide once the looking has begun, so they help to look.
  enter(x, now) { const g = this.r.game; if (!this.on || g.who[x.id] || x.old) return; const play = g.phase === 'play'; g.who[x.id] = { on: play && g.kind === 'hide' ? 1 : 0, since: now, time: 0, got: 0, times: 0, found: 0, first: 0, late: play ? 1 : 0 }; this.changed('in', now, { who: x.id }) }
  state(now) { const g = this.r.game; return g && { kind: g.kind, n: g.n, phase: g.phase, left: g.at - now, ends: g.ends - now, why: g.why, rows: g.rows, who: Object.entries(g.who).map(([id, a]) => [+id, a.on, now - a.since, a.got, a.found, a.first, a.late]) } }
  changed(what, now, more = {}) { this.save(); this.tell('game', this.state(now), { what, ...more }) }
  // A phone says its rider has caught somebody. Chasing is done by what the chaser sees, and this makes sure that it could be so.
  got(x, id, now) {
    this.turn(now); const g = this.r.game, y = this.riders.get(id), a = g?.who[x.id], b = g?.who[id]; if (!this.on || g.phase !== 'play' || !y || !a?.on || !b || b.on) return; const G = GAMES[g.kind], tag = g.kind === 'tag'
    if (tag && ((a.times && now - a.since < G.held * .8) || now < (b.safe || 0))) return; const p = this.place(x, now), q = this.place(y, now); if (p && q && Math.hypot(p.x - q.x, p.z - q.z) > G.reach + SLACK) return
    a.got++; b.on = 1; b.since = now; if (tag) { a.on = 0; a.time += now - a.since; a.safe = now + G.safe * .8; b.times++ } else b.found = Math.max(1, now - g.at)
    this.looked = now; if (!tag && !this.hidden(now).length) return this.finish('all', now, { by: x.id, who: id }); this.changed('got', now, { by: x.id, who: id })
  }
  still(id, now) { const x = this.riders.get(+id); return !!x && (!x.went || now - x.went < MISSED) } // here, or only just gone
  hidden(now) { const g = this.r.game; return Object.keys(g.who).filter(id => !g.who[id].on && this.still(id, now)) }
  turn(now) { const g = this.r.game; if (this.on && g.phase === 'ready' && now >= g.at) { g.phase = 'play'; for (const a of Object.values(g.who)) a.since = Math.max(a.since, g.at); this.changed('go', now) } }
  // Is it over? Is there still somebody to chase, and somebody chasing?
  check(now) {
    if (!this.on) return; this.turn(now); const g = this.r.game; if (g.phase === 'play' && now >= g.ends) return this.finish('time', now); if (now - this.looked < 250) return; this.looked = now
    const here = Object.keys(g.who).filter(id => this.still(id, now)); if (here.length < 2) return this.finish('few', now); const free = here.filter(id => !g.who[id].on); if (!free.length && g.kind === 'hide') return this.finish(g.phase === 'play' ? 'all' : 'few', now)
    if (!free.length) { const [id, a] = here.map(id => [id, g.who[id]]).sort((p, q) => p[1].since - q[1].since)[0]; a.on = 0; a.time += Math.max(0, now - a.since); return this.changed('swap', now, { who: +id }) } // only chasers are left, so one of them is let off
    const awake = id => { const a = g.who[id], x = this.riders.get(+id); return g.phase !== 'play' || now - Math.max(a.since, x.at) < DOZING[g.kind] }, on = here.filter(id => g.who[id].on); if (on.some(awake)) return
    const pick = free.filter(id => g.kind === 'hide' || g.phase !== 'play' || now - this.riders.get(+id).at < 10000), list = pick.length ? pick : on.length ? [] : free; if (!list.length) return; const id = list[Math.floor(this.out.dice() * list.length)], a = g.who[id] // whoever was chasing has gone, or gone to sleep
    if (g.kind === 'tag') for (const k of on) { const b = g.who[k]; b.on = 0; b.time += now - b.since; b.safe = now + GAMES.tag.safe } a.on = 1; a.since = Math.max(now, g.at); if (g.kind === 'hide') a.first = 1; this.changed('swap', now, { who: +id })
  }
  finish(why, now, more) {
    const g = this.r.game; if (!this.on) return; if (g.phase === 'play') for (const a of Object.values(g.who)) if (a.on) a.time += now - a.since; g.phase = 'over'; g.why = why; g.ends = now
    if (why === 'time' || why === 'all') {
      const list = Object.entries(g.who).map(([id, a]) => ({ ...a, x: this.riders.get(+id) })).filter(a => a.x), tag = g.kind === 'tag', last = a => a.late || (!tag && a.first) ? 1 : 0, score = a => tag ? a.time : a.found ? -a.found : -1e9 // least time chasing, or longest hidden, comes first
      list.sort((a, b) => last(a) - last(b) || score(a) - score(b) || a.times - b.times || b.got - a.got); g.rows = list.map(a => ({ id: a.x.id, name: a.x.name, c: a.x.c, time: Math.round(a.time), got: a.got, times: a.times, found: Math.round(a.found), first: a.first, late: a.late }))
      g.rows.forEach((v, i) => { const u = g.rows[i - 1]; v.place = last(v) ? 0 : u && !last(u) && score(u) === score(v) ? u.place : i + 1 })
    }
    this.changed('over', now, more)
  }

  /* ---------- the clock ---------- */
  // Called with every message, and by the alarm for when nobody is sending anything.
  tick(now, all) {
    const r = this.r; if (!r) return; this.check(now)
    if (!all && now - this.ticked < 500) return; this.ticked = now
    for (const x of [...this.riders.values()]) {
      if (!x.went && now - x.seen > QUIET) { const a = this.out.alive(x.id); if (a > x.seen) x.seen = a; if (now - x.seen > QUIET) this.dropped(x.id, x.seen) }
      if (x.went && now - x.went >= GRACE) this.remove(x, now, 'away')
    }
    if (this.riders.size) this.lead(now); else if (r.empty && now - r.empty >= KEEP) { this.r = null; this.out.clear() }
  }
  // When the alarm should go, in case nobody sends anything before then.
  due(now) {
    const r = this.r, g = r?.game; if (!r) return 0; if (!this.riders.size) return r.empty + KEEP; let t = now + 600000; if (this.on) t = g.phase === 'ready' ? g.at : g.ends
    for (const x of this.riders.values()) if (x.went) { t = Math.min(t, x.went + GRACE); if (this.on && g.who[x.id] && x.went + MISSED > now) t = Math.min(t, x.went + MISSED + 20) } return Math.max(now + 20, t)
  }
}
