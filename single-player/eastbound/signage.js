// Works out which signs a road needs and where they stand, from its real junctions, services and speed limits.
const MILE = 1609.344, YARD = .9144
const lines = (t, most) => { const o = []; for (const w of String(t).split(' ')) { const l = o[o.length - 1]; if (l && (l + ' ' + w).length <= most) o[o.length - 1] = l + ' ' + w; else o.push(w) } return o }

const FORKS = ['M6212', 'M255'] // no slip road, but the road itself divides

export function furnish(road) {
  const out = [], add = (s, k, o) => { if (s > 30 && s < road.length - 20) out.push({ s, k, ...o }) }, C = {}, motorway = road.label[0] === 'M', big = [...road.things.filter(t => t.k === 'over' || t.k === 'gantry')]
  // keep signs from standing inside a bridge or on top of one another
  const taken = [...big.map(t => [t.s, 34])], free = (s, r = 40) => { for (let k = 0; k < 14; k++) { const q = s - k * 22; if (!taken.some(([a, b]) => Math.abs(a - q) < b + r - 30)) { taken.push([q, r]); return q } } return null }
  const width = s => road.at(s, C), sign = (s, art, w, h, o = {}) => { const q = free(s, 46); if (q !== null) add(q, 'sign', { art, w, h, ...o }); return q }

  for (const j of road.junctions) {
    const to = (j.to || []).slice(0, 3), num = String(j.ref || '').replace(/^J/i, ''), roads = (j.roads || []).slice(0, 2), start = j.off ? j.off[0] : j.s - 260, h = 1.35 + .72 * Math.max(1, to.length) + .95, wide = Math.min(7.4, Math.max(4.6, .46 * Math.max(8, ...to.map(t => t.length)) + 1)), base = { j: num, name: j.name, roads, to, green: !motorway }
    if (!to.length && !roads.length) continue; if (motorway && !j.off && !FORKS.includes(road.label + num)) continue // no way off here for us
    if (motorway) {
      sign(start - MILE, { type: 'ahead', ...base, dist: '1 m' }, wide, h); sign(start - MILE / 2, { type: 'ahead', ...base, dist: '½ m' }, wide, h)
      if (j.off) { for (const n of [3, 2, 1]) add(start - n * 100 * YARD, 'sign', { art: { type: 'count', n }, w: 1.05, h: 1.7, x: -1.2 }); sign(start + 40, { type: 'here', ...base }, wide, h - .35) }
    } else { sign(start - MILE / 4, { type: 'ahead', ...base, dist: '¼ m' }, wide * .8, h * .8); if (j.off) sign(start - 30, { type: 'here', ...base }, wide * .8, (h - .35) * .8) }
  }
  for (const q of road.stops) if (q.kind === 'services') for (const [d, t] of [[MILE, '1 m'], [MILE / 2, '½ m'], [120, '']]) sign(q.s - 420 - d, { type: 'services', name: q.name, dist: t }, 4.6, 3.4)
    else if (q.kind === 'fuel') for (const [d, t] of [[MILE / 4, '400 yds'], [90, '']]) sign(q.s - d, { type: 'fuel', name: q.name, dist: t }, 2.6, 2.4)
  // a round sign on each side wherever the limit changes
  let was = width(0).limit; for (let s = 16; s < road.length; s += 16) { const n = width(s).limit; if (n !== was && n >= 20) { for (const x of [-1.1, 1.1]) if (x < 0 || C.gap > 2.4 || true) add(s, 'sign', { art: { type: 'round', n }, w: motorway ? 1.5 : .9, h: motorway ? 1.5 : .9, x: x < 0 ? -1.0 : 1.15, right: x > 0, lift: 1.5 }); was = n } }
  // fair warning wherever a lane comes to an end
  const lanes = s => width(s).n; for (let s = 700, n = lanes(700); s < road.length - 300; s += 16) {
    const m = lanes(s); if (m > n) n = m; if (n - m < .15) continue; let e = s; while (lanes(e + 16) < lanes(e) - .01) e += 16; const from = Math.round(n), to = Math.round(lanes(e)), off = road.junctions.some(j => j.off && Math.abs(j.off[0] - s) < 260)
    if (to < from) { const w = road.at(s, {}); out.push({ s, k: 'ends', x: w.left + w.lw, to: e }) } // for the live map: the lane left of x goes
    if (to < from && from < 6 && !off) for (const [d, t] of motorway ? [[800, '800 yds'], [400, '400 yds']] : [[200, '200 yds'], [100, '100 yds']]) sign(s - d * YARD, { type: 'narrows', n: from, dist: t, green: !motorway }, motorway ? 2.7 : 1.9, motorway ? 2.53 : 1.78)
    s = e; n = lanes(e)
  }
  // Sharp bends. A board well before each says to slow down and which way it goes, then arrows stand along the outside of it, turned to face whoever is coming.
  const K = road.K, at = i => (i - 40) * 16; let told = -1e9; for (let i = 41; i < road.count - 162; i++) {
    if (Math.abs(K[i]) < 1 / 300) continue; const way = Math.sign(K[i]); let e = i, m = i; while (e < road.count - 162 && K[e] * way >= 1 / 300) { if (K[e] * way > K[m] * way) m = e; e++ } const r = 1 / Math.abs(K[m]), a = at(i), b = at(e); i = e; if (r > 210) continue
    const gap = Math.min(30, Math.max(20, (b - a) / 6)); for (let s = a, n = 0; s <= b && n < 8; s += gap, n++) {
      const w = width(s), k = K[Math.round(s / 16) + 40], l = 42 * Math.abs(k), dz = Math.abs(k) > 1e-4 ? Math.sin(l) / Math.abs(k) : 42, dx = Math.abs(k) > 1e-4 ? (1 - Math.cos(l)) / Math.abs(k) : 0, face = Math.min(.95, Math.atan2(dx + 7, dz)), wide = 2.2, own = way < 0 && w.gap >= 3
      if (s > 60) add(s, 'sign', { art: { type: 'chevron', left: way < 0 }, w: own ? Math.min(wide, w.gap * .6) : wide, h: own ? .85 : .95, lift: .75, a: -way * face, ...own ? { x: w.gap / 2, right: true } : { x: way < 0 ? 1.1 : -1.1 } })
    }
    if (a - told > 420) for (const d of r < 110 ? [340, 180] : [250]) if (a - d > 40) sign(a - d, { type: 'bend', left: way < 0 }, 2.1, 2.9); told = a // one warning does for a run of bends
  }
  // reminders of where you are: the road's own number, now and then
  let last = 0; for (const a of road.areas) if (a.s - last > 2500 && a.s > 800) { sign(a.s, { type: 'where', road: road.label, name: a.name, green: !motorway }, 3.8, 1.9); last = a.s }
  // the end, in lights: a mile to go, half a mile, and the line itself
  const say = (s, rows) => { const w = road.at(s, {}); out.push({ s, k: 'gantry', art: { type: 'say', rows }, w: 5.6, h: 2.15, x: (w.left + w.right) / 2, lanes: false }) }; say(road.length, ['FINISH']); for (const [d, t] of [[MILE, '1 MILE'], [MILE / 2, '½ MILE']]) { const q = free(road.length - d, 60); if (q !== null) say(q, ['FINISH', t]) }
  if (motorway) for (let s = 1500; s < road.length; s += 1500) add(s + 60, 'phone', {})
  road.add(out); for (const t of out) if (t.k === 'sign' && t.w > 1.4 && !t.right && t.a == null) road.guard(t.s - 26, t.s + 8)
  return out.length
}
// For a ride with friends: START over the line they set off from, then a mile to go, half a mile, and FINISH. The road's own come down for as long
// as these are up, and the last ride's are taken away first.
export function flags(road, from, to) {
  const own = t => t.k === 'gantry' && t.art?.rows?.[0] === 'FINISH'; road.things = road.things.filter(t => !t.flag); if (road.down) road.add(road.down); road.down = null; if (from == null) return; road.down = road.things.filter(own); road.things = road.things.filter(t => !own(t)); const big = road.things.filter(t => t.k === 'over' || t.k === 'gantry'), out = []
  const say = (s, rows) => { for (let i = 0; i < 4 && big.some(t => Math.abs(t.s - s) < 16); i++) s -= 17; const w = road.at(s, {}); out.push({ s, k: 'gantry', art: { type: 'say', rows }, w: 5.6, h: 2.15, x: (w.left + w.right) / 2, lanes: false, flag: true }) }
  say(from, ['START']); say(to, ['FINISH']); for (const [d, t] of [[MILE, '1 MILE'], [MILE / 2, '\u00bd MILE']]) if (to - d > from + 400) say(to - d, ['FINISH', t]); road.add(out)
}
export { lines }
