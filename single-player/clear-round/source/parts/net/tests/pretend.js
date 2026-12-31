// A pretend rider for a room, on the game's own horse. It rides about, and when there is a game on it plays: it chases, runs away, hides and looks.
import { Horse } from '../../../src/ride.js'
import { dice, wrap } from '../../../src/track.js'
import { GAMES } from '../both.js'
const HIDES = [[-34, 67], [34, 68], [0, -48], [-38, -46], [38, -46], [-72, 28], [-66, -28], [61, -48], [74, -30], [74, -52], [-1, 62], [-90, -20], [90, 40], [-60, 60], [67, -68]], clamp = (v, a, b) => v < a ? a : v > b ? b : v

export class Pretend {
  // luck: which rider this is, so that each does something different. lazy: stands still when there is no game on.
  constructor(room, { luck = 1, lazy = false } = {}) {
    Object.assign(this, { room, luck, lazy, rng: dice(luck * 97 + 5), set: 0, goal: null, heard: [] }); const fenced = (x, z, r, o) => { o.x = x; o.z = z; if (this.game?.kind === 'tag') { o.x = clamp(x, -49, 49); o.z = clamp(z, -31, 31) } return o.x !== x || o.z !== z }
    this.h = new Horse({ blocks: fenced }); this.h.free = true; this.h.put({ x: 66 - (luck % 5) * 2.5, z: (luck % 7 - 3) * 2, heading: this.rng() * 6 }, 0); room.on('game', d => { this.heard.push(d.what); if (this.game && this.room.part && this.set !== this.game.n) this.line() })
  }
  get game() { return this.room.playing ? this.room.game : null }
  line() { // everybody to their places
    const g = this.game, me = this.room.part, h = this.h; this.set = g.n; if (g.kind === 'hide') { h.put({ x: me.on ? 84 : 70, z: (this.luck % 7 - 3) * 2, heading: -1.57 }, 0); this.hide = HIDES[Math.floor(this.rng() * HIDES.length)]; return }
    const ids = [...g.who].filter(([, a]) => a.on === me.on).map(([id]) => id).sort((a, b) => a - b), a = (ids.indexOf(this.room.me) + .5) / ids.length * 6.283; h.put(me.on ? { x: 0, z: 0, heading: 1.57 } : { x: Math.sin(a) * 34, z: Math.cos(a) * 21, heading: Math.atan2(Math.sin(a) * 34, Math.cos(a) * 21) }, 0)
  }
  to(x, z, gait) { const s = this.h.s; this.h.in.steer = clamp(wrap(Math.atan2(x - s.x, z - s.z) - s.heading) * 1.6, -1, 1); this.h.in.gait = gait }
  step(dt) {
    const h = this.h, s = h.s, now = performance.now(), g = this.game, me = this.room.part; h.extra = 1
    if (!g || !me) { if (this.lazy) h.in.gait = 0; else { if (!this.goal || Math.hypot(s.x - this.goal[0], s.z - this.goal[1]) < 6) { this.goal = [(this.rng() - .5) * 160, (this.rng() - .5) * 120]; this.rest = now + (this.rng() < .3 ? 4000 : 0); this.gait = 1 + Math.floor(this.rng() * 3.2) } this.to(...this.goal, now < this.rest ? 0 : this.gait) } }
    else {
      const live = now >= g.at, others = [...g.who].filter(([id]) => id !== this.room.me && this.room.riders.has(id)).map(([id, a]) => ({ id, on: a.on, s: this.room.sample(id) })).filter(o => o.s), far = o => Math.hypot(o.s.x - s.x, o.s.z - s.z), near = on => others.filter(o => o.on === on).sort((a, b) => far(a) - far(b))[0]
      if (me.on) { const t = near(false), held = g.kind === 'tag' && me.since > g.at + 100 && now - me.since < GAMES.tag.held; if (!live || held || !t) h.in.gait = 0; else { h.extra = g.kind === 'tag' ? 1.3 : 1; this.to(t.s.x, t.s.z, 3); if (far(t) < (g.kind === 'tag' ? GAMES.tag.reach : 6)) this.room.got(t.id) } }
      else if (g.kind === 'hide') { if (Math.hypot(s.x - this.hide[0], s.z - this.hide[1]) > 3) this.to(...this.hide, live ? 1 : 4); else h.in.gait = 0 }
      else { const on = near(true); if (on) { const dx = s.x - on.s.x, dz = s.z - on.s.z, d = Math.hypot(dx, dz) || 1, cx = -s.x / 49, cz = -s.z / 31, wall = Math.max(Math.abs(cx), Math.abs(cz)) ** 4 * 1.6; this.to(s.x + dx / d + cx * wall + Math.sin(now / 1500 + this.luck) * .6, s.z + dz / d + cz * wall, d < 28 ? 3 : 2) } }
    }
    h.step(dt); this.room.send(s)
  }
}
// Rides a list of them, sixty times a second. Gives back what stops it.
export function ride(list) { let had = performance.now(); const t = setInterval(() => { const now = performance.now(), dt = Math.min(.1, (now - had) / 1000); had = now; for (const p of list) if (!p.asleep) p.step(dt) }, 16); return () => clearInterval(t) }
