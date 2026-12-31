// Loose stones: the upright cope stones along the tops of the walls close by, and boulders in and beside the beck.
import { BufferAttribute, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh } from 'three'
import { Build } from './build.js'
import { FORD, HUMP, PLANKS, dice, noise } from './land.js'

export function makeStones(L, material, copes, quality) {
  const group = new Group(), rng = dice(23)
  // one cope: a rough slab stood on edge across the wall
  const B = new Build(), side = [[-.2, -.03], [.2, -.03], [.215, .13], [.11, .245], [-.07, .262], [-.2, .15]], half = .078, at = (p, z, k) => [p[0] * k, p[1] * (.9 + k * .1), z], o = { skin: 0, tint: [1.12, 1.12, 1.08] }
  for (let i = 0; i < 6; i++) { const a = side[i], b = side[(i + 1) % 6]; if (i) B.quad(at(a, half, .95), at(a, -half, 1), at(b, -half, 1), at(b, half, .95), { ...o, uv: [[.9 + a[0], .3 + a[1]], [1.06 + a[0], .3 + a[1]], [1.06 + b[0], .3 + b[1]], [.9 + b[0], .3 + b[1]]] }) }
  for (const z of [half, -half]) { const k = z > 0 ? .95 : 1, q = z > 0 ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0], P = q.map(i => at(side[i], z, k)), U = q.map(i => [.35 + side[i][0], .75 + side[i][1]]); B.quad(P[0], P[1], P[2], P[3], { ...o, uv: [U[0], U[1], U[2], U[3]] }); B.quad(P[0], P[3], P[4], P[5], { ...o, uv: [U[0], U[3], U[4], U[5]] }) }
  // a boulder: a ball knocked about
  const rock = seed => { const g = new IcosahedronGeometry(1, 1), p = g.attributes.position, uv = new Float32Array(p.count * 2), c = new Uint8Array(p.count * 3).fill(120), s = new Uint8Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .28 * noise(x * 1.6 + seed, z * 1.6 + y * 1.3) + .12 * noise(x * 4 + seed, y * 4 - z * 3); p.setXYZ(i, x * k * 1.15, Math.max(-.4, y * k * .68), z * k * .9); uv[i * 2] = x * .5 + y * .2 + seed; uv[i * 2 + 1] = z * .5 + y * .3 } g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('color', new BufferAttribute(c, 3, true)); g.setAttribute('skin', new BufferAttribute(s, 2)); g.computeVertexNormals(); return g }
  const list = [] // x, y, z, turn, tilt, sx, sy, sz, which
  for (const c of copes) list.push([c[0], c[1], c[2], c[3] + Math.PI / 2 * 0 + (rng() - .5) * .3, (rng() - .5) * .24, .92 + rng() * .22, .78 + rng() * .5, .8 + rng() * .55, 0])
  for (const p of L.beck) { if (p[0] > 770) continue; for (let k = 0; k < 2; k++) if (rng() < .62) { const s = rng() < .5 ? -1 : 1, mid = rng() < .3, d = mid ? rng() * p.wide * .8 : p.wide * (.75 + rng() * .7), x = p[0] + s * d * .62 + rng(), z = p[1] + s * d * .78 + rng() - .5; if (Math.hypot(x - FORD.x, z - FORD.z) < 4.2 || Math.hypot(x - HUMP.x, z - HUMP.z) < 5 || Math.hypot(x - PLANKS.x, z - PLANKS.z) < 3) continue; const r = .14 + .42 * rng() ** 2.2; list.push([x, L.plain(x, z) + r * .12, z, rng() * 6, (rng() - .5) * .5, r * (1 + rng() * .5), r * (.8 + rng() * .5), r, 1 + (rng() < .5 ? 0 : 1)]) } }
  for (const r of L.rocks) list.push([r.x, r.y + r.r * .1, r.z, r.turn, 0, r.r * 1.15, r.r * .95, r.r, 1 + (r.turn > 3 ? 1 : 0)])
  // squares of 12 m, so only the ones near by are looked at
  const G = 12, cells = new Map(); list.forEach((s, i) => { const k = Math.floor(s[0] / G) * 8192 + Math.floor(s[2] / G); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i) })
  const REACH = [20, 30, 48][quality], MOST = [700, 1500, 3600][quality], near = [[B.geometry(), MOST], [rock(1.7), 260], [rock(8.3), 260]].map(([g, n], i) => { const m = new InstancedMesh(g, material, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = i > 0; m.name = i ? 'boulders' : 'copes'; group.add(m); return m })
  let lx = 1e9, lz = 1e9; const n = [0, 0, 0]
  return { group, update(x, z) {
    if ((x - lx) ** 2 + (z - lz) ** 2 < 9) return; lx = x; lz = z; n[0] = n[1] = n[2] = 0; const c = Math.ceil(REACH / G) + 1, i0 = Math.floor(x / G), j0 = Math.floor(z / G)
    for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const cell = cells.get(i * 8192 + j); if (!cell) continue; for (const q of cell) {
      const s = list[q], w = s[8], d = Math.hypot(s[0] - x, s[2] - z), R = w ? REACH * 2.4 : REACH; if (d > R || n[w] >= near[w].instanceMatrix.count) continue
      const shrink = Math.min(1, (R - d) / 5), a = near[w].instanceMatrix.array, k = n[w]++ * 16, cy = Math.cos(s[3]), sy = Math.sin(s[3]), ct = Math.cos(s[4]), st = Math.sin(s[4]), X = s[5], Y = s[6] * shrink, Z = s[7]
      // turned about the upright, then tipped along the wall
      a[k] = cy * X; a[k + 1] = 0; a[k + 2] = -sy * X; a[k + 3] = 0; a[k + 4] = sy * st * Y; a[k + 5] = ct * Y; a[k + 6] = cy * st * Y; a[k + 7] = 0; a[k + 8] = sy * ct * Z; a[k + 9] = -st * Z; a[k + 10] = cy * ct * Z; a[k + 11] = 0; a[k + 12] = s[0]; a[k + 13] = s[1]; a[k + 14] = s[2]; a[k + 15] = 1
    } }
    near.forEach((m, w) => { m.count = n[w]; m.visible = n[w] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[w] * 16); m.instanceMatrix.needsUpdate = true })
  } }
}
