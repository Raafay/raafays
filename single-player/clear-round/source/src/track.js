// The line a horse takes: the shortest smooth way from one place and direction to another when it can't turn tighter than a given
// circle (Dubins paths). Used to lay out courses, to draw the course plan, and to steer when the game rides for you.
// Headings are in radians: forward is (sin h, cos h) in x and z, and a bigger heading means further to the left.
const TAU = Math.PI * 2, mod = a => { a = ((a % TAU) + TAU) % TAU; return TAU - a < 1e-9 ? 0 : a } // a hair under a full turn is no turn at all

function ways(d, a, b) {
  const sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b), out = []
  let p = 2 + d * d - 2 * cab + 2 * d * (sa - sb); if (p >= 0) { const t = Math.atan2(cb - ca, d + sa - sb); out.push(['LSL', mod(t - a), Math.sqrt(p), mod(b - t)]) }
  p = 2 + d * d - 2 * cab + 2 * d * (sb - sa); if (p >= 0) { const t = Math.atan2(ca - cb, d - sa + sb); out.push(['RSR', mod(a - t), Math.sqrt(p), mod(t - b)]) }
  p = -2 + d * d + 2 * cab + 2 * d * (sa + sb); if (p >= 0) { const q = Math.sqrt(p), t = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, q); out.push(['LSR', mod(t - a), q, mod(t - mod(b))]) }
  p = d * d - 2 + 2 * cab - 2 * d * (sa + sb); if (p >= 0) { const q = Math.sqrt(p), t = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, q); out.push(['RSL', mod(a - t), q, mod(b - t)]) }
  return out
}
// All the smooth ways from A to B, shortest first: { len, parts: [[kind, metres] x3], from, r }.
export function lines(A, B, r) {
  const dz = B.z - A.z, dx = B.x - A.x, d = Math.hypot(dz, dx) / r, th = Math.atan2(dx, dz), a = mod(A.heading - th), b = mod(B.heading - th)
  return ways(d, a, b).map(([k, t, p, q]) => ({ from: A, r, parts: [[k[0], t * r], [k[1], p * r], [k[2], q * r]], len: (t + p + q) * r })).sort((m, n) => m.len - n.len)
}
// Where you are after s metres of a line.
export function along(line, s, out = {}) {
  let { x, z, heading: h } = line.from; const { r } = line
  for (let i = 0; i < 3; i++) {
    const [k, l] = line.parts[i], m = i === 2 ? s : Math.min(s, l)
    if (k === 'S') { x += Math.sin(h) * m; z += Math.cos(h) * m } else { const g = k === 'L' ? 1 : -1, h2 = h + g * m / r; x += g * r * (Math.cos(h) - Math.cos(h2)); z += g * r * (Math.sin(h2) - Math.sin(h)); h = h2 }
    s -= m; if (s <= 1e-9) break
  }
  out.x = x; out.z = z; out.heading = h; return out
}
export const ahead = (p, m, out = {}) => { out.x = p.x + Math.sin(p.heading) * m; out.z = p.z + Math.cos(p.heading) * m; out.heading = p.heading; return out }
export const wrap = a => { a = mod(a + Math.PI) - Math.PI; return a } // to between -pi and pi
// How far a point is from the piece of ground between two others.
export function gap(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - ax - dx * t, pz - az - dz * t) }

// Repeatable random numbers, so the same course comes out on every phone.
export function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export function mix(...n) { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13 } return h >>> 0 }
