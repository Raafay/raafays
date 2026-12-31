// A pretend world for the tests: a clock that only moves when told to, a database in memory that behaves like Cloudflare's,
// the real server code on top of it, and phones running the real scores.js with their own storage and signal.
import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs'
import server from '../../single-player/eastbound/server/worker.js'
import { ROADS, BIKES } from '../../single-player/eastbound/stops.js'

// Made-up save points, so that these tests don't change when the real ones do.
const at = (names, ...km) => names.split(' ').map((name, i, all) => ({ s: km[i] * 1000, name, kind: i ? i === all.length - 1 ? 'finish' : 'services' : 'start' }))
Object.assign(ROADS.a406, { stops: at('Start One Two Three Four Five Six Finish', 0, 5.6, 10.9, 17.8, 24, 30.2, 36.5, 41.4) }); Object.assign(ROADS.m62, { stops: at('Start One Birch Three Four Finish', 0, 21, 62, 103, 142, 172) }); Object.assign(ROADS.m25, { stops: at('Start One Two Three Four Finish', 0, 33, 71, 139, 186, 190) })

/* the clock */
const nextTurn = setImmediate; let timers = []; export const clock = { now: Date.UTC(2026, 11, 30, 10) } // a Wednesday
Date.now = () => Math.floor(clock.now); performance.now = () => clock.now - 1.7e12
globalThis.setTimeout = (f, ms = 0) => { const t = { f, at: clock.now + ms, unref() { return t } }; timers.push(t); return t }; globalThis.clearTimeout = t => { timers = timers.filter(q => q !== t) }
let busy = 0; export async function settle() { for (let i = 0; i < 6; i++) { await new Promise(nextTurn); if (busy) i = 0 } }
export async function skip(ms) { // lets time pass, waking anything that was waiting for it
  const end = clock.now + ms; await settle()
  for (;;) { const t = timers.filter(q => q.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; timers = timers.filter(q => q !== t); clock.now = Math.max(clock.now, t.at); t.f(); await settle() }
  clock.now = end; await settle()
}

/* the database and the server */
export function world(schema = new URL('../../single-player/eastbound/server/schema.sql', import.meta.url), worker = server) {
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(schema, 'utf8'))
  const rows = (q, a) => db.prepare(q).all(...a).map(r => ({ ...r })), prepare = (q, a = []) => ({ q, a, bind: (...b) => { if (b.includes(undefined)) throw new Error('D1_TYPE_ERROR: undefined'); return prepare(q, b) }, first: async () => rows(q, a)[0] ?? null, all: async () => ({ results: rows(q, a) }), run: async () => ({ results: rows(q, a) }) })
  const batch = async list => { db.exec('BEGIN'); try { const r = list.map(s => ({ results: rows(s.q, s.a) })); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }
  const env = { SECRET: 'a secret for the tests only', RUDE: '=bother rudeword', DB: { prepare, batch } }
  const call = async (path, body, { origin = 'https://raafays.com', ip = '192.0.2.1' } = {}) => { const r = await worker.fetch(new Request('https://server.test/' + path, body ? { method: 'POST', body: JSON.stringify(body), headers: { Origin: origin, 'CF-Connecting-IP': ip } } : { headers: { 'CF-Connecting-IP': ip } }), env); return { status: r.status, body: await r.json() } }
  return { db, env, call, rows: (q, ...a) => rows(q, a) }
}

/* phones */
let made = 0
export async function phone(w, saved = {}) {
  const box = new Map(Object.entries(saved)), me = { box, signal: true, dropAnswers: 0, sent: [], ip: `198.51.100.${made % 250 + 1}`, change: null, clockRate: 1 }
  const storage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => { box.set(k, String(v)) }, removeItem: k => { box.delete(k) } }
  globalThis.RANKING = 'https://server.test'
  globalThis.fetch = (...a) => globalThis.phoneNow.fetch(...a); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => globalThis.phoneNow.storage })
  me.storage = storage; me.fetch = async (url, o) => {
    busy++; try {
      if (!me.signal) throw new TypeError('Failed to fetch')
      const path = new URL(url).pathname.slice(1); let body = JSON.parse(o.body); if (me.change) body = me.change(path, body) || body
      const r = await w.call(path, body, { ip: me.ip }); me.sent.push({ path, body, ...r })
      if (me.dropAnswers) { me.dropAnswers--; throw new TypeError('Failed to fetch') }
      return new Response(JSON.stringify(r.body), { status: r.status })
    } finally { busy-- }
  }
  me.use = () => { globalThis.phoneNow = me; return me.scores }; me.use(); me.scores = await import(`../../single-player/eastbound/scores.js?phone=${++made}`); await settle()
  me.reopen = () => phone(w, Object.fromEntries(box)) // the game opened again on the same phone, after it was killed without warning
  return me
}

// Rides from wherever the bike is for so many metres, or to the next save point. `fast` is a share of the bike's top speed, or a function of the distance.
export async function ride(p, { to = Infinity, metres = Infinity, fast = .8, fps = 20, from = null, until = 'finish' } = {}) {
  const s = p.use(), v = p.view; let at = from ?? v.from.s; const top = BIKES[v.bike].mph * .44704, end = Math.min(to, at + metres); let r = v
  for (let n = 0; ; n++) {
    r = s.tick({ s: at, live: true }) || r; if (r.saved) { await settle(); if (until === 'save' || r.done) break } if (at >= end) break
    clock.now += 1000 / fps; at += top * (typeof fast === 'function' ? fast(at) : fast) / fps
  }
  p.view = r; p.at = at; return r
}
export const begin = async (p, road = 'a406', bike = 'sport') => { p.view = p.use().begin(road, bike); await settle(); return p.view }
export { ROADS, BIKES }
