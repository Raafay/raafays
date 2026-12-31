// Everything the horse and rider wear. Colours come from the look, so changing one is instant: nothing is rebuilt.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { get } from './look.js'

const V3 = THREE.Vector3, M4 = THREE.Matrix4
// What each colour slot is made of: roughness, metal, strength of the detail, 1 if it uses the face picture
const TACK = [[.5, 0, 1, 0], [.47, 0, 1, 0], [.95, 0, 1, 0], [.86, 0, 1, 0], [.95, 0, 1, 0], [.9, 0, 1, 0], [.42, 0, 1, 0], [.24, 1, 1, 0], [.7, 0, 1, 0], [.86, 0, 1, 0], [.96, 0, .7, 0], [.6, 0, .8, 0], [.5, 0, 1, 0]]
const RIDER = [[.9, 0, .8, 0], [.58, 0, .5, 0], [.86, 0, .7, 0], [.52, 0, 1, 1], [.82, 0, .6, 0], [.68, 0, 1, 0], [.36, 0, .55, 0], [.24, 1, 1, 0], [.5, 0, 1, 0], [.32, .2, 1, 0], [.75, 0, 1, 0], [.95, 0, 1, 0], [.08, 0, 1, 1]]

// ---------------------------------------------------------------- loading
export async function loadTack(tackUrl, riderUrl, renderer, { quality = 1 } = {}) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
  const [t, r] = await Promise.all([loader.loadAsync(tackUrl), loader.loadAsync(riderUrl)]), geo = {}, take = g => g.scene.traverse(o => { if (o.isMesh) { geo[o.name] = o.geometry; o.geometry.userData = { ...o.userData, ...o.geometry.userData } } })
  take(t); take(r); delete geo.picture
  const join = (name, list) => { const l = list.filter(n => geo[n]); if (!l.length) return; const g = l.length > 1 ? mergeGeometries(l.map(n => geo[n])) : geo[l[0]]; for (const n of l) delete geo[n]; geo[name] = g }
  const iron = half(geo.irons); join('stirrups', ['leathers', 'irons']); join('core', ['cloth', 'cloth_trim', 'girth', 'bridle', 'martingale']); join('bonnet', ['bonnet', 'bonnet_trim'])
  const first = r.scene.getObjectByProperty('isSkinnedMesh', true), bones = first.skeleton.bones.map(b => ({ name: b.name, parent: b.parent?.isBone ? b.parent.name : null, at: b.position.toArray() }))
  const det = await t.parser.getDependency('texture', 0), small = quality < 1 || (renderer?.capabilities?.maxTextureSize || 4096) < 4096
  const kit = { geo, bones, iron, info: t.userData, uDet: { value: tiles(det.image, small ? 256 : 512) }, uFace: { value: null } }
  if (r.parser.json.textures?.length) { const f = await r.parser.getDependency('texture', 0); f.colorSpace = THREE.NoColorSpace; f.flipY = false; f.anisotropy = 4; f.needsUpdate = true; kit.uFace.value = f } else { const d = new THREE.DataTexture(new Uint8Array([180, 180, 180, 255]), 1, 1); d.needsUpdate = true; kit.uFace.value = d }
  det.dispose(); return kit
}
// The near-side half of a mirrored pair, as a plain mesh
function half(g) { const p = g.attributes.position, ix = g.index, out = [], use = new Map(), o = new THREE.BufferGeometry(); for (let i = 0; i < ix.count; i += 3) if (p.getX(ix.getX(i)) > 0) for (let k = 0; k < 3; k++) { const v = ix.getX(i + k); if (!use.has(v)) use.set(v, use.size); out.push(use.get(v)) } for (const n of ['position', 'normal', 'uv', '_mat']) { const a = g.attributes[n], b = new a.array.constructor(use.size * a.itemSize); for (const [v, w] of use) for (let c = 0; c < a.itemSize; c++) b[w * a.itemSize + c] = a.array[v * a.itemSize + c]; o.setAttribute(n, new THREE.BufferAttribute(b, a.itemSize, a.normalized)) } o.setIndex(out); return o }
// Cuts the picture of eight tiles into layers, so each can repeat by itself
function tiles(image, S) {
  const c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, c.width, c.height)
  const out = new Uint8Array(S * S * 4 * 8)
  for (let i = 0; i < 8; i++) out.set(x.getImageData(i % 4 * S, (i >> 2) * S, S, S).data, i * S * S * 4)
  const t = new THREE.DataArrayTexture(out, S, S, 8); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}
// ---------------------------------------------------------------- the one material
function material(kit, props, side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ roughness: .6, side }), cols = props.map(() => new THREE.Color(.5, .5, .5)), pr = props.map(p => new THREE.Vector4(...p)); m.userData.cols = cols
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uDet: kit.uDet, uFace: kit.uFace, uCol: { value: cols }, uProp: { value: pr } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 _mat; uniform vec3 uCol[13]; uniform vec4 uProp[13]; varying vec4 vTk, vTint, vPr;`).replace('#include <begin_vertex>', `#include <begin_vertex>
int slot = int(_mat.x * 15. + .5); vTint = vec4(uCol[slot], _mat.y * 15.); vPr = uProp[slot]; vTk = vec4(uv, _mat.zw);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uDet; uniform sampler2D uFace; varying vec4 vTk, vTint, vPr;`)
      .replace('#include <map_fragment>', `vec2 tk = vTk.xy, tx = dFdx(tk), ty = dFdy(tk); float ly = floor(vTint.a + .5), bare = step(7.5, ly); vec3 dt = mix(texture(uDet, vec3(tk, min(ly, 7.))).rgb, vec3(.5, .5, .8), bare);
float thread = smoothstep(.88, .95, dt.b); vec3 tint = vTint.rgb * mix(min(dt.b, .87) / .8, 1., thread); tint = mix(tint, vTint.rgb * 1.35 + .10, thread * .8); tint = mix(tint, vTint.rgb * 1.5 + .035, vTk.w);
if (vPr.w > .5) { vec3 f = texture(uFace, tk).rgb; tint = vTint.rgb * f * f * 2.; } diffuseColor.rgb = tint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPr.x + (.8 - min(dt.b, .87)) * .5 - vTk.w * .12, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPr.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, normal), b = cross(normal, q0), T = a * tx.x + b * ty.x, B = a * tx.y + b * ty.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d) * vPr.z * (1. - bare); vec2 n = dt.rg * 2. - 1.; normal = normalize(normal + (T * n.x + B * n.y) * k * faceDirection); }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vTk.z; reflectedLight.indirectSpecular *= vTk.z * vTk.z; reflectedLight.directDiffuse *= mix(1., vTk.z, .4); reflectedLight.directSpecular *= mix(1., vTk.z, .7);
if (vTint.a > 2.5 && vTint.a < 5.5) { float e = 1. - saturate(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * e * e * e * 1.2; }`)
  }
  m.customProgramCacheKey = () => 'tack'; return m
}
const BALL = new THREE.Sphere(new V3(0, 1.4, 0), 2.4)
function skinned(geometry, mat, skeleton, name) { const o = new THREE.SkinnedMesh(geometry, mat); o.name = name; o.bind(skeleton, new M4()); o.boundingSphere = BALL.clone(); o.castShadow = o.receiveShadow = true; return o }
const hex = (part, id) => get(part, id).hex
// A swatch on a screen is brighter than the same cloth or leather in sunlight, so deep colours are taken down and kept rich; pale ones are nearly left alone
function dye(c, h, deep = .62) { c.set(h || '#888'); const l = c.r * .2126 + c.g * .7152 + c.b * .0722, t = Math.min(1, Math.max(0, (l - .06) / .5)), k = deep + (.93 - deep) * t * t * (3 - 2 * t); for (const x of ['r', 'g', 'b']) c[x] = Math.max(.002, (l + (c[x] - l) * (1.16 - .1 * t)) * k); return c }

// ---------------------------------------------------------------- what the horse wears
const KNOWN = new WeakMap()      // horse's root bone -> its tack, so the stirrups can follow the rider's feet
export function makeTack(kit, skeleton, look, { quality = 1 } = {}) {
  const group = new THREE.Group(), mat = material(kit, TACK), c = mat.userData.cols, mesh = {}; let level = 0, now = look; group.name = 'tack'
  for (const [n, g] of Object.entries(kit.geo)) if (n !== 'own' && !n.startsWith('rider')) { mesh[n] = skinned(g.userData.parts ? share(g) : g, mat, skeleton, n); group.add(mesh[n]) }
  const self = {
    group, meshes: mesh, material: mat, ridden: false,
    setLook(l) {
      now = l; const on = (k, part) => dye(c[k], hex(part, l[part]))
      on(0, 'leather'); on(1, 'bridle'); on(2, 'cloth'); on(3, 'trim'); on(4, 'bonnet'); on(5, 'trim'); if (l.trim === l.bonnet) dye(c[5], hex('cloth', l.cloth)); on(6, 'boots'); c[7].set('#c6c9cd'); c[8].set('#161617'); c[9].set('#1b1a1a'); c[10].copy(c[0]).multiplyScalar(1.25).addScalar(.018); c[11].copy(c[0]).multiplyScalar(.72); c[12].set('#d8d4ca'); self.setLevel(level)
    },
    setLevel(n) {
      self.level = level = n; const far = n === 0 ? null : n === 1 ? 'tack1' : 'tack2', ears = now.bonnet !== 'none', legs = now.boots !== 'none'
      for (const k in mesh) mesh[k].visible = far ? k === far || (n === 1 && k === 'tack1s_' + now.saddle) : !/^tack\d/.test(k) && (k.startsWith('saddle_') ? k === 'saddle_' + now.saddle : k === 'bonnet' ? ears : k === 'boots' ? legs : k === 'stirrups' ? !self.ridden : true)
      if (far) { const g = mesh[far].geometry, [a, b, c] = g.userData.parts, from = ears ? 0 : a; g.setDrawRange(from, a + b + (legs ? c : 0) - from) }     // ears first, leg boots last, so either can be left off
    },
    // The rider's feet carry the stirrups about; with nobody up they hang still
    ride(on, by) { self.by = by; if (self.ridden !== on) { self.ridden = on; self.setLevel(level) } },
    dispose() { mat.dispose(); KNOWN.delete(skeleton.bones[0]) }
  }
  // if the reins are put away (somebody has come off), the horse's own stirrups come back
  if (mesh.core) mesh.core.onBeforeRender = () => { if (self.ridden && self.by && !self.by.visible) self.ride(false) }
  self.skeleton = skeleton; KNOWN.set(skeleton.bones[0], self); self.setLook(look); return self
}
// ---------------------------------------------------------------- the rider
export function makeRider(kit, look, { quality = 1 } = {}) {
  const group = new THREE.Group(), mat = material(kit, RIDER, THREE.DoubleSide), c = mat.userData.cols, bones = {}, list = [], mesh = {}, shade = {}, unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); let own = false; group.name = 'rider'
  for (const b of kit.bones) { const o = new THREE.Bone(); o.name = b.name; o.position.fromArray(b.at); bones[b.name] = o; list.push(o); (b.parent ? bones[b.parent] : group).add(o) }
  group.updateMatrixWorld(true); const inv = new M4().copy(group.matrixWorld).invert(), skeleton = new THREE.Skeleton(list, list.map(b => new M4().multiplyMatrices(inv, b.matrixWorld).invert())); let level = 0
  for (const [n, g] of Object.entries(kit.geo)) if (n.startsWith('rider')) { mesh[n] = skinned(g, mat, skeleton, n); group.add(mesh[n]) }
  // A wide horse opens the rider's legs: each swings out from the hip and the shin follows the knee, so the boots lie on the flaps and not in them. k is how much wider the horse is, .12 for a cob
  const keep = skeleton.boneInverses.map(m => m.clone()), where = n => new V3().setFromMatrixPosition(keep[list.indexOf(bones[n])]).negate(), move = (n, from, to, turn) => { const i = list.indexOf(bones[n]); skeleton.boneInverses[i].copy(keep[i]).multiply(m1.makeTranslation(to.x, to.y, to.z)).multiply(m1.makeRotationZ(turn)).multiply(m1.makeTranslation(-from.x, -from.y, -from.z)) }; let wide = 0
  function spread(k) {
    if (Math.abs(k - wide) < .002) return; wide = k
    for (const s of ['L', 'R']) { const e = s === 'L' ? 1 : -1, hip = where('r_thigh' + s), knee = where('r_shin' + s), foot = where('r_foot' + s), Z = new V3(0, 0, 1), a = Math.atan2(.25 * k * e, hip.y - knee.y), k2 = knee.clone().sub(hip).applyAxisAngle(Z, a).add(hip), b = Math.atan2(.31 * k * e - (k2.x - knee.x), knee.y - foot.y), f2 = foot.clone().sub(knee).applyAxisAngle(Z, b).add(k2); move('r_thigh' + s, hip, hip, a); move('r_shin' + s, knee, k2, b); move('r_foot' + s, foot, f2, 0) }
  }
  const caps = kit.geo.own && skinned(kit.geo.own, mat, skeleton, 'own'); if (caps) { caps.visible = caps.castShadow = false; group.add(caps) }      // rounded shoulders, only for the rider's own view
  KNOWN.set(list[0], { skeleton, spread })
  const self = {
    group, skeleton, bones, meshes: mesh, material: mat,
    setLook(l) {
      const on = (k, part, d) => dye(c[k], hex(part, l[part]), d); on(0, 'jacket', .56); on(1, 'hat'); on(2, 'breeches'); on(3, 'skin', .68); c[4].set('#f3f1ec'); c[5].set('#1b191a'); c[6].set('#121011'); c[7].set('#c6c9cd'); c[8].set({ 1: '#4a2f1d', 2: '#33201a', 3: '#1d1310', 4: '#140e0d', 5: '#0f0b0b' }[l.skin] || '#33201a'); c[9].copy(c[0]).multiplyScalar(.7).addScalar(.015); c[10].set('#191615'); c[11].copy(c[1]).multiplyScalar(.62); c[12].set('#ffffff')
    },
    setLevel(n) { level = n; for (const k in mesh) { mesh[k].visible = k === (n === 0 || !mesh.rider1 ? 'rider' : n === 1 || !mesh.rider2 ? 'rider1' : 'rider2'); if (shade[k]) shade[k].visible = own && mesh[k].visible } },
    // For the player's own rider, seen from the saddle: everything above the shoulders is left out of the picture but keeps its shadow
    setOwn(on) {
      for (const k of Object.keys(mesh)) { const o = mesh[k], g = kit.geo[k], n = g.userData.body; if (!n || !/^rider\d?$/.test(k)) continue
        if (on && !shade[k]) { o.userData.part = share(g); o.userData.part.setDrawRange(0, n); const h = share(g); h.setDrawRange(n, Infinity); shade[k] = skinned(h, unseen, skeleton, k + '_shadow'); shade[k].receiveShadow = false; group.add(shade[k]) }
        o.geometry = on ? o.userData.part : g }
      own = on; if (caps) caps.visible = on; mat.side = on ? THREE.FrontSide : THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide; mat.needsUpdate = true; self.setLevel(level)
    },
    dispose() { mat.dispose(); unseen.dispose(); skeleton.dispose() }
  }
  self.setLook(look); self.setLevel(0); return self
}
function share(g) { const o = new THREE.BufferGeometry(); o.attributes = g.attributes; o.index = g.index; o.userData = g.userData; return o }

// ---------------------------------------------------------------- everything that moves between horse and rider: reins, martingale straps, stirrups
const N = 16, BEND = [3, 3, 3, 3, 3, 4, 4, 3, 3, 3, 3, 3, 3], LOOP = BEND.reduce((a, b) => a + b, 1), STR = 8, LEA = 11, RI = 6, RING = .0335, LIE = .47
const SIDE = [-.5, -.42, .42, .5, .42, -.42], RISE = [0, .5, .5, 0, -.5, -.5], NS = [-1, -.35, .35, 1, .35, -.35], NH = [0, 1, 1, 0, -1, -1]
const A = new V3(), B = new V3(), C = new V3(), D = new V3(), F = new V3(), m1 = new M4(), m2 = new M4(), XYZ = ['x', 'y', 'z']
export function makeReins(kit, look, { quality = 1 } = {}) {
  const I = kit.info, le = I.leather, nk = I.neck, v = a => new V3(...a), bit = v(I.bit), chest = v(I.chest), hin = v(I.handIn), hout = v(I.handOut), eye = v(le.eye), fwd = v(le.fwd), lat = le.at.map(v), lup = le.up.map(v), group = new THREE.Group(), mat = material(kit, TACK), c = mat.userData.cols; group.name = 'reins'
  // six points round each strap: two for each broad face, one for each edge
  const strips = [N, N, LOOP, STR, STR, LEA, LEA], rings = strips.reduce((a, b) => a + b), torus = [ringShape(.0145, .002), ringShape(.0095, .0052)], tn = torus[0].pos.length / 3, tb = rings * RI, nv = tb + tn * 4, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), mt = new Uint8Array(nv * 4), idx = [], last = []; let q = 0
  strips.forEach((n, s) => { for (let i = 0; i < n; i++) for (let k = 0; k < RI; k++) { const x = (q + i) * RI + k; uv[x * 2 + 1] = [.02, .12, .88, .98, .88, .12][k]; const grip = s < 2 && i < 10; mt.set(grip ? [153, 102, 235, 0] : [s > 4 ? 0 : 17, 17, 235, 0], x * 4); if (grip) uv[x * 2 + 1] *= .35; if (i < n - 1) { const a = x, b = (q + i) * RI + (k + 1) % RI; ;(s > 4 ? last : idx).push(a, b, a + RI, b, b + RI, a + RI) } } q += n })
  for (let s = 0; s < 4; s++) { for (let i = 0; i < tn; i++) mt.set(s < 2 ? [119, 136, 255, 0] : [136, 136, 235, 0], (tb + s * tn + i) * 4); for (const i of torus[s >> 1].idx) idx.push(tb + s * tn + i) }
  const early = idx.length; idx.push(...last)      // stirrup leathers go last, so they can be left off when the lighter tack brings its own
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(nor, 3), U = new THREE.BufferAttribute(uv, 2); P.usage = Q.usage = U.usage = THREE.DynamicDrawUsage; g.setAttribute('position', P); g.setAttribute('normal', Q); g.setAttribute('uv', U); g.setAttribute('_mat', new THREE.BufferAttribute(mt, 4, true)); g.setIndex(idx)
  const plain = (geo, name) => { const o = new THREE.Mesh(geo, mat); o.name = name; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; group.add(o); return o }; plain(g, 'reins')
  const irons = [1, -1].map(s => { const o = plain(kit.iron, 'iron'); o.matrixAutoUpdate = false; o.userData.s = s; return o }), flip = new M4().makeScale(-1, 1, 1)
  const pts = Array.from({ length: Math.max(...strips) }, () => new V3()), wide = pts.map(() => new V3()), key = Array.from({ length: BEND.length + 1 }, () => new V3()), rings_ = Array.from({ length: 8 }, () => new V3()), pool = Array.from({ length: 12 }, () => new V3()), mats = {}, back = {}, swing = new V3(), sv = new V3(); let started = false, at = 0, tack = null, body
  const chain = ['body', 'chest', 'neck1', 'neck2', 'neck3', 'neck4', 'head'], along = ['chest', 'neck1', 'neck1', 'neck2', 'neck3', 'neck4', 'head'], limbs = ['r_handL', 'r_handR', 'r_footL', 'r_footR']; for (const n of [...chain, ...limbs]) { mats[n] = new M4(); back[n] = new M4() }
  // where a bone has taken its rest-pose points, in the group's frame
  function pose(b, out) { const p = b.parent; b.updateMatrix(); if (p?.isBone) { pose(p, out); out.multiply(b.matrix) } else out.copy(b.matrix); return out }
  function follow(b, name) { const s = KNOWN.get(rootOf(b))?.skeleton; let i = -1; if (s) { i = b.userData.i ?? (b.userData.i = s.bones.indexOf(b)) } pose(b, m1); if (i >= 0) mats[name].multiplyMatrices(m1, s.boneInverses[i]); else mats[name].copy(m1).multiply(m2.makeTranslation(...restOf(b))) }
  function widthAt(y, z) { const [y0, y1, z0, z1, ny, nz] = nk.box, a = (y - y0) / (y1 - y0) * (ny - 1), b = (z - z0) / (z1 - z0) * (nz - 1); if (a < 0 || b < 0 || a >= ny - 1 || b >= nz - 1) return 0; const i = a | 0, j = b | 0, u = a - i, w = b - j, W = nk.w, k = i * nz + j; return ((W[k] * (1 - w) + W[k + 1] * w) * (1 - u) + (W[k + nz] * (1 - w) + W[k + nz + 1] * w) * u) / 1000 }
  // keeps a point outside the neck. t runs 0 at the hand to 1 at the bit
  function outside(p, t, side, gap) { const n = along[Math.round(Math.min(6, Math.max(0, t * 6)))]; D.copy(p).applyMatrix4(back[n]); const w = widthAt(D.y, D.z); if (w > 0 && D.x * side < w + gap) { D.x = side * (w + gap); p.copy(D).applyMatrix4(mats[n]) } }
  // height of the crest along the neck, read off the same table
  const crestAt = z => { const [y0, y1, z0, z1, ny, nz] = nk.box, j = Math.round((z - z0) / (z1 - z0) * (nz - 1)); for (let i = ny - 1; i > 0; i--) if (nk.w[i * nz + j] > 0) return y0 + (i + .5) / (ny - 1) * (y1 - y0); return 1.8 }
  function ribbon(n, w, d) {     // lays pts[0..n) as a strap whose broad face looks along wide[i]
    let L = 0
    for (let i = 0; i < n; i++) {
      A.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); B.copy(wide[i]).addScaledVector(A, -wide[i].dot(A)).normalize(); C.crossVectors(A, B); if (i) L += pts[i].distanceTo(pts[i - 1]); const b = (at + i) * RI, p = pts[i]
      for (let k = 0; k < RI; k++) { const s = SIDE[k] * w, h = RISE[k] * d, x = (b + k) * 3, ns = NS[k], nh = NH[k], l = 1 / Math.hypot(ns, nh); pos[x] = p.x + C.x * s + B.x * h; pos[x + 1] = p.y + C.y * s + B.y * h; pos[x + 2] = p.z + C.z * s + B.z * h; nor[x] = (C.x * ns + B.x * nh) * l; nor[x + 1] = (C.y * ns + B.y * nh) * l; nor[x + 2] = (C.z * ns + B.z * nh) * l; uv[(b + k) * 2] = L * 10 }
    }
    at += n
  }
  // a smooth line through key[0..n)
  function through(n, m) { for (let i = 0; i < m; i++) { const s = i / (m - 1) * (n - 1), k = Math.min(n - 2, s | 0), f = s - k, a = key[Math.max(0, k - 1)], b = key[k], d = key[k + 1], e = key[Math.min(n - 1, k + 2)], p = pts[i], f2 = f * f, f3 = f2 * f, h = (a, b, d, e) => .5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f2 + (3 * b - a - 3 * d + e) * f3); p.set(h(a.x, b.x, d.x, e.x), h(a.y, b.y, d.y, e.y), h(a.z, b.z, d.z, e.z)) } }
  // the same through keys at uneven distances, with more points where it bends hard. It can't overshoot, so the leather never kinks
  function supple() {
    let i = 0; const step = (a, b) => Math.max(1e-4, Math.sqrt(a.distanceTo(b)))
    for (let k = 0; k < BEND.length; k++) {
      const p1 = key[k], p2 = key[k + 1], p0 = k ? key[k - 1] : A.copy(p1).multiplyScalar(2).sub(p2), p3 = k < BEND.length - 1 ? key[k + 2] : B.copy(p2).multiplyScalar(2).sub(p1), t1 = step(p0, p1), t2 = t1 + step(p1, p2), t3 = t2 + step(p2, p3)
      for (let j = 0; j < BEND[k] + (k === BEND.length - 1 ? 1 : 0); j++) { const t = t1 + (t2 - t1) * j / BEND[k], p = pts[i++]; for (const x of XYZ) { const a = (p0[x] * (t1 - t) + p1[x] * t) / t1, b = (p1[x] * (t2 - t) + p2[x] * (t - t1)) / (t2 - t1), c = (p2[x] * (t3 - t) + p3[x] * (t - t2)) / (t3 - t2), d = (a * (t2 - t) + b * t) / t2, e = (b * (t3 - t) + c * (t - t1)) / (t3 - t1); p[x] = (d * (t2 - t) + e * (t - t1)) / (t2 - t1) } }
    }
  }
  const self = {
    group, material: mat,
    setLook(l) { dye(c[0], hex('leather', l.leather)); dye(c[1], hex('bridle', l.bridle)); c[7].set('#c6c9cd'); c[8].set('#161617'); c[9].copy(c[1]).multiplyScalar(.62).addScalar(.004) },
    update(h, r, slack = 0) {
      for (const n of chain) { follow(h[n], n); back[n].copy(mats[n]).invert() } const free = !r || rootOf(r.r_handL).parent?.visible === false; tack ||= KNOWN.get(rootOf(h.body)); at = 0      // free: nobody is up, so the reins lie on the neck
      if (!free) { if (tack) KNOWN.get(rootOf(r.r_handL))?.spread?.(tack.skeleton.boneInverses[body ??= tack.skeleton.bones.indexOf(h.body)].elements[0] - 1); for (const n of limbs) follow(r[n], n) }
      const centre = pool[0].copy(chest).applyMatrix4(mats.chest)
      for (let e = 0; e < 2; e++) {
        const side = e ? -1 : 1, hand = e ? mats.r_handR : mats.r_handL, a = pool[1], b = pool[2].set(bit.x * side, bit.y, bit.z).applyMatrix4(mats.head), top = pool[3]; if (free) { a.set(.034 * side, crestAt(LIE) + .004, LIE + .02).applyMatrix4(mats.neck1); top.set(.024 * side, crestAt(LIE) + .013, LIE).applyMatrix4(mats.neck1) } else { a.set(hin.x * side, hin.y, hin.z).applyMatrix4(hand); top.set(hout.x * side, hout.y, hout.z).applyMatrix4(hand) }
        // from the back of the bit ring. The martingale's ring sits on the rein and only pulls on it when the head comes up too high
        F.subVectors(a, b).setLength(RING); b.add(F); F.subVectors(b, a); let t = Math.min(.62, Math.max(.36, D.subVectors(centre, a).dot(F) / F.lengthSq())); const p = pool[4].copy(a).addScaledVector(F, t); p.y -= .012 + slack * .05; D.subVectors(p, centre); const len = D.length(); if (len > .60) p.copy(centre).addScaledVector(D, .60 / len)
        for (let i = 0; i < N; i++) { if (!i) { pts[0].lerpVectors(a, top, .45); continue } const s = (i - 1) / (N - 2), k = s < t ? s / t : (s - t) / (1 - t); s < t ? pts[i].lerpVectors(a, p, k) : pts[i].lerpVectors(p, b, k); pts[i].y -= (.006 + slack * .055) * 4 * k * (1 - k) }
        for (let it = 0; it < 3; it++) { for (let i = 2; i < N - 1; i++) outside(pts[i], (i - 1) / (N - 2), side, .008); for (let i = 2; i < N - 1; i++) { const x = pts[i], y = pts[i - 1], z = pts[i + 1]; x.x = x.x * .5 + (y.x + z.x) * .25; x.z = x.z * .5 + (y.z + z.z) * .25; x.y = x.y * .7 + (y.y + z.y) * .15 } }
        for (let i = 2; i < N - 1; i++) outside(pts[i], (i - 1) / (N - 2), side, .006); for (let i = 0; i < N; i++) wide[i].set(side, .12, 0)
        const j = Math.min(N - 2, Math.max(2, Math.round(t * (N - 2)) + 1)); rings_[e * 2].copy(pts[j]); rings_[e * 2 + 1].subVectors(pts[j + 1], pts[j - 1]).normalize(); const st = N - 4; rings_[4 + e * 2].copy(pts[st]); rings_[5 + e * 2].subVectors(pts[st + 1], pts[st - 1]).normalize(); ribbon(N, .0165, .0036)
      }
      // the spare end: up out of the fist, over the first finger, down the near side in a loop, then back over the crest to the other hand
      if (free) for (let i = 0; i < LOOP; i++) { const k = i / (LOOP - 1) * Math.PI, x = Math.cos(k), y = Math.sin(k); pts[i].set(x * .026, crestAt(LIE) + .011 + y * .007, LIE).applyMatrix4(mats.neck1); wide[i].set(x * .7, .5 + y, 0) }
      else {
        const l0 = pool[9].copy(hout).applyMatrix4(mats.r_handL), r0 = pool[10].set(-hout.x, hout.y, hout.z).applyMatrix4(mats.r_handR), ul = F.copy(l0).sub(pool[11].copy(hin).applyMatrix4(mats.r_handL)).normalize(), ur = pool[8].copy(r0).sub(pool[11].set(-hin.x, hin.y, hin.z).applyMatrix4(mats.r_handR)).normalize()
        const mid = D.copy(l0).add(r0).multiplyScalar(.5).applyMatrix4(back.neck1), zc = Math.min(.72, Math.max(.36, mid.z + .05)), low = pool[5].set(.225, 1.53 + (zc - .39) * .55, zc + .01).applyMatrix4(zc > .5 ? mats.neck1 : mats.chest); if (!started) { swing.copy(low); started = true } sv.addScaledVector(A.subVectors(low, swing), 95 / 60).multiplyScalar(.90); swing.addScaledVector(sv, 1 / 60); if (swing.distanceTo(low) > .12) swing.sub(low).setLength(.12).add(low)
        const crest = pool[11].set(0, crestAt(zc) + .020, zc).applyMatrix4(zc > .55 ? mats.neck2 : mats.neck1), put = (k, p, u, up, x, y, z) => key[k].copy(p).addScaledVector(u, up).add(A.set(x, y, z))
        put(0, l0, ul, -.014, 0, 0, 0); put(1, l0, ul, .012, .002, 0, .003); put(2, l0, ul, .030, .020, 0, .012); put(3, l0, ul, .018, .050, 0, .024); key[4].copy(l0).lerp(swing, .30).add(A.set(.034, .004, .018)); key[5].copy(swing).add(A.set(-.012, .085, -.030)); key[6].copy(swing).add(A.set(0, .018, -.026)); key[7].copy(swing).add(A.set(0, .018, .026)); key[8].copy(swing).add(A.set(-.012, .085, .032))
        key[9].copy(crest).lerp(swing, .42).add(A.set(.034, .012, .012)); key[10].copy(crest).add(A.set(.030, -.004, .002)); put(11, r0, ur, .020, .034, 0, .026); key[11].y = Math.max(key[11].y, crest.y + .004); put(12, r0, ur, .024, .008, 0, .010); put(13, r0, ur, -.014, 0, 0, 0); supple()
        const last = LOOP - 1; for (let it = 0; it < 2; it++) { for (let i = 4; i < last - 6; i++) if (pts[i].x > .02) outside(pts[i], i > LOOP * .55 ? .17 : 0, 1, .010); for (let i = 3; i < last - 2; i++) pts[i].multiplyScalar(2).add(pts[i - 1]).add(pts[i + 1]).multiplyScalar(.25) }
        // the flat of the strap faces away from whatever it bends round: the finger by each hand, the neck in between
        for (let i = 0; i <= last; i++) { const p = pts[i], k = Math.min(1, Math.max(0, (i < last / 2 ? i - 7 : last - 7 - i) / 5)), q = i < last / 2 ? l0 : r0; wide[i].set((p.x - q.x - .026) * 28, (p.y - q.y + .006) * 28, 0).multiplyScalar(1 - k); wide[i].x += k * (.5 + p.x * 8); wide[i].y += k * Math.max(0, p.y - crest.y + .19) * 7 }
      }
      ribbon(LOOP, .0165, .0036)
      // martingale: from the chest up to a ring on each rein
      for (let s = 0; s < 2; s++) { const p = rings_[s * 2], side = s ? -1 : 1, sag = .4 * Math.max(.15, 1 - p.distanceTo(centre) / .62); for (let i = 0; i < STR; i++) { const k = i / (STR - 1); pts[i].lerpVectors(centre, p, k); pts[i].y -= sag * k * (1 - k); if (i) outside(pts[i], .10 + k * .25, side, .007); wide[i].set(side * .8, 0, .6) } pts[STR - 1].copy(p).y -= .013; ribbon(STR, .0145, .003) }
      // stirrup leathers: out from under the skirt, down the flap, then to wherever the foot is
      const rode = !free && pool[6].copy(eye).applyMatrix4(mats.r_footL).distanceTo(pool[7].copy(eye).applyMatrix4(mats.body)) < .3; tack?.ride?.(rode, group); const mine = !tack?.level; g.setDrawRange(0, mine ? Infinity : early)
      for (let e = 0; e < 2; e++) {
        const side = e ? -1 : 1, foot = e ? mats.r_footR : mats.r_footL; irons[e].visible = rode && mine; irons[e].matrix.copy(foot); if (e) irons[e].matrix.multiply(flip); irons[e].matrixWorldNeedsUpdate = true
        for (let i = 0; i < 6; i++) key[i].set(lat[i].x * side, lat[i].y, lat[i].z).applyMatrix4(mats.body); const end = key[7].set(eye.x * side, eye.y, eye.z).applyMatrix4(foot); if (!rode) end.copy(key[5]); key[6].copy(key[5]).lerp(end, .62); key[6].x += .004 * side; through(8, LEA); F.set(fwd.x * side, fwd.y, fwd.z).transformDirection(foot)
        for (let i = 0; i < LEA; i++) { const k = i / (LEA - 1), j = Math.min(5, Math.round(k * 7)), tw = Math.max(0, (k - .6) / .4); wide[i].set(lup[j].x * side, lup[j].y, lup[j].z).transformDirection(mats.body).lerp(F, tw * tw * (3 - 2 * tw)) } ribbon(LEA, .0245, .0052)
      }
      for (let s = 0; s < 4; s++) { const p = rings_[s * 2], T = rings_[s * 2 + 1], { pos: tp, nor: tq } = torus[s >> 1], flat = s > 1 ? .55 : 1; A.set(0, 1, 0).addScaledVector(T, -T.y).normalize(); B.crossVectors(T, A); for (let i = 0; i < tn; i++) { const x = tp[i * 3] * flat, y = tp[i * 3 + 1], z = tp[i * 3 + 2], k = (tb + s * tn + i) * 3, a = tq[i * 3], b = tq[i * 3 + 1], d = tq[i * 3 + 2]; pos[k] = p.x + B.x * x + A.x * y + T.x * z; pos[k + 1] = p.y + B.y * x + A.y * y + T.y * z; pos[k + 2] = p.z + B.z * x + A.z * y + T.z * z; nor[k] = B.x * a + A.x * b + T.x * d; nor[k + 1] = B.y * a + A.y * b + T.y * d; nor[k + 2] = B.z * a + A.z * b + T.z * d } }
      P.needsUpdate = Q.needsUpdate = U.needsUpdate = true
    },
    dispose() { g.dispose(); mat.dispose(); tack?.ride?.(false) }
  }
  self.setLook(look); return self
}
export const bindOf = b => { const s = KNOWN.get(rootOf(b)).skeleton; return s.boneInverses[s.bones.indexOf(b)] }      // for checking
const rootOf = b => { while (b.parent?.isBone) b = b.parent; return b }
const REST = new WeakMap(), restOf = b => { let v = REST.get(b); if (!v) { v = [0, 0, 0]; for (let p = b; p?.isBone; p = p.parent) { v[0] -= p.position.x; v[1] -= p.position.y; v[2] -= p.position.z } REST.set(b, v) } return v }
function ringShape(R, r) { const pos = [], nor = [], idx = [], n = 14, k = 6; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i / n * Math.PI * 2, b = j / k * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), c = Math.cos(b); pos.push(x * (R + r * c), y * (R + r * c), r * Math.sin(b)); nor.push(x * c, y * c, Math.sin(b)); const e = i * k + j, f = i * k + (j + 1) % k, g = (i + 1) % n * k + j, h = (i + 1) % n * k + (j + 1) % k; idx.push(e, f, g, f, h, g) } return { pos, nor, idx } }
