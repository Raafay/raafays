// A stand-in road with everything the real ones have: lanes opening and closing, slip roads, no hard shoulder, paint-only middle, a tunnel.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t
//            from   n  shoulder gap  n2 sh2 limit lit tunnel bridge divider
const PARTS = [[0, 3, 3.3, 3.45, 3, 3.3, 70, 0, 0, 0, 1], [1400, 4, 0, 3.45, 4, 0, 70, 1, 0, 0, 1], [3000, 3, 3.3, 6, 3, 3.3, 70, 0, 0, 0, 2], [4400, 2, 0, 1.0, 2, 0, 40, 1, 0, 0, 0], [5600, 3, 0, 2.6, 3, 0, 50, 1, 0, 0, 1], [6600, 3, 0, 3, 3, 0, 50, 1, 1, 0, 1], [7000, 3, 3.3, 14, 3, 3.3, 70, 0, 0, 0, 3], [8600, 5, 3.3, 3.45, 5, 3.3, 70, 1, 0, 0, 1], [10400, 3, 3.3, 3.45, 3, 3.3, 70, 0, 0, 1, 1]]
const JUNCTIONS = [900, 2500, 3900, 5200, 8000, 9900, 11600].map((s, i) => ({ s, ref: 'J' + (i + 1), name: 'Junction ' + (i + 1), to: ['Northtown', 'Eastham'], roads: ['A' + (100 + i)], off: [s - 420, s - 60], on: [s + 80, s + 420] }))
export class MockRoad {
  constructor(length = 40000) { this.id = 'mock'; this.label = 'M0'; this.name = 'Test road'; this.length = length; this.lw = 3.65; this.stops = [{ s: 0, name: 'Start', kind: 'start' }, { s: 4000, name: 'First services', kind: 'services' }, { s: 9000, name: 'Second services', kind: 'services' }, { s: length, name: 'Finish', kind: 'finish' }]; this.junctions = JUNCTIONS; this.things = JUNCTIONS.map(j => ({ s: j.s, k: 'over', w: 13, use: 'road' })) }
  progress(s) { return clamp(s / this.length, 0, 1) }
  between(a, b) { return this.things.filter(t => t.s >= a && t.s < b) }
  at(s, o = {}) {
    s = ((s % 12000) + 12000) % 12000; let i = PARTS.length - 1; while (i && PARTS[i][0] > s) i--
    const p = PARTS[i], q = PARTS[Math.max(0, i - 1)], t = i ? clamp((s - p[0]) / 160, 0, 1) : 1, k = j => mix(q[j], p[j], t)
    const n = k(1), lw = this.lw, right = 5.475, left = right - n * lw, shoulder = k(2); let slip = null
    for (const j of JUNCTIONS) { const u = s - j.s
      if (u > -420 && u < -60) { const f = clamp((u + 420) / 120, 0, 1), away = clamp((u + 210) / 150, 0, 1); slip = { kind: 'off', w: 3.65 * f, x: left - 1.825 * f - away * away * 16, h: away * away * 4, joined: away === 0 } }
      if (u > 80 && u < 420) { const f = clamp((420 - u) / 120, 0, 1), away = clamp((230 - u) / 150, 0, 1); slip = { kind: 'on', w: 3.65 * f, x: left - 1.825 * f - away * away * 16, h: away * away * 4, joined: away === 0 } } }
    const outer = slip && slip.joined ? slip.x - slip.w / 2 : left - shoulder
    return Object.assign(o, { n, lanes: Math.max(1, Math.floor(n + .12)), lw, right, left, shoulder, outer, gap: k(3), n2: k(4), shoulder2: k(5), limit: p[6], lit: k(7), tunnel: k(8), bridge: k(9), divider: p[10], slip })
  }
}
