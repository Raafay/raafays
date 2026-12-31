// The helmet camera: movement blur, soft focus on the bike, glare, water on the lens, grain and colour.
import { parts, SLOT } from './shaders.js'
const FULL = `out vec2 vT; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vT = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`

// ---------- the bike ----------
// Drawn on its own, so it can be out of focus without smearing the road behind it.
export const bike = {
  vs: `${parts.FRAME}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec4 aD;
uniform mat4 uBike, uBikeVP; uniform vec3 uSize, uBase; uniform float uFlap; out vec3 vN; out vec3 vW; out vec2 vT; out float vAO; flat out int vK; out vec3 vL;
void main() {
  vec3 p = aP * uSize + uBase; vK = int(aD.y * 255. + .5); vL = p;
  if (vK == 8 && aT.y > .02) { float f = aT.y * aT.y; p += vec3(.004 * sin(uCam.w * 47. - aT.y * 9.), .007 * sin(uCam.w * 39. - aT.y * 7.) + .012, -.010 * sin(uCam.w * 31. - aT.y * 5.)) * f * uFlap; }
  vec4 w = uBike * vec4(p, 1.); vW = w.xyz; vN = mat3(uBike) * aN; vT = aT; vAO = aD.x; gl_Position = uBikeVP * w; }`,
  fs: `${parts.FRAME}${parts.LIGHT}
in vec3 vN; in vec3 vW; in vec2 vT; in float vAO; flat in int vK; in vec3 vL; out vec4 o; uniform sampler2D tDash, tRear, tNoise; uniform vec3 uCoat; uniform vec4 uKit; // screen brightness, wet, darkness overhead, brake light behind
void main() {
  vec3 N = normalize(vN), V = normalize(uCam.xyz - vW); bool inside = dot(N, V) < 0.; if (inside) N = -N;
  vec3 alb = vec3(.02); float rough = .45, metal = 0., coat = 0., a = 1.; vec3 e = vec3(0.);
  // kinds: 0 satin plastic, 1 aluminium, 2 rubber, 3 paint, 4 blue metal, 5 leather, 6 screen, 7 mirror, 8 red tag, 9 windscreen, 10 steel, 11 dark, 12 titanium, 13 carbon
  float g = texture(tNoise, vL.xz * 9. + vL.y * 5.).g, fine = texture(tNoise, vL.xy * 47. + vL.z * 31.).b;
  if (vK == 0) { alb = vec3(.017); rough = .42 + .14 * g; }
  else if (vK == 1) { alb = vec3(.27, .295, .335) * (.84 + .24 * g); metal = 1.; rough = .40 + .14 * g; }
  else if (vK == 2) { alb = vec3(.014); rough = .78; }
  else if (vK == 3) { alb = inside ? vec3(.010) : uCoat; rough = .3; coat = inside ? 0. : 1.; } // painted on the outside only
  else if (vK == 4) { alb = vec3(.012, .035, .15); metal = 1.; rough = .3; }
  else if (vK == 5) { alb = vec3(.022, .022, .023) * (.8 + .5 * fine); rough = .55; N = normalize(N + (vec3(fine, g, texture(tNoise, vL.zy * 43.).b) - .5) * .16); }
  else if (vK == 8) { alb = vec3(.44, .010, .010) * (.8 + .3 * fine); rough = .8; }
  else if (vK == 10) { alb = vec3(.20, .205, .22); metal = 1.; rough = .30; }
  else if (vK == 11) { alb = vec3(.006); rough = .9; }
  else if (vK == 12) { alb = vec3(.030, .031, .034); metal = 1.; rough = .34; }
  else if (vK == 13) { float w = step(0., sin(vL.x * 1500.) * sin(vL.z * 1500.)); alb = vec3(.018 + .014 * w); rough = .3; coat = .7; }
  float dim = uKit.z; vec3 R = reflect(-V, N);
  if (vK == 7) { // mirror glass: the real view behind
    vec3 c = texture(tRear, vec2(vT.x, 1. - vT.y)).rgb * .80; float edge = smoothstep(.0, .03, min(min(vT.x, 1. - vT.x), min(vT.y, 1. - vT.y)));
    o = vec4(c * edge + envMap(R, 1.) * uAmb.rgb * dim * .05, 1.); return;
  }
  if (vK == 6) { vec3 s = texture(tDash, vT).rgb; e = s * s * uKit.x; alb = vec3(.004); rough = .08; coat = .8; }
  // beads of water sitting on the bodywork
  float bead = 0.; if (uKit.y > .05 && (vK == 3 || vK == 0 || vK == 9 || vK == 6)) { vec2 q = (vK == 9 ? vT * vec2(26., 15.) : vL.xz * 120.); vec2 c = floor(q), f = fract(q) - .5; float h = fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5), r = .12 + .26 * fract(h * 7.); vec2 j = (vec2(fract(h * 13.), fract(h * 29.)) - .5) * .4; float d = length(f - j) / r; if (h < uKit.y * .55 && d < 1.) { bead = 1. - d * d; N = normalize(N + vec3((f.x - j.x), 0., (f.y - j.y)) * 2.2); rough = .06; R = reflect(-V, N); } }
  float nv = clamp(dot(N, V), 0., 1.), light = vAO * vAO * .25 + vAO * .75;
  vec3 lit = uAmb.rgb * light * dim + vec3(1., .82, .58) * uBeam.w * uKit.w * light * .3;
  if (vK == 9) { // windscreen: mostly clear, a little smoky, brighter where it catches the sky
    float F = .035 + .9 * pow(1. - nv, 4.); vec3 c = envMap(R, .6) * uAmb.rgb * dim * F + bead * envMap(-R, 1.) * uAmb.rgb * dim * .25; float k = .13 + .30 * pow(1. - nv, 2.) + bead * .22; o = vec4(c + vec3(.010) * lit * k, clamp(k + F * .5, 0., 1.)); return;
  }
  float f0 = .04, open = clamp(vAO * 1.4, 0., 1.);
  vec3 spec = metal > .5 ? alb : vec3(f0); vec3 F = spec + (max(vec3(1. - rough), spec) - spec) * pow(1. - nv, 5.);
  vec3 c = alb * lit * (1. - metal) + envMap(R, rough * 6.5) * uAmb.rgb * F * open * dim * (metal > .5 ? 1. : 1. - rough * .6);
  if (coat > 0.) c += envMap(R, .4) * uAmb.rgb * dim * open * coat * (.04 + .9 * pow(1. - nv, 5.));
  o = vec4(c + e, 1.);
}` }

// ---------- after the picture is drawn ----------
export const copy = { vs: FULL, fs: `in vec2 vT; out vec4 o; uniform sampler2D tA; void main() { o = texture(tA, vT); }` }

// smear everything along the way it is really moving
export const smear = { vs: FULL, fs: `
in vec2 vT; out vec4 o; uniform sampler2D tA, tMove, tNoise; uniform vec4 uWay, uSpin, uTex; uniform float uAhead; // where things stream out from, shutter, strength | turn x, turn y, roll, shape | sizes | how far that is in front of us
void main() {
  vec2 q = uTex.xy; float k = texture(tMove, vT).r; // take the fastest thing close by, so quick shapes spread past their own edges
#ifdef CRISP // seen from behind, your own bike keeps still in the picture while the road goes by under it, so neither is smeared into the other
  float own = k; if (own > .03)
#endif
  k = max(k, max(max(texture(tMove, vT + vec2(q.x, 0.)).r, texture(tMove, vT - vec2(q.x, 0.)).r), max(texture(tMove, vT + vec2(0., q.y)).r, texture(tMove, vT - vec2(0., q.y)).r)) * .92);
  k = min(6. * k / max(1. - k, .02), 90.);
  vec2 p = vT * 2. - 1., v = (p * uAhead - uWay.xy) * k * uWay.z + uSpin.xy + uSpin.z * vec2(-p.y / uSpin.w, p.x * uSpin.w);
  float l = length(v); v *= min(l, .50) / max(l, 1e-5) * uWay.w * .5;
  float j = texture(tNoise, gl_FragCoord.xy / 256.).b - .5; vec4 s = vec4(0.); const int T = TAPS;
#ifdef CRISP
  s = vec4(min(texture(tA, vT).rgb, vec3(24.)), 1.) * .01; float least = own * .4;
  for (int i = 0; i < T; i++) { vec2 p = clamp(vT + v * ((float(i) + .5 + j) / float(T) - .5), .001, .999); s += vec4(min(texture(tA, p).rgb, vec3(24.)), 1.) * smoothstep(least * .6, least, texture(tMove, p).r + .0005); }
#else
  for (int i = 0; i < T; i++) { float t = (float(i) + .5 + j) / float(T) - .5; s += vec4(min(texture(tA, clamp(vT + v * t, .001, .999)).rgb, vec3(24.)), 1.); }
#endif
  o = vec4(s.rgb / s.a, 1.);
}` }

export const down = { vs: FULL, fs: `
in vec2 vT; out vec4 o; uniform sampler2D tA, tB; uniform vec4 uTex; // the first step also puts the bike in front, so nothing glows through it
vec3 at(vec2 p) { vec3 c = texture(tA, p).rgb; if (uTex.z > .5) { vec4 k = texture(tB, p); c = c * (1. - k.a) + k.rgb; } return c; }
void main() { vec2 q = uTex.xy; vec3 c = at(vT) * 4.; c += at(vT + q) + at(vT - q) + at(vT + vec2(q.x, -q.y)) + at(vT + vec2(-q.x, q.y)); o = vec4(min(c / 8., vec3(30.)), 1.); }` }
export const up = { vs: FULL, fs: `
in vec2 vT; out vec4 o; uniform sampler2D tA, tB; uniform vec4 uTex; // blur A outwards, add to B
void main() { vec2 q = uTex.xy; vec3 c = texture(tA, vT + vec2(-q.x * 2., 0.)).rgb + texture(tA, vT + vec2(q.x * 2., 0.)).rgb + texture(tA, vT + vec2(0., q.y * 2.)).rgb + texture(tA, vT - vec2(0., q.y * 2.)).rgb;
  c += 2. * (texture(tA, vT + q).rgb + texture(tA, vT - q).rgb + texture(tA, vT + vec2(q.x, -q.y)).rgb + texture(tA, vT + vec2(-q.x, q.y)).rgb); o = vec4(mix(texture(tB, vT).rgb, c / 12., uTex.z), 1.); }` }

// the bike, softer the closer it is
export const soft = { vs: FULL, fs: `
in vec2 vT; out vec4 o; uniform sampler2D tA; uniform vec4 uTex, uFocus; // sizes | focus height, how fast it softens, most blur, tilt
void main() {
  vec2 p = vT - vec2(.5, 0.); float y = p.y + p.x * uFocus.w; float r = clamp((uFocus.x - y) * uFocus.y, .07, 1.) * uFocus.z; vec4 s = texture(tA, vT); s.rgb = min(s.rgb, vec3(6.)); float n = 1.;
  for (int i = 0; i < 20; i++) { float f = (float(i) + .5) / 20., a = float(i) * 2.39996; vec4 q = texture(tA, vT + vec2(cos(a), sin(a)) * sqrt(f) * r * uTex.xy); s += vec4(min(q.rgb, vec3(1.6)), q.a); n += 1.; }
  o = s / n;
}` }

// drops on the lens: each one bends the view and blurs it
export const drops = {
  vs: `layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; uniform float uShape; out vec2 vQ; flat out vec4 vB;
void main() { vQ = aP; vB = iB; vec2 q = aP * iA.z; q.y *= iA.w; float c = cos(iB.y), s = sin(iB.y); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = vec4((iA.xy + vec2(q.x, q.y * uShape)) * 2. - 1., 0., 1.); }`,
  fs: `in vec2 vQ; flat in vec4 vB; out vec4 o;
void main() { float r = length(vQ); float w = 1. + .10 * sin(atan(vQ.y, vQ.x) * 3. + vB.z); r /= w; if (r > 1.) discard; float a = smoothstep(1., .25, r) * vB.x * .85; o = vec4(vec2(vQ * r * .5) * a + .5 * a, a * vB.w, a); }` }

// everything put together, bent through a wide lens and developed
export const develop = { vs: FULL, fs: `
in vec2 vT; out vec4 o; uniform sampler2D tA, tGlow, tBike, tDrops, tHaze, tNoise;
uniform vec4 uLens;  // bend, colour fringe, shape, zoom
uniform vec4 uTone;  // brightness, darkness of the day, crash 0..1, time
uniform vec4 uPix;   // size, grain shift
uniform vec4 uGlass, uKnob; // the joystick, which is clear glass with a smaller piece on top: the middle and size of each, in dots, and how much of it there is
vec2 bend(vec2 p, float k) { vec2 q = p * vec2(uLens.z, 1.); float m = uLens.z * uLens.z + 1., r = dot(q, q) / m; return p * (1. + k * r) / (1. + k); }
vec3 film(vec3 x) { x = max(x, 0.); return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 f = gl_FragCoord.xy, fan = vec2(0.); float sheen = 0.;
  if (uGlass.w > 0.) { // glass only shows by what it does to the road behind it: the rim squeezes the view in, and the knob makes it a little bigger
    vec2 g = f - uGlass.xy, k = f - uKnob.xy; float r = length(g) / uGlass.z, q = length(k) / uKnob.z;
    if (q < 1.) { float e = q * q * q; f = uKnob.xy + k * mix(1., .70 + .62 * e * q, uGlass.w); fan = k / uKnob.z * e * .0035; sheen = (.075 + .13 * e * q) * uGlass.w; }
    else if (r < 1.) { float e = smoothstep(.60, 1., r); e *= e; f -= g * e * .46 * uGlass.w; fan = g / uGlass.z * e * .0030; sheen = (.030 + .10 * e) * uGlass.w; }
  }
  vec2 p = f / uPix.xy * 2. - 1.;
  if (uTone.z > 0.) { float n = texture(tNoise, vec2(floor(vT.y * 90.) / 90., uTone.w * 3.)).b; p.x += (n - .5) * .22 * uTone.z * step(.55, texture(tNoise, vec2(uTone.w * 1.7, floor(vT.y * 14.) / 14.)).b); }
  vec4 d = texture(tDrops, vT); vec2 off = d.a > .01 ? (d.rg - .5 * d.a) * -.07 : vec2(0.);
  vec2 b = bend(p, uLens.x), e = normalize(p + 1e-5) * dot(p, p) * uLens.y + fan; vec2 uv = b * .5 + .5 + off;
  vec3 c = vec3(texture(tA, uv + e).r, texture(tA, uv).g, texture(tA, uv - e).b);
  if (d.a > .01) c = mix(c, texture(tHaze, uv).rgb * (1. + .10 * d.a), clamp(d.b, 0., 1.));
  vec4 k = texture(tBike, uv + off * .4); vec2 k2 = vec2(texture(tBike, uv + e * 1.3 + off * .4).r, texture(tBike, uv - e * 1.3 + off * .4).b); k.rgb = vec3(mix(k.r, k2.x, .8), k.g, mix(k.b, k2.y, .8));
  c = c * (1. - k.a) + k.rgb;
  c = mix(c, texture(tGlow, uv).rgb, .06 + .06 * uTone.y); c = max(c - .010 * (1. - .7 * uTone.y), 0.);
  float v = dot(p * vec2(mix(1., uLens.z, .5), 1.), p); c *= mix(1., .30, smoothstep(.35, 2.1, v));
  c = film(c * uTone.x);
  // developed cool and a little faded, with deep blacks
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .98); c = mix(c, c * c * (3. - 2. * c), .42);
  c *= mix(vec3(.74, .97, 1.20), vec3(.965, 1., 1.085), smoothstep(.0, .80, l));
  c = pow(max(c, 0.), vec3(1. / 2.2));
  float n = texture(tNoise, gl_FragCoord.xy / 256. + uPix.zw).b - .5; c += n * mix(.042, .014, l) * (1. + uTone.y * .5);
  if (uTone.z > 0.) { float g = texture(tNoise, vT * 3.1 + uTone.w * 7.).b; c = mix(c, vec3(g * .35), smoothstep(.55, 1., uTone.z)); }
  o = vec4(mix(c, vec3(1.), sheen), 1.);
}` }
