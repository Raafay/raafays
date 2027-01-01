// The dragon: its hide, how it moves on the ground and in the air, and the rider on its back.
//   const kit = await loadDragon(url);  const d = new Dragon(kit, horseKit, look, { tack, makeRider });  each frame: d.step(dt, s)
// The shape is made by the scripts in making/dragon: no pictures, only points. Scales, wings and eyes are all painted in the shader.
// Angles are in radians. A dragon's own frame is metres, Y up, facing +Z, its left +X, the same as a horse's.
import { Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Mover } from '../move/move.js'
const { PI, sin, cos, max, min, abs, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), ease = (t, dt) => 1 - Math.exp(-dt / t)

export async function loadDragon(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), from = 4 + n
  await MeshoptDecoder.ready; const levels = head.levels.map(({ n, t, rows, idx }) => { const g = new BufferGeometry(), open = ([at, l], size) => { const o = new Uint8Array(n * size); MeshoptDecoder.decodeVertexBuffer(o, n, size, new Uint8Array(b, from + at, l)); return o.buffer }
    const q = new Int16Array(open(rows[0], 8)), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = q[i * 4 + k] / 4000; const put = (name, a, k, norm) => g.setAttribute(name, new BufferAttribute(a, k, norm))
    put('position', p, 3); put('hide', new Uint16Array(open(rows[1], 4)), 2); put('normal', new Int8Array(open(rows[2], 4)), 4, true); put('much', new Uint8Array(open(rows[3], 4)), 4, true); put('skinIndex', new Uint8Array(open(rows[4], 4)), 4); put('skinWeight', new Uint8Array(open(rows[5], 4)), 4, true)
    const i = new Uint8Array(t * 6); MeshoptDecoder.decodeIndexBuffer(i, t * 3, 2, new Uint8Array(b, from + idx[0], idx[1])); g.setIndex(new BufferAttribute(new Uint16Array(i.buffer), 1)); g.computeBoundingSphere(); return g })
  return { ...head, levels }
}

// Four dragons. back and hide: its scales above and at the sides; belly; skin: the wings; horn; eye; glow: what it breathes
export const DRAGONS = {
  fire: { name: 'Fire dragon', back: '#5e1210', hide: '#b02a1c', belly: '#e0a25a', skin: '#d8582a', horn: '#2c2420', eye: '#ffc12e', glow: '#ff7a1e' },
  ice: { name: 'Ice dragon', back: '#1d4f86', hide: '#5fa6d8', belly: '#e4f2f8', skin: '#a9dcf2', horn: '#dfeaf0', eye: '#46d4ff', glow: '#9fe4ff' },
  forest: { name: 'Forest dragon', back: '#1e4a22', hide: '#4f9a3c', belly: '#d9d08a', skin: '#a6bf45', horn: '#4a3520', eye: '#ffd54a', glow: '#b6f24a' },
  night: { name: 'Night dragon', back: '#14122e', hide: '#3b2f78', belly: '#9a86d6', skin: '#7a4fc4', horn: '#c9b36a', eye: '#ff7ad9', glow: '#c77dff' }
}

const HEAD = /* glsl */`
varying vec2 vHide; varying vec2 vMuch; varying float vShade; varying vec3 vRest; flat varying float vKind; uniform vec3 cBack, cHide, cBelly, cSkin, cHorn, cEye, cLeather; uniform float bare;
float dh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float dn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dh(i), dh(i + vec2(1, 0)), f.x), mix(dh(i + vec2(0, 1)), dh(i + 1.), f.x), f.y); }
// one layer of overlapping scales. x: how high the hide stands, y: this scale's own shade, z: how much of it can still be made out from here
vec3 scales(vec2 st, float size) {
  vec2 q = vec2(st.y, st.x * 1.12) / size; float seen = 1. - smoothstep(.28, .75, max(length(dFdx(q)), length(dFdy(q)))); if (seen < .01) return vec3(.5, .5, 0.);
  float best = 0., own = .5; for (int j = 0; j < 2; j++) { float row = floor(q.y) + float(j); vec2 c = vec2(floor(q.x - mod(row, 2.) * .5) + .5 + mod(row, 2.) * .5, row); vec2 d = q - c; float r = length(vec2(d.x * 1.02, max(0., -d.y) * .86 + max(0., d.y) * 1.3)), h = (1. - smoothstep(.40, .60, r)) * (.62 - .5 * d.y) + (j == 0 ? .0 : .0); if (h > best) { best = h; own = dh(c + 3.); } }
  return vec3(best, own, seen);
}
vec3 dLook; float dRough, dMetal, dBump, dThin, dGlow;
void dragonLook(float side) {
  dRough = .55; dMetal = 0.; dBump = 0.; dThin = 0.; dGlow = 0.; vec2 st = vHide; float n1 = dn(vRest.zy * 2.3 + vRest.x), n2 = dn(vRest.zy * 9. + vRest.x * 7.);
  if (vKind < .5) { float big = smoothstep(.35, .62, vMuch.x), belly = smoothstep(.25, .7, vMuch.y); vec3 a = scales(st, .125), b = scales(st, .062), s = mix(b, a, big); float top = smoothstep(.2, .95, 1. - st.y / (st.x > 29. && st.x < 40. ? .62 : 1.35)) * step(vMuch.y, .5), plate = fract(st.x / .15), rim = smoothstep(0., .14, plate) * smoothstep(1., .8, plate), seen = 1. - smoothstep(.2, .6, fwidth(st.x / .15));
    dLook = mix(cHide, cBack, clamp(top * .9 + (n1 - .5) * .8, 0., 1.)); dLook *= mix(1., mix(.45, 1.28, s.x) * (.86 + .28 * s.y), s.z) * (.86 + .28 * n2); vec3 under = cBelly * mix(1., .52 + .56 * rim, seen) * (.9 + .2 * n2); dLook = mix(dLook, under, belly); dBump = mix(s.x * s.z * mix(.011, .02, big), rim * seen * .02, belly); dRough = mix(.46, .6, belly) + .14 * (1. - s.x * s.z); }
  else if (vKind < 1.5) { float t = vHide.x, ring = .5 + .5 * sin(t * 60. + n2 * 3.); dLook = mix(cHorn * .55, mix(cHorn, vec3(.85, .8, .7), .35), smoothstep(.0, .95, t)) * (.84 + .2 * ring); dRough = .36; dBump = ring * .003; }
  else if (vKind < 2.5) { vec2 w = vHide; float vein = 1. - smoothstep(.0, .09, abs(fract(w.x * 3. + .25 * sin(w.y * 5. + w.x * 9.) + .5) - .5)), fine = 1. - smoothstep(0., .12, abs(dn(w * vec2(9., 16.)) - .5)); dLook = mix(cSkin * .62, cSkin, smoothstep(0., .8, w.y)) * (.84 + .3 * n1) * (1. - .28 * vein * (1. - w.y * .6)) * (1. - .14 * fine); dThin = .75; dRough = .62; dBump = (vein * .6 + fine * .4) * .006; }
  else if (vKind < 3.5) { dLook = cLeather * (.8 + .35 * n2); dRough = .58; float e = min(min(vHide.x, 1. - vHide.x), min(vHide.y, 1. - vHide.y)); dLook *= .6 + .4 * smoothstep(.0, .05, e); dLook = mix(dLook, vec3(.55, .46, .3), .6 * smoothstep(.012, .004, abs(e - .07)) * step(.5, fract((vHide.x + vHide.y) * 26.))); }
  else if (vKind < 4.5) { vec2 e = vHide - 2.; float r = length(e), slit = length(vec2(e.x * 1.75, e.y * .95)), ray = .8 + .35 * dn(vec2(atan(e.x, e.y) * 7., 2.)); vec3 iris = mix(cEye * 1.15, cEye * vec3(.75, .42, .25), smoothstep(.2, .62, r)) * ray; dLook = mix(iris, vec3(.012), 1. - smoothstep(.34, .38, slit)); dLook = mix(dLook, vec3(.02), smoothstep(.66, .72, r)); dGlow = (1. - smoothstep(.6, .7, r)) * smoothstep(.34, .4, slit) * .5; if (vMuch.x < .05) dLook = vec3(.02); dRough = .06; float glint = 1. - smoothstep(.07, .1, length(e - vec2(-.17, .2))); dLook = mix(dLook, vec3(.95), glint); dGlow += glint * .5; float lid = smoothstep(.43, .47, e.y + .12 * e.x + e.x * e.x * .5); dLook = mix(dLook, mix(cHide, cBack, .6) * .8, lid); dGlow *= 1. - lid; dRough = mix(dRough, .5, lid); } // a lid, a wide pupil and a catch of light make it look kind
  else { dLook = vec3(.62, .55, .42); dRough = .3; dMetal = .85; }
  dLook *= mix(.35, 1., vShade);
}`
function hide(colours) {
  const u = Object.fromEntries(['cBack', 'cHide', 'cBelly', 'cSkin', 'cHorn', 'cEye', 'cLeather'].map(k => [k, { value: new Color() }])); u.bare = { value: 0 }
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .5, side: DoubleSide }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); const V = (a, b) => { s.vertexShader = s.vertexShader.replace(a, b) }, F = (a, b) => { if (!s.fragmentShader.includes(a)) console.warn('dragon: no', a); s.fragmentShader = s.fragmentShader.replace(a, b) }
    V('#include <common>', '#include <common>\nattribute vec2 hide; attribute vec4 much; varying vec2 vHide; varying vec2 vMuch; varying float vShade; varying vec3 vRest; flat varying float vKind;'); V('#include <begin_vertex>', '#include <begin_vertex>\nvHide = hide / 1000.; vMuch = much.xy; vKind = floor(much.z * 255. + .5); vShade = much.w; vRest = position;')
    F('#include <common>', '#include <common>' + HEAD); F('#include <map_fragment>', 'dragonLook(1.); diffuseColor.rgb = dLook;'); F('#include <roughnessmap_fragment>', 'float roughnessFactor = dRough;'); F('#include <metalnessmap_fragment>', 'float metalnessFactor = dMetal;')
    F('#include <normal_fragment_maps>', `if (dBump != 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dB = vec2(dFdx(dBump), dFdy(dBump)); dB = clamp(dB, -.02, .02); normal = normalize(abs(det) * normal - sign(det) * (dB.x * r1 + dB.y * r2)); }`)
    F('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n  if (dThin > 0.) { float behind = max(0., dot(-normal, directLight.direction)), through = pow(max(0., dot(-geometryViewDir, directLight.direction)), 3.); reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.25, .95, .7) * dThin * (behind * .8 + through * .8); } // sun through the wings`)
    F('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= mix(.55, 1., vShade); totalEmissiveRadiance += dLook * dGlow;')
  }; m.customProgramCacheKey = () => 'clear-round dragon'; m.userData.u = u; return m
}

/* ---------- small sums ---------- */
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), v5 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
const spring = (o, to, w, z, dt) => { const n = Math.ceil(dt / .014), h = dt / n; for (let i = 0; i < n; i++) { o.v += (w * w * (to - o.x) - 2 * z * w * o.v) * h; o.x += o.v * h } return o.x }, S = () => ({ x: 0, v: 0 })

// The rider's own movement comes from the horse's Mover, sitting quietly on a horse that isn't drawn. Feet go to the dragon's stirrups and hands to the handle.
class Seat extends Mover {
  constructor(...a) { super(...a); this.feet = [new Vector3(.60, 1.315, .03), new Vector3(-.60, 1.315, .03)]; this.hold = [new Vector3(.085, 2.10, .325), new Vector3(-.085, 2.10, .325)] }
  rider(dt, s) { super.rider(dt, s); const R = this.R, B = this.at.body, p = { x: 0, y: 0, z: 0 }, Q = (t, v) => { const q = this.body, c = v2.set(v.x - B.x, v.y - B.y, v.z - B.z).applyQuaternion(q1.set(q.x, q.y, q.z, q.w)); t.x = c.x + this.bp.x; t.y = c.y + this.bp.y; t.z = c.z + this.bp.z; return t }
    ;['L', 'R'].forEach((k, i) => { this.join(p, R.p, R.q, 'r_hips', 'r_thigh' + k); this.limb('r_thigh' + k, 'r_shin' + k, 'r_foot' + k, p, Q({}, this.feet[i]), this.body, R.q, 0); const busy = i && (s.pat > .05 || s.wave > .05); if (busy) return; this.join(p, R.cp, R.cq, 'r_chest', 'r_upperArm' + k); this.limb('r_upperArm' + k, 'r_foreArm' + k, 'r_hand' + k, p, Q({}, this.hold[i]), this.body, R.cq, 1) }) }
}

export const SEAT = { y: 1.72, z: -.09 }
export class Dragon {
  constructor(kit, horse, look, { rider, dragon = 'fire' } = {}) {
    this.kit = kit; this.group = new Group(); this.group.name = 'dragon'; this.level = -1; this.bones = {}; const list = kit.bones.map(({ n, p, at }) => { const b = new Bone(); b.name = n; const q = p < 0 ? [0, 0, 0] : kit.bones[p].at; b.position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]); this.bones[n] = b; return b }); kit.bones.forEach(({ p }, i) => { if (p >= 0) list[p].add(list[i]) })
    this.at = Object.fromEntries(kit.bones.map(b => [b.n, new Vector3(...b.at)])); this.group.add(list[0]); list[0].updateMatrixWorld(true); this.skeleton = new Skeleton(list, kit.bones.map(({ at }) => new Matrix4().makeTranslation(-at[0], -at[1], -at[2]))); this.material = hide()
    this.meshes = kit.levels.map(g => { const m = new SkinnedMesh(g, this.material); m.bind(this.skeleton, new Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; this.group.add(m); return m })
    // the rider sits in the chest's own frame
    const ghost = {}; for (const b of horse.bones) { const o = new Bone(); ghost[b.name] = o; const p = b.parent && horse.bones.find(q => q.name === b.parent); o.position.set(b.at[0] - (p ? p.at[0] : 0), b.at[1] - (p ? p.at[1] : 0), b.at[2] - (p ? p.at[2] : 0)); if (p) ghost[b.parent].add(o) }
    this.rider = rider; this.seat = new Group(); const C = this.at.chest; this.off = new Vector3(0, kit.seat[1] - SEAT.y, kit.seat[2] - SEAT.z); this.seat.position.set(this.off.x - C.x, this.off.y - C.y, this.off.z - C.z); this.bones.chest.add(this.seat); this.seat.add(rider.group); this.mover = new Seat(ghost, rider.bones); this.still = { x: 0, z: 0, y: 0, heading: 0, speed: 0, turn: 0, gait: 0, phase: 0, lead: 1, collect: 0, near: null, air: null, landed: 99, trail: null, refuse: 0, fall: 0, look: { yaw: 0, pitch: 0 }, idle: 0, pat: 0, wave: 0, ground: () => 0 }
    this.view = { eye: { x: 0, y: 3.5, z: .5, pitch: 0, roll: 0 } }; this.onStep = null; this.time = Math.random() * 20; this.ph = 0; this.fold = 1; this.lift = S(); this.neckX = S(); this.neckY = S(); this.tail = Array.from({ length: 8 }, () => [S(), S()]); this.mouth = S(); this.breath = 0; this.gaze = { at: 2, y: 0, p: 0 }; this.fresh = true; this.lean = 0
    this.legs = ['L', 'R'].flatMap((k, i) => [this.leg(['shoulder', 'elbow', 'wrist', 'hand'], k, 1 - 2 * i, false), this.leg(['hip', 'knee', 'ankle', 'foot'], k, 1 - 2 * i, true)]); this.G = Object.fromEntries(Object.keys(this.bones).map(n => [n, new Quaternion()])); this.P = Object.fromEntries(Object.keys(this.bones).map(n => [n, new Vector3()]))
    // wings: which way each bone points when it's spread, and when it's folded away
    const A = this.at, dir = (a, b) => v1.subVectors(b, a).normalize().clone(), tip = { a: [6.95, 3.30, -.45], b: [6.2, 2.95, -2.45], c: [4.95, 2.62, -3.5], d: [3.15, 2.45, -3.7] }; this.wings = [1, -1].map(side => { const k = side > 0 ? 'L' : 'R', m = v => v.clone().setX(v.x * side), D = [], add = (n, b, x, y, z, lag) => D.push({ n: n + k, open: dir(A[n + k], b), shut: new Vector3(x * side, y, z).normalize(), lag, up: n })
      add('wingA', A['wingB' + k], .30, .52, -1, 0); add('wingB', A['wingC' + k], .16, .26, 1, .09); add('wingC', new Vector3((A['wingC' + k].x + side), A['wingC' + k].y, A['wingC' + k].z - .25), .05, -.20, -1, .14); for (const [f, x, y] of [['a', .02, -.16], ['b', .09, -.24], ['c', .15, -.32], ['d', .2, -.42]]) { const t = m(new Vector3(...tip[f])); add('f' + f + '1', A['f' + f + '2' + k], x, y, -1, .17); add('f' + f + '2', t, x * .4, y - .05, -1, .24) } return { side, D } })
    this.setLook(look, dragon); this.setLevel(0)
  }
  leg(n, k, side, hind) { const A = this.at, b = n.map(m => m + k); return { b, side, hind, c: 0, down: true, hip: A[b[0]], a: A[b[0]].distanceTo(A[b[1]]), l: A[b[1]].distanceTo(A[b[2]]), d1: v1.subVectors(A[b[1]], A[b[0]]).normalize().clone(), d2: v1.subVectors(A[b[2]], A[b[1]]).normalize().clone(), d3: v1.subVectors(A[b[3]], A[b[2]]).normalize().clone(), foot: A[b[2]].clone(), x: 0, y: 0, z: 0, tilt: 0 } }
  setLook(look, which = this.which) { this.which = which; this.look = look; const c = DRAGONS[which] || DRAGONS.fire, u = this.material.userData.u; for (const [k, v] of [['cBack', c.back], ['cHide', c.hide], ['cBelly', c.belly], ['cSkin', c.skin], ['cHorn', c.horn], ['cEye', c.eye]]) u[k].value.set(v); u.cLeather.value.set('#4a2a18'); this.rider.setLook?.(look) }
  setLevel(n) { if (n === this.level) return; this.level = n; const l = n < 1 ? 0 : n < 2 ? 1 : n < 3 ? 1 : 2; this.meshes.forEach((m, i) => { m.visible = i === l }); this.rider.setLevel?.(n) }
  own(on) { if (on !== this.mine) { this.mine = on; this.rider.setOwn?.(on) } }
  place(s) { this.group.position.set(s.x, s.y, s.z); this.group.rotation.set(-(s.pitch || 0), s.heading, s.roll || 0, 'YXZ') }
  dispose() { this.group.removeFromParent(); this.material.dispose(); this.skeleton.dispose(); this.rider.dispose?.() }

  step(dt, s) {
    dt = clamp(dt, 1e-4, .1); this.time += dt; this.place(s); const f = this.fresh, fly = clamp(s.fly || 0, 0, 1), v = abs(s.speed), B = this.bones, A = this.at, t = this.time, idle = fly < .1 && v < .1, b = (s.beat || 0) * 2 * PI, work = s.work ?? 0
    // ---- the body: a slow roll from side to side at a walk, a bound at a gallop, and in the air a rise with each beat of the wings
    const long = 2.3 + .46 * v, run = sm((s.gait - 2.2) / 1.2); if (!f && fly < .9) this.ph = (this.ph + v * dt / long + (v < .3 ? abs(s.turn) * dt * .35 : 0)) % 1; const p = this.ph * 2 * PI, g = 1 - fly, move = g * clamp(v / 1.5, 0, 1)
    const breathe = sin(t * 1.5) * .012 * (1 - clamp(v / 4, 0, 1) * .6), bob = move * (lerp(sin(p * 2) * .035, sin(p) * .15, run)), heave = fly * work * -.22 * sin(b - .3), hop = s.air ? 4 * (s.air.t / s.air.dur) * (1 - s.air.t / s.air.dur) * (s.air.rise + .5) : 0, y = breathe + bob + heave - .05 * run * g + hop, pitch = move * lerp(0, cos(p) * .11, run) + fly * (.05 - .06 * work * cos(b)), roll = move * (1 - run) * sin(p) * .035, yaw = move * (1 - run) * sin(p) * .03
    this.lean += (clamp(-s.turn * v * .018, -.14, .14) * g - this.lean) * (f ? 1 : ease(.15, dt)); B.root.position.set(0, A.root.y + y, A.root.z); B.root.quaternion.setFromEuler(E.set(-pitch * 0 + pitch, yaw, roll + this.lean, 'YXZ')); B.chest.quaternion.setFromEuler(E.set(-pitch * .3 + run * move * cos(p + .6) * .08, clamp(s.turn * .10, -.15, .15), -roll * .6, 'YXZ')); B.hips.quaternion.setFromEuler(E.set(-pitch * .3 - run * move * cos(p - .6) * .12, clamp(-s.turn * .10, -.15, .15), -roll * 1.4, 'YXZ'))
    this.know('root'); this.know('chest'); this.know('hips')
    for (const l of this.legs) this.limb(l, dt, s, fly, run, long, v)
    // ---- neck and head: carried in an S on the ground, stretched out ahead in the air. It looks where it's going, or about when it stands
    const z = this.gaze; z.at -= dt; if (z.at < 0) { z.at = 2 + 4 * Math.random(); z.y = (Math.random() - .5) * 1.5; z.p = (Math.random() - .5) * .5 } const look = clamp(idle ? z.y : clamp(s.turn * .7, -.7, .7), -1, 1), nod = idle ? z.p * .5 : 0, reach = fly * (.17 - clamp(s.pitch || 0, -.6, .6) * .25) + .22 * run * g, ny = spring(this.neckY, look, 5, .9, dt), nx = spring(this.neckX, reach + nod * .3 + move * .03 * sin(p * 2), 6, .9, dt)
    const wave = fly * work * .05 * sin(b + .6), N = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5']; N.forEach((n, i) => B[n].quaternion.setFromEuler(E.set(nx * [.95, .8, .35, -.35, -.75][i] + wave * (i < 3 ? 1 : -1) + .012 * sin(t * 1.5 - i * .5), ny * .17, 0, 'YXZ'))); B.head.quaternion.setFromEuler(E.set(-nx * 1.02 + nod * .5 + fly * .10 - pitch * .6, ny * .22, -ny * .08, 'YXZ'))
    this.breath = max(0, this.breath - dt); const open = spring(this.mouth, this.breath > 0 ? .5 : idle ? .03 + .03 * sin(t * 1.5) : .015, 16, .9, dt); B.jaw.quaternion.setFromAxisAngle(X, max(0, open))
    // ---- tail: every joint follows the one before, a little late
    for (let i = 0; i < 8; i++) { const [a, c] = this.tail[i], k = i / 7, sway = sin(t * (idle ? .9 : 1.3) - i * .62) * (idle ? .11 : .05 + .03 * fly) + move * sin(p - i * .55) * .05, x = spring(a, sway - clamp(s.turn, -1.5, 1.5) * (.10 + .05 * k), 11 - i * .9, .75, dt), y2 = spring(c, g * (-.06 * k - .01) + fly * (-.055 + .05 * k + .06 * work * sin(b - .9 - i * .5)) + run * move * .05 * cos(p - i * .5), 11 - i * .9, .8, dt); B['tail' + (i + 1)].quaternion.setFromEuler(E.set(y2, x, 0, 'YXZ')) }
    // ---- wings. Down with a hard push, up half folded, and each part a little behind the one before
    const want = fly > .02 ? 0 : 1; this.fold += (want - this.fold) * (f ? 1 : ease(want ? .32 : .16, dt)); const shut = sm(this.fold), up = max(0, cos(b - .25)) * work * .36; spring(this.lift, lerp(.10, .02, work) - clamp((s.vy || 0) * .012, -.12, .22), 4, .9, dt)
    for (const w of this.wings) for (const o of w.D) { const bt = b - o.lag * 2 * PI * .9, big = .62 * work + .035, ang = (big * (sin(bt) + .16) + this.lift.x) * (1 - shut) + shut * .02 * sin(t * 1.5), fk = clamp(shut + up * (1 - shut) * (o.up === 'wingA' ? .35 : 1), 0, 1); v1.copy(o.open).lerp(v2.copy(o.shut), fk); if (fk > .2 && fk < .8 && v1.lengthSq() < .1) v1.y += .4; v1.normalize(); const G = this.G[o.n]; q1.setFromUnitVectors(o.open, v1); q2.setFromAxisAngle(Z, ang * w.side * (o.up === 'wingA' ? .8 : o.up === 'wingB' ? 1 : 1.12)); G.copy(this.G.chest).multiply(q2).multiply(q1); const pa = B[o.n].parent.name; B[o.n].quaternion.copy(q3.copy(this.G[pa]).invert().multiply(G)) }
    // ---- and the rider
    const h = this.still; h.look.yaw = s.look?.yaw || 0; h.pat = s.pat || 0; h.wave = s.wave || 0; h.turn = clamp(s.turn * .5, -.6, .6); h.gait = fly > .5 ? 0 : min(1, v); h.speed = .01; h.phase = this.ph; this.mover.update(dt, h); this.seat.quaternion.identity()
    const e = this.view.eye, m = this.mover.eye; v1.set(m.x + this.off.x - A.chest.x, m.y + this.off.y - A.chest.y, m.z + this.off.z - A.chest.z).applyQuaternion(this.G.chest).add(this.P.chest); e.x = v1.x; e.y = v1.y; e.z = v1.z; e.pitch = pitch * .5; e.roll = m.roll; this.fresh = false
  }
  // where a bone has got to, in the dragon's own frame
  know(n) { const b = this.bones[n], p = b.parent?.isBone ? b.parent.name : null; if (!p) { this.G[n].copy(b.quaternion); this.P[n].copy(b.position) } else { this.G[n].copy(this.G[p]).multiply(b.quaternion); this.P[n].copy(b.position).applyQuaternion(this.G[p]).add(this.P[p]) } }
  limb(l, dt, s, fly, run, long, v) {
    const trunk = l.hind ? 'hips' : 'chest', hip = v3.copy(this.bones[l.b[0]].position).applyQuaternion(this.G[trunk]).add(this.P[trunk]), off = lerp((l.hind ? 0 : .25) + (l.side < 0 ? .5 : 0), (l.hind ? 0 : .5) + (l.side < 0 ? .09 : 0), run), duty = lerp(.62, .36, run), c = (this.ph + off) % 1, go = clamp(v / .4 + abs(s.turn) * .8, 0, 1), half = min(.62, long * duty / 2) * clamp(v / .8, 0, 1)
    let z, y = 0, tilt = 0; const down = c < duty || go < .05; if (c < duty) z = lerp(half, -half, c / duty); else { const u = (c - duty) / (1 - duty); z = lerp(-half, half, sm(u)); y = sin(PI * u) * (.20 + .16 * run) * go + 0; tilt = sin(PI * clamp(u * 1.25, 0, 1)) * .8 * go } if (down && !l.down && fly < .2) this.onStep?.(l.hind ? (l.side > 0 ? 'LH' : 'RH') : l.side > 0 ? 'LF' : 'RF', s.x + sin(s.heading) * (l.foot.z + z) + cos(s.heading) * l.foot.x, s.z + cos(s.heading) * (l.foot.z + z) - sin(s.heading) * l.foot.x, .9); l.down = down
    const wx = l.foot.x, wz = l.foot.z + z; if (s.ground && fly < .95) { const si = sin(s.heading), co = cos(s.heading), h = s.ground(s.x + si * wz + co * wx, s.z + co * wz - si * wx) - s.y; l.y += (clamp(h, -.9, .9) - l.y) * (this.fresh ? 1 : ease(.05, dt)) }
    const u = s.air ? s.air.t / s.air.dur : 0, ground = v4.set(wx, l.foot.y + y + l.y * (1 - fly) + 4 * u * (1 - u) * ((s.air?.rise || 0) + .6), wz)
    // in the air: forelegs folded against the chest, hind legs trailing
    const air = v5.set(l.side * (l.hind ? .42 : .46), l.hind ? 1.22 : 1.30, l.hind ? -2.15 : .42); ground.lerp(air, sm(fly)); tilt = lerp(tilt, l.hind ? 1.5 : 1.35, sm(fly))
    const d = v1.subVectors(ground, hip), len = clamp(d.length(), abs(l.a - l.l) + .05, (l.a + l.l) * .995); d.normalize(); const along = (l.a * l.a + len * len - l.l * l.l) / (2 * len), high = Math.sqrt(max(0, l.a * l.a - along * along)), pole = v2.set(l.side * .25, 0, l.hind ? 1 : -1); pole.addScaledVector(d, -pole.dot(d)).normalize(); const knee = v5.copy(d).multiplyScalar(along).addScaledVector(pole, high)
    const Gt = this.G[trunk], [a, b, c3, e] = l.b; this.turn(a, l.d1, v2.copy(knee).normalize(), Gt); v2.copy(d).multiplyScalar(len).sub(knee).normalize(); this.turn(b, l.d2, v2, this.G[a]); q1.setFromAxisAngle(X, tilt); this.G[c3].copy(q1); this.bones[c3].quaternion.copy(q2.copy(this.G[b]).invert().multiply(this.G[c3])); this.G[e].copy(q3.setFromAxisAngle(X, tilt * (1 + .35 * (1 - fly)))); this.bones[e].quaternion.copy(q2.copy(this.G[c3]).invert().multiply(this.G[e]))
  }
  turn(n, rest, to, parent) { this.G[n].setFromUnitVectors(rest, to); this.bones[n].quaternion.copy(q2.copy(parent).invert().multiply(this.G[n])) }
  // where its breath comes from, and which way, in the world
  nose(at, way) { this.group.updateWorldMatrix(true, false); const b = this.bones.head; b.updateWorldMatrix(true, false); const m = this.kit.mouth, h = this.at.head; at.set(m[0] - h.x, m[1] - h.y, m[2] + .12 - h.z).applyMatrix4(b.matrixWorld); way.set(0, -.06, 1).transformDirection(b.matrixWorld); return at }
}
import { Euler } from 'three'
const E = new Euler()
