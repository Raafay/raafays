// One horse with its tack and rider, ready to be moved about.
import { Group } from 'three'
import { makeHorse } from 'kit/coat'
import { makeTack, makeRider, makeReins } from 'kit/tack'
import { Mover } from 'kit/move'

export class Mount {
  constructor(kit, look, { quality = 1, level = 0 } = {}) {
    this.group = new Group(); this.level = -1
    this.horse = makeHorse(kit.horse, look, { quality }); this.tack = makeTack(kit.tack, this.horse.skeleton, look, { quality }); this.rider = makeRider(kit.tack, look, { quality }); this.reins = makeReins(kit.tack, look, { quality })
    this.group.add(this.horse.group, this.tack.group, this.rider.group, this.reins.group); this.mover = new Mover(this.horse.bones, this.rider.bones); this.look = look; this.setLevel(level)
  }
  setLook(look) { this.look = look; for (const p of [this.horse, this.tack, this.rider, this.reins]) p.setLook?.(look) }
  setLevel(n) { if (n === this.level) return; this.level = n; for (const p of [this.horse, this.tack, this.rider]) p.setLevel?.(n); this.reins.group.visible = n < 2 }
  own(on) { if (on !== this.mine) { this.mine = on; this.rider.setOwn?.(on) } } // seen from this rider's own eyes?
  place(s) { this.group.position.set(s.x, s.y, s.z); this.group.rotation.y = s.heading }
  step(dt, s) { this.place(s); this.mover.update(dt, s); const off = s.fall > .04; this.reins.group.visible = this.level < 2 && !off; if (this.level < 2 && !off) this.reins.update(this.horse.bones, this.rider.bones, s.air ? .2 : s.gait < .5 ? 1 : .5) }
  dispose() { this.group.removeFromParent(); for (const p of [this.horse, this.tack, this.rider, this.reins]) p.dispose?.() }
}
