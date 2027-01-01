// Feathered wings for a horse. Every feather is a real one: about ninety to a wing, each with its own place on the arm, so that they
// fan out to fly and fold away neatly over the rider's legs to walk.
//   const w = new Wings(horse.bones, colours);  each frame: w.step(dt, s)   s.fly, s.beat, s.work, s.vy as the flying in ride.js keeps them
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, SRGBColorSpace, Vector3 } from 'three'
const { sin, cos, PI, max, min, hypot } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), ease = (t, dt) => 1 - Math.exp(-dt / t)
const SOFT = { alphaToCoverage: true, blending: 5, blendEquation: 100, blendSrc: 201, blendDst: 200, blendSrcAlpha: 200, blendDstAlpha: 201 } // soft edges, as the leaves have them

let shared = null
function feather() { // one feather, lying along +Z from its quill at the origin, its top +Y. Gently curved along and across
  const nu = 4, nv = 6, p = [], uv = [], n = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv; p.push(u * .5, .035 * sin(PI * v) * 1 - .10 * u * u * .35 - .03 * v * v, v); n.push(u * .28, 1, -.1 + .2 * v); uv.push(i / nu, v) } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); return g
}
function picture() { // red: how light, green: how far to the edge. The shape is in the alpha
  const W = 128, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H), r = s => { const k = sin(s * 127.1) * 43758.5; return k - Math.floor(k) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 1 - (y + .5) / H, u = (x + .5) / W * 2 - 1, side = u < 0 ? .78 : 1, wide = side * (v < .1 ? .16 + 7 * v * v * 8 * .9 : 1) * Math.pow(max(0, 1 - Math.pow(max(0, (v - .55) / .45), 2.6)), .62) * .96, e = Math.abs(u) / max(.001, wide), slant = v - Math.abs(u) * .16, barb = .5 + .5 * sin(slant * 520 + r(Math.floor(slant * 40)) * 2), split = r(Math.floor(slant * 23) + (u < 0 ? 90 : 0)) < .12 ? max(0, e - .62) * 3 : 0, a = 1 - sm((e + split - .9) / .1), shaft = Math.exp(-((u / .035) ** 2)); const light = clamp(.80 + .09 * barb - .12 * Math.exp(-((u / .1) ** 2)) + .24 * shaft - .22 * sm((.28 - v) / .28), 0, 1); d.data.set([light * 255, min(1, e) * 255, v * 255, a * 255], (y * W + x) * 4) }
  g.putImageData(d, 0, 0); const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t
}
const kit = () => shared ||= { feather: feather(), map: picture() }

// Where the feathers sit on the arm. `on`: 0 upper arm, 1 forearm, 2 hand. t: how far along it. out: the way it points when spread, from straight back to straight out. Lengths in metres
const PLAN = (() => {
  const L = [], add = (on, t, long, wide, out, up, row, under = 0) => L.push({ on, t, long, wide, out, up, row, under })
  for (let i = 0; i < 10; i++) { const k = i / 9; add(2, .12 + .88 * k, 1.18 + .42 * sin(PI * (.25 + .6 * k)), .20 - .05 * k, .12 + 1.22 * k ** 1.15, -.004 * i, 0) }           // the long ones at the tip
  for (let i = 0; i < 13; i++) { const k = i / 12; add(1, .02 + .98 * k, 1.02 + .14 * k, .205, -.06 + .17 * k, .004 * i - .05, 1) }                                                   // along the forearm
  for (let i = 0; i < 7; i++) { const k = i / 6; add(0, .15 + .85 * k, .80 + .2 * k, .21, -.16 + .1 * k, .004 * i - .08, 2) }                                                          // by the shoulder
  for (const under of [0, 1]) {
    for (let i = 0; i < 8; i++) { const k = i / 7; add(2, .05 + .92 * k, .60 + .16 * k, .15, .08 + .95 * k, .024 - .048 * under, 3, under) } for (let i = 0; i < 13; i++) { const k = i / 12; add(1, k, .56, .155, -.04 + .14 * k, .026 - .052 * under, 3, under) } for (let i = 0; i < 6; i++) { const k = i / 5; add(0, .1 + .9 * k, .48, .16, -.14 + .1 * k, .026 - .052 * under, 3, under) }
    for (let i = 0; i < 7; i++) { const k = i / 6; add(2, .9 * k, .32 + .1 * k, .115, .06 + .7 * k, .046 - .092 * under, 4, under) } for (let i = 0; i < 14; i++) { const k = i / 13; add(1, k, .31, .12, .05 * k, .05 - .1 * under, 4, under) } for (let i = 0; i < 7; i++) { const k = i / 6; add(0, .05 + .9 * k, .29, .13, -.1 + .1 * k, .05 - .1 * under, 4, under) }
  }
  for (const [on, n] of [[2, 8], [1, 13], [0, 7]]) for (let i = 0; i < n; i++) add(on, (i + .3) / n, .17, .10, .1, .062, 5) // little ones over the front edge
  return L
})()

const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), N = new Vector3(), M = new Matrix4(), S0 = new Vector3(), E0 = new Vector3(), W0 = new Vector3(), T0 = new Vector3()
const REACH = [.62, .92, .78]
// Which way each length of arm points for the left wing: spread, and folded against the side
const OPEN = [new Vector3(.86, .36, -.30), new Vector3(.90, .10, .40), new Vector3(.985, .0, -.12)].map(v => v.normalize()), SHUT = [new Vector3(.26, .22, -1), new Vector3(.02, .44, 1), new Vector3(.10, -.36, -1)].map(v => v.normalize())
export class Wings {
  // colours: { top, tip, small, edge } hex. top: the long feathers by the quill, tip: their ends, small: the rows that cover the arm
  constructor(bones, colours, { quality = 1 } = {}) {
    const k = kit(), n = PLAN.length; this.group = new Group(); this.group.name = 'wings'; const geo = k.feather.clone(); this.row = new InstancedBufferAttribute(new Float32Array(n * 2 * 2), 2); for (let i = 0; i < n * 2; i++) { const p = PLAN[i % n]; this.row.setXY(i, p.row, (i * .618) % 1) } geo.setAttribute('row', this.row)
    this.u = { wTop: { value: new Color() }, wTip: { value: new Color() }, wSmall: { value: new Color() }, wEdge: { value: new Color() }, wStars: { value: 0 } }; const m = this.material = new MeshStandardMaterial({ map: k.map, roughness: .72, side: DoubleSide, alphaTest: .4, ...SOFT }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 row; varying vec2 vRow; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRow = row; vF = uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRow, vF; uniform vec3 wTop, wTip, wSmall, wEdge; uniform float wStars; float fh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }')
        .replace('#include <map_fragment>', `vec4 f = texture2D(map, vec2(vF.x, vF.y)); float longOne = step(vRow.x, 2.5); vec3 tint = mix(wSmall, mix(wTop, wTip, smoothstep(.25, .95, vF.y)), longOne); tint = mix(tint, wEdge, (1. - longOne) * smoothstep(.55, .95, max(f.g, vF.y)) * .7); diffuseColor.rgb = tint * mix(.42, 1.06, f.r) * (.93 + .12 * vRow.y); diffuseColor.a = f.a;
          float spark = 0.; if (wStars > 0.) { vec2 g = vF * vec2(7., 34.) + vRow.y * 91.; vec2 c = floor(g); spark = step(.90, fh(c)) * smoothstep(.34, .05, length(fract(g) - .5)) * smoothstep(.2, .6, vF.y); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vec3(1., .93, .8) * spark * wStars;')
        .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n  { float behind = max(0., dot(-normal, directLight.direction)); reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * behind * .42; } // light comes through a feather') }; m.customProgramCacheKey = () => 'clear-round wings'
    const mesh = this.mesh = new InstancedMesh(geo, m, n * 2); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: k.map, alphaTest: .5, side: DoubleSide }); this.group.add(mesh)
    // it hangs from the chest, so it goes wherever the horse's shoulders go
    const b = bones.chest; let y = 0, z = 0; for (let o = b; o?.isBone; o = o.parent) { y += o.position.y; z += o.position.z } this.base = new Vector3(0, 1.44, .08); this.group.position.copy(this.base).negate(); b.add(this.group)
    this.fold = 1; this.lift = 0; this.time = Math.random() * 9; this.fresh = true; this.colours(colours)
  }
  colours(c) { const u = this.u; u.wTop.value.set(c.top); u.wTip.value.set(c.tip); u.wSmall.value.set(c.small); u.wEdge.value.set(c.edge || c.small); u.wStars.value = c.stars || 0 }
  dispose() { this.group.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.customDepthMaterial.dispose(); this.mesh.dispose() }
  step(dt, s) {
    this.time += dt; const fly = s.fly || 0, want = fly > .02 ? 0 : 1; this.fold += (want - this.fold) * (this.fresh ? 1 : ease(want ? .26 : .13, dt)); this.lift += (-clamp((s.vy || 0) * .012, -.12, .2) - this.lift) * ease(.25, dt); this.fresh = false
    const shut = sm(this.fold), b = (s.beat || 0) * 2 * PI, work = s.work || 0, n = PLAN.length, big = .66 * work + .03, up = max(0, cos(b - .2)) * work * .42, stir = shut * .012 * sin(this.time * 1.4)
    for (let w = 0; w < 2; w++) {
      const side = w ? -1 : 1, P = [S0.set(.185, 1.60, .36), E0, W0, T0], ang = lag => (big * (sin(b - lag) + .18) + .10 + this.lift) * (1 - shut) + stir; const turn = (v, a) => { const x = v.x, y = v.y; v.x = x * cos(a) - y * sin(a); v.y = x * sin(a) + y * cos(a); return v }
      const dirs = this.dirs ||= [0, 1, 2].map(() => new Vector3()); for (let i = 0; i < 3; i++) { const f = clamp(shut + up * (1 - shut) * [.25, .9, .8][i], 0, 1), d = dirs[i].copy(OPEN[i]).lerp(SHUT[i], f); if (i === 1) d.x += .9 * f * (1 - f); if (i === 2) d.x += .8 * f * (1 - f); d.normalize(); turn(d, ang([0, .32, .72][i])); P[i + 1].copy(P[i]).addScaledVector(d, REACH[i] * lerp(1, i === 2 ? .8 : .86, shut)) }
      const out = A.set(.135 * shut, 0, 0); for (let i = 0; i < n; i++) {
        const p = PLAN[i], d = dirs[p.on], a = P[p.on], q = B.copy(a).lerp(P[p.on + 1], p.t); q.x += .03 + out.x * (.45 + .55 * min(1, p.on + p.t)) // folded, it stands clear of the saddle and the rider's leg
        // the way the feather points: back from the arm, fanned towards the tip when it's open, and nearly in line when it's shut
        const back = C.set(0, 0, -1), fan = p.out * (1 - shut * .94) * (1 - up * .25); turn(back.set(d.x * sin(fan), d.y * sin(fan), -cos(fan) + d.z * sin(fan) * .4), 0); if (shut > .01) { back.lerp(D.set(-.05 + .01 * p.row, -.30 - .10 * (p.on === 0 ? 1 : 0) - .06 * p.t * (p.on === 1 ? -1 : 1), -1).normalize(), shut) } back.y -= (1 - shut) * (.05 + big * .22 * cos(b - .9) * (p.row < 1 ? 1.2 : .6)); back.normalize()
        // its top faces up from the wing, or out from the side when folded
        N.crossVectors(back, d); if (N.y < 0) N.negate(); N.normalize(); if (shut > .01) N.lerp(D.set(.80, .60, -.12).normalize(), shut).normalize(); const r = D.crossVectors(N, back).normalize(); N.crossVectors(back, r).normalize(); const flat = p.up * (1 - .35 * shut) * (p.under && shut > .5 ? .3 : 1), long = p.long * lerp(1, p.row < 1 ? .86 : p.row < 3 ? .78 : .9, shut); q.addScaledVector(N, flat + i * .0006 * shut)
        const e = this.mesh.instanceMatrix.array, o = (w * n + i) * 16, k = p.under ? -1 : 1; e[o] = r.x * p.wide * k; e[o + 1] = r.y * p.wide * k * side; e[o + 2] = r.z * p.wide * k * side; e[o + 3] = 0; e[o + 4] = N.x * long * .8 * k * side; e[o + 5] = N.y * long * .8 * k; e[o + 6] = N.z * long * .8 * k; e[o + 7] = 0; e[o + 8] = back.x * long * side; e[o + 9] = back.y * long; e[o + 10] = back.z * long; e[o + 11] = 0; e[o + 12] = q.x * side; e[o + 13] = q.y; e[o + 14] = q.z; e[o + 15] = 1 }
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
