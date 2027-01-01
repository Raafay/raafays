// Bits of shader and texture code the countryside's materials share.
import { DataArrayTexture, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, NoColorSpace, RedFormat, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace, Texture } from 'three'
import { N, STEP, SIZE, X0, Z0 } from './land.js'

export async function image(url) { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url; await i.decode(); return i }
// a tall sheet of square pictures becomes a stack of layers
export async function layers(url, color, renderer, half = false, rest = async () => { }) {
  const im = await image(url); await rest(); const S = half ? im.width / 2 : im.width, n = Math.round(im.height / im.width), c = document.createElement('canvas'); c.width = S; c.height = S * n
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S * n)
  const t = new DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * n).data.buffer), S, S, n)
  t.format = RGBAFormat; t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true
  c.width = c.height = 1; return t
}
export async function picture(url, color, renderer, repeat = false) {
  const t = new Texture(await image(url)); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  t.flipY = false; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t
}
export function bytes(data, w, h, linear = true) { const t = new DataTexture(data, w, h, RGBAFormat); t.magFilter = linear ? LinearFilter : NearestFilter; t.minFilter = linear ? LinearMipmapLinearFilter : NearestFilter; t.generateMipmaps = linear; t.needsUpdate = true; return t }

// the heights, for the graphics card: red is the control grid, green is the finished height at each grid point
export function heightTexture(L) {
  const d = new Float32Array(N * N * 2), H = L.H
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, a = i ? 1 : 0, b = i < N - 1 ? 1 : 0, c = j ? N : 0, e = j < N - 1 ? N : 0
    d[k * 2] = H[k]; d[k * 2 + 1] = (16 * H[k] + 4 * (H[k - a] + H[k + b] + H[k - c] + H[k + e]) + H[k - a - c] + H[k + b - c] + H[k - a + e] + H[k + b + e]) / 36
  }
  const t = new DataTexture(d, N, N, RGFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; return t
}
// g: which square of land, the one in the middle or the big one round it (wide.js)
export const landGlsl = g => /* glsl */`
#define LAND_N ${N}
#define LAND_O vec2(${g.X0.toFixed(1)}, ${g.Z0.toFixed(1)})
#define LAND_STEP ${g.STEP.toFixed(2)}
#define LAND_SIZE ${g.SIZE.toFixed(1)}
uniform highp sampler2D landH;
vec2 landPick(ivec2 p) { return texelFetch(landH, clamp(p, ivec2(0), ivec2(LAND_N - 1)), 0).rg; }
vec4 landWeights(float t) { float t2 = t * t, t3 = t2 * t; return vec4(1. - 3. * t + 3. * t2 - t3, 4. - 6. * t2 + 3. * t3, 1. + 3. * t + 3. * t2 - 3. * t3, t3) / 6.; }
float landSmooth(vec2 xz) { // exactly what ground() gives in land.js
  vec2 q = clamp((xz - LAND_O) / LAND_STEP, vec2(1.), vec2(float(LAND_N) - 3.001)), f = fract(q); ivec2 b = ivec2(floor(q)) - 1; vec4 wx = landWeights(f.x), wy = landWeights(f.y); float r = 0.;
  for (int j = 0; j < 4; j++) r += wy[j] * dot(wx, vec4(landPick(b + ivec2(0, j)).r, landPick(b + ivec2(1, j)).r, landPick(b + ivec2(2, j)).r, landPick(b + ivec2(3, j)).r));
  return r;
}
float landQuick(vec2 xz) { // close enough for grass
  vec2 q = (xz - LAND_O) / LAND_STEP, f = fract(q); ivec2 b = ivec2(floor(q));
  return mix(mix(landPick(b).g, landPick(b + ivec2(1, 0)).g, f.x), mix(landPick(b + ivec2(0, 1)).g, landPick(b + ivec2(1, 1)).g, f.x), f.y);
}`
export const MIDDLE = { X0, Z0, STEP, SIZE }, LAND_GLSL = landGlsl(MIDDLE)
export const HASH_GLSL = /* glsl */`
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }`

// Hook into one of three's materials. `more` are extra uniforms; vert and frag are lists of [what to find, what to put in its place]
export function dress(material, name, more, vert = [], frag = []) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, more)
    for (const [a, b] of vert) { if (!s.vertexShader.includes(a)) console.warn(name, 'vertex: no', a); s.vertexShader = s.vertexShader.replace(a, b) }
    for (const [a, b] of frag) { if (!s.fragmentShader.includes(a)) console.warn(name, 'fragment: no', a); s.fragmentShader = s.fragmentShader.replace(a, b) }
  }
  material.customProgramCacheKey = () => name; return material
}
// Far from the player there are no live shadows, so everything reads a picture of the shadows of trees and walls instead (see shadows.js)
export const FAR_FRAG = [['void main() {', `uniform sampler2D farShadow; varying vec3 vPlace;
void main() {
#ifdef FAR_SHADE
  vec2 farAt = (vPlace.xz - LAND_O) / LAND_SIZE; farShade = max(texture2D(farShadow, farAt).r, step(.499, max(abs(farAt.x - .5), abs(farAt.y - .5)))); // nothing is drawn beyond the edge of the picture
#endif`]]
