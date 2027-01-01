// What somebody is riding, with its tack and rider, ready to be moved about: a horse, one with wings, or a dragon.
import { Group } from 'three'
import { makeHorse } from 'kit/coat'
import { makeTack, makeRider, makeReins } from 'kit/tack'
import { Mover, stride } from 'kit/move'
import { Wings } from '../parts/wings/wings.js'
import { Dragon, loadDragon } from '../parts/dragon/dragon.js'
import { base } from './files.js'
import { rideOf, riding } from './look.js'

// The dragon is fetched the first time anybody needs one
let coming = null, arrived = null
export const dragonKit = () => coming ||= loadDragon(base('dragon') + 'dragon.bin').then(k => arrived = k).catch(e => { coming = null; throw e })
export const ready = look => !rideOf(look).dragon || !!arrived
// A mount for this look. A dragon that hasn't arrived yet is a horse until it does
export function makeMount(kit, look, o = {}) { const r = rideOf(look); if (r.dragon && arrived) return new Scaly(kit, look, r, o); if (r.dragon) dragonKit().catch(() => { }); return new Mount(kit, look, o) }

export class Mount {
  constructor(kit, look, { quality = 1, level = 0 } = {}) {
    this.group = new Group(); this.level = -1; const seen = riding(look); this.ride = rideOf(look)
    this.horse = makeHorse(kit.horse, seen, { quality }); this.tack = makeTack(kit.tack, this.horse.skeleton, seen, { quality }); this.rider = makeRider(kit.tack, seen, { quality }); this.reins = makeReins(kit.tack, seen, { quality })
    this.group.add(this.horse.group, this.tack.group, this.rider.group, this.reins.group); this.mover = new Mover(this.horse.bones, this.rider.bones); this.view = this.mover; this.look = look; this.feathers = this.ride.wings ? new Wings(this.horse.bones, this.ride.wings) : null
    this.sky = { x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, v: 0, ph: 0, off: false, aloft: false, s: {} }; this.setLevel(level)
  }
  fits(look) { const r = rideOf(look); return r === this.ride || (!r.dragon && !!r.wings === !!this.feathers) } // can this one simply be repainted to look like that?
  setLook(look) { this.look = look; this.ride = rideOf(look); const seen = riding(look); for (const p of [this.horse, this.tack, this.rider, this.reins]) p.setLook?.(seen); if (this.feathers && this.ride.wings) this.feathers.colours(this.ride.wings) }
  setLevel(n) { if (n === this.level) return; this.level = n; for (const p of [this.horse, this.tack, this.rider]) p.setLevel?.(n); this.reins.group.visible = n < 2 }
  own(on) { if (on !== this.mine) { this.mine = on; this.rider.setOwn?.(on) } } // seen from this rider's own eyes?
  place(s) { this.group.position.set(s.x, s.y, s.z); this.group.rotation.set(-(s.pitch || 0) * .85, s.heading, s.roll || 0, 'YXZ') }
  step(dt, s) {
    this.place(s); this.mover.update(dt, this.footing(dt, s)); this.feathers?.step(dt, s); const off = s.fall > .04; this.reins.group.visible = this.level < 2 && !off; if (this.level < 2 && !off) this.reins.update(this.horse.bones, this.rider.bones, s.air ? .2 : s.gait < .5 ? 1 : .5)
  }
  // In the air it canters on nothing. The mover holds each hoof to one spot in the world, so it is given a world that goes by at a canter, and when it
  // comes down the real ground is slid under that one, which is how its legs can land without a jump
  footing(dt, s) {
    const k = this.sky, fly = s.fly || 0; if (fly < .02 && !k.off) return s; const f = k.s, moved = Math.hypot(s.x - k.x - k.ox, s.z - k.z - k.oz) > Math.abs(s.speed) * dt * 3 + 1.5
    if (!k.off) { k.off = true; k.x = s.x; k.z = s.z; k.y = s.y; k.ox = k.oy = k.oz = 0; k.v = Math.min(8, s.speed); k.ph = s.phase }
    const aloft = k.aloft = fly > .5, want = aloft ? 4.6 + 2.2 * (s.work || 0) : s.speed; k.v += (want - k.v) * (1 - Math.exp(-dt / (aloft ? .3 : .08))); if (aloft) { k.x += Math.sin(s.heading) * k.v * dt; k.z += Math.cos(s.heading) * k.v * dt; k.ox = s.x - k.x; k.oy = s.y - k.y; k.oz = s.z - k.z } else if (moved && fly < .02) { k.off = false; return s } else { k.x = s.x - k.ox; k.y = s.y - k.oy; k.z = s.z - k.oz }
    const len = aloft ? stride(k.v, 3) * 1.15 : s.length; k.ph = aloft ? (k.ph + k.v * dt / len) % 1 : s.phase; Object.assign(f, s); f.x = k.x; f.y = k.y; f.z = k.z; f.length = len; f.phase = k.ph; if (aloft) { f.speed = k.v; f.gait = 3; f.turn = s.turn * .3; f.lead = s.lead; f.ground = () => k.y; f.air = f.near = null } else f.ground = (x, z) => s.ground ? s.ground(x + k.ox, z + k.oz) - k.oy : k.y
    return f
  }
  set onStep(fn) { this.mover.onStep = fn && ((leg, x, z, k) => { const q = this.sky; if (!q.aloft || !q.off) fn(leg, q.off ? x + q.ox : x, q.off ? z + q.oz : z, k) }) }
  nose(at, way) { this.group.updateWorldMatrix(true, false); at.set(0, 2.5, 1.5).applyMatrix4(this.group.matrixWorld); way.set(0, .1, 1).transformDirection(this.group.matrixWorld); return at }
  breathe() { }
  dispose() { this.feathers?.dispose(); this.group.removeFromParent(); for (const p of [this.horse, this.tack, this.rider, this.reins]) p.dispose?.() }
}

class Scaly {
  constructor(kit, look, r, { quality = 1, level = 0 } = {}) { this.ride = r; this.look = look; this.rider = makeRider(kit.tack, look, { quality }); this.beast = new Dragon(arrived, kit.horse, look, { rider: this.rider, dragon: r.dragon }); this.group = this.beast.group; this.view = this.beast.view; this.setLevel(level) }
  fits(look) { return !!rideOf(look).dragon }
  setLook(look) { this.look = look; this.ride = rideOf(look); this.beast.setLook(look, this.ride.dragon) }
  setLevel(n) { this.beast.setLevel(n) }
  own(on) { this.beast.own(on) }
  place(s) { this.beast.place(s) }
  step(dt, s) { this.beast.step(dt, s) }
  set onStep(fn) { this.beast.onStep = fn }
  nose(at, way) { return this.beast.nose(at, way) }
  breathe(t) { this.beast.breath = t }
  dispose() { this.beast.dispose() }
}
