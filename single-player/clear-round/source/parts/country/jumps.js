// The natural fences, built where the list in land.js puts them.
import { Mesh } from 'three'
import { Build } from './build.js'
import { dice } from './land.js'

export function makeJumps(L, material, leaves) {
  const B = new Build(), top = new Build(), rng = dice(41), BARK = [1.25, 1.15, 1.05], PALE = [1.15, 1.1, 1]
  for (const j of L.jumps) {
    const s = Math.sin(j.heading), c = Math.cos(j.heading), at = (u, v, y) => [j.x + s * u + c * v, y, j.z + c * u - s * v], g = (u, v) => { const p = at(u, v, 0); return L.plain(p[0], p[2]) }, w = j.width / 2, h = j.h, mid = j.y, R = (a = 1) => (rng() - .5) * a
    const log = (u, over, r, base, long = j.width + .7 + rng() * .6, turn = 0, o = {}) => { const pts = [], n = 7; for (let i = 0; i <= n; i++) { const v = (i / n - .5) * long; pts.push(at(u + turn * v + Math.sin(i * 1.3 + u) * .02, v, base(v) + over + Math.sin(i * .9 + r * 20) * .015)) } B.round(pts, t => r * (1.06 - .16 * t), 11, { skin: 4, tint: BARK, lumps: .05, seed: rng() * 9, end: [2.6, 2.3, 1.8], ...o }) }
    if (j.kind === 'log') {
      const y = v => g(0, v)
      if (h < .62) { const r = h * .5; log(0, r - .02, r, y); for (let k = 0; k < 3; k++) { const v = R(j.width * .7), a = rng() * 3.1; const p = at(0, v, y(v) + r), q = at(Math.cos(a) * (r + .16), v + .06, y(v) + r + Math.sin(a) * (r + .14)); if (q[1] < y(v) + h + .02) B.round([p, q], .045, 6, { skin: 4, tint: BARK, end: [2.4, 2.1, 1.7] }) } }
      else { const r = h * .29; log(-r * .98, r - .03, r, y); log(r * .98, r * .96 - .03, r * .96, y); log(0, h - r * .93, r * .93, y, j.width + .4, R(.03)) }
    } else if (j.kind === 'rails') {
      for (const f of [-1, 1]) { const p = at(0, f * (w + .06), g(0, f * w) - .4); B.round([p, [p[0] + R(.05), g(0, f * w) + h + .28, p[2] + R(.05)]], .075, 8, { skin: 3, tint: PALE }) }
      const n = h > .85 ? 3 : 2; for (let k = 0; k < n; k++) { const y = h - .055 - k * (h - .12) / n; B.round([at(.02, -w - .22, g(0, -w) + y + R(.03)), at(.02, 0, (g(0, w) + g(0, -w)) / 2 + y - .015), at(.02, w + .22, g(0, w) + y + R(.03))], .06, 8, { skin: 3, tint: PALE }) }
      if (!j.inWall) for (const f of [-1, 1]) { const y = g(0, f * (w + 1.5)); B.round([at(0, f * (w + 1.6), y - .3), at(0, f * (w + 1.6), y + .95)], .07, 7, { skin: 3, tint: PALE }); for (const q of [.8, .42]) B.round([at(.02, f * w, g(0, f * w) + q), at(.02, f * (w + 1.7), y + q)], .05, 7, { skin: 3, tint: PALE }) } // short wings either side
    } else if (j.kind === 'wall') {
      // a low stretch of the wall with a rail laid along it
      const low = h - .13, n = 4, o = { dark: [.65, .65, 1, 1] }, from = j.inWall ? w + .05 : w; for (let i = 0; i < n; i++) { const a = -from + 2 * from * i / n, b = -from + 2 * from * (i + 1) / n, y = v => g(0, v); B.quad(at(-.33, b, y(b) - .25), at(-.33, a, y(a) - .25), at(-.22, a, y(a) + low), at(-.22, b, y(b) + low), { ...o, uv: [[-b, 0], [-a, 0], [-a, low], [-b, low]] }); B.quad(at(.33, a, y(a) - .25), at(.33, b, y(b) - .25), at(.22, b, y(b) + low), at(.22, a, y(a) + low), { ...o, uv: [[a, 0], [b, 0], [b, low], [a, low]] }); B.quad(at(.22, a, y(a) + low), at(.22, b, y(b) + low), at(-.22, b, y(b) + low), at(-.22, a, y(a) + low), { uv: [[a, 2], [b, 2], [b, 2.5], [a, 2.5]] }) }
      B.round([at(0, -w - .1, g(0, -w) + h - .06), at(0, 0, g(0, 0) + h - .065), at(0, w + .1, g(0, w) + h - .06)], .065, 9, { skin: 3, tint: PALE })
      if (!j.inWall) for (const f of [-1, 1]) for (let k = 0; k < 3; k++) { const v = f * (w + .35 + k * .68), y = g(0, v); B.beam(at(0, v - f * .36, y + .35), at(0, v + f * .36, y + .35), .6, 1.15, { skin: 0 }); B.beam(at(0, v - f * .36, y + 1), at(0, v + f * .36, y + 1), .44, .3, { skin: 0, tint: [.9, .9, .9] }) }
    } else if (j.kind === 'hedge') {
      const d = Math.max(.35, j.spread * .5); const y = v => g(0, v); leaves?.hedge(at, y, -w, w, d, h - .04, .24)
      B.round([at(-d / 2 - .16, -w, y(-w) + h * .42), at(-d / 2 - .16, w, y(w) + h * .42)], .055, 8, { skin: 3, tint: PALE }); B.round([at(d / 2 + .16, -w, y(-w) + h * .42), at(d / 2 + .16, w, y(w) + h * .42)], .055, 8, { skin: 3, tint: PALE })
      for (const f of [-1, 1]) for (const e of [-1, 1]) B.round([at(e * (d / 2 + .16), f * (w + .04), y(f * w) - .4), at(e * (d / 2 + .16), f * (w + .04), y(f * w) + h + .3)], .07, 7, { skin: 3, tint: PALE })
    } else if (j.kind === 'ditch') {
      for (const e of [-1, 1]) { const u = e * (j.spread / 2 + .1), y = v => Math.max(g(e * 2.6, v), g(u, v)) - .02; log(u, .06, .13, y, j.width + .5, 0) }
      for (const f of [-1, 1]) for (const e of [-1, 1]) { const p = at(e * (j.spread / 2 + .1), f * (w + .4), g(e * 2.6, f * w)); B.round([[p[0], p[1] - .3, p[2]], [p[0], p[1] + .75, p[2]]], .06, 7, { skin: 3, tint: PALE }) }
    } else if (j.kind === 'bank') {
      const a = j.spread / 2, y = mid + h; top.quad(at(a, -w, y), at(a, w, y), at(-a, w, y), at(-a, -w, y))
      const face = (p, q, long) => { for (let k = 0; k < 6; k++) { const v = y - .11 - k * .215; B.beam([p[0], v, p[2]], [q[0], v, q[2]], .17, .205, { skin: 3, tint: [.8 + rng() * .3, .8, .75] }) } }
      face(at(-a, -w, 0), at(-a, w, 0)); face(at(a, -w, 0), at(a, w, 0)); face(at(-a, -w, 0), at(a, -w, 0)); face(at(-a, w, 0), at(a, w, 0))
    }
  }
  const m = new Mesh(B.geometry(), material); m.castShadow = m.receiveShadow = true; m.name = 'jumps'; return { mesh: m, top }
}
