// The horse: body, coat, eyes, mane, tail and horn. One shader paints every coat from where each point sits on the standing horse, so changing looks
// only changes numbers. Needs horse.glb beside the page and look.js beside this file.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { get, FIRST } from './look.js'

// ---------- loading ----------
export async function loadHorse(url, renderer, { quality = 1 } = {}) {
  // (a bone and a mesh are both called 'body', so the loader renames one; the real name is kept in userData)
  const nameOf = o => o.userData.name || o.name, g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), kit = { geometries: {}, maps: {}, bones: [] }, m = new THREE.Matrix4(), v = new THREE.Vector3()
  g.scene.updateMatrixWorld(true)
  g.scene.traverse(o => {
    if (!o.isSkinnedMesh) return
    // the skeleton in the order the skin weights count it, the same as brief/skeleton.json
    if (!kit.bones.length) kit.bones = o.skeleton.bones.map(b => { v.setFromMatrixPosition(b.matrixWorld); return { name: nameOf(b), parent: b.parent?.isBone ? nameOf(b.parent) : null, at: v.toArray().map(n => Math.round(n * 1e5) / 1e5) } })
    // the squeezed file keeps each mesh in its own little units; put it back in metres so everything can share one skeleton
    const b = o.skeleton.bones[0], geo = o.geometry; v.setFromMatrixPosition(b.matrixWorld); m.makeTranslation(v.x, v.y, v.z).multiply(o.skeleton.boneInverses[0])
    const p = geo.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); q[i * 3] = v.x; q[i * 3 + 1] = v.y; q[i * 3 + 2] = v.z }
    geo.setAttribute('position', new THREE.BufferAttribute(q, 3)); geo.computeBoundingSphere(); kit.geometries[nameOf(o)] = geo
    const t = o.material; if (t.normalMap) kit.maps.normal = t.normalMap; if (t.aoMap) kit.maps.mask = t.aoMap; if (t.map) kit.maps.hair = t.map
  })
  if (quality < 1) for (const k of ['normal', 'hair']) kit.maps[k] = await smaller(kit.maps[k])   // a quarter of the memory
  const most = renderer ? renderer.capabilities.getMaxAnisotropy() : 1
  for (const t of Object.values(kit.maps)) t.anisotropy = Math.min(4, most); kit.maps.hair.anisotropy = Math.min(8, most); kit.maps.hair.colorSpace = THREE.NoColorSpace
  kit.maps.noise = noiseMap(); kit.maps.lie = lieMap(); return kit
}

async function smaller(t) {
  try { const i = t.image, b = await createImageBitmap(i, { resizeWidth: i.width / 2, resizeHeight: i.height / 2, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), o = t.clone(); o.source = THREE.TextureSource ? new THREE.TextureSource(b) : new THREE.Source(b); o.needsUpdate = true; t.dispose(); i.close?.(); return o } catch { return t }
}

// ---------- small pictures made here rather than downloaded ----------
function random(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
function picture(data, n) { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }
// red, green: soft clouds of two sorts. blue: dapples (soft pale rounds). alpha: fine speckle
function noiseMap(n = 256) {
  const out = new Uint8Array(n * n * 4), r = random(11), wave = (cells, seed) => { const q = random(seed), g = Float32Array.from({ length: cells * cells }, q); return (x, y) => { const u = x * cells / n, v = y * cells / n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (k, l) => g[(l + cells) % cells * cells + (k + cells) % cells]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t } }
  const A = [4, 8, 16, 32].map((c, i) => wave(c, 20 + i)), B = [6, 12, 24, 64].map((c, i) => wave(c, 40 + i)), C = 8, pts = Array.from({ length: C * C }, (_, i) => [(i % C + .5 + (r() - .5) * .95 + (Math.floor(i / C) % 2) * .5) / C * n, (Math.floor(i / C) + .5 + (r() - .5) * .95) / C * n, .42 + r() * .30, .35 + r() * .65, .75 + r() * .6])
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    const a = A[0](x, y) * .5 + A[1](x, y) * .27 + A[2](x, y) * .15 + A[3](x, y) * .08, b = B[0](x, y) * .45 + B[1](x, y) * .28 + B[2](x, y) * .17 + B[3](x, y) * .1; let best = 0
    const ci = Math.floor(x / n * C), cj = Math.floor(y / n * C)
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = pts[(cj + j + C) % C * C + (ci + i + C) % C]; let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const d = Math.max(0, 1 - Math.hypot(dx * p[4], dy / p[4]) / (n / C * p[2])); best = Math.max(best, d * d * (3 - 2 * d) * p[3]) }
    out[k] = a * 255; out[k + 1] = b * 255; out[k + 2] = best * 255; out[k + 3] = r() * 255
  } return picture(out, n)
}
// short hairs lying four ways (0, 45, 90, 135 degrees), one way in each colour, so one look-up can follow the lie of the coat
function lieMap(n = 256) {
  const r = random(5), out = new Uint8Array(n * n * 4), raw = Float32Array.from({ length: n * n }, () => r()), len = 11
  ;[[1, 0], [1, 1], [0, 1], [-1, 1]].forEach(([dx, dy], c) => {
    const step = dx && dy ? .7071 : 1, a = new Float32Array(n * n); let mean = 0, dev = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, w = 0; for (let k = -len; k <= len; k++) { const f = 1 - Math.abs(k) / (len + 1), u = x + Math.round(k * dx * step) + n * 4, v = y + Math.round(k * dy * step) + n * 4; s += raw[v % n * n + u % n] * f; w += f } a[y * n + x] = s / w; mean += s / w }
    mean /= n * n; for (const q of a) dev += (q - mean) ** 2; dev = Math.sqrt(dev / n / n); for (let i = 0; i < n * n; i++) out[i * 4 + c] = Math.min(255, Math.max(0, (.5 + (a[i] - mean) / dev * .2) * 255))
  }); return picture(out, n)
}

// ---------- builds: thickness only, never length, so hooves still meet the ground ----------
// Each bone rests unrotated, so a scale about its own start, put into its inverse-bind matrix, changes how thick that part is and moves nothing below it.
const B = {
  sport: {},
  blood: { body: [.95, .965, 1], loin: [.95, .96, 1], hips: [.955, .985, 1], chest: [.95, .985, 1], neck1: [.90, .95, .95], neck2: [.88, .93, .93], neck3: [.88, .93, .93], neck4: [.92, .96, .96], head: [.97, .985, .985], shoulder: [.96, 1, .98], arm: [.93, 1, .94], forearm: [.91, 1, .92], cannon: [.91, 1, .92], pastern: [.93, 1, .94], hoof: [.96, 1, .97], thigh: [.95, 1, .97], gaskin: [.92, 1, .93], cannonH: [.91, 1, .92], pasternH: [.93, 1, .94], hoofH: [.96, 1, .97] },
  arab: { body: [.98, .975, 1], loin: [.98, .97, 1], hips: [.98, .985, 1], chest: [.97, .985, 1], neck1: [.90, .97, .95], neck2: [.86, .94, .92], neck3: [.84, .92, .90], neck4: [.86, .93, .92], head: [.93, .95, .95], jaw: [.95, 1, 1], shoulder: [.97, 1, .98], arm: [.92, 1, .93], forearm: [.89, 1, .90], cannon: [.88, 1, .89], pastern: [.90, 1, .91], hoof: [.93, 1, .94], thigh: [.97, 1, .98], gaskin: [.91, 1, .92], cannonH: [.88, 1, .89], pasternH: [.90, 1, .91], hoofH: [.93, 1, .94] },
  cob: { body: [1.12, 1.07, 1], loin: [1.12, 1.07, 1], hips: [1.11, 1.03, 1.01], chest: [1.10, 1.03, 1.01], neck1: [1.20, 1.07, 1.06], neck2: [1.24, 1.09, 1.08], neck3: [1.24, 1.09, 1.08], neck4: [1.16, 1.06, 1.05], head: [1.06, 1.04, 1.04], shoulder: [1.08, 1, 1.03], arm: [1.12, 1, 1.10], forearm: [1.17, 1, 1.15], cannon: [1.20, 1, 1.18], pastern: [1.20, 1, 1.18], hoof: [1.16, 1, 1.14], thigh: [1.10, 1, 1.05], gaskin: [1.15, 1, 1.12], cannonH: [1.20, 1, 1.18], pasternH: [1.20, 1, 1.18], hoofH: [1.16, 1, 1.14] }
}
export function boneScales(build) { const o = {}; for (const [k, s] of Object.entries(B[build] || {})) if (/^(shoulder|arm|forearm|cannon|pastern|hoof|thigh|gaskin)/.test(k)) o[k + 'L'] = o[k + 'R'] = s; else o[k] = s; return o }
// Puts a build into a skeleton. Anything bound to that same skeleton object (saddle, bridle, boots) fattens or slims with the horse.
const rest = new WeakMap(), WITH = { ear: 'head', jaw: 'head', forelock: 'head', mane1: 'neck1', mane2: 'neck2', mane3: 'neck3', mane4: 'neck4' }, BACK = 1.6   // the back stays put, so the saddle and rider sit the same on every horse
export function applyBuild(skeleton, build) {
  let keep = rest.get(skeleton); if (!keep) rest.set(skeleton, keep = skeleton.boneInverses.map(m => m.clone()))
  const s = boneScales(build), made = {}, o = new THREE.Vector3(), t = new THREE.Matrix4()
  skeleton.bones.forEach((b, i) => {
    const k = s[b.name], m = new THREE.Matrix4(), lead = made[WITH[b.name.replace(/[LR]$/, '')]]; o.setFromMatrixPosition(keep[i]).negate()   // where this bone starts on the standing horse
    if (k) {
      // a leg bone slopes, so thicken across it rather than across the world: the next joint then stays exactly where it was
      const kid = k[1] === 1 && b.children.find(c => c.isBone), d = kid && kid.position.clone().normalize()
      if (d) { const D = d.toArray(), a = [k[0], (k[0] + k[2]) / 2, k[2]], e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) e[c * 4 + r] = (r === c ? 1 : 0) + Math.sqrt((a[r] - 1) * (a[c] - 1)) * Math.sign(k[0] - 1) * ((r === c ? 1 : 0) - D[r] * D[c]) } else m.makeScale(...k)
      const y = /^(body|loin|hips|chest)$/.test(b.name) ? BACK : o.y; m.premultiply(t.makeTranslation(o.x, y, o.z)).multiply(t.makeTranslation(-o.x, -y, -o.z))
    }
    if (lead) m.premultiply(lead); made[b.name] = m; skeleton.boneInverses[i].copy(keep[i]).multiply(m)
  })
}

// ---------- the coat ----------
const VERT_HEAD = /* glsl */`
attribute vec3 _flow; attribute vec4 _mask; attribute vec2 _lie; varying vec3 vRest, vRestN, vFlow; varying vec4 vMask; varying vec2 vLie;
`
const FRAG_HEAD = /* glsl */`
varying vec3 vRest, vRestN, vFlow; varying vec4 vMask; varying vec2 vLie;
uniform vec3 uBase, uDark, uLight, uPoint, uPatch, uShine, uSkin, uHairRoot; uniform vec4 uSocks, uFlags; uniform float uFace, uSeed, uPoints, uSkinny; uniform sampler2D uNoise, uLieMap;
vec3 gHair, gShine; float gGloss, gPearl;
`
const PAINT = /* glsl */`
  vec3 p = vRest; float right = step(p.x, 0.), fore = step(0., p.z); vec4 mk = texture2D(aoMap, vAoMapUv);
  // the lie of the coat: short hairs in the right direction
  vec2 l2 = normalize(vLie + 1e-5); l2 = vec2(l2.x * l2.x - l2.y * l2.y, 2. * l2.x * l2.y); vec4 lw = max(vec4(l2, -l2), 0.); lw /= dot(lw, vec4(1.)) + 1e-4;
  float hairs = dot(texture2D(uLieMap, vAoMapUv * 46.), lw) - .5;
#ifdef LITE
  float tufts = hairs;
#else
  float tufts = dot(texture2D(uLieMap, vAoMapUv * 11. + .3), lw) - .5;
#endif
  float grain = hairs * .5 + tufts * .5;
  vec4 n1 = texture2D(uNoise, p.zy * .9 + vec2(right * .37 + uSeed * .137, uSeed * .291)), n2 = texture2D(uNoise, p.zy * 3.1 + vec2(right * .61, uSeed * .17));
  // natural shading: darker over the top, lighter in the flanks and underneath, and never quite even
  float sh = clamp(vMask.x + (n1.r - .5) * .30 + (n2.g - .5) * .08, 0., 1.);
  vec3 c = mix(uLight, uBase, smoothstep(.06, .50, sh)); c = mix(c, uDark, smoothstep(.46, .98, sh));
  float flat_ = smoothstep(.3, .75, abs(vRestN.x)), dap = texture2D(uNoise, mat2(.92, .39, -.39, .92) * p.zy * 2.15 + (n2.rg - .5) * .07 + vec2(right * .43 + uSeed * .11, .2)).b, on = vMask.z * flat_ * smoothstep(.28, .62, n1.g + .12);
  if (uFlags.x > 0.) {   // dapple grey: pale rounds in a darker coat, clearest on the quarters and barrel, the head already paler
    float body_ = smoothstep(.0, .7, vMask.z); c = mix(c, uDark * mix(1.25, .72, smoothstep(.35, .9, sh + (n1.g - .5) * .5)), body_ * .92); c = mix(c, uLight, dap * mix(.45, 1., on) * body_ * .72); c *= .88 + .24 * n1.r;
  } else c *= 1. + (dap - .3) * on * .13;   // the faint bloom of a really fit horse
  // darker lower legs, muzzle and ear tips
  float pt = smoothstep(.10, .80, vMask.y + (n2.r - .5) * .28 * step(.02, vMask.y) + grain * .25); c = mix(c, uPoint, pt * uPoints);
  // roan: white hairs all through the coat, not on the head and legs
  if (uFlags.y > 0.) { float sp = dot(texture2D(uLieMap, vAoMapUv * 38. + .17), lw) * .5 + dot(texture2D(uLieMap, vAoMapUv * 71.), lw) * .5; c = mix(c, vec3(.60, .56, .54), smoothstep(.36, .66, sp + (n1.g - .5) * .16) * smoothstep(.0, .95, vMask.z + (n2.r - .5) * .35 + (p.y - .95) * .4) * .60 * uFlags.y); }
  c *= 1. + hairs * .22 + tufts * .16;
  // white: big patches, face markings, socks
  float white = 0., legT = 0.;
  if (uFlags.z > 0.) {
    vec2 o = vec2(uSeed * .731, uSeed * .417); float f = texture2D(uNoise, p.zy * .36 + o).r * .66 + texture2D(uNoise, p.xz * vec2(.5, .36) + o.yx + .5).g * .34;
    f += (1. - smoothstep(.55, .95, p.y)) * .30 - smoothstep(.78, .95, p.z) * smoothstep(1.45, 1.6, p.y) * .30 + exp(-pow((p.z - .02) / .20, 2.)) * smoothstep(1.2, 1.6, p.y) * .10; white = smoothstep(-.006, .010, f - .512 + (n2.g - .5) * .035 + grain * .035);
  }
  { // legs: near fore, off fore, near hind, off hind
    float k = fore > .5 ? (right < .5 ? uSocks.x : uSocks.y) : (right < .5 ? uSocks.z : uSocks.w), wv = k > .5 && p.y < .8 ? textureLod(uNoise, vec2(atan(p.x - sign(p.x) * .115, p.z - (fore > .5 ? .16 : -.86)) * .16 + k * .3 + right * .5, p.y * .35 + p.z), 0.).r - .5 : 0.;
    float top = k > 1.5 ? .47 : .235; legT = k > .5 && p.y < .8 ? smoothstep(-.007, .009, top + wv * .20 + (1. - fore) * .02 - p.y + grain * .05) : 0.; white = max(white, legT);
  }
  if (uFace > .5 && p.z > .88 && p.y > 1.45) {   // along the face: 0 between the ears' roots, 1 at the end of the nose
    float t = dot(p - vec3(0., 2.02, .97), vec3(0., -.7926, .6097)) / .505, front = smoothstep(.02, .42, dot(vRestN, vec3(0., .55, .80))), wv = textureLod(uNoise, vec2(t * .33 + uSeed * .37, .5), 0.).g - .5, wd = textureLod(uNoise, vec2(t * .8 + uSeed * .21, .1 + right * .4), 0.).r - .5, we = textureLod(uNoise, p.xy * 7. + uSeed, 0.).g - .5, x = p.x - wv * .026, w = -1.;
    if (uFace < 1.5) w = .034 - length(vec2(x, (t - .245) * .30)) * (1. + wd * .9) - abs(x) * .22;                                                   // star
    else if (uFace < 2.5) w = (.0125 + wd * .015) * smoothstep(.06, .15, t) * smoothstep(1.02, .84, t) - abs(x);                                       // stripe
    else if (uFace < 3.5) w = mix(.040, .029, smoothstep(.08, .45, t)) + .012 * smoothstep(.7, .98, t) + wd * .026 - abs(x) - .05 * smoothstep(.12, .02, t) - .05 * smoothstep(1.08, 1.16, t);   // blaze
    else w = .022 + wd * .02 - length(vec2(x + .006, (t - 1.03) * .42));                                                                               // snip
    white = max(white, smoothstep(-.0045, .0055, w + we * .012 + grain * .022) * front);
  }
  c = mix(c, uPatch * (1. + hairs * .10 + tufts * .10) * mix(vec3(.90, .86, .80), vec3(1.), smoothstep(0., .45, sh)), white);
  float crest = 0.;   // the roots of the mane: hair, not coat, so no coat shine there
  { float w = .0165 + (n2.r - .5) * .016 + hairs * .012, on_ = smoothstep(w + .005, w - .004, abs(p.x + .002)) * smoothstep(.165, .20, p.z) * smoothstep(.925, .90, p.z) * step(1.6, p.y) * smoothstep(.1, .5, vRestN.y); crest = on_; c = mix(c, uHairRoot * (.75 + hairs * .5), on_); }
  // bare skin round the eyes, nostrils and lips, and thin hair on the muzzle: dark, or pink where the hair over it is white
  float pink = white * step(.9, p.z); vec3 skin = mix(uSkin, vec3(.42, .21, .18), pink * smoothstep(1.74, 1.66, p.y)); float bare = mk.g * .88; c = mix(c, skin, max(bare, uSkinny * smoothstep(.15, .95, vMask.y + (n2.g - .5) * .3) * step(.9, p.z) * (1. - pink) * .80));
  // hooves
  if (mk.b > .004) {
    float ringy = textureLod(uNoise, vec2(p.y * 6., p.z * .4), 0.).r - .5, line = textureLod(uNoise, vec2(atan(p.x - sign(p.x) * .112, p.z - (fore > .5 ? .17 : -.75)) * 2., p.y * .3), 0.).r - .5;
    c = mix(c, mix(vec3(.040, .034, .031), vec3(.30, .22, .15), max(legT, uFlags.z * step(.5, white))) * (1. + ringy * .5 + line * .35), mk.b);
  }
  float hole = step(1.12, p.z) * step(p.y, 1.72); c *= mix(1., mix(.03, 1., smoothstep(.42, .96, mk.r)), hole) * mix(.25, 1., smoothstep(.05, .80, mk.r));   // no light gets down nostrils and deep folds
  diffuseColor.rgb = c; gGloss = (1. - bare) * (1. - mk.b) * (1. - .9 * crest); gPearl = uFlags.w * gGloss;
`
// Light on hair: ordinary skin-like light plus a broad band of shine that runs across the lie of the hair, as it does on a groomed horse
const LIGHT = /* glsl */`
void RE_Direct_Coat(const in IncidentLight L, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  RE_Direct_Physical(L, gp, gn, gv, cn, m, r); float nl = saturate(dot(gn, L.direction)); vec3 h = normalize(L.direction + gv); float th = dot(gHair, h), s = sqrt(max(0., 1. - th * th)), nh = saturate(dot(gn, h));
  float nv = saturate(dot(gn, gv)), graze = 1. + 1.6 * pow(1. - nv, 2.);
  r.directSpecular += L.color * nl * graze * (gShine * pow(s, 34.) * pow(nh, 9.) * .085 + m.diffuseColor * pow(s, 8.) * pow(nh, 3.) * .20);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Coat
`
function coatMaterial(kit, u, quality) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, normalMap: kit.maps.normal, aoMap: kit.maps.mask, aoMapIntensity: 1 }); m.normalScale.set(1, -1)   // the picture's v runs down, as glTF has it
  m.envMapIntensity = .8; if (quality < 1) m.defines.LITE = ''
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vRestN = normal; vMask = _mask; vLie = _lie;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n#ifdef USE_SKINNING\n vFlow = normalize(normalMatrix * (skinMatrix * vec4(_flow, 0.)).xyz);\n#else\n vFlow = normalMatrix * _flow;\n#endif')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.46, roughness + .10 * white, gGloss) - hairs * .06;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 f = normalize(vFlow - normal * dot(vFlow, normal)), sd = cross(normal, f); normal = normalize(normal + (sd * hairs * .22 + f * tufts * .06) * gGloss); gHair = normalize(vFlow + normal * (hairs * .35 + tufts * .45)); gShine = uShine * gGloss; }')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + LIGHT)
      
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  reflectedLight.indirectSpecular *= mix(.55, .42, gGloss); reflectedLight.indirectDiffuse *= vec3(1.24, .93, .84);
  { float nv = saturate(dot(normal, geometryViewDir)), rim = pow(1. - nv, 3.); reflectedLight.indirectDiffuse += diffuseColor.rgb * irradiance * rim * .10;   // the soft edge short fur has
    if (gPearl > 0.) { vec3 pc = .5 + .5 * cos(6.2832 * (vec3(.0, .33, .67) + nv * .9 + dot(normal, vec3(.25, .5, .1)) + p.z * .35)); reflectedLight.indirectSpecular += (pc * .5 + .15) * irradiance * RECIPROCAL_PI * gPearl * (.05 + .30 * rim); float g = texture2D(uNoise, vAoMapUv * 37.).a; reflectedLight.directSpecular += pc * smoothstep(.985, 1., g) * gPearl * .10; } }`)
  }
  m.customProgramCacheKey = () => 'clear-round coat' + (quality < 1); return m
}

// ---------- mane, tail ----------
const HAIR_LIGHT = /* glsl */`
void RE_Direct_Hair(const in IncidentLight L, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  float nl = dot(gn, L.direction), wrap = saturate((nl + .30) / 1.30); wrap *= wrap; float tl = dot(gHair, L.direction), kd = sqrt(max(0., 1. - tl * tl)); r.directDiffuse += L.color * wrap * mix(.55, 1., kd) * m.diffuseColor * RECIPROCAL_PI;
  vec3 h = normalize(L.direction + gv), t1 = normalize(gHair + gn * (.05 + gShift)), t2 = normalize(gHair - gn * (.16 - gShift)); float a = dot(t1, h), b = dot(t2, h), s1 = pow(max(0., 1. - a * a), 90.), s2 = pow(max(0., 1. - b * b), 14.), lit = smoothstep(-.05, .55, nl);
  r.directSpecular += L.color * lit * gLit * (s1 * uShine + s2 * gTint);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`
function hairMaterial(kit, u, quality) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: 0, map: kit.maps.hair, side: THREE.DoubleSide, alphaTest: .38 }); m.envMapIntensity = .55
  // soft strand edges. The blending keeps the picture's own alpha at 1: without it the web page behind the canvas shines through every edge
  if (quality > 0) Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _flow; attribute vec4 _hair; varying vec3 vFlow; varying vec4 vHair;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHair = _hair;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n#ifdef USE_SKINNING\n vFlow = normalize(normalMatrix * (skinMatrix * vec4(_flow, 0.)).xyz);\n#else\n vFlow = normalMatrix * _flow;\n#endif')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFlow; varying vec4 vHair; uniform vec3 uHair, uTip, uShine; uniform float uRainbow, uPale; vec3 gHair, gTint; float gShift, gLit;
vec3 bow(float t) { vec3 a = vec3(.95, .30, .42), b = vec3(.98, .62, .28), c = vec3(.95, .86, .40), d = vec3(.36, .78, .55), e = vec3(.32, .56, .92), f = vec3(.62, .40, .88); t = fract(t) * 6.; return t < 1. ? mix(a, b, t) : t < 2. ? mix(b, c, t - 1.) : t < 3. ? mix(c, d, t - 2.) : t < 4. ? mix(d, e, t - 3.) : t < 5. ? mix(e, f, t - 4.) : mix(f, a, t - 5.); }`)
      .replace('#include <map_fragment>', `vec4 hr = texture2D(map, vMapUv, .5); { vec2 tx = vMapUv * vec2(textureSize(map, 0)), a = dFdx(tx), b = dFdy(tx); float mip = max(0., .5 * log2(max(dot(a, a), dot(b, b)))); hr.a *= 1. + mip * .28; }   // keeps thin hairs from vanishing far away
  vec3 hc = mix(uHair, uTip, smoothstep(.45, 1., vHair.w) * .6); if (uRainbow > .5) { hc = bow(vHair.z * 1.15 + vHair.w * .22 + (vHair.x - .5) * .10); hc *= hc; }
  float sd = hr.r, ao = mix(vHair.y, sqrt(vHair.y), uPale); hc *= mix(.34 + .92 * sd, .70 + .36 * sd, uPale) * (.86 + .28 * vHair.x) * ao; diffuseColor = vec4(hc, hr.a); gTint = hc * mix(.05, .10, uPale); gShift = (sd - .5) * .13 + (vHair.x - .5) * .07; gLit = vHair.y * vHair.y * (.35 + .9 * sd);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; gHair = normalize(vFlow);')   // a lock is lit as part of the whole mane, whichever way its ribbon faces
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + HAIR_LIGHT)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vHair.y * vec3(1.12, .97, .87); reflectedLight.indirectSpecular *= vHair.y * mix(.34, .10, uPale) * sd * sd * 1.6;')
  }
  m.customProgramCacheKey = () => 'clear-round hair' + (quality > 0); return m
}

// ---------- eyes and horn ----------
function eyeMaterial(u) {   // a horse's eye is nearly all iris, dark and wet, with a long pupil lying level
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .06, metalness: 0 }); m.envMapIntensity = 1
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye = (uv - .5) * 4.;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEye; uniform vec3 uIris; uniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `vec2 q = vEye - vec2(.02, .03), l = mat2(.94, -.34, .34, .94) * q; float er = length(q * vec2(1., 1.20)), ea = atan(q.y, q.x), fib = texture2D(uNoise, vec2(ea * .955, er * .22)).r * .6 + texture2D(uNoise, vec2(ea * 2.387, er * .5)).g * .4;
  float pd = length(l * vec2(1., 1.95)), pup = smoothstep(.47, .41, pd + (fib - .5) * .05); vec3 ec = uIris * (.45 + 1.15 * fib) * mix(1.25, .55, smoothstep(.45, 1.05, er)); ec = mix(ec, vec3(.0035, .0045, .007), pup);
  ec = mix(ec, vec3(.028, .019, .016), smoothstep(1.04, 1.20, er)); ec *= mix(1., .22, smoothstep(.18, .78, q.y)) * mix(1., .5, smoothstep(.95, 1.35, length(q * vec2(.92, 1.15)))); diffuseColor.rgb = ec;   // in the shade of the upper lid`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= mix(1., .30, smoothstep(.20, .80, vEye.y)) * .8;')
  }
  m.customProgramCacheKey = () => 'clear-round eye'; return m
}
function hornMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .34, metalness: 0 })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vT; uniform vec3 uHorn; uniform float uMetal;').replace('#include <map_fragment>', 'diffuseColor.rgb = uHorn * mix(.62, 1.05, smoothstep(0., .35, vT.y));').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uMetal;')
      .replace('#include <aomap_fragment>', '{ float nv = saturate(dot(normal, geometryViewDir)); vec3 pc = .5 + .5 * cos(6.2832 * (vec3(.0, .33, .67) + nv + vT.y)); reflectedLight.indirectSpecular += pc * irradiance * RECIPROCAL_PI * .16 * (1. - nv * .6); }')
  }
  m.customProgramCacheKey = () => 'clear-round horn'; return m
}

// ---------- a horse ----------
const C = h => new THREE.Color(h), tone = (c, k, warm = 0) => { const o = c.clone().multiplyScalar(k); o.r *= 1 + warm; o.b *= 1 - warm; return o }
// a painted swatch is lighter than the coat it stands for: deep coats are taken down to what a horse's really reflects, pale ones left alone
const lum = c => c.r * .2126 + c.g * .7152 + c.b * .0722
function deep(c) { const l = lum(c), t = Math.min(1, Math.max(0, (l - .05) / .45)), k = .50 + .46 * t * t * (3 - 2 * t), g = .20 * (1 - t); c.setRGB((c.r + (l - c.r) * g) * k, (c.g * 1.05 + (l - c.g) * g) * k, (c.b + (l - c.b) * g) * k); const f = .009 / Math.max(.0001, lum(c)); return f > 1 ? c.setRGB(c.r * f, c.g * f, c.b * f) : c }
// how each coat's darks and lights sit, and how much it shines
const TONES = { bay: [.42, 1.8, .14, .88], darkbay: [.42, 2.2, .2, 1], chestnut: [.50, 1.55, .06, .60], liver: [.5, 1.7, .12, .95], black: [.65, 1.6, .10, .8], grey: [.40, 1.42, 0, 1], white: [.88, 1.04, 0, 1], palomino: [.70, 1.4, .02, .92], buckskin: [.62, 1.4, .05, .92], roan: [.62, 1.35, .04, .70], piebald: [.7, 1.5, .06, .85], skewbald: [.5, 1.5, .08, .74] }
export function makeHorse(kit, look, { quality = 1 } = {}) {
  const group = new THREE.Group(), bones = {}, list = kit.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; bones[b.name] = o; return o })
  kit.bones.forEach(b => { const p = b.parent && kit.bones.find(q => q.name === b.parent); bones[b.name].position.set(...b.at.map((v, i) => v - (p ? p.at[i] : 0))); if (p) bones[b.parent].add(bones[b.name]) })
  group.add(list[0]); const skeleton = new THREE.Skeleton(list, kit.bones.map(b => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2])))
  const val = value => ({ value }), n = { uNoise: val(kit.maps.noise), uLieMap: val(kit.maps.lie) }
  const u = { uBase: val(C(0)), uDark: val(C(0)), uLight: val(C(0)), uPoint: val(C(0)), uPatch: val(C(0)), uShine: val(C(0)), uSocks: val(new THREE.Vector4()), uFlags: val(new THREE.Vector4()), uFace: val(0), uSeed: val(1), uPoints: val(0), uSkin: val(C(0)), uSkinny: val(0), uHairRoot: val(C(0)), ...n }
  const h = { uHair: val(C(0)), uTip: val(C(0)), uShine: val(C(0)), uRainbow: val(0), uPale: val(0) }, e = { uIris: val(C(0)), uNoise: n.uNoise }, o = { uHorn: val(C(0)), uMetal: val(0) }
  const f = { ...h, uHair: val(C(0)), uTip: val(C(0)), uRainbow: val(0) }, mats = { coat: coatMaterial(kit, u, quality), hair: hairMaterial(kit, h, quality), fuzz: hairMaterial(kit, f, quality), eye: eyeMaterial(e), horn: hornMaterial(o) }, meshes = {}, id = new THREE.Matrix4()
  for (const [name, geo] of Object.entries(kit.geometries)) {
    const mat = /^body/.test(name) ? mats.coat : name === 'eyes' ? mats.eye : name === 'horn' ? mats.horn : name === 'fuzz' ? mats.fuzz : mats.hair, m = meshes[name] = new THREE.SkinnedMesh(geo, mat); m.name = name; m.bind(skeleton, id); m.castShadow = !/^(eyes|fuzz)$/.test(name); m.receiveShadow = true; m.frustumCulled = false; group.add(m)
  }
  let level = 0, now = look
  const show = () => {
    const l = level, own = now.mane === 'natural' || now.mane === 'long'; for (const m of Object.values(meshes)) m.visible = false
    meshes[['body', 'body1', 'body1', 'body2'][l]].visible = true; if (l < 3) meshes.eyes.visible = true   // the far body has dark eyes of its own
    const bare = !now.bonnet || now.bonnet === 'none'   // an ear bonnet covers the forelock
    if (l < 1 && quality > 0) meshes.fuzz.visible = true
    const mane = l < 2 || !own ? 'mane_' + (l > 1 && now.mane === 'plaited' ? 'hogged' : now.mane) : 'mane1'; meshes[mane].visible = true
    if (l < 2 && bare && now.mane !== 'hogged') meshes.forelock.visible = true; meshes[l < 2 ? 'tail' : 'tail1'].visible = true; if (now.kind === 'unicorn') meshes.horn.visible = true
  }
  const api = {
    group, skeleton, bones, meshes, materials: mats,
    setLook(next, seed = next.seed) {
      now = { ...FIRST, ...next }; const c = get('coat', now.coat), magic = c.magic ? 1 : 0, t = TONES[c.id] || [.78, 1.12, 0, 1], base = magic ? C(c.hex).multiplyScalar(.94) : deep(C(c.roan ? c.hair : c.hex)).multiplyScalar(t[3]), own = now.hair === 'own' ? c.hair : get('hair', now.hair).hex
      if (seed == null) { seed = 0; for (const k of ['kind', 'build', 'face', 'socks', 'mane', 'horn', 'saddle', 'cloth']) for (const q of String(now[k])) seed = (seed * 31 + q.charCodeAt(0)) % 9973; seed = seed % 97 / 7 }
      u.uBase.value.copy(base); u.uDark.value.copy(tone(base, t[0], t[2] * .3)); u.uLight.value.copy(tone(base, t[1], t[2])); u.uPoint.value.set(c.points || (magic ? c.hex : tone(base, .55))); u.uPoints.value = c.points ? 1 : magic ? .0 : .38; u.uPatch.value.set(c.patches || '#e9e5dd').multiplyScalar(.92); u.uSkin.value.set(magic ? tone(base, .42).lerp(C('#6b4a55'), .5) : C('#2b2523')); u.uSkinny.value = magic ? .35 : Math.min(1, lum(base) * 2.2)
      if (c.id === 'grey' || c.id === 'white') for (const k of ['uBase', 'uDark', 'uLight']) { u[k].value.g *= .965; u[k].value.b *= .985 }   // grey hair over dark skin: never greenish in a low sun
      const bright = base.r * .3 + base.g * .6 + base.b * .1; u.uShine.value.copy(base).lerp(C(0xffffff), .45).multiplyScalar(.5 + .5 * (1 - bright)); u.uFlags.value.set(c.dapple || 0, c.roan || 0, c.patches ? 1 : 0, magic); u.uFace.value = ['none', 'star', 'stripe', 'blaze', 'snip'].indexOf(now.face); u.uSocks.value.set(...now.socks.split('').map(Number)); u.uSeed.value = seed
      const hc = C(own); if (now.hair === 'own' && !magic && lum(hc) < .5 && lum(hc) > .02) deep(hc).multiplyScalar(1.15); const hb = hc.r * .3 + hc.g * .6 + hc.b * .1; hc.r = Math.max(hc.r, .0052); hc.g = Math.max(hc.g, .0050); hc.b = Math.max(hc.b, .0056); { const f = Math.min(1, .56 / Math.max(hc.r, hc.g, hc.b)); hc.multiplyScalar(f) }   // nothing blacker or whiter than hair is
      h.uHair.value.copy(hc); if (now.hair === 'rainbow') u.uHairRoot.value.copy(base); else u.uHairRoot.value.copy(hc).multiplyScalar(hb < .1 ? .45 : .7); h.uTip.value.copy(hc).lerp(C('#8a6a4a'), hb < .2 ? .10 : 0).multiplyScalar(1.15); h.uShine.value.copy(hc).lerp(C(hb < .1 ? '#a9c4ea' : '#cfd6e4'), .55).multiplyScalar(.022 + .010 * hb); h.uRainbow.value = now.hair === 'rainbow' ? 1 : 0; h.uPale.value = Math.min(1, hb * 1.5)
      f.uHair.value.copy(tone(base, lum(base) < .3 ? .4 : .75)); f.uTip.value.copy(f.uHair.value); e.uIris.value.set(magic ? '#1f2c50' : c.id === 'white' ? '#3a2617' : '#2c170b'); const k = get('horn', now.horn); o.uHorn.value.set(k.hex); o.uMetal.value = k.id === 'gold' ? .85 : 0; mats.horn.roughness = k.id === 'crystal' ? .12 : .34
      applyBuild(skeleton, now.build); show()
    },
    setLevel(l) { level = Math.max(0, Math.min(3, l)); show() },
    dispose() { for (const m of Object.values(mats)) m.dispose(); skeleton.dispose(); group.removeFromParent() }
  }
  api.setLook(look); return api
}
