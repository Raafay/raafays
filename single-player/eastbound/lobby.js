// The phone's side of riding together: the live connection to a lobby, the clock everyone in it shares, and what the lobby last said.
// The other side is server/lobby. Nothing is drawn in here.
const SERVER = globalThis.LOBBY ?? 'https://raafays-lobby.hasamzcars.workers.dev', clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/
export const tidy = text => String(text || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
export const token = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')

// Opens a new lobby and gives back its code.
export async function make(set) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); let say = ''
  try { const r = await fetch(SERVER + '/new', { method: 'POST', body: JSON.stringify(set), credentials: 'omit', signal: stop.signal }), j = await r.json(); if (j.code) return j.code; say = j.say } catch { } finally { clearTimeout(t) }
  throw new Error(say || 'Couldn\u2019t make a lobby. Check your connection and try again.')
}

// A phone keeps its place in a lobby by a number only it knows. If this browser already has a lobby open in another tab, this tab is somebody else.
export function seat(kept) {
  return new Promise(done => { if (!navigator.locks) return done({ token: kept, free() { } }); let free = () => { }; navigator.locks.request('eastbound-seat', { ifAvailable: true }, lock => { done({ token: lock ? kept : token(), free: () => free() }); return lock ? new Promise(r => { free = r }) : null }).catch(() => done({ token: kept, free() { } })) })
}

export class Lobby {
  // me: gives { token, key, plate, coat, bike }. The key proves the plate is this phone's, and goes no further than the lobby. on: what to call with news: state, places, status, oops and gone.
  constructor(code, me, on) {
    Object.assign(this, { code, me, on, state: null, status: 'joining', fails: 0, met: false, over: false, trips: [], asks: 0, off: null, aim: 0, was: performance.now() })
    this.wake = () => { if (document.hidden || this.over) return; this.trips = []; this.asks = 0; if (this.ws?.readyState === 1) { this.ask(); this.ping(2500) } else { this.fails = 0; this.open() } }; this.back = () => { this.drop(); this.fails = 0; this.open() }
    document.addEventListener('visibilitychange', this.wake); addEventListener('pageshow', this.wake); addEventListener('online', this.back); this.beat = setInterval(() => this.ping(6000), 12000); this.open()
  }

  open() {
    if (this.over || this.ws && this.ws.readyState < 2) return; clearTimeout(this.again); let ws; try { ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/ride/${this.code}`) } catch { return this.lost(false) } ws.binaryType = 'arraybuffer'; this.ws = ws; let heard = false
    const slow = setTimeout(() => ws.close(), 8000)
    ws.onopen = () => { ws.send(JSON.stringify({ a: 'hello', ...this.me() })); this.trips = []; this.asks = 0; this.ask() }
    ws.onmessage = e => {
      if (this.ws !== ws) return; clearTimeout(slow); clearTimeout(this.pong); if (typeof e.data !== 'string') return this.on.places(e.data); if (e.data === 'pong') return; const m = JSON.parse(e.data); if (m.t === 't') return this.time(m)
      if (m.t === 'lobby') { heard = this.met = true; this.fails = 0; this.state = m; this.tell('in'); this.on.state(m) } else if (m.t === 'oops') this.on.oops(m.say, m.a); else if (m.t === 'gone') { this.close(); this.on.gone(m.why) }
    }
    ws.onclose = () => { clearTimeout(slow); if (this.ws === ws) { this.ws = null; this.lost(heard) } }
  }
  lost(heard) { if (this.over) return; if (!heard) this.fails++; this.tell('lost'); this.again = setTimeout(() => this.open(), Math.min(5000, 250 * 2 ** this.fails)) }
  tell(status) { if (status === this.status) return; this.status = status; this.on.status(status) }
  drop() { const ws = this.ws; this.ws = null; try { ws?.close() } catch { } }
  ping(limit) { if (this.ws?.readyState !== 1) return; try { this.ws.send('ping') } catch { } clearTimeout(this.pong); this.pong = setTimeout(() => { this.drop(); this.lost(true) }, limit) } // a dead line looks just like a quiet one until something is asked

  // Everyone's clock. Each answer proves what the time was at the server somewhere between asking and hearing back. A few of those together leave
  // very little room, and the middle of what is left is the time. If this phone turns out to be a little off, it drifts across gently, so nothing jumps.
  ask() { clearTimeout(this.next); if (this.ws?.readyState !== 1) return; this.ws.send(JSON.stringify({ a: 't', c: performance.now() })); this.next = setTimeout(() => this.ask(), this.asks < 6 ? 220 : this.asks < 12 ? 2500 : 15000); this.asks++ }
  time({ c, now }) {
    const p = performance.now(), trip = p - c; if (trip < 0 || trip > 4000) return; this.trips = this.trips.filter(q => p - q.at < 9e4).slice(-15); this.trips.push({ at: p, trip, low: now - p, high: now - c })
    const low = Math.max(...this.trips.map(q => q.low)), high = Math.min(...this.trips.map(q => q.high)); if (low > high + 5) this.trips = this.trips.slice(-1); const q = this.trips.at(-1); this.aim = low > high + 5 ? (q.low + q.high) / 2 : (low + high) / 2; if (this.off == null || Math.abs(this.aim - this.off) > 700) this.off = this.aim
  }
  now() { const p = performance.now(), dt = clamp(p - this.was, 0, 200); this.was = p; if (this.off == null) return this.state ? this.state.now : Date.now(); this.off += clamp(this.aim - this.off, -dt * .04, dt * .04); return p + this.off }

  say(a, more = {}) { if (this.ws?.readyState !== 1 || !this.state) return false; this.ws.send(JSON.stringify({ a, ...more })); return true }
  place(bytes) { if (this.ws?.readyState === 1 && this.state && this.status === 'in') this.ws.send(bytes) }
  leave() { this.say('leave'); this.close() }
  close() { this.over = true; clearInterval(this.beat); for (const t of [this.again, this.next, this.pong]) clearTimeout(t); document.removeEventListener('visibilitychange', this.wake); removeEventListener('pageshow', this.wake); removeEventListener('online', this.back); this.drop() }
}
