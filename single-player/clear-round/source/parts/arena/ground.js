// The ground of the whole showground in one flat piece: sand in the ring, mown grass round it, trodden paths and the track out to the fields.
import * as T from 'three'
import { picture } from './build.js'

export const RING = { x: 50.3, z: 32.3, corner: 5 } // the sand: half its length, half its width, and how round its corners are
export const SPAN = { x: 95, z: 75 }
export const COLLECT = { x: 73, z: 25, w: 13, d: 9.5 } // the collecting ring: its middle, half its length and half its width

const TEX = 4 // cells of the plan to 2 m
const clamp = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v) }
const boxed = (x, z, w, d, r) => { const a = Math.abs(x) - w + r, b = Math.abs(z) - d + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r }
function noiseOf(seed) { // smooth random hills, -1..1
  const g = new Float32Array(4096); let s = seed; for (let i = 0; i < 4096; i++) { s = s * 16807 % 2147483647; g[i] = s / 1073741823.5 - 1 }
  return (x, z) => { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v), at = (i, j) => g[(i & 63) + (j & 63) * 64]; return (at(a, b) * (1 - k) + at(a + 1, b) * k) * (1 - l) + (at(a, b + 1) * (1 - k) + at(a + 1, b + 1) * k) * l }
}

// A plan of the ground seen from above, half a metre to a dot. red: damp, green: trodden, blue: open to the sky (dark under stands and lorries), alpha: track
// solid: [x1, z1, x2, z2, how dark] for everything that stands on the ground. paths: [[x, z], [x, z], half width, how worn]
function makePlan(solid, paths) {
  const w = SPAN.x * TEX, h = SPAN.z * TEX, px = new Uint8Array(w * h * 4), n1 = noiseOf(7), n2 = noiseOf(99)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + .5) / w * 2 * SPAN.x - SPAN.x, z = (j + .5) / h * 2 * SPAN.z - SPAN.z, k = (j * w + i) * 4, big = n1(x / 13, z / 13) * .6 + n1(x / 5 + 9, z / 5) * .3 + n2(x / 1.7, z / 1.7) * .16, e = boxed(x, z, RING.x, RING.z, RING.corner)
    // the tractor goes up and down in strips a little over three metres wide, harrowing and watering
    const lane = Math.floor((z + 40) / 3.3), strip = ((lane * 7919) % 5) / 5 - .4, dry = smooth(-6, 0, e) * .3; let damp = .52 + big * .42 + strip * .32 - dry, worn = 0, track = 0
    if (e < 0) worn = .3 + big * .25 + Math.exp(-(((e + 3) / 1.6) ** 2)) * .55
    for (const [a, b, r, much] of paths) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); worn = Math.max(worn, e > 0 ? much * smooth(r + 1.4, r - .8, d + big * 1.3) : 0) }
    const way = Math.abs(z - Math.sin(x * .09) * .35) - 3.1 + big * .7; if (x > 49) track = smooth(.7, -.5, way) * smooth(49, 51, x)
    px[k] = clamp(damp) * 255; px[k + 1] = clamp(worn) * 255; px[k + 2] = 255; px[k + 3] = track * 255
  }
  for (const [x1, z1, x2, z2, dark, soft = 1.2] of solid) { // shade that softens outwards
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, W = Math.abs(x2 - x1) / 2, D = Math.abs(z2 - z1) / 2, i0 = Math.max(0, Math.floor((cx - W - soft * 2 + SPAN.x) / 2 / SPAN.x * w)), i1 = Math.min(w - 1, Math.ceil((cx + W + soft * 2 + SPAN.x) / 2 / SPAN.x * w)), j0 = Math.max(0, Math.floor((cz - D - soft * 2 + SPAN.z) / 2 / SPAN.z * h)), j1 = Math.min(h - 1, Math.ceil((cz + D + soft * 2 + SPAN.z) / 2 / SPAN.z * h))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) / w * 2 * SPAN.x - SPAN.x, z = (j + .5) / h * 2 * SPAN.z - SPAN.z, k = (j * w + i) * 4 + 2; px[k] = Math.round(px[k] * (1 - dark * smooth(soft, -soft * .6, boxed(x - cx, z - cz, W, D, .2)))) }
  }
  const t = new T.DataTexture(px, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}

export async function makeGround({ renderer, base, quality, solid, paths }) {
  const o = { renderer, base, sharp: [2, 8, 16][quality], half: !quality }, [sand, sandN, grass] = await Promise.all([picture('sand.webp', { ...o, colour: true }), quality ? picture('sand_n.webp', o) : null, picture('grass.webp', { ...o, half: false, colour: true })]), plan = makePlan(solid, paths)
  const m = new T.MeshStandardMaterial({ roughness: 1 }), fine = quality > 0
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { sand: { value: sand }, sandN: { value: sandN }, grass: { value: grass }, plan: { value: plan } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWorld; uniform sampler2D sand, sandN, grass, plan;
float boxed(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }`)
      .replace('#include <map_fragment>', `
vec2 p = vWorld.xz; vec4 pl = texture2D(plan, p / vec2(${(SPAN.x * 2).toFixed(1)}, ${(SPAN.z * 2).toFixed(1)}) + .5);
const mat2 R2 = mat2(.7986, .6018, -.6018, .7986); vec2 p2 = R2 * p / 5.3 + .37;
float e = boxed(p, vec2(${RING.x.toFixed(1)}, ${RING.z.toFixed(1)}), ${RING.corner.toFixed(1)}), e2 = boxed(p - vec2(${COLLECT.x.toFixed(1)}, ${COLLECT.z.toFixed(1)}), vec2(${COLLECT.w.toFixed(1)}, ${COLLECT.d.toFixed(1)}), 3.), nearest = min(e, e2);
// only look up the pictures that show here: grass is no use in the middle of the ring, nor sand out on the grass
vec3 g1 = vec3(.1, .15, .03), g2 = g1; if (nearest > -1.2) { g1 = texture2D(grass, p / 3.).rgb; g2 = texture2D(grass, p2 * .62).rgb; }
vec3 s1 = vec3(.3, .24, .16); vec2 sl = vec2(0.); float deep = .5;
if (nearest < 1.2 || pl.a > .02) {
  s1 = texture2D(sand, p / 4.).rgb; ${fine ? `vec3 n1 = texture2D(sandN, p / 4.).xyz, s2 = texture2D(sand, p2).rgb, n2 = texture2D(sandN, p2).xyz; float w2 = smoothstep(.36, .5, pl.g + (n2.z - n1.z) * .5);
  s1 = mix(s1, s2, w2); sl = mix(vec2(n1.x * 2. - 1., 1. - n1.y * 2.), vec2(n2.x * 2. - 1., 1. - n2.y * 2.) * R2, w2); deep = mix(n1.z, n2.z, w2);` : ''}
}
float lum = dot(g1, vec3(.3, .6, .1)) * 7.; // tall and short in the grass, so edges are ragged like the real thing
float rag = (lum - .8) * .22 + (pl.g - .3) * .3, onSand = max(smoothstep(.1, -.06, e + rag), smoothstep(.18, -.1, e2 + rag * 1.6)), onTrack = smoothstep(.35, .62, pl.a + (deep - .5) * .25 - rag * .3) * (1. - onSand);
float damp = pl.r; vec3 sandC = s1 * mix(1.16, .6, smoothstep(.12, .92, damp + (.5 - deep) * .22)) * mix(vec3(1.03, 1., .95), vec3(.97, 1., 1.05), damp);
vec3 toEye = normalize(cameraPosition - vWorld); float lane = sin(p.y * 1.2083), bend = smoothstep(-.12, .12, lane) * 2. - 1.; // mown up and down: strips lean towards you or away
vec3 turf = mix(g1, g2, .45) * (1. + bend * (.03 + .075 * toEye.x)) * (.9 + .24 * pl.r); float worn = pl.g * (1. - onSand); turf = mix(turf, vec3(.2, .165, .088) * (.55 + lum * .5), smoothstep(.3, 1.05, worn + (.75 - lum) * .3) * .85);
vec3 stone = mix(vec3(.24, .205, .15), s1 * vec3(.74, .76, .78), .55) * (.82 + .36 * deep);
diffuseColor.rgb = mix(mix(turf, stone, onTrack), sandC, onSand) * mix(.34, 1., pl.b);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.96, mix(.97, .74, damp * damp), onSand);')
      .replace('#include <normal_fragment_maps>', fine ? 'normal = normalize((viewMatrix * vec4(normalize(vec3(sl.x * max(onSand, onTrack * .6) * .66, 1., sl.y * max(onSand, onTrack * .6) * .66)), 0.)).xyz);' : '')
  }
  m.customProgramCacheKey = () => 'ground' + quality; const mesh = new T.Mesh(new T.PlaneGeometry(SPAN.x * 2, SPAN.z * 2, 10, 8).rotateX(-Math.PI / 2), m); mesh.receiveShadow = true; mesh.name = 'ground'
  return { mesh, plan, dispose() { mesh.geometry.dispose(); m.dispose(); for (const t of [sand, sandN, grass, plan]) t?.dispose() } }
}
