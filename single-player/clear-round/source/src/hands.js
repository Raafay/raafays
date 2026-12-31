// Thumbs and keys. Put a thumb down and slide it: sideways steers, up asks for more, down steadies. Every new touch is also the tap
// that asks for take-off, so it answers at once. If the thumb starts to slide straight away, the tap is taken back.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export class Hands {
  constructor(pad, on) {
    this.pad = pad; this.on = on; this.steer = 0; this.pace = 0; this.step = 0; this.keys = new Set(); this.live = false; this.main = null; this.free = false; this.used = false
    const o = { passive: false }; pad.addEventListener('pointerdown', e => this.down(e), o); addEventListener('pointermove', e => this.move(e), o); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e), o); pad.addEventListener('contextmenu', e => e.preventDefault())
    for (const n of ['touchstart', 'touchmove']) pad.addEventListener(n, e => e.preventDefault(), o); addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false)); addEventListener('blur', () => { this.keys.clear(); this.main = null })
  }
  down(e) {
    if (!this.live) return; e.preventDefault(); if (e.pointerType === 'mouse' && e.button) return; if (this.free) this.began = { id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY }; else this.on('tap', e)
    if (!this.main) { this.main = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientX, up: e.clientY, from: e.clientY, when: e.timeStamp }; try { this.pad.setPointerCapture(e.pointerId) } catch { } }
  }
  move(e) { const m = this.main; if (!m || m.id !== e.pointerId) return; m.at = e.clientX; m.up = e.clientY; if (m.when) { if (e.timeStamp - m.when > 95) m.when = 0; else if (Math.hypot(m.at - m.x, m.up - m.y) > 13) { m.when = 0; this.on('untap') } } if (Math.abs(m.at - m.x) > 14) this.used = true; if (this.free) { const d = m.from - m.up; if (Math.abs(d) > 52 && Math.abs(d) > Math.abs(m.at - m.x) * .8) { m.from = m.up; this.on('gait', Math.sign(d)) } } const over = Math.abs(m.at - m.x) - 105; if (over > 0) m.x += Math.sign(m.at - m.x) * over } // the middle follows a thumb that wanders off
  up(e) { // when you're only riding, a hop is a quick tap and nothing else, or the horse would jump each time you took up the steering
    const b = this.began; if (b?.id === e.pointerId) { this.began = null; if (this.free && this.live && e.type === 'pointerup' && e.timeStamp - b.t < 230 && Math.hypot(e.clientX - b.x, e.clientY - b.y) < 14) this.on('tap', e) } if (this.main?.id === e.pointerId) this.main = null
  }
  key(e, on) {
    const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'tap' }[e.code]; if (e.target?.closest?.('input')) return
    if (on && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) this.on('pause'); if (on && !e.repeat && e.code === 'KeyV' && this.live) this.on('view'); if (!this.live || !k || e.metaKey || e.ctrlKey) return; e.preventDefault(); if (on && !e.repeat) { if (k === 'tap') this.on('tap', e); else if (this.free && (k === 'u' || k === 'd')) this.on('gait', k === 'u' ? 1 : -1); if (k === 'l' || k === 'r') this.used = true } on ? this.keys.add(k) : this.keys.delete(k)
  }
  update(dt) {
    const K = this.keys; let to = 0, pace = 0
    if (this.main) {
      const m = this.main, x = (m.at - m.x) / 82, y = (m.y - m.up) / 105, bend = Math.sign(x) * Math.max(0, Math.abs(x) - .05); to = -clamp(bend * (.62 + .38 * Math.abs(bend)), -1, 1)
      if (!this.free) pace = clamp(Math.sign(y) * Math.max(0, Math.abs(y) - .2) / .8, -1, 1)
    }
    if (K.has('l')) to += 1; if (K.has('r')) to -= 1; if (K.has('u')) pace += 1; if (K.has('d')) pace -= 1
    const quick = K.size ? .12 : .045; this.steer += (clamp(to, -1, 1) - this.steer) * (1 - Math.exp(-dt / quick)); this.pace += (clamp(pace, -1, 1) - this.pace) * (1 - Math.exp(-dt / .08))
  }
  stop() { this.live = false; this.main = null; this.keys.clear(); this.steer = this.pace = 0 }
}
