// Keeps one device talking to its room. Uses a live connection, comes back by
// itself after a drop, and switches to plain requests on networks that block it.

const LOCAL = location.hostname === 'localhost'
export const SERVER = LOCAL ? 'http://localhost:8787' : 'https://raafays-games.hasamzcars.workers.dev'

// ---------- What this browser remembers ----------

const KEY = 'raafays-social-games'
let memory = {}
try { memory = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
export const saved = memory
export function remember(changes) {
  Object.assign(memory, changes)
  try { localStorage.setItem(KEY, JSON.stringify(memory)) } catch {}
}
if (!/^[a-f0-9]{32}$/.test(memory.token || ''))
  remember({token: Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')})

// ---------- Plain requests ----------

export async function post(path, data, wait = 9000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait)
  try {
    const res = await fetch(SERVER + path, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
      credentials: 'omit', cache: 'no-store', keepalive: path !== '/new' && data.a === 'leave', signal: stop.signal
    })
    return await res.json()
  } finally { clearTimeout(timer) }
}
export async function newRoom(game) {
  for (let i = 0; i < 2; i++) try {
    const r = await post('/new', {game})
    if (r.code) return r.code
  } catch {}
  throw new Error('Couldn’t open a room. Check your internet and try again.')
}

// ---------- The connection ----------

export class Link {
  constructor(code, role, on) {
    Object.assign(this, {code, role, on, name: '', fails: 0, q: 0, last: 0, offset: 0, stage: 0, waiting: new Map(), status: 'connecting', polling: false, ended: false})
    this.wake = () => { if (!document.hidden) this.check() }
    this.back = () => this.check(true)
    document.addEventListener('visibilitychange', this.wake)
    addEventListener('online', this.back)
    addEventListener('pageshow', this.wake)
    this.beat = setInterval(() => this.ping(6000), 12000)
    this.open()
  }

  hello() { return {a: 'hello', role: this.role, token: this.role === 'player' ? saved.token : undefined, name: this.name || undefined} }
  // Called with a name to take a seat.
  join(name) {
    this.name = name
    if (this.polling) this.poll(this.hello())
    else if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(this.hello()))
    else this.open()
  }

  open() {
    if (this.ended || this.polling || (this.ws && this.ws.readyState < 2)) return
    clearTimeout(this.retry)
    let ws, met = false
    try { ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/live/' + this.code) } catch { return this.plain() }
    this.ws = ws
    const slow = setTimeout(() => ws.close(), 7000)
    ws.onopen = () => { ws.send(JSON.stringify(this.hello())) }
    ws.onmessage = e => {
      clearTimeout(slow)
      clearTimeout(this.pong)
      if (this.ws !== ws || e.data === 'pong') return
      met = true
      this.fails = 0
      this.hear(JSON.parse(e.data))
    }
    ws.onclose = () => {
      clearTimeout(slow)
      if (this.ws !== ws) return
      this.ws = null
      if (this.ended) return
      if (!met) this.fails++
      // Never got through at all, three times running: this network blocks live connections.
      if (this.fails >= 3 && navigator.onLine !== false) return this.plain()
      this.set('lost')
      this.retry = setTimeout(() => this.open(), Math.min(5000, 300 * 2 ** this.fails))
    }
  }
  drop() { const ws = this.ws; this.ws = null; try { ws?.close() } catch {} }

  ping(limit) {
    if (this.polling || this.ws?.readyState !== 1) return
    try { this.ws.send('ping') } catch {}
    clearTimeout(this.pong)
    this.pong = setTimeout(() => { this.drop(); this.set('lost'); this.open() }, limit)
  }
  check(force) {
    if (this.ended) return
    if (this.polling) return this.poll()
    if (force || !this.ws || this.ws.readyState > 1) { if (force) this.drop(); this.fails = 0; this.open() }
    else this.ping(2500)
  }

  set(status) {
    if (this.status === status) return
    this.status = status
    this.on('status', status)
  }

  hear(d) {
    if (d.t === 'state') {
      if (d.now < this.last) return
      this.last = d.now
      this.stage = d.stage
      // The smallest gap seen is the closest to the real difference between the two clocks.
      const gap = d.now - Date.now()
      this.offset = this.synced ? Math.max(this.offset, gap) : gap
      this.synced = true
      this.name = ''
      const first = this.status !== 'live'
      this.set('live')
      this.on('state', d)
      if (first) this.flush()
    }
    else if (d.t === 'ok') this.settle(d.q)
    else if (d.t === 'oops') { this.settle(d.q, d.say); if (d.hello || !d.q) { this.name = ''; this.on('oops', d.say) } }
    else if (d.t === 'who') { this.set('live'); this.on('who', d) }
    else if (d.t === 'gone') { this.end(); this.on('gone', d) }
    else if (d.t === 'ink') this.on('ink', d)
  }

  // Every tap is remembered until the room confirms it, and sent again after a drop.
  // Each one names the screen it was meant for, so a repeat can't do anything twice.
  send(a, more = {}) {
    const q = ++this.q, m = {a, q, s: this.stage, ...more}
    return new Promise(done => {
      const give = setTimeout(() => this.settle(q, 'No connection. Check your Wi-Fi and try again.'), 15000)
      this.waiting.set(q, {m, done, give})
      this.push(m)
    })
  }
  push(m) {
    if (this.polling) this.poll(m)
    else if (this.ws?.readyState === 1 && this.status === 'live') {
      this.ws.send(JSON.stringify(m))
      this.ping(5000)
    }
  }
  settle(q, oops) {
    const w = this.waiting.get(q)
    if (!w) return
    clearTimeout(w.give)
    this.waiting.delete(q)
    if (oops) this.on('oops', oops)
    w.done(!oops)
  }
  flush() { for (const {m} of this.waiting.values()) this.push(m) }

  // Drawing. Fast and frequent, so it isn't confirmed.
  ink(m) {
    m = {a: 'ink', s: this.stage, ...m}
    if (this.polling) this.inkSoon()
    else if (this.ws?.readyState === 1 && this.status === 'live') this.ws.send(JSON.stringify(m))
    else return false
    return true
  }

  // Plain requests can overtake each other, so only one is sent at a time. Each says
  // "keep this many strokes, then these", which puts right anything that went missing.
  inkSoon(fromStart) {
    const count = this.picture.strokes.length
    if (this.inkId !== this.picture.id || fromStart) { this.inkId = this.picture.id; this.inkKept = 0 }
    this.inkKept = Math.min(this.inkKept, count)
    this.inkDirty = true
    if (!this.inkBusy) this.inkPump()
  }
  async inkPump() {
    this.inkBusy = true
    while (this.inkDirty && this.polling && !this.ended) {
      this.inkDirty = false
      const strokes = this.picture.strokes, id = this.inkId, from = Math.max(0, Math.min(this.inkKept, strokes.length - 1))
      const m = {a: 'ink', k: 'from', s: this.stage, from, v: strokes.slice(from).map(x => ({c: x.c, w: x.w, p: x.p.slice()}))}
      const upTo = strokes.length - 1
      try {
        const d = await post('/room/' + this.code, {role: this.role, token: saved.token, ...m}, 8000)
        if (id === this.inkId && !this.inkDirty) this.inkKept = Math.max(0, Math.min(upTo, this.picture.strokes.length))
        if (d.t === 'state') { const {ink, oops, ...state} = d; this.hear(state) }
      } catch { this.inkDirty = true; await new Promise(r => setTimeout(r, 700)) }
      await new Promise(r => setTimeout(r, 200))
    }
    this.inkBusy = false
  }

  // ---------- Plain requests, when live connections are blocked ----------

  plain() {
    if (this.polling) return
    this.polling = true
    this.drop()
    this.poll(this.hello())
    // Now and then, see whether a live connection works after all.
    this.probe = setInterval(() => {
      try {
        const ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/live/' + this.code)
        ws.onopen = () => { ws.close(); if (this.ended) return; clearInterval(this.probe); clearTimeout(this.next); this.polling = false; this.fails = 0; this.open() }
      } catch {}
    }, 20000)
  }
  async poll(m = {a: 'poll'}) {
    clearTimeout(this.next)
    try {
      const d = await post('/room/' + this.code, {role: this.role, token: this.role === 'player' ? saved.token : undefined, ...m}, 8000)
      this.missed = 0
      if (m.a === 'hello' && d.t === 'oops') { this.name = ''; this.on('oops', d.say) }
      else if (d.t === 'state') {
        const {ink, oops, ...state} = d
        this.hear(state)
        if (ink) this.on('ink', ink)
        if (m.q) this.settle(m.q, oops)
      } else { if (m.q) this.settle(m.q, d.say); if (d.t !== 'oops') this.hear(d) }
    } catch {
      this.missed = (this.missed || 0) + 1
      if (this.missed > 1) this.set('lost')
      if (m.q && this.waiting.has(m.q)) setTimeout(() => this.waiting.has(m.q) && this.poll(m), 1200)
    }
    clearTimeout(this.next)
    if (!this.ended && this.polling) this.next = setTimeout(() => this.poll(), document.hidden ? 4000 : 1000)
  }

  end() {
    this.ended = true
    for (const {give} of this.waiting.values()) clearTimeout(give)
    this.waiting.clear()
    clearInterval(this.beat); clearInterval(this.probe)
    for (const t of [this.retry, this.pong, this.next]) clearTimeout(t)
    document.removeEventListener('visibilitychange', this.wake)
    removeEventListener('online', this.back)
    removeEventListener('pageshow', this.wake)
    this.drop()
  }
}
