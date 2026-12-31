// The people. Each is a photograph of a 3D figure on a card that turns to face you, lit by the real sun, with a shirt dyed its own colour.
// All of them are one draw. They sit, sway, clap, gasp and get up without costing the phone anything but a few sums in the shader.
import * as T from 'three'
import { picture } from './build.js'

const COLS = 16, ROWS = 7, CELL = { w: 96 / 92, h: 184 / 92 } // sixteen people across, seven poses down: sitting, hands apart, hands together, standing, apart, together, arms up
const SHIRTS = ['#f2efe6', '#f2efe6', '#e9dfc6', '#27406f', '#8fb7d6', '#d9a3b4', '#a8323a', '#8a9f7a', '#d8ac4c', '#a99bc6', '#7f868d', '#2f5e50', '#c96f4a', '#4a3a52', '#dfe7ea', '#5f8fc0', '#b9bfae', '#e7c9b0']
const OFTEN = [6, 7, 5, 4, 5, 6, 4, 5, 7, 7, 6, 6, 4, 5, 3, 3] // how often each of the sixteen turns up

export async function makeCrowd({ renderer, base, quality, seats, people, time }) {
  const o = { renderer, base, sharp: 4, half: !quality }, [pic, facts] = await Promise.all([picture('crowd.webp', { ...o, colour: true }), picture('crowd_n.webp', { ...o, half: false })]); let s = 90210; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, all = OFTEN.reduce((a, b) => a + b), pick = () => { let t = rnd() * all; for (let i = 0; i < COLS; i++) if ((t -= OFTEN[i]) <= 0) return i; return 0 }
  // fill the seats in knots of friends, with gaps between
  const full = [.4, .58, .68][quality], row = []; let mood = 0; for (const p of seats) { if (rnd() < .22) mood = rnd() < full ? 1 : 0; if (mood && rnd() < .93) row.push(p) } for (const p of people) row.push(p)
  const n = row.length, place = new Float32Array(n * 4), who = new Float32Array(n * 4), dye = new Float32Array(n * 3), c = new T.Color(); let last = -1
  row.forEach((p, i) => { let k = pick(); if (k === last) k = pick(); if (p[5] !== undefined) k = p[5]; last = k; const small = k > 13; place.set([p[0], p[1] - (p[3] ? .0 : 0), p[2], (.95 + rnd() * .09) * (rnd() < .5 ? -1 : 1)], i * 4); who.set([k, p[3] ? 0 : 1, rnd(), p[4] || 0], i * 4); c.set(SHIRTS[Math.floor(rnd() * SHIRTS.length)]); const d = .8 + rnd() * .3; dye.set([c.r * d, c.g * d, c.b * d], i * 3) })
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('place', new T.InstancedBufferAttribute(place, 4)); g.setAttribute('who', new T.InstancedBufferAttribute(who, 4)); g.setAttribute('dye', new T.InstancedBufferAttribute(dye, 3)); g.instanceCount = n; g.boundingSphere = new T.Sphere(new T.Vector3(0, 2, 0), 95)
  const u = { time, facts: { value: facts }, feel: { value: new T.Vector4() }, toSun: { value: new T.Vector3(-.42, .36, .83) } } // feel: clapping, on their feet, startled, let down
  const VERT = `attribute vec4 place, who; uniform float time; uniform vec4 feel; uniform vec3 toSun; varying vec2 vCell;
vec3 standing(vec2 q, vec3 side) {
  float r = who.z, sat = 1. - who.y, joins = step(r, feel.x), up = smoothstep(0., .5, feel.y * 1.5 - fract(r * 7.3)) , beat = fract(time * (3.1 + r * 1.3) + r * 9.), row = sat > .5 ? 0. : 3.;
  if (sat > .5 && up > .45) row = 3.; if (joins > .5) row += beat < .46 ? 1. : 2.; if (up > .45 && fract(r * 5.1) < .55) row = 6.; if (feel.z > fract(r * 3.7)) row = (sat > .5 ? 2. : 5.);
  float tall = 1. - .03 * feel.w * step(fract(r * 2.9), .7) + .004 * sin(time * 1.4 + r * 40.), drop = sat * up * (1. - up) * -.5;
  vCell = (vec2(who.x, row) + vec2(uv.x * .94 + .03, uv.y * .97 + .015)) / vec2(${COLS}., ${ROWS}.);
  float w = place.w * ${CELL.w.toFixed(4)}, h = abs(place.w) * ${CELL.h.toFixed(4)} * tall, lean = (sin(time * .53 + r * 50.) * .02 + sin(time * 1.7 + r * 90.) * .012 * (1. + 2. * joins)) * q.y;
  return place.xyz + side * (q.x * w * .94 + lean) + vec3(0., (q.y * .97 + .0) * h + drop, 0.);
}
`
  const m = new T.MeshLambertMaterial({ map: pic, alphaTest: .45, side: T.DoubleSide }); // both sides, because half of them are mirrored
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT + 'attribute vec3 dye; varying vec3 vDye, vSide, vFront, vAt; varying float vRoof;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 0., 1.);')
      .replace('#include <begin_vertex>', `vec3 toCam = cameraPosition - place.xyz; toCam.y = 0.; toCam = normalize(toCam); vec3 side = vec3(toCam.z, 0., -toCam.x); vec3 transformed = standing(position.xy, side); vSide = side * sign(place.w); vFront = toCam; vDye = dye; vRoof = who.w; vAt = transformed;`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D facts; uniform vec3 toSun; varying vec2 vCell; varying vec3 vDye, vSide, vFront, vAt; varying float vRoof;')
      .replace('#include <map_fragment>', 'vec4 pic = texture2D(map, vCell); vec3 fact = texture2D(facts, vCell).rgb; vec2 px = fwidth(vCell) * vec2(1536., 1288.); pic.a *= 1. + .3 * max(0., log2(max(px.x, px.y))); pic.rgb = mix(pic.rgb, pic.rgb * vDye * 1.75, smoothstep(.35, .65, fact.b)); diffuseColor *= pic;')
      .replace('#include <normal_fragment_maps>', 'vec2 nn = fact.rg * 2. - 1.; vec3 world = vSide * nn.x + vec3(0., nn.y, 0.) + vFront * sqrt(max(.05, 1. - dot(nn, nn))); normal = normalize((viewMatrix * vec4(world, 0.)).xyz);')
      // under the roof only the front rows get the sun
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
{ float reach = (-36.5 - vAt.z) / max(toSun.z, .08), lit = vRoof > .9 ? smoothstep(.12, -.12, vAt.y + toSun.y * reach - 5.2) * step(.05, toSun.z) : 1. - vRoof * .85; reflectedLight.directDiffuse *= lit; }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1. - vRoof * .42;')
  }; m.customProgramCacheKey = () => 'crowd'
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: pic, alphaTest: .45 }); d.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', 'vec3 side = normalize(vec3(toSun.z, 0., -toSun.x)); vec3 transformed = standing(position.xy, side); if (who.w > .5) transformed.y = -50.;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCell;').replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vCell);') }; d.customProgramCacheKey = () => 'crowddepth'; d.side = T.DoubleSide
  const mesh = new T.Mesh(g, m); mesh.customDepthMaterial = d; mesh.castShadow = quality > 0; mesh.name = 'crowd'; const feel = { clap: 0, up: 0, start: 0, sad: 0 }, want = { ...feel }, until = { clap: 0, up: 0, start: 0, sad: 0 }; let now = 0
  return {
    mesh, count: n, sun: u.toSun.value,
    // 'clap', 'cheer', 'whistle', 'gasp' or 'aww', the same names the sound uses. strength 0..1
    react(kind, k = 1) { k = Math.max(0, Math.min(1, k)); const set = (w, v, t) => { want[w] = v; until[w] = now + t }; if (kind === 'clap') set('clap', .35 + .65 * k, 1.6 + 2.6 * k); else if (kind === 'cheer' || kind === 'whistle') { set('clap', .6 + .4 * k, 3 + 3 * k); set('up', .25 + .75 * k, 2.4 + 2.6 * k) } else if (kind === 'gasp') { set('start', .3 + .55 * k, .75); set('clap', 0, 0) } else if (kind === 'aww') { set('sad', 1, 1.8); set('up', 0, 0) } },
    update(dt) { now += dt; for (const k in feel) { if (now > until[k]) want[k] = 0; feel[k] += (want[k] - feel[k]) * Math.min(1, dt * (want[k] > feel[k] ? 7 : 1.7)); if (feel[k] < .004) feel[k] = 0 } u.feel.value.set(feel.clap, feel.up, feel.start, feel.sad) },
    dispose() { g.dispose(); m.dispose(); d.dispose(); pic.dispose(); facts.dispose() }
  }
}
