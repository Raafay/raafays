// Grass, flowers, bracken, heather and rushes round the rider. Each plant is a little upright picture. A fixed number of them are wrapped round the
// camera, so nothing is worked out here from frame to frame: the graphics card puts each one on the ground, bends it in the wind and lights it.
import { BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, UniformsLib, Vector2, Vector3, Vector4, Matrix4 } from 'three'
import { SIZE, X0, Z0, dice } from './land.js'
import { HASH_GLSL, LAND_GLSL, landGlsl, picture } from './shade.js'
import { SOFT } from './trees.js'
import { CLOUDS } from './sky.js'

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 seed; uniform vec4 patchy; uniform vec2 centre; uniform float time; uniform vec2 wind; uniform highp sampler2DArray reliefTex; uniform sampler2D landMask, landCover, farShadow, landSlope;
uniform highp sampler2DShadow sunShadow; uniform mat4 sunMatrix; uniform vec3 level, sunLight, sunDir; varying vec2 vUv; varying vec3 vLight, vTint; varying float vKeep, vPlain;
uniform vec4 airDir;${CLOUDS}
${LAND_GLSL}${HASH_GLSL}
vec3 fieldTone(float own, float n1, float n2) { return mix(vec3(.80, .98, .92), vec3(1.15, 1.05, .82), own) * (.72 + .56 * n2) * mix(vec3(1.), vec3(1.09, 1.02, .86), smoothstep(.45, .75, n1) * .8); }
void main() {
  float R = patchy.x, T = patchy.y; vec2 at = seed.xy * T; at += T * floor((centre - at) / T + .5); vec2 id = floor(at * 8.);
  vec2 r = hash2(id + seed.zw * 50.), from = at - cameraPosition.xz; float d = length(from), rim = max(abs(at.x - centre.x), abs(at.y - centre.y)) * 2. / T;
  float keep = smoothstep(R, R * .72, d) * smoothstep(1., .9, rim) * smoothstep(patchy.z, patchy.z * 1.35 + .01, d);
  vec2 uv = (at - LAND_O) / LAND_SIZE; vec4 m = (textureLod(landMask, uv, 0.) * 255. - 128.) / 10., c = textureLod(landCover, uv, 0.);
  float n1 = textureLod(reliefTex, vec3(at * .021, 1.), 3.).b, n2 = textureLod(reliefTex, vec3(at.yx * .0067, 0.), 4.).b;
  float open = smoothstep(-.1, .5, m.g) * smoothstep(-.25, .35, m.r + (r.x - .5) * .7) * smoothstep(.1, .8, m.b); // not on the lane, the track or in the water
  float way = smoothstep(.4, -.3, m.a + (r.x - .5) * .8);
  if (abs(at.x) < 96. && abs(at.y) < 76.) open = 0.;
  ONLY
  float heather = smoothstep(.3, .62, c.r + (n1 - .5) * .6), wood = smoothstep(.3, .7, c.g + (n1 - .5) * .5), rough = clamp(c.a * 1.25 + (n1 - .5) * .9, 0., 1.); float kind = 0.; vec2 size; vec3 tint = vec3(1.); float foot = .92; vPlain = 0.;
#ifdef TALL
  float verge = smoothstep(2.6, .5, min(m.r, m.g)) * .85, near = smoothstep(3.6, 1., m.b), p = max(smoothstep(.42, .8, rough), verge * .8) * .8;
  if (heather > .5) { kind = 6.; size = vec2(1., .62) * (.75 + .5 * r.y); p = 1.; tint = vec3(.75 + .5 * r.x); foot = .5; vPlain = step(.42, r.y + (n1 - .5) * 1.2); }
  else if (wood > .5) { kind = r.x < .8 ? 4. : 5.; size = (kind > 4.5 ? vec2(.8, .8) : vec2(1.7, 1.35)) * (.65 + .5 * r.y); p = smoothstep(.40, .56, n1 + (r.y - .5) * .25) * .95; }
  else if (near > .3 && r.x < .55) { kind = 7.; size = vec2(.75, .85) * (.6 + .5 * r.y); p = .75; }
  else { float k = r.x + (n2 - .5) * .7; kind = k < .56 ? 1. : k < .80 ? 2. : k < .87 && c.a > .3 ? 3. : k < .94 ? 5. : 1.; size = (kind == 3. ? vec2(.95, 1.05) : kind == 5. ? vec2(.8, .85) : kind == 2. ? vec2(.7, .52) : vec2(.8, .78)) * (.7 + .5 * r.y); if (kind < 2.5) tint = mix(vec3(1.), fieldTone(c.b, n1, n2), .6); }
  keep *= step(seed.z, p) * open * (1. - way);
#else
  float most = (1. - heather) * (1. - wood); size = vec2(patchy.w, patchy.w * (.40 + .28 * rough)) * (.7 + .6 * r.y); size.y *= 1. - way * .45; keep *= step(seed.z, most) * open; tint = fieldTone(c.b, n1, n2) * mix(vec3(1.), vec3(1.2, 1.04, 1.1), rough * .7); tint = mix(tint, vec3(.46, .52, .42), wood);
#endif
#ifndef TALL
  if (heather > .5) { kind = 6.; size = vec2(patchy.w > .8 ? .95 : .62, patchy.w > .8 ? .55 : .34) * (.7 + .6 * r.y); keep = keep > 0. || open > 0. ? smoothstep(R, R * .72, d) * smoothstep(1., .9, rim) * open * step(seed.z, patchy.w > .8 ? .8 : .22) : 0.; tint = vec3(.72 + .5 * r.x); foot = .5; vPlain = step(.42, r.y + (n1 - .5) * 1.2); }
#endif
  if (keep < .02) { gl_Position = vec4(2., 2., 2., 1.); vUv = vec2(0.); vLight = vTint = vec3(0.); vKeep = 0.; 
#ifdef USE_FOG
    vAir = vec3(0.); vFogDepth = 0.;
#endif
    return; }
  float y = landQuick(at) - .035; size *= mix(.55, 1., keep);
  // turned roughly to face you, each by its own amount, so none is seen edge on
  vec2 look = from / max(d, .01); float a = (seed.w - .5) * 1.9; vec2 side = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(-look.y, look.x);
  float up = position.y, flip = r.x > .5 ? 1. : -1.; vec3 world = vec3(at.x, y, at.y) + vec3(side.x, 0., side.y) * position.x * size.x + vec3(0., up * size.y, 0.);
  float gust = sin(time * .9 + at.x * .13 + at.y * .09) * .5 + sin(time * 2.1 + at.x * .31 - at.y * .22) * .28 + .5, fine = sin(time * 5.3 + r.y * 40. + at.x * 2.) * .12; vec2 push = wind * (gust + fine) * .2 * size.y * up * up; world.xz += push; world.y -= dot(push, push) * .6;
  // looked down on, a plant leans back to show its face instead of its edge
  float steep = clamp((cameraPosition.y - y) / max(d, .6), 0., 1.6); world.xz += look * up * size.y * (steep * .62 - .08); world.y -= up * size.y * (1. - inversesqrt(1. + steep * steep * .38));
  vUv = vec2((mod(kind, 4.) + .5 + position.x * flip * .97) / 4., (floor(kind / 4.) + 1. - up * .985 - .005) / 2.);
  // light: open sky, the sun if nothing is in the way, and a glow when the sun is behind the leaves
  vec4 s = sunMatrix * vec4(vec3(at.x, y + .14 + up * size.y * .22, at.y) + vec3(side.x, 0., side.y) * position.x * size.x + sunDir * .1, 1.); vec2 e = abs(s.xy * 2. - 1.); float out_ = smoothstep(.82, .98, max(e.x, e.y)), lit = textureLod(farShadow, uv, 0.).r; if (out_ < 1.) lit = mix(texture(sunShadow, s.xyz), lit, out_); lit *= cloudShade(at);
  vec2 tip = (textureLod(landSlope, uv, 0.).rg * 255. - 128.) / 106.; float facing = max(dot(normalize(vec3(tip.x, 1., tip.y)), sunDir), 0.); vec3 v = normalize(world - cameraPosition);
  float through = pow(max(dot(v, sunDir), 0.), 3.); vLight = level * (1. - .38 * wood) * mix(foot, 1.08, up) + sunLight * RECIPROCAL_PI * lit * (mix(facing, .5, .3 * up) * mix(foot, 1.12, up) + vec3(1.05, 1.1, .4) * through * .75 * up);
  vTint = tint; vKeep = keep; vec4 mvPosition = viewMatrix * vec4(world, 1.); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D plants; varying vec2 vUv; varying vec3 vLight, vTint; varying float vKeep, vPlain;
void main() {
  vec4 c = texture2D(plants, vUv); vec2 px = fwidth(vUv) * vec2(1024., 512.); c.rgb = mix(c.rgb, dot(c.rgb, vec3(.4, .5, .1)) * vec3(.85, .92, .42), vPlain * .85); float a = c.a * (1. + .25 * max(0., log2(max(px.x, px.y)))) * smoothstep(0., .5, vKeep); float cut = .34; a = smoothstep(cut, cut + max(fwidth(a), .02), a); if (a <= .02) discard;
  gl_FragColor = vec4(c.rgb * vTint * vLight, a);
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// The same plants for the big square (wide.js), which has its own pictures of what grows where
const INSIDE = `max(abs(at.x - ${(X0 + SIZE / 2).toFixed(1)}), abs(at.y - ${(Z0 + SIZE / 2).toFixed(1)})) ${'@'} ${(SIZE / 2).toFixed(1)}`
const MIDDLE_ONLY = VERT.replace('ONLY', `if (${INSIDE.replace('@', '>')}) open = 0.;`), wideOnly = g => VERT.replace('ONLY', `if (${INSIDE.replace('@', '<')}) open = 0.; open *= smoothstep(.72, .5, length((textureLod(landSlope, uv, 0.).rg * 255. - 128.) / 52.)) * step(landQuick(at), 285.);`).replace(LAND_GLSL, landGlsl(g)).replaceAll('landQuick(at)', 'landSmooth(at)').replace('/ 106.', '/ 52.')
export async function makeGrass(shared, renderer, base, quality) {
  shared.plants = { value: await picture(base + 'plants.webp', true, renderer) }
  Object.assign(shared, { sunShadow: { value: null }, sunMatrix: { value: new Matrix4() }, level: { value: new Vector3(.5, .65, .87) }, sunLight: { value: new Vector3(8.6, 6.4, 3.7) }, centre: { value: new Vector2() } })
  const group = new Group(); group.name = 'grass'; const beds = []
  // how far, how many, from how far, how wide. Short turf close by, bigger tufts further out, then the tall plants
  const turf = [[12, 2600, 0, .55], [16, 8200, 0, .5], [21, 15000, 0, .48]][quality], tufts = [[34, 2200, 8, 1.15], [46, 6400, 10, 1.1], [64, 12000, 13, 1.05]][quality], tall = [[32, 1900, 0, 1], [52, 6200, 0, 1], [72, 11500, 0, 1]][quality]
  const bed = ([R, n, from, wide], isTall, seed) => {
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const r = dice(seed), a = new Float32Array(n * 4), side = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) { a[i * 4] = (i % side + r()) / side; a[i * 4 + 1] = (Math.floor(i / side) + r()) / side; a[i * 4 + 2] = r(); a[i * 4 + 3] = r() } g.setAttribute('seed', new InstancedBufferAttribute(a, 4)); g.instanceCount = n
    const centre = new Vector2(), m = new ShaderMaterial({ uniforms: { ...UniformsLib.fog, ...shared, patchy: { value: new Vector4(R, R * 1.35, from, wide) }, centre: { value: centre } }, vertexShader: MIDDLE_ONLY, fragmentShader: FRAG, defines: isTall ? { TALL: 1 } : {}, fog: true, side: 2, ...SOFT })
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.name = isTall ? 'tall plants' : 'grass'; group.add(mesh); beds.push({ R, centre, mesh, m })
  }
  bed(turf, false, 1); bed(tufts, false, 2); bed(tall, true, 3); const look = new Vector3()
  let more = null
  return { group,
    spread(S2, g) { more = new Group(); more.name = 'wide grass'; for (const b of beds) { const m = new ShaderMaterial({ uniforms: { ...UniformsLib.fog, ...S2, patchy: b.m.uniforms.patchy, centre: b.m.uniforms.centre }, vertexShader: wideOnly(g), fragmentShader: FRAG, defines: b.m.defines, fog: true, side: 2, ...SOFT }), o = new Mesh(b.mesh.geometry, m); o.frustumCulled = false; o.name = b.mesh.name; more.add(o) } group.parent ? group.parent.add(more) : group.add(more); return more },
    // `high`: how far the camera is above the ground. From far up there are no single plants to be seen
    update(camera, sun, light, high = 0) {
    { const e = camera.matrixWorld.elements, d = Math.max(Math.abs(e[12] - X0 - SIZE / 2), Math.abs(e[14] - Z0 - SIZE / 2)) - SIZE / 2; for (const b of beds) b.mesh.visible = high < 70 && d < 80; if (more) more.visible = high < 70 && d > -80 }
    camera.getWorldDirection(look); look.y = 0; look.normalize(); const e = camera.matrixWorld.elements; for (const b of beds) b.centre.set(e[12] + look.x * b.R * .47, e[14] + look.z * b.R * .47)
    if (sun?.shadow.map) shared.sunShadow.value = sun.shadow.map.depthTexture || null; if (sun) shared.sunMatrix.value.copy(sun.shadow.matrix); if (light) { shared.level.value.set(...light.level); shared.sunLight.value.set(...light.sun) }
  } }
}
