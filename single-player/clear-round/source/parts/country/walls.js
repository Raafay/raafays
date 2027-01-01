// Drystone walls, hedges' banks, gateposts, barns, bridges, fingerposts and the village: everything made of stone and timber.
import { CanvasTexture, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { Build } from './build.js'
import { BALES, BARNS, TRIG, X0, Z0, dice, noise } from './land.js'
import { FAR_FRAG, LAND_GLSL, dress } from './shade.js'

const LANDS = LAND_GLSL.split('uniform highp')[0]
export function stoneMaterial(shared) {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .95, vertexColors: true })
  return dress(m, 'country-stone', shared, [
    ['#include <common>', '#include <common>\nattribute vec2 skin; varying vec3 vPlace; varying vec2 vSkinUv; varying float vMood; flat varying float vSkin;'],
    ['#include <begin_vertex>', `#include <begin_vertex>
vSkinUv = uv; vSkin = skin.x; vMood = 1.;
#ifdef USE_INSTANCING
  vPlace = (instanceMatrix * vec4(transformed, 1.)).xyz; vMood = .72 + .56 * fract(dot(instanceMatrix[3].xz, vec2(7.13, 3.77))); vSkinUv += vec2(fract(instanceMatrix[3].x * 1.7), fract(instanceMatrix[3].z * 2.3)) * 2.6;
#else
  vPlace = transformed;
#endif`]
  ], [
    ['#include <common>', `#include <common>${LANDS}
uniform highp sampler2DArray stoneTex, stoneRelief; varying vec2 vSkinUv; varying float vMood; flat varying float vSkin; vec3 sRel; vec2 sUv;`], ...FAR_FRAG,
    ['#include <map_fragment>', `vec2 st = vSkin > 2.5 && vSkin != 6. ? vec2(vSkinUv.y, vSkinUv.x) : vSkinUv; float size = vSkin < .5 ? 2.6 : vSkin < 1.5 || vSkin == 6. ? 2.3 : vSkin < 2.5 ? 2.2 : vSkin < 3.5 ? 1.5 : 1.1; sUv = vec2(st.x, -st.y) / size; sRel = vec3(.5); vec3 face = vec3(.26, .215, .15);
  if (vSkin < 4.5 || vSkin == 6.) { float which = vSkin == 6. ? 1. : vSkin; vec2 a = dFdx(sUv), b = dFdy(sUv); face = textureGrad(stoneTex, vec3(sUv, which), a, b).rgb; sRel = textureGrad(stoneRelief, vec3(sUv, which), a, b).rgb; if (vSkin == 6.) face = mix(vec3(dot(face, vec3(.3, .5, .2))), face, .18) * 1.5 + .16; } // 6: the castle in the clouds, nearly white
  diffuseColor.rgb *= face;`],
    ['#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * 2. * vMood;'],
    ['#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(st), st1 = dFdy(st); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float d = max(dot(T, T), dot(B, B)), s = d == 0. ? 0. : inversesqrt(d); vec2 k = (sRel.xy * 2. - 1.) * 1.35; normal = normalize(T * s * k.x + B * s * k.y + normal); }`],
    ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= vec3(1.1, 1., .86); // light bounced off the grass takes the blue out of the shady side']
  ])
}

export function wallMeshes(L, material) {
  const TILE = 230, tiles = new Map(), tile = (x, z) => { const k = Math.floor((x - X0) / TILE) * 100 + Math.floor((z - Z0) / TILE); if (!tiles.has(k)) tiles.set(k, new Build()); return tiles.get(k) }
  const copes = [], rng = dice(5)
  for (const w of L.wallRuns) {
    if (w.kind !== 'wall') continue
    const seed = rng() * 90, n = w.length, side = w.map((p, i) => { const a = w[Math.max(0, i - 1)], b = w[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] })
    const ring = w.map((p, i) => { const s = side[i], tall = 1.2 + .09 * noise(p[2] / 7, seed), lean = .04 * noise(p[2] / 5, seed + 9), base = .36, top = .2, g = o => L.plain(p[0] + s[0] * o, p[1] + s[1] * o), mid = L.plain(p[0], p[1]); const at = (o, y) => [p[0] + s[0] * o, y, p[1] + s[1] * o]; return { l0: at(-base, g(-base) - .25), l1: at(-top + lean, mid + tall), r0: at(base, g(base) - .25), r1: at(top + lean, mid + tall), l2: at(-.12 + lean, mid + tall + .2), r2: at(.12 + lean, mid + tall + .2), s: p[2] + seed, tall, mid } })
    for (let i = 0; i < n - 1; i++) {
      const a = ring[i], b = ring[i + 1], T = tile(w[i][0], w[i][1]), h = a.tall + .25, k = b.tall + .25, d = [.62, .62, 1, 1]
      T.quad(a.l0, b.l0, b.l1, a.l1, { uv: [[a.s, 0], [b.s, 0], [b.s, k], [a.s, h]], dark: d }); T.quad(b.r0, a.r0, a.r1, b.r1, { uv: [[40 - b.s, 0], [40 - a.s, 0], [40 - a.s, h], [40 - b.s, k]], dark: d }); T.quad(b.r1, a.r1, a.r2, b.r2, { uv: [[-b.s, 1.7], [-a.s, 1.7], [-a.s, 1.93], [-b.s, 1.93]], dark: [.8, .8, 1.1, 1.1] }); T.quad(a.l1, b.l1, b.l2, a.l2, { uv: [[a.s, 1.7], [b.s, 1.7], [b.s, 1.93], [a.s, 1.93]], dark: [.8, .8, 1.1, 1.1] }); T.quad(a.l2, b.l2, b.r2, a.r2, { uv: [[a.s, .6], [b.s, .6], [b.s, .85], [a.s, .85]], dark: [1.1, 1.1, 1.1, 1.1] })
      const len = b.s - a.s, m = Math.max(1, Math.round(len / .19)); for (let c = 0; c < m; c++) { const t = (c + .5) / m; copes.push([a.l1[0] + (b.l1[0] - a.l1[0]) * t + (a.r1[0] - a.l1[0]) / 2, a.l1[1] + (b.l1[1] - a.l1[1]) * t, a.l1[2] + (b.l1[2] - a.l1[2]) * t + (a.r1[2] - a.l1[2]) / 2, Math.atan2(w[i + 1][0] - w[i][0], w[i + 1][1] - w[i][1])]) }
    }
    for (const [e, f] of [[0, 1], [n - 1, 0]]) { const a = ring[e], T = tile(w[e][0], w[e][1]); !f ? T.quad(a.l0, a.r0, a.r1, a.l1, { uv: [[0, 0], [.72, 0], [.56, a.tall], [.16, a.tall]] }) : T.quad(a.r0, a.l0, a.l1, a.r1, { uv: [[0, 0], [.72, 0], [.56, a.tall], [.16, a.tall]] }) }
  }
  const out = [...tiles.values()].filter(t => t.size).map(t => { const m = new Mesh(t.geometry(), material); m.castShadow = m.receiveShadow = true; m.name = 'walls'; return m })
  return { meshes: out, copes }
}

export function house(B, L, b, { chimney = false, skin = 1, tint = [1, 1, 1], windows = 0, roofTint = [1, 1, 1], sink = 1.2 } = {}) {
  const c = Math.cos(b.heading), s = Math.sin(b.heading), y = b.y ?? Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => L.plain(b.x + s * u * b.l / 2 + c * v * b.w / 2, b.z + c * u * b.l / 2 - s * v * b.w / 2)))
  const at = (u, v, h) => [b.x + s * u + c * v, y + h, b.z + c * u - s * v], a = b.l / 2, w = b.w / 2, rise = b.w * .36, o = { skin, tint }
  const wall = (p, q, h) => B.quad(at(...p, -sink), at(...q, -sink), at(...q, h), at(...p, h), { ...o, uv: [[0, 0], [Math.hypot(q[0] - p[0], q[1] - p[1]), 0], [Math.hypot(q[0] - p[0], q[1] - p[1]), h + sink], [0, h + sink]], dark: [.7, .7, 1, 1] })
  wall([a, w], [-a, w], b.h); wall([-a, -w], [a, -w], b.h); wall([a, -w], [a, w], b.h); wall([-a, w], [-a, -w], b.h)
  for (const f of [1, -1]) { const p = at(f * a, -f * w, b.h), q = at(f * a, f * w, b.h), r = at(f * a, 0, b.h + rise); B.quad(p, q, r, r, { ...o, uv: [[0, 0], [b.w, 0], [w, rise], [w, rise]] }) }
  const e = .32, eave = b.h - e * rise / w, T = { skin: 2, tint: roofTint }, sl = Math.hypot(w + e, rise + e * rise / w)
  for (const f of [1, -1]) { const g = -f * (a + .22); B.quad(at(-g, f * (w + e), eave + .1), at(g, f * (w + e), eave + .1), at(g, 0, b.h + rise + .1), at(-g, 0, b.h + rise + .1), { ...T, uv: [[0, 0], [b.l, 0], [b.l, sl], [0, sl]] }); B.quad(at(g, f * (w + e), eave - .02), at(-g, f * (w + e), eave - .02), at(-g, 0, b.h + rise - .02), at(g, 0, b.h + rise - .02), { ...T, dark: [.4, .4, .4, .4] }); B.quad(at(-g, f * (w + e), eave - .02), at(g, f * (w + e), eave - .02), at(g, f * (w + e), eave + .1), at(-g, f * (w + e), eave + .1), { ...T, dark: [.8, .8, .8, .8] }) }
  B.beam(at(-a - .22, 0, b.h + rise + .14), at(a + .22, 0, b.h + rise + .14), .3, .14, { skin: 9, tint: [.8, .8, .78] })
  const hole = (u, v, face, wide, high, base, t = [.12, .11, .1], sk = 9) => { const k = face * (w + .02), p = f => at(u - f * wide / 2 * face, k, base), q = f => at(u - f * wide / 2 * face, k, base + high); B.quad(p(-1), p(1), q(1), q(-1), { skin: sk, tint: t }); const l = face * (w + .05); B.beam(at(u - wide / 2 - .15, l, base + high + .11), at(u + wide / 2 + .15, l, base + high + .11), .1, .24, { skin: 9, tint: [1.05, 1, .9] }) }
  if (b.kind === 'barn') { hole(-a * .12, 0, 1, 2.1, 2.7, 0, [.32, .27, .21], 3); hole(a * .62, 0, 1, .28, .8, 1.5); hole(-a * .7, 0, 1, .28, .8, 1.5); hole(a * .4, 0, -1, 1, 1.95, 0, [.3, .26, .2], 3); hole(-a * .5, 0, -1, .28, .8, 1.5) }
  for (let i = 0; i < windows; i++) { const u = -a + b.l * (i + .5) / windows; for (const f of [1, -1]) { hole(u, 0, f, .8, 1.05, 3.1, [.1, .11, .13]); i === Math.floor(windows / 2) ? hole(u, 0, f, .95, 2.05, 0, [.2, .25, .23]) : hole(u, 0, f, .85, 1.15, .8, [.1, .11, .13]) } }
  if (chimney) for (const f of [1, -1]) { const p = at(f * (a - .5), 0, b.h + rise - .3); B.beam(p, [p[0], p[1] + 1.5, p[2]], .9, .6, { ...o }); B.beam([p[0], p[1] + 1.5, p[2]], [p[0], p[1] + 1.62, p[2]], 1.05, .75, { skin: 9 }) }
  return y
}

export function buildings(L, material) {
  const B = new Build(), V = new Build(), rng = dice(11); for (const b of BARNS) house(B, L, b)
  // the village over the river: a street of stone houses climbing to a church with a square tower
  const y0 = (x, z) => L.plain(x, z)
  for (const [x, z, h, l, w, t] of [[160, 402, .1, 11, 6.5, 5], [183, 408, 1.6, 9, 6.5, 5.2], [140, 414, .2, 10, 6.5, 5], [205, 418, 1.5, 12, 7, 5.4], [128, 438, .4, 9, 6, 5], [168, 436, 1.7, 13, 6.5, 5.2], [196, 445, 1.5, 9, 6, 5], [150, 456, .2, 10, 6.5, 5.2], [262, 428, 1.4, 12, 7, 5.6], [286, 440, .3, 9, 6.5, 5], [120, 468, 1.2, 11, 6.5, 5], [178, 474, 1.6, 12, 6.5, 5.2], [310, 424, 1.8, 14, 7, 5], [238, 488, 1.5, 10, 6.5, 5], [90, 440, .9, 12, 7, 4.6]]) house(V, L, { x, z, heading: h, l, w, h: t }, { chimney: rng() < .85, windows: Math.round(l / 3.4), tint: [.95 + rng() * .2, .95 + rng() * .15, .9 + rng() * .12] })
  { const x = 232, z = 458, h = 1.75, c = Math.cos(h), s = Math.sin(h), y = house(V, L, { x, z, heading: h, l: 24, w: 8.5, h: 6.5 }, { tint: [.92, .92, .88], sink: 2.5 }), tx = x - s * 14.5, tz = z - c * 14.5, T = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([u, v]) => [tx + s * u + c * v, tz + c * u - s * v]), H = 17, o = { skin: 1, tint: [.92, .92, .88] }
    house(V, L, { x: x + s * 1 + c * 6, z: z + c * 1 - s * 6, heading: h, l: 18, w: 4.5, h: 3.6, y }, { tint: [.92, .92, .88], sink: 2.5 }) // side aisle
    for (let i = 0; i < 4; i++) { const a = T[i], b = T[(i + 1) % 4]; V.quad([a[0], y - 3, a[1]], [b[0], y - 3, b[1]], [b[0], y + H, b[1]], [a[0], y + H, a[1]], { ...o, uv: [[0, 0], [6, 0], [6, H + 3], [0, H + 3]] }); for (let k = 0; k < 4; k++) { const f = t => [a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t], p = f((k + .15) / 4), q = f((k + .75) / 4); V.beam([p[0], y + H + .35, p[2]], [q[0], y + H + .35, q[2]], .5, .9, o) } // battlements
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ox = (m[0] - tx) * .012, oz = (m[1] - tz) * .012, dx = (b[0] - a[0]) / 6, dz = (b[1] - a[1]) / 6; V.quad([m[0] - dx * .7 + ox, y + H - 4.6, m[1] - dz * .7 + oz], [m[0] + dx * .7 + ox, y + H - 4.6, m[1] + dz * .7 + oz], [m[0] + dx * .7 + ox, y + H - 2.1, m[1] + dz * .7 + oz], [m[0] - dx * .7 + ox, y + H - 2.1, m[1] - dz * .7 + oz], { skin: 9, tint: [.14, .14, .14] }) }
    V.quad([T[3][0], y + H - .05, T[3][1]], [T[2][0], y + H - .05, T[2][1]], [T[1][0], y + H - .05, T[1][1]], [T[0][0], y + H - .05, T[0][1]], { skin: 2 }); V.round([[tx, y + H, tz], [tx, y + H + 5, tz]], .05, 5, { skin: 9 }) }
  const out = []; for (const b of [B, V]) { const m = new Mesh(b.geometry(), material); m.castShadow = b === B; m.receiveShadow = true; out.push(m) } return out
}

export function bridges(L, material, copes) {
  const B = new Build()
  for (const d of L.decks) {
    if (d.jump) continue
    const at = (u, v, y) => [d.x + d.s * u + d.c * v, y, d.z + d.c * u - d.s * v], a = d.long / 2, w = d.wide / 2, stone = d.kind === 'road', n = stone ? 12 : 8
    if (stone) {
      const low = Math.min(L.plain(d.x, d.z), d.y0, d.y1) - .8, wall = .32, span = Math.min(3.1, d.long * .3) * (d.long > 20 ? 1.6 : 1), spring = low + .6
      for (let i = 0; i < n; i++) {
        const u0 = -a + d.long * i / n, u1 = -a + d.long * (i + 1) / n, y0 = d.top(u0), y1 = d.top(u1), par = .85
        B.quad(at(u1, -w, y1), at(u1, w, y1), at(u0, w, y0), at(u0, -w, y0), { skin: 0, tint: [.5, .47, .42], uv: [[-w, u1], [w, u1], [w, u0], [-w, u0]] })
        for (const f of [1, -1]) for (let k = 0; k < 6; k++) { const u = u0 + (u1 - u0) * (k + .5) / 6, p = at(u, f * (w + wall / 2), d.top(u) + par - .02); if (d.long < 20) copes.push([...p, d.heading ?? 0]) }
        for (const f of [1, -1]) { // parapets inside, top and outside with an arch cut out of it
          const i0 = at(f * u0, f * w, f > 0 ? y0 : d.top(-u0)), H = (u) => d.top(u) + par, U0 = u0 * f, U1 = u1 * f
          B.quad(at(U1, f * w, d.top(U1) - .05), at(U0, f * w, d.top(U0) - .05), at(U0, f * w, H(U0)), at(U1, f * w, H(U1)), { uv: [[-U1 * f, 1], [-U0 * f, 1], [-U0 * f, 1.9], [-U1 * f, 1.9]] })
          B.quad(at(U0, f * (w + wall), H(U0)), at(U1, f * (w + wall), H(U1)), at(U1, f * w, H(U1)), at(U0, f * w, H(U0)), { skin: 0, uv: [[U0 * f, 2], [U1 * f, 2], [U1 * f, 2.3], [U0 * f, 2.3]] })
          const arch = u => Math.abs(u) < span ? spring + Math.sqrt(Math.max(0, 1 - (u / span) ** 2)) * (d.top(0) - .45 - spring) : low; const K = 3
          for (let k = 0; k < K; k++) { const p = U0 + (U1 - U0) * k / K, q = U0 + (U1 - U0) * (k + 1) / K; B.quad(at(p, f * (w + wall), arch(p)), at(q, f * (w + wall), arch(q)), at(q, f * (w + wall), H(q)), at(p, f * (w + wall), H(p)), { uv: [[p * f, arch(p)], [q * f, arch(q)], [q * f, H(q)], [p * f, H(p)]] }); if (f > 0 && (Math.abs(p) < span || Math.abs(q) < span)) B.quad(at(p, w + wall, arch(p)), at(p, -w - wall, arch(p)), at(q, -w - wall, arch(q)), at(q, w + wall, arch(q)), { dark: [.45, .45, .45, .45] }) }
        }
      }
    } else {
      for (const f of [-.7, .7]) B.beam(at(-a, f * w, d.y0 - .16), at(a, f * w, d.y1 - .16), .2, .28, { skin: 3 })
      const planks = Math.round(d.long / .24); for (let i = 0; i < planks; i++) { const u = -a + d.long * (i + .5) / planks, k = .85 + .3 * ((i * 7919) % 13) / 13; B.beam(at(u, -w - .1, d.top(u) - .035), at(u, w + .1, d.top(u) - .035), .21, .07, { skin: 3, tint: [k, k, k] }) }
      for (const f of [1, -1]) { for (const u of [-a + .3, -a / 3, a / 3, a - .3]) { const p = at(u, f * (w + .16), d.top(u) - .5); B.beam(p, [p[0], p[1] + 1.65, p[2]], .12, .12, { skin: 3 }) } for (const h of [.62, 1.08]) B.beam(at(-a + .1, f * (w + .1), d.top(-a) + h), at(a - .1, f * (w + .1), d.top(a) + h), .05, .13, { skin: 3 }) }
    }
  }
  const m = new Mesh(B.geometry(), material); m.castShadow = m.receiveShadow = true; return m
}

// gate stoops with a wooden gate swung back against the wall, and the shut gate on the village bridge
export function gateways(L, material) {
  const B = new Build(), rng = dice(17)
  const gate = (x, z, y, h, long) => { const d = [Math.sin(h), Math.cos(h)], P = (u, v) => [x + d[0] * u, y + v, z + d[1] * u]; for (const v of [.22, .45, .68, .9, 1.15]) B.beam(P(.08, v), P(long, v), .03, .085, { skin: 3, tint: [1.15, 1.12, 1.05] }); for (const u of [.08, long]) B.beam(P(u, .12), P(u, 1.26), .05, .09, { skin: 3, tint: [1.1, 1.08, 1] }); B.beam(P(.1, .25), P(long * .55, 1.12), .03, .08, { skin: 3 }); B.beam(P(long * .55, .22), P(long * .55, 1.15), .03, .08, { skin: 3 }) }
  for (const g of L.gates) {
    const d = [Math.sin(g.along), Math.cos(g.along)]
    for (const f of [1, -1]) { const x = g.x + d[0] * f * (g.half + .02), z = g.z + d[1] * f * (g.half + .02), y = L.plain(x, z); B.beam([x, y - .4, z], [x + (rng() - .5) * .08, y + 1.5 + rng() * .15, z + (rng() - .5) * .08], .34, .26, { skin: 1, tint: [.95, .95, .9] }) }
    if (g.leaf) gate(g.leaf.x, g.leaf.z, L.plain(g.leaf.x, g.leaf.z), g.leaf.h, g.leaf.long)
  }
  // hay bales, and the pillar on the moor
  for (const [x, z, h] of BALES) { const y = L.plain(x, z) + .6, d = [Math.sin(h) * .6, Math.cos(h) * .6], k = .9 + rng() * .25; B.round([[x - d[0], y, z - d[1]], [x, y + .01, z], [x + d[0], y, z + d[1]]], .66, 18, { skin: 3, hoop: true, tint: [2.0 * k, 1.7 * k, 1.05 * k], lumps: .012, seed: rng() * 9, end: [.82, .8, .72] }) }
  { const { x, z } = TRIG, y = L.plain(x, z), P = (k, v) => [[-k, -k], [k, -k], [k, k], [-k, k]].map(([a, b]) => [x + a, y + v, z + b]), a = P(.3, -.3), b = P(.2, 1.2); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad(a[j], a[i], b[i], b[j], { skin: 9, tint: [2.0, 2.35, 3.1], dark: [.75, .75, 1, 1] }) } B.quad(b[3], b[2], b[1], b[0], { skin: 9, tint: [1.9, 2.2, 2.9] }); for (let i = 0; i < 22; i++) { const q = i / 22 * 6.283, r = .5 + rng() * .5; B.beam([x + Math.sin(q) * r, y - .1, z + Math.cos(q) * r], [x + Math.sin(q) * r + .12, y + .16 + rng() * .16, z + Math.cos(q) * r + .1], .3 + rng() * .2, .28, { skin: 9, tint: [1.0, 1.1, 1.3] }) } }
  gate(144.9, 334, L.plain(147, 334) + .05, Math.PI / 2, 5.1)
  const m = new Mesh(B.geometry(), material); m.castShadow = m.receiveShadow = true; return m
}

// fingerposts, with the words drawn on one small picture
export function fingerposts(L, material) {
  const B = new Build(), all = L.posts.flatMap(p => p.arms), c = document.createElement('canvas'), H = 64; c.width = 512; c.height = H * all.length; const g = c.getContext('2d'); g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#23211c'; g.font = '600 40px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  all.forEach((a, i) => { g.fillStyle = `rgba(90,80,60,${.05 + (i % 3) * .03})`; for (let k = 0; k < 40; k++) g.fillRect((k * 97 + i * 31) % 512, i * H + (k * 53) % 64, 40 + k % 30, 1); g.fillStyle = '#23211c'; g.fillText(a[0], 246, i * H + H / 2 + 3, 430) })
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; const S = new Build(); let k = 0
  for (const p of L.posts) {
    const y = L.plain(p.x, p.z); B.beam([p.x, y - .4, p.z], [p.x, y + 2.55, p.z], .13, .13, { skin: 3, tint: [1.2, 1.15, 1.1] })
    p.arms.forEach(([, h], i) => {
      const d = [Math.sin(h), Math.cos(h)], n = [d[1], -d[0]], v = y + 2.42 - i * .215, a = .06, b = .98, tip = .14, hh = .092, th = .018, v0 = k / all.length, v1 = (k + 1) / all.length; k++
      const P = (u, s, w) => [p.x + d[0] * u + n[0] * s, v + w, p.z + d[1] * u + n[1] * s]
      for (const s of [1, -1]) { const L0 = s > 0 ? a : b, L1 = s > 0 ? b : a; S.quad(P(L1, s * th, -hh), P(L0, s * th, -hh), P(L0, s * th, hh), P(L1, s * th, hh), { uv: s > 0 ? [[.96, v1], [0, v1], [0, v0], [.96, v0]].map(([x, y]) => [1 - x, y]).map(([x, y]) => [x, y]) : [[0, v1], [.96, v1], [.96, v0], [0, v0]], tint: [1, 1, 1] }) }
      B.beam(P(a, 0, 0), P(b, 0, 0), th * 1.8, hh * 2, { skin: 9, tint: [2.6, 3, 3.9].map(q => q * .5) })
      S.quad(P(b, th, -hh), P(b + tip, 0, 0), P(b + tip, 0, 0), P(b, th, hh), { uv: [[.99, v1], [.99, v1], [.99, v0], [.99, v0]] }); S.quad(P(b + tip, 0, 0), P(b, -th, -hh), P(b, -th, hh), P(b + tip, 0, 0), { uv: [[.99, v1], [.99, v1], [.99, v0], [.99, v0]] })
    })
  }
  const a = new Mesh(B.geometry(), material), s = new Mesh(S.geometry(), new MeshStandardMaterial({ map: t, roughness: .8, side: DoubleSide })); a.castShadow = s.castShadow = a.receiveShadow = true; t.flipY = false; const G = new Group(); G.add(a, s); return G
}
