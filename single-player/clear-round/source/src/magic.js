// Glitter, fire and rainbows: what trails behind a unicorn, what a dragon breathes, and the sparkle when something comes or goes.
// One cloud of points for all of it, and a ribbon for each unicorn in the air.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, CircleGeometry, Points, ShaderMaterial, Vector3 } from 'three'
import { DRAGONS } from '../parts/dragon/dragon.js'
const R = Math.random, c = new Color(), at = new Vector3(), way = new Vector3(), BOW = ['#ff5a6e', '#ff9d3c', '#ffe14d', '#62e07a', '#4fb4ff', '#a97bff', '#ff8be0']
const STAR = 'attribute vec4 at, tint; uniform float size; varying vec4 vT; varying float vS; void main() { vec4 p = viewMatrix * vec4(at.xyz, 1.); gl_Position = projectionMatrix * p; vS = step(0., at.w); gl_PointSize = min(240., size * abs(at.w) / max(.4, -p.z)); vT = tint; if (tint.a <= .004) gl_Position = vec4(2., 2., 2., 1.); }'
const GLOW = 'varying vec4 vT; varying float vS; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), soft = pow(max(0., 1. - d), 1.7), star = max(0., 1. - abs(q.x) * 7. - abs(q.y) * .9) + max(0., 1. - abs(q.y) * 7. - abs(q.x) * .9), k = mix(soft, soft * .5 + star, vS); gl_FragColor = vec4(vT.rgb * k * vT.a, 1.); }'

export class Magic {
  constructor(scene, n = 560) {
    this.n = n; this.i = 0; this.list = Array.from({ length: n }, () => ({ life: 0 })); this.at = new Float32Array(n * 4); this.tint = new Float32Array(n * 4); const g = this.g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); for (const [k, a] of [['at', this.at], ['tint', this.tint]]) g.setAttribute(k, new BufferAttribute(a, 4).setUsage(DynamicDrawUsage))
    this.points = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { size: { value: 900 } }, vertexShader: STAR, fragmentShader: GLOW })); this.points.frustumCulled = false; this.points.renderOrder = 9; this.points.visible = false; this.group = new Group(); this.group.add(this.points); scene.add(this.group); this.live = 0; this.bows = new Map(); this.shade = null
  }
  // star: a twinkle, and not a soft glow
  puff(x, y, z, vx, vy, vz, life, s0, s1, a, b, { star = true, fall = .6, drag = 1.4, glow = 1 } = {}) { const p = this.list[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx, vy, vz, life, age: 0, s0, s1, star, fall, drag, glow, spin: R() * 6 }); (p.a ||= new Color()).set(a); (p.b ||= new Color()).set(b); this.live = Math.max(this.live, life) }
  // A burst of glitter all round something, as it comes or goes
  burst(s, tall = 1.5, hex = null, n = 54) { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = .4 + R() * 1.3 * tall; this.puff(s.x + Math.sin(a) * r, s.y + R() * 2.4 * tall, s.z + Math.cos(a) * r, Math.sin(a) * (1 + 2 * R()), 1 + 2.6 * R(), Math.cos(a) * (1 + 2 * R()), .7 + .8 * R(), .34, .05, hex || BOW[i % 7], '#ffffff', { glow: 1.5 }) } for (let i = 0; i < 6; i++) this.puff(s.x + (R() - .5), s.y + 1 + R() * tall, s.z + (R() - .5), 0, .5, 0, .5, 2.2 * tall, 3.4 * tall, '#fff3d0', hex || '#ff9ae0', { star: false, glow: .5 }) }
  // What follows somebody through the air. `o` keeps what has to be remembered from one frame to the next
  trail(dt, s, sort, o, mount, key) {
    const up = s.fly > .25 && (sort === 'unicorn' || sort === 'alicorn'); if (up) { o.owed = (o.owed || 0) + dt * (sort === 'unicorn' ? 34 : 22); while (o.owed > 1) { o.owed--; const k = (R() - .5) * 1.3, b = -.9 + R() * 1.7, si = Math.sin(s.heading), co = Math.cos(s.heading); this.puff(s.x + si * b + co * k, s.y + .2 + R() * 1.3, s.z + co * b - si * k, (R() - .5) * .8 + si * s.speed * .3, -.3 + R() * .6, (R() - .5) * .8 + co * s.speed * .3, .8 + R() * .9, .26, .04, BOW[Math.floor(R() * 7)], '#ffffff', { glow: 1.25, drag: 2.2 }) } }
    let b = this.bows.get(key); if (sort === 'unicorn' && s.fly > .25) { if (!b) this.bows.set(key, b = new Bow(this.group)); b.step(dt, s, true) } else if (b) { b.step(dt, s, false); if (b.gone) { b.dispose(); this.bows.delete(key) } }
    if (o.fire > 0) { o.fire -= dt; mount.nose(at, way); const glow = DRAGONS[o.hue]?.glow || '#ff7a1e', v = s.speed, si = Math.sin(s.heading), co = Math.cos(s.heading); for (let i = 0; i < 4; i++) { const w = 19 + R() * 9, q = () => (R() - .5) * 3.4; this.puff(at.x, at.y, at.z, way.x * w + si * v + q(), way.y * w + 2.2 + (s.vy || 0) + q(), way.z * w + co * v + q(), .55 + R() * .5, .5, 4.2, i ? glow : '#fff1b8', i ? '#5a1204' : glow, { star: false, fall: -5, drag: 1, glow: .6 }) } if (R() < .5) this.puff(at.x, at.y, at.z, way.x * 15 + si * v + (R() - .5) * 4, way.y * 15 + 1 + R() * 2, way.z * 15 + co * v + (R() - .5) * 4, .9, .16, .05, '#fff1b8', glow, { glow: 1.6 }) }
  }
  forget(key) { const b = this.bows.get(key); if (b) { b.dispose(); this.bows.delete(key) } }
  clear() { for (const k of [...this.bows.keys()]) this.forget(k); for (const p of this.list) p.life = 0; this.live = .01 }
  update(dt, size) {
    this.points.visible = this.live > 0; if (!this.points.visible) return; this.points.material.uniforms.size.value = size; this.live -= dt; const { at, tint } = this
    for (let i = 0; i < this.n; i++) { const p = this.list[i], k = i * 4; if (!(p.life > 0)) { if (tint[k + 3]) tint[k + 3] = 0; continue } p.age += dt; const t = p.age / p.life; if (t >= 1) { p.life = 0; tint[k + 3] = 0; continue } const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; at[k] = p.x; at[k + 1] = p.y; at[k + 2] = p.z; at[k + 3] = (p.s0 + (p.s1 - p.s0) * t) * (p.star ? 1 : -1); c.copy(p.a).lerp(p.b, t); const w = p.glow * (p.star ? .65 + .35 * Math.sin(p.age * 21 + p.spin) : 1) * Math.min(1, t * 9) * (1 - t) ** .8; tint[k] = c.r; tint[k + 1] = c.g; tint[k + 2] = c.b; tint[k + 3] = w }
    this.g.attributes.at.needsUpdate = this.g.attributes.tint.needsUpdate = true
  }
}

// The rainbow behind a unicorn as it flies
const LONG = 46
class Bow {
  constructor(group) {
    this.pts = []; this.since = 0; this.show = 0; const g = this.g = new BufferGeometry(); this.p = new Float32Array(LONG * 2 * 3); this.t = new Float32Array(LONG * 2 * 2); g.setAttribute('position', new BufferAttribute(this.p, 3).setUsage(DynamicDrawUsage)); g.setAttribute('uv', new BufferAttribute(this.t, 2).setUsage(DynamicDrawUsage)); const idx = []; for (let i = 0; i < LONG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } g.setIndex(idx)
    this.mesh = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { much: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float much; void main() { vec3 h = clamp(abs(fract(vU.x * .8 + vec3(0., .6667, .3333)) * 6. - 3.) - 1., 0., 1.); gl_FragColor = vec4(mix(vec3(1.), h, .8), .62 * much * smoothstep(0., .12, vU.x) * smoothstep(1., .88, vU.x) * smoothstep(0., .1, vU.y) * pow(1. - vU.y, 1.3)); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; group.add(this.mesh)
  }
  get gone() { return this.show < .01 }
  step(dt, s, on) {
    this.show += ((on ? 1 : 0) - this.show) * (1 - Math.exp(-dt / (on ? .5 : .35))); this.since += dt; const si = Math.sin(s.heading), co = Math.cos(s.heading), tilt = Math.sin(s.roll || 0), now = [s.x - si * 1.1, s.y + .95, s.z - co * 1.1, co * .55, tilt * .55, -si * .55]; if (!this.pts.length || this.since > .045) { this.pts.unshift(now); this.since = 0; if (this.pts.length > LONG) this.pts.pop() } else this.pts[0] = now
    for (let i = 0; i < LONG; i++) { const q = this.pts[Math.min(i, this.pts.length - 1)], k = i * 6, w = 1 + i * .012; for (const e of [0, 1]) { const m = e ? w : -w; this.p[k + e * 3] = q[0] + q[3] * m; this.p[k + e * 3 + 1] = q[1] + q[4] * m; this.p[k + e * 3 + 2] = q[2] + q[5] * m; this.t[i * 4 + e * 2] = e; this.t[i * 4 + e * 2 + 1] = i / (LONG - 1) } } this.g.attributes.position.needsUpdate = this.g.attributes.uv.needsUpdate = true; this.mesh.material.uniforms.much.value = this.show
  }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.mesh.material.dispose() }
}

// The soft shadow under somebody in the air, so that you can tell how high they are
export class Under {
  constructor(scene) { const m = new MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = uv * 2. - 1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <map_fragment>', 'diffuseColor.a *= smoothstep(1., .15, length(vC));') }; this.mesh = new Mesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), m); this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh) }
  step(s, ground, big) { const h = ground(s.x, s.z, s.y), up = s.y - h, on = s.fly > .1 && up < 140; this.mesh.visible = on; if (!on) return; const e = .8 * big, sl = (ground(s.x + e, s.z, s.y) - ground(s.x - e, s.z, s.y)) / (2 * e), sm = (ground(s.x, s.z + e, s.y) - ground(s.x, s.z - e, s.y)) / (2 * e); this.mesh.position.set(s.x, h + .12 + Math.min(1.2, up * .012), s.z); this.mesh.rotation.set(Math.atan(-sm) * -1, 0, Math.atan(sl)); const w = (1.5 + up * .025) * big; this.mesh.scale.set(w, 1, w); this.mesh.material.opacity = .42 * Math.min(1, s.fly) * Math.max(0, 1 - up / 140) }
}
