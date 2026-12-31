// The joystick on the riding screen: a disc of clear glass with a smaller one in the middle that goes wherever the thumb does. It rests in a corner.
// Touch it there and it works like any joystick, or touch the road anywhere else and it comes to the thumb. The edges and the words are part of the
// page. The glass itself, bending the road behind it, is drawn with the picture (see `develop` in lens.js), which asks for `glass`.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), toward = (a, b, k) => a + (b - a) * k
// How far a thumb slides before it counts, and for full measure, in dots on the page: to go, to brake, and to lean all the way over.
export const GO = [16, 60], BRAKE = [26, 76], LEAN = 82
export const pushed = dy => ({ gas: clamp((-dy - GO[0]) / (GO[1] - GO[0]), 0, 1), brake: clamp((dy - BRAKE[0]) / (BRAKE[1] - BRAKE[0]), 0, 1) })

export class Stick {
  // box: the joystick on the page. dock: an empty box that the stylesheet puts where it rests.
  constructor(box, dock) { Object.assign(this, { box, dock, knob: box.querySelector('.knob'), x: 0, y: 0, r: 0, kx: 0, ky: 0, home: null, held: false, on: false, lit: 0, glass: null, was: '' }) }
  // Where it rests, which changes with the size of the screen and the side it is on.
  rest() { const q = this.dock.getBoundingClientRect(); if (!q.width) { this.home = null; return } this.home = { x: q.left + q.width / 2, y: q.top + q.height / 2 }; this.r = q.width / 2; this.box.style.width = this.box.style.height = q.width + 'px'; if (!this.held) { this.x = this.home.x; this.y = this.home.y } }
  over(x, y) { return this.on && !!this.home && Math.hypot(x - this.x, y - this.y) < this.r * 1.12 } // is this on the glass?
  // The thumb is down, and the middle of the joystick is at x, y.
  grab(x, y) { this.held = true; this.x = x; this.y = y }
  drop() { this.held = false }
  // Once a frame. lean, gas and brake say what the bike is being asked to do, so that keys move it too. dx and dy are where the thumb is, if there is one.
  tick(dt, { show, lean = 0, gas = 0, brake = 0, dx = 0, dy = 0 }) {
    this.on = show && !!this.home; if (!this.on) { this.glass = null; return } const R = this.r, far = R * .74; let x = this.held ? dx : lean * far, y = this.held ? dy : (brake - gas) * far; const l = Math.hypot(x, y); if (l > far) { x *= far / l; y *= far / l }
    const k = Math.min(1, dt * (this.held ? 60 : 16)); this.kx = toward(this.kx, x, k); this.ky = toward(this.ky, y, k); if (!this.held) { const q = Math.min(1, dt * 11); this.x = toward(this.x, this.home.x, q); this.y = toward(this.y, this.home.y, q) }
    const busy = this.held || Math.abs(lean) + gas + brake > .02; this.lit = toward(this.lit, busy ? 1 : 0, Math.min(1, dt * (busy ? 14 : 3)))
    const put = (el, x, y, k) => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${k.toFixed(3)})` }, now = `${gas > .02 ? 'go' : brake > .02 ? 'stop' : ''}`; put(this.box, this.x, this.y, 1); put(this.knob, this.kx, this.ky, 1 + this.lit * .06); this.box.style.opacity = (.86 + .14 * this.lit).toFixed(2); if (now !== this.was) this.box.dataset.does = this.was = now
    this.glass = { x: this.x, y: this.y, r: R, kx: this.x + this.kx, ky: this.y + this.ky, kr: R * .43 * (1 + this.lit * .06), on: .85 + .15 * this.lit }
  }
}
