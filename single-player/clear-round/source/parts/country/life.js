// Sheep in the fields, rooks over the wood and swallows low over the grass.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial } from 'three'
import { FLOCKS, WOOD, dice } from './land.js'
import { FAR_FRAG, LAND_GLSL, dress } from './shade.js'

export async function makeLife(L, shared, base, quality) {
  const both = await fetch(base + 'sheep.json').then(r => r.json()), group = new Group(); group.name = 'life'
  const shapes = both.map(S => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(S.p.map(v => v / 1000)), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(S.n.map(v => v / 100)), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(S.c.map(v => v / 400)), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(S.k), 1)); g.setIndex(S.i); return g })
  const flocks = FLOCKS.slice(0, [5, 9, 9][quality]), rng = dice(19), sheep = []
  flocks.forEach(([x, z, n], f) => { for (let i = 0; i < n; i++) for (let t = 0; t < 30; t++) { const a = rng() * 6.28, d = 3 + rng() * 17, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (L.blocks(px, pz, .8) || L.surface(px, pz) !== 'grass') continue; const small = rng() < .3; sheep.push({ x: px, z: pz, y: L.ground(px, pz), h: rng() * 6.28, turn: 0, v: 0, step: rng(), nod: 1, f, wait: rng() * 9, size: small ? .72 + rng() * .1 : .95 + rng() * .14, wary: .8 + rng() * .5, want: 0, tint: .82 + rng() * .3 }); break } })
  // legs swing and the head goes down to graze, all done by the graphics card from four numbers a sheep: head, step, how much the legs swing, shade
  const MOVE = `attribute float part; attribute vec4 pose;
vec3 about(vec3 p, vec3 c, float a) { float s = sin(a), k = cos(a); p -= c; return vec3(p.x, p.y * k - p.z * s, p.y * s + p.z * k) + c; }
vec3 sheepy(vec3 p) { if (part > .5 && part < 1.5) { float f = smoothstep(.42, .62, p.z); return about(p, vec3(0., .84, .5), pose.x * f); } if (part > 1.5) { float leg = part - 2., ph = pose.y * 6.2832 + (leg < .5 || leg > 2.5 ? 0. : 3.1416); return about(p, vec3(0., .52, leg < 1.5 ? .36 : -.36), sin(ph) * pose.z) + vec3(0., max(0., cos(ph)) * pose.z * .16, 0.) * step(p.y, .3); } return p + vec3(0., abs(sin(pose.y * 6.2832)) * pose.z * .05, 0.); }`
  const wool = dress(new MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'country-sheep', shared, [
    ['#include <common>', `#include <common>\n${MOVE}\nvarying vec3 vPlace, vWool; varying float vShade;`], ['#include <begin_vertex>', 'vec3 transformed = sheepy(position); vPlace = (instanceMatrix * vec4(transformed, 1.)).xyz; vWool = position; vShade = pose.w;']
  ], [['#include <common>', `#include <common>${LAND_GLSL.split('uniform highp')[0]}\nvarying vec3 vWool; varying float vShade; uniform highp sampler2DArray reliefTex;`], ...FAR_FRAG, ['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vShade * (.84 + .32 * texture(reliefTex, vec3(vWool.xz * 2.7 + vWool.y * vec2(1.9, 2.3), 5.)).b);']])
  const woolShadow = dress(new MeshDepthMaterial(), 'country-sheep-shadow', {}, [['#include <common>', `#include <common>\n${MOVE}`], ['#include <begin_vertex>', 'vec3 transformed = sheepy(position);']])
  const herd = shapes.map((g, i) => { const f = new InstancedMesh(g, wool, sheep.length), p = new InstancedBufferAttribute(new Float32Array(sheep.length * 4), 4); p.setUsage(DynamicDrawUsage); g.setAttribute('pose', p); f.instanceMatrix.setUsage(DynamicDrawUsage); f.castShadow = !i; f.receiveShadow = true; f.frustumCulled = false; f.name = 'sheep'; f.customDepthMaterial = woolShadow; group.add(f); return { f, p, n: 0 } })

  // birds: a body and two wings that beat
  const bird = () => { const p = [], w = [], i = [], add = (q, k) => { p.push(...q); w.push(k) }; add([0, .02, .34], 0); add([.055, .0, .06], 0); add([-.055, .0, .06], 0); add([0, .06, .05], 0); add([0, -.05, .05], 0); add([.05, .01, -.36], 0); add([-.05, .01, -.36], 0); i.push(0, 1, 3, 0, 3, 2, 0, 4, 1, 0, 2, 4, 3, 1, 5, 3, 5, 6, 3, 6, 2, 4, 5, 1, 4, 6, 5, 4, 2, 6)
    for (const s of [1, -1]) { const k = p.length / 3; add([s * .03, .03, .16], 0); add([s * .03, .03, -.08], 0); add([s * .26, .03, .17], .5); add([s * .25, .03, -.09], .5); add([s * .52, .03, .04], 1); add([s * .46, .03, -.10], 1); i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5) }
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); b.setAttribute('wing', new BufferAttribute(new Float32Array(w), 1)); b.setIndex(i); b.computeVertexNormals(); return b }
  const ROOKS = [7, 12, 16][quality], SWIFT = [4, 7, 10][quality], bg = bird(), beat = new InstancedBufferAttribute(new Float32Array((ROOKS + SWIFT) * 2), 2); beat.setUsage(DynamicDrawUsage); bg.setAttribute('beat', beat)
  const feather = dress(new MeshStandardMaterial({ color: 0x0b0b0d, roughness: .55, side: DoubleSide }), 'country-birds', {}, [['#include <common>', '#include <common>\nattribute float wing; attribute vec2 beat;'], ['#include <begin_vertex>', 'vec3 transformed = position; transformed.y += wing * beat.x * .3 * (1. + wing * .4); transformed.x *= 1. - wing * abs(beat.x) * .16; transformed.z -= wing * wing * beat.y;']])
  const birds = new InstancedMesh(bg, feather, ROOKS + SWIFT); birds.instanceMatrix.setUsage(DynamicDrawUsage); birds.frustumCulled = false; birds.name = 'birds'; group.add(birds)
  const m = new Matrix4(), out = {}, wx = WOOD.reduce((a, p) => a + p[0], 0) / WOOD.length, wz = WOOD.reduce((a, p) => a + p[1], 0) / WOOD.length, seeds = Array.from({ length: ROOKS + SWIFT }, () => [rng() * 6.28, rng(), rng(), rng()])
  const fly = (i, t, x, z) => { const [a, b, c, d] = seeds[i]; if (i < ROOKS) { const w = t * (.10 + b * .05) + a, r = 26 + c * 42 + 12 * Math.sin(t * .13 + a), sway = Math.sin(t * .05) * 40; return [wx + sway + Math.sin(w) * r * 1.3, 0, wz - 20 + Math.cos(w * 1.13 + d) * r, 17 + b * 13 + 3 * Math.sin(t * .4 + a), 1] } const w = t * (.42 + b * .2) + a, r = 13 + c * 22; return [x + Math.sin(w) * r + 9 * Math.sin(w * 2.7 + d * 6), 0, z + Math.cos(w * .83 + d * 6) * r + 7 * Math.cos(w * 2.1), 1.5 + 4.5 * (.5 + .5 * Math.sin(w * 1.7 + d * 9)), .42] }
  let roostX = 0, roostZ = 0
  return { group, sheep, update(dt, time, camera, focus) {
    const e = camera.matrixWorld.elements, fx = focus?.x ?? e[12], fz = focus?.z ?? e[14]; dt = Math.min(dt, .05); herd[0].n = herd[1].n = 0
    for (let i = 0; i < sheep.length; i++) {
      const s = sheep[i], dx = s.x - fx, dz = s.z - fz, d2 = dx * dx + dz * dz, far = d2 > 150 * 150, F = flocks[s.f]
      if (!far) {
        const scared = d2 < (10 * s.wary) ** 2 || (s.v > .9 && d2 < (19 * s.wary) ** 2), aware = d2 < 26 * 26; let go = 0, aim = s.want
        if (scared) { const d = Math.sqrt(d2) || 1, bx = F[0] - s.x, bz = F[1] - s.z, b = Math.hypot(bx, bz) || 1, side = Math.sin(i * 2.4) * .5; aim = Math.atan2(dx / d + bx / b * .25 + dz / d * side, dz / d + bz / b * .25 - dx / d * side); go = 3.1 + (i % 5) * .22 }
        else { s.wait -= dt; if (s.wait < 0) { s.wait = 2.5 + rng() * 9; s.walk = rng() < .55 ? .35 : 0; const bx = F[0] - s.x, bz = F[1] - s.z; s.want = aim = Math.hypot(bx, bz) > 19 ? Math.atan2(bx, bz) : s.h + (rng() - .5) * 2.2 } go = aware ? 0 : s.walk || 0 }
        let t = aim - s.h; t = Math.atan2(Math.sin(t), Math.cos(t)); const swing = scared ? 5 : 1; if (go > 0) s.h += Math.max(-swing * dt, Math.min(swing * dt, t)); s.v += (go - s.v) * Math.min(1, dt * (scared ? 5 : 2))
        if (s.v > .02) { let x = s.x + Math.sin(s.h) * s.v * dt, z = s.z + Math.cos(s.h) * s.v * dt; if (L.blocks(x, z, .45, out)) { x = out.x; z = out.z; s.h += dt * 4 * (i & 1 ? 1 : -1); s.want = s.h } s.x = x; s.z = z; s.y = L.ground(x, z) }
        s.step = (s.step + s.v * dt * (s.v > 1 ? 1.05 : 1.5)) % 1; const down = scared || s.v > .9 ? -.05 : aware ? .05 : s.walk && s.v > .1 ? 1.0 : 1.12; s.nod += (down - s.nod) * Math.min(1, dt * 3)
      }
      const c = Math.cos(s.h) * s.size, q = Math.sin(s.h) * s.size, w = herd[d2 < 38 * 38 ? 0 : 1], a = w.f.instanceMatrix.array, k = w.n * 16; if (d2 > 420 * 420) continue; a[k] = c; a[k + 2] = -q; a[k + 5] = s.size; a[k + 8] = q; a[k + 10] = c; a[k + 12] = s.x; a[k + 13] = s.y; a[k + 14] = s.z; a[k + 15] = 1; w.p.setXYZW(w.n++, s.nod, s.step, Math.min(.62, s.v * .34), s.tint)
    }
    for (const w of herd) { w.f.count = w.n; w.f.visible = w.n > 0; w.f.instanceMatrix.needsUpdate = w.p.needsUpdate = true } roostX += (fx - roostX) * Math.min(1, dt * .3); roostZ += (fz - roostZ) * Math.min(1, dt * .3); if (Math.abs(roostX - fx) + Math.abs(roostZ - fz) > 120) { roostX = fx; roostZ = fz }
    const wild = Math.abs(fx) > 100 || Math.abs(fz) > 80
    for (let i = 0; i < ROOKS + SWIFT; i++) {
      const p = fly(i, time, roostX, roostZ), n = fly(i, time + .12, roostX, roostZ), dx = n[0] - p[0], dz = n[2] - p[2], h = Math.atan2(dx, dz), later = fly(i, time + .5, roostX, roostZ), h2 = Math.atan2(later[0] - n[0], later[2] - n[2]); let bank = Math.atan2(Math.sin(h2 - h), Math.cos(h2 - h)); bank = Math.max(-.9, Math.min(.9, bank * .9)); const c = Math.cos(h), s = Math.sin(h), cb = Math.cos(bank), sb = Math.sin(bank), k = p[4] * (i < ROOKS || wild ? 1 : 0), y = L.ground(p[0], p[2]) + p[3]
      m.set(c * cb * k, c * -sb * k, s * k, p[0], sb * k, cb * k, 0, y, -s * cb * k, s * sb * k, c * k, p[2], 0, 0, 0, 1); birds.setMatrixAt(i, m)
      const f = i < ROOKS ? Math.sin(time * 9 + seeds[i][0] * 9) * (Math.sin(time * .5 + seeds[i][0]) > .35 ? .15 : 1) : Math.sin(time * 26 + i) * (Math.sin(time * 1.3 + i * 2) > 0 ? .9 : .1); beat.setXY(i, f, i < ROOKS ? .02 : .34)
    }
    birds.instanceMatrix.needsUpdate = true; beat.needsUpdate = true
  } }
}
