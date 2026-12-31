// What a high score ride is worth, and who is next to beat. Nothing in here touches the page.
// Every metre counts for more the faster you go: one point at 70 mph, two at 140. Passing close is worth extra, and more again if you do it several times running.
import { SLICE } from './stops.js'
export const CLOSE = 60, BETWEEN = 150, MOST = 5, KEEPS = 4 // a close pass, going between two, the most those are multiplied by, and how many seconds that lasts

export class Points {
  constructor() { Object.assign(this, { total: 0, times: 1, left: 0, close: 0, metres: 0, ms: 0, side: 0, last: -1e9, bytes: [], cut: 0, sent: 0 }) }
  // Every step: how long it was, how far the bike went, and whether that was somewhere that doesn't count, like the hard shoulder.
  ride(dt, metres, idle) {
    this.ms += dt * 1000; this.metres += metres; if (!idle && dt > 0) this.total += metres * metres / dt / .44704 / 70
    if (this.left > 0 && (this.left -= dt) <= 0) { this.left = 0; this.times = 1 }
    while (this.ms - this.cut >= SLICE) { this.cut += SLICE; this.slice(this.metres - metres * Math.min(1, (this.ms - this.cut) / Math.max(dt * 1000, 1e-9))) }
  }
  slice(at) { const m = Math.min(255, Math.max(0, Math.round(at) - this.sent)); this.bytes.push(m); this.sent += m }
  // Somebody has been passed with less than half a metre to spare. `side` is -1 if they were on the left and 1 if on the right.
  pass(side) {
    const two = this.ms - this.last < 450 && side === -this.side, won = (two ? BETWEEN : CLOSE) * this.times; this.last = this.ms; this.side = side; this.close++
    this.total += won; this.times = Math.min(MOST, this.times + 1); this.left = KEEPS; return { won, two }
  }
  touch() { this.times = 1; this.left = 0 } // bumped into something
  get score() { return Math.floor(this.total) }
  // What the server needs to check it: metres gone in every two seconds, and how long the last bit was.
  trace() { if (this.sealed) return this.sealed; const rest = Math.round(this.ms - this.cut); if (rest) this.slice(this.metres); return this.sealed = { run: btoa(String.fromCharCode(...this.bytes)), rest: rest || SLICE, close: this.close, points: this.score } }
}

// Everyone worth chasing, lowest first. A friend's score from a link comes before anyone else, then your own best and whoever is above you on the ranking.
export function chase(rows, { plate = null, best = 0, dare = null } = {}) {
  const all = (rows || []).filter(r => r.plate !== plate && r.plate !== dare?.plate).map(r => ({ plate: r.plate, points: r.points })); if (best) all.push({ mine: true, points: best })
  return { dare: dare?.points ? dare : null, all: all.sort((a, b) => a.points - b.points), next(score) { return this.dare && this.dare.points >= score ? this.dare : this.all.find(r => r.points >= score) || null } }
}
