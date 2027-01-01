// Thumbs and keys. There are two ways to ride.
// Over a course, put a thumb down and slide it: sideways steers, up asks for more, down steadies. Every new touch is also the tap that asks
// for take-off, so it answers at once. If the thumb starts to slide straight away, the tap is taken back.
// When you're only riding about (`free`), hold a finger down to go, slide it to steer, and let go to stop. Slide a finger across the top of
// the screen to look round, which works standing still too. A second finger looks round wherever it is. A quick tap is a hop, or picks a balloon.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const SKY = .4      // how much of the screen, from the top, is for looking round
const STILL = 260   // ms. A finger that rests up there this long without sliding wants to go, not to look
const SLIP = 280    // ms. A small finger that slips off for a moment shouldn't stop the horse
const SURE = 110    // ms. A tap shouldn't set off a horse that is standing
export class Hands {
  constructor(pad, on) {
    this.pad = pad; this.on = on; this.steer = 0; this.pace = 0; this.keys = new Set(); this.live = false; this.main = this.gaze = this.maybe = null; this.free = false; this.used = false; this.left = -1e9; this.down_ = new Map()
    const o = { passive: false }; pad.addEventListener('pointerdown', e => this.down(e), o); addEventListener('pointermove', e => this.move(e), o); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e), o); pad.addEventListener('contextmenu', e => e.preventDefault())
    for (const n of ['touchstart', 'touchmove']) pad.addEventListener(n, e => e.preventDefault(), o); addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false)); addEventListener('blur', () => { this.keys.clear(); this.drop() })
  }
  drop() { this.main = this.gaze = this.maybe = null; this.down_.clear() }
  down(e) {
    if (!this.live) return; e.preventDefault(); try { this.pad.setPointerCapture(e.pointerId) } catch { } const p = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientX, up: e.clientY, when: e.timeStamp }
    if (!this.free) { if (e.pointerType === 'mouse' && e.button) return; this.on('tap', e); this.main ||= p; return }
    this.down_.set(p.id, { x: p.x, y: p.y, t: e.timeStamp, still: true }); const right = e.pointerType === 'mouse' && e.button
    if (right || this.main) this.gaze ||= p; else if (e.clientY < innerHeight * SKY && !this.maybe && !this.gaze) this.maybe = p; else if (this.maybe) { this.main = p; this.gaze = this.maybe; this.maybe = null } else this.main = p
  }
  move(e) {
    const m = this.main, g = this.gaze, y = this.maybe, d = this.down_.get(e.pointerId); if (d?.still && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) d.still = false
    if (y?.id === e.pointerId) { y.at = e.clientX; y.up = e.clientY; if (Math.hypot(y.at - y.x, y.up - y.y) > 11) { this.gaze = { ...y, x: y.at, y: y.up }; this.maybe = null } return }
    if (g?.id === e.pointerId) { const dx = e.clientX - g.at, dy = e.clientY - g.up; g.at = e.clientX; g.up = e.clientY; if (g.on ||= Math.hypot(g.at - g.x, g.up - g.y) > 6) this.on('look', { dx, dy }); return }
    if (m?.id !== e.pointerId) return; m.at = e.clientX; m.up = e.clientY; if (Math.abs(m.at - m.x) > 14) this.used = true
    if (!this.free && m.when) { if (e.timeStamp - m.when > 95) m.when = 0; else if (Math.hypot(m.at - m.x, m.up - m.y) > 13) { m.when = 0; this.on('untap') } }
    const over = Math.abs(m.at - m.x) - 105; if (over > 0) m.x += Math.sign(m.at - m.x) * over // the middle follows a thumb that wanders off
  }
  up(e) {
    const d = this.down_.get(e.pointerId), tap = this.free && this.live && d?.still && e.type === 'pointerup' && e.timeStamp - d.t < 230; this.down_.delete(e.pointerId); if (this.maybe?.id === e.pointerId) this.maybe = null; if (this.gaze?.id === e.pointerId) this.gaze = null
    if (this.main?.id === e.pointerId) { this.main = null; if (!tap) this.left = performance.now() } if (tap) this.on('tap', e)
  }
  key(e, on) {
    const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'tap', KeyQ: 'q', KeyE: 'e', KeyF: 'fly', KeyC: 'call', ShiftLeft: 'fast', ShiftRight: 'fast' }[e.code]; if (e.target?.closest?.('input')) return
    if (on && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) this.on('pause'); if (on && !e.repeat && e.code === 'KeyV' && this.live) this.on('view'); if (!this.live || !k || e.metaKey || e.ctrlKey) return; e.preventDefault(); if (on && !e.repeat) { if (k === 'tap' && !this.air) this.on('tap', e); if (k === 'fly' || k === 'call') return this.on(k); if (k === 'l' || k === 'r') this.used = true } on ? this.keys.add(k) : this.keys.delete(k)
  }
  get looking() { return !!this.gaze || this.keys.has('q') || this.keys.has('e') }
  // How fast you're asking to go when you're only riding about, as one of the paces in ride.js. Holding on goes up to a canter by itself. Slide up for a gallop, down for a trot or a walk.
  get gait() {
    const K = this.keys, m = this.main; if (K.has('u')) return K.has('fast') ? 4 : 3; if (K.has('d')) return 1; if (!m) return performance.now() - this.left < SLIP ? this.was : 0; if (!this.was && performance.now() - m.when < SURE) return 0
    const up = m.y - m.up, h = Math.min(1, innerHeight / 640), w = this.was || 3; return this.was = up > (w === 4 ? 80 : 105) * h ? 4 : up < (w === 1 ? -80 : -100) * h ? 1 : up < (w < 3 ? -38 : -56) * h ? 2 : 3
  }
  // Up or down, when you're in the air: slide up to climb, down to dive
  get lift() { const K = this.keys, m = this.main; if (K.has('tap')) return 1; if (K.has('d')) return -1; if (!m) return 0; const y = (m.y - m.up) / (92 * Math.min(1, innerHeight / 640)), a = Math.max(0, Math.abs(y) - .24) / .76; return Math.sign(y) * Math.min(1, a) }
  get going() { return this.gait > 0 || (this.air && (this.keys.has('tap') || this.keys.has('d'))) } // anything at all that asks it to fly on
  update(dt) {
    const K = this.keys, y = this.maybe; let to = 0, pace = 0; if (y && performance.now() - y.when > STILL) { this.maybe = null; this.main = { ...y, x: y.at, y: y.up } }
    if (this.main) {
      const m = this.main, x = (m.at - m.x) / 82, y = (m.y - m.up) / 105, bend = Math.sign(x) * Math.max(0, Math.abs(x) - .05); to = -clamp(bend * (.62 + .38 * Math.abs(bend)), -1, 1)
      if (!this.free) pace = clamp(Math.sign(y) * Math.max(0, Math.abs(y) - .2) / .8, -1, 1)
    } else if (this.free) this.was = performance.now() - this.left < SLIP ? this.was : 0
    if (K.has('l')) to += 1; if (K.has('r')) to -= 1; if (K.has('u')) pace += 1; if (K.has('d')) pace -= 1; if (this.free && (K.has('q') || K.has('e'))) this.on('look', { dx: (K.has('e') ? 1 : -1) * 330 * dt, dy: 0 })
    const quick = K.size ? .12 : .045; this.steer += (clamp(to, -1, 1) - this.steer) * (1 - Math.exp(-dt / quick)); this.pace += (clamp(pace, -1, 1) - this.pace) * (1 - Math.exp(-dt / .08))
  }
  stop() { this.live = false; this.drop(); this.keys.clear(); this.steer = this.pace = this.was = 0; this.left = -1e9 }
}
