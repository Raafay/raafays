// Lobbies for riding Eastbound together, at raafays.com/single-player/eastbound.
//
// Each lobby is one Durable Object: a tiny server that holds who is in it and every phone's live connection.
// The rules are in rules.js. While a ride is on, every phone says where its bike is a few times a second, and this passes
// it all on to the others in one go, ten times a second. None of that is kept. The traffic isn't sent at all: see flow.js.
//
// What it keeps about a rider: the number plate they show, the colour and kind of their bike, and two numbers that stand for
// their phone, so that they get their place back after a tunnel and nobody else can show their plate. It is all deleted with the lobby.
import { DurableObject } from 'cloudflare:workers'
import * as L from './rules.js'

const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/, TOKEN = /^[a-f0-9]{32}$/ // no vowels, so a code never spells anything
const SITES = ['https://raafays.com', 'https://www.raafays.com', 'https://raafays.co.uk', 'https://www.raafays.co.uk', 'https://raafays.vercel.app']
const SIZE = 18, BEAT = 95, SLOW = 2000 // how long one bike's place is in bytes (pack.js writes it), and how often they go out, in milliseconds: to those riding, and to those watching
const NONE = { plate: null, phone: null }, soon = (p, ms, or) => Promise.race([p.catch(() => or), new Promise(r => setTimeout(r, ms, or))])
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, newCode = () => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(rand() * 20)]).join('')

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    this.places = new Map(); this.heard = new Map(); this.fresh = new Set(); this.who = new WeakMap(); this.turns = new WeakMap(); this.sent = this.told = 0; this.timer = null
    ctx.blockConcurrencyWhile(async () => { this.room = await ctx.storage.get('room') || null; if (this.room) { const live = new Set(ctx.getWebSockets().map(ws => this.id(ws))); for (const r of this.room.riders) if (r.on && !live.has(r.id)) { r.on = false; r.seen = Date.now() } } })
  }
  id(ws) { let q = this.who.get(ws); if (!q) this.who.set(ws, q = { id: ws.deserializeAttachment()?.id || 0, n: 0, from: 0 }); return q.id }
  sockets() { return this.ctx.getWebSockets().filter(ws => ws.readyState === 1 && this.id(ws)) }
  busy(ws) { this.id(ws); const q = this.who.get(ws), now = Date.now(); if (now - q.from > 1000) { q.from = now; q.n = 0 } if (++q.n > 200) try { ws.close(1008, 'too much') } catch { } return q.n > 30 } // nobody needs to say more than that in a second
  seat(ws, id) { ws.serializeAttachment(id ? { id } : {}); this.who.delete(ws) }
  send(ws, data) { try { ws.send(typeof data === 'object' && !(data instanceof Uint8Array) ? JSON.stringify(data) : data) } catch { } }

  async save() { const now = Date.now(), next = L.tidy(this.room, now); for (const id of this.places.keys()) if (!L.find(this.room, id)) this.places.delete(id); this.ctx.storage.put('room', this.room); await this.ctx.storage.setAlarm(Math.max(now + 50, next)) }
  tell() { const now = Date.now(); for (const ws of this.sockets()) { const me = L.find(this.room, this.id(ws)); if (me) this.send(ws, L.view(this.room, me, now)); else this.end(ws, 'left') } }
  end(ws, why) { this.send(ws, { t: 'gone', why }); this.seat(ws, 0); try { ws.close(1000, why) } catch { } }

  // ---------- called by the front door below ----------
  async create(code, set) { if (this.room) return false; this.room = L.open(code, Date.now(), set); await this.save(); return true }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 }); if (this.ctx.getWebSockets().length > L.MOST + 40) return new Response('Too many phones', { status: 429 })
    const [phone, ws] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(ws); return new Response(null, { status: 101, webSocket: phone })
  }

  // ---------- where everybody is ----------
  // A phone sends the place of its own bike. Only the newest from each is kept, and the number on it is always the sender's own.
  place(ws, bytes) {
    const id = this.id(ws), now = Date.now(); if (!id || !this.room?.ride || bytes.byteLength !== SIZE) return
    const b = new Uint8Array(bytes); b[0] = id; this.places.set(id, b); this.heard.set(id, now); this.fresh.add(id); this.spread(now)
  }
  spread(now) {
    if (this.timer) return; const wait = BEAT - (now - this.sent); if (wait > 0) { this.timer = setTimeout(() => { this.timer = null; this.spread(Date.now()) }, wait); return }
    if (!this.fresh.size || !this.room?.ride) return; this.sent = now; const riding = new Set(this.room.ride.who.filter(q => !q.out).map(q => q.id)), news = this.bundle(this.fresh); this.fresh.clear(); let all = null; const slow = now - this.told > SLOW; if (slow) this.told = now
    for (const ws of this.sockets()) if (riding.has(this.id(ws))) this.send(ws, news); else if (slow) this.send(ws, all ||= this.bundle(this.places.keys()))
  }
  bundle(ids) { const all = [...ids].filter(id => this.places.has(id)), b = new Uint8Array(1 + all.length * SIZE); b[0] = 1; all.forEach((id, i) => b.set(this.places.get(id), 1 + i * SIZE)); return b }

  // ---------- what phones ask for ----------
  async webSocketMessage(ws, raw) {
    if (this.busy(ws)) return; if (typeof raw !== 'string') return this.place(ws, raw); if (raw.length > 2000) return; let m; try { m = JSON.parse(raw) } catch { return } if (!m || typeof m !== 'object') return
    if (m.a === 't') return this.send(ws, { t: 't', c: +m.c || 0, now: Date.now() }) // what time is it?
    const turn = (this.turns.get(ws) || Promise.resolve()).then(() => this.asked(ws, m)).catch(e => console.error(e)); this.turns.set(ws, turn); return turn // each phone's in the order they came, since looking up a plate takes a moment
  }
  async asked(ws, { key, phone, ...m }) {
    if (m.a === 'hello' || m.a === 'look' && 'plate' in m) Object.assign(m, m.plate ? await soon(L.vouch(this.env.DB, { plate: m.plate, key }), 2500, NONE) : NONE) // a plate only shows if the ranking says it is this phone's. The key that proves it is not kept
    if (ws.readyState !== 1) return; if (!this.room) return this.end(ws, 'ended'); const now = Date.now(), room = this.room
    try {
      if (m.a === 'hello') {
        if (!TOKEN.test(m.token)) return; const me = L.join(room, m, now); for (const old of this.sockets()) if (old !== ws && this.id(old) === me.id) this.end(old, 'elsewhere') // the same phone, connected again
        this.seat(ws, me.id); await this.save(); this.tell(); if (room.ride && this.places.size) this.send(ws, this.bundle(this.places.keys())); return
      }
      const me = L.find(room, this.id(ws)); if (!me) return this.end(ws, 'left'); me.seen = now
      if (m.a === 'look') L.dress(room, me, m, now); else if (m.a === 'set') L.choose(room, me, m, now)
      else if (m.a === 'start') { L.start(room, me, now, rand); this.places.clear(); this.heard.clear(); this.fresh.clear() } else if (m.a === 'enter') L.enter(room, me, now)
      else if (m.a === 'end') L.finish(room, me, m.ms, now, this.heard.get(me.id)); else if (m.a === 'stop') L.stop(room, me, now)
      else if (m.a === 'leave') { L.leave(room, me, now); this.end(ws, 'left') } else if (m.a === 'remove') { const r = L.remove(room, me, +m.id, now); if (r) for (const o of this.sockets()) if (this.id(o) === r.id) this.end(o, 'removed') } else return
      await this.save(); this.tell()
    } catch (e) { if (!(e instanceof L.Oops)) console.error(e); if (e.why) return this.end(ws, e.why); this.send(ws, { t: 'oops', a: m.a, say: e instanceof L.Oops ? e.message : 'That didn\u2019t go through. Try again.' }) }
  }
  async webSocketClose(ws) { try { ws.close() } catch { } await this.dropped(ws) }
  async webSocketError(ws) { await this.dropped(ws) }
  async dropped(ws) { const id = this.id(ws), r = this.room && id && L.find(this.room, id); this.seat(ws, 0); if (!r || this.sockets().some(o => o !== ws && this.id(o) === id)) return; r.on = false; r.seen = Date.now(); await this.save(); this.tell() }
  async alarm() {
    if (!this.room) return; if (Date.now() >= this.room.touched + L.LIFE - 1000 && !this.sockets().length) { this.room = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return }
    if (this.sockets().length) this.room.touched = Math.max(this.room.touched, Date.now() - L.LIFE / 2); await this.save(); this.tell()
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin'), allowed = SITES.includes(origin) || !!env.DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '')
    const headers = { 'Cache-Control': 'no-store', 'Vary': 'Origin', ...allowed && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400' } }, reply = (data, status = 200) => Response.json(data, { status, headers })
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers }); if (url.pathname === '/') return reply({ ok: true }); if (!allowed) return reply({ say: 'Ride from raafays.com.' }, 403)
    const [, what, code] = url.pathname.split('/'); if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'nobody' })).success) return reply({ say: 'That\u2019s a lot of lobbies. Give it a minute.' }, 429)
    if (what === 'ride' && CODE.test(code || '')) return env.LOBBY.getByName(code).fetch(req)
    if (what !== 'new' || req.method !== 'POST') return reply({ say: 'Nothing here.' }, 404); let set = null; try { const text = await req.text(); if (text.length < 2000) set = JSON.parse(text) } catch { }
    for (let i = 0; i < 12; i++) { const c = newCode(); if (await env.LOBBY.getByName(c).create(c, set && typeof set === 'object' ? set : {})) return reply({ code: c }) } return reply({ say: 'Couldn\u2019t make a lobby. Try again.' }, 503)
  }
}
