// Draws the big land and everything in the sky over it: lake, farm walls, standing stones, the islands, their castle, the rainbows, a
// waterfall and the clouds. What is where, and how high, is worked out in wide.js.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, SRGBColorSpace } from 'three'
import { N, dice, ease, noise } from './land.js'
import { Build } from './build.js'
import { LAND_GLSL, bytes, dress, heightTexture, landGlsl } from './shade.js'
import { makeSlopes, makeTerrain } from './terrain.js'
import { makeHills } from './far.js'
import { house } from './walls.js'
import { waterMaterial } from './water.js'
import { CASTLES, ISLANDS, LAKE, MID, PEAK, RING, WIDE, bows, fromCastle, islandDepth, islandTop, rim } from './wide.js'
const { min, max, abs, floor, hypot, sin, cos, atan2, PI } = Math, mix = (a, b, t) => a + (b - a) * t, LANDS = LAND_GLSL.split('uniform highp')[0], u = value => ({ value })

export async function makeAbove(L, W, shared, stone, quality, rest, grass) {
  const group = new Group(), { X0, Z0, STEP, SIZE } = WIDE; group.name = 'above'
  // ---- pictures of what grows where: red heather, green woodland floor, blue the tone of each field, alpha how long the grass is
  const cover = new Uint8Array(N * N * 4), M = 1057, CELL = SIZE / (M - 1), mask = new Uint8Array(M * M * 4).fill(255)
  { const wall = new Uint8Array(N * N), field = new Int32Array(N * N).fill(-1), tones = [], stack = [], rng = dice(77), cell = (x, z) => min(N - 1, max(0, Math.round((z - Z0) / STEP))) * N + min(N - 1, max(0, Math.round((x - X0) / STEP)))
    for (const w of W.wallRuns) for (const p of w) { wall[cell(p[0], p[1])] = 1; wall[cell(p[0] + 4, p[1])] = 1 }
    for (let s = 0; s < N * N; s++) if (field[s] < 0 && !wall[s]) { const id = tones.length; tones.push([rng(), rng()]); stack.push(s); field[s] = id; let n = 0; while (stack.length && n++ < 1100) { const k = stack.pop(), i = k % N; for (const [ok, q] of [[i > 0, k - 1], [i < N - 1, k + 1], [k >= N, k - N], [k < N * (N - 1), k + N]]) if (ok && field[q] < 0 && !wall[q]) { field[q] = id; stack.push(q) } } stack.length = 0 }
    for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const k = j * N + i, x = X0 + i * STEP, z = Z0 + j * STEP, h = W.H[k], t = tones[field[k]] || tones[field[max(0, k - 2)]] || [.5, .5], high = ease(84, 132, h + 14 * noise(x / 60, z / 55)), wood = W.forest(x, z) && h < 150 && !W.mine(x, z) && W.outside(x, z) > 4 ? .85 : 0
      cover[k * 4] = 255 * high * ease(330, 230, h); cover[k * 4 + 1] = 255 * wood * (1 - high * .6); cover[k * 4 + 2] = 255 * mix(t[0], .5 + .5 * noise(x / 90, z / 80), ease(60, 90, h)); cover[k * 4 + 3] = 255 * min(1, max(0, (t[1] > .7 && h < 60 ? .6 : .06) + .3 * noise(x / 40, z / 37) + .3 * high)) } if (j % 40 === 0) await rest() }
    for (let j = 0; j < M; j++) { const z = Z0 + j * CELL; for (let i = 0; i < M; i++) { const x = X0 + i * CELL, k = (j * M + i) * 4; if (z > 120 && z < 830 && !W.mine(x, z)) { const w = W.toWater(x, z); if (w < 12) mask[k + 2] = max(0, min(255, 128 + w * 10)) } } if (j % 24 === 0) await rest() }
  }
  const S2 = { ...shared, landH: u(heightTexture(W)), landMask: u(bytes(mask, M, M)), landCover: u(bytes(cover, N, N)), landSlope: u(bytes(makeSlopes(W, STEP, 52), N, N)), farShadow: u(shadows(W)) }; await rest()
  grass.spread(S2, WIDE); const ground = makeTerrain(W, S2, quality, WIDE), fells = makeHills({ plain: W.plain }, { x: MID.x, z: MID.z, half: SIZE / 2 }); group.add(ground, fells, lake(W, S2)); await rest()

  // ---- walls round the far fields, barns and the standing stones. Only those within reach are drawn
  const tiles = new Map(), BIG = 480, tile = (x, z) => { const k = floor((x - X0) / BIG) * 100 + floor((z - Z0) / BIG); if (!tiles.has(k)) tiles.set(k, new Build()); return tiles.get(k) }
  for (const w of W.wallRuns) for (let i = 0; i < w.length - 1; i++) { const [ax, az, s] = w[i], [bx, bz, e] = w[i + 1], l = hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, a = W.plain(ax, az), b = W.plain(bx, bz), P = (x, z, y, o, h) => [x + nx * o, y + h, z + nz * o], T = tile(ax, az), d = [.62, .62, 1, 1]
    T.quad(P(ax, az, a, -.34, -.5), P(bx, bz, b, -.34, -.5), P(bx, bz, b, -.16, 1.35), P(ax, az, a, -.16, 1.35), { uv: [[s, 0], [e, 0], [e, 1.9], [s, 1.9]], dark: d }); T.quad(P(bx, bz, b, .34, -.5), P(ax, az, a, .34, -.5), P(ax, az, a, .16, 1.35), P(bx, bz, b, .16, 1.35), { uv: [[40 - e, 0], [40 - s, 0], [40 - s, 1.9], [40 - e, 1.9]], dark: d }); T.quad(P(ax, az, a, -.16, 1.35), P(bx, bz, b, -.16, 1.35), P(bx, bz, b, .16, 1.35), P(ax, az, a, .16, 1.35), { uv: [[s, .6], [e, .6], [e, .9], [s, .9]] }) }
  const farms = [...tiles].map(([k, T]) => { const m = new Mesh(T.geometry(), stone); m.castShadow = m.receiveShadow = true; m.name = 'far walls'; group.add(m); return { m, x: m.geometry.boundingSphere.center.x, z: m.geometry.boundingSphere.center.z } })
  { const B = new Build(); for (const b of W.barns) house(B, { plain: W.plain }, b); for (const s of W.stones) { const t = [sin(s.a + 1.57), cos(s.a + 1.57)], y = s.y - .6; B.round([[s.x, y, s.z], [s.x + s.lean * 2, y + s.h * .5, s.z], [s.x + s.lean * 4, y + s.h * .85, s.z], [s.x + s.lean * 5, y + s.h + .5, s.z]], k => s.w * (.62 - .12 * k * k - (k === 1 ? .18 : 0)), 7, { skin: 1, tint: [.95, .95, .92], lumps: .16, seed: s.a * 7, end: [1, 1, 1] }) } const m = new Mesh(B.geometry(), stone); m.castShadow = m.receiveShadow = true; m.name = 'farms'; group.add(m) }
  await rest()

  const heaven = new Group(); heaven.name = 'sky islands'; group.add(heaven)
  heaven.add(islands(shared), ...castles(stone, W), rainbows(shared), waterfall(shared), flowers(shared)); await rest()
  const nest = dragonNest(stone, W); group.add(nest); const clouds = makeClouds(shared, quality); group.add(clouds.mesh); let light = null
  return {
    group, heaven,
    update(camera, sky) {
      const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14]; ground.pick(camera); for (const f of farms) f.m.visible = hypot(f.x - x, f.z - z) < 560 + y
      if (sky && sky !== light) { light = sky; clouds.light(sky) } clouds.update(x, y, z)
    }
  }
}

// Soft shadows of the trees on the big land, seen from above, for where there are no live ones
function shadows(W) {
  const P = 1024, c = document.createElement('canvas'); c.width = c.height = P; const g = c.getContext('2d'), S = P / WIDE.SIZE; g.fillStyle = '#fff'; g.fillRect(0, 0, P, P); g.fillStyle = 'rgba(0,0,0,.5)'
  for (const t of W.trees) if (!t.sky) { const r = (t.kind === 'pine' ? 3.4 : 5.6) * t.size; g.beginPath(); g.ellipse((t.x + 3.5 - WIDE.X0) * S, (t.z - 7 - WIDE.Z0) * S, r * 1.5 * S, r * S, -1.1, 0, 6.3); g.fill() }
  const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.flipY = false; return t
}

// ---- The lake and the river on its way in and out, as one sheet of small squares wherever there's water
function lake(W, S2) {
  const pos = [], flow = [], deep = [], idx = [], at = new Map(), G = 15, put = (i, j, x, z, l) => { const k = i * 4096 + j; if (at.has(k)) return at.get(k); const n = pos.length / 3; at.set(k, n); pos.push(x, l, z); flow.push(x, z, 1, .04 * noise(x / 30, z / 30)); deep.push(max(0, l - W.plain(x, z))); return n }
  for (let i = -115; i < 20; i++) for (let j = 8; j < 56; j++) { const x = i * G, z = j * G, c = W.lakeEdge(x + G / 2, z + G / 2); if (x > -470 || c > 1.1) continue; const a = put(i, j, x, z, LAKE.level), b = put(i + 1, j, x + G, z, LAKE.level), d = put(i, j + 1, x, z + G, LAKE.level), e = put(i + 1, j + 1, x + G, z + G, LAKE.level); idx.push(a, d, b, b, d, e) }
  for (const line of W.river) { let run = 0, last = null; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], l = hypot(bx - ax, bz - az), n = Math.round(l / 12); for (let k = 0; k <= n; k++) { const x = mix(ax, bx, k / n), z = mix(az, bz, k / n), lv = W.waterLevel(x, z); if (lv === null || (x < -360 && W.lakeEdge(x, z) < 1.02)) { last = null; continue } const nx = (bz - az) / l, nz = -(bx - ax) / l, base = pos.length / 3; for (let q = 0; q <= 4; q++) { const t = (q / 2 - 1) * 15; pos.push(x + nx * t, lv, z + nz * t); flow.push(t, run + k * 12, 1, .05); deep.push(max(0, lv - W.plain(x + nx * t, z + nz * t))) } if (last !== null) for (let q = 0; q < 4; q++) { const c = last + q, d = base + q; idx.push(c, d, c + 1, c + 1, d, d + 1) } last = base } run += l } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('flow', new BufferAttribute(new Float32Array(flow), 4)); g.setAttribute('deep', new BufferAttribute(new Float32Array(deep), 1)); g.setIndex(idx)
  const m = new Mesh(g, waterMaterial(S2, landGlsl(WIDE), 'country-lake')); m.receiveShadow = true; m.renderOrder = 5; m.frustumCulled = false; m.name = 'lake'; return m
}

// ---- The islands: grass on top, and rock hanging down underneath
function islands(shared) {
  const pos = [], idx = [], kind = []
  for (const o of ISLANDS) {
    const A = o.r > 80 ? 96 : 56, tops = [0, .2, .4, .6, .75, .88, .96, 1], downs = [1.005, .97, .9, .8, .66, .5, .33, .16, 0], base = pos.length / 3
    for (const [r, t] of [...tops.map(t => [0, t]), ...downs.map(t => [1, t])]) for (let i = 0; i <= A; i++) { const a = i / A * 2 * PI, w = rim(o, a), s = sin(a), c = cos(a); if (!r) { const x = o.x + s * w * t, z = o.z + c * w * t; pos.push(x, islandTop(o, x, z), z); kind.push(0) } else { const e = min(1, t), rough = 1 + .13 * noise(s * 5 + o.seed, c * 5 + e * 6) * (e < .99 ? 1 : 0), x = o.x + s * w * t * rough, z = o.z + c * w * t * rough, d = t > 1 ? .5 : islandDepth(o, e) * (1 + .32 * noise(s * 3.3 + e * 4, c * 3.3 + o.seed)); pos.push(x, islandTop(o, o.x + s * w, o.z + c * w) - d, z); kind.push(1) } }
    const R = tops.length + downs.length, K = A + 1; for (let r = 0; r < R - 1; r++) { if (r === tops.length - 1) continue; for (let i = 0; i < A; i++) { const a = base + r * K + i; idx.push(a, a + K, a + 1, a + 1, a + K, a + K + 1) } }
    { const a = base + (tops.length - 1) * K, b = a + K; for (let i = 0; i < A; i++) idx.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('rocky', new BufferAttribute(new Float32Array(kind), 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere()
  const m = dress(new MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 'sky-island', shared, [['#include <common>', '#include <common>\nattribute float rocky; varying vec3 vPlace; varying float vRocky;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position; vRocky = rocky;']], [
    ['#include <common>', `#include <common>\nuniform highp sampler2DArray groundTex, reliefTex; varying vec3 vPlace; varying float vRocky; vec3 iRel; float iRock;`],
    ['#include <map_fragment>', `{ vec3 g1 = normalize(cross(dFdx(vPlace), dFdy(vPlace))); vec3 k = g1 * g1; float n1 = texture(reliefTex, vec3(vPlace.xz * .021, 1.)).b, fine = texture(reliefTex, vec3(vPlace.xz * .33, 2.)).b; iRock = smoothstep(.25, .75, vRocky + (fine - .5) * .5);
      vec3 grass = mix(texture(groundTex, vec3(vPlace.xz / 2.3, 0.)).rgb, texture(groundTex, vec3(vPlace.zx / 7.1, 0.)).rgb, .45) * mix(vec3(1.05, 1.16, .82), vec3(1.5, 1.28, .8), n1) * 1.12;
      vec3 q = vPlace / 6.; vec3 rock = texture(groundTex, vec3(q.zy, 6.)).rgb * k.x + texture(groundTex, vec3(q.xy, 6.)).rgb * k.z + texture(groundTex, vec3(q.xz, 6.)).rgb * k.y; float bands = .5 + .5 * sin(vPlace.y * .7 + n1 * 7.); rock = mix(vec3(dot(rock, vec3(.33))), rock, .5) * mix(vec3(1.0, .86, .78), vec3(1.5, 1.34, 1.2), bands);
      iRel = mix(texture(reliefTex, vec3(vPlace.xz / 2.3, 0.)).rgb, texture(reliefTex, vec3(q.zy * k.x + q.xy * k.z + q.xz * k.y, 6.)).rgb, iRock); diffuseColor.rgb = mix(grass, rock, iRock); }`],
    ['#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(iRel.x - .5, 0., .5 - iRel.y, 0.)).xyz * mix(.5, 1.5, iRock));'],
    ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= 1. + .25 * iRock; // light coming up off the clouds']
  ])
  const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'islands'; return mesh
}

// ---- Castles: round towers with pointed roofs, walls with battlements, a gateway
function castles(stone, W) {
  return CASTLES.map((c, which) => {
    const B = new Build(), skin = which === 0 ? 6 : 1, pale = which === 0 ? [1, .96, 1] : [1.12, 1.1, 1.05], roof = which === 0 ? [[.75, .95, 2.1], [1.9, .9, 1.5], [.7, 1.5, 1.8]] : [[.95, .95, 1], [1.05, .9, .85]], gold = [3.2, 2.3, .7], P = (x, z, y) => { const [a, b] = fromCastle(c, x, z); return [a, c.y + y, b] }, rng = dice(91 + which)
    c.towers.forEach(([x, z, r, h], i) => {
      const s = r > 5 ? 20 : r > 3.4 ? 16 : 12, T = (y, k) => P(x, z, y); B.round([T(-7), T(0), T(h * .5), T(h - 1.2)], k => r * (k < .3 ? 1.06 : 1), s, { skin, tint: pale, cap: false, hoop: true }); B.round([T(h - 1.3), T(h - .5), T(h + .5)], k => r * (k === 0 ? 1 : 1.13), s, { skin, tint: pale.map(v => v * .92), cap: true, hoop: true, end: [1, 1, 1] })
      const tall = r * (which ? 1.5 : 2.15); if (!which || i !== 3) { B.round([T(h + .45), T(h + .45 + tall * .33), T(h + .45 + tall * .7), T(h + .45 + tall)], k => r * 1.2 * (1 - k) + .03, s, { skin: 2, tint: roof[i % roof.length], cap: false, hoop: true }); B.round([T(h + .3 + tall), T(h + 1.5 + tall)], .09, 5, { skin: 9, tint: gold, cap: false }) }
      else for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; if (rng() < .3) continue; const [ex, , ez] = P(x + sin(a) * r, z + cos(a) * r, 0); B.beam([ex, c.y + h + .3, ez], [ex, c.y + h + 1.3, ez], 1.1, .7, { skin, tint: pale }) }
      // flags on the tall ones, and windows, warm inside
      if (!which && (i === 4 || i < 2)) { const p = T(h + 1.5 + tall), q = roof[(i + 1) % 3]; B.beam(p, [p[0], p[1] + 2.4, p[2]], .07, .07, { skin: 9, tint: gold }); const y = p[1] + 2.3, f = [[p[0], y, p[2]], [p[0], y - 1.1, p[2]], [p[0] + 2.2, y - .6, p[2] + .35]]; B.quad(f[1], f[2], f[0], f[0], { skin: 9, tint: q.map(v => v * 1.6) }); B.quad(f[0], f[2], f[1], f[1], { skin: 9, tint: q.map(v => v * 1.6) }) }
      for (let y = 4; y < h - 2.5; y += 5.2) for (const a of [0, PI, PI / 2, -PI / 2]) { const e = (v, k, hh) => { const t = a + v * .42 / r; return P(x + sin(t) * (r + .05 * k), z + cos(t) * (r + .05 * k), hh) }, l = e(1, 1, y), g = e(-1, 1, y), top = e(0, 1, y + 2.1); B.quad(g, l, e(1, 1, y + 1.5), e(-1, 1, y + 1.5), { skin: 9, tint: which ? [.14, .13, .13] : [2.6, 1.9, .9] }); B.quad(e(-1, 1, y + 1.5), e(1, 1, y + 1.5), top, top, { skin: 9, tint: which ? [.14, .13, .13] : [2.6, 1.9, .9] }) }
    })
    const wall = (a, b, d, e, h, low = -7, thick = 1.7) => { const p = P(a, b, 0), q = P(d, e, 0), l = hypot(d - a, e - b), m = (low + h) / 2; B.beam([p[0], c.y + m, p[2]], [q[0], c.y + m, q[2]], thick, h - low, { skin, tint: pale }); for (let t = 1.1; t < l - .6; t += 2.1) { const f = t / l, x = mix(p[0], q[0], f), z = mix(p[2], q[2], f), g = .55 / l, x2 = mix(p[0], q[0], f + g * 2), z2 = mix(p[2], q[2], f + g * 2); for (const o of [-1, 1]) { const nx = (q[2] - p[2]) / l * o * (thick / 2 - .22), nz = -(q[0] - p[0]) / l * o * (thick / 2 - .22); if (which && rng() < .25) continue; B.beam([x + nx, c.y + h + .42, z + nz], [x2 + nx, c.y + h + .42, z2 + nz], .44, .84, { skin, tint: pale }) } } }
    for (const [a, b, d, e, h] of c.walls) wall(a, b, d, e, h); { const [a, b, d, e, h, open] = c.arch; wall(a, b, d, e, h, open, 2.2) }
    const mesh = new Mesh(B.geometry(), stone); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'castle'; return mesh })
}

// ---- Rainbows wide enough to ride over
function rainbows(shared) {
  const pos = [], uv = [], idx = []; for (const b of bows) { const n = Math.round(b.long / 2.5), base = pos.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, y = b.top(t); for (const v of [-1, 1]) { pos.push(b.ax + b.s * b.long * t + b.c * v * b.half, y, b.az + b.c * b.long * t - b.s * v * b.half); uv.push(v * .5 + .5, t * b.long) } } for (let i = 0; i < n; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere()
  const m = dress(new MeshStandardMaterial({ color: 0xffffff, roughness: .35, side: DoubleSide, transparent: true, emissive: 0xffffff }), 'sky-rainbow', shared, [['#include <common>', '#include <common>\nvarying vec2 vBow;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvBow = uv;']], [
    ['#include <common>', '#include <common>\nvarying vec2 vBow; uniform float time; vec3 bowHue(float h) { return clamp(abs(fract(h + vec3(0., .6667, .3333)) * 6. - 3.) - 1., 0., 1.); }'],
    ['#include <map_fragment>', 'vec3 bow = mix(vec3(1.), bowHue(clamp(vBow.x, .02, .98) * .8), .86); bow *= bow; float glint = .5 + .5 * sin(vBow.y * .55 - time * 2.2 + vBow.x * 2.); diffuseColor.rgb = bow * .8; diffuseColor.a = (.84 + .1 * glint) * smoothstep(0., .03, vBow.x) * smoothstep(1., .97, vBow.x);'],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance = bow * (.24 + .2 * glint);']
  ])
  const mesh = new Mesh(g, m); mesh.name = 'rainbows'; mesh.renderOrder = 6; mesh.receiveShadow = true; return mesh
}

// ---- A waterfall off the edge of the big island, turning to mist on the way down
function waterfall(shared) {
  const o = ISLANDS[0], a = -2.25, w = rim(o, a), s = sin(a), c = cos(a), pos = [], uv = [], idx = [], steps = [[.52, .12], [.7, .1], [.86, .12], [.96, .2], [1.0, .1]]
  const path = steps.map(([e, up]) => { const x = o.x + s * w * e, z = o.z + c * w * e; return [x, islandTop(o, x, z) + up, z, 2.1 + e] }); for (let i = 1; i <= 12; i++) { const t = i / 12; path.push([o.x + s * (w + .8 + 6 * t), o.y - 2 - 128 * t * t, o.z + c * (w + .8 + 6 * t), 3.1 + 6 * t]) }
  let run = 0; path.forEach((p, i) => { if (i) run += hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]); for (const v of [-1, 0, 1]) { pos.push(p[0] + c * v * p[3] + (v ? 0 : s * .35), p[1], p[2] - s * v * p[3] + (v ? 0 : c * .35)); uv.push(v, run, max(0, (i - 5) / 11)) } if (i) for (const k of [0, 1]) { const b = (i - 1) * 3 + k; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4) } })
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('fall', new BufferAttribute(new Float32Array(uv), 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere()
  const m = dress(new MeshStandardMaterial({ color: 0xffffff, roughness: .3, side: DoubleSide, transparent: true, depthWrite: false }), 'sky-fall', shared, [['#include <common>', '#include <common>\nattribute vec3 fall; varying vec3 vFall;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvFall = fall;']], [
    ['#include <common>', '#include <common>\nvarying vec3 vFall; uniform float time; uniform highp sampler2DArray reliefTex;'],
    ['#include <map_fragment>', `float run = vFall.y - time * mix(3., 15., smoothstep(0., .3, vFall.z)); float a1 = texture(reliefTex, vec3(vFall.x * .5, run * .035, 1.)).b, a2 = texture(reliefTex, vec3(vFall.x * 1.1 + .3, run * .09, 0.)).b, froth = smoothstep(.3, .75, a1 * .6 + a2 * .55);
      float over = step(.001, vFall.z); diffuseColor.rgb = mix(mix(vec3(.16, .38, .5), vec3(.55, .75, .85), froth), vec3(.86, .93, .98), over * .75); diffuseColor.a = mix(.86, .25 + .7 * froth, over) * smoothstep(1., .72, abs(vFall.x)) * smoothstep(1., .25, vFall.z);`]
  ])
  const mesh = new Mesh(g, m); mesh.name = 'waterfall'; mesh.renderOrder = 6; return mesh
}

// ---- Bright flowers on the islands
function flowers(shared) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#5b9a3c'; q.lineWidth = 3.5; q.beginPath(); q.moveTo(32, 64); q.quadraticCurveTo(29, 44, 32, 24); q.stroke(); q.fillStyle = '#5b9a3c'; q.beginPath(); q.ellipse(24, 48, 9, 3.4, .6, 0, 7); q.fill(); q.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; q.beginPath(); q.ellipse(32 + sin(a) * 9, 18 + cos(a) * 9, 7.5, 7.5, 0, 0, 7); q.fill() } q.fillStyle = '#ffd34d'; q.beginPath(); q.arc(32, 18, 5.5, 0, 7); q.fill()
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; const g = new InstancedBufferGeometry(), at = [], tint = [], rng = dice(1234), hues = [[1, .35, .6], [1, .75, .25], [.65, .45, 1], [.35, .65, 1], [1, 1, 1], [1, .45, .35]]
  g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0, 0, 0, -.5, 0, 0, .5, 0, 1, .5, 0, 1, -.5]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(24).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
  for (const o of ISLANDS) for (let n = 0; n < (o.r > 80 ? 620 : 150); n++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * .9, w = rim(o, a) * d, x = o.x + sin(a) * w, z = o.z + cos(a) * w; if (noise(x / 9, z / 9) < .05) continue; const k = CASTLES[0]; if (abs(x - k.x) < 23 && z > k.z - 20 && z < k.z + 22) continue; at.push(x, islandTop(o, x, z) - .03, z, (.5 + .5 * rng())); tint.push(...hues[floor((noise(x / 15, z / 15 + o.seed) * .5 + .5) * 5.99 * .7 + rng() * 1.79)]) }
  g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('tint', new InstancedBufferAttribute(new Float32Array(tint), 3)); g.instanceCount = at.length / 4
  const m = dress(new MeshStandardMaterial({ map: t, alphaTest: .5, side: DoubleSide, roughness: .9 }), 'sky-flowers', shared, [['#include <common>', '#include <common>\nattribute vec4 at; attribute vec3 tint; varying vec3 vTint; uniform float time;'], ['#include <begin_vertex>', 'vec3 transformed = position * at.w; transformed.x += sin(time * 1.7 + at.x) * .05 * position.y; transformed += at.xyz; vTint = tint; if (distance(cameraPosition, at.xyz) > 130.) transformed = vec3(0., -900., 0.);']], [['#include <common>', '#include <common>\nvarying vec3 vTint;'], ['#include <map_fragment>', '#include <map_fragment>\nfloat petal = step(.6, diffuseColor.b) * step(.6, diffuseColor.r); diffuseColor.rgb *= mix(vec3(1.), vTint, petal);'], ['#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), nonPerturbedNormal = normal;']])
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'flowers'; mesh.receiveShadow = true; return mesh
}

// ---- The hollow at the top of Dragon Mountain: a nest of branches with eggs in it
function dragonNest(stone, W) {
  const B = new Build(), rng = dice(8), y = PEAK.nest, at = (a, r, h) => [PEAK.x - 8 + sin(a) * r, y + h, PEAK.z - 8 + cos(a) * r]; for (let i = 0; i < 90; i++) { const a = rng() * 6.283, r = 6.2 + rng() * 2.4, h = rng() * 1.5, d = .55 + rng() * .5; B.round([at(a, r, h), at(a + d / 2, r * (.97 + rng() * .1), h + (rng() - .4) * .6), at(a + d, r * (.94 + rng() * .14), h + (rng() - .4) * .8)], k => .17 * (1 - .5 * k) + .05, 5, { skin: 4, tint: [1.1, .95, .8], cap: false }) }
  const eggs = [[.4, 1.9, [2.2, .55, .35]], [2.4, 2.1, [.5, 1.1, 2.2]], [4.5, 1.8, [.6, 1.7, .7]], [0, 0, [2.1, 1.6, .5]]]; for (const [a, r, t] of eggs) { const p = at(a, r, .1), k = []; for (let i = 0; i <= 10; i++) k.push([p[0], p[1] + 1.55 * (1 - cos(i / 10 * PI)) / 2, p[2]]); B.round(k, q => { const i = Math.round(q * 10) / 10 * PI; return max(.01, .56 * sin(i) * (1 + .16 * cos(i))) }, 16, { skin: 9, tint: t, cap: false, hoop: true }) }
  for (let i = 0; i < 26; i++) { const a = rng() * 6.283, r = PEAK.room - 6 + rng() * 9, x = PEAK.x + sin(a) * r, z = PEAK.z + cos(a) * r, h = W.plain(x, z), s = .8 + 2.6 * rng() ** 2; if (Math.cos(a - .85) > .5) continue; B.round([[x, h - .8, z], [x + .2, h + s * .5, z], [x + .5, h + s * 1.1, z + .3]], k => s * (.62 - .42 * k), 6, { skin: 1, tint: [.72, .7, .7], lumps: .3, seed: i, end: [1, 1, 1] }) }
  const m = new Mesh(B.geometry(), stone); m.castShadow = m.receiveShadow = true; m.name = 'nest'; return m
}

// ---- Clouds you can fly through. Each is a handful of soft round pictures that always face you, and that melt as you get close
function makeClouds(shared, quality) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), d = g.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) / S * 2 - 1, y = (j + .5) / S * 2 - 1, r = hypot(x, y), n = .5 * noise(i / 21, j / 21) + .3 * noise(i / 10 + 9, j / 10) + .2 * noise(i / 5, j / 5 + 4), a = ease(1, .25, r + n * .34) * ease(1, .86, r); d.data.set([255 * (.5 - y * .36 + n * .22), 255 * (.5 + .5 * n), 0, 255 * a], (j * S + i) * 4) } g.putImageData(d, 0, 0)
  const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.premultiplyAlpha = false
  const rng = dice(606), at = [], more = [], cloud = (x, y, z, w, n) => { for (let i = 0; i < n; i++) { const a = rng() * 6.283, r = w * .62 * rng(); const big = (1 - r / w) * (.5 + .6 * rng()); at.push(x + sin(a) * r * 1.7, y + (rng() - .4) * w * .26 + big * w * .22, z + cos(a) * r * 1.2, w * (.22 + .5 * big)); more.push(rng() * 6.283, rng()) } }
  for (const o of ISLANDS) for (let i = 0, n = o.r > 80 ? 9 : 4; i < n; i++) { const a = (i + rng() * .6) / n * 6.283; cloud(o.x + sin(a) * o.r * 1.12, o.y - 26 - 14 * rng(), o.z + cos(a) * o.r * 1.12, 46 + 24 * rng(), 6) } // a bank of cloud round the foot of each island
  for (let i = 0; i < [14, 22, 30][quality]; i++) { const a = rng() * 6.283, r = 260 + 1500 * Math.sqrt(rng()); cloud(MID.x + sin(a) * r, 165 + 130 * rng(), MID.z + cos(a) * r, 70 + 60 * rng(), 9) }
  for (let i = 0; i < 4; i++) cloud(PEAK.x + 190 * sin(i * 1.7), 225 + 20 * i, PEAK.z + 190 * cos(i * 1.7), 70, 8)
  const n = at.length / 4, b = new InstancedBufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); b.setIndex([0, 1, 2, 0, 2, 3]); const A = new InstancedBufferAttribute(new Float32Array(at), 4), K = new InstancedBufferAttribute(new Float32Array(more), 2); A.setUsage(35048); K.setUsage(35048); b.setAttribute('at', A); b.setAttribute('own', K); b.instanceCount = n
  const lit = u(new Color(1, 1, 1)), dark = u(new Color(.6, .65, .75)), m = dress(new MeshBasicMaterial({ transparent: true, depthWrite: false }), 'sky-clouds', { ...shared, cloudTex: u(t), lit, dark }, [['#include <common>', '#include <common>\nattribute vec4 at; attribute vec2 own; varying vec2 vPuff; varying float vSoft;'],
    ['#include <begin_vertex>', 'vec3 transformed = vec3(0.); float gone = distance(cameraPosition, at.xyz); vSoft = smoothstep(at.w * .35, at.w * 1.5, gone) * (.82 + .18 * own.y); vPuff = position.xy * .5 + .5;'], ['#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(at.xyz, 1.); mvPosition.xy += vec2(position.x * 1.25, position.y * .82) * at.w; gl_Position = projectionMatrix * mvPosition; if (vSoft < .01) gl_Position = vec4(2., 2., 2., 1.);']], [
    ['#include <common>', '#include <common>\nuniform sampler2D cloudTex; uniform vec3 lit, dark; varying vec2 vPuff; varying float vSoft;'], ['#include <map_fragment>', 'vec4 puff = texture2D(cloudTex, vec2(vPuff.x, 1. - vPuff.y)); diffuseColor.rgb = mix(dark, lit, clamp(puff.r * 1.25 - .05, 0., 1.)); diffuseColor.a = puff.a * vSoft * .78;']])
  const mesh = new Mesh(b, m); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.name = 'clouds'; const order = Array.from({ length: n }, (_, i) => i), a0 = A.array.slice(), k0 = K.array.slice(), dist = new Float32Array(n); let lx = 1e9, ly = 0, lz = 0
  return { mesh, light(s) { const k = s.level, q = s.sun, top = .5 + .5 * s.dir.y; lit.value.setRGB(k[0] * .62 + q[0] * .15 * top, k[1] * .62 + q[1] * .15 * top, k[2] * .62 + q[2] * .15 * top); dark.value.setRGB(k[0] * .62, k[1] * .62, k[2] * .64) },
    update(x, y, z) { if (hypot(x - lx, y - ly, z - lz) < 9) return; lx = x; ly = y; lz = z; for (let i = 0; i < n; i++) dist[i] = (a0[i * 4] - x) ** 2 + (a0[i * 4 + 1] - y) ** 2 + (a0[i * 4 + 2] - z) ** 2; order.sort((p, q) => dist[q] - dist[p]); order.forEach((o, i) => { for (let j = 0; j < 4; j++) A.array[i * 4 + j] = a0[o * 4 + j]; K.array[i * 2] = k0[o * 2]; K.array[i * 2 + 1] = k0[o * 2 + 1] }); A.needsUpdate = K.needsUpdate = true } } // furthest first
}
