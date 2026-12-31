// One ride with friends: who is in it, whose ride it is, and how a show runs. There is nothing of Cloudflare's in here, so it can all be
// tested with a pretend clock. worker.js gives it the real sockets, storage and alarm, through `out`:
//   send(id, data)  all(data, except)  shut(id, why)  save(key, value)  drop(key)  clear()  alive(id)  course(seed, round)  rude(name)  dice()  soon(fn)
// and `house`, how many can come from one address, if not thirty.
import { VERSION, MOST, ROUNDS, CALLS, Sheet, checkName, overTime, par, sound, words } from '../both.js'
import { order, write, readLog, NEXT_FENCE } from '../../../game/src/rules.js'
import { pack, unpack } from '../../../game/src/look.js'

export const GRACE = 60000      // a dropped phone has this long to come back as the same rider
const QUIET = 10000             // a phone that has said nothing for this long has dropped, even if its line still looks open
const HANDOVER = 12000          // how long the host can be away before somebody else looks after the ride
const COUNT = 10000             // the countdown before a round
const LATEST = 2500             // somebody who arrives with less of the countdown left than this watches instead
const SPARE = 10000             // how much longer than the phone the server waits before it says somebody has run out of time
const LAG = 25000               // how far a phone's own clock can fall behind in a round before it is put right. Weak phones do run slow
const KEEP = 3 * 3600e3         // an empty ride is kept this long, for a friend who opens the link late
const LONGEST = 12              // rounds, for last one standing
const HOUSE = 30                // riders from one address, so that one phone can never fill a ride
export const paces = n => n <= 4 ? 100 : n <= 8 ? 120 : n <= 16 ? 160 : n <= 28 ? 200 : 240 // the shortest time between messages from one phone, for so many riders
const PASS = /^[0-9a-f]{32}$/

export class Room {
  constructor(out, saved = {}, now = Date.now()) {
    this.out = out; this.r = saved.room || null; this.riders = new Map(); this.fresh()
    for (const x of saved.riders || []) this.riders.set(x.id, this.rider(x, now))
  }
  fresh() { this.queue = []; this.flushed = this.last = this.ticked = 0; this.gap = 100; this.slow = 1; this.told = 0; this.pars = new Map(); this.banned = new Set(this.r?.banned) }
  // A rider, as kept in storage, with what only matters while the ride is awake: its card, the last place it was, and how much it may still say.
  rider(x, now) { return { ...x, sheet: new Sheet(x.log ? readLog(x.log) : []), door: '', seen: now, wire: null, talk: 30, moves: 40, filled: now, bad: 0, wrongs: 0, lost: 0, said: 0, get card() { return this.sheet.card } } }
  get here() { let n = 0; for (const x of this.riders.values()) if (!x.went) n++; return n }
  save() { this.out.save('room', this.r) }
  keep(x) { this.out.save('r' + x.id, { id: x.id, pass: x.pass, name: x.name, look: x.look, since: x.since, in: x.in, lane: x.lane, ready: x.ready, went: x.went, heard: x.heard, log: write(x.card.log) }) }
  tell(...what) { this.out.all(JSON.stringify(what)) }
  say(id, ...what) { this.out.send(id, JSON.stringify(what)) }
  view(x) { return { id: x.id, name: x.name, look: x.look, points: x.card.points, fence: x.card.fence, ms: x.card.ms, round: x.card.round, out: x.card.out, ready: x.ready, here: !x.went, in: x.in, lane: x.lane } }

  // Makes the ride. False if that code is in use.
  open({ code, kind, rounds, maker }, now) {
    if (this.r) return false; this.r = { code, kind: kind === 'show' ? 'show' : 'casual', rounds: ROUNDS.includes(rounds) ? rounds : 1, open: true, maker: PASS.test(maker) ? maker : '', host: 0, phase: 'gather', show: 0, round: 0, seed: 0, at: 0, ends: 0, next: 1, empty: now, past: [], rows: null }
    this.fresh(); this.save(); return true
  }

  /* ---------- coming and going ---------- */
  // A phone says hello. Gives back { id } or { bye: why }.
  hello(m, door, now) {
    const r = this.r; if (!r) return { bye: 'gone' }; if (!m || m.v !== VERSION) return { bye: 'old' }; if (!PASS.test(m.pass) || this.banned.has(m.pass)) return { bye: 'shut' }
    let x = [...this.riders.values()].find(x => x.pass === m.pass); const back = !!x
    if (x) { this.lostFor(x, now, true); x.went = 0; if (m.look) x.look = pack(unpack(words(m.look))) }
    else {
      if (!r.open && m.pass !== r.maker) return { bye: 'shut' }
      if ([...this.riders.values()].filter(x => x.door === door && !x.went).length >= (this.out.house || HOUSE)) return { bye: 'full' }
      if (this.riders.size >= MOST) { const old = [...this.riders.values()].filter(x => x.went).sort((a, b) => a.went - b.went)[0]; if (!old) return { bye: 'full' }; this.remove(old, now, 'away') }
      while (this.riders.has(r.next) || !r.next) r.next = (r.next + 1) % 250; const id = r.next; r.next = (r.next + 1) % 250
      const late = r.phase === 'round' || (r.phase === 'countdown' && (r.round > 1 || r.at - now < LATEST))
      x = this.rider({ id, pass: m.pass, name: '', look: pack(unpack(words(m.look))), since: now, in: r.phase === 'countdown' && !late, lane: -1, ready: false, went: 0, heard: r.at, log: '' }, now)
      if (x.in) x.lane = 1 + Math.max(-1, ...[...this.riders.values()].map(x => x.lane)); x.name = this.name(m.name, x); this.riders.set(id, x); r.empty = 0; this.save()
    }
    x.door = door; x.seen = now; this.keep(x); this.out.all(JSON.stringify(['+', this.view(x)]), x.id); this.lead(now)
    return { id: x.id, back, hi: () => { this.welcome(x, now); this.pace() } }
  }
  welcome(x, now) {
    const r = this.r; this.say(x.id, 'hi', { v: VERSION, me: x.id, code: r.code, kind: r.kind, rounds: r.rounds, open: r.open, host: r.host, phase: r.phase, show: r.show, round: r.round, seed: r.seed, left: r.at - now, every: this.every, log: x.card.log.length, mine: write(x.card.log), rows: r.phase === 'over' ? r.rows : null, riders: [...this.riders.values()].map(x => this.view(x)) })
    const last = [...this.riders.values()].filter(y => y.wire && y !== x); if (last.length) this.out.send(x.id, this.frame(last.map(y => [y.id, y.wire]))) // where everybody is
  }
  // A name that is rude, silly or already in this ride is changed, not refused. Nobody should be kept out by it.
  name(text, x) {
    const c = checkName(text), used = new Set([...this.riders.values()].filter(y => y !== x).map(y => y.name.toLowerCase())); let name = c.say || this.out.rude(c.name) ? 'Rider ' + x.id : c.name; if (used.has(name.toLowerCase())) for (let i = 2; ; i++) if (!used.has(`${name} ${i}`.toLowerCase())) { name += ' ' + i; break }
    return name
  }
  lostFor(x, now, new_) { if (x.went || new_) x.lost += now - (x.went || x.seen) + 2000; x.seen = now } // time without a signal, which explains news that comes late
  dropped(id, now) { const x = this.riders.get(id); if (!x || x.went) return; x.went = now; this.keep(x); this.tell('here', id, 0); this.lead(now) }
  back(x, now) { this.lostFor(x, now); x.went = 0; this.keep(x); this.tell('here', x.id, 1); this.lead(now) }
  remove(x, now, why) {
    if (!this.riders.has(x.id)) return; this.riders.delete(x.id); this.out.drop('r' + x.id); const r = this.r
    if (x.in && ['countdown', 'round'].includes(r.phase) && x.card.log.length) { r.past.push({ ...this.row(x), out: x.card.out || 'left', here: false }); this.save() }
    this.tell('-', x.id); if (why) this.out.shut(x.id, why); if (!this.riders.size) { r.empty = now; r.phase = r.phase === 'over' ? 'over' : 'gather'; this.save() } else { this.lead(now); this.pace(); this.settle(now) }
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
    x.seen = now; if (x.went) this.back(x, now); if (!x.ready) { x.ready = true; this.keep(x); this.tell('+', this.view(x)) }
    x.wire = new Uint8Array(bytes); this.queue.push([id, x.wire]); this.gap += (Math.min(500, now - this.last) - this.gap) * .08; this.last = now
    if (this.gap > 33 || now - this.flushed >= 40) this.flush(now); this.tick(now) // in a busy ride several horses share a message. The next one is along at once, so nothing waits on a timer
  }
  frame(list) { const b = new Uint8Array(list.reduce((n, [, w]) => n + w.length + 1, 0)); let at = 0; for (const [id, w] of list) { b[at] = id; b.set(w, at + 1); at += w.length + 1 } return b }
  flush(now) { if (!this.queue.length) return; const only = this.queue.every(q => q[0] === this.queue[0][0]) ? this.queue[0][0] : 0; this.out.all(this.frame(this.queue), only); this.queue = []; this.flushed = now }

  /* ---------- everything else a phone can say ---------- */
  text(id, text, now) {
    const x = this.riders.get(id), r = this.r; if (!x || !r) return; this.fill(x, now); if (x.talk < 1 || text.length > 600) { if (++x.bad > 400) this.remove(x, now, 'shut'); return } x.talk--; x.seen = now; if (x.went) this.back(x, now)
    let m; try { m = JSON.parse(text) } catch { return } if (!Array.isArray(m)) return; const [what, a, b] = m, host = id === r.host, no = say => this.say(id, 'no', say)
    if (what === 'f') return this.fence(x, m, now)
    if (what === 'say') { if (Number.isInteger(a) && CALLS[a] && now - x.said > 900) { x.said = now; this.tell('say', id, a) } return }
    if (what === 'me' && a && typeof a === 'object') { if (a.look) x.look = pack(unpack(words(a.look))); if (a.name && (!x.in || ['gather', 'over'].includes(r.phase))) x.name = this.name(a.name, x); if ('ready' in a) x.ready = !!a.ready; this.keep(x); this.tell('+', this.view(x)); return }
    if (what === 'bye') { if (x.pass === r.maker) { r.maker = ''; this.save() } this.remove(x, now, 'left'); return }
    if (what === 'start' || what === 'set' || what === 'out') {
      if (!host) return no('Only the host can do that.')
      if (what === 'out') { const y = this.riders.get(a); if (y && y !== x) { this.banned.add(y.pass); r.banned = [...this.banned].slice(-50); this.save(); this.remove(y, now, 'shut') } return }
      if (what === 'set' && a && typeof a === 'object') {
        if ('open' in a) r.open = !!a.open; if (['gather', 'over'].includes(r.phase)) { if (['casual', 'show'].includes(a.kind)) r.kind = a.kind; if (ROUNDS.includes(a.rounds)) r.rounds = a.rounds }
        this.save(); this.tell('set', { kind: r.kind, rounds: r.rounds, open: r.open }); return
      }
      if (what === 'start') { if (!['gather', 'over'].includes(r.phase)) return; if (r.kind !== 'show') return no('This is a casual ride.'); if (this.here < 2) return no('You need at least two riders.'); this.start(now) }
    }
    this.tick(now)
  }

  /* ---------- a show ---------- */
  parOf(round) { const k = this.r.seed + ':' + round; if (!this.pars.has(k)) this.pars.set(k, par(this.out.course(this.r.seed, round))); return this.pars.get(k) }
  get inIt() { return [...this.riders.values()].filter(x => x.in && !x.card.out) } // still riding for it
  start(now) {
    const r = this.r; r.show++; r.seed = 1 + Math.floor(this.out.dice() * 2147483646); r.past = []; r.rows = null; this.pars.clear()
    for (const x of this.riders.values()) { x.in = !x.went; x.sheet = new Sheet(); x.wrongs = 0 } this.count(1, now)
  }
  count(round, now) {
    const r = this.r; r.phase = 'countdown'; r.round = round; r.at = now + COUNT; let lane = 0; for (const x of [...this.riders.values()].sort((a, b) => a.since - b.since)) { x.lane = x.in && !x.card.out ? lane++ : -1; x.lost = 0; x.heard = r.at; this.keep(x) }
    this.save(); this.tell('go', { show: r.show, round, rounds: r.rounds, seed: r.seed, left: COUNT, riders: [...this.riders.values()].map(x => this.view(x)) }); this.out.soon(() => { if (this.r?.round === round) this.parOf(round) }) // laying out the course takes a moment, so not while anybody is waiting to hear
  }
  // Something happened at a fence: ['f', show, which one this is, what, ms, seconds over]. The server adds up the points itself and tells everyone.
  fence(x, [, show, i, what, ms, over = 0], now) {
    const r = this.r, sheet = x.sheet; if (r.phase === 'countdown' && now >= r.at) this.tick(now, true); if (show !== r.show || r.phase !== 'round' || !x.in || x.card.out || x.card.round > r.round || i !== x.card.log.length) return
    const p = this.parOf(r.round), gone = now - r.at; if (!sheet.fits(what, ms, p) || sheet.ms + ms > gone + 1500) return this.wrong(x, now) // nobody has ridden for longer than the round has been going
    const short = Math.round(gone - sheet.ms - ms - x.lost - LAG); if (short > 0) ms += short // nor for much less, so a clock that has been slowed down is put right
    this.add(x, what, ms, what === 'e' ? overTime(sheet.ms + ms, p.allowed, over) : 0, now)
  }
  add(x, what, ms, over, now) { const was = x.card.points; x.sheet.put(what, ms, over); x.heard = now; this.keep(x); const c = x.card; this.tell('f', x.id, c.log.length, what, c.points, c.fence, c.ms, c.round, c.out, c.points - was, ms); this.settle(now) }
  wrong(x, now) { if (++x.wrongs >= 5) this.rule(x, 'q', now); else this.say(x.id, 'again', x.card.log.length) } // asks the phone to send again from there
  rule(x, what, now) { this.add(x, what, Math.max(0, Math.round(now - x.heard)), 0, now) } // the server's own ruling: out of time, or retired
  row(x) { const c = x.card; return { id: x.id, name: x.name, look: x.look, points: c.points, ms: c.ms, fence: c.fence, round: c.round, out: c.out, here: !x.went } }
  rows() {
    const last = this.r.rounds === 'last', list = [...[...this.riders.values()].filter(x => x.in).map(x => this.row(x)), ...this.r.past].sort((a, b) => (last ? b.round - a.round : 0) || order(a, b))
    list.forEach((v, i) => { const u = list[i - 1]; v.place = u && u.points === v.points && u.ms === v.ms && (!last || u.round === v.round) ? u.place : i + 1 }); return list
  }
  // Is the round over? If so, on to the next one, or to the result.
  settle(now) {
    const r = this.r; if (r.phase !== 'round') return; const left = this.inIt; if (now < r.ends && left.some(x => x.card.round <= r.round)) return
    for (const x of left) if (x.card.round <= r.round) { r.phase = 'closing'; this.rule(x, 't', now); r.phase = 'round' }
    const on = this.inIt, more = r.rounds === 'last' ? on.length > 1 && r.round < LONGEST : on.length > 0 && r.round < r.rounds, rows = this.rows(); this.tell('end', { show: r.show, round: r.round, rows, more })
    if (more) this.count(r.round + 1, now); else { r.phase = 'over'; r.rows = rows; this.save(); this.tell('over', { show: r.show, rows }) }
  }

  /* ---------- the clock ---------- */
  // Called with every message, and by the alarm for when nobody is sending anything.
  tick(now, all) {
    const r = this.r; if (!r) return
    if (r.phase === 'countdown' && now >= r.at) {
      const on = this.inIt; if (r.round === 1 && on.length < 2) { r.phase = 'gather'; this.save(); this.tell('off', 'Everyone else has gone.') }
      else { r.phase = 'round'; r.ends = r.at + Math.max(90000, 2 * this.parOf(r.round).allowed) + SPARE; for (const x of on) x.heard = r.at; this.save(); this.tell('on', r.show, r.round, now - r.at) }
    }
    if (!all && now - this.ticked < 500) return; this.ticked = now
    for (const x of [...this.riders.values()]) {
      if (!x.went && now - x.seen > QUIET) { const a = this.out.alive(x.id); if (a > x.seen) x.seen = a; if (now - x.seen > QUIET) this.dropped(x.id, x.seen) }
      if (x.went && now - x.went >= GRACE) { this.remove(x, now, 'away'); continue }
      if (r.phase === 'round' && x.in && !x.went && !x.card.out && x.card.round <= r.round && now - x.heard > NEXT_FENCE + SPARE) this.rule(x, 't', now)
    }
    if (this.riders.size) { this.lead(now); this.settle(now) } else if (r.empty && now - r.empty >= KEEP) { this.r = null; this.out.clear() }
  }
  // When the alarm should go, in case nobody sends anything before then.
  due(now) {
    const r = this.r; if (!r) return 0; if (!this.riders.size) return r.empty + KEEP; let t = now + 600000; if (r.phase === 'countdown') t = r.at; if (r.phase === 'round') t = r.ends
    for (const x of this.riders.values()) if (x.went) t = Math.min(t, x.went + GRACE); return Math.max(now + 20, t)
  }
}
