// The camera. From the saddle, from behind, from the side of the ring, or walking round the horse. When you're only riding about you can look
// round from the saddle or from behind while the horse carries on, and the view comes back by itself.
import { Euler, MathUtils, Matrix4, Vector3 } from 'three'
import { wrap } from './track.js'
const { clamp, lerp } = MathUtils, ease = (t, dt) => 1 - Math.exp(-dt / t)
const still = tall => clamp(2 * Math.atan(.26 / Math.min(tall, 1.35)) * 57.296, 31, 56) // how wide it sees when you're looking at your horse, in degrees
export class Eye {
  constructor(camera, ground) {
    this.c = camera; camera.rotation.order = 'YXZ'; this.ground = ground; this.view = 'turn'; this.yaw = this.pitch = 0; this.spin = 0; this.back = 0; this.fresh = true; this.shift = [0, 0]; this.fit = 1; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.turn = { a: .9, up: .1, far: 6, at: new Vector3(0, 1.25, .15), drift: 0 }; this.now = { a: .9, up: .1, far: 6, at: new Vector3(0, 1.25, .15) }; this.stand = new Vector3(); this.look = new Vector3(); this.p = new Vector3(); this.peek = { yaw: 0, up: 0, rest: 9 }; this.room = 9; this.big = 1; this.off = new Vector3(); this.m = new Matrix4(); this.e = new Euler(0, 0, 0, 'YXZ'); this.solid = () => false // solid(x, z): is there something as tall as a tent there?
  }
  set(view) { if (this.view !== view) { this.view = view; this.fresh = true } }
  // Looks round, by so many parts of the screen's shorter side. Slide right to look right.
  glance(dx, dy) { const p = this.peek; p.yaw = wrap(p.yaw - dx * 3.3); p.up = clamp(p.up + dy * 1.1, -.35, 1); p.rest = 0 }
  // `held`: a finger is still looking. Once it lets go, the view comes back as soon as the horse is on the move. Standing still, it stays where you left it.
  settle(dt, s, held) { const p = this.peek; if (held) { p.rest = 0; return } p.rest += dt; if (s.speed < .5 || p.rest < .45) return; const k = ease(.28, dt); p.yaw -= p.yaw * k; p.up -= p.up * k; if (Math.abs(p.yaw) < .002) p.yaw = p.up = 0 }
  slide(x, y, z) { this.off.set(x, y, z) } // you've hopped across to something else: the view glides there
  ahead() { this.peek.yaw = this.peek.up = 0; this.peek.rest = 9 }
  // Stands somebody by the ring, ahead of the horse and off to one side, to watch it come past.
  watch(s, ahead = 11, side = 7, up = 1.55, edge = [46, 28.5]) {
    const f = [Math.sin(s.heading), Math.cos(s.heading)], best = [1, -1].map(k => { const x = s.x + f[0] * ahead + f[1] * side * k, z = s.z + f[1] * ahead - f[0] * side * k, out = edge ? Math.max(0, Math.abs(x) - edge[0]) + Math.max(0, Math.abs(z) - edge[1]) : 0; return [out, x, z] }).sort((a, b) => a[0] - b[0])[0]
    const x = edge ? clamp(best[1], -edge[0], edge[0]) : best[1], z = edge ? clamp(best[2], -edge[1], edge[1]) : best[2]; this.stand.set(x, this.ground(x, z) + up, z); this.set('side'); this.fresh = true
  }
  fills(tall) { return .47 / (2 * Math.tan(still(tall) / 114.592)) } // how much of the screen's height a horse and rider take up, with a little to spare
  update(dt, s, mover, aim, w, h, held) {
    this.off.multiplyScalar(Math.exp(-dt / .24)); const fly = s.fly || 0; this.settle(dt, s, held); const c = this.c, peek = this.peek, tall = w / h, wide = clamp(2 * Math.atan(Math.tan(.44) / tall) * 57.296, 56, 84); let fov = wide
    if (this.view === 'saddle') {
      const e = mover.eye, si = Math.sin(s.heading), co = Math.cos(s.heading), k = this.calm ? .15 : 1, ez = e.z - .3; if (fly > .01) { this.m.makeRotationFromEuler(this.e.set(-(s.pitch || 0) * .85, s.heading, s.roll || 0)); c.position.set(e.x, e.y + .06, ez).applyMatrix4(this.m); c.position.x += s.x; c.position.y += s.y; c.position.z += s.z } else c.position.set(s.x + si * ez + co * e.x, s.y + e.y + .06, s.z + co * ez - si * e.x); c.position.add(this.off) // a little behind the rider's eyes, so your hands and the reins are in the picture
      const tilt = -.0029 * wide, side = Math.min(.95, Math.atan(Math.tan(wide / 114.592) * tall) + .03); let want = 0, down = tilt
      // `side` is how far you can look round and still see an ear. When the fence is almost straight behind, the head doesn't swap shoulders
      if (aim) { const a = wrap(Math.atan2(aim.x - c.position.x, aim.z - c.position.z) - s.heading), far = Math.hypot(aim.x - c.position.x, aim.z - c.position.z); want = clamp(a * .92, -side, side) * clamp((far - 2.5) / 6, 0, 1); if (Math.abs(a) > 1.9 && this.yaw * a < 0) want = Math.sign(this.yaw) * side; down = tilt + clamp(Math.atan2(aim.y - e.y - s.y, Math.max(far, 6)) * .5 + .02, -.09, .04) }
      want = clamp(want + clamp(s.turn * .16, -.16, .16), -side, side); if (this.fresh) { this.yaw = want; this.pitch = down }
      this.yaw += (want - this.yaw) * ease(.24, dt); this.pitch += (down - this.pitch) * ease(.35, dt); c.rotation.set(this.pitch - e.pitch * .32 * k - peek.up * .5 + (s.pitch || 0) * fly * .62 * Math.cos(peek.yaw) - .05 * fly, s.heading + Math.PI + this.yaw + peek.yaw, (e.roll * .4 - (s.roll || 0) * fly * .6) * k * Math.cos(peek.yaw)); fov = wide + clamp((s.speed - 7) * 1.1, 0, 4) + fly * clamp((s.speed - 14) * .35, 0, 5)
    } else if (this.view === 'out') {
      let want = s.heading; if (aim) { const a = wrap(Math.atan2(aim.x - s.x, aim.z - s.z) - s.heading), far = Math.hypot(aim.x - s.x, aim.z - s.z); want += clamp(a, -1.1, 1.1) * .5 * clamp((far - 3) / 9, 0, 1) }
      if (this.fresh) { this.back = want; this.lag = s.y } this.back += wrap(want - this.back) * ease(.42, dt); this.lag += (s.y - this.lag) * ease(.2 - .09 * fly, dt); if (Math.abs(s.y - this.lag) > 30) this.lag = s.y
      const big = this.size = this.fresh || !this.size ? this.big : this.size + (this.big - this.size) * ease(.3, dt), tip = (s.pitch || 0) * fly * .8, most = (tall < 1 ? 6.6 : 5.6) * big * (1 + .32 * fly) * Math.cos(tip), a = this.back + peek.yaw, si = Math.sin(a), co = Math.cos(a); let free = most; for (let d = 1; d <= most + .4; d += .35) if (this.solid(s.x - si * d, s.z - co * d, s.y + 2)) { free = Math.max(.45, d - .55); break } // never from inside a tent or a lorry: with no room behind, it looks over the rider's head
      this.room = this.fresh ? free : free < this.room ? free : this.room + (free - this.room) * ease(.35, dt); const far = this.room, x = s.x - si * far, z = s.z - co * far, near = most - far
      const high = this.lag + 2.75 * (.45 + .55 * big) * (1 - .12 * fly) + peek.up * 5 + near * .22 - Math.sin(tip) * most * .9; c.position.set(x, Math.max(high, this.ground(x, z, this.lag + 4) + 1), z).add(this.off); this.look.set(s.x + si * 2.2, this.lag + 1.45 * (.3 + .7 * big) + near * .12 + Math.sin(tip) * 3, s.z + co * 2.2).add(this.off); c.lookAt(this.look); c.rotation.z -= (s.roll || 0) * fly * .22 * Math.cos(peek.yaw); fov = clamp(wide * .8, 48, 66) + fly * clamp((s.speed - 12) * .5, 0, 9)
    } else if (this.view === 'side') {
      this.p.set(s.x, s.y + 1.45 + (s.air ? .3 : 0), s.z); if (this.fresh) this.look.copy(this.p); this.look.lerp(this.p, ease(.09, dt)); c.position.copy(this.stand); c.lookAt(this.look); const d = this.stand.distanceTo(this.look); fov = clamp(2 * Math.atan((tall < 1 ? 2.5 / tall : 2.6) / Math.max(d, 3)) * 57.296, 16, 74)
    } else {
      const t = this.turn, n = this.now, k = this.fresh ? 1 : ease(.32, dt); t.a += t.drift * dt; n.a += (t.a - n.a) * k; n.up += (t.up - n.up) * k; n.far += (t.far - n.far) * k; n.at.lerp(t.at, k); const si = Math.sin(s.heading), co = Math.cos(s.heading), a = s.heading + n.a, far = n.far * this.fit
      this.look.set(s.x + si * n.at.z + co * n.at.x, s.y + n.at.y, s.z + co * n.at.z - si * n.at.x); c.position.set(this.look.x + Math.sin(a) * Math.cos(n.up) * far, this.look.y + Math.sin(n.up) * far, this.look.z + Math.cos(a) * Math.cos(n.up) * far); c.position.y = Math.max(c.position.y, this.ground(c.position.x, c.position.z) + .35); c.lookAt(this.look); fov = still(tall)
    }
    this.fresh = false; if (Math.abs(fov - c.fov) > .02 || c.aspect !== tall) { c.fov = fov; c.aspect = tall; c.updateProjectionMatrix() }
    const x = Math.round(-this.shift[0] * w), y = Math.round(-this.shift[1] * h), v = c.view?.enabled ? c.view : null; if ((v ? v.offsetX : 0) !== x || (v ? v.offsetY : 0) !== y || (v && (v.fullWidth !== w || v.fullHeight !== h))) { if (x || y) c.setViewOffset(w, h, x, y, w, h); else c.clearViewOffset() }
  }
}
