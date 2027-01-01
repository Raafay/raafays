// Riding with friends: the phone's side. Someone makes a ride and sends the link, and everyone who opens it is in.
//   const code = await make()
//   const room = join(code, { name, look });  room.on('riders', draw);  every frame: room.send(horse.s), and room.sample(id) for each of the others
//   room.play('tag'), and then room.on('game', …) tells everybody what is going on
// Nobody can type to anybody: there is only the fixed list of calls in both.js. Who is chasing and who has been caught is for the server to say.
import { VERSION, CODE, CALLS, WAVE, JUMPING, cleanCode, packHorse, unpackHorse, sizeAt, carry, angle, server } from './both.js'
import { pack, unpack } from '../../src/look.js'
export { CALLS, WAVE, MOST, GAMES, NEIGHS, cleanCode } from './both.js'

export const HOME = 'https://raafays.com/single-player/clear-round/'
const clock = () => performance.now(), page = globalThis.document, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => v.toString(16).padStart(2, '0')).join('')
const fault = (say, more) => Object.assign(new Error(say), { say, ...more })

// Links. `codeIn` finds the code in the address of the page, or in whatever somebody has pasted or typed.
export const link = code => `${HOME}?ride=${code}`
export function codeIn(text) { const m = /[?&]ride=([^&#\s]+)/i.exec(text || ''), c = cleanCode(m ? m[1] : text); return CODE.test(c) ? c : null }

// Which rider this is, for one ride, in one tab. It lets a dropped phone come back as itself, and means nothing anywhere else.
const passes = {}
function keepPass(code, p) { passes[code] = p; try { sessionStorage.setItem('clear-round-' + code, p) } catch { } return p }
function passFor(code) { let p = passes[code]; try { p ||= sessionStorage.getItem('clear-round-' + code) } catch { } return keepPass(code, /^[0-9a-f]{32}$/.test(p) ? p : hex(16)) }

// Makes a ride and gives back its code.
export async function make() {
  const pass = hex(16), stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); let r, j
  try { r = await fetch(server() + '/ride', { method: 'POST', body: JSON.stringify({ kind: 'casual', pass }), signal: stop.signal, credentials: 'omit' }); j = await r.json().catch(() => ({})) }
  catch { throw fault('Couldn\u2019t reach the showground. Check your signal and try again.', { offline: true }) } finally { clearTimeout(t) }
  if (!j.code) throw fault(j.say || 'Couldn\u2019t start a lobby just now. Try again in a minute.', { status: r.status, about: j.about }); keepPass(j.code, pass); return j.code
}
// Joins a ride. The room comes back at once, and the riders arrive a moment later ('riders').
export const join = (code, me) => new Room(cleanCode(code), me)

const BYE = {
  gone: 'That lobby has finished, or the code isn\u2019t right.', full: 'That lobby is full.', shut: 'You can\u2019t get into that lobby. Ask whoever started it.', old: 'Clear Round has been updated. Refresh the page to join.', moved: 'This lobby is open somewhere else.',
  lost: 'The showground can\u2019t be reached. Check your signal and try again.', busy: 'That\u2019s all the riding with friends for today. It starts again after midnight.', left: ''
}
const TRY = [100, 400, 900, 1600, 3000, 5000] // how long to wait before each go at getting the line back
const DEAD = 12000, GIVE_UP = 300000          // a line that has said nothing for this long is dead, and how long to keep trying for another (less if this phone was never in)

export class Room {
  constructor(code, { name = '', look = {}, pass } = {}) { // `pass` is for the tests, where many riders share one page
    Object.assign(this, { code, link: link(code), name, look, pass: pass || passFor(code), heard: {}, tracks: new Map() })
    // What the game reads. riders: number -> { id, name, look, c (which balloon), ready, here }. me and host are riders' numbers.
    // game: null, or { kind, n, phase: 'ready' | 'play' | 'over', at (when it's on, by performance.now()), ends, why, rows, who: number -> { on, since, got, found, first, late } }
    Object.assign(this, { riders: new Map(), me: 0, host: 0, open: true, game: null, ping: 60, ground: null })
    Object.assign(this, { up: false, lost: 0, tries: 0, ended: false, every: 100, sent: null, seen: {}, guess: {}, strides: 0, buf: new DataView(new ArrayBuffer(JUMPING)) })
    this.woke = () => page?.hidden ? this.rest() : this.check(); page?.addEventListener('visibilitychange', this.woke); for (const e of ['online', 'pageshow']) globalThis.addEventListener?.(e, this.woke)
    this.timer = setInterval(() => this.watch(), 2500); this.connect()
  }
  get hosting() { return !!this.me && this.me === this.host } // is this phone the host?
  get here() { let n = 0; for (const r of this.riders.values()) if (r.here) n++; return n }
  get self() { return this.riders.get(this.me) || null }
  get playing() { return !!this.game && this.game.phase !== 'over' }
  get part() { return this.playing ? this.game.who.get(this.me) || null : null } // what I am in the game, if I'm in it

  // room.on('riders', fn) and so on. Gives back a function that stops it. '*' hears everything, as (event, data).
  on(event, fn) { (this.heard[event] ||= new Set()).add(fn); return () => this.heard[event].delete(fn) }
  fire(event, data) { for (const fn of [...this.heard[event] || []]) try { fn(data) } catch (e) { console.error(e) } for (const fn of [...this.heard['*'] || []]) try { fn(event, data) } catch (e) { console.error(e) } }

  /* ---------- the line ---------- */
  connect() {
    if (this.ended || this.ws) return; clearTimeout(this.retry); let ws; try { ws = new WebSocket(server().replace(/^http/, 'ws') + '/ride/' + this.code) } catch { return this.redial() }
    ws.binaryType = 'arraybuffer'; this.ws = ws; this.up = false; this.dialled = clock(); const slow = setTimeout(() => this.cut(ws), 8000)
    ws.onopen = () => { this.asked = clock(); ws.send(JSON.stringify(['hi', { v: VERSION, pass: this.pass, name: this.name, look: pack(this.look) }])) }
    ws.onmessage = e => {
      if (this.ws !== ws) return; this.news = clock(); if (typeof e.data !== 'string') return this.horses(e.data)
      if (e.data === 'pong') { if (this.pinged) this.ping += (this.news - this.pinged - this.ping) * .3; this.pinged = 0; return } let m; try { m = JSON.parse(e.data) } catch { return } if (m[0] === 'hi') clearTimeout(slow); this.hear(m)
    }
    ws.onclose = () => { clearTimeout(slow); if (this.ws === ws) { this.ws = null; this.up = false; this.redial() } }; ws.onerror = () => { }
  }
  cut(ws = this.ws) { if (!ws) return; ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close() } catch { } if (this.ws === ws) { this.ws = null; this.up = false; this.redial() } }
  redial(wait) { // the line has gone. Get it back, quickly at first
    if (this.ended) return; const now = clock(); if (!this.lost) { this.lost = now; if (this.me) this.fire('lag', { away: true, ms: 0 }) } else if (now - this.lost > (this.me ? GIVE_UP : 25000) && !page?.hidden) return this.end('lost')
    clearTimeout(this.retry); this.retry = setTimeout(() => this.connect(), wait || TRY[Math.min(this.tries++, TRY.length - 1)] * (.8 + Math.random() * .4))
  }
  check() { // back from sleep, or the signal has come back. Is the line really still there?
    if (this.ended) return; const slept = this.slept ? Date.now() - this.slept : 0; this.slept = 0; if (!this.ws) { this.tries = 0; return this.connect() } if (!this.up) { if (clock() - this.dialled > 1500) { this.tries = 0; this.cut() } return } if (slept > 20000) { this.tries = 0; return this.cut() } // a new line is quicker than finding out
    this.knock(); const ws = this.ws, t = this.news; clearTimeout(this.sure); this.sure = setTimeout(() => { if (this.ws === ws && this.news === t) this.cut(ws) }, 2500)
  }
  watch() { if (this.ended || !this.up) return; if (clock() - this.news > DEAD) this.cut(); else if (clock() - this.knocked > 4800) this.knock() } // a line can die without saying so
  knock() { this.knocked = this.pinged = clock(); this.put('ping') } // answered without waking the server, so it costs nothing
  put(d) { if (this.ws?.readyState === 1) this.ws.send(d) }
  write(...m) { if (this.up) this.put(JSON.stringify(m)) }
  end(why) {
    if (this.ended) return; this.ended = true; clearInterval(this.timer); for (const t of [this.retry, this.sure]) clearTimeout(t); page?.removeEventListener('visibilitychange', this.woke); for (const e of ['online', 'pageshow']) globalThis.removeEventListener?.(e, this.woke)
    const ws = this.ws; this.ws = null; this.up = false; try { ws?.close() } catch { } this.fire('closed', { why, say: BYE[why] ?? 'The lobby has closed.' })
  }

  /* ---------- what the server says ---------- */
  hear([what, a, b]) {
    if (what === 'hi') return this.welcome(a)
    if (what === 'bye') return a === 'away' || a === 'quiet' ? this.cut() : a === 'wait' ? (this.cut(), this.redial(20000)) : this.end(a) // away: asleep for more than a minute, so join again as somebody new
    if (!this.me) return; const r = this.riders.get(a), riders = () => this.fire('riders', this.riders), settings = () => this.fire('settings', this.settings())
    if (what === '+') { this.riders.set(a.id, this.rider(a)); riders() }
    else if (what === '-') { this.riders.delete(a); this.tracks.delete(a); riders() }
    else if (what === 'here') { if (r) { r.here = !!b; riders() } }
    else if (what === 'game') this.deal(a, b)
    else if (what === 'say') { if (b === WAVE) this.track(a).waved = clock(); this.fire('say', { id: a, name: r?.name, n: b, text: CALLS[b], me: a === this.me }) }
    else if (what === 'host') { this.host = a; settings(); riders() }
    else if (what === 'set') { this.open = !!a.open; settings() }
    else if (what === 'pace') this.every = a
    else if (what === 'no') this.fire('no', a)
  }
  welcome(a) { // we're in, or back in
    const now = this.news, trip = now - this.asked, first = !this.me, away = this.lost; this.ping = first ? trip : Math.min(this.ping, trip); if (this.me !== a.me) this.tracks.clear()
    Object.assign(this, { me: a.me, open: a.open, host: a.host, every: a.every, up: true, tries: 0, lost: 0, sent: null, knocked: now })
    this.riders = new Map(a.riders.map(r => [r.id, this.rider(r)])); for (const id of this.tracks.keys()) if (!this.riders.has(id)) this.tracks.delete(id)
    if (away && !first) this.fire('lag', { away: false, ms: now - away }); this.fire('settings', this.settings()); this.fire('riders', this.riders); const was = this.game; if (a.game || was) this.deal(first && a.game?.phase === 'over' ? null : a.game, { what: was && was.phase !== 'over' && was.n === a.game?.n && a.game.phase === 'over' ? 'over' : 'back' }) // it may have ended while this phone was away
  }
  rider(r) { const had = this.riders.get(r.id), look = had?.packed === r.look ? had.look : unpack(r.look); return Object.assign(had || {}, r, { look, packed: r.look }) }
  settings() { return { open: this.open, host: this.host, hosting: this.hosting } }
  // How the game stands, and `news`, what has just happened in it: { what: 'start' | 'go' | 'got' | 'swap' | 'in' | 'over' | 'back', who, by }.
  deal(a, news) {
    const was = this.game, t = this.news - this.ping / 2; if (!a) { this.game = null; if (was) this.fire('game', news); return }
    const g = { kind: a.kind, n: a.n, phase: a.phase, at: t + a.left, ends: t + a.ends, why: a.why, rows: a.rows && a.rows.map(r => ({ ...r, me: r.id === this.me })), who: new Map(a.who.map(([id, on, age, got, found, first, late]) => [id, { on: !!on, since: t - age, got, found, first: !!first, late: !!late }])) }
    if (was?.n === g.n) for (const k of ['at', 'ends']) if (Math.abs(was[k] - g[k]) < 400) g[k] = was[k] // the clock on the screen shouldn't twitch each time there is news
    this.game = g; this.fire('game', { by: 0, who: 0, ...news })
  }

  /* ---------- what this phone says ---------- */
  say(n) { if (CALLS[n]) this.write('say', n) }
  got(id) { const now = clock(), t = this.tried ||= {}; if (t.id === id && now - t.at < 500) return; t.id = id; t.at = now; this.write('got', id) } // I'm chasing, and I've reached this one
  // For the host. play('tag') or play('hide') starts a game and stop() ends it. set({ open: false }) shuts the gate behind whoever is in. remove(id) shows somebody out.
  play(kind) { this.write('play', kind) }
  stop() { this.write('stop') }
  set(o) { this.write('set', o) }
  remove(id) { this.write('out', id) }
  // A different horse or saddle part way through. `ready` goes to true by itself with the first send().
  change({ name, look, ready } = {}) { if (name) this.name = name; if (look) this.look = look; this.write('me', { ...(name && { name }), ...(look && { look: pack(look) }), ...(ready !== undefined && { ready }) }) }
  leave() { this.write('bye'); delete passes[this.code]; try { sessionStorage.removeItem('clear-round-' + this.code) } catch { } this.end('left') }

  // My horse, on every frame. It only goes out when the others' picture of it would be wrong: up to ten times a second while it turns or
  // jumps or changes pace, two or three while it canters on, and not at all while it stands.
  send(s) {
    const now = clock(), q = this.seen; let gone = q.at ? now - q.at : 0; if (gone < 0) gone = 0
    const now_ = s.fly > .3 ? s.beat : s.phase; if (gone > 0 && gone < 300 && !!q.fly === s.fly > .3) { const d = now_ - q.phase, r = (d < -.5 ? d + 1 : d) * 1000 / gone; if (r >= 0 && r < 3.5 && !s.air) this.strides += (r - this.strides) * Math.min(1, gone / 90) } else if (gone) this.strides = 0
    const jumped = !!q.at && !!s.air !== !!q.air, put = !!q.at && Math.hypot(s.x - q.x, s.z - q.z) > 2 + (s.fly > .3 || q.fly ? .04 : .016) * Math.min(gone, 1000); q.at = now; q.phase = now_; q.air = !!s.air; q.fly = s.fly > .3; q.x = s.x; q.z = s.z; if (put) this.placed = true; if (jumped || put) this.owe = true
    if (!this.up || this.ws.bufferedAmount > (this.owe ? 4000 : 400)) return; const p = this.sent; if (p && !this.owe && (now - p.when < this.every - 6 || !this.wrong(p, s, now - p.when))) return
    this.put(this.buf.buffer.slice(0, packHorse(this.buf, s, now, s.air ? 0 : this.strides, this.placed))); this.sent ||= {}; unpackHorse(this.buf, 0, this.sent); this.sent.when = now; this.owe = this.placed = false
  }
  wrong(p, s, since) { // is what the others are drawing no longer near enough?
    const v = Math.abs(s.speed), g = carry(p, since / 1000, this.guess), far = (this.riders.size > 12 ? .16 : .09) * (p.fly ? 3 : 1); if (!!p.fly !== s.fly > .3 || !!p.trick !== !!s.trick) return true; if (p.fly && (Math.abs(g.y - s.y) > .3 || Math.abs(p.vy - s.vy) > 1.2)) return true; if (since > 480 && (v > .05 || p.speed || p.jump)) return true
    return Math.hypot(g.x - s.x, g.z - s.z) > far || Math.abs(angle(g.heading - s.heading)) > .045 || Math.abs(p.speed - s.speed) > .35 || Math.abs(p.turn - s.turn) > .3 || Math.abs(p.gait - s.gait) > .2 || Math.abs(p.collect - s.collect) > .25 && !p.fly || (v > .5 && !s.air && Math.abs(angle((g.phase - (p.fly ? s.beat : s.phase)) * 6.28319)) > (p.fly ? .8 : .45))
      || !p.fly && (Math.abs(p.refuse - (s.refuse || 0)) > .12 || Math.abs(p.fall - (s.fall || 0)) > .06) || (p.near == null) !== (s.near == null) || !p.fly && Math.abs(p.yaw - clamp(s.look?.yaw || 0, -2.5, 2.5)) > .3 || !!p.pat !== s.pat > .05 || !!p.wave !== s.wave > .05 || p.lead !== (s.lead > 0 ? 1 : -1)
  }
  rest() { this.slept = Date.now(); const p = this.sent, q = this.seen; if (!this.up || !p || !(p.speed || p.jump)) return; this.put(this.buf.buffer.slice(0, packHorse(this.buf, { ...p, x: q.x, z: q.z, speed: 0, turn: 0, gait: 0, near: null, air: null, look: { yaw: 0 } }, clock(), 0, false))); this.sent = null } // the page has been put away, so the horse stands still rather than cantering off

  /* ---------- where the others are ---------- */
  track(id) { let t = this.tracks.get(id); if (!t) this.tracks.set(id, t = new Track()); return t }
  horses(data) { const d = new DataView(data); for (let at = 0; at + 1 < d.byteLength;) { const id = d.getUint8(at++), n = sizeAt(d, at); if (at + n > d.byteLength) return; if (id !== this.me) this.track(id).take(d, at, this.news); at += n } }
  // Another rider's horse right now: the fields MOVE.md lists, ready to give to a Mover. The same object every time. Null until the first news of it.
  // Set room.ground = (x, z) => height once, and every horse stands on it.
  sample(id, now = clock()) { const t = this.tracks.get(id); if (!t?.list.length) return null; const s = t.now(now); if (this.ground) { s.ground = (x, z) => this.ground(x, z, s.y); if (s.fly > .5) s.y = Math.max(s.y, this.ground(s.x, s.z, s.y)); else { const g = this.ground(s.x, s.z, s.y + 1); s.y = s.fly > .02 && s.y - g > .3 ? lerp(g, s.y, Math.min(1, s.fly * 2)) : g } } return s }
}

/* ---------- one other rider ---------- */
// Messages come unevenly, so each horse is drawn a little behind the news of it (about 150 thousandths of a second, more on a bad line), on a
// smooth curve through what is known. If the next news is late it carries on round the same curve, and if none comes at all it slows down and stands.
const BEHIND = 90, HOLD = 600, STOP = 1600, BLEND = 250, FIELDS = ['speed', 'turn', 'gait', 'collect', 'refuse', 'fall', 'yaw', 'vy', 'work', 'fly']
export class Track {
  constructor() { this.list = []; this.spare = []; this.jumps = []; this.base = null; this.late = 30; this.lag = null; this.off = { x: 0, z: 0, heading: 0 }; this.waved = -1e9; this.a = {}; this.b = {}; this.from = {}; this.s = { x: 0, z: 0, y: 0, heading: 0, speed: 0, turn: 0, gait: 0, phase: 0, lead: 1, collect: 0, near: null, air: null, landed: 99, trail: null, refuse: 0, fall: 0, look: { yaw: 0, pitch: 0 }, idle: 0, pat: 0, wave: 0, fly: 0, vy: 0, pitch: 0, roll: 0, beat: 0, work: 0, trick: false }; this.air = { t: 0, dur: 0, rise: 0, tuck: 1, scope: 0 }; this.shown = null }
  take(d, at, now) {
    const o = this.spare.pop() || {}, last = this.list.at(-1); unpackHorse(d, at, o); let t = o.t
    if (last) { const step = (o.t - last.t) & 65535, turns = Math.round((now - this.came - step) / 65536); t = last.t + step + Math.max(0, turns) * 65536; if (t === last.t) { this.spare.push(o); return } if (Math.abs(now - t - this.base) > 3000) { this.spare.push(...this.list); this.list.length = this.jumps.length = 0; this.base = null } } // its clock has started again
    o.t = t; const lateness = now - t; if (this.base === null) { this.base = lateness; this.lag = this.base + BEHIND + this.late; this.shown = null } else { this.base = Math.min(lateness, this.base + (now - this.came) * .003); this.late = clamp(Math.max(lateness - this.base, this.late * Math.pow(.5, (now - this.came) / 4000)), 15, 380) }
    this.came = now; this.list.push(o); if (this.list.length > 24) this.spare.push(this.list.shift()); this.fresh = true
    if (o.jump) { const t0 = t - o.airT * 1000; let j = this.jumps.at(-1); if (!j || Math.abs(j.t0 - t0) > 150) { j = { t0, from: 0 }; this.jumps.push(j); if (this.jumps.length > 3) this.jumps.shift() } if (!j.from) Object.assign(j, { t0, end: t0 + o.dur * 1000, dur: o.dur, rise: o.rise, tuck: o.tuck, scope: o.scope, trail: o.trail }) }
  }
  // Where a horse would be so long after a message if nothing more were heard: on round the same curve, and after a while slowing to a stand.
  after(a, dt, o) { const more = clamp(dt - HOLD, 0, STOP), k = 1 - more / STOP; carry(a, (clamp(dt, 0, HOLD) + more - more * more / STOP / 2) / 1000, o); for (const f of FIELDS) o[f] = a[f]; o.trick = a.trick; o.speed *= k; o.turn *= k; o.gait *= k; o.vy *= k; return o }
  // Where the horse was at time T by its own clock.
  read(T, o) {
    const l = this.list; let i = l.length - 1; while (i > 0 && l[i].t > T) i--; const a = l[i], b = l[i + 1], dt = T - a.t; o.lead = a.lead; o.y = a.y; o.trick = a.trick; o.pat = a.pat; o.wave = a.wave; o.near = a.near == null || dt > HOLD ? null : Math.max(0, a.near - dt / 1000)
    if (!b) return this.after(a, dt, o); const w = Math.min(b.t - a.t, BLEND), t0 = b.t - w, c = this.after(a, t0 - a.t, this.from); if (T <= t0 || b.moved || Math.hypot(b.x - c.x, b.z - c.z) > 1.5 + (b.fly ? .04 : .016) * w) return this.after(a, dt, o) // it was put somewhere else, or has been out of touch
    const u = (T - t0) / w, s = w / 1000, u2 = u * u, u3 = u2 * u, p = 2 * u3 - 3 * u2 + 1, q = (u3 - 2 * u2 + u) * s, r = 1 - p, v = (u3 - u2) * s, h = c.heading + angle(b.heading - c.heading)
    o.x = p * c.x + q * c.speed * Math.sin(c.heading) + r * b.x + v * b.speed * Math.sin(b.heading); o.z = p * c.z + q * c.speed * Math.cos(c.heading) + r * b.z + v * b.speed * Math.cos(b.heading); o.heading = p * c.heading + q * c.turn + r * h + v * b.turn; for (const f of FIELDS) o[f] = c[f] + (b[f] - c[f]) * u
    const want = (a.rate + b.rate) / 2 * s, gone = b.phase - c.phase; o.phase = c.phase + (gone + Math.round(want - gone)) * u; o.y = a.fly || b.fly ? p * c.y + q * (a.fly ? c.vy : 0) + r * b.y + v * (b.fly ? b.vy : 0) : a.y + (b.y - a.y) * u; if (u > .5) o.lead = b.lead; return o
  }
  now(now) {
    const s = this.s, off = this.off, was = this.was || now, dt = clamp(now - was, 0, 1000), want = this.base + BEHIND + this.late; this.was = now
    this.lag = Math.abs(want - this.lag) > 900 ? want : this.lag + clamp(want - this.lag, -.07 * dt, .07 * dt); const T = now - this.lag, o = this.a, v = this.shown
    if (this.fresh && v && this.T !== undefined) { // the news has changed where it was. Ease across to that rather than jumping
      const n = this.read(this.T, this.b); off.x = v.x - n.x; off.z = v.z - n.z; off.heading = angle(v.heading - n.heading); if (Math.hypot(off.x, off.z) > 7) off.x = off.z = off.heading = 0
    }
    this.fresh = false; this.read(T, o); const k = Math.exp(-dt / (90 + 45 * Math.min(6, Math.hypot(off.x, off.z)))); off.x *= k; off.z *= k; off.heading *= k; s.x = o.x + off.x; s.z = o.z + off.z; s.heading = angle(o.heading + off.heading); this.T = T; this.shown ||= {}; this.shown.x = s.x; this.shown.z = s.z; this.shown.heading = s.heading
    s.y = o.y; s.speed = o.speed; s.trick = o.trick; s.vy = o.vy; s.fly += clamp(o.fly - s.fly, -dt / 200, dt / 260); s.work += (o.work - s.work) * Math.min(1, dt / 120); { const e = o.phase - s.beat; if (s.fly > .02) s.beat = ((s.beat + e - Math.round(e)) % 1 + 1) % 1 }
    { const k = 1 - Math.exp(-dt / 180), up = s.fly > .3; s.pitch += ((up ? clamp(Math.atan2(s.vy, Math.max(7, s.speed)), -.75, .62) : 0) - s.pitch) * k; s.roll += ((up ? clamp(-o.turn * s.speed * .042, -.72, .72) : 0) - s.roll) * k } s.turn = o.turn; s.gait = clamp(o.gait, 0, 4); s.phase = o.phase - Math.floor(o.phase); s.lead = o.lead; s.collect = o.collect; s.refuse = clamp(o.refuse, 0, 1); s.fall = clamp(o.fall, 0, 1); s.look.yaw = o.yaw; s.idle = Math.abs(o.speed) < .05 && Math.abs(o.turn) < .05 ? s.idle + dt / 1000 : 0
    s.pat += clamp(o.pat - s.pat, -dt / 250, dt / 250); const up = now - this.waved < 1700 || o.wave ? 1 : 0; s.wave += clamp(up - s.wave, -dt / 250, dt / 250); this.leap(T, s, o); return s
  }
  // A jump goes by its own clock from take-off to landing, so it is always one clean arc, whatever the messages are doing.
  leap(T, s, o) {
    s.air = null; s.trail = null; s.landed = 99; s.near = o.near
    for (const j of this.jumps) {
      if (T < j.t0) { if (j.t0 - T < 500) s.near = (j.t0 - T) / 1000; continue }
      if (!j.from) { j.from = j.t0; if (T > j.t0 + 40 && T < j.end) { j.from = T; j.end = Math.max(j.end, T + j.dur * 600) } } // heard about it late: start from the ground all the same, and go a little quicker
      if (T >= j.end) { s.landed = (T - j.end) / 1000; continue } const start = j.from, a = this.air; a.t = clamp((T - start) / (j.end - start), 0, 1) * j.dur; a.dur = j.dur; a.rise = j.rise; a.tuck = j.tuck; a.scope = j.scope; s.air = a; s.trail = j.trail; s.near = null; s.landed = 99
    }
  }
}
