// The phone's side of the ranking. What the player owns stays on this device: a secret key, the horses it has named, the best scores, and
// any result still waiting for a signal or a name.
//   const run = begin(thisWeek());  ...ride...  const r = await finish(run, card)      // { points, place, of, best, better, rows, week }
import { LETTERS, checkName, weekOf, weekStarts, server } from './both.js'
import { order, write } from '../../game/src/rules.js'
import { FIRST, pack, tidy, unpack } from '../../game/src/look.js'

const KEY = 'clear-round', DAY = 864e5, FRESH = 6 * DAY, SPARE = 2 // tickets kept ready, so a ride that starts with no signal can still count
const store = text => { try { localStorage.setItem(KEY, text) } catch { } }
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const random = (n, from) => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => from[v % from.length]).join('')

// Everything this phone remembers. horses: [{ name, look, code }], where name is '' and there is no code until the horse has been given a show name.
// current: which of them is being ridden (0 is the first). best: { week, all }, the most points this phone has had. settings: the game's own.
export const mine = { horses: [], current: 0, settings: {}, best: { all: null, week: null, seed: 0 }, owed: [], tickets: [], chase: null, ahead: 0, ...read() }
export function keep(o = {}) { Object.assign(mine, o); store(JSON.stringify(mine)) }
if (!/^[0-9a-f]{32}$/.test(mine.key || '')) keep({ key: random(32, '0123456789abcdef') })
export const horse = () => mine.horses[mine.current] || mine.horses[0] || null // the one being ridden

const fault = (say, more = {}) => Object.assign(new Error(say), { say, ...more })
async function ask(path, body = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000)
  try {
    const r = await fetch(server() + '/rank/' + path, { method: 'POST', body: JSON.stringify({ ...body, key: mine.key }), signal: stop.signal, credentials: 'omit', keepalive: true }), j = await r.json().catch(() => ({})); if (j.now) mine.ahead = j.now - Date.now() // phones' clocks can be wrong by days
    if (!r.ok) throw fault(j.say || 'The ranking had a problem. Try again in a minute.', { status: r.status, about: j.about, wait: j.wait }); return j
  } catch (e) { throw e.say ? e : fault('The ranking can\u2019t be reached just now.', { offline: true }) } finally { clearTimeout(t) }
}

/* ---------- the week ---------- */
// The seed for the courses everyone rides this week. It changes on Monday at midnight, British time.
export const thisWeek = () => weekOf(Date.now() + mine.ahead)
export const nextWeek = () => new Date(weekStarts(thisWeek() + 1) - mine.ahead) // when it changes, by this phone's clock
function turn() { if (mine.best.seed !== thisWeek()) keep({ best: { ...mine.best, week: null, seed: thisWeek() } }) } // a new week starts with no best
function best(points, seed) { turn(); const b = mine.best; if (points > (b.all ?? -1)) b.all = points; if (seed === b.seed && points > (b.week ?? -1)) b.week = points; keep() }

/* ---------- names ---------- */
const held = name => { const c = checkName(name); return c.key ? mine.horses.find(h => h.code && checkName(h.name).key === c.key) : null }
const valid = text => { const c = checkName(text); if (c.say) throw fault(c.say, { about: 'name' }); return c.name }
function hold(name, look, code, instead = true) { // this phone's horse now, and the one being ridden. A ride that finished before there was a name goes under it
  let h = held(name) || (instead && horse() && !horse().code ? horse() : null); if (h) Object.assign(h, { name, look, code }); else mine.horses.push(h = { name, look, code }); for (const o of mine.owed) if (!o.name) o.name = name
  keep({ current: mine.horses.indexOf(h) }); globalThis.navigator?.storage?.persist?.()?.catch?.(() => { }); return h
}
function lose(name) { // it has gone to another phone, or been given up. What it looks like stays, without the name
  const h = held(name); for (const o of mine.owed) if (o.name === name) o.name = null; if (h) { h.code = null; h.name = '' } keep()
}
// Gives the horse being ridden this show name. If it has one already the new name takes its place, and its scores come too. `about` on the error is 'name' or 'taken'.
export async function claim(name, look = horse()?.look) {
  name = valid(name); look = tidy(look); const h = horse(), had = held(name); if (h?.code && had !== h) { if (had) throw fault('Another of your horses has that name.', { about: 'taken' }); const r = await rename(h.name, name); h.look = look; keep(); saveLook(h); return r }
  const code = had?.code || random(8, LETTERS), r = await ask('claim', { name, code, look: pack(look) }); hold(r.name, look, code); if (mine.owed.length) setTimeout(owed, 1500); return { name: r.name }
}
// Tells the ranking how a named horse looks now. It says nothing if it can't: the look goes with the next score anyway.
export async function saveLook(h = horse()) { if (h?.code) try { await ask('look', { name: h.name, look: pack(h.look) }) } catch { } }
export async function rename(from, to) { const h = held(from), r = await ask('rename', { name: from, to: valid(to) }); if (h) h.name = r.name; for (const o of mine.owed) if (o.name === from) o.name = r.name; keep(); return { name: r.name } }
// The code to type on another phone to move a horse there. It stops working once it has been used.
export async function code(name = horse()?.name) { return held(name)?.code?.replace(/(?=.{4}$)/, ' ') || '' }
export async function bring(name, typed) {
  const next = random(8, LETTERS), r = await ask('bring', { name: valid(name), code: String(typed).toUpperCase().replace(/[^A-Z0-9]/g, ''), next }), plain = horse() && pack(horse().look) === pack(FIRST); hold(r.name, unpack(r.look), next, plain) // instead of the horse everyone starts with, but beside one that has been dressed
  if (r.best?.all) best(r.best.all, 0); if (r.best?.week) best(r.best.week, thisWeek()); return { name: r.name, look: unpack(r.look) }
}
// Gives a name up for good. Its scores come off the ranking, and anyone can claim it.
export async function giveUp(name = horse()?.name) { await ask('giveup', { name }); lose(name) }
// Which names are still this phone's? One may have moved to another. Gives back any that have gone.
export async function refresh() { const { horses } = await ask('horses'), left = new Set(horses.map(h => checkName(h.name).key)), gone = mine.horses.filter(h => h.code && !left.has(checkName(h.name).key)).map(h => h.name); gone.forEach(lose); return gone }

/* ---------- riding ---------- */
// Call this as a ride begins. It comes back at once, with `rows`, this week's scores to beat, highest first: [{ name, points }]. They may
// change a moment later, when run.ready is done. The ticket shows the server that the ride can't have been made up in a moment: it has to be
// at least as old as the ride is long. A phone with no signal at the start gets one afterwards, and waits that long before it hands the ride in.
let stocking = null
function stock() { // asks for a ticket to keep ready
  return stocking ||= ask('begin').then(a => { mine.tickets = [...mine.tickets.filter(t => Date.now() - t.got < FRESH), { ticket: a.ticket, seed: a.seed, got: Date.now() }].slice(-SPARE); keep({ chase: { seed: a.seed, rows: a.rows } }); return a }).finally(() => { stocking = null })
}
const take = seed => { const i = mine.tickets.findIndex(t => t.seed === seed && Date.now() - t.got < FRESH); return i < 0 ? null : mine.tickets.splice(i, 1)[0].ticket }, again = () => { if (!mine.tickets.length) stock().catch(() => { }) }
export function begin(seed = thisWeek()) {
  turn(); const run = { id: random(8, 'abcdefghjkmnpqrstuvwxyz'), seed, ticket: take(seed), rows: mine.chase?.seed === seed ? mine.chase.rows : [], best: mine.best.all }; keep()
  run.ready = stock().then(a => { if (a.seed === seed) run.rows = a.rows; run.ticket ||= take(seed); keep(); again() }, () => { }); return run
}
// The ride is over. Gives back { points, place, of, best, better, rows } for all time, and `week` with the same for this week. If it can't go on the ranking yet the
// error says why. about 'name': claim a name, then call this again with the same two. `offline`: it is kept, and goes by itself later. about 'course': it wasn't this week's.
export async function finish(run, card) {
  if (!run.owed) {
    best(card.points, run.seed); if (!run.ticket) await Promise.race([run.ready, new Promise(f => setTimeout(f, 6000))]); if (!run.ticket && run.seed !== thisWeek()) throw fault('Only this week\u2019s course goes on the ranking.', { about: 'course' })
    run.owed = { id: run.id, at: Date.now(), seed: run.seed, ticket: run.ticket, name: horse()?.code ? horse().name : null, look: horse() ? pack(horse().look) : null, points: card.points, ms: card.ms, log: write(card.log) }
    const rest = mine.owed.filter(o => o.name !== run.owed.name || o.seed !== run.seed || order(o, run.owed) < 0); keep({ owed: [...rest, run.owed].slice(-10) }) // only the best one waiting is worth sending
  } else if (!run.owed.name && horse()?.code) { run.owed.name = horse().name; run.owed.look = pack(horse().look); if (!mine.owed.some(o => o.id === run.id)) mine.owed.push(run.owed); keep() }
  return hand(run.owed)
}
export const news = { sent: null, refused: null } // set these to hear about a result that had to wait: news.sent(result), news.refused(why)
const going = new Map(); let timer = 0, wait = 20000 // results on their way, so none is sent twice at once, and when to try again
const hand = o => { let p = going.get(o.id); if (!p) going.set(o.id, p = send(o).finally(() => going.delete(o.id))); return p }
const later = ms => { clearTimeout(timer); timer = setTimeout(owed, ms || wait); timer.unref?.(); if (!ms) wait = Math.min(wait * 1.6, 300000) }
async function send(o) {
  if (!o.name) throw fault('Give your horse a show name to go on the ranking.', { about: 'name' }); const done = () => keep({ owed: mine.owed.filter(q => q.id !== o.id) })
  try {
    if (!o.ticket) { if (!(o.ticket = take(o.seed))) { await stock(); o.ticket = take(o.seed) } keep(); again(); if (!o.ticket) throw fault('That was last week\u2019s course, so this score stays on your phone.', { status: 410 }) }
    const a = await ask('finish', { ticket: o.ticket, name: o.name, look: o.look, log: o.log }); done(); wait = 20000; if (a.best) best(a.best, 0); if (a.week?.best) best(a.week.best, a.week.seed); return { ...a, rows: dress(a.rows), week: { ...a.week, rows: dress(a.week.rows) } }
  } catch (e) {
    if (e.about === 'soon') { later(e.wait + 1500); throw fault('There was no signal when you set off, so this score goes on the ranking in a few minutes.', { offline: true }) }
    if (e.about === 'name') { lose(o.name); o.name = null; keep() } else if (e.status >= 400 && e.status < 500 && e.status !== 429) done(); else later(); throw e
  }
}
// Tries again with anything still waiting. It happens by itself: when the signal comes back, when the page is looked at again, and every so often.
export async function owed() { for (const o of [...mine.owed]) if (o.name && !going.has(o.id)) try { const a = await hand(o); news.sent?.(a) } catch (e) { if (e.offline || e.status === 429 || e.status >= 500) return; if (e.about !== 'name') news.refused?.(e.say) } }
export const waiting = () => mine.owed.length // results that aren't on the ranking yet

const dress = rows => rows.map(r => ({ ...r, look: unpack(r.look) }))
// The ranking for this 'week' or 'all' time: the best ten, and the ones either side of the horse being ridden. `of` is how many there are.
export async function table(when = 'all') { const a = await ask('table', { when, name: horse()?.code ? horse().name : null }); return { ...a, rows: dress(a.rows) } }

/* ---------- picking up where we left off ---------- */
globalThis.addEventListener?.('online', () => { wait = 20000; owed(); again() })
globalThis.addEventListener?.('storage', e => { if (e.key === KEY) Object.assign(mine, read()) }) // the game is open in another window as well
globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden && mine.owed.length) owed() })
turn()
if (globalThis.document) setTimeout(() => { if (mine.owed.length) owed(); if (!mine.tickets.some(t => t.seed === thisWeek())) stock().catch(() => { }) }, 1200) // once the game is up
