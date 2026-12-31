// Traffic for riding together. Everyone in a lobby has to meet the same cars in the same places, so nobody's phone makes them up:
// each lane runs to a timetable. A car is a slot in that timetable, worked out from the lobby's number and the time since the start, so
// every phone gets the same answer without asking. Nothing is drawn in here, and drivers.js hands over to it when a ride has a `flow`.
//
// A lane's cars all follow the same speeds along the road, a couple of seconds apart, so they never run into each other. At a slip road
// some leave from the slow lane and others join it. Where a lane comes and goes with no slip road, cars from the next lane spread out into it.
// Now and then someone pulls out to overtake, if the timetable says there is room.
import { MPH, RIGHT, SLIP, CARS, random } from './drivers.js'
const { floor, ceil, min, max, abs, sin, imul } = Math, clamp = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const G = 16, BACK = 640, LOOSE = .42, HALF = .36, NOSE = 1 // the survey's spacing and where it starts, how far a car can be from its place in the timetable (as a share of the gap), and the size of a bike
const RUN = 1500, ON = 2600 // how much road to work out before the start and past the finish
const hash = (a, b = 0, c = 0, d = 0) => { let h = imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ imul(b + 0x7F4A7C15 | 0, 0xC2B2AE35); h = imul(h ^ h >>> 15, 0x2C1B3C6D) ^ imul(c + 0x165667B1 | 0, 0x27D4EB2F); h = imul(h ^ h >>> 13, 0x297A2D39) ^ imul(d + 0x5BD1E995 | 0, 0x1B873593); h = imul(h ^ h >>> 16, 0x7FEB352D); return (h ^ h >>> 15) >>> 0 }, part = (...a) => hash(...a) / 4294967296

export class Flow {
  // view: the survey of the road from drivers.js. from, to: where the ride starts and ends. crowd: how busy, 1 for a race.
  constructor(view, { seed = 1, from = 0, to = 1e9, crowd = 1 } = {}) {
    Object.assign(this, { view, seed: seed | 0, from, to, crowd, t: -9 }); const V = view, i0 = this.i0 = V.i(from - RUN), i1 = this.i1 = V.i(to + ON), n = i1 - i0 + 1, I = i => clamp(i, i0, i1)
    let slowest = 99, busy = 0, big = 0, vans = 0; for (let i = i0; i <= i1; i++) { slowest = min(slowest, V.pace[i], V.bend[i]); busy += V.busy[i] / n; big += V.big[i] / n; vans += V.vans[i] / n } Object.assign(this, { big, vans, rock: clamp(slowest / 18, .4, 1) }); this.gap = clamp(20 / (1 - LOOSE) / max(slowest * .84, 5), 2.3, 3.3) // seconds between one place in the timetable and the next
    const full = clamp(.62 + .25 * (busy - .8), .5, .8) * (.35 + .65 * crowd); this.full = full
    // how fast each lane moves, and how long it takes to get anywhere along it
    const run = v => { const t = new Float64Array(n); for (let a = 1; a < n; a++) t[a] = t[a - 1] + G / ((v[a - 1] + v[a]) / 2); return { v, t } }, soften = v => { for (let p = 0; p < 2; p++) for (const way of [1, -1]) for (let a = way > 0 ? 1 : n - 2; a > 0 && a < n - 1; a += way) v[a] += (v[a - way] - v[a]) * .45; return v }
    this.lanes = [0, 1, 2, 3, 4, 5].map(k => { const v = new Float64Array(n); for (let a = 0; a < n; a++) { const i = i0 + a, L = V.lanes[i], f = L > 1 ? min(1, k / (L - 1)) : .5, c = 1.1 - .24 * f; v[a] = max(5, min(V.pace[i] * c, V.bend[i] * (1.06 - .1 * f), c > 1 ? V.cam[i] : 99, k >= L - 1 && L > 1 && V.lim[i] > 26 ? 25.6 : 99)) } return run(soften(v)) })
    this.lanes2 = [0, 1, 2, 3, 4, 5].map(k => { const v = new Float64Array(n); for (let a = 0; a < n; a++) { const i = i0 + a, L = V.n2[i], f = L > 1 ? min(1, k / (L - 1)) : .5; v[a] = max(5, min(V.pace[i] * (1.12 - .24 * f), V.bend[i] * 1.05)) } return run(soften(v)) })
    // where each lane exists, and how full it is from one slip road to the next
    this.runs = []; const at = V.at, share = this.share = this.lanes.map(() => new Float32Array(n)) // share: how full each lane is with cars of its own
    for (let k = 0; k < 6; k++) for (let a = i0, b; a <= i1; a = b + 1) {
      if (V.lanes[a] <= k) { b = a; continue } b = a; while (b < i1 && V.lanes[b + 1] > k) b++
      const s0 = at(a), s1 = at(b), first = a === i0, last = b === i1, gain = !first && V.ons.find(q => q.gain && q.k === k && abs(q.b - s0) < 200), drop = !last && V.offs.find(q => q.drop && q.k === k && q.b > s1 - 200 && q.a < s1 + 120)
      const slow = s => V.lanes[V.i(s)] === k + 1, marks = []; for (const q of V.ons) if (!q.gain && q.a > s0 + 40 && q.b < s1 - 60 && slow(q.a) && slow(q.b)) marks.push({ s: q.a, on: q }); for (const q of V.offs) if (!q.drop && q.a > s0 + 60 && q.b < s1 - 40 && slow(q.a - 40) && slow(q.b)) marks.push({ s: q.a, off: q }); marks.sort((p, q) => p.s - q.s)
      const usual = full * (k ? 1 : .88), pieces = [{ s: s0, d: first || gain ? usual : 0, on: gain || null }]; for (const m of marks) { const d = pieces.at(-1).d; pieces.push(m.on ? { s: m.s, d: min(usual * 1.12, max(d + .17 * usual, d ? 0 : usual * .55)), on: m.on } : { s: m.s, d: d * .82, off: m.off }) }
      if (!last && !drop) { let j = pieces.length - 1; while (j >= 0 && !pieces[j].off) j--; for (let q = max(j, 0); q < pieces.length; q++) pieces[q].d = 0 } // it just ends, so everyone in it has to have come off by then
      if (pieces.some(p => p.d > 0)) this.runs.push({ k, id: this.runs.length, s0, s1, pieces, drop: drop || null, first, last, lane: this.lanes[k] }); for (let i = a; i <= b; i++) { const s = at(i); let d = 0; for (const p of pieces) if (p.s <= s) d = p.d; share[k][i - i0] = d }
    }
    // the way across for a car from lane k: 0 stays where it is, 1 and 2 like to spread out into empty lanes beside it when there are any
    this.ways = this.lanes.map((_, k) => [0, 1, 2].map(like => {
      const w = new Float32Array(n).fill(k); if (!like) return w; const free = i => { let j = 0; while (j < like && V.lanes[I(i)] > k + j + 1 && share[k + j + 1][I(i) - i0] === 0) j++; return j }
      let now = 0; for (let a = 0; a < n; a++) { const i = i0 + a; let most = 9; for (let b = -4; b <= 17; b++) most = min(most, free(i + b)); now += clamp(most - now, -.13, .11); w[a] = k + now } return w
    }))
    this.cars = new Map(); this.back = new Map(); this.look = 0
  }

  // ---------- the timetable ----------
  when(L, s) { const f = clamp((s + BACK) / G - this.i0, 0, L.t.length - 1.001), a = f | 0; return L.t[a] + (L.t[a + 1] - L.t[a]) * (f - a) } // how long it takes to get to s from where the timetable starts
  where(L, t, near = 0) { // and the other way about. near is a good place to start looking
    const T = L.t, m = T.length - 1; if (t <= 0) return this.view.at(this.i0) + t * L.v[0]; if (t >= T[m]) return this.view.at(this.i1) + (t - T[m]) * L.v[m]; let a = near > 0 && near < m ? near : 0, b
    if (near > 0 && near < m && T[a] <= t && t < T[a + 1]) b = a + 1; else { let lo = 0, hi = m; while (hi - lo > 1) { const c = lo + hi >> 1; if (T[c] <= t) lo = c; else hi = c } a = lo } this.spot = a; return this.view.at(this.i0 + a) + G * (t - T[a]) / (T[a + 1] - T[a])
  }
  due(r, m) { return (m + LOOSE * part(this.seed, r, m, 1)) * this.gap } // when car m of a run would pass where the timetable starts

  // Who is in place m of a run, and for which stretch of road: { s0, s1, on, off }. `on` and `off` are the slip roads they use, if they do.
  stay(run, m, s) {
    const u = part(this.seed, run.id, m, 2), P = run.pieces; let i = -1; for (let j = 0; j < P.length; j++) if (P[j].s <= s || j === 0) i = j; const inside = j => j >= 0 && j < P.length && u < P[j].d
    if (!inside(i)) { if (inside(i + 1) && P[i + 1].on && s > P[i + 1].on.from) i++; else if (inside(i - 1) && P[i].off && s < P[i].off.to) i--; else return null }
    let a = i, b = i; while (inside(a - 1)) a--; while (inside(b + 1)) b++; const on = P[a].on || null, end = P[b + 1], off = end ? end.off || null : run.drop
    const s0 = on ? on.from : run.first && a === 0 ? -1e9 : P[a].s, s1 = off ? off.to : end ? end.s : run.last ? 1e9 : run.s1; return s < s0 || s > s1 ? null : { s0, s1, on, off, id: a }
  }
  // Nobody is on the grid when the ride begins, or close behind it.
  early(run, m) { const s = this.where(run.lane, -this.due(run.id, m)); return s > this.from - 420 && s < this.from + 330 }

  // Everything about a car except where it is: the same on every phone.
  born(T, run, m, stay) {
    const key = hash(this.seed, run.id, m, 3), V = this.view, was = T.rand; T.rand = random(key); const at = V.i(clamp(stay.s0 > -1e8 ? stay.s0 : this.from, this.from, this.to)), n = V.lanes[at], fast = V.lim[at] > 26, slow = run.k >= n - 1, r = T.rand(), lorry = min(.6, this.big * n * (slow ? .72 : run.k === n - 2 && n > 2 ? .22 : .04)) * (stay.on || stay.off ? .6 : 1)
    const type = r < lorry ? T.rand() < (fast ? .8 : .4) ? 'hgv' : 'luton' : (r - lorry) / (1 - lorry) < this.vans + .02 ? T.rand() < .08 && run.k ? 'coach' : 'van' : T.pick(CARS), c = T.make(type, { lane: run.k }), lw = V.lw[at], room = max(0, (lw - c.wide) / 2 - .12)
    Object.assign(c, { flow: true, key, run, m, stay, due: this.due(run.id, m), like: [0, 0, 1, 1, 2][floor(T.rand() * 5)], off: clamp(c.drift, -room, room) * .8, sway: min(room * .4, .05 + T.rand() * .14), beat: .25 + T.rand() * .3, lead: (type === 'hgv' || type === 'coach' ? .8 : 1 + T.rand() * 1.4) * this.rock, tick: .10 + T.rand() * .12, wander: T.rand() * 6.28, lag: 0, ease: 0, a: 0, trip: null, hush: 0 }); T.rand = was; return c
  }

  // Where a car should be at time t: how far along, how fast, and where across the road. Fills in o.
  plan(c, t, o) {
    const L = c.run.lane, w = c.tick, base = this.where(L, t - c.due, c.a), a = c.a = this.spot, V = this.view, f = clamp((base + BACK) / G - this.i0 - a, 0, 1), v = mix(L.v[a], L.v[min(a + 1, L.v.length - 1)], f)
    o.s = base + c.lead * sin(t * w + c.wander); o.v = v + c.lead * w * Math.cos(t * w + c.wander); o.brake = (L.v[min(a + 2, L.v.length - 1)] - L.v[a]) / (2 * G) * v < -.7
    const s = o.s, way = this.ways[c.run.k][c.like], j = clamp((s + BACK) / G - this.i0, 0, way.length - 1.001), b = j | 0, lane = mix(way[b], way[b + 1], j - b), soon = way[min(b + 4, way.length - 1)]; let pos = lane, next = soon, y = 0, slip = 0
    // overtaking: over into the next lane towards the middle and back again
    const q = this.overtake(c, t); if (q) { pos -= q.now; next -= q.soon }
    let x = RIGHT - V.part(V.lw, s) * (pos + .5), ind = next - lane < -.3 || q && q.soon - q.now > .05 ? 1 : next - lane > .3 || q && q.soon - q.now < -.05 ? -1 : 0
    const { on, off } = c.stay; if (on && s < on.b + 80) { const g = on.gain, k = g ? ease((s - on.b + 60) / 120) : ease((s - on.a - 25) / 125); slip = 1 - k; if (!g && s > on.a - 60 && k < .9) ind = 1 } if (off && s > off.a - 170) { const d = off.drop, k = d ? ease((s - off.a) / 110) : ease((s - off.a - 15) / 120); slip = max(slip, k); if (k < .9) ind = -1 }
    if (slip > 0) { x = mix(x, V.part(V.sx, s), slip); y = V.part(V.sh, s) * slip } o.x = x + c.off * (1 - slip) + c.sway * sin(t * c.beat + c.wander * 2); o.y = y; o.ind = ind; o.lane = slip > .5 ? SLIP : Math.round(pos); return o
  }
  // Every half minute or so a driver thinks about overtaking, and does if that leaves everyone in the next lane plenty of room.
  overtake(c, t) {
    const k = c.run.k; if (!k || c.like || c.big && k < 2) return null; const E = 24, p = part(c.key, 11) * E, e = floor((t + p) / E); let q = c.trip
    if (!q || q.e !== e) {
      q = c.trip = { e, ok: false }; const r = part(c.key, e, 12); if (r < .16 + .30 * this.crowd) { const t0 = e * E - p + 2 + part(c.key, e, 13) * 4, far = 5.5 + part(c.key, e, 14) * 4.5; // over and back well before the next time they think about it
        Object.assign(q, { t0, far }); q.ok = this.room(c, k - 1, t0, far) }
    }
    if (!q.ok) return null; const d = t - q.t0, over = x => ease(x / 3.2) * (1 - ease((x - 3.2 - q.far) / 3.2)); if (d < -2 || d > q.far + 7) return null; return { now: over(d), soon: over(d + 1.9) }
  }
  room(c, k, t0, far) {
    const L = c.run.lane, V = this.view, all = far + 6.4, a = this.where(L, t0 - c.due), b = this.where(L, t0 + all - c.due); if (a < this.from - RUN + 200 || b > this.to + ON - 400) return false
    for (let s = a - 40; s < b + 200; s += 48) { const i = V.i(s); if (V.lanes[i] <= k + 1 || this.share[k][i - this.i0] <= 0 || this.share[k + 1][i - this.i0] <= 0 || V.lim[i] < 17) return false } const { on, off } = c.stay; if (on && a < on.b + 260 || off && b > off.a - 420) return false
    for (let i = 0; i <= 4; i++) { const t = t0 + all * i / 4, s = this.where(L, t - c.due); if (this.taken(k, t, s, c.long / 2 + 15)) return false } return true
  }
  // Is there anybody whose own lane is k within `reach` of s at time t?
  taken(k, t, s, reach) {
    for (const run of this.runs) { if (run.k !== k || s < run.s0 - 900 || s > run.s1 + 900) continue; const L = run.lane, from = t - this.when(L, s + reach + 12), to = t - this.when(L, s - reach - 12); for (let m = ceil(from / this.gap - LOOSE); m <= to / this.gap; m++) { const q = this.where(L, t - this.due(run.id, m)); if (abs(q - s) < reach + (part(this.seed, run.id, m, 3) < .2 ? 9 : 4) && this.stay(run, m, q)) return true } } return false
  }

  // ---------- everyone near the rider ----------
  // Brings the list up to date: who has come into view, who has gone.
  gather(T, me) {
    const t = this.t, a = me.s - 215, b = me.s + 1080, seen = new Set()
    for (const run of this.runs) {
      const L = run.lane, lo = max(a, run.first ? -1e9 : run.s0 - 700), hi = min(b, run.last ? 1e9 : run.s1 + 700); if (hi <= lo) continue; const from = t - this.when(L, hi), to = t - this.when(L, lo)
      for (let m = ceil(from / this.gap - LOOSE); m <= to / this.gap; m++) {
        const s = this.where(L, t - this.due(run.id, m)); if (s < a || s > b) continue; const stay = this.stay(run, m, s); if (!stay || this.early(run, m)) continue
        const id = run.id * 268435456 + (m & 0xFFFFF) * 256 + stay.id; seen.add(id); if (!this.cars.has(id)) { const c = this.born(T, run, m, stay); c.a = 0; this.cars.set(id, c) }
      }
    }
    for (const [id, c] of this.cars) if (!seen.has(id) && !(c.lag > 1 && c.s > me.s - 200 && c.s < c.stay.s1)) this.cars.delete(id)
    // the other side of the road comes the other way
    const mine = this.view, seen2 = new Set(); for (let k = 0; k < 6; k++) { const L = this.lanes2[k], from = t + this.when(L, me.s - 180), to = t + this.when(L, me.s + 1080); for (let m = ceil(from / this.gap - LOOSE); m <= to / this.gap; m++) {
      const due = this.due(100 + k, m), s = this.where(L, due - t), i = mine.i(s); if (mine.n2[i] <= k || part(this.seed, 100 + k, m, 2) > this.full * .95) continue; const id = k * 16777216 + (m & 0xFFFFFF); seen2.add(id); if (this.back.has(id)) continue
      const was = T.rand; T.rand = random(hash(this.seed, 100 + k, m, 3)); const n = mine.n2[i], slow = k >= n - 1, r = T.rand(), h = min(.6, this.big * n * (slow ? .72 : k === n - 2 && n > 2 ? .2 : .03)), type = r < h ? T.rand() < .75 ? 'hgv' : 'luton' : (r - h) / (1 - h) < this.vans ? 'van' : T.pick(CARS), c = T.make(type, { lane: k, lights: true }); T.rand = was; c.due = due; c.k = k; c.a = 0; c.off = clamp(c.drift, -.35, .35); this.back.set(id, c)
    } } for (const id of this.back.keys()) if (!seen2.has(id)) this.back.delete(id)
  }
  reset(T, s) { this.cars.clear(); this.back.clear(); T.events = []; T.cones = []; T.shown = null; T.lying = []; this.move(T, 0, { s, x: 0, v: 20, live: false }, true) }

  // One step. Cars keep to the timetable unless this phone's own rider is in the way: then they wait behind, and catch up again afterwards.
  move(T, dt, me, fresh = false) {
    if (fresh || (this.look -= dt) <= 0) { this.look = .2; this.gather(T, me) } const t = this.t, V = this.view, o = this.o ||= {}, all = T.all = [...this.cars.values()], other = T.other = [...this.back.values()]
    for (const c of all) { this.plan(c, t, o); c.want = o.s; c.wantV = o.v; c.toX = o.x; c.y = o.y; c.ind = o.ind; c.lane = o.lane; c.slowing = o.brake; if (c.born === undefined || fresh) { c.born = 1; c.s = o.s; c.v = o.v; c.x = o.x; c.lag = 0 } }
    all.sort((p, q) => q.s - p.s); const last = this.ahead ||= []; last.length = 0
    for (const c of all) {
      let acc = 9, late = c.want - c.s; const nose = c.s + c.long / 2, side = c.wide / 2 + HALF, lead = last[c.lane]
      if (me.live !== false && !me.free) { const d = me.s - NOSE - nose, dx = abs(me.x - c.x), soon = abs(me.x - c.toX); if (d > -1 && d < 160 && (dx < side + .2 || soon < side + .2 && d < 40)) { const gap = max(.3, d), want = 2.5 + c.v * .75 + c.v * max(0, c.v - me.v) / 5; if (gap < want * 1.4) acc = min(acc, 2.2 * (1 - (want / gap) ** 2)) } }
      if (lead && lead.want - lead.s > .6) { const gap = max(.3, lead.s - lead.long / 2 - nose), want = 2.5 + c.v * .7 + c.v * max(0, c.v - lead.v) / 5; if (gap < want * 1.4) acc = min(acc, 2.2 * (1 - (want / gap) ** 2)) }
      const x0 = c.x; if (!c.held && (acc > 8 || acc > (c.wantV - c.v) / max(dt, .001) + .2) || acc > 8 && late < .15) { c.held = false; c.acc = 0; c.s = c.want; c.v = c.wantV; c.brake = c.slowing } else { c.held = true; const to = c.wantV + clamp(late * .3, 0, max(2, c.wantV * .14)); acc = max(-8.5, min(acc, clamp((to - c.v) * 1.3, -3, 1.7))); c.v = max(0, c.v + acc * dt); c.s = min(c.want, c.s + c.v * dt); c.acc = acc; c.brake = acc < -1 } c.lag = c.want - c.s; if (c.lane >= 0) last[c.lane] = c
      // nobody moves across into a rider who is alongside
      let x = c.toX; if (me.live !== false && !me.free && abs(me.s - c.s) < c.long / 2 + NOSE + 1.5 + max(0, me.s < c.s ? me.v - c.v : c.v - me.v) * .4 && abs(me.x - x) < side + .35 && abs(me.x - c.x) > side - .1) x = me.x + Math.sign(c.x - me.x) * (side + .35)
      const by = clamp(x - c.x, -2.6 * max(dt, .001), 2.6 * max(dt, .001)); c.x = fresh ? x : abs(x - c.x) < .4 || c.lag < .3 && x === c.toX ? x : c.x + by; c.u = dt > 0 ? (c.x - x0) / dt : 0; c.turn = clamp(Math.atan2(c.u, max(c.v, 8)), -.2, .2)
    }
    all.reverse(); for (const c of other) { const L = this.lanes2[c.k], s = this.where(L, c.due - t, c.a); c.a = this.spot; c.s = s; const i = V.i(s); c.v = L.v[clamp(i - this.i0, 0, L.v.length - 1)]; c.x = RIGHT + V.part(V.gap, s) + V.lw[i] * (c.k + .5) + c.off }
    if (this.back.size) T.other = other.filter(c => V.n2[V.i(c.s)] > c.k)
  }
}
