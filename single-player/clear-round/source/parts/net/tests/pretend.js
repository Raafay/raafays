// A pretend rider for a room: the game's own horse and rules, ridden by itself with human faults. The same code runs in the tests and on the demo page.
import { course } from '../../../game/src/course.js'
import { Horse, Show, pilotTo, leap } from '../../../game/src/ride.js'
import { dice, ahead } from '../../../game/src/track.js'

export class Pretend {
  // ms: how far out its timing is, in thousandths of a second. wobble: how far off line, in metres. joker: how often it takes the joker.
  constructor(room, { ms = 45, wobble = .25, joker = .5, luck = 1, hands = null } = {}) {
    Object.assign(this, { room, ms, wobble, joker, hands, rng: dice(luck * 7717 + 5) }); this.h = new Horse(); this.h.put({ x: (this.rng() - .5) * 60, z: (this.rng() - .5) * 36, heading: this.rng() * 6.28 }, 0); this.roam(); this.show = null; this.round = 0; this.done = false; this.heard = []
    room.on('countdown', d => { this.c = course(d.seed, d.round); if (d.in) this.line(d) }); room.on('round', d => { this.go = d.at; if (d.in) this.off(d) })
    room.on('fence', d => { if (d.me && d.out && this.show && !this.show.card.out) this.show.finish(d.out) }) // the server's word is final
    room.on('result', () => { this.roam() }); room.on('over', () => { this.last = this.show?.card; this.show = null; this.roam() })
  }
  bell() { let u = 0; for (let i = 0; i < 6; i++) u += this.rng(); return (u - 3) / .707 }
  // Riding about with nothing to do: from one place to another, with a rest now and then.
  roam() { const h = this.h; h.free = true; h.targets = []; h.on = () => { }; h.falling = null; h.s.fall = 0; let to = null, rest = 0; const go = pilotTo(() => to, 6); h.pilot = q => { if (this.hands) return this.hands(q); if (!to || Math.hypot(q.s.x - to.x, q.s.z - to.z) < 5) { to = { x: (this.rng() - .5) * 80, z: (this.rng() - .5) * 46, heading: this.rng() * 6.28 }; rest = q.time + (this.rng() < .3 ? 4 : 0); this.gait = 1 + Math.floor(this.rng() * 3.2) } q.in.gait = q.time < rest ? 0 : this.gait; go(q) } }
  line() { this.show = this.show && this.round ? this.show : null; const h = this.h; h.pilot = null; h.in.steer = 0; h.in.gait = 0; h.free = true; h.put({ ...this.c.from, x: this.c.from.x + (this.room.self?.lane || 0) * .3 }, 0) } // walked to the start, and waiting
  off(d) {
    const h = this.h; if (d.round === 1 || !this.show) this.show = new Show(h, this.c); else { h.free = false; h.on = (w, x) => this.show.heard(w, x); this.show.set(this.c) } this.round = d.round; const sh = this.show; let err = 0, off = 0, told = null; this.pick = 0; this.asked = null
    const goal = () => { const t = h.targets; if (sh.state === 'start') return ahead(sh.c.start, 1, {}); if (!t.length) return sh.state === 'on' ? ahead(sh.c.finish, 3, {}) : null; const f = t[Math.min(this.pick, t.length - 1)]; if (told !== f) { told = f; err = this.bell() * this.ms / 1000; off = this.bell() * this.wobble; this.pick = t.length > 1 && this.rng() < this.joker ? 1 : 0 } this.err = err; const g = t[Math.min(this.pick, t.length - 1)], w = h.view(g), A = Math.max(7, 9.5 - g.n / 24) + (g.kind === 'water' ? 3 : 0), p = ahead(g, w.to < A + .3 && Math.abs(w.off) < 1.6 && Math.abs(w.angle) < .5 ? 3 : -A, {}); p.x += Math.cos(g.heading) * off; p.z -= Math.sin(g.heading) * off; return p }
    h.pilot = pilotTo(goal, 7); sh.on = (w, x) => { if (w === 'score') { this.room.fence(...sh.card.log.at(-1)) } if (w === 'round') this.roam(); if (w === 'over') this.roam(); if (w === 'again') { sh.again(); told = null } }
  }
  step(dt) {
    const h = this.h, sh = this.show, f = h.targets[Math.min(this.pick, h.targets.length - 1)]
    if (f && !h.busy && this.asked !== h.targets) { const w = h.view(f), v = h.s.speed, e = w.to / Math.max(.4, Math.cos(w.angle)) - leap(f, v).spot - v * .085; if (e / v <= -this.err + 1 / 120 && w.to > 0) { h.ask(); this.asked = h.targets } }
    if (sh && !h.free) sh.step(dt); else h.step(dt); this.room.send(h.s)
  }
}
