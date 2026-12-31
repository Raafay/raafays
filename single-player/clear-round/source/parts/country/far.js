// What lies beyond the land you can ride: fells in the haze, all the way round, and the picture of tree and wall shadows used further off.
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, NoColorSpace } from 'three'
import { BARNS, SIZE, VILLAGE, X0, Z0, ease, noise } from './land.js'

export function makeHills(L) {
  // rings of ground from the edge of the square outwards, 660 m to 9 km
  const cx = X0 + SIZE / 2, cz = Z0 + SIZE / 2, half = SIZE / 2, ROUND = 168, away = [], rings = [0, 18, 60, 130, 230, 360, 520, 720, 960, 1250, 1600, 2000, 2500, 3100, 3900, 4900, 6200, 8200], pos = [], col = [], idx = [], fold = (x, z, s) => 1 - Math.abs(noise(x / s, z / s))
  for (let r = 0; r < rings.length; r++) for (let i = 0; i <= ROUND; i++) {
    // start on the square itself, then turn into circles
    const a = i / ROUND * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), sq = half / Math.max(Math.abs(dx), Math.abs(dz)), out = sq + rings[r], x = cx + dx * out, z = cz + dz * out, ex = Math.min(X0 + SIZE - 3, Math.max(X0 + 3, x)), ez = Math.min(Z0 + SIZE - 3, Math.max(Z0 + 3, z)), edge = L.plain(ex, ez), d = rings[r]
    // the dale runs east and west: fells to the north and south, lower ground along the river
    const up = Math.abs(z + 60) / 1000, fell = (120 + 210 * noise(x / 2100 + 4, z / 1700 + 1) + 150 * fold(x + 900, z, 1500)) * ease(.7, 2.6, up + .25 * noise(x / 900, z / 900)) + 90 * ease(.6, 1.5, up) + 34 * noise(x / 420, z / 380) * ease(200, 900, d), flat = 14 + 60 * ease(900, 4200, Math.abs(x - 300)) * (.5 + .5 * noise(x / 1300, z / 1300))
    let h = Math.max(flat, fell); h = Math.round(h / 26) * 26 * .35 + h * .65 // limestone steps
    const y = edge + (h - edge) * ease(0, 620, d) - (r === 0 ? .4 : 0); pos.push(x, y, z); away.push(1)
    // green fields low down, rough grass, then moor
    const high = ease(110, 230, y + 40 * noise(x / 300, z / 300)), n = noise(x / 130, z / 110), f = .82 + .3 * noise(Math.floor(x / 150) * 3.3, Math.floor(z / 120) * 7.1), g = [.098 * f * 1.05, .135 * f, .034 * f], m = [.095 + .02 * n, .080 + .01 * n, .052]; for (let k = 0; k < 3; k++) col.push(g[k] + (m[k] - g[k]) * high)
    if (r && i) { const b = r * (ROUND + 1) + i, q = b - ROUND - 1; idx.push(q - 1, b - 1, b, q - 1, b, q) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals()
  // Fells beyond 1.5 km are folded in to stand at most 1.8 km from the middle, so the camera needn't see further than 2.6 km. They are shrunk to match
  // and `away` says how much further off they really are, for the haze and for the pattern of the fields
  { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - cx, z = p.getZ(i) - cz, d = Math.hypot(x, z); if (d < 1500) continue; const k = (1500 + (d - 1500) * .039) / d; away[i] = 1 / k; p.setXYZ(i, cx + x * k, 10 + (p.getY(i) - 10) * k, cz + z * k) } g.setAttribute('away', new BufferAttribute(new Float32Array(away), 1)) }
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  // field walls, woods and barns are drawn into the colour, by where on the ground each point is
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float away; varying vec3 vPlace;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPlace = vec3(${cx.toFixed(1)}, 10., ${cz.toFixed(1)}) + (position - vec3(${cx.toFixed(1)}, 10., ${cz.toFixed(1)})) * away;`).replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\nvAir *= away;\n#endif')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPlace;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bump(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 p = vPlace.xz + 30. * (vec2(bump(vPlace.xz / 190.), bump(vPlace.zx / 170. + 9.)) - .5); vec2 sz = vec2(150., 105.); float row = floor(p.y / sz.y); p.x += 70. * h21(vec2(row, 3.)); vec2 c = floor(p / sz), f = (fract(p / sz) - .5) * sz; float low = 1. - smoothstep(110., 190., vPlace.y + 50. * (bump(vPlace.xz / 260.) - .5)), w = max(fwidth(p.x), fwidth(p.y));
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.72, .9, .8), vec3(1.35, 1.15, .85), h21(c)), low * .8); float wall = max(smoothstep(1.4 + w, 1.4, sz.x * .5 - abs(f.x)), smoothstep(1.4 + w, 1.4, sz.y * .5 - abs(f.y))) * min(1., 2.6 / max(w, 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .088, .07), wall * low * .75);
    float woods = smoothstep(.60, .66, bump(vPlace.xz / 230. + 40.) * .75 + bump(vPlace.xz / 60.) * .25) * (1. - smoothstep(150., 230., vPlace.y)), dots = smoothstep(.62, .75, bump(vPlace.xz / 15.)) * step(.55, h21(c + 5.)) * low; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .052, .018) * (.7 + .6 * bump(vPlace.xz / 11.)), max(woods, dots * .8)); }`)
  }
  m.customProgramCacheKey = () => 'country-hills'; const mesh = new Mesh(g, m); mesh.name = 'fells'; mesh.frustumCulled = false; return mesh
}

// Shadows of every tree, wall and barn from above, for where the live shadows stop. Drawn again when the sun moves.
export function farShadows(L) {
  const P = 1536, c = document.createElement('canvas'); c.width = c.height = P; const g = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.flipY = false; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter
  const S = P / SIZE, X = x => (x - X0) * S, Z = z => (z - Z0) * S, shape = { oak: [6.3, 8, 4.6], ash: [3.9, 9.8, 5.6], thorn: [2.1, 2.8, 1.9], pine: [2.4, 6.5, 6.5] }
  const draw = dir => {
    const l = Math.hypot(dir.x, dir.z), sx = -dir.x / l, sz = -dir.z / l, long = l / Math.max(.12, dir.y), turn = Math.atan2(sz, sx); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, P, P); g.globalCompositeOperation = 'multiply'
    g.lineCap = 'butt'; for (const w of L.wallRuns) for (let i = 0; i < w.length - 1; i++) { const a = w[i], b = w[i + 1], h = (w.kind === 'wall' ? 1.35 : 1.5) * long; g.fillStyle = 'rgba(0,0,0,.92)'; g.beginPath(); g.moveTo(X(a[0]), Z(a[1])); g.lineTo(X(b[0]), Z(b[1])); g.lineTo(X(b[0] + sx * h), Z(b[1] + sz * h)); g.lineTo(X(a[0] + sx * h), Z(a[1] + sz * h)); g.fill() }
    g.filter = 'none'; for (const q of L.trees) { const [r, mid, tall] = shape[q.kind], s = q.size, d = mid * s * long, rx = Math.hypot(r, tall * long) * s; g.save(); g.translate(X(q.x + sx * d), Z(q.z + sz * d)); g.rotate(turn); g.scale(rx * S, r * s * S); const f = g.createRadialGradient(0, 0, .55, 0, 0, 1.06); f.addColorStop(0, 'rgba(0,0,0,.9)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1.06, 0, 6.3); g.fill(); g.restore(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = Math.max(1, q.trunk * 1.8 * S); g.beginPath(); g.moveTo(X(q.x), Z(q.z)); g.lineTo(X(q.x + sx * d), Z(q.z + sz * d)); g.stroke() }
    for (const b of BARNS) { const e = Math.cos(b.heading), k = Math.sin(b.heading), h = (b.h + b.w * .25) * long; g.fillStyle = 'rgba(0,0,0,.92)'; for (const f of [0, .35, .7, 1]) { g.beginPath(); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.lineTo(X(b.x + k * u * b.l / 2 + e * v * b.w / 2 + sx * h * f), Z(b.z + e * u * b.l / 2 - k * v * b.w / 2 + sz * h * f)); g.fill() } }
    t.needsUpdate = true
  }
  return { texture: t, draw }
}
