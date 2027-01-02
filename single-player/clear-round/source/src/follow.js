// Going along with somebody: hold their balloon, and your horse keeps beside them by itself, over the fields, through the air, wherever they go.
// Start riding yourself and you're off on your own again. If they've got a long way ahead, or something is in the way, it takes you to them.
import { GAITS } from './ride.js'
import { wrap } from './track.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export function follows(g) { // g: { horse, sample(id): where they are, near(id, far): a hop to their side, wings(on): lets any horse fly for now, done(why) }
  const { horse } = g; let id = 0, side = 1, was = 1e9, slow = 0, tick = 0, shy = 0
  // Run for every step of the riding, in place of your hands
  function pilot(h) {
    const t = g.sample(id), s = h.s, i = h.in; i.v = null; i.lift = 0; if (!t) { i.gait = i.steer = 0; return }
    const up = t.fly > .5, si = Math.sin(t.heading), co = Math.cos(t.heading), big = Math.max(h.wings?.big || 1, 1), still = t.speed < .4 && !up, out = (h.foot ? 1.5 : 2.7) * big, back = (h.foot ? 1.2 : 2) + t.speed * .22, gx = t.x + co * side * out - si * back, gz = t.z - si * side * out - co * back, dx = gx - s.x, dz = gz - s.z, d = Math.hypot(dx, dz), to = Math.hypot(t.x - s.x, t.z - s.z)
    if (up && !h.flying) { if (!h.wings) g.wings(true); h.up() }
    let turn = wrap(Math.atan2(dx, dz) - s.heading); if (d < 7 && !still) turn = turn * clamp((d - 1.5) / 5.5, 0, 1) + wrap(t.heading - s.heading) * (1 - clamp((d - 1.5) / 5.5, 0, 1)); i.steer = clamp(turn * 1.9, -1, 1)
    if (h.flying) { // beside them, at their height. Once they're down, come down near them
      if (!up && to < 20 + s.y - t.y && Math.abs(turn) < 1.2) { i.gait = 0; h.let = Math.max(h.let, .4); return } i.gait = 3; i.v = clamp(((up ? t.speed : 8) + Math.sign(d - 2) * Math.min(15, Math.sqrt(7 * Math.abs(d - 2)))) * (1 - .66 * clamp((Math.abs(turn) - .4) / 1, 0, 1)), 5, Math.min(32, (h.wings?.top || 27) + 5)); i.lift = clamp(((up ? t.y + .8 : t.y + 7) - s.y) / 5, -1, 1); return
    }
    if (still && to < (h.foot ? 2.6 : 5.6) * big) { i.gait = i.steer = 0; h.extra = 1; return }
    const v = clamp((still ? 0 : t.speed) + (d - 1) * .5, 0, 12) * (Math.abs(turn) > 1.3 ? .45 : 1), k = v < .5 ? 0 : v < 2.5 ? 1 : v < 4.6 ? 2 : v < 7.8 ? 3 : 4; i.gait = k; h.extra = k ? clamp(v / GAITS[k].v, .8, 1.35) : 1
  }
  function start(who) { if (!g.sample(who)) return false; id = who; was = 1e9; slow = 0; tick = 0; shy = .3; const s = horse.s, t = g.sample(id); side = (t.x - s.x) * Math.cos(t.heading) - (t.z - s.z) * Math.sin(t.heading) > 0 ? -1 : 1; if (far(t)) g.near(id); horse.pilot = pilot; return true }
  // Too far to ride, or up where a horse can't get to
  const far = t => Math.hypot(t.x - horse.s.x, t.z - horse.s.z) > 130 || Math.abs(t.y - horse.s.y) > (horse.flying || t.fly > .5 ? 100 : 60)
  function stop(why) { if (!id) return; id = 0; if (horse.pilot === pilot) horse.pilot = null; horse.extra = 1; horse.in.v = null; horse.in.gait = horse.in.steer = horse.in.lift = 0; g.done(why) }
  // Every frame: is it getting anywhere? `mine`: I've started to ride for myself
  function step(dt, mine) {
    if (!id) return; if (shy > 0) shy -= dt; else if (mine) return stop('mine'); if (horse.pilot !== pilot) horse.pilot = pilot; if ((tick += dt) < 1) return; tick = 0; const t = g.sample(id); if (!t) return
    const d = Math.hypot(t.x - horse.s.x, t.y - horse.s.y, t.z - horse.s.z); slow = d > (t.speed > 6 ? 42 : 15) && d > was * .96 ? slow + 1 : 0; was = d; if (far(t) || slow > 5) { slow = 0; was = 1e9; g.near(id, d) }
  }
  return { start, stop, step, get id() { return id } }
}
