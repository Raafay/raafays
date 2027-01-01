// How true a friend's horse is drawn, worked out with a pretend clock and a pretend line: one phone sends, another draws, and each picture is
// compared with where the horse really was at the moment it shows.   node --test smooth.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { Room, Track } from '../net.js'
import { JUMPING } from '../both.js'
import { Horse } from '../../../src/ride.js'
import { dice } from '../../../src/track.js'

let T = 0; performance.now = () => T
const angle = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), q = (v, p) => v.length ? [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] : 0
// A thumb: it holds, moves, and changes its mind.
function thumb(h, rng) { let until = 0, to = 0, gait = 3; return t => { if (t > until) { until = t + .3 + rng() * 2.2; to = rng() < .35 ? 0 : (rng() - .5) * 2; if (rng() < .25) gait = Math.floor(rng() * 5); if (rng() < .3) h.ask() } h.in.steer += (to - h.in.steer) * .12; h.in.gait = gait; h.s.look.yaw = h.in.steer * .4 } }
function run({ secs = 120, seed = 1, delay = 40, jitter = 15, stall = 0, every = 100, fps = 60, hold = 0 }) {
  const rng = dice(seed), h = new Horse(), move = thumb(h, rng), sent = [], line = [], truth = [], t = new Track(), me = Object.assign(Object.create(Room.prototype), { riders: new Map(), up: true, every, sent: null, seen: {}, guess: {}, strides: 0, phase: 'gather', buf: new DataView(new ArrayBuffer(JUMPING)), ws: { readyState: 1, bufferedAmount: 0, send: d => sent.push(d) } })
  h.free = true; h.put({ x: 0, z: 0, heading: 0 }, 5); let free = 0, n = 0, had = null; const pos = [], head = [], phase = [], pace = [], jerk = [], turn = [], jumps = [], real = []; let up = null, wasUp = false, back = 0; T = 1000; const start = T
  while (T < start + secs * 1000) {
    T += 1000 / fps; move((T - start) / 1000); h.step(1 / fps); const s = h.s; if (s.air && !wasUp) real.push({ at: T - s.air.t * 1000, dur: s.air.dur }); wasUp = !!s.air; truth.push([T, s.x, s.z, s.heading, s.phase, s.speed, s.air ? 1 : 0, s.gait]); me.send(s)
    for (const d of sent.splice(0)) { n++; free = Math.max(free, T + delay + rng() * jitter + (rng() < stall ? 700 : 0)); line.push([Math.max(free, hold && T % 5000 < hold ? T - T % 5000 + hold : 0), d]) } while (line.length && line[0][0] <= T) { const [, d] = line.shift(); t.take(new DataView(d), 0, T) } if (!t.list.length) continue
    const o = t.now(T), when = t.T + 65536 * Math.round((T - delay - 100 - t.T) / 65536), i = truth.findLastIndex(v => v[0] <= when); if (i < 1 || i + 1 >= truth.length || T < start + 3000) { had = null; continue } const a = truth[i], b = truth[i + 1], k = (when - a[0]) / (b[0] - a[0]), at = j => a[j] + (b[j] - a[j]) * k
    pos.push(Math.hypot(o.x - at(1), o.z - at(2))); head.push(Math.abs(angle(o.heading - a[3] - angle(b[3] - a[3]) * k))); if (!a[6] && !o.air && a[5] > .5) phase.push(Math.abs(angle((o.phase - a[4]) * 6.2832)) / 6.2832); pace.push(Math.abs(o.speed - at(5)))
    if (had) { const dt = 1 / fps, v = Math.hypot(o.x - had.x, o.z - had.z) / dt; jerk.push(Math.abs(v - Math.abs(o.speed))); turn.push(Math.abs(angle(o.heading - had.heading)) / dt); const along = (o.x - had.x) * Math.sin(o.heading) + (o.z - had.z) * Math.cos(o.heading); if (o.speed > 1 && along < -.004) back++ } had = { x: o.x, z: o.z, heading: o.heading }
    if (o.air) { up ||= { at: when - o.air.t * 1000, first: o.air.t, dur: o.air.dur, last: -1, ok: true }; if (o.air.t < up.last) up.ok = false; up.last = o.air.t } else if (up) { jumps.push(up); up = null }
  }
  return { rate: n / secs, pos, head, phase, pace, jerk, turn, back, jumps, real: real.filter(j => j.at > start + 3000 && j.at < T - 1500), behind: T - (t.T + 65536 * Math.round((T - delay - 100 - t.T) / 65536)) }
}
const say = r => `${r.rate.toFixed(1)} messages a second, ${r.behind.toFixed(0)} ms behind. Place: half within ${(q(r.pos, .5) * 100).toFixed(1)} cm, 99% within ${(q(r.pos, .99) * 100).toFixed(0)}. Heading 99% within ${(q(r.head, .99) * 57.3).toFixed(1)} degrees. Stride 99% within ${(q(r.phase, .99) * 100).toFixed(0)}%. Slip against its own speed, 99%: ${q(r.jerk, .99).toFixed(2)} m/s. Went backwards ${r.back} times. Jumps ${r.jumps.length} of ${r.real.length}`
const clean = r => { assert.ok(Math.abs(r.jumps.length - r.real.length) <= 1); for (const j of r.jumps) { assert.ok(j.ok, 'only forwards'); assert.ok(j.first < .06, 'from the ground, not from ' + j.first); assert.ok(j.last > j.dur - .06, 'to the ground') } }

test('a good line', t => { const r = run({}); t.diagnostic(say(r)); clean(r); assert.ok(q(r.pos, .5) < .04 && q(r.pos, .99) < .2 && q(r.head, .99) < .1 && q(r.phase, .99) < .1 && q(r.jerk, .99) < .8 && !r.back) })
test('a busy ride, where everyone sends four times a second at most', t => { const r = run({ every: 240, seed: 2 }); t.diagnostic(say(r)); clean(r); assert.ok(q(r.pos, .5) < .08 && q(r.pos, .99) < .5) })
test('a jerky line', t => { const r = run({ delay: 80, jitter: 110, seed: 3 }); t.diagnostic(say(r)); clean(r); assert.ok(q(r.pos, .5) < .06 && q(r.pos, .99) < .5) })
test('a line that sticks for most of a second now and then', t => { const r = run({ delay: 60, jitter: 40, stall: .012, seed: 4 }); t.diagnostic(say(r)); for (const j of r.jumps) { assert.ok(j.ok); assert.ok(j.first < .06) } assert.ok(q(r.pos, .5) < .06) })
test('a slow phone sending, twelve pictures a second', t => { const r = run({ fps: 12, seed: 5 }); t.diagnostic(say(r)); assert.ok(q(r.pos, .5) < .1); for (const j of r.jumps) assert.ok(j.ok) })
test('nothing for two seconds: it slows down and stands, and then goes on from where it really is', t => {
  const h = new Horse(), tr = new Track(), out = [], me = Object.assign(Object.create(Room.prototype), { riders: new Map(), up: true, every: 100, sent: null, seen: {}, guess: {}, strides: 0, phase: 'gather', buf: new DataView(new ArrayBuffer(JUMPING)), ws: { readyState: 1, bufferedAmount: 0, send: d => out.push([T + 40, d]) } }); h.free = true; h.put({ x: 0, z: 0, heading: 0 }, 5.8); h.in.gait = 3; T = 5e5; let most = 0, had = null, stood = false, speed = 0
  for (let i = 0; i < 600; i++) { T += 1000 / 60; h.step(1 / 60); me.send(h.s); const gone = i > 200 && i < 380; if (gone) out.length = 0; while (out.length && out[0][0] <= T) tr.take(new DataView(out.shift()[1]), 0, T); if (!tr.list.length) continue; const o = tr.now(T); if (gone && i > 370) { stood ||= Math.abs(o.speed) < .3; speed = o.speed } if (had && i > 60) most = Math.max(most, Math.hypot(o.x - had.x, o.z - had.z)); had = { x: o.x, z: o.z } } assert.ok(stood, 'standing, not going on at ' + speed); t.diagnostic(`biggest step in one picture ${(most * 100).toFixed(0)} cm`); assert.ok(Math.hypot(tr.s.x - h.s.x, tr.s.z - h.s.z) < 1.6)
})

test('in the air: climbing, diving, turning and landing', t => {
  const rng = dice(8), h = new Horse({ ground: (x, z) => 20 + 18 * Math.sin(x / 90) * Math.cos(z / 110) }), tr = new Track(), out = [], truth = [], off = [], high = [], beat = [], step = [], me = Object.assign(Object.create(Room.prototype), { riders: new Map(), up: true, every: 100, sent: null, seen: {}, guess: {}, strides: 0, buf: new DataView(new ArrayBuffer(JUMPING)), ws: { readyState: 1, bufferedAmount: 0, send: d => out.push([T + 40 + rng() * 15, d]) } })
  h.free = true; h.wings = { cruise: 16, top: 27, climb: 9, beat: 1.3, wide: .8 }; h.put({ x: 0, z: 0, heading: 0 }, 0); T = 9e5; let until = 0, to = 0, had = null, n = 0, flew = 0
  for (let i = 0; i < 60 * 150; i++) { T += 1000 / 60; const s = i / 60; if (s > until) { until = s + 1 + rng() * 3; to = (rng() - .5) * 2; h.in.lift = rng() < .4 ? 0 : (rng() - .5) * 2; h.in.gait = rng() < .8 ? 3 : 0; if (!h.flying && rng() < .6) h.up() } h.in.steer += (to - h.in.steer) * .1; h.step(1 / 60); truth.push([T, h.s.x, h.s.y, h.s.z, h.s.beat, h.flying]); const q0 = out.length; me.send(h.s); n += out.length - q0; while (out.length && out[0][0] <= T) tr.take(new DataView(out.shift()[1]), 0, T); if (!tr.list.length || s < 3) continue
    const o = tr.now(T), when = tr.T + 65536 * Math.round((T - 140 - tr.T) / 65536), k = truth.findLastIndex(v => v[0] <= when), a = truth[k], b = truth[k + 1]; if (!a || !b) continue; const f = (when - a[0]) / (b[0] - a[0]), at = j => a[j] + (b[j] - a[j]) * f; off.push(Math.hypot(o.x - at(1), o.z - at(3))); if (a[5] && b[5] && o.fly > .9) { flew++; high.push(Math.abs(o.y - at(2))); let e = o.beat - a[4]; beat.push(Math.abs(e - Math.round(e))) } if (had) step.push(Math.hypot(o.x - had[0], o.y - had[1], o.z - had[2])); had = [o.x, o.y, o.z] }
  t.diagnostic(`${(n / 150).toFixed(1)} messages a second, ${(flew / 90).toFixed(0)}% of it in the air. Place: half within ${(q(off, .5) * 100).toFixed(0)} cm, 99% within ${(q(off, .99) * 100).toFixed(0)}. Height 99% within ${(q(high, .99) * 100).toFixed(0)}. Wingbeat 99% within ${(q(beat, .99) * 100).toFixed(0)}%. Biggest step ${(Math.max(...step) * 100).toFixed(0)} cm`); assert.ok(q(off, .5) < .2 && q(off, .99) < 1 && q(high, .99) < 1 && Math.max(...step) < 1.6 && n / 150 < 9)
})
