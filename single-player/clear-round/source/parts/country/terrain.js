// The ground: one drawing call. Square patches, small ones near the camera and big ones far off, each lifted to the right height by the graphics card.
import { BufferAttribute, Frustum, InstancedBufferAttribute, InstancedBufferGeometry, Box3, Matrix4, Mesh, MeshStandardMaterial } from 'three'
import { FLOCKS, N, STEP, SIZE, X0, Z0, WOOD, WALLS, ease, noise, inside, dice } from './land.js'
import { LAND_GLSL, MIDDLE, HASH_GLSL, FAR_FRAG, bytes, dress, landGlsl } from './shade.js'

// Which kind of ground is where: red heather, green woodland floor, blue the tone of each field, alpha how long the grass is
export function makeCover(L) {
  const d = new Uint8Array(N * N * 4), wall = new Uint8Array(N * N), field = new Int32Array(N * N).fill(-1), cell = (x, z) => Math.min(N - 1, Math.max(0, Math.round((z - Z0) / STEP))) * N + Math.min(N - 1, Math.max(0, Math.round((x - X0) / STEP)))
  const line = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.1); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; wall[cell(x, z)] = 1; wall[cell(x + 1.2, z)] = 1 } }
  for (const w of WALLS) for (let i = 0; i < w.length - 1; i++) line(...w[i], ...w[i + 1])
  for (const l of [L.lane, L.beck, L.river]) for (let i = 0; i < l.length - 1; i++) line(l[i][0], l[i][1], l[i + 1][0], l[i + 1][1])
  // flood each field so it gets one tone of its own
  const tones = [], stack = [], rng = dice(21)
  for (let s = 0; s < N * N; s++) if (field[s] < 0 && !wall[s]) { const id = tones.length; tones.push([rng(), rng()]); stack.push(s); field[s] = id; while (stack.length) { const k = stack.pop(), i = k % N; if (i > 0 && field[k - 1] < 0 && !wall[k - 1]) { field[k - 1] = id; stack.push(k - 1) } if (i < N - 1 && field[k + 1] < 0 && !wall[k + 1]) { field[k + 1] = id; stack.push(k + 1) } if (k >= N && field[k - N] < 0 && !wall[k - N]) { field[k - N] = id; stack.push(k - N) } if (k < N * (N - 1) && field[k + N] < 0 && !wall[k + N]) { field[k + N] = id; stack.push(k + N) } } }
  for (const [x, z] of FLOCKS) { const f = field[cell(x, z)]; if (f >= 0) tones[f][1] = 0 } // where sheep graze the grass is short
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = X0 + i * STEP, z = Z0 + j * STEP, h = L.H[k]
    let f = field[k]; if (f < 0) f = field[k + 1] >= 0 ? field[k + 1] : field[k - 1] >= 0 ? field[k - 1] : field[k + N] >= 0 ? field[k + N] : field[Math.max(0, k - N)]
    const tone = f >= 0 ? tones[f] : [.5, .5]
    d[k * 4] = h > 26 ? 255 * ease(38, 54, h + noise(x / 38, z / 42) * 10 + noise(x / 9, z / 10) * 4) : 0
    let wood = 0; if (x > 385 && x < 645 && z > 20 && z < 240) { const e = noise(x / 14, z / 14) * 5; wood = inside(WOOD, x + e, z - e) ? 1 : 0 } if (x < -200 || x > 792 && z < 280 && z > -300) wood = Math.max(wood, ease(x < 0 ? -200 : 792, x < 0 ? -212 : 806, x)) * .9
    d[k * 4 + 1] = 255 * wood; d[k * 4 + 2] = 255 * tone[0]
    // long grass: the edges of tracks, a few hay meadows, and rough ground higher up
    const edge = Math.min(wall[k] ? 0 : 9, 9); d[k * 4 + 3] = 255 * Math.min(1, Math.max(0, (tone[1] > .62 && h < 24 ? .62 : .02 + .16 * ease(14, 40, h)) + .24 * noise(x / 17, z / 13)) + (edge ? 0 : .62))
  }
  // soften the wood's edge and the long grass by the walls
  for (const c of [1, 3]) for (let r = 0; r < 2; r++) { const s = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) s[k] = d[k * 4 + c]; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; d[k * 4 + c] = (s[k] * 2 + s[k - 1] + s[k + 1] + s[k - N] + s[k + N]) / 6 } }
  return d
}
export function makeMask(L) { // distances in tenths of a metre: track, lane, water
  const d = new Uint8Array(L.M * L.M * 4), q = v => Math.max(0, Math.min(255, 128 + v * 10)); for (let k = 0; k < L.M * L.M; k++) { d[k * 4] = q(L.toTrack[k]); d[k * 4 + 1] = q(L.toLane[k]); d[k * 4 + 2] = q(L.toWater[k]); d[k * 4 + 3] = q(L.toGreen[k]) } return d
}
export function makeSlopes(L, STEP = MIDDLE.STEP, steep = 106) { // which way the ground tips, worked out from the finished heights
  const d = new Uint8Array(N * N * 4), H = L.H, rng = dice(3)
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, a = (4 * (H[k + 1] - H[k - 1]) + H[k + 1 - N] - H[k - 1 - N] + H[k + 1 + N] - H[k - 1 + N]) / (12 * STEP), b = (4 * (H[k + N] - H[k - N]) + H[k + N - 1] - H[k - N - 1] + H[k + N + 1] - H[k - N + 1]) / (12 * STEP), still = a * a + b * b < 1e-9; d[k * 4] = Math.max(0, Math.min(255, 128 - a * steep + (still ? 0 : rng() - .5))); d[k * 4 + 1] = Math.max(0, Math.min(255, 128 - b * steep + (still ? 0 : rng() - .5))); d[k * 4 + 2] = 128; d[k * 4 + 3] = 255 }
  for (let i = 0; i < N; i++) for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) { d[k * 4] = d[k * 4 + 1] = 128; d[k * 4 + 3] = 255 }
  return d
}

export const GROUND_GLSL = /* glsl */`
uniform highp sampler2DArray groundTex, reliefTex; uniform sampler2D landMask, landCover, landSlope;
vec3 gCol, gSlope; float gWet, gDim = 1.;
// each field has its own green, with paler and darker drifts through it
vec3 fieldTone(float own, float n1, float n2) { return mix(vec3(.80, .98, .92), vec3(1.15, 1.05, .82), own) * (.72 + .56 * n2) * mix(vec3(1.), vec3(1.09, 1.02, .86), smoothstep(.45, .75, n1) * .8); }
vec2 gAt, gX, gY; float gFar;
void lay(float n, float size, float w, float bump) {
  if (w < .004) return; vec2 uv = gAt / size, dx = gX / size, dy = gY / size;
  gCol += textureGrad(groundTex, vec3(uv, n), dx, dy).rgb * w;
  if (gFar < 55.) { vec3 r = textureGrad(reliefTex, vec3(uv, n), dx, dy).rgb; w *= bump * smoothstep(55., 35., gFar); gSlope += vec3(r.x * 2. - 1., 0., 1. - r.y * 2.) * w; } // small bumps only matter close by
}
void groundLook(vec3 at, float far) {
  gFar = far; gAt = at.xz; gX = dFdx(gAt); gY = dFdy(gAt); gCol = vec3(0.); gSlope = vec3(0.); gWet = 0.;
  vec2 uv = (gAt - LAND_O) / LAND_SIZE; vec4 m = (texture2D(landMask, uv) * 255. - 128.) / 10., c = texture2D(landCover, uv);
  float n1 = textureGrad(reliefTex, vec3(gAt * .021, 1.), gX * .021, gY * .021).b, n2 = textureGrad(reliefTex, vec3(gAt.yx * .0067, 0.), gX.yx * .0067, gY.yx * .0067).b, fine = textureGrad(reliefTex, vec3(gAt * .33, 2.), gX * .33, gY * .33).b;
  float ragged = (fine - .5) * .8 + (n1 - .5) * .9;
  float road = smoothstep(.35, -.15, m.g + ragged * .45), track = smoothstep(.4, -.45, m.r + ragged * .9) * (1. - road), bed = smoothstep(.75, -.2, m.b + ragged * .7) * (1. - road);
  float middle = smoothstep(-.85, -1.3, m.r + ragged * .5) * .75 * smoothstep(12., 34., length(at.xz - vec2(95., 0.))); track *= 1. - middle; // grass down the middle of a farm track
  float heather = smoothstep(.3, .62, c.r + (n1 - .5) * .6), wood = smoothstep(.3, .7, c.g + (n1 - .5) * .5), rough = clamp(c.a * 1.25 + (n1 - .5) * .9, 0., 1.);
  gDim = 1. - .38 * wood; float left = 1.; left -= bed; float wRoad = road * left; left -= wRoad; float wTrack = track * left; left -= wTrack; float wWood = wood * left; left -= wWood; float wMoor = heather * left; left -= wMoor;
  float g = left * (1. - rough * .7); lay(0., 2.3, g * .6, 1.); { gAt = mat2(.8, .6, -.6, .8) * at.xz; gX = dFdx(gAt); gY = dFdy(gAt); lay(0., 7.7, g * .4, .6); gAt = at.xz; gX = dFdx(gAt); gY = dFdy(gAt); }
  float way = smoothstep(.5, -.5, m.a + ragged * .7); rough *= 1. - way * .85; lay(1., 3.1, left - g, 1.1); vec3 grass = gCol; grass *= mix(vec3(1.), vec3(1.16, 1.02, .92), way * (.55 + .45 * smoothstep(-.6, -1.3, m.a))); // a ridden way through the grass is shorter and paler
  grass *= fieldTone(c.b, n1, n2);
  // under the grass plants it is dark; further off, long grass shows the colour of its seed heads and flowers
  float close_ = smoothstep(46., 16., far); grass *= mix(vec3(1.06, 1.02, .88), vec3(.8), close_); float heads = smoothstep(.42, .85, rough) * (1. - close_); grass = mix(grass, vec3(.175, .165, .062) * (.62 + .8 * fine), heads * .55 * smoothstep(.3, .62, fine * .55 + n1 * .5)); gCol = grass;
  lay(2., 2.1, wTrack, 1.3); lay(3., 2.6, wRoad, .8); { vec3 k = gCol; lay(4., 1.9, wWood, 1.2); gCol = mix(gCol, k + vec3(.050, .066, .018) * (.6 + .9 * n1) * wWood, smoothstep(20., 50., far)); } // the wood's floor is mostly bracken once you're too far off to see each plant
  { vec3 k = gCol; lay(5., 3.3, wMoor, 1.2); if (wMoor > .004) { vec3 bloom = mix(vec3(.062, .060, .026), vec3(.112, .066, .078), smoothstep(.38, .62, n1 + (fine - .5) * .35)) * (.7 + .6 * n2); gCol = mix(gCol, k + bloom * wMoor, mix(.55, 1., smoothstep(18., 48., far))); } } // from further off, heather is the colour of its flowers lay(6., 1.5, bed, 1.4);
  gWet = smoothstep(.35, -.1, m.b + ragged * .3); gCol *= 1. - .5 * gWet; // wet stones and mud by the water
  float damp = smoothstep(1.4, .2, m.r) * (1. - road) * smoothstep(.55, .3, n1); gCol *= 1. - .22 * damp;
}`

// `wide`: the big square round the middle one. Its slopes are steeper, and where they are it shows bare rock.
const ROCK = /* glsl */`
  { vec2 lean = (texture2D(landSlope, uv).rg * 255. - 128.) / 52.; float steep = length(lean), high = smoothstep(150., 260., at.y), bare = smoothstep(.72, 1.02, steep + (n1 - .5) * .5 + (fine - .5) * .25 + high * .42 + smoothstep(285., 300., at.y)) * (1. - wRoad) * (1. - .8 * bed);
    if (bare > .004) { vec3 k = abs(vec3(lean.x, .45, lean.y)); k = k * k / dot(k, k); vec2 px = at.zy / vec2(6.5, 5.), pz = at.xy / vec2(6.5, 5.), py = at.xz / 6.;
      vec3 stone_ = texture(groundTex, vec3(px, 6.)).rgb * k.x + texture(groundTex, vec3(pz, 6.)).rgb * k.z + texture(groundTex, vec3(py, 6.)).rgb * k.y, rel = texture(reliefTex, vec3(px * .31, 6.)).rgb * k.x + texture(reliefTex, vec3(pz * .31, 6.)).rgb * k.z + texture(reliefTex, vec3(py * .31, 6.)).rgb * k.y;
      float layers_ = .5 + .5 * sin(at.y * .16 + n2 * 16. + n1 * 5.) * (.6 + .4 * sin(at.y * .043 + n2 * 6.)), grey = dot(stone_, vec3(.35, .45, .2)); vec3 rock = mix(vec3(grey), stone_, .35) * mix(vec3(.62, .6, .6), vec3(1.05, 1.02, .98), layers_ * .6 + rel.b * .6) * mix(1.5, 1., high);
      gCol = mix(gCol, rock, bare); gSlope = mix(gSlope, vec3(rel.x - .5, 0., rel.y - .5) * 2.6 + vec3(lean.x, 0., lean.y) * .0, bare); gRock = bare; } }`
export function groundMaterial(shared, patches = true, wide = null) {
  const GLSL = wide ? landGlsl(wide) : LAND_GLSL, look = wide ? GROUND_GLSL.replace('vec3 gCol,', 'float gRock = 0.; vec3 gCol,').replace('gWet = smoothstep(.35, -.1, m.b', ROCK + '\n  gWet = smoothstep(.35, -.1, m.b') : GROUND_GLSL, lean = wide ? '52.' : '106.'
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })
  return dress(m, wide ? 'country-wide' : patches ? 'country-ground' : 'country-turf', shared, !patches ? [['#include <common>', '#include <common>\nvarying vec3 vPlace;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;']] : [
    ['#include <common>', '#include <common>\nattribute vec3 patchAt; varying vec3 vPlace;' + GLSL],
    ['#include <begin_vertex>', `vec2 spot = patchAt.xy + position.xz * patchAt.z; float gap = patchAt.z / 16.;
  vec3 transformed = vec3(spot.x, landSmooth(spot), spot.y); vPlace = transformed; transformed.y += position.y * patchAt.z * .045;
  ${wide ? '' : 'if (abs(spot.x) < 94.5 - gap && abs(spot.y) < 74.5 - gap) transformed.y -= .3; // the showground lays its own floor'}`]
  ], [
    ['#include <common>', '#include <common>' + GLSL.replace('uniform highp sampler2D landH;', '').split('vec2 landPick')[0] + look], ...FAR_FRAG,
    ['#include <map_fragment>', 'groundLook(vPlace, distance(cameraPosition, vPlace)); diffuseColor.rgb = gCol;'],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .45, gWet);'],
    ['#include <normal_fragment_begin>', `vec2 tip = (texture2D(landSlope, (vPlace.xz - LAND_O) / LAND_SIZE)${'.rg * 255. - 128.) / ' + lean}; float faceDirection = 1.;
  vec3 normal = normalize((viewMatrix * vec4(tip.x + gSlope.x * .75, 1., tip.y + gSlope.z * .75, 0.)).xyz), nonPerturbedNormal = normal;`],
    ['#include <normal_fragment_maps>', ''], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularF90 = mix(.05, 1., gWet);'],
    ['#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  { float through = pow(saturate(dot(-geometryViewDir, directLight.direction)), 3.); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(.75, .85, .3) * through * .16 * (1. - gWet); } // grass glows a little with the sun behind it`],
    ['#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= gDim; // less sky gets in under the trees']
  ])
}

// `wide`: the same for the big square, as eight squares round the middle one
export function makeTerrain(L, shared, quality, wide = null) {
  const { X0, Z0, STEP, SIZE } = wide || MIDDLE, TILES = wide ? 3 : 1
  const Q = 16, W = Q + 3, pos = new Float32Array(W * W * 3), idx = []
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 3; pos[k] = Math.min(1, Math.max(0, (i - 1) / Q)); pos[k + 2] = Math.min(1, Math.max(0, (j - 1) / Q)); pos[k + 1] = i === 0 || j === 0 || i === W - 1 || j === W - 1 ? -1 : 0 }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (i + j & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b) }
  const g = new InstancedBufferGeometry(), MAX = wide ? 420 : 320; g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx)
  const at = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3); at.setUsage(35048); g.setAttribute('patchAt', at)
  const mesh = new Mesh(g, groundMaterial(shared, true, wide)); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = wide ? 'wide ground' : 'ground'
  // lowest and highest ground in every square, so patches out of sight can be left out
  const DEEP = wide ? 4 : 6, range = []; for (let l = DEEP; l >= 0; l--) { const n = TILES << l, r = new Float32Array(n * n * 2); range[l] = r; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; if (l === DEEP) { const s = (N - 1) / n; for (let b = Math.floor(j * s) - 1; b <= (j + 1) * s + 1; b++) for (let a = Math.floor(i * s) - 1; a <= (i + 1) * s + 1; a++) { const h = L.H[Math.min(N - 1, Math.max(0, b)) * N + Math.min(N - 1, Math.max(0, a))]; if (h < lo) lo = h; if (h > hi) hi = h } } else for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((j * 2 + b) * n * 2 + i * 2 + a) * 2; lo = Math.min(lo, range[l + 1][k]); hi = Math.max(hi, range[l + 1][k + 1]) } r[(j * n + i) * 2] = lo; r[(j * n + i) * 2 + 1] = hi } }
  const box = new Box3(), fr = new Frustum(), mat = new Matrix4(), reach = [1.25, 1.6, 2.1][quality]; let count = 0
  const visit = (l, i, j, c, sure) => {
    const n = TILES << l, s = SIZE / n, x = X0 + i * s, z = Z0 + j * s, k = (j * n + i) * 2, lo = range[l][k], hi = range[l][k + 1]
    box.min.set(x, lo - s * .05, z); box.max.set(x + s, hi, z + s); if (!fr.intersectsBox(box)) return
    const dx = Math.max(x - c.x, 0, c.x - x - s), dz = Math.max(z - c.z, 0, c.z - z - s), dy = Math.max(lo - c.y, 0, c.y - hi)
    if (l < DEEP && dx * dx + dy * dy + dz * dz < s * s * reach * reach) { visit(l + 1, i * 2, j * 2, c); visit(l + 1, i * 2 + 1, j * 2, c); visit(l + 1, i * 2, j * 2 + 1, c); visit(l + 1, i * 2 + 1, j * 2 + 1, c) }
    else if (count < MAX) { at.array[count * 3] = x; at.array[count * 3 + 1] = z; at.array[count * 3 + 2] = s; count++ }
  }
  const c = { x: 0, y: 0, z: 0 }
  mesh.pick = camera => { camera.updateMatrixWorld(); mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(mat); const e = camera.matrixWorld.elements; c.x = e[12]; c.y = e[13]; c.z = e[14]; count = 0; for (let j = 0; j < TILES; j++) for (let i = 0; i < TILES; i++) if (TILES === 1 || i !== 1 || j !== 1) visit(0, i, j, c); g.instanceCount = count; at.clearUpdateRanges(); at.addUpdateRange(0, count * 3); at.needsUpdate = true; return count }
  return mesh
}
