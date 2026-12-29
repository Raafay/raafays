// Live rooms for raafays.com/social-games.
//
// Each room is one Durable Object: a tiny always-consistent server that holds
// the game and every phone's connection. The rules live in engine.js.
// Phones use a WebSocket, and fall back to ordinary requests if that is blocked.

import { DurableObject } from 'cloudflare:workers'
import { FRESH, Oops, MIN, act, allInk, createRoom, ink, join, mend, tick, view, wake } from './engine.js'

const KEEP = 4 * 60 * 60 * 1000          // a room nobody touches is deleted after four hours
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/ // no vowels, so a code never spells anything
const TOKEN = /^[a-f0-9]{32}$/
const SITES = ['https://raafays.com', 'https://www.raafays.com', 'https://raafays.vercel.app']

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
const newCode = () => Array.from({length: 4}, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(rand() * 20)]).join('')

// The cards and the word list are ordinary files on the website.
const files = {}, fetched = {}
// These two bring their own, so they never have to wait for the other games' cards.
const OWN = {quiz: 'quiz.json', alibi: 'alibi.json'}
const usesCards = game => !OWN[game] && game !== 'chess'
async function load(env, name) {
  // These are checked again every ten minutes, so new questions and cases turn up by themselves.
  if (files[name] && !(Object.values(OWN).includes(name) && Date.now() - fetched[name] > 6e5)) return files[name]
  for (let i = 0; i < 3; i++) {
    try {
      // The second try asks for a brand new copy, in case an error page was remembered.
      const res = await fetch(env.SITE + '/social-games/' + name + (i ? '?again=' + Date.now() : ''), {cf: {cacheTtl: 600, cacheEverything: true}})
      if (res.ok) {
        files[name] = name.endsWith('.json') ? await res.json() : await res.text()
        fetched[name] = Date.now()
        return files[name]
      }
    } catch {}
  }
  return files[name] || null
}
// Binary search through one long sorted string, so nothing has to be unpacked.
function finder(list) {
  return word => {
    const w = word.toLowerCase()
    let lo = 0, hi = list.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      const start = list.lastIndexOf('\n', mid) + 1
      const end = list.indexOf('\n', start)
      const it = list.slice(start, end)
      if (it === w) return true
      if (it < w) lo = end + 1
      else hi = start - 1
    }
    return false
  }
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(async () => {
      this.room = await ctx.storage.get('room') || null
      if (this.room) {
        mend(this.room, Date.now())
        // Only bring back a picture if it belongs to the drawing in progress.
        const kept = await ctx.storage.get('ink')
        if (this.room.g.inkId) this.room.g.ink = kept?.id === this.room.g.inkId ? kept.v : []
        this.presence()
      }
    })
  }

  context(extra) { return {now: Date.now(), rand, packs: files['packs.json'], tv: Date.now() - (this.screenAt || 0) < FRESH || this.sockets().some(([, a]) => a.role === 'screen'), ...extra} }
  sockets() { return this.ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment() || {}]) }
  presence() {
    const live = new Set(this.sockets().map(([, a]) => a.id))
    for (const p of this.room.players) p.on = live.has(p.id)
  }

  async save() {
    const {ink: strokes, ...g} = this.room.g
    this.ctx.storage.put('room', {...this.room, g})
    const next = wake(this.room, this.context())
    const last = this.room.touched + KEEP
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 20, Math.min(next || last, last)))
  }
  saveInk() {
    clearTimeout(this.inkTimer)
    this.inkTimer = setTimeout(() => {
      const g = this.room?.g
      if (g?.inkId) this.ctx.storage.put('ink', {id: g.inkId, v: g.ink})
    }, 800)
  }

  send(ws, data) { try { ws.send(JSON.stringify(data)) } catch {} }
  player(a) { return a.id && this.room.players.find(p => p.id === a.id && p.token === a.token) }
  // Sends every device its own view. A picture is only sent when it is a new one.
  tell() {
    const ctx = this.context()
    for (const [ws, a] of this.sockets()) {
      if (!a.role) continue
      const p = a.role === 'player' ? this.player(a) : null
      if (a.role === 'player' && !p) {
        this.send(ws, {t: 'gone'})
        ws.serializeAttachment({})
        continue
      }
      this.send(ws, view(this.room, p, ctx))
      const key = this.room.g.inkId
      if (this.room.game === 'sketch' && a.ink !== key && this.room.phase !== 'lobby') {
        this.send(ws, allInk(this.room))
        ws.serializeAttachment({...a, ink: key})
      }
    }
  }

  // ---- Called by the front door below ----

  async create(code, game) {
    if (this.room) return false
    this.room = createRoom(code, game, Date.now())
    await this.save()
    return true
  }

  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', {status: 426})
    if (this.ctx.getWebSockets().length > 40) return new Response('Too many devices', {status: 429})
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null, {status: 101, webSocket: client})
  }

  // Who is this, and what do they want? Shared by sockets and plain requests.
  async handle(m) {
    if (!this.room) return {t: 'gone', why: 'ended'}
    const token = typeof m.token === 'string' && TOKEN.test(m.token) ? m.token : null
    if (m.role === 'screen') { if (m.a === 'poll') this.screenAt = Date.now(); return {who: {}} }
    if (!token) throw new Oops('Reload the page and try again.')
    let p = this.room.players.find(x => x.token === token)
    if (!p && m.a === 'hello' && m.name) p = join(this.room, {token, name: m.name}, this.context())
    if (!p) return {t: 'who', removed: this.room.removed.includes(token)}
    return {who: {player: p}}
  }

  async run(who, m) {
    const extra = {}, game = this.room?.game, own = OWN[game]
    if (usesCards(game) && (['start', 'next', 'skip', 'go', 'got', 'pass', 'word'].includes(m.a) || !files['packs.json'])) extra.packs = await load(this.env, 'packs.json')
    if (own && (m.a === 'start' || (m.a === 'next' && this.room.phase === 'result'))) extra[game] = await load(this.env, own)
    if (m.a === 'place' || (m.a === 'start' && this.room?.game === 'tiles')) {
      const list = await load(this.env, 'words.txt')
      if (list) extra.isWord = finder(list)
    }
    // The room may have moved on while the cards were loading.
    if (!this.room) throw new Oops('This room has ended.')
    if (who.player && !this.room.players.includes(who.player)) throw new Oops('You’re no longer in this room.')
    return act(this.room, who, m, this.context(extra))
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 400000) return
    let m
    try { m = JSON.parse(raw) } catch { return }
    if (!m || typeof m !== 'object') return
    let a = ws.deserializeAttachment() || {}
    try {
      if (m.a === 'hello') {
        const r = await this.handle(m)
        if (!r.who) return this.send(ws, r)
        const p = r.who.player
        a = {role: p ? 'player' : 'screen', id: p?.id, token: p?.token}
        ws.serializeAttachment(a)
        if (p) p.seen = Date.now()
        this.presence()
        tick(this.room, this.context())
        await this.save()
        this.tell()
        return
      }
      if (!this.room) return this.send(ws, {t: 'gone', why: 'ended'})
      const player = a.role === 'player' ? this.player(a) : null
      if (!a.role || (a.role === 'player' && !player)) return this.send(ws, {t: 'who', q: m.q})
      if (m.a === 'ink') {
        const out = ink(this.room, player, m)
        if (!out) return
        const text = JSON.stringify(out)
        for (const [other, b] of this.sockets()) if (other !== ws && b.role) try { other.send(text) } catch {}
        this.saveInk()
        return
      }
      await this.run(player ? {player} : {}, m)
      await this.save()
      this.send(ws, {t: 'ok', q: m.q})
      this.tell()
    } catch (err) {
      if (!(err instanceof Oops)) console.error(err)
      if (this.room && m.a !== 'hello') { await this.save(); this.tell() }
      this.send(ws, {t: 'oops', q: m.q, hello: m.a === 'hello' || undefined, say: err instanceof Oops ? err.message : 'That didn’t go through. Try again.'})
    }
  }

  async webSocketClose(ws) { try { ws.close() } catch {} ; await this.dropped(ws) }
  async webSocketError(ws) { await this.dropped(ws) }
  async dropped(ws) {
    if (!this.room) return
    const a = ws.deserializeAttachment() || {}
    ws.serializeAttachment({})
    const p = a.id && this.room.players.find(x => x.id === a.id)
    if (!p) return
    this.presence()
    if (!p.on) p.seen = Date.now()
    await this.save()
    this.tell()
  }

  // One plain request: do the thing, get the latest view back.
  async post(m) {
    try {
      const r = await this.handle(m)
      if (!r.who) return r
      const p = r.who.player
      const wasHere = p && (p.on || Date.now() - p.seen < FRESH)
      if (p) p.seen = Date.now()
      let oops, changed = !wasHere || m.a === 'hello'
      if (m.a === 'ink') {
        const out = ink(this.room, p, m)
        if (out) for (const [ws, b] of this.sockets()) if (b.role) this.send(ws, out)
        this.saveInk()
      } else if (!['hello', 'poll'].includes(m.a)) {
        try { await this.run(r.who, m) } catch (err) {
          if (!(err instanceof Oops)) console.error(err)
          oops = err instanceof Oops ? err.message : 'That didn’t go through. Try again.'
        }
        changed = true
      }
      if (!this.room) return {t: 'gone', why: 'ended'}
      if (tick(this.room, this.context())) changed = true
      if (changed) { await this.save(); this.tell() }
      if (p && !this.room.players.includes(p)) return {t: 'gone'}
      const out = {...view(this.room, p, this.context()), oops}
      if (this.room.game === 'sketch' && this.room.phase !== 'lobby') out.ink = allInk(this.room)
      return out
    } catch (err) {
      if (!(err instanceof Oops)) console.error(err)
      return {t: 'oops', say: err instanceof Oops ? err.message : 'That didn’t go through. Try again.'}
    }
  }

  async alarm() {
    if (!this.room) return
    if (Date.now() >= this.room.touched + KEEP - 1000) {
      for (const [ws] of this.sockets()) { this.send(ws, {t: 'gone', why: 'ended'}); try { ws.close(1000) } catch {} }
      this.room = null
      clearTimeout(this.inkTimer)
      await this.ctx.storage.deleteAlarm()
      await this.ctx.storage.deleteAll()
      return
    }
    if (usesCards(this.room.game) && !files['packs.json']) await load(this.env, 'packs.json')
    this.presence()
    tick(this.room, this.context())
    await this.save()
    this.tell()
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin')
    const allowed = SITES.includes(origin) || (env.DEV && /^http:\/\/localhost(:\d+)?$/.test(origin || ''))
    const headers = {
      'Cache-Control': 'no-store', 'Vary': 'Origin',
      ...(allowed && {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400'})
    }
    const reply = (data, status = 200) => Response.json(data, {status, headers})
    if (req.method === 'OPTIONS') return new Response(null, {status: allowed ? 204 : 403, headers})
    if (url.pathname === '/') return reply({ok: true, players: MIN})
    if (origin && !allowed) return reply({t: 'oops', say: 'Play from raafays.com.'}, 403)

    const [, what, code] = url.pathname.split('/')
    if (what === 'live' && CODE.test(code || '')) return env.ROOMS.getByName(code).fetch(req)
    if (req.method !== 'POST') return reply({t: 'oops', say: 'Nothing here.'}, 404)
    const text = await req.text()
    let m = null
    if (text.length < 400000) try { m = JSON.parse(text) } catch {}
    if (!m || typeof m !== 'object') return reply({t: 'oops', say: 'That didn’t go through. Try again.'}, 400)

    if (what === 'new') {
      for (let i = 0; i < 12; i++) {
        const c = newCode()
        if (await env.ROOMS.getByName(c).create(c, String(m.game || ''))) return reply({code: c})
      }
      return reply({t: 'oops', say: 'Couldn’t open a room. Try again.'}, 503)
    }
    if (what === 'room' && CODE.test(code || '')) return reply(await env.ROOMS.getByName(code).post(m))
    return reply({t: 'oops', say: 'Nothing here.'}, 404)
  }
}
