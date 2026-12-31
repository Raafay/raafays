// The light: sky picture, sun with shadows, soft light from the sky, and air that thickens with distance.
//   const sky = await makeSky({ renderer, scene, base, quality })
//   each frame: sky.follow(horse.x, horse.z); sky.update(dt, camera); renderer.render(scene, camera)
// The sun always comes from the same side (see SUNS): over the right shoulder of a rider going out of the gate towards +X.
// It also sets the renderer's tone mapping, exposure and shadow type, so nobody else should.
import {
  AgXToneMapping, BackSide, Color, DirectionalLight, FogExp2, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, Object3D, PCFShadowMap,
  PMREMGenerator, RepeatWrapping, Scene, ShaderChunk, ShaderLib, ShaderMaterial, SphereGeometry, Texture, UniformsLib, Vector3
} from 'three'

const rad = Math.PI / 180
const BEARING = 27 * rad // where the sun stands: from +Z round towards -X
const at = up => new Vector3(-Math.sin(BEARING) * Math.cos(up * rad), Math.sin(up * rad), Math.cos(BEARING) * Math.cos(up * rad))

// level: light falling on open ground from the sky alone (measured off the pictures), for cheap materials that don't look it up. sun: colour and strength. sky: how strong the picture is. bounce: light coming back up off the ground. air: haze away from the sun and towards it, how thick.
export const SUNS = {
  evening: { file: 'sky-evening.webp', dir: at(21), color: [1, .74, .43], power: 8.6, sky: 1, soft: 1, bounce: [.27, .25, .13], air: [.43, .5, .6], glow: [1.25, .9, .56], level: [.50, .65, .87], tight: 2.6, thick: .00042, exposure: .84, night: 0, disc: 0 },
  day: { file: 'sky-day.webp', dir: at(46), color: [1, .945, .85], power: 11.5, sky: 1, soft: 1, bounce: [.42, .43, .24], air: [.8, .92, 1.08], glow: [1.25, 1.2, 1.12], level: [.89, .94, 1.11], tight: 3, thick: .0004, exposure: .46, night: 0, disc: 1 },
  night: { file: 'sky-day.webp', dir: at(46), color: [.62, .76, 1], power: 1.9, sky: 1, soft: 3.4, bounce: [.008, .01, .012], air: [.012, .018, .034], glow: [.02, .027, .045], level: [.036, .058, .118], tight: 3, thick: .0009, exposure: 1, night: 1, disc: 1 }
}

// ---- Air. three mixes fog in after tone mapping, in one flat colour. This does it before, and the colour depends on where you look:
// blue-grey away from the sun, warm and bright towards it. It covers every ordinary material in the scene, so the horse, ring and hills all sit in the same air.
const air = { airEyes: { value: new Float32Array(4) }, airFar: { value: new Float32Array(4) }, airSun: { value: new Float32Array(4) }, airDir: { value: new Float32Array(4) } }
// Shadows of clouds that drift over the land. None fall on the showground, so the ring is always sunny.
export const CLOUDS = /* glsl */`
float cloudBit(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.7, 71.3)), dot(i + vec2(1., 0.), vec2(12.7, 71.3)), dot(i + vec2(0., 1.), vec2(12.7, 71.3)), dot(i + 1., vec2(12.7, 71.3)))) * 4371.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float cloudShade(vec2 p) { vec2 q = p / 270. - vec2(airDir.w, airDir.w * -.7); return 1. - .62 * smoothstep(.52, .74, cloudBit(q) * .72 + cloudBit(q * 2.9 + 7.) * .28) * smoothstep(130., 330., length(p)); }`
const AIR = /* glsl */`
uniform vec4 airFar, airSun, airDir;
vec3 airColour(vec3 v) { return mix(airFar.rgb, airSun.rgb, pow(max(dot(v, airDir.xyz), 0.), airSun.w)); }
vec3 throughAir(vec3 c, vec3 p) { float d = length(p); return mix(c, airColour(p / max(d, .001)), 1. - exp(-pow(d * airFar.w, 1.35))); }`
if (!ShaderChunk.airDone) {
  ShaderChunk.airDone = '//'
  for (const lib of [...Object.values(ShaderLib), { uniforms: UniformsLib.fog }]) if (lib.uniforms.fogColor) Object.assign(lib.uniforms, air)
  ShaderChunk.fog_pars_vertex = ShaderChunk.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\nvarying vec3 vAir;')
  ShaderChunk.fog_vertex = ShaderChunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\nvAir = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;')
  ShaderChunk.fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\nvarying vec3 vAir;' + AIR + CLOUDS)
  ShaderChunk.opaque_fragment += '\n#ifdef USE_FOG\n#define AIR_DONE\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAir);\n#endif\n'
  ShaderChunk.fog_fragment = '#if defined(USE_FOG) && !defined(AIR_DONE)\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAir);\n#endif'
  // AgX on its own is flat and grey. This is a little of its own "punchy" look: more contrast, a bit more colour.
  // By moonlight (airEyes.x) dim things lose their colour, as they do to our eyes. Floodlit ones keep it
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('color = AgXOutsetMatrix * color;',
    'color = pow(max(color, vec3(0.)), vec3(1.16)); float grey = dot(color, vec3(.2126, .7152, .0722)), dim = airEyes.x * smoothstep(.52, .2, grey); color = mix(vec3(grey), color, mix(1.22, .5, dim)) * mix(vec3(1.), vec3(.86, .97, 1.16), dim);\n\tcolor = AgXOutsetMatrix * color;')
    .replace('vec3 AgXToneMapping(', 'uniform vec4 airEyes;\nvec3 AgXToneMapping(')
  // shadows fade out towards the edge of the patch round the player instead of ending in a line. Materials that know better set farShade (0 dark, 1 sun)
  const from = 'return mix( 1.0, shadow, shadowIntensity );', a = ShaderChunk.shadowmap_pars_fragment, i = a.indexOf(from)
  if (i > 0) ShaderChunk.shadowmap_pars_fragment = ('#define FAR_SHADE\nfloat farShade = 1.;\n' + a.slice(0, i) + 'vec2 rim = abs(shadowCoord.xy * 2. - 1.); shadow = mix(shadow, farShade, smoothstep(.82, .98, max(rim.x, rim.y)));\n#ifdef USE_FOG\nshadow *= cloudShade(cameraPosition.xz + vAir.xz);\n#endif\n' + a.slice(i))
    // each sample is compared with the slope of the surface it falls on, so a low sun needs hardly any bias and hooves keep hold of their shadows
    .replace('bool inFrustum', 'vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz); float sd = sx.x * sy.y - sx.y * sy.x; vec2 slope = abs(sd) < 1e-14 ? vec2(0.) : clamp(vec2(sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z) / sd, -2., 2.);\n\t\t\tbool inFrustum')
    .replace(/vogelDiskSample\( (\d), 5, phi \) \* radius, shadowCoord\.z \)/g, 'vogelDiskSample( $1, 5, phi ) * radius, shadowCoord.z + dot(vogelDiskSample( $1, 5, phi ) * radius, slope) )')
}

// ---- The sky itself: a strip of photograph from 6 degrees below the horizon to straight up, sun in the middle.
const DOME = {
  vertexShader: `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`
uniform sampler2D map; uniform float power, night, forLight, disc; uniform vec3 bounce, sun, sunColour; varying vec3 vDir;
${AIR}
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 photo(vec2 uv) { vec3 c = texture2D(map, uv).rgb; return 4. * pow(c, vec3(2.4)); }
void main() {
  vec3 d = normalize(vDir); float up = asin(clamp(d.y, -1., 1.)) * 57.29578;
  float turn = atan(d.x, d.z) - atan(sun.x, sun.z);
  vec2 uv = vec2(fract(turn * -.15915494 + .5), (up + 6.) / 96.);
  // keep the join (straight behind the sun) from showing as a line
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec3 c = textureGrad(map, uv, dx, dy).rgb;
  c += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.;
  c = 4. * pow(max(c, 0.), vec3(2.4)) * power;
  float s = dot(d, sun);
  if (night > .5) { // the day picture turned down to moonlight, with stars in the gaps
    float l = dot(c, vec3(.3, .5, .2)), cloud = smoothstep(.35, 1.1, l / max(c.b, .01) * .8);
    l = min(l, 1.6) * mix(1., .4, smoothstep(.75, 1., s));
    c = mix(vec3(.0065, .012, .031), vec3(.011, .018, .037), cloud) * (.35 + l * .75);
    c += vec3(.012, .017, .028) * exp(-max(up, 0.) * .09);
    vec3 q = d * 190., cell = floor(q); float h = hash(cell);
    float star = smoothstep(.34, 0., length(fract(q) - .5)) * step(.9925, h) * (.25 + 5. * pow(hash(cell + 7.), 6.));
    c += star * (1. - cloud * .92) * smoothstep(2., 22., up) * vec3(.32, .36, .42) * (1. - forLight);
    c += (smoothstep(.99990, .99993, s) * 1.5 + pow(max(s, 0.), 900.) * .05 + pow(max(s, 0.), 40.) * .012) * vec3(.8, .9, 1.);
  } else if (forLight < .5) c += disc * sunColour * (smoothstep(.99992, .99997, s) * 24. + pow(max(s, 0.), 1400.) * 3. + pow(max(s, 0.), 160.) * .35);
  vec3 low = airColour(normalize(vec3(d.x, max(d.y, .0), d.z)));
  c = mix(c, low, smoothstep(7., .4, up) * .92);
  if (forLight > .5) c = mix(c, bounce, smoothstep(1., -3., up));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }

async function picture(url, renderer) {
  const i = new Image(), t = new Texture(i); i.crossOrigin = 'anonymous'; i.src = url; await i.decode()
  t.colorSpace = NoColorSpace; t.wrapS = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true
  return t
}

export async function makeSky({ renderer, scene, base = '', quality = 1 }) {
  if (base && !base.endsWith('/')) base += '/'
  renderer.toneMapping = AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
  const sun = new DirectionalLight(0xffffff, 1), WIDE = [22, 34, 46][quality], SIZE = [1024, 2048, 3072][quality], REACH = 95
  sun.castShadow = true; sun.shadow.mapSize.set(SIZE, SIZE); sun.shadow.radius = [1.4, 1.9, 2.1][quality]; sun.shadow.bias = -.00006; sun.shadow.normalBias = .018
  sun.name = 'sun'; sun.shadow.camera.layers.enable(1); // anything on layer 1 throws a shadow without being drawn itself
  const cam = sun.shadow.camera; cam.near = 5; cam.far = REACH * 2
  scene.add(sun, sun.target)

  const uniforms = { map: { value: null }, power: { value: 1 }, night: { value: 0 }, forLight: { value: 0 }, disc: { value: 0 }, bounce: { value: new Vector3() }, sun: { value: new Vector3() }, sunColour: { value: new Vector3() }, ...air }
  const material = new ShaderMaterial({ ...DOME, uniforms, side: BackSide, depthWrite: false, fog: false })
  const dome = new Mesh(new SphereGeometry(1, 48, 32), material); dome.frustumCulled = false; dome.renderOrder = 1000; dome.name = 'sky'; scene.add(dome)
  scene.fog = new FogExp2(0x8a97a8, .0005) // only here to switch fog on in the materials. Its colour comes from `air` above

  const pictures = {}, lights = {}, pmrem = new PMREMGenerator(renderer)
  const get = file => pictures[file] ||= picture(base + file, renderer)
  const r = new Vector3(), u = new Vector3(), c = new Vector3(), look = new Vector3(), dir = new Vector3(0, 1, 0)
  let px = 0, pz = 0, py = 0, mode = '', going = 0

  const sky = {
    sun, dome, dir, env: null, get mode() { return mode },
    // 'evening', 'day' or 'night'. Finishes when the picture is in (each is about 200 KB)
    async set(name = 'evening') {
      const S = SUNS[name] || SUNS.evening, turn = ++going, map = await get(S.file); if (turn !== going) return
      mode = name; dir.copy(S.dir)
      sun.color.setRGB(...S.color); sun.intensity = S.power; scene.userData.light = { level: S.level, sun: S.color.map(v => v * S.power), dir }
      uniforms.map.value = map; uniforms.power.value = S.sky; uniforms.night.value = S.night; uniforms.disc.value = S.disc; uniforms.sun.value.copy(dir)
      uniforms.sunColour.value.set(...S.color); uniforms.bounce.value.set(...S.bounce)
      air.airFar.value.set([...S.air, S.thick]); air.airSun.value.set([...S.glow, S.tight]); look.set(dir.x, dir.y * .3, dir.z).normalize(); air.airDir.value.set([look.x, look.y, look.z])
      scene.fog.color.setRGB(...S.air); renderer.toneMappingExposure = S.exposure; air.airEyes.value[0] = S.night
      if (!lights[name]) { // soft light from the same sky, with the ground's own light coming up from below
        const s = new Scene(), ball = new Mesh(dome.geometry, material); ball.frustumCulled = false; s.add(ball)
        uniforms.forLight.value = 1; lights[name] = pmrem.fromScene(s, 0, .1, 10).texture; uniforms.forLight.value = 0
      }
      scene.environment = sky.env = lights[name]; scene.environmentIntensity = S.soft
      // the patch that gets shadows: wide across the light, and only as deep as the ground and trees need when the sun is low
      const w = WIDE, h = w * Math.min(1, dir.y + .3); cam.left = -w; cam.right = w; cam.bottom = -h; cam.top = h; cam.updateProjectionMatrix(); sun.shadow.needsUpdate = true
    },
    // where the player is. The height is taken from the camera if you don't give it
    follow(x, z, y) { px = x; pz = z; if (y !== undefined) py = y; sky.given = y !== undefined },
    update(dt, camera) {
      air.airDir.value[3] = (air.airDir.value[3] + dt * .021) % 4096
      camera.getWorldDirection(look); look.y = 0; const l = look.length(); if (l > .001) look.multiplyScalar(1 / l)
      const y = sky.given ? py : camera.getWorldPosition(c).y - 2.4, ahead = WIDE * .5
      c.set(px + look.x * ahead, y, pz + look.z * ahead)
      // move in whole shadow pixels so edges don't crawl
      r.crossVectors(Object3D.DEFAULT_UP, dir).normalize(); u.crossVectors(dir, r)
      const sx = (cam.right - cam.left) / SIZE, sy = (cam.top - cam.bottom) / SIZE
      const a = Math.round(c.dot(r) / sx) * sx, b = Math.round(c.dot(u) / sy) * sy, k = c.dot(dir)
      c.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(dir, k)
      sun.target.position.copy(c); sun.position.copy(c).addScaledVector(dir, REACH); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sun.shadow.updateMatrices(sun, camera) // ready now for anything that reads it before the frame is drawn
    },
    dispose() { scene.remove(sun, sun.target, dome); dome.geometry.dispose(); material.dispose(); pmrem.dispose(); for (const p of Object.values(pictures)) p.then(t => t.dispose()) }
  }
  await sky.set('evening')
  return sky
}
