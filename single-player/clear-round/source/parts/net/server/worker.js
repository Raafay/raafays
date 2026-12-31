// The server behind Clear Round, at raafays.com/single-player/clear-round: rides with friends, and the ranking.
// The front door is here, and so is the Durable Object that holds each ride. The rules of a ride are in room.js and the ranking is in ranking.js.
// SECRET (signs the tickets) and RUDE (names it won't take) live in Cloudflare, not here.
import { DurableObject } from 'cloudflare:workers'
import { CODE, LETTERS, ROUNDS, cleanCode, par, still, words } from '../both.js'
import { course } from '../../../game/src/course.js'
import { Room } from './room.js'
import { Say, rank, rude, sign, often, address } from './ranking.js'

const SITE = /^https:\/\/((www\.)?raafays\.(com|co\.uk)|raafays\.vercel\.app)$/, HERE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ // the second only counts on a developer's own machine, where LOCAL is set
const DAY = 864e5, ALLOWED = 2e6      // messages a day that Cloudflare gives away: 100,000 requests, and twenty messages count as one
const SOON = { allowUnconfirmed: true } // messages needn't wait for the disk. If this is restarted before something is written, the phones have it and send it again
const BYE = 4000                      // the socket's way of saying "don't come back by yourself"
const today = now => new Date(now).toISOString().slice(0, 10)

/* ---------- a ride ---------- */
export class Ride extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); const kv = ctx.storage.kv, now = Date.now(), room = kv.get('room')
    this.sockets = new Map(); this.alarmAt = 0; this.count = 0 // rider's number -> line, when the alarm is set for, messages since the last time they were added up
    this.room = new Room({
      send: (id, d) => this.post(this.sockets.get(id), d), all: (d, not) => { for (const [id, ws] of this.sockets) if (id !== not) this.post(ws, d) },
      shut: (id, why) => { const ws = this.sockets.get(id); this.sockets.delete(id); if (ws) this.bye(ws, why) },
      save: (k, v) => ctx.storage.put(k, v, SOON), drop: k => ctx.storage.delete(k, SOON), clear: () => { this.report(true); ctx.storage.deleteAlarm(); ctx.storage.deleteAll() },
      alive: id => { const ws = this.sockets.get(id); return ws ? +(ctx.getWebSocketAutoResponseTimestamp(ws) || 0) : 0 },
      course, house: +env.HOUSE || 0, rude: name => rude(name, env.RUDE), dice: () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, soon: fn => setTimeout(fn, 60)
    }, room ? { room, riders: [...kv.list({ prefix: 'r' })].filter(([k]) => k !== 'room').map(([, v]) => v) } : {}, now)
    // The lines stay open while this sleeps. What it needs to know about each one is kept with the line.
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(), x = this.room.riders.get(a?.id); if (x) { this.sockets.set(a.id, ws); x.door = a.door; if (a.wire) x.wire = new Uint8Array(a.wire) } }
    for (const x of this.room.riders.values()) if (!x.went && !this.sockets.has(x.id)) x.went = now // cut off when this was restarted. They have a minute to come back
  }
  post(ws, d) { try { ws?.send(d) } catch { } }
  bye(ws, why) { this.post(ws, JSON.stringify(['bye', why])); try { ws.serializeAttachment({ gone: 1 }); ws.close(BYE, why) } catch { } }
  // Afterwards: put the alarm where it is needed, and now and then add up what today has used.
  settle() { const at = this.room.due(Date.now()); if (at && (!this.alarmAt || at < this.alarmAt - 5)) { this.alarmAt = at; this.ctx.storage.setAlarm(at, SOON) } if (this.count >= 1000) this.report() }
  async report(all) { // too many rides at once would use up the day's allowance and cut everybody off, so everybody sends a little less instead
    const n = this.count; if (!n) return; this.count = 0
    try { const r = await this.env.DB.prepare('INSERT INTO usage (day, messages) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET messages = messages + excluded.messages RETURNING messages').bind(today(Date.now()), n).first(), used = r.messages / +(this.env.ALLOWED || ALLOWED); this.room.slow = used < .5 ? 1 : used < .7 ? 1.5 : 2.2; if (!all && this.room.r) this.room.pace() } catch (e) { console.error('usage', e.message) }
  }

  // Called by the front door.
  make(o) { const ok = this.room.open(o, Date.now()); if (ok) this.settle(); return ok }
  parsOf(seed, rounds) { return rounds.map(n => par(course(seed, n))) } // for the ranking. Laying out a course is too much work for the front door, which is only given a hundredth of a second
  async fetch(req) {
    const now = Date.now(), open = this.ctx.getWebSockets()
    for (const ws of open) { const a = ws.deserializeAttachment(); if (!a?.id && !a?.gone && now - (a?.at || 0) > 10000) try { ws.close(BYE, 'quiet') } catch { } } // rang the bell and never said who it was
    if (!this.room.r) return new Response('gone', { status: 404 }); if (open.length > 60) return new Response('full', { status: 429 })
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server); server.serializeAttachment({ door: req.headers.get('X-Door'), at: now }); return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(ws, m) { this.count++; try { this.hear(ws, m, ws.deserializeAttachment(), Date.now()) } catch (e) { console.error(e.stack || e) } this.settle() } // nothing that one phone says can stop the ride for the rest
  hear(ws, m, a, now) {
    if (a?.gone) return; if (!a?.id) { // the first thing it says has to be hello
      let h = null; try { h = JSON.parse(m) } catch { } const r = Array.isArray(h) && h[0] === 'hi' ? this.room.hello(h[1], a?.door, now) : { bye: 'shut' }; if (r.bye) return this.bye(ws, r.bye)
      const old = this.sockets.get(r.id); this.sockets.set(r.id, ws); ws.serializeAttachment({ id: r.id, door: a.door }); if (old && old !== ws) this.bye(old, 'moved'); r.hi()
    } else if (this.sockets.get(a.id) !== ws) return this.bye(ws, 'moved')
    else if (typeof m === 'string') this.room.text(a.id, m, now)
    else { this.room.move(a.id, m, now); const w = this.room.riders.get(a.id)?.wire; if (w && still(w)) ws.serializeAttachment({ id: a.id, door: a.door, wire: w }) } // standing still: keep where, because this may go to sleep now
  }
  webSocketClose(ws) { const id = ws.deserializeAttachment()?.id; if (id && this.sockets.get(id) === ws) { this.sockets.delete(id); this.room.dropped(id, Date.now()); this.settle() } }
  webSocketError(ws) { this.webSocketClose(ws) }
  alarm() { this.alarmAt = 0; this.room.tick(Date.now(), true); this.settle() }
}

/* ---------- the front door ---------- */
const NOT = /[FP][CGH]?[CK]K|CN?T|DCK|NG{1,2}R|KKK|WNK|TW[TNK]|F[G]{1,2}T|PRN|CMM|MF|RPD/ // a code shouldn't look like it is trying to spell something either
const pick = () => { for (; ;) { const c = Array.from(crypto.getRandomValues(new Uint8Array(5)), v => LETTERS[v % LETTERS.length]).join(''); if (!NOT.test(c)) return c } }
function refuse(why) { const [client, server] = Object.values(new WebSocketPair()); server.accept(); server.send(JSON.stringify(['bye', why])); server.close(BYE, why); return new Response(null, { status: 101, webSocket: client }) }

const spent = e => /exceeded|free tier|limit/i.test(e.message) ? new Say('That\u2019s all the riding with friends for today. It starts again after midnight.', 503, 'busy') : e // Cloudflare's daily allowance has gone
const spare = e => { if (e instanceof Say) throw e; console.error(e.message) } // the counting is only a precaution, so rides go on without it if the database can't be reached
async function make(req, env, b) {
  if (b.kind !== 'casual' && b.kind !== 'show') throw new Say('Not understood.'); await often(env, 'ride ' + await address(env, req), 400).catch(spare)
  const used = await env.DB.prepare('SELECT messages FROM usage WHERE day = ?1').bind(today(Date.now())).first('messages').catch(spare); if (used > +(env.ALLOWED || ALLOWED) * .85) throw spent({ message: 'limit' })
  try { for (let i = 0; i < 6; i++) { const code = pick(); if (await env.RIDE.getByName(code).make({ code, kind: b.kind, rounds: ROUNDS.includes(b.rounds) ? b.rounds : 1, maker: words(b.pass) })) return { code } } } catch (e) { throw spent(e) }
  throw new Say('Couldn\u2019t make a ride. Try again.', 503)
}
const WRONG = 300 // codes for rides that aren't there, from one address in a day. After that no code works, so nobody can go through them all looking for a ride to join
async function join(req, env, code) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: 'join ' + (req.headers.get('CF-Connecting-IP') || 'none') })).success) return refuse('wait')
  try {
    const door = await address(env, req), who = 'wrong ' + door; if (await env.DB.prepare('SELECT n FROM tries WHERE who = ?1 AND n >= ?2 AND since > ?3').bind(who, WRONG, Date.now() - DAY).first().catch(spare)) return refuse('gone')
    const r = await env.RIDE.getByName(code).fetch(new Request('https://ride/', { headers: { Upgrade: 'websocket', 'X-Door': door } })); if (r.status === 101) return r; if (r.status !== 404) return refuse('full'); await often(env, who, 1e9).catch(spare); return refuse('gone')
  } catch (e) { console.error(e.message); return refuse(spent(e) === e ? 'wait' : 'busy') }
}

export default {
  async fetch(req, env, ctx) {
    const from = req.headers.get('Origin'), ok = from ? SITE.test(from) || (env.LOCAL && HERE.test(from)) : !!env.LOCAL, u = new URL(req.url), [, what, which] = u.pathname.split('/')
    if (what === 'ride' && req.headers.get('Upgrade') === 'websocket') { const code = cleanCode(which); if (!ok) return new Response('Not found.', { status: 404 }); return CODE.test(code) ? join(req, env, code) : refuse('gone') }
    const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin', ...(ok && from ? { 'Access-Control-Allow-Origin': from } : {}) }, send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...head, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } })
    try {
      if (req.method !== 'POST' || !ok) throw new Say('Not found.', 404)
      if (env.LIMIT && !(await env.LIMIT.limit({ key: 'ask ' + (req.headers.get('CF-Connecting-IP') || 'none') })).success) throw new Say('Too many tries. Wait a minute.', 429)
      if (+req.headers.get('Content-Length') > 42000) throw new Say('Too long.', 413); const text = await req.text(); if (text.length > 42000) throw new Say('Too long.', 413); let b; try { b = JSON.parse(text) } catch { } if (!b || typeof b !== 'object') throw new Say('Not understood.')
      if (what === 'ride' && !which) return send(await make(req, env, b)); if (what === 'rank') return send({ ...(await rank(req, env, which, b)), now: Date.now() }); throw new Say('Not found.', 404)
    } catch (e) { if (e instanceof Say) return send({ say: e.message, about: e.about, ...e.more, now: Date.now() }, e.status); console.error(e.stack || e.message); return send({ error: 'The server had a problem.' }, 500) }
  }
}
