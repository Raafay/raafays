// The course designer. course(seed, round) lays out ten fences, the joker, and the start and finish, the same on every phone.
// It works the way a real one does: a track that flows, related distances counted in strides, changes of rein, and fences that get
// bigger, wider and closer to the turns as the numbers climb (229.1: the difficulty is in the track as well as the height).
import { ROUND, PACE, PER_FENCE, TALLEST, WIDEST, WIDEST_TRIPLE, WIDEST_WATER, WIDEST_LIVERPOOL, START_GAP } from './rules.js'
import { lines, along, ahead, dice, mix, gap, wrap } from './track.js'

export const RING = { x: 50, z: 32 }       // half the length and half the width of the sand, in metres
export const POLE = 3.5                    // how wide the poles are
export const STRIDE = 3.65                 // a canter stride on a course
const HALF = POLE / 2 + .75                // middle of a fence to the outside of its wing
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t)), cm = v => Math.round(v * 100) / 100

// How high fence number n is. It starts at a height for a first show and climbs to the biggest the rules allow.
const HEIGHTS = [[1, .80], [4, .92], [10, 1.10], [20, 1.29], [30, 1.43], [40, 1.53], [50, 1.60], [65, 1.65], [90, 1.70]]
export function height(n) { let i = 1; while (i < HEIGHTS.length - 1 && HEIGHTS[i][0] < n) i++; const [a, h] = HEIGHTS[i - 1], [b, k] = HEIGHTS[i]; return lerp(h, k, (n - a) / (b - a)) }
// How tight the turns get, how long the straight before and after a fence is, and the speed the round is timed at.
const hard = n => Math.min(1, (n - 1) / 55)
const turn = n => lerp(9, 6.6, hard(n)), before = n => lerp(9.5, 7, hard(n)), after = n => lerp(6, 4.8, hard(n))
export const speed = round => Math.min(365, PACE.min + (round - 1) * 12) // the rules go up to 400, but an ordinary canter makes about 373 and it shouldn't cost points just to ride sensibly

// What sort of fence, and how wide. Each kind waits until the numbers are high enough for it.
function build(n, i, rng, last) {
  const pick = [], h = height(n) + (rng() - .5) * .06, add = (kind, w, from = 1) => { if (n >= from) pick.push([kind, kind === last ? w * .25 : w]) }
  if (i === 0) { add(n < 4 ? 'cross' : 'oxer', 3); add('brush', 2); add('vertical', 1) }
  else if (n < 3) { add('vertical', 3); add('brush', 2); add('cross', 1) }
  else { add('vertical', 3); add('oxer', 4, 3); add('planks', 1.3, 4); add('gate', 1.2, 5); add('brush', n < 25 ? 1.2 : .5); add('wall', 1.4, 6); add('liverpool', 1.5, 8); add('triple', 1.5, 7); if (i > 2 && i < 8) add('water', 1.3, 14) }
  let t = rng() * pick.reduce((a, b) => a + b[1], 0), kind = pick[0][0]; for (const [k, w] of pick) if ((t -= w) <= 0) { kind = k; break }
  const wide = (a, b, top) => Math.min(top, h * lerp(a, b, hard(n)) + (rng() - .5) * .12); let spread = 0, high = h
  if (kind === 'oxer') spread = wide(.72, 1.2, WIDEST); else if (kind === 'triple') spread = wide(.95, 1.38, WIDEST_TRIPLE); else if (kind === 'liverpool') spread = rng() < .5 ? 0 : wide(.7, 1.1, WIDEST_LIVERPOOL)
  else if (kind === 'water') { high = .45; spread = Math.min(WIDEST_WATER, lerp(2.7, 4, hard(n) * 1.3)) } else if (kind === 'cross') high = Math.min(.75, h)
  return { kind, h: cm(Math.min(high, TALLEST)), spread: cm(spread) }
}

const inside = (p, m) => Math.abs(p.x) <= RING.x - m && Math.abs(p.z) <= RING.z - m
function ends(f, extra = 0) { const c = Math.cos(f.heading), s = Math.sin(f.heading), w = HALF + extra, mx = f.x + s * f.spread / 2, mz = f.z + c * f.spread / 2; return [mx + c * w, mz - s * w, mx - c * w, mz + s * w] } // the two wings

// Does this line stay in the ring and well clear of these fences?
const spot = {}
function clear(line, fences, edge, room) {
  for (let s = 0; s <= line.len; s += 1.5) { along(line, s, spot); if (!inside(spot, edge)) return false; for (const f of fences) if (Math.abs(f.x - spot.x) + Math.abs(f.z - spot.z) < 14 && gap(spot.x, spot.z, ...ends(f)) < room) return false }
  return true
}
const lands = (f, m) => ahead(f, f.spread + m), comes = (f, m) => ahead(f, -m)

// Lays the fences one at a time. When there is no good place for the next, it goes back and tries another place for the one before.
function attempt(rng, round) {
  const fences = [], legs = [], first = (round - 1) * ROUND; let tries = 0
  const options = i => {
    const n = first + i + 1, prev = fences[i - 1], b = build(n, i, rng, prev?.kind), r = turn(n), A = before(n) + (b.kind === 'water' ? 3 : 0), from = i ? lands(prev, after(n - 1)) : null, out = [], side = legs.at(-1)?.bend || 0
    const near = i > 0 && rng() < lerp(.34, .52, hard(n)) && !(legs.at(-1)?.strides && legs.at(-2)?.strides) // a related distance: a few strides, straight or on a gentle bend
    for (let t = 0; t < 130 && out.length < (i ? 14 : 3); t++) {
      let f, strides = 0
      if (!i) { const long = rng() < .7; f = { x: (rng() - .5) * (long ? 50 : 76), z: (rng() - .5) * (long ? 44 : 14), heading: (long ? (rng() < .5 ? 1 : -1) * Math.PI / 2 : rng() < .5 ? 0 : Math.PI) + (rng() - .5) * .7 } }
      else if (near && t < 40) {
        strides = 3 + Math.floor(rng() * 4); const off = (rng() - .5) * (n > 12 ? .5 : .22), awkward = n > 20 && rng() < .5 ? (rng() < .5 ? -.32 : .32) : 0
        f = ahead({ ...lands(prev, 0), heading: prev.heading + off / 2 }, (strides + 1 + awkward) * STRIDE); f.heading = prev.heading + off
      } else f = { x: (rng() - .5) * 2 * (RING.x - 6), z: (rng() - .5) * 2 * (RING.z - 5), heading: rng() * Math.PI * 2 }
      f = { ...f, ...b, n }
      if (!inside(lands(f, 7), 3) || !inside(comes(f, A), 2.6)) continue
      const e = ends(f, .2); if (Math.abs(e[0]) > RING.x - 1.2 || Math.abs(e[2]) > RING.x - 1.2 || Math.abs(e[1]) > RING.z - 1.2 || Math.abs(e[3]) > RING.z - 1.2) continue
      if (fences.some(g => Math.hypot(g.x - f.x, g.z - f.z) < 9)) continue
      if (legs.some(l => { for (let s = 0; s <= l.line.len; s += 1.5) { along(l.line, s, spot); if (gap(spot.x, spot.z, ...e) < 2.7) return true } return false }) || fences.some(g => { for (let m = -9; m < 8; m += 1.5) { const q = ahead(g, m); if (gap(q.x, q.z, ...e) < 2.7) return true } return false })) continue
      const rest = fences.slice(0, -1); let line, score = 0
      if (i && strides) { // straight on
        const D = Math.hypot(f.x - lands(prev, 0).x, f.z - lands(prev, 0).z); line = lines(lands(prev, 1.5), comes(f, 1.5), 16)[0]; if (!line || line.len > D + 1.5 || !clear(line, rest, 2, 2.6)) continue; score = 3 + rng()
      } else if (i) {
        line = lines(from, comes(f, A), r).find(l => l.len < 60 && clear(l, rest, 2.4, 2.7) && clear(l, [prev], 2.4, 2.2)); if (!line) continue
        const whole = line.len + A + after(n - 1), bend = wrap(f.heading - prev.heading), swing = line.parts.reduce((a, [k, l]) => a + (k === 'S' ? 0 : l / r), 0)
        if (swing > 4.1) continue; score = 2 - Math.abs(whole - lerp(41, 35, hard(n))) / 14 - 1.6 * Math.max(0, swing - 3.2) - (Math.sign(bend) === side ? .5 : 0) + rng() * .7
      } else score = rng()
      out.push({ f, line, score, strides, bend: i ? Math.sign(wrap(f.heading - prev.heading)) : 0 }); if (strides && out.length > 1) break
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 3)
  }
  const lay = i => {
    if (i === ROUND) return true; if (++tries > 70) return false
    for (const o of options(i)) { fences.push(o.f); if (i) legs.push({ line: o.line, strides: o.strides, bend: o.bend }); if (lay(i + 1)) return true; fences.pop(); if (i) legs.pop(); if (tries > 70) return false }
    return false
  }
  return lay(0) ? { fences, legs } : null
}

function dress(rng, fences, joker, round) { // colours: each round keeps to a few that belong together
  const set = [...Array(12).keys()].map(k => [rng(), k]).sort((a, b) => a[0] - b[0]).map(v => v[1]); fences.forEach((f, i) => { f.style = set[i % 12]; f.width = POLE; f.joker = false; f.heading = wrap(f.heading) }); joker.style = set[11]; joker.width = POLE; joker.joker = true; joker.heading = wrap(joker.heading)
}

const made = new Map()
export const keepCourse = c => { if (c) made.set(c.seed + ':' + c.round, c) } // one worked out somewhere else (see planner.js)
export function course(seed, round = 1) {
  const key = seed + ':' + round; if (made.has(key)) return made.get(key)
  for (let go = 0; go < 400; go++) {
    const rng = dice(mix(seed, round, go)), a = attempt(rng, round); if (!a) continue
    const { fences, legs } = a, n = round * ROUND, ten = fences[9], from = lands(fences[8], after(n - 1)), r = turn(n), A = before(n)
    // The joker stands beside the last fence, so both come off the same line and lead to the same finish.
    let joker = null
    for (const [side, along_] of [[1, 0], [-1, 0], [1, 3], [-1, 3], [1, -4], [-1, -4], [1.25, 0], [-1.25, 0]]) {
      const h = ten.heading, j = { x: ten.x + Math.cos(h) * side * 8.2 + Math.sin(h) * along_, z: ten.z - Math.sin(h) * side * 8.2 + Math.cos(h) * along_, heading: h, n, kind: rng() < .55 && n < 50 ? 'vertical' : 'oxer', h: cm(Math.min(TALLEST, height(n) + .13)), spread: 0 }
      if (j.kind === 'oxer') j.spread = cm(Math.min(WIDEST, j.h * lerp(1, 1.25, hard(n)))); const others = fences.slice(0, 9), e = ends(j, .3)
      if (!inside(lands(j, 9), 2.4) || !inside(comes(j, A), 2.4) || Math.abs(e[0]) > RING.x - 1.2 || Math.abs(e[2]) > RING.x - 1.2 || Math.abs(e[1]) > RING.z - 1.2 || Math.abs(e[3]) > RING.z - 1.2 || others.some(g => Math.hypot(g.x - j.x, g.z - j.z) < 8.5)) continue
      const way = lines(from, comes(j, A), r).find(l => l.len < 75 && clear(l, fences.filter(f => f !== fences[8]), 2.2, 2.5) && clear(l, [fences[8]], 2.2, 2.2)); if (!way) continue; if ([0, 3, 6, 9].some(m => { const q = comes(fences[0], m); return gap(q.x, q.z, ...e) < 2.6 })) continue
      if (legs.some(l => { for (let s = 0; s <= l.line.len; s += 1.5) { along(l.line, s, spot); if (gap(spot.x, spot.z, ...e) < 2.6) return true } return false })) continue
      joker = j; joker.line = way; joker.side = side; break
    }
    if (!joker) continue
    const mid = { x: (ten.x + joker.x) / 2, z: (ten.z + joker.z) / 2, heading: ten.heading }, finish = { ...ahead(mid, Math.max(ten.spread, joker.spread) + 8.1), width: 15 }
    if (!inside(finish, 2.5)) continue
    const start = { ...comes(fences[0], 9), width: 9 }; if (!inside(start, 2.5)) continue
    let set = null; for (const back of [14, 11, 8]) for (const bend of [0, .35, -.35, .8, -.8, 1.3, -1.3]) { if (set) break; const p = ahead({ ...start, heading: start.heading + bend }, -back - Math.abs(bend) * 4); p.heading = start.heading + bend * 1.6; const l = lines(p, comes(start, 1), 8.5)[0]; if (l && l.len < back + 12 && inside(p, 2.5) && clear(l, [...fences, joker], 2.5, 2.6)) set = { ...p, line: l } }
    if (!set) continue
    // the whole track, start line to finish line, through the middle of every fence (241.2.1)
    const path = [], put = p => path.push({ x: cm(p.x), z: cm(p.z) }), run = l => { for (let s = 0; s < l.len; s += 2) put(along(l, s)); put(along(l, l.len)) }
    let length = 9; put(start); fences.forEach((f, i) => { put(f); put(lands(f, 0)); if (i < 9) { run(legs[i].line); length += f.spread + (legs[i].strides ? legs[i].line.len + 3 : legs[i].line.len + after(f.n) + before(f.n + 1) + (fences[i + 1].kind === 'water' ? 3 : 0)) } }); length += ten.spread + 8.1; put(finish)
    length = Math.round(length); if (length > PER_FENCE * ROUND) continue
    dress(rng, fences, joker, round)
    const c = { seed, round, fences, joker, start, finish, from: { x: set.x, z: set.z, heading: wrap(set.heading) }, legs: legs.map(l => ({ metres: Math.round(l.line.len), strides: l.strides })), length, speed: speed(round), allowed: Math.ceil(length / speed(round) * 60) * 1000, path }
    delete joker.line; made.set(key, c); if (made.size > 40) made.delete(made.keys().next().value); return c
  }
  throw new Error('No course for ' + key)
}

// Places to wait for the bell when several ride at once, nearest the start first: side by side and in rows, each with a clear way to the start line.
export function lanes(c, n) {
  const out = c.lanes ||= []; if (out.length >= n) return out; out.length = 0; const all = [...c.fences, c.joker], co = Math.cos(c.from.heading), si = Math.sin(c.from.heading), to = ahead(c.start, 1)
  for (let back = 0; back < 7 && out.length < n; back++) for (const side of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
    const p = { x: c.from.x + co * side * 1.9 - si * back * 3.3, z: c.from.z - si * side * 1.9 - co * back * 3.3, heading: c.from.heading }; if (!inside(p, 1.6)) continue
    const end = { ...to, x: to.x + Math.cos(to.heading) * clampTo(side * 1.1, 3), z: to.z - Math.sin(to.heading) * clampTo(side * 1.1, 3) }, l = lines(p, end, 5.5)[0]; if (l && l.len < 48 && clear(l, all, 1.3, 1.5)) out.push(p); if (out.length >= n) break
  }
  if (!out.length) out.push(c.from); return out
}
const clampTo = (v, m) => Math.max(-m, Math.min(m, v))
