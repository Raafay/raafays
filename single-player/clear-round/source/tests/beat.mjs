// Does the right moment to tap fall on the beat?
import { course } from '../src/course.js'
import { Horse, Show, pilotTo, leap } from '../src/ride.js'
import { ahead } from '../src/track.js'
const all = [], fits = []
for (let k = 0; k < 40; k++) { const h = new Horse(), sh = new Show(h, course(300 + k, 1 + k % 4)); let live = true, t = 0, told = null
  const goal = () => { const f = h.targets[0]; if (sh.state === 'start') return ahead(sh.c.start, 1, {}); if (!f) return ahead(sh.c.finish, 3, {}); const w = h.view(f), A = 9 + (f.kind === 'water' ? 3 : 0); return ahead(f, w.to < A + .3 && Math.abs(w.off) < 1.6 && Math.abs(w.angle) < .5 ? 3 : -A, {}) }
  h.pilot = pilotTo(goal, 7); sh.on = (w) => { if (w === 'over' || w === 'round') live = false; if (w === 'again') sh.again() }
  while (live && t < 200) { t += 1 / 60; sh.step(1 / 60); if (h.toGo !== null && h.toGo < 1 && h.toGo > 0) fits.push(h.fit); const f = h.targets[0]; if (f && told !== f && h.toGo !== null && h.toGo <= 0.02) { told = f; const p = h.s.phase; all.push(p > .5 ? p - 1 : p); h.ask() } } }
all.sort((a, b) => a - b); fits.sort((a, b) => a - b); const q = (a, x) => a[Math.floor(a.length * x)].toFixed(3); console.log(all.length, 'taps; beat off by (part of a stride) 5%', q(all, .05), '25%', q(all, .25), 'half', q(all, .5), '75%', q(all, .75), '95%', q(all, .95), '| stretch', q(fits, .02), q(fits, .5), q(fits, .98))
