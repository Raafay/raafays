// Trees and hedges. Close to, real branches with clumps of leaves. A little further off, fewer and bigger clumps. Beyond that, one flat picture
// per tree, taken of the real thing when the game loads, that still catches the light properly. They fade from one to the next.
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, NoToneMapping, OneFactor, OrthographicCamera, Quaternion, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, ZeroFactor } from 'three'
import { dice, noise } from './land.js'
import { FAR_FRAG, LAND_GLSL, dress, picture } from './shade.js'

const LANDS = LAND_GLSL.split('uniform highp')[0], CELL = [[0, 0], [1, 0], [0, 1], [1, 1]] // where each kind sits in leaves.webp: oak, ash, thorn, spruce
class Leafy { // collects corners. bits: 0 bark or 1 leaf, shade, how much it sways, its own beat
  constructor() { this.p = []; this.n = []; this.uv = []; this.b = []; this.i = [] }
  get size() { return this.p.length / 3 }
  card(c, face, size, kind, shade, sway, rng, up = null, bend = .7, tall = 1) {
    // face: which way it looks. Turned about that by chance, unless `up` says which way is up
    const l = Math.hypot(...face) || 1, f = face.map(v => v / l); let a = up || [rng() - .5, rng() - .5, rng() - .5]; const d = a[0] * f[0] + a[1] * f[1] + a[2] * f[2]; a = a.map((v, i) => v - f[i] * d); const m = Math.hypot(...a) || 1; a = a.map(v => v / m)
    const r = [a[1] * f[2] - a[2] * f[1], a[2] * f[0] - a[0] * f[2], a[0] * f[1] - a[1] * f[0]], k = this.size, [cx, cy] = CELL[kind], beat = rng()
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = [0, 1, 2].map(i => c[i] + (r[i] * x + a[i] * y * tall) * size / 2 - f[i] * size * .1); this.p.push(...q)
      const n = [0, 1, 2].map(i => f[i] * (1 - bend * .3) + (r[i] * x + a[i] * y) * bend * .55); const w = Math.hypot(...n); this.n.push(n[0] / w, n[1] / w, n[2] / w)
      this.uv.push((cx + .5 + x * .5) / 2, (cy + .5 - y * .5) / 2); this.b.push(1, shade, sway, beat)
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  limb(pts, sides, wholeUv) { // pts: [x, y, z, radius]
    const k = this.size; let run = 0
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, f = d.map(v => v / l); let s = Math.abs(f[1]) > .9 ? [1, 0, 0] : [f[2], 0, -f[0]]; const e = s[0] * f[0] + s[1] * f[1] + s[2] * f[2]; s = s.map((v, j) => v - f[j] * e); const m = Math.hypot(...s) || 1; s = s.map(v => v / m); const u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]]
      if (i) run += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2])
      for (let j = 0; j <= sides; j++) { const t = j / sides * 6.28318, c = Math.cos(t), q = Math.sin(t), n = [s[0] * c + u[0] * q, s[1] * c + u[1] * q, s[2] * c + u[2] * q], w = p[3] * (1 + (p[3] > .12 ? .08 * Math.sin(t * 3 + run) + .05 * Math.sin(t * 5 - run * 2) : 0)); this.p.push(p[0] + n[0] * w, p[1] + n[1] * w, p[2] + n[2] * w); this.n.push(...n); wholeUv ? this.uv.push(.25, .25) : this.uv.push(j / sides * Math.max(1, Math.round(pts[0][3] * 6.28 / 1.1)) * 1.1, run); this.b.push(0, Math.min(1, .75 + run * .1), Math.min(1, Math.max(0, p[1] - 2) / 16), 0) }
    })
    const W = sides + 1; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < sides; j++) { const a = k + i * W + j; this.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) }
  }
  geometry(g = new BufferGeometry()) {
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Int8Array(this.n.map(v => Math.round(v * 127))), 3, true)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('bits', new BufferAttribute(new Uint8Array(this.b.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255))), 4, true)); g.setIndex(this.i); g.computeBoundingSphere(); return g
  }
}

const SWAY = /* glsl */`
uniform float time; uniform vec2 wind; attribute vec4 bits;
vec3 blown(vec3 at, vec3 root, float much, float beat) { // the whole tree leans and springs, twigs shiver on their own
  float gust = .6 + .4 * sin(time * .37 + root.x * .021 + root.z * .017), t = time * 1.25 + root.x * .35 + root.z * .27;
  float lean = (sin(t) * .5 + sin(t * 2.3 + 1.) * .25 + .55) * gust * much * much * .34; vec3 o = vec3(wind.x, 0., wind.y) * lean;
  float s = time * (3.1 + beat * 2.2) + beat * 40.; o += vec3(sin(s), sin(s * 1.31 + 2.) * .8, cos(s * .87)) * .035 * gust * bits.x; return at + o;
}`
const PLACE = `vec3 root = vec3(0.); 
#ifdef USE_INSTANCING
  root = instanceMatrix[3].xyz; vec3 world = (instanceMatrix * vec4(transformed, 1.)).xyz;
#else
  vec3 world = transformed;
#endif
  world = blown(world, root, bits.z, bits.w);`
// soft leaf edges use the alpha channel to say how much of a pixel is covered. This keeps that from making the canvas itself see-through
export const SOFT = { alphaToCoverage: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }
const DITHER = 'float patchwork(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1, 0), vec2(12.99, 78.23)), dot(i + vec2(0, 1), vec2(12.99, 78.23)), dot(i + 1., vec2(12.99, 78.23)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y) - .5; }\nfloat dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }'
const LEAF_LIGHT = `#include <lights_fragment_begin>
  if (leaf > .5) { float through = pow(saturate(dot(-geometryViewDir, directLight.direction)), 2.6), round_ = saturate(.55 - .6 * dot(normal, directLight.direction));
    reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.2, 1.2, .45) * (through * 1.4 * thin + round_ * .45) * (.35 + .65 * shade); }`
const leafSample = `float leaf = step(.5, vBits.x), shade = vBits.y; vec4 leafy; vec3 rough3 = vec3(.5, .5, .5);
  if (leaf > .5) { leafy = texture2D(leafTex, vLeafUv); vec2 px = fwidth(vLeafUv) * 1024.; leafy.a *= 1. + .22 * max(0., log2(max(px.x, px.y))); }
  else { leafy = vec4(texture(stoneTex, vec3(vLeafUv.x / 1.1, -vLeafUv.y / 1.3, 4.)).rgb, 1.); rough3 = texture(stoneRelief, vec3(vLeafUv.x / 1.1, -vLeafUv.y / 1.3, 4.)).rgb; }`

export function treeMaterial(shared, name, bands) {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .78, side: DoubleSide, alphaTest: .42, ...SOFT })
  return dress(m, 'country-tree-' + name, { ...shared, ...bands }, [
    ['#include <common>', `#include <common>${SWAY}\nvarying vec4 vBits; varying vec2 vLeafUv; varying vec3 vPlace; varying vec2 vMood; uniform vec4 band; uniform vec3 sunDir;`],
    ['#include <project_vertex>', `${PLACE} vPlace = world; vBits = bits; vLeafUv = uv; { float d = distance(cameraPosition.xz, root.xz); vMood = vec2(fract(root.x * .713 + root.z * .377), band.w > 0. ? smoothstep(band.x, band.y, d) * (1. - smoothstep(band.z, band.w, d)) : 1.); }
  vec4 mvPosition = viewMatrix * vec4(world, 1.); gl_Position = projectionMatrix * mvPosition;`],
    ['#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(world + sunDir * bits.x * 1.3, 1.);\n#endif']
  ], [
    ['#include <common>', `#include <common>${LANDS}
uniform sampler2D leafTex; uniform highp sampler2DArray stoneTex, stoneRelief; varying vec4 vBits; varying vec2 vLeafUv; varying vec2 vMood; ${DITHER}`], ...FAR_FRAG,
    ['#include <map_fragment>', `if (vMood.y < .999 && dither() >= vMood.y) discard; ${leafSample}
  diffuseColor = leafy; if (leaf > .5) { vec3 flat_ = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.1, .4, abs(dot(flat_, normalize(vViewPosition)))) * smoothstep(.6, 2.6, length(vViewPosition)); } // side on, or right in your face, they melt away
   if (leaf > .5) diffuseColor.rgb = vPlace.y > 195. ? dot(diffuseColor.rgb, vec3(.9, 1.5, .6)) * (vMood.x < .6 ? vec3(2.7, 1.25, 1.9) : vec3(1.9, 1.5, 2.9)) : diffuseColor.rgb * mix(vec3(.86, .94, .9), vec3(1.2, 1.06, .82), vMood.x); // blossom, on the islands in the sky
   diffuseColor.rgb *= mix(.3, 1., shade);`],
    ['#include <normal_fragment_begin>', `float faceDirection = gl_FrontFacing ? 1. : -1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;
  float thin = 1.; if (leaf > .5) { vec2 q = vLeafUv * 46. + vBits.w * 9.; thin = clamp(1. + 2.2 * patchwork(q * .55 + 31.), .15, 2.1); float e = patchwork(q), f = patchwork(q + 17.3); normal = normalize(normal + vec3(e, f, e * -.7 + f * .7) * .8); } // every leaf looks its own way`],
    ['#include <normal_fragment_maps>', `if (leaf < .5) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vLeafUv), st1 = dFdy(vLeafUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float d = max(dot(T, T), dot(B, B)), s = d == 0. ? 0. : inversesqrt(d); vec2 k = (rough3.xy * 2. - 1.) * 1.3; normal = normalize(T * s * k.x + B * s * k.y + normal); }`],
    ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (leaf > .5) material.specularF90 = .22;'], ['#include <lights_fragment_begin>', LEAF_LIGHT]
  ])
}
function shadowMaterial(shared) { // the same leaves and the same wind, drawn into the shadow map
  const m = new MeshDepthMaterial({ side: DoubleSide }); return dress(m, 'country-tree-shadow', shared, [
    ['#include <common>', `#include <common>${SWAY}\nvarying vec2 vLeafUv;`], ['#include <project_vertex>', `${PLACE} vLeafUv = uv; vec4 mvPosition = viewMatrix * vec4(world, 1.); gl_Position = projectionMatrix * mvPosition;`]
  ], [['#include <common>', '#include <common>\nuniform sampler2D leafTex; varying vec2 vLeafUv;'], ['#include <map_fragment>', 'if (texture2D(leafTex, vLeafUv).a < .45) discard;']])
}

export async function makeTrees(L, shared, renderer, base, quality) {
  const [bin, leafTex] = await Promise.all([fetch(base + 'trees.bin').then(r => r.arrayBuffer()), picture(base + 'leaves.webp', true, renderer)])
  shared.leafTex = { value: leafTex }; shared.wind = { value: [.55, -.83] }
  const D = new Int16Array(bin), group = new Group(); group.name = 'trees'; let q = 0
  const kinds = [], total = D[q++]
  for (let t = 0; t < total; t++) {
    const kind = D[q++], tall = D[q++] / 100, wide = D[q++] / 100, looks = []
    for (let l = 0; l < 2; l++) {
      const near = new Leafy(), cast = l ? new Leafy() : null, rng = dice(t * 7 + l), limbs = D[q++]
      for (let b = 0; b < limbs; b++) { const n = D[q++], pts = []; for (let i = 0; i < n; i++) { pts.push([D[q] / 100, D[q + 1] / 100, D[q + 2] / 100, D[q + 3] / 1000]); q += 4 } const s = l ? 5 : pts[0][3] > .16 ? 9 : pts[0][3] > .06 ? 6 : 4; near.limb(pts, s, false); cast?.limb(pts, 5, true) }
      const clumps = D[q++]; for (let c = 0; c < clumps; c++) {
        const at = [D[q] / 100, D[q + 1] / 100, D[q + 2] / 100], n = [D[q + 3] / 1000, D[q + 4] / 1000, D[q + 5] / 1000], size = D[q + 6] / 100, shade = D[q + 7] / 1000; q += 8
        const sway = Math.min(1, at[1] / 17), f = [n[0] + (rng() - .5) * .9, n[1] + (rng() - .5) * .9 + .1, n[2] + (rng() - .5) * .9]; near.card(at, f, size, kind, shade, sway, rng); cast?.card(at, f, size, kind, 1, sway, rng)
        if (!l && c % 2) near.card(at, [f[2] + n[0] * .5, f[1] * .4 + n[1] * .4, -f[0] + n[2] * .5], size * .95, kind, shade * .9, sway, rng)
      }
      looks.push(near.geometry()); if (cast) looks.push(cast.geometry())
    }
    kinds.push({ kind, tall, wide, looks })
  }
  { // spruces for the plantations: tiers of drooping boughs
    const tree = (rng, thin) => { const T = new Leafy(), C = new Leafy(); for (const X of [T, C]) X.limb([[0, 0, 0, .24], [0, 5, 0, .17], [0, 15.5, 0, .03]], 6, X === C); for (let y = 1.4; y < 15.6; y += thin ? 1.25 : .82) { const r = 3.3 * (1 - y / 16.2) ** .8 + .25, n = Math.max(4, Math.round((thin ? 5 : 7) * (1 - y / 22))), o = rng() * 6; for (let i = 0; i < n; i++) { const a = o + i / n * 6.283 + rng() * .3, d = [Math.sin(a), -.32 - rng() * .16, Math.cos(a)], l = r * (.85 + .3 * rng()), c = [d[0] * l * .5, y + d[1] * l * .5, d[2] * l * .5], s = .45 + .55 * Math.min(1, r / 3), w = (thin ? 1.25 : 1); for (const X of [T, C]) { X.card(c, [d[0] * .35, 1, d[2] * .35], l * 1.15 * w, 3, s, y / 17, rng, d, .4); if (!thin) X.card(c, [d[2], .25, -d[0]], l * 1.1, 3, s * .85, y / 17, rng, d, .4) } } } return [T, C] }
    const [a] = tree(dice(3), false), [b, c] = tree(dice(3), true); kinds.push({ kind: 3, tall: 16.4, wide: 3.7, looks: [a.geometry(), b.geometry(), c.geometry()] })
  }
  // which picture each tree uses
  const pick = { oak: [0, 1], ash: [2, 3], thorn: [4, 5], pine: [6, 6] }, trees = L.trees.map((t, i) => ({ ...t, look: pick[t.kind][i & 1] })), NEAR = [15, 25, 42][quality], MID = [50, 80, 122][quality], CAST = [24, 44, 60][quality], F = .04
  const bandNear = { band: { value: new Vector4(-2, -1, NEAR * (1 - F), NEAR * (1 + F)) } }, bandMid = { band: { value: new Vector4(NEAR * (1 - F), NEAR * (1 + F), MID * (1 - F), MID * (1 + F)) } }
  const mNear = treeMaterial(shared, 'near', bandNear), mMid = treeMaterial(shared, 'mid', bandMid), mShadow = shadowMaterial(shared), mats = new Float32Array(trees.length * 16), M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0)
  trees.forEach((t, i) => { M.compose(new Vector3(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.turn), new Vector3(t.size, t.size * (.93 + .14 * ((i * 37 % 100) / 100)), t.size)).toArray(mats, i * 16) })
  const sets = kinds.map((k, n) => { const make = (g, m, most, cast) => { const o = new InstancedMesh(g, m, most); o.instanceMatrix.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.receiveShadow = !cast; o.castShadow = !!cast; group.add(o); return o }
    const near = make(k.looks[0], mNear, 70), mid = make(k.looks[1], mMid, 190), cast = make(k.looks[2], mMid, 80, true); cast.customDepthMaterial = mShadow
    cast.layers.set(1); return { near, mid, cast, a: 0, b: 0, c: 0 } })

  // ---- Take the far pictures: four sides of each tree, colour and facing
  const W = 256, across = 8, down = 4, opts = { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false }, colour = new WebGLRenderTarget(W * across, W * down, opts), facing = new WebGLRenderTarget(W * across, W * down, opts), spans = kinds.map(k => Math.max(k.tall, k.wide * 2) * 1.05)
  {
    const s = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, .1, 200), old = [renderer.getRenderTarget(), renderer.toneMapping, renderer.getClearColor(new Color()), renderer.getClearAlpha(), renderer.autoClear, renderer.shadowMap.enabled]
    const vs = 'attribute vec4 bits; varying vec4 vBits; varying vec2 vLeafUv; varying vec3 vN; void main() { vBits = bits; vLeafUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', head = 'uniform sampler2D leafTex; uniform highp sampler2DArray stoneTex, stoneRelief; varying vec4 vBits; varying vec2 vLeafUv; varying vec3 vN;'
    const make = out => new ShaderMaterial({ uniforms: shared, vertexShader: vs, fragmentShader: `${head} void main() { ${leafSample} if (leafy.a < .42) discard; ${out} }`, side: DoubleSide, fog: false })
    const a = make('gl_FragColor = vec4(sqrt(leafy.rgb * mix(.3, 1., shade)), 1.);'), b = make('gl_FragColor = vec4(normalize(vN) * .5 + .5, 1.);'), o = new Mesh(kinds[0].looks[0], a); o.frustumCulled = false; s.add(o)
    renderer.toneMapping = NoToneMapping; renderer.autoClear = false; renderer.shadowMap.enabled = false
    // one small smooth-edged picture at a time, copied into the big sheet, so the phone never has to hold a big smooth-edged one
    const cell = new WebGLRenderTarget(W, W, { samples: 4 }), spot = new Vector2()
    for (const [target, mat, r, g, bl] of [[colour, a, .3, .36, .17], [facing, b, .5, .6, .9]]) {
      renderer.initRenderTarget(target); renderer.setClearColor(new Color(r, g, bl), 0); o.material = mat; target.texture.mipmapsAutoUpdate = false
      kinds.forEach((k, n) => {
        o.geometry = k.looks[0]; const h = spans[n] / 2; cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h; cam.updateProjectionMatrix()
        for (let v = 0; v < 4; v++) { const f = v * Math.PI / 2, c = n * 4 + v; cam.position.set(Math.sin(f) * 60, h, Math.cos(f) * 60); cam.lookAt(0, h, 0); cam.updateMatrixWorld(); renderer.setRenderTarget(cell); renderer.clear(); renderer.render(s, cam); if (n === kinds.length - 1 && v === 3) target.texture.mipmapsAutoUpdate = true; renderer.copyTextureToTexture(cell.texture, target.texture, null, spot.set(c % across * W, Math.floor(c / across) * W)) }
      })
    }
    cell.dispose()
    renderer.setRenderTarget(old[0]); renderer.toneMapping = old[1]; renderer.setClearColor(old[2], old[3]); renderer.autoClear = old[4]; renderer.shadowMap.enabled = old[5]; a.dispose(); b.dispose()
  }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  const where = new Float32Array(trees.length * 4), about = new Float32Array(trees.length * 3); trees.forEach((t, i) => { where.set([t.x, t.y, t.z, spans[t.look] * t.size], i * 4); about.set([t.look, t.turn, i * .618 % 1], i * 3) })
  g.setAttribute('where', new InstancedBufferAttribute(where, 4)); g.setAttribute('about', new InstancedBufferAttribute(about, 3)); g.instanceCount = trees.length
  const mFar = dress(new MeshStandardMaterial({ color: 0xffffff, roughness: .85, alphaTest: .4, ...SOFT }), 'country-tree-far', { ...shared, farColour: { value: colour.texture }, farFacing: { value: facing.texture }, farFrom: { value: [MID * (1 - F), MID * (1 + F)] } }, [
    ['#include <common>', '#include <common>\nattribute vec4 where; attribute vec3 about; uniform vec2 farFrom; varying vec3 vPlace, vRight, vTo; varying vec2 vFarUv; varying vec4 vView; varying float vFade;'],
    ['#include <project_vertex>', `vec3 to = cameraPosition - where.xyz; to.y = 0.; float d = length(to); to /= max(d, .01); vec3 right = vec3(to.z, 0., -to.x); vRight = right; vTo = to; vFade = smoothstep(farFrom.x, farFrom.y, d);
  vec3 world = where.xyz + right * position.x * where.w + vec3(0., position.y * where.w, 0.) + to * where.w * .12; if (vFade <= 0.) world = vec3(0., -900., 0.); vPlace = world;
  float turn = (atan(to.x, to.z) - about.y) / 1.5707963, v = floor(turn), f = turn - v; vView = vec4(about.x * 4. + mod(v, 4.), about.x * 4. + mod(v + 1., 4.), smoothstep(.36, .64, f), about.z); vFarUv = vec2(position.x + .5, position.y);
  vec4 mvPosition = viewMatrix * vec4(world, 1.); gl_Position = projectionMatrix * mvPosition;`],
    ['#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(world, 1.);\n#endif']
  ], [
    ['#include <common>', `#include <common>${LANDS}\nuniform sampler2D farColour, farFacing; varying vec3 vRight, vTo; varying vec2 vFarUv; varying vec4 vView; varying float vFade; ${DITHER}`], ...FAR_FRAG,
    ['#include <map_fragment>', `float grain = dither(); if (grain >= vFade) discard; float cell = floor((fract(grain * 7.13) < vView.z ? vView.y : vView.x) + .5);
  vec2 inCell = clamp(vFarUv, .008, .992), uvF = (vec2(mod(cell, 8.), floor(cell / 8.)) + inCell) / vec2(8., 4.), gx = dFdx(vFarUv) / vec2(8., 4.), gy = dFdy(vFarUv) / vec2(8., 4.);
  vec4 leafy = textureGrad(farColour, uvF, gx, gy); vec3 way = textureGrad(farFacing, uvF, gx, gy).rgb * 2. - 1.; float leaf = 1., shade = .7; vec2 px = vec2(length(gx * vec2(2048., 1024.)), length(gy * vec2(2048., 1024.))); leafy.a *= 1. + .3 * max(0., log2(max(px.x, px.y)));
  vec3 own = leafy.rgb * leafy.rgb; diffuseColor = vec4(vPlace.y > 195. ? dot(own, vec3(.9, 1.5, .6)) * (vView.w < .6 ? vec3(2.7, 1.25, 1.9) : vec3(1.9, 1.5, 2.9)) : own * mix(vec3(.86, .94, .9), vec3(1.2, 1.06, .82), vView.w), leafy.a);`],
    ['#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(vRight * way.x + vec3(0., way.y, 0.) + vTo * way.z, 0.)).xyz), nonPerturbedNormal = normal; float thin = 1.;'], ['#include <normal_fragment_maps>', ''],
    ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (leaf > .5) material.specularF90 = .22;'], ['#include <lights_fragment_begin>', LEAF_LIGHT]
  ])
  const far = new Mesh(g, mFar); far.frustumCulled = false; far.receiveShadow = true; far.name = 'far trees'; group.add(far)

  // ---- Hedges and the brushy fences: clumps of hawthorn standing on end round a dark middle
  const parts = [], hedgeRng = dice(77); let bush = null
  const hedge = (at, y, v0, v1, deep, high, gap = .45) => {
    if (!bush || bush.size > 9000) parts.push(bush = new Leafy()); const n = Math.max(2, Math.round((v1 - v0) / gap)), r = hedgeRng
    for (let i = 0; i <= n; i++) {
      const v = v0 + (v1 - v0) * i / n, g0 = y(v), size = Math.min(1.05, high * .95)
      for (const s of [-1, 1]) for (const h of high > .75 ? [.28, .72] : [.5]) { const p = at(s * deep * .42, v + (r() - .5) * gap, g0 + high * h), o = at(s, v, 0), c = at(0, v, 0); bush.card([p[0], p[1], p[2]], [o[0] - c[0] + (r() - .5) * .5, .25 + (r() - .5) * .3, o[2] - c[2] + (r() - .5) * .5], size * (.8 + r() * .3), 2, .5 + .45 * h, .12, r) }
      const p = at((r() - .5) * deep * .5, v + (r() - .5) * gap, g0 + high - .16 + r() * .08); bush.card(p, [(r() - .5) * .6, 1, (r() - .5) * .6], Math.min(size, deep + .35), 2, 1, .15, r)
    }
    { const k = bush.size, d = deep * .22; for (const s of [-1, 1]) for (const [v, h] of [[v0 + .2, 0], [v1 - .2, 0], [v1 - .2, high * .62], [v0 + .2, high * .62]]) { const p = at(s * d, v, y(v) + h); bush.p.push(...p); bush.n.push(0, 1, 0); bush.uv.push(.25, .25); bush.b.push(1, 0, 0, 0) } bush.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 4, k + 5, k + 6, k + 4, k + 6, k + 7) }
  }
  for (const w of L.wallRuns) if (w.kind === 'hedge') for (let i = 0; i < w.length - 1; i++) { const a = w[i], b = w[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (u, v, y) => [a[0] + d[0] * v + d[1] * u, y, a[1] + d[1] * v - d[0] * u]; hedge(at, v => { const p = at(0, v, 0); return L.plain(p[0], p[2]) }, 0, l, 1.1, 1.35 + .18 * noise(a[2] / 9, 4), .5) }
  const mHedge = treeMaterial(shared, 'hedge', { band: { value: new Vector4(0, 0, 0, 0) } })
  const finish = () => { for (const b of parts) { const m = new Mesh(b.geometry(), mHedge); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = mShadow; m.name = 'hedges'; group.add(m) } }

  let lx = 1e9, lz = 1e9
  return {
    group, hedge, finish,
    update(dt, time, camera) {
      const e = camera.matrixWorld.elements, x = e[12], z = e[14]; if ((x - lx) ** 2 + (z - lz) ** 2 < 1) return; lx = x; lz = z
      for (const s of sets) s.a = s.b = s.c = 0
      const n2 = (NEAR * (1 + F) + 1) ** 2, m0 = (NEAR * (1 - F) - 1) ** 2, m2 = (MID * (1 + F) + 1) ** 2, c2 = CAST ** 2
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i], d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d > m2) continue; const s = sets[t.look], put = (o, k) => { const a = o.instanceMatrix.array; for (let j = 0; j < 16; j++) a[k * 16 + j] = mats[i * 16 + j] }
        if (d < n2 && s.a < 70) put(s.near, s.a++); if (d > m0 && s.b < 190) put(s.mid, s.b++); if (d < c2 && s.c < 80) put(s.cast, s.c++)
      }
      for (const s of sets) for (const [o, n] of [[s.near, s.a], [s.mid, s.b], [s.cast, s.c]]) { o.count = n; o.visible = n > 0; if (n) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, n * 16); o.instanceMatrix.needsUpdate = true } }
    }
  }
}
