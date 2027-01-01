// The beck and the river: ribbons that follow the water level down the dale, with ripples running along them.
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial } from 'three'
import { RIVER, noise } from './land.js'
import { FAR_FRAG, LAND_GLSL, dress } from './shade.js'

export function waterMaterial(shared, glsl = LAND_GLSL, name = 'country-water') {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .07, metalness: 0, transparent: true, depthWrite: false })
  dress(m, name, shared, [
    ['#include <common>', '#include <common>\nattribute vec4 flow; attribute float deep; varying vec4 vFlow; varying vec3 vPlace; varying float vDeep;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvPlace = transformed; vFlow = flow; vDeep = deep; transformed.y += clamp((distance(cameraPosition, transformed) - 40.) * .010, 0., 3.4); // the ground is coarser further off, so lift the water clear of it']
  ], [
    ['#include <common>', `#include <common>${glsl.split('uniform highp')[0]}
uniform highp sampler2DArray reliefTex; uniform sampler2D landMask; uniform float time; varying vec4 vFlow; varying float vDeep;`], ...FAR_FRAG,
    ['#include <map_fragment>', `float edge = -(texture2D(landMask, (vPlace.xz - LAND_O) / LAND_SIZE).b * 255. - 128.) / 10., quick = vFlow.w, big = vFlow.z;
  float run = time * mix(.75, .5, big) * (1. + quick * .6); vec2 st = vec2(vFlow.x, vFlow.y);
  vec3 a = texture(reliefTex, vec3(st * vec2(.42, .26) + vec2(.1, -run * .26), 0.)).rgb, b = texture(reliefTex, vec3(st.yx * vec2(.19, .5) + vec2(-run * .22, .3), 5.)).rgb, c2 = texture(reliefTex, vec3(st * vec2(1.3, .8) + vec2(0., -run * .95), 1.)).rgb;
  vec3 wide_ = texture(reliefTex, vec3(st.yx * vec2(.045, .11) + vec2(-run * .05, 0.), 1.)).rgb; vec2 rip = ((wide_.xy - .5) * 1.5 + (a.xy - .5) * 1.1 + (b.xy - .5) * .9 + (c2.xy - .5) * .8) * mix(.42, .22, big) * (1. + quick * 1.8);
  float deep = 1. - exp(-vDeep * 2.3), froth = smoothstep(.62, .86, c2.b * .6 + a.b * .4 + quick * .55 - .1) * smoothstep(.15, .6, quick);
  diffuseColor.rgb = mix(vec3(.07, .06, .032), vec3(.022, .024, .017), deep); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8), froth * .75);
  diffuseColor.a = mix(deep, 1., froth * .8) * smoothstep(-.35, .12, edge); if (big > .5) diffuseColor.a = max(diffuseColor.a, .95 * smoothstep(0., 2.5, edge));`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.06, .5, froth);'],
    ['#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(rip.x, 1., rip.y, 0.)).xyz), nonPerturbedNormal = normal;'],
    ['#include <normal_fragment_maps>', ''], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColor = vec3(.021);'],
    ['#include <opaque_fragment>', 'float sheen = clamp(dot(totalSpecular, vec3(.4)), 0., 1.); diffuseColor.a = min(1., diffuseColor.a + sheen * .8 * smoothstep(-.2, .2, edge));\n#include <opaque_fragment>']
  ]); return m
}
export function makeWater(L, shared) {
  const pos = [], flow = [], deep = [], idx = []
  const ribbon = (line, half, big) => {
    const K = big ? 5 : 7
    const n = line.length, base = pos.length / 3
    for (let i = 0; i < n; i++) {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, w = half(i), drop = Math.max(0, (line.level[Math.max(0, i - 2)] - line.level[Math.min(n - 1, i + 2)]) / (big ? 16 : 8))
      for (let k = 0; k <= K; k++) { const t = k / K * 2 - 1, x = line[i][0] + nx * t * w, z = line[i][1] + nz * t * w; pos.push(x, line.level[i], z); deep.push(Math.max(0, line.level[i] - L.plain(x, z))); flow.push(t * w, line[i][2], big ? 1 : 0, Math.min(1, drop * (big ? 6 : 9) + .1 * noise(i / 4, 2))) }
      if (i) for (let k = 0; k < K; k++) { const c = base + (i - 1) * (K + 1) + k, d = c + K + 1; idx.push(c, d, c + 1, c + 1, d, d + 1) }
    }
  }
  ribbon(L.beck, i => L.beck[i].wide + 1.5, false); ribbon(L.river, () => RIVER.half + 2.5, true)
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('flow', new BufferAttribute(new Float32Array(flow), 4)); g.setAttribute('deep', new BufferAttribute(new Float32Array(deep), 1)); g.setIndex(idx); g.computeBoundingSphere()
  const m = waterMaterial(shared)
  const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'water'; mesh.renderOrder = 5; mesh.frustumCulled = false; return mesh
}
