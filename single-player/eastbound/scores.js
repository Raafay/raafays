// The phone's side of plates, timed rides, high scores and the ranking. What the player owns stays on this device: a secret key, the
// plates it holds, any ride left part way, and results still waiting for a signal.
import { check } from './plates.js'
import { BIKES, SLICE } from './stops.js'
import { timed } from './places.js'

const SERVER = (globalThis.RANKING ?? 'https://raafays-scores.hasamzcars.workers.dev') + '/roads/', KEY = 'eastbound-roads', RUN = KEY + '-run'
const store = (key, text) => { try { localStorage.setItem(key, text) } catch { } }
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const random = (n, from) => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => from[v % from.length]).join('')

// Everything this device remembers. The game can keep its own settings in here too: keep({ mute: true }).
export const mine = { plate: null, plates: [], rides: [], best: {}, high: {}, owed: [], ...read() }
mine.rides = mine.rides.filter(r => timed(r.road)) // in case a place has gone since
export function keep(o = {}) { Object.assign(mine, o); store(KEY, JSON.stringify(mine)) }
if (!/^[0-9a-f]{32}$/.test(mine.key || '')) keep({ key: random(32, '0123456789abcdef') })

const fault = (say, more = {}) => Object.assign(new Error(say), { say, ...more })
async function ask(path, body = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000)
  try {
    const r = await fetch(SERVER + path, { method: 'POST', body: JSON.stringify({ ...body, key: mine.key }), signal: stop.signal, credentials: 'omit', keepalive: true }), j = await r.json().catch(() => ({}))
    if (!r.ok) throw fault(j.say || 'The ranking had a problem. Try again in a minute.', { status: r.status, ...j }); return j
  } catch (e) { throw e.say ? e : fault('The ranking can\u2019t be reached just now.', { offline: true }) } finally { clearTimeout(t) }
}

/* ---------- plates ---------- */
const CODE = 'CDFGHJKMNPQRTWXY34679' // no vowels, and nothing that could be taken for something else (two Vs look like a W)
const holds = plate => mine.plates.find(p => p.plate === plate)

export const plates = () => mine.plates.map(p => p.plate)
export const code = plate => holds(plate)?.code.replace(/(?=.{4}$)/, ' ') || '' // what to type on another phone to move the plate there

// The plate is now this phone's, and the one in use. A ride finished before there was a plate goes under it, and so does a high score.
function hold(plate, secret) {
  for (const r of [...mine.rides, ...mine.owed]) if (!r.plate) r.plate = plate; for (const [k, v] of Object.entries(mine.high)) if (k[0] === ' ') { better(plate, k.slice(1), v); delete mine.high[k] }
  keep({ plate, plates: [...mine.plates.filter(p => p.plate !== plate), { plate, code: secret }] }); navigator.storage?.persist?.().catch(() => { }); return plate
}
function lose(plate) { // it has gone to another phone, or been given up. Its half-done rides go with it, but a finished one can still go under another plate
  const left = mine.plates.filter(p => p.plate !== plate), rides = mine.rides.filter(r => r.plate !== plate || r.done || r === now); for (const r of [...rides, ...mine.owed]) if (r.plate === plate) r.plate = null
  keep({ rides, plates: left, plate: mine.plate === plate ? left[0]?.plate || null : mine.plate })
}
const valid = text => { const p = check(text); if (p.say) throw fault(p.say, { about: 'plate' }); return p.plate }

// Asks for a plate. If someone else has it, the error's `about` is 'taken'.
export async function claim(text) { const plate = valid(text), secret = holds(plate)?.code || random(8, CODE); await ask('claim', { plate, code: secret }); return hold(plate, secret) }
export function choose(plate) { if (holds(plate)) keep({ plate }) }
// Swaps the code for a new one, in case someone has seen it. `next` stays put until the server says it has it, so the two can't differ for long.
export async function newCode(plate) { const p = holds(plate); p.next ||= random(8, CODE); keep(); await ask('claim', { plate, code: p.next }); p.code = p.next; delete p.next; keep(); return code(plate) }
// Brings a plate here from another phone, with the code that phone shows, and any ride it had left part way.
export async function bring(text, typed) {
  const plate = valid(text), next = random(8, CODE), r = await ask('bring', { plate, code: String(typed).toUpperCase().replace(/[^A-Z0-9]/g, ''), next })
  for (const q of r.rides) if (!mine.rides.some(o => o.plate === plate && o.road === q.road && !o.done)) mine.rides.push({ ...fresh(q.road, q.bike), plate, leg: q.leg, ms: q.ms, ticket: q.ticket, got: Date.now() })
  return hold(plate, next)
}
// Gives a plate up for good: it and its times come off the ranking, and anyone can claim it.
export async function giveUp(plate) { await ask('giveup', { plate }); lose(plate) }
// Checks which plates are still this phone's, since one may have moved to another. Gives back any that have gone.
export async function refresh() {
  const { plates: left } = await ask('plates'), gone = plates().filter(p => !left.includes(p)); gone.forEach(lose); for (const p of [...mine.plates]) if (p.next) await newCode(p.plate); return gone
}

/* ---------- riding ---------- */
// A timed ride is over a whole road, or between any two places on it. `road` says which: 'm62', or 'm62~j20~j24' (see timed() in places.js).
// A ride is a chain of legs between save points. On each leg the phone notes how many metres went by in every two seconds
// of riding. The server adds that up, so it can see for itself how long the leg took and that no bike went too fast.
// Coming off, or leaving part way, is a step in the chain as well, and is sent at once: the time spent can't be taken back.
const GAP = 250 // the longest one frame can add to the clock. Anything longer was a pause, or the phone was asleep
let now = null, run = null, seen = 0, asked = null // the ride under way, this go at the leg, when the last frame was, and a ride whose result someone is waiting for

const fresh = (road, bike) => ({ id: random(8, 'abcdefghjkmnpqrstuvwxyz'), plate: mine.plate, road, bike, leg: 0, ms: 0, falls: 0, out: [], ticket: null, got: 0 })
const idle = road => mine.rides.find(r => !r.done && !r.refused && r.road === road && r.plate === mine.plate)
function view(r) { // what the screen needs to know about a ride
  const { stops } = timed(r.road); return { road: r.road, bike: r.bike, plate: r.plate, leg: r.leg, legs: stops.length - 1, from: stops[r.leg], next: stops[r.leg + 1] || null, ms: Math.floor(r.ms + (r === now && run ? run.ms : 0)), falls: r.falls, done: !!r.done, refused: r.refused || '' }
}

// A new ride. It replaces any that was left part way on this road. Put the bike at `from.s` and start calling tick.
export function begin(road, bike) {
  if (!timed(road) || !BIKES[bike]) throw new Error('No such ride or bike'); leave(); drop(road)
  now = fresh(road, bike); mine.rides.push(now); keep(); send(); return view(now)
}
// The ride left part way on this road by the plate in use, for the menu. Null if there isn't one with a save point to go back to.
export const left = road => { const r = idle(road); return r?.leg ? view(r) : null }
export function carryOn(road) { leave(); now = idle(road) || null; if (now) send(); return now && view(now) }
export function drop(road) { const r = idle(road); if (r) forget(r) }

// Call this on every frame while riding, and not while paused, with where the bike is: { s, live }.
// It gives back the state of the ride. `ms` is the riding clock to show, and `saved` is a save point (or the finish) just passed.
export function tick(me) {
  if (!now || now.done) return null
  const t = Date.now(), d = seen ? Math.min(GAP, Math.max(0, t - seen)) : 0, S = timed(now.road).stops, next = S[now.leg + 1]; seen = t
  if (me.live === false) { crash(); return view(now) }
  if (run && me.s < run.s - 5) fail(0) // back at the save point without a crash
  if (!run) { run = { from: S[now.leg].s, s: me.s, ms: 0, cut: 0, far: 0, bytes: [] }; return view(now) }
  if (me.s < next.s) { move(d, me.s); return view(now) }
  const part = d * (next.s - run.s) / Math.max(.001, me.s - run.s); move(part, next.s); leg(); if (!now.done) { run = { from: next.s, s: next.s, ms: 0, cut: 0, far: 0, bytes: [] }; move(d - part, me.s) }
  return { ...view(now), saved: next }
}
function move(ms, s) {
  const ms0 = run.ms, s0 = run.s; run.ms += ms; run.s = s
  if (run.ms - run.cut >= SLICE) { run.cut += SLICE; slice(s0 + (s - s0) * (run.cut - ms0) / ms); beat() }
}
function slice(s) {
  const m = Math.min(255, Math.max(0, Math.round(s - run.from) - run.far)), top = BIKES[now.bike].mph * .44704 * SLICE / 1000; run.bytes.push(m); run.far += m
  if (m > top + 40) console.warn(`The bike went ${m} m in ${SLICE / 1000} seconds. Its most is ${Math.round(top)} m, so the server will turn this ride down.`)
}
const beat = () => run && store(RUN, `${now.id} ${Math.round(run.ms)}`) // so closing the game can't wipe the time already spent

// The end of a leg, or of the ride. tick calls this by itself.
function leg() {
  let rest = Math.round(run.ms - run.cut); if (rest) slice(run.s); else rest = SLICE
  now.ms += (run.bytes.length - 1) * SLICE + rest; now.out.push({ run: btoa(String.fromCharCode(...run.bytes)), rest })
  now.leg++; now.done = now.leg + 1 === timed(now.road).stops.length; run = null; store(RUN, ''); keep(); send()
}
function fail(fell) { const ms = Math.round(run.ms); run = null; now.falls += fell; if (ms) spent(now, ms, fell); store(RUN, ''); send() }
function spent(r, ms, fell) { // this go is over, but its time still counts
  const q = r.out.at(-1); r.ms += ms; if (q?.lost && !q.tried) { q.lost += ms; q.fell += fell } else r.out.push({ lost: ms, fell }); keep()
}
export function pause() { seen = 0; beat() } // when the game is paused, so that none of the wait counts
// When the rider comes off. The time spent stays on the clock. Put the bike back at `from.s` of what this gives back.
export function crash() { if (run) fail(1); return now && view(now) }
// Going back to the menu. The ride can be carried on later from the last save point, and the time since then still counts.
export function leave() { if (run) fail(0); if (now?.refused) forget(now); now = null }
const forget = r => keep({ rides: mine.rides.filter(q => q !== r) })

// After the finish line: puts the time on the ranking. Gives back { ms, best, better, place, rows }.
// If it can't yet, the error says why: `about` is 'plate' if there is no plate to put it under (claim one, then call this
// again), `offline` if there is no signal. The ride is kept, and goes by itself later.
export async function finish() {
  const r = now?.done ? now : [...mine.rides].reverse().find(q => q.done); if (!r) throw fault('There is no finished ride.')
  asked = r; for (let i = 0; i < 4 && !results.has(r) && !r.refused; i++) { await send(); const e = trouble.get(r); if (e?.wait < 8000) await new Promise(f => setTimeout(f, e.wait + 100)); else if (e) break }
  asked = null
  if (results.has(r)) return results.get(r)
  if (r.refused) { forget(r); throw fault(r.refused, { refused: true }) }
  const e = trouble.get(r); throw e?.wait ? fault(`This time goes on the ranking in about ${Math.ceil(e.wait / 60000)} min. Come back then.`, { later: true }) : e || fault('Choose a plate for this ride.', { about: 'plate' })
}

/* ---------- sending ---------- */
// Results go to the server one at a time and in order, each with the ticket the last one earned. Anything that doesn't get
// through stays here and is tried again: when the signal comes back, at the next save point, and every so often.
const results = new Map(), trouble = new Map(), taken = new WeakMap() // taken: when each ticket came, by a clock that nobody can set
// Set these to hear about a ride that had to wait: news.sent(result) when it gets on to the ranking, news.refused(why, ride) if it can't.
// news.changed() is for when the game is open in another window as well, and something was changed there, such as the plate.
export const news = { sent: null, refused: null, changed: null }
let busy = null, more = false, timer = 0, after = 20000 // how long to leave it before trying again

const due = r => !r.refused && (!r.ticket || r.out.length) && !(r.done && r.out.length < 2 && !r.plate) // the last leg waits for a plate to go under
export const waiting = () => mine.rides.filter(r => r.done && !r.refused).length // finished rides that aren't on the ranking yet
export function send() {
  clearTimeout(timer); more = true
  return busy ||= (async () => { while (more) { more = false; for (const r of [...mine.rides]) if (due(r)) await deliver(r) } })().finally(() => {
    busy = null; if (more) return send(); if (!mine.rides.some(due)) { after = 20000; return }
    const soon = Math.min(...[...trouble.values()].map(e => e.wait || after), after); after = Math.min(after * 1.5, 180000); timer = setTimeout(send, Math.max(1000, soon)); timer.unref?.()
  })
}
async function deliver(r) {
  const ticket = t => { r.ticket = t; r.got = Date.now(); taken.set(r, performance.now()); keep() }
  trouble.delete(r)
  try {
    if (!r.ticket) ticket((await ask('start', { road: r.road, bike: r.bike })).ticket)
    while (r.out.length) {
      if (r.done && r.out.length < 2 && !r.plate) return
      const { tried, ...what } = r.out[0], held = Math.max(Date.now() - r.got, taken.has(r) ? performance.now() - taken.get(r) : 0); if (!tried) { r.out[0].tried = true; keep() } // from here on it mustn't change
      const a = await ask('step', { ...what, ticket: r.ticket, held: Math.round(held), plate: r.plate })
      r.out.shift(); r.slow = 0; if (!a.done) { ticket(a.ticket); continue }
      results.set(r, a); const id = `${r.plate} ${r.road}`; keep({ rides: mine.rides.filter(q => q !== r), best: { ...mine.best, [id]: Math.min(a.best, mine.best[id] || Infinity) } }); if (r !== asked) news.sent?.({ ...a, road: r.road, bike: r.bike, plate: r.plate })
    }
  } catch (e) {
    trouble.set(r, e); if (e.about === 'plate') { lose(r.plate); return } // that plate isn't ours any more, so the ride needs another
    if (e.status === 409 && e.ticket) keep({ rides: mine.rides.map(q => q === r ? { ...fresh(r.road, r.bike), plate: r.plate, leg: e.leg, ms: e.ms, ticket: e.ticket, got: Date.now() } : q) }) // it was carried on in another window. Keep it as it stands there
    if (e.slow) r.slow = (r.slow || 0) + 1 // one slow answer could be a message that got held up on the way. Three in a row is a clock that has been tampered with
    if (r.slow > 2 || (e.status >= 400 && e.status < 500 && e.status !== 429)) {
      r.refused = e.say; r.out = []; if (r === now || r === asked) keep(); else { forget(r); if (r.done) news.refused?.(e.say, view(r)) }
    }
  }
}

// The ranking for a road, or for one timed ride on it, for 'all' time or this 'week': the ten best, and the riders either side of the plate in use.
// `kind` is 'time' for the fastest times or 'high' for the high scores. Gives back { rows: [{ place, plate, bike, ms or points, me }] }.
export const table = (road, when = 'all', kind = 'time') => ask('top', { road, when, kind, plate: mine.plate })

/* ---------- high scores ---------- */
// One go, as far as you can get. The server hands out a ticket at the start, along with the scores there are to beat, and wants it back
// with the score. A score that can't go yet waits in mine.owed for a signal, or for a plate to go under.
const better = (plate, road, points) => { const k = `${plate || ''} ${road}`; if (points > (mine.high[k] || 0)) mine.high[k] = points }
export const high = road => mine.high[`${mine.plate || ''} ${road}`] || 0 // the best so far under the plate in use
export function go(road, bike) { const r = { road, bike, ticket: null, rows: [] }; r.ready = ask('go', { road, bike }).then(a => { Object.assign(r, a) }, () => { }); return r }
// The ride is over. `trace` comes from points.js. Gives back { points, place, best, better, rows }. If it can't go on the ranking yet, the
// error says why, as it does for finish(): once there is a plate, or a signal, call pay(r) to try again.
export async function over(r, trace) {
  better(mine.plate, r.road, trace.points); keep(); await r.ready
  if (!r.ticket) throw fault('There was no signal when you set off, so this score stays on your phone.', { offline: true })
  r.owed = { id: random(8, 'abcdefghjkmnpqrstuvwxyz'), at: Date.now(), road: r.road, plate: mine.plate, ticket: r.ticket, ...trace }
  keep({ owed: [...mine.owed.filter(o => o.road !== r.road || o.plate !== mine.plate || o.points > trace.points), r.owed] }); return pay(r) // only the best one waiting is worth sending
}
export const pay = r => hand(r.owed.id)
async function hand(id) {
  const o = mine.owed.find(o => o.id === id); if (!o) throw fault('That score has gone already.'); if (!o.plate) throw fault('Add your number plate to go on the ranking.', { about: 'plate' })
  const done = () => keep({ owed: mine.owed.filter(q => q.id !== id) }), { plate, ticket, points, close, run, rest } = o
  try { const a = await ask('score', { plate, ticket, points, close, run, rest }); better(plate, o.road, a.best); done(); return a }
  catch (e) { if (e.about === 'plate') lose(plate); else if (e.status >= 400 && e.status < 500 && e.status !== 429) done(); throw e }
}
export async function owed() { for (const o of [...mine.owed]) if (o.plate) try { await hand(o.id) } catch (e) { if (e.offline || e.status >= 429) return } }

// A time as people say it: 34:32.4 or 1:02:03.4. Pass 0 for no tenths.
export function clock(ms, tenths = 1) {
  const t = Math.floor(ms / 100), s = Math.floor(t / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = v => String(v).padStart(2, '0')
  return `${h ? h + ':' + two(m) : m}:${two(s % 60)}${tenths ? '.' + t % 10 : ''}`
}

/* ---------- picking up where we left off ---------- */
// If the game was closed in the middle of a leg, the time spent on it still counts.
try { const [id, ms] = (localStorage.getItem(RUN) || '').split(' '), r = mine.rides.find(q => q.id === id); if (r && +ms) spent(r, +ms, 0); store(RUN, '') } catch { }
globalThis.addEventListener?.('online', () => { after = 20000; send(); owed() })
globalThis.addEventListener?.('pagehide', e => { if (e.persisted) beat(); else leave() })
globalThis.addEventListener?.('storage', e => { if (e.key === KEY && !now) { Object.assign(mine, read()); news.changed?.() } }) // the game is open in another window as well
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) beat(); else send() })
if (mine.rides.some(due)) send()
if (mine.owed.length) owed()
