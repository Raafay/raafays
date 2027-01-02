// Where you ride: the showground with its fences, the fields beyond, the light, and what a horse can't go through.
import { Group, BufferGeometry, BufferAttribute, Points, ShaderMaterial, DynamicDrawUsage, Mesh, CircleGeometry, MeshStandardMaterial } from 'three'
import { makeArena, loadFences, Fence, makeLine } from 'kit/arena'
import { makeSky } from 'kit/sky'
import { base } from './files.js'
const SHOW = [96, 76] // the showground's half size

export class Place {
  constructor(renderer, scene, quality) { Object.assign(this, { renderer, scene, quality, country: null, busy: () => false, hurry: false, fences: [], lines: null, course: null, open: [], practice: [], naturals: [], shut: true, within: null, tall: [], o: {}, dust: new Dust() }); scene.add(this.dust.points) }
  async ring() {
    const { renderer, scene, quality } = this, [sky, arena, kit] = await Promise.all([makeSky({ renderer, scene, base: base('country'), quality }), makeArena({ renderer, base: base('arena'), quality }), loadFences({ renderer, base: base('arena'), quality })])
    this.sky = sky; this.arena = arena; this.tall = arena.blocks.filter(b => b.r === undefined && Math.min(Math.abs(b.x2 - b.x1), Math.abs(b.z2 - b.z1)) > 2.2); // tents, lorries, stands and the judges' box: things a horse can hide behind
    this.practice = (arena.practice || []).map(f => ({ ...f.spec, both: true, width: f.spec.width || 3.5, spread: f.spec.spread || 0 })); scene.add(arena.group); this.set = new Group(); scene.add(this.set); for (let i = 0; i < 11; i++) { const f = new Fence(kit); f.group.visible = false; this.fences.push(f); this.set.add(f.group) } this.fences[0].puffs() // one puff of dust ready from the start, so the first knock doesn't hold the picture up
    this.lines = [makeLine(kit, 'S'), makeLine(kit, 'F')]; for (const l of this.lines) { const g = l.group || l; g.visible = false; this.set.add(g) }
    this.far = new Mesh(new CircleGeometry(900, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#56702f', roughness: 1 })); this.far.position.y = -.25; scene.add(this.far) // plain green until the fields arrive
  }
  // The fields load quietly while the menus are up, and wait whenever somebody is riding in the ring. `now`: somebody is at the gate
  fields(now) {
    if (now) this.hurry = true; const calm = () => new Promise(r => { const look = () => this.hurry || !this.busy() ? r() : setTimeout(look, 200); look() })
    return this.going ||= calm().then(() => import('kit/country')).then(m => m.makeCountry({ renderer: this.renderer, base: base('country'), quality: this.quality, calm })).then(async c => { c.group.visible = false; this.scene.add(c.group); this.country = c; this.naturals = c.jumps.flatMap(natural); return c }).catch(e => { this.going = null; throw e })
  }
  showFields(on) { if (this.country) this.country.group.visible = on; if (this.far) this.far.visible = !on }
  // `y`: how high up whoever is asking is, as there can be an island in the sky over the fields
  ground = (x, z, y) => Math.abs(x) <= 95 && Math.abs(z) <= 75 || !this.country ? 0 : this.country.ground(x, z, y)
  surface = (x, z, y) => Math.abs(x) < 50 && Math.abs(z) < 32 ? 'sand' : this.country ? this.country.surface(x, z, y) : 'grass'
  // In the air: pushed clear of tents, towers, trees and the islands
  airborne = (x, y, z, r, out) => { let hit = false; out.x = x; out.z = z; if (y < 9 && Math.abs(x) < SHOW[0] + 3 && Math.abs(z) < SHOW[1] + 3) hit = this.blocks(x, z, r, out, -1e9, false); if (this.country?.airborne(out.x, y, out.z, r, this.o2 ||= {})) { out.x = this.o2.x; out.z = this.o2.z; hit = true } return hit }
  bank = (x, z) => this.country?.wide.bank(x, z) || null // the nearest dry land
  // How near the edge of the world this is (0 to 1), and which way is back
  brink = (x, z) => { const q = this.near2 ||= { out: 0, x: 300, z: 0 }; q.out = Math.max(0, Math.min(1, (Math.hypot(x - 300, z) - 1560) / 190)); return q }
  // Is there a tent or a lorry at this spot? And is one of them in the way between two places?
  solid = (x, z, y = 0) => { if (this.country?.wide.tower(x, z, y)) return true; if (y < 9 && Math.abs(x) < SHOW[0] && Math.abs(z) < SHOW[1]) for (const b of this.tall) if (x > Math.min(b.x1, b.x2) && x < Math.max(b.x1, b.x2) && z > Math.min(b.z1, b.z2) && z < Math.max(b.z1, b.z2)) return true; return false }
  between = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .4); for (let i = 1; i < n; i++) if (this.solid(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return true; return false }
  blocks = (x, z, r, out, y, wings) => {
    let hit = false, px = x, pz = z
    if (Math.abs(x) < SHOW[0] + 3 && Math.abs(z) < SHOW[1] + 3) {
      for (const b of this.arena.blocks) {
        if (b.r !== undefined) { const dx = px - b.x, dz = pz - b.z, d = Math.hypot(dx, dz), w = b.r + r; if (d < w) { const k = w / (d || .01); px = b.x + (dx || .01) * k; pz = b.z + dz * k; hit = true } continue }
        const a = Math.min(b.x1, b.x2) - r, c = Math.max(b.x1, b.x2) + r, e = Math.min(b.z1, b.z2) - r, g = Math.max(b.z1, b.z2) + r; if (px > a && px < c && pz > e && pz < g) { const m = Math.min(px - a, c - px, pz - e, g - pz); if (m === px - a) px = a; else if (m === c - px) px = c; else if (m === pz - e) pz = e; else pz = g; hit = true }
      }
      if (this.shut) { const lx = 50 - r - .1, lz = 32 - r - .1; if (Math.abs(px) > lx) { px = Math.sign(px) * lx; hit = true } if (Math.abs(pz) > lz) { pz = Math.sign(pz) * lz; hit = true } } // while you're competing the gate is closed
      if (this.course) for (const f of this.all) {
        const dx = px - f.x, dz = pz - f.z; if (Math.abs(dx) + Math.abs(dz) > 9) continue; const s = Math.sin(f.heading), c = Math.cos(f.heading), t = dx * s + dz * c; let u = dx * c - dz * s; const w = f.width / 2, from = this.open.includes(f) && (this.open === this.all || t < 0) ? w + .1 : 0, to = w + .75, near = -.25 - r, far = f.spread + .25 + r, au = Math.abs(u), k = Math.sign(u) || 1
        if (t > near && t < far && au < to + r && (from === 0 || au > from - r * .4)) { const opts = [to + r - au, t - near, far - t]; if (from) opts.push(au - from + r * .4); const m = Math.min(...opts), i = opts.indexOf(m); let t2 = t; if (i === 0) u = k * (to + r); else if (i === 1) t2 = near; else if (i === 2) t2 = far; else u = k * (from - r * .4); px = f.x + s * t2 + c * u; pz = f.z + c * t2 - s * u; hit = true }
      }
    }
    if (this.country && (Math.abs(px) > 90 || Math.abs(pz) > 70) && this.country.blocks(px, pz, r, this.o, y, wings)) { px = this.o.x; pz = this.o.z; hit = true }
    if (this.within) { const [w, d] = this.within; if (Math.abs(px) > w - r) { px = Math.sign(px) * (w - r); hit = true } if (Math.abs(pz) > d - r) { pz = Math.sign(pz) * (d - r); hit = true } } // in hide and seek nobody leaves the showground
    out.x = px; out.z = pz; return hit
  }
  byWater(x, z) { const l = this.country?.land; return !!l && l.read(l.toWater, x, z) < 12.5 }
  inWood(x, z) { return x > 395 && x < 635 && z > 30 && z < 230 }
  brush(f) { this.fences[this.all.indexOf(f)]?.rattle?.({ strength: .7 }) } // touched, but it stayed up
  // Sets the course out. Null clears the ring.
  lay(course) {
    this.course = course; this.all = course ? [...course.fences, course.joker] : []; this.fences.forEach((f, i) => { const spec = this.all[i]; f.group.visible = !!spec; if (spec) { f.set(spec); if (f.half) spec.width = Math.max(spec.width, f.half * 2) } })
    this.loose = this.all.map(f => ({ ...f, both: true })); this.lines.forEach((l, i) => { const g = l.group || l, at = course && (i ? course.finish : course.start); g.visible = !!at; if (at) { g.position.set(at.x, 0, at.z); g.rotation.y = at.heading; l.set?.(at) } })
  }
  knock(f, d) { this.fences[this.all.indexOf(f)]?.knock(d) }
  update(dt, time, camera, s) {
    this.sky.follow(s.x, s.z, s.y); this.sky.update(dt, camera); const near = Math.abs(s.x) < 420 && Math.abs(s.z) < 420 && s.y < 200; this.arena.group.visible = this.set.visible = Math.hypot(s.x, s.z) < 560 + s.y; if (near) { this.arena.update(dt, time, camera, s); for (const f of this.fences) f.update(dt) } if (this.country?.group.visible) this.country.update(dt, time, camera, s); this.dust.update(dt)
  }
}

// The fields give the middle of each fence. The riding wants the front of it, and takes a bank in two hops: up, then off again.
function natural(j) {
  const s = Math.sin(j.heading), c = Math.cos(j.heading), at = (m, more) => ({ kind: j.kind, x: j.x + s * m, z: j.z + c * m, heading: j.heading, h: j.h, spread: j.spread, width: j.width || 3.5, both: true, ...more })
  return j.kind === 'bank' ? [at(-j.spread / 2, { spread: .2 }), at(j.spread / 2 - .2, { spread: .2 })] : [at(-j.spread / 2)]
}

// Sand kicked up by hooves, and splashes. One small cloud of points that is used over and over.
class Dust {
  constructor(n = 90) {
    this.n = n; this.i = 0; this.live = 0; this.at = new Float32Array(n * 4); this.v = new Float32Array(n * 4); this.kind = new Float32Array(n * 4); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); for (const [k, a] of [['at', this.at], ['tint', this.kind]]) g.setAttribute(k, new BufferAttribute(a, 4).setUsage(DynamicDrawUsage)); this.g = g
    this.points = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: 900 } }, vertexShader: 'attribute vec4 at, tint; uniform float size; varying vec4 vT; void main() { vec4 p = modelViewMatrix * vec4(at.xyz, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * tint.w / max(.4, -p.z); vT = vec4(tint.rgb, at.w); if (at.w <= 0.) gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'varying vec4 vT; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vT.rgb, vT.a * smoothstep(1., .1, d)); }' })); this.points.frustumCulled = false; this.points.renderOrder = 5; this.light = 1
  }
  kick(x, y, z, s, hard, what) {
    const wet = what === 'water', n = wet ? 7 : what === 'sand' || what === 'track' ? 3 : 0; if (!n) return
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, r = Math.random, a = r() * 6.28, out = wet ? 1.1 : .35; this.at.set([x + (r() - .5) * .12, y + .03, z + (r() - .5) * .12, (wet ? .5 : .2) * hard], i * 4); this.v.set([Math.cos(a) * out * r() - Math.sin(s.heading) * s.speed * .06, wet ? 1.2 + r() * 1.6 : .35 + r() * .55, Math.sin(a) * out * r() - Math.cos(s.heading) * s.speed * .06, wet ? .9 : .5], i * 4); const l = this.light * (.9 + r() * .2); this.kind.set(wet ? [.8 * l, .86 * l, .9 * l, .035 + r() * .03] : [.72 * l, .6 * l, .44 * l, .1 + r() * .12], i * 4) } this.live = 1.4
  }
  update(dt) { this.points.visible = this.live > 0; if (this.live <= 0) return; this.live -= dt; const { at, v, kind } = this; for (let i = 0; i < this.n * 4; i += 4) { if (at[i + 3] <= 0) continue; v[i + 1] -= (v[i + 3] > .7 ? 7 : .8) * dt; at[i] += v[i] * dt; at[i + 1] += v[i + 1] * dt; at[i + 2] += v[i + 2] * dt; at[i + 3] -= v[i + 3] * .45 * dt; if (v[i + 3] < .7) kind[i + 3] += .22 * dt } this.g.attributes.at.needsUpdate = this.g.attributes.tint.needsUpdate = true }
}
