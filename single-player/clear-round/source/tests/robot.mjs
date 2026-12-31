// A robot rider with human faults: it sees the right spot, but taps a little early or late, and holds a line a little off.
import { course } from '../src/course.js'
import { Horse, Show, pilotTo, leap } from '../src/ride.js'
import { dice, ahead } from '../src/track.js'
import { tally, readLog, write } from '../src/rules.js'
export function ride(seed, { ms = 50, taps = true, wobble = .25, joker = .5, most = 12, trace } = {}, luck = 1) {
  const rng = dice(luck * 7717 + seed), bell = () => { let u = 0; for (let i = 0; i < 6; i++) u += rng(); return (u - 3) / .707 }, h = new Horse(), sh = new Show(h, course(seed, 1)); let err = 0, off = 0, pick = 0, told = null, notes = { early: 0, refusals: 0 }
  const goal = () => { const t = h.targets; if (sh.state === 'start') return ahead(sh.c.start, 1, {}); if (!t.length) return sh.state === 'on' ? ahead(sh.c.finish, 3, {}) : null; const f = t[Math.min(pick, t.length - 1)]; if (told !== f) { told = f; err = bell() * ms / 1000; off = bell() * wobble; pick = t.length > 1 && rng() < joker ? 1 : 0 } const g = t[Math.min(pick, t.length - 1)], w = h.view(g), A = Math.max(7, 9.5 - g.n / 24) + (g.kind === 'water' ? 3 : 0), p = ahead(g, w.to < A + .3 && Math.abs(w.off) < 1.6 && Math.abs(w.angle) < .5 ? 3 : -A, {}); p.x += Math.cos(g.heading) * off; p.z -= Math.sin(g.heading) * off; return p }
  h.pilot = pilotTo(goal, 7); let live = true, t = 0
  sh.on = (w, d) => { if (trace) trace(w, d, sh, t); if (w === 'over') live = false; if (w === 'round') { if (sh.card.round > most) live = false; else sh.set(course(seed, sh.card.round)) } if (w === 'again') { notes.refusals++; sh.again(); told = null } if (w === 'early') notes.early++ }
  let asked = null
  while (live && t < 1500) { t += 1 / 60; const f = h.targets[Math.min(pick, h.targets.length - 1)]; if (taps && f && !h.busy && asked !== h.targets) { const w = h.view(f), v = h.s.speed, e = w.to / Math.max(.4, Math.cos(w.angle)) - leap(f, v).spot - v * .085; if (e / v <= -err + 1 / 120 && w.to > 0) { h.ask(); asked = h.targets } } sh.step(1 / 60) }
  return { card: sh.card, t, notes, stuck: t >= 1500 }
}
if (process.argv[1].endsWith('robot.mjs')) {
  const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))]
  for (const [name, o] of [['never taps', { taps: false }], ['beginner, 110 ms', { ms: 110, wobble: .5 }], ['ordinary, 70 ms', { ms: 70, wobble: .35 }], ['good, 45 ms', { ms: 45 }], ['very good, 28 ms', { ms: 28, wobble: .15 }], ['perfect', { ms: 0, wobble: 0, joker: 1 }]]) {
    const f = [], p = [], outs = {}, time = []; let stuck = 0, bad = 0, a = performance.now(); for (let i = 0; i < 60; i++) { const r = ride(100 + i, o, i + 1); f.push(r.card.fence - 1); p.push(r.card.points); outs[r.card.out || 'still going'] = (outs[r.card.out || 'still going'] || 0) + 1; time.push(r.card.ms / 1000); stuck += r.stuck; const t = tally(readLog(write(r.card.log))); if (!t || t.points !== r.card.points || t.out !== r.card.out) bad++ }
    f.sort((a, b) => a - b); p.sort((a, b) => a - b); time.sort((a, b) => a - b); console.log(name.padEnd(18), 'fences 10%', q(f, .1), 'half', q(f, .5), '90%', q(f, .9), '| points half', q(p, .5), '90%', q(p, .9), '| seconds half', q(time, .5) | 0, JSON.stringify(outs), stuck ? 'STUCK ' + stuck : '', bad ? 'SCORE MISMATCH ' + bad : '', ((performance.now() - a) / 60).toFixed(0) + ' ms a ride')
  }
}
