// Everything the graphics card runs. Distances are metres.
//
// The world is described along the road: x is across it (0 is the middle of lane 2, left is negative),
// y is up, and d is how far ahead of the rider. place() bends that straight road into the real one,
// so nothing else has to know about corners or hills.

export const N = 64, STEP = 32, BEHIND = 8, LOOP = 1800
export const SLOT = { vp: 0, cam: 16, road: 20, pass: 24, amb: 28, fog: 32, beam: 36, misc: 40, view: 44, shade: 48, curve: 72, land: 72 + N * 4, land2: 72 + N * 8, end: 72 + N * 12 }

const FRAME = `
layout(std140) uniform Frame {
  mat4 uVP;
  vec4 uCam;    // where the camera is, and the time
  vec4 uRoad;   // distance ridden (loops), distance past the last curve point, speed, rider's x
  vec4 uPass;   // 0 picture, 1 movement, 2 wet reflection, 3 mirrors | 1 or -1 | spare | how wet
  vec4 uAmb;    // light from the sky, and how dark it is
  vec4 uFog;    // haze colour and thickness
  vec4 uBeam;   // headlight x, height, brightness | lamps on
  vec4 uMisc;   // rain, compass heading, flash of blue light, spare
  vec4 uView;   // size of the picture, and one over it
  vec4 uShade[6];
  vec4 uCurve[${N}];
  vec4 uLand[${N}];   // left bank, right bank, left wood, right wood
  vec4 uLand2[${N}];  // moorland, town, street lamps, left barrier
};
const float LEFT = -8.775, RIGHT = 23.175, MID = 7.2;
`

const PLACE = `
vec4 smoothly(vec4 a, vec4 b, vec4 c, vec4 d, float t) { return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a))); }
vec4 along(float d) {
  float f = clamp((d + uRoad.y) / ${STEP}. + ${BEHIND}., 1., ${N - 3}.999); int i = int(f);
  return smoothly(uCurve[i - 1], uCurve[i], uCurve[i + 1], uCurve[i + 2], f - float(i));
}
vec4 landAt(float d) { float f = clamp((d + uRoad.y) / ${STEP}. + ${BEHIND}., 0., ${N - 2}.999); int i = int(f); return mix(uLand[i], uLand[i + 1], smoothstep(0., 1., f - float(i))); }
vec4 land2At(float d) { float f = clamp((d + uRoad.y) / ${STEP}. + ${BEHIND}., 0., ${N - 2}.999); int i = int(f); return mix(uLand2[i], uLand2[i + 1], f - float(i)); }
vec3 place(vec3 p, out float turn) {
  vec4 q = along(p.z); turn = q.w;
  return vec3(q.x + p.x * cos(q.w), q.y + p.y * uPass.y, -(q.z - p.x * sin(q.w)));
}
// How high the ground is beside the road.
float ground(float x, float d, vec4 L) {
  float t = max(LEFT - x, x - RIGHT); if (t <= 0.) return 0.;
  float s = (uRoad.x + d) * 6.2831853 / ${LOOP}.;
  float bank = x < 0. ? L.x : L.y, far = smoothstep(18., 160., t);
  return bank * smoothstep(1.1, 13., t) + far * (sin(s * 4. + x * .009) * 7. + sin(s * 7. - x * .021 + 1.3) * 3.4 + bank * .4) - .05;
}
`

const LIGHT = `
uniform sampler2D tEnv;
vec3 envMap(vec3 v, float lod) {
  float a = atan(v.x, -v.z) / 6.2831853;
  return textureLod(tEnv, vec2(a, .5 - asin(clamp(v.y, -1., 1.)) / 3.1415927), lod).rgb * 2.6;
}
// Darkness under bridges.
float under(float d, float y) {
  float k = 1.;
  for (int i = 0; i < 6; i++) { vec4 b = uShade[i]; if (b.z > 0.) k *= 1. - b.z * smoothstep(b.x - 9., b.x + 1.5, d) * (1. - smoothstep(b.y - 1.5, b.y + 9., d)) * (1. - smoothstep(b.w - 1., b.w + 1., y)); }
  return k;
}
// The rider's own headlight, and the lamps down the middle of the motorway.
vec3 lamps(vec3 p, vec3 n) {
  vec3 o = vec3(0.);
  if (uBeam.z > 0. && p.z > -1.) {
    vec3 L = vec3(uBeam.x, uBeam.y, .4) - p; float r2 = dot(L, L); vec3 l = L * inversesqrt(r2);
    float a = atan(p.x - uBeam.x, max(p.z, .1)), e = (p.y - uBeam.y) / max(p.z, 1.);
    o += vec3(1., .95, .87) * uBeam.z * (exp(-a * a * 14.) * .75 + exp(-a * a * 2.6) * .25) * smoothstep(.13, -.012, e) * (max(dot(n, l), 0.) * .9 + .10) * 760. / (r2 * .5 + 200.);
  }
  return o;
}
vec3 street(vec3 p, float lit) {
  if (uBeam.w * lit <= 0.) return vec3(0.);
  float s = mod(uRoad.x + p.z + 18., 36.) - 18., x = abs(p.x - MID) - 2.2, h = 11.5 - p.y;
  return vec3(1., .82, .58) * uBeam.w * lit * .78 * h * h * h / pow(h * h + s * s * 1.25 + x * x, 1.5);
}
vec3 haze(vec3 c, vec3 w) { float r = length(w - uCam.xyz); return mix(uFog.rgb, c, exp(-pow(r * uFog.w, 1.25))); }
// How quickly something slides across the picture: its speed past the rider over its distance.
vec4 moving(vec3 w, float rel) { float k = rel / max(length(w - uCam.xyz), .6); return vec4(k / (k + 6.), 0., 0., 1.); }
`

// ---------- sky and distant hills ----------
export const sky = {
  vs: `${FRAME}
out vec2 vN; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vN = p; gl_Position = vec4(p, .99999, 1.); }`,
  fs: `${FRAME}
in vec2 vN; out vec4 o; uniform sampler2D tSky, tNoise; uniform vec3 uRight, uUp, uAhead; uniform vec4 uHills; // height, green to brown, town, spare
float ridge(vec2 q) { return texture(tNoise, q).r * .62 + texture(tNoise, q * 2.7 + .3).g * .28 + texture(tNoise, q * 7.1).g * .1; }
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = vec4(0., 0., 0., 1.); return; }
  vec3 v = normalize(uAhead + uRight * vN.x + uUp * vN.y); v.y *= uPass.y;
  float el = asin(clamp(v.y, -1., 1.)) * 57.29578, az = atan(v.x, -v.z) + uMisc.y;
  vec3 c = texture(tSky, vec2(az / 6.2831853, clamp((90. - el) / 95., 0., .999))).rgb * 2.6;
  c *= 1. - uAmb.w * .25;
  float low = exp(-max(el, 0.) * .16);
  c = c * uAmb.rgb; c = mix(c, uFog.rgb, low * .55 * smoothstep(-1., 2., el + 1.));
  // two rows of hills, the far one paler
  vec2 dir = vec2(sin(az), cos(az));
  vec2 here = vec2(uHills.w * .00006, 0.);
  float f1 = (ridge(dir * .32 + here + .13) - .30) * uHills.x * 11., f2 = (ridge(dir * .21 + here * 1.8 + .61) - .34) * uHills.x * 9.;
  float px = fwidth(el) + .02;
  vec3 land = mix(vec3(.052, .07, .034), vec3(.085, .074, .046), uHills.y) * uAmb.rgb;
  float t1 = texture(tNoise, vec2(az * 3., el * .22)).g;
  c = mix(c, mix(uFog.rgb, land * (.7 + .5 * t1), .34), smoothstep(-px, px, f1 - el));
  c = mix(c, mix(uFog.rgb, land * (.6 + .7 * t1), .6), smoothstep(-px, px, f2 - el));
  c = mix(c, uFog.rgb * .55 + land * .3, smoothstep(0., -1.5, el));
  // lightning
  c += uMisc.z * vec3(.6, .7, 1.) * low;
  o = vec4(c, 1.);
}` }

// ---------- the motorway itself ----------
export const road = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; out vec3 vP; out vec3 vW; out vec4 vL;
void main() { float t; vP = vec3(aP.x, 0., aP.y); vL = land2At(aP.y); vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.); }`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec4 vL; out vec4 o;
uniform sampler2D tTar, tNoise, tRefl; uniform float uMirrorOn;
float upto(float x, float k) { float f = floor(x); return f * k + min(x - f, k); }
float dash(float s, float len, float per, float w) { float a = (s - .5 * w) / per, b = (s + .5 * w) / per, k = len / per; return clamp((upto(b, k) - upto(a, k)) / max(b - a, 1e-5), 0., 1.); }
float stripe(float x, float c, float w, float f) { return clamp((min(x + .5 * f, c + .5 * w) - max(x - .5 * f, c - .5 * w)) / f, 0., 1.); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  float s = uRoad.x + vP.z, x = vP.x < MID ? vP.x : 2. * MID - vP.x, side = vP.x < MID ? 0. : 1.;
  float fx = max(fwidth(vP.x), .002), fs = max(fwidth(vP.z), .002), dist = length(vW - uCam.xyz);
  vec3 V = normalize(uCam.xyz - vW);
  float lane = floor((x + 5.475) / 3.65), mid = (lane - 1.) * 3.65, xl = x - mid;
  bool shoulder = x < -5.475;
  // tarmac: a photo close up, then slower changes so it never looks tiled
  vec3 t = texture(tTar, vec2(vP.x, s) / 5.).rgb, t2 = texture(tTar, vec2(vP.x * 1.7 + .31, s) / 18.).rgb;
  float n1 = texture(tNoise, vec2(vP.x / 26., s / 60.)).r, n2 = texture(tNoise, vec2(vP.x / 7.5, s / 18.)).g, n3 = texture(tNoise, vec2(vP.x / 3.1 + .4, s / 200.)).g;
  float tone = .050 * (.72 + .56 * t.r) * (.8 + .4 * t2.r) * (.74 + .36 * n1 + .16 * n3);
  float rut = shoulder ? 0. : exp(-pow((abs(xl) - .86) / .34, 2.));
  tone *= 1. - .13 * rut - (shoulder ? 0. : .16 * exp(-pow(xl / .28, 2.)) * (.4 + n3));
  tone *= shoulder ? 1.16 : 1.;
  // stretches laid at different times, with sealed joints
  float bay = floor(s / 150.), lay = hash(vec2(shoulder ? 9. : lane + side * 5., bay));
  tone *= .84 + .3 * lay;
  float joint = stripe(mod(s, 150.) - 75., 0., .05, fs * .8 + .01) * .0 + stripe(xl, shoulder ? 1.6 : 1.72, .035, fx) * .5;
  vec2 cell = vec2(lane + side * 7., floor(s / 22.5)); float hp = hash(cell + 3.7);
  if (hp > .86 && !shoulder) { // a patched repair
    vec2 q = vec2(xl - (hash(cell) - .5) * 1.6, mod(s, 22.5) - 11.25), z = vec2(.45 + hash(cell + 1.) * .9, 1. + hash(cell + 2.) * 6.), e = z - abs(q);
    float in_ = smoothstep(-.01, .02 + fs, min(e.x, e.y)); tone *= 1. - .3 * in_; joint = max(joint, in_ * smoothstep(.07 + fs, .02, min(e.x, e.y)) * .8);
  }
  tone *= 1. - .55 * joint;
  vec3 alb = tone * vec3(1., 1.005, 1.02);
  // the strip under the central barrier
  float cent = smoothstep(6.45, 6.6, x); alb = mix(alb, vec3(.105, .102, .092) * (.6 + .7 * n2) * (.8 + .4 * t.r), cent);
  // white lines, worn where tyres cross them
  float wear = smoothstep(.2, .52, n2 * .6 + t.r * .4) * (.78 + .22 * n1), w = 0.;
  w = max(w, (stripe(x, -1.825, .13, fx) + stripe(x, 1.825, .13, fx)) * dash(s, 2., 9., fs));
  w = max(w, stripe(x, -5.475, .2, fx)); w = max(w, stripe(x, 5.475, .2, fx));
  float rib = stripe(x, -5.475, .2, fx) * dash(s, .06, .5, fs);
  alb = mix(alb, vec3(.50, .51, .50) * (.78 + .3 * t.r), clamp(w * wear, 0., 1.)); alb += rib * .03;
  // studs in the gaps between the marks
  float stud = (stripe(x, -1.825, .1, fx) + stripe(x, 1.825, .1, fx) + stripe(x, -5.64, .1, fx) + stripe(x, 5.64, .1, fx)) * dash(s - 5.44, .12, 18., fs);
  vec3 studC = x < -4. ? vec3(1., .05, .03) : x > 4. ? vec3(1., .5, .05) : vec3(1.);
  alb = mix(alb, mix(vec3(.3), studC * .4, .6), stud * .8);
  // water: standing in the dips, thin everywhere else
  float wet = uPass.w, pool = smoothstep(.60 - .22 * wet, .76 - .22 * wet, n1 * .60 + n2 * .34 + rut * .07 + (1. - t.r) * .10) * wet * (1. - cent * .7);
  vec2 bump = (t.gb - .5) * 2.;
  float cosv = clamp(V.y, 0.02, 1.), rough = mix(mix(.75, .36, wet), .03, pool);
  alb *= mix(1., .62, wet * (1. - .35 * w)) * (1. - .25 * pool);
  float F = mix(.02, .042, wet) + (max(1. - rough, .02) - .02) * pow(1. - cosv, mix(5., 4., wet)) * mix(.78, 1., pool);
  vec3 refl;
  if (uMirrorOn > .5) {
    vec2 uv = gl_FragCoord.xy * uView.zw; float near = clamp(9. / dist, .05, 1.);
    uv += bump * vec2(.05, .035) * near * (1. - pool * .9);
    float lod = mix(3., .3, pool), sm = mix(.11, .008, pool) * near;
    refl = textureLod(tRefl, uv, lod).rgb * .34 + textureLod(tRefl, uv + vec2(0., sm * .5), lod).rgb * .24 + textureLod(tRefl, uv - vec2(0., sm * .5), lod).rgb * .22 + textureLod(tRefl, uv + vec2(0., sm), lod + .5).rgb * .1 + textureLod(tRefl, uv - vec2(0., sm), lod + .5).rgb * .1;
  } else refl = envMap(normalize(reflect(-V, normalize(vec3(bump.x * .2 * (1. - pool), 1., bump.y * .2 * (1. - pool))))), 2.) * uAmb.rgb;
  float dim = under(vP.z, 0.);
  vec3 P = vec3(vP.x, 0., vP.z), lit = uAmb.rgb * dim + lamps(P, vec3(0., 1., 0.)) + street(P, vL.z);
  vec3 c = alb * lit * (1. - F) + refl * F * mix(1., dim, .5);
  // paint and studs throw the headlight straight back
  float back = uBeam.z * exp(-pow(atan(vP.x - uBeam.x, max(vP.z, .1)), 2.) * 14.) * step(1., vP.z) / (1. + dist * .035);
  c += vec3(.5) * w * wear * back * .55 + studC * stud * back * 26.;
  o = vec4(haze(c, vW), 1.);
}` }

// ---------- grass banks and fields ----------
export const verge = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; out vec3 vP; out vec3 vW; out vec4 vL; out vec3 vG;
void main() {
  float t; vec4 L = landAt(aP.y); vL = land2At(aP.y); float y = ground(aP.x, aP.y, L); vP = vec3(aP.x, y, aP.y);
  float e = 1.5; vG = vec3(ground(aP.x + e, aP.y, L) - y, e, ground(aP.x, aP.y + e, landAt(aP.y + e)) - y);
  vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec4 vL; in vec3 vG; out vec4 o; uniform sampler2D tGrass, tNoise;
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  if (uPass.y < 0. && vP.y < .02) discard;
  float s = uRoad.x + vP.z, t = max(LEFT - vP.x, vP.x - RIGHT), dist = length(vW - uCam.xyz);
  vec3 g = texture(tGrass, vec2(vP.x, s) / 3.).rgb, g2 = texture(tGrass, vec2(vP.x + 1.3, s) / 11.25).rgb;
  float n = texture(tNoise, vec2(vP.x / 90., s / 225.)).r, m = texture(tNoise, vec2(vP.x / 17., s / 45.)).g;
  vec3 c = g * mix(vec3(.75), g2 * 9., .55) * (.55 + .9 * m);
  c = mix(c, c * vec3(1.35, 1.12, .7), smoothstep(.45, .75, n));                         // drier patches
  c = mix(c, vec3(.088, .072, .036) * (.45 + 1.1 * m) + c * .25, vL.x * smoothstep(3., 16., t) * smoothstep(.3, .6, n + m * .4)); // moor grass
  // fields further out, each its own green, split by hedges
  vec2 fcell = floor(vec2(vP.x / 95., s / 150.)); float h = fract(sin(dot(fcell, vec2(12.9, 78.2))) * 43758.5);
  float fld = smoothstep(45., 70., t) * (1. - vL.x); c = mix(c, c * mix(vec3(.8, .95, .7), vec3(1.5, 1.25, .8), h), fld);
  vec2 fe = abs(fract(vec2(vP.x / 95., s / 150.)) - .5); c *= 1. - .6 * fld * smoothstep(.485, .5, max(fe.x, fe.y * 1.005));
  // the worn, stony edge right beside the tarmac
  float edge = smoothstep(.55, .1, t + (m - .5) * .5); c = mix(c, vec3(.07, .062, .05) * (.5 + m), edge);
  c *= 1. - .3 * uPass.w * .6;
  vec3 N = normalize(vec3(-vG.x, vG.y, vG.z));
  float skyward = .72 + .28 * N.y, dim = under(vP.z, vP.y);
  vec3 P = vP, lit = uAmb.rgb * skyward * dim + lamps(P, normalize(vec3(-vG.x, vG.y, -vG.z))) + street(P, vL.z) * .7;
  o = vec4(haze(c * lit, vW), 1.);
}` }

// ---------- long strips: woods, hedges, rough grass, barriers ----------
export const strip = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; // 0 at the foot, 1 at the top | distance
uniform vec4 uS1; // x, height, which density, lean
uniform vec4 uS2; // metres per repeat, offset, top row, bottom row
out vec3 vP; out vec3 vW; out vec2 vT; out float vK; out vec4 vL;
void main() {
  float t; vec4 L = landAt(aP.y); vL = land2At(aP.y); float k = uS1.z < .5 ? 1. : uS1.z < 1.5 ? L.z : uS1.z < 2.5 ? L.w : uS1.z < 3.5 ? vL.w : (uS1.z < 4.5 ? step(L.z, .3) : step(L.w, .3)) * (1. - vL.x) * (1. - .7 * vL.y);
  float x = uS1.x + uS1.w * aP.x, y = ground(x, aP.y, L); vK = k;
  vP = vec3(x, y - .12 + aP.x * (uS1.y * (.25 + .75 * k) + .12), aP.y);
  if (k < .04) vP.y = y - 3.;
  vT = vec2((uRoad.x + aP.y) / uS2.x + uS2.y, mix(uS2.w, uS2.z, aP.x));
  vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec2 vT; in float vK; in vec4 vL; out vec4 o; uniform sampler2D tStrips; uniform vec4 uTint; uniform float uFar;
void main() {
  if (vK < .04) discard;
  vec4 c = texture(tStrips, vT); c.rgb = pow(c.rgb / max(c.a, .02), vec3(2.2)) * .25;
  if (uFar > 0.) c.a *= 1. - smoothstep(uFar * .6, uFar, length(vW - uCam.xyz));
  if (uPass.y < 0. && vP.y < .02) discard;
  if (uPass.x > .5 && uPass.x < 1.5) { if (c.a < .4) discard; o = moving(vW, uRoad.z); return; }
  // sharpen the cut-out so it holds up in the distance
  float a = clamp((c.a - .42) / max(fwidth(c.a), .08) + .5, 0., 1.); if (a < .02) discard;
  vec3 P = vP, lit = uAmb.rgb * under(vP.z, vP.y) + lamps(P, vec3(0., .5, -.86)) * .8 + street(P, vL.z) * .5;
  o = vec4(haze(c.rgb * uTint.rgb * lit, vW), a);
}` }

// ---------- single trees, always turned to face the camera ----------
export const tree = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; // x, distance, size, kind | flip, tint, spare
out vec3 vP; out vec3 vW; out vec2 vT; out vec4 vL; out float vC;
void main() {
  float t; vL = land2At(iA.y); vec4 L = landAt(iA.y); float y = ground(iA.x, iA.y, L);
  vec3 o = vec3(iA.x, y - .1, iA.y); vW = place(o, t); vec3 to = uCam.xyz - vW; vec2 r = normalize(vec2(to.z, -to.x));
  float w = aP.x * iA.z * iB.x; vW.xz += r * w; vP = vec3(iA.x, o.y + aP.y * iA.z, iA.y); vW.y += aP.y * iA.z * uPass.y;
  float c = mod(iA.w, 4.), q = floor(iA.w / 4.); vT = vec2((c + aP.x + .5) / 4., (q + 1. - aP.y) / 2.); vC = iB.y;
  gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec2 vT; in vec4 vL; in float vC; out vec4 o; uniform sampler2D tTrees;
void main() {
  vec4 c = texture(tTrees, vT); c.rgb = pow(c.rgb / max(c.a, .02), vec3(2.2)) * .25;
  if (uPass.y < 0. && vP.y < .02) discard;
  if (uPass.x > .5 && uPass.x < 1.5) { if (c.a < .4) discard; o = moving(vW, uRoad.z); return; }
  float a = clamp((c.a - .42) / max(fwidth(c.a), .08) + .5, 0., 1.); if (a < .02) discard;
  vec3 lit = uAmb.rgb * under(vP.z, vP.y) + lamps(vP, vec3(0., .5, -.86)) * .8 + street(vP, vL.z) * .5;
  o = vec4(haze(c.rgb * mix(vec3(.8, .9, .8), vec3(1.25, 1.1, .85), vC) * lit, vW), a);
}` }

// ---------- solid things: barriers, bridges, gantries, lamp columns, signs ----------
const SOLID_FS = `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec3 vN; in vec4 vC; in vec2 vT; in vec4 vL; in float vG; out vec4 o; uniform sampler2D tNoise, tSigns; uniform float uSigns;
void main() {
  if (uPass.y < 0. && vP.y < .02) discard;
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  vec3 V = normalize(uCam.xyz - vW), N = normalize(vN); N.y *= uPass.y; if (dot(N, V) < 0. && vC.a > .3 && vC.a < .4) N = -N;
  vec3 alb = vC.rgb; float metal = 0., rough = .7, glow = 0.; float s = uRoad.x + vP.z;
  if (vC.a < .1) { // concrete
    float n = texture(tNoise, vec2(s / 6., vP.y / 5. + vP.x * .13)).g, m = texture(tNoise, vec2(s / 1.5 + vP.x * .31, vP.y / 9.)).r, drip = texture(tNoise, vec2(s / 2.25 + vP.x * .7, vP.y * .02)).g;
    alb *= .55 + .5 * n + .25 * m; alb *= 1. - .45 * smoothstep(.45, .8, drip) * smoothstep(-.2, .9, N.y * -.2 + 1. - abs(N.y));
  } else if (vC.a < .2) { metal = 1.; rough = .42; alb *= .7 + .5 * texture(tNoise, vec2(s / 4.5, vP.y * .7)).g; } // galvanised steel
  else if (uSigns > .5) { alb = texture(tSigns, vT).rgb; glow = vG; rough = .5; }
  else if (vC.a > .72 && vC.a < .78) { float n = texture(tNoise, vec2(s / 1.2, vP.y * .06)).g, m = texture(tNoise, vec2(s / 18., vP.y * .4)).r; float bp = fract(s / 3.); alb *= (.55 + .8 * n) * (.7 + .5 * m) * (.80 + .2 * step(.07, fract(s / .15))) * (1. - .45 * step(.955, bp)) * (1. - .3 * smoothstep(1.2, -.1, vP.y - 0.)); }
  float dim = under(vP.z, vP.y), sky_ = .5 + .5 * N.y;
  vec3 amb = mix(vec3(.16, .17, .16), vec3(1.), sky_ * .85 + .12) * uAmb.rgb * dim;
  vec3 lit = amb + lamps(vP, vec3(N.x, N.y, -N.z)) + street(vP, vL.z);
  float F = mix(.04, .6, metal) + .4 * pow(1. - clamp(dot(N, V), 0., 1.), 5.) * (1. - rough);
  vec3 c = alb * lit * (1. - metal * .6) + envMap(reflect(-V, N), 1.5 + rough * 5.) * uAmb.rgb * dim * F * mix(vec3(1.), alb * 2., metal) * (metal > .5 ? .8 : 1. - rough);
  if (uSigns > .5) {
    float r = length(vW - uCam.xyz), a = exp(-pow(atan(vP.x - uBeam.x, max(vP.z, .1)), 2.) * 9.) * smoothstep(.35, .02, (vP.y - uBeam.y) / max(vP.z, 1.));
    c += alb * uBeam.z * a * 1.5 / (1. + r * .012);                       // signs bounce the headlight back
    c = mix(c, alb * mix(2.2, 5., uAmb.w * .3), glow);                    // lit figures on the gantries
  }
  if (vC.a > .62 && vC.a < .68) c += alb * 9. * uBeam.w * vL.z;
  o = vec4(haze(c, vW), 1.);
}`

export const solid = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec4 aC; layout(location = 3) in vec2 aT; layout(location = 4) in vec4 iA; layout(location = 5) in vec4 iB; layout(location = 6) in vec4 iT; layout(location = 7) in vec2 iL; // x, y, distance, turn | scale x, y, z, follow the ground | corner and size on the sign sheet | lit, spin
out vec3 vP; out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vT; out vec4 vL; out float vG;
void main() {
  float t, c = cos(iA.w), s = sin(iA.w), k = cos(iL.y), j = sin(iL.y); vec3 p = aP * iB.xyz; p.xy = vec2(p.x * k - p.y * j, p.x * j + p.y * k); p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  vP = p + vec3(iA.x, iA.y, iA.z); if (iB.w > .5) vP.y += ground(iA.x, iA.z, landAt(iA.z));
  vL = land2At(vP.z); vW = place(vP, t); vec3 n = normalize(aN / iB.xyz); n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  float ct = cos(t), st = sin(t); vN = vec3(n.x * ct + n.z * st, n.y, -(n.z * ct - n.x * st)); vC = aC; vT = iT.xy + aT * iT.zw; vG = iL.x;
  gl_Position = uVP * vec4(vW, 1.);
}`, fs: SOLID_FS }

// barriers are one shape pulled along the whole road
export const rail = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec4 aC; uniform vec2 uR; // 0 always there, 1 left barrier, 2 moorland wall, 3 town fence
out vec3 vP; out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vT; out vec4 vL; out float vG;
void main() {
  float t; vL = land2At(aP.z); vP = aP; vG = 0.; if (uR.x > .5) { float k = uR.x < 1.5 ? vL.w : uR.x < 2.5 ? vL.x : vL.y; vP.y = mix(-3., aP.y + ground(aP.x, aP.z, landAt(aP.z)), smoothstep(.35, .6, k)); }
  vW = place(vP, t); float ct = cos(t), st = sin(t); vN = vec3(aN.x * ct + aN.z * st, aN.y, -(aN.z * ct - aN.x * st)); vC = aC; vT = vec2(0.);
  gl_Position = uVP * vec4(vW, 1.);
}`, fs: SOLID_FS }

// ---------- traffic ----------
export const car = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec4 aD; // shade, lamp, surface, picture
layout(location = 4) in vec4 iA; layout(location = 5) in vec4 iB; layout(location = 6) in vec4 iC; // x, tilt, distance, turn | speed past us, lamps, dirt, plate | paint, livery
uniform vec3 uSize, uBase; flat out float vSq; out vec3 vObj;
out vec3 vP; out vec3 vW; out vec3 vN; out vec2 vT; flat out vec4 vD; out float vAO; out vec3 vPaint; flat out vec4 vI; out vec4 vL; out float vH;
void main() {
  vec3 p = aP * uSize + uBase; if (uSize.y < .2) p.y += iC.x; vH = p.y; float c = cos(iA.w), s = sin(iA.w), t; p.x += p.y * iA.y;
  vP = vec3(p.x * c + p.z * s + iA.x, p.y, p.z * c - p.x * s + iA.z); vL = land2At(vP.z); vW = place(vP, t);
  vec3 n = vec3(aN.x * c + aN.z * s, aN.y, aN.z * c - aN.x * s); float ct = cos(t), st = sin(t);
  vN = vec3(n.x * ct + n.z * st, n.y, -(n.z * ct - n.x * st));
  vT = aT; vAO = aD.x; vD = floor(aD * 255. + .5); vPaint = iC.rgb; vI = iB; gl_Position = uVP * vec4(vW, 1.);
  vSq = iC.w; vObj = p; if (vD.y == 9.) vT.y += iB.w * 64. / 1760.; // number plates
  if (vD.z == 6. && iC.w > 0. && iC.w < 8.) { if (aT.y < .535) vT += vec2(mod(iC.w, 2.) * .5, floor(iC.w * .5) * 216. / 1760.); else if (aT.y < .701 && aT.x > .49) vT.x += iC.w * 258. / 2048.; }
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec3 vN; in vec2 vT; flat in vec4 vD; in float vAO; in vec3 vPaint; flat in vec4 vI; in vec4 vL; in float vH; flat in float vSq; in vec3 vObj; out vec4 o;
uniform sampler2D tCars, tParts, tNoise;
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, vI.x); return; }
  vec4 t = vD.w < .5 ? texture(tCars, vT) : texture(tParts, vT); float key = min(t.r, t.b), mk = clamp((key - t.g) / max(max(t.r, t.b), .004) * 1.15, 0., 1.);
  vec3 V = normalize(uCam.xyz - vW), N = normalize(vN); N.y *= uPass.y; if (!gl_FrontFacing && uPass.y > 0.) N = N;
  int lamp = int(vD.y), kind = int(vD.z); // kinds: 0 painted body, 1 glass, 2 rubber, 3 wheel, 4 lamp, 5 plain, 6 cloth side
  float mask = kind == 0 ? mk : 0.;
  vec3 alb = mix(t.rgb, max(t.r, t.b) * vPaint, mk); float rough = mix(.5, .12, mask), f0 = .04, coat = mix(.35, 1., mask);
  if (kind == 1) { alb = vec3(.012); rough = .02; coat = 1.; f0 = .06; }
  else if (kind == 2) { alb = vec3(.02); rough = .8; coat = .3; }
  else if (kind == 3) { rough = .35; coat = .7; }
  else if (kind == 6) { rough = .45; coat = .4; }
  else if (kind == 0 && mask < .5 && t.g > .42) { f0 = .5; rough = .25; coat = 1.; }
  if (vSq > 8.5 && kind == 0 && mk > .5) { // 9 police, 10 traffic officers
    vec3 a = vSq < 9.5 ? vec3(.02, .07, .45) : vec3(.015), b = vec3(.75, .78, .02);
    if (abs(N.x) > .5 && vObj.y > .52 && vObj.y < .98) { float q = mod(floor(vObj.z / .62) + floor((vObj.y - .52) / .23), 2.); alb = mix(a, b, q); }
    else if (N.z * (uPass.y) > .35 && vObj.z < -1.2 || vObj.z < -1.6 && abs(N.x) < .5 && N.y < .6) { float q = step(.5, fract((vObj.y + abs(vObj.x)) / .42)); alb = mix(vec3(.62, .02, .01), b, q); }
  }
  // road film thrown up on to the lower half
  float film = vI.z * smoothstep(1.25, .15, vH) * (.55 + .6 * texture(tNoise, vP.xz * .9 + vH).g);
  if (kind != 4) { alb = mix(alb, vec3(.075, .068, .058), clamp(film * (kind == 1 ? .35 : .8), 0., .85)); rough = mix(rough, .7, film); coat *= 1. - .6 * film; }
  float nv = clamp(dot(N, V), 0., 1.), F = (f0 + (1. - f0) * pow(1. - nv, 5.)) * coat, dim = under(vP.z, vP.y);
  vec3 R = reflect(-V, N), refl = envMap(R, rough * 6.) * uAmb.rgb;
  float open = mix(vAO, 1., .35);
  vec3 lit = uAmb.rgb * vAO * dim + lamps(vP, vec3(N.x, N.y, -N.z)) + street(vP, vL.z) * (.35 + .65 * max(N.y, 0.));
  vec3 c = alb * lit * (1. - F) + refl * F * open * mix(1., dim, .7);
  c += street(vP, vL.z) * coat * pow(max(dot(R, vec3(0., 1., 0.)), 0.), 24.) * 1.6;
  int on = int(vI.y + .5); vec3 e = vec3(0.);
  if (kind == 4 || lamp > 0) {
    bool brake = (on & 1) > 0, left = (on & 2) > 0, right = (on & 4) > 0, lights = (on & 8) > 0, hazard = false;
    vec3 k = .35 + 1.3 * t.rgb;
    if (lamp == 1) e = vec3(1., .035, .02) * k * (brake ? 11. : lights ? 1.9 : 0.);
    else if (lamp == 2 && left || lamp == 3 && right) e = vec3(1., .38, .02) * k * 9.;
    else if (lamp == 5 && lights) e = vec3(1., .97, .92) * k * 13. * smoothstep(-.1, .75, dot(N, V));
    else if (lamp == 7 && brake) e = vec3(1., .035, .02) * 14.;
    else if (lamp == 8) e = ((on & 16) > 0 ? vec3(.05, .16, 1.) : vec3(1., .42, .02)) * 16. * step(.5, fract(uCam.w * 2.6 + vT.x * 2.)) * float((on & 48) > 0);
    else if (lamp == 9 && lights) e = t.rgb * .25 * uAmb.w;
    else if (lamp == 10) e = vec3(1., .4, .02) * (lights ? 2.4 : .0);
    // clear or coloured plastic with the bulb off
    c += e;
  }
  o = vec4(haze(c, vW) , 1.);
}` }

// soft dark patch where a vehicle keeps the light off the road, and the glow its lamps leave on it
export const shadow = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; layout(location = 3) in vec4 iC; // x, turn, distance, spare | half width, half length, strength, lamps
out vec2 vQ; out vec3 vW; flat out vec4 vB; void main() { float t, c = cos(iA.y), s = sin(iA.y); vec2 z = iB.xy + 1.1, p = aP * z; vQ = p; vB = iB;
  vW = place(vec3(p.x * c + p.y * s + iA.x, .012, p.y * c - p.x * s + iA.z), t); gl_Position = uVP * vec4(vW, 1.); }`,
  fs: `${FRAME}
in vec2 vQ; in vec3 vW; flat in vec4 vB; out vec4 o; void main() {
  vec2 q = abs(vQ) - vB.xy + .32; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float k = 1. - smoothstep(-.42, 1.15, d);
  float f = exp(-pow(length(vW - uCam.xyz) * uFog.w, 1.25)); o = vec4(vec3(1. - k * vB.z * f), 1.); }` }

// ---------- spray, exhaust and glare: soft round things facing the camera ----------
export const puff = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; // x, y, distance, size | strength, spin, stretch, kind
out vec2 vQ; out vec3 vW; out float vA; flat out vec4 vB; out vec3 vP; void main() {
  float t; vP = iA.xyz; vW = place(iA.xyz, t); vec3 f = normalize(uCam.xyz - vW), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r);
  vec2 q = aP * iA.w; q.x *= iB.z; vW += r * q.x + u * q.y; vQ = aP; vB = iB; vA = iB.x * smoothstep(1.2, 5., length(uCam.xyz - vW)); gl_Position = uVP * vec4(vW, 1.); }`,
  fs: `${FRAME}${LIGHT}
in vec2 vQ; in vec3 vW; in float vA; flat in vec4 vB; in vec3 vP; out vec4 o; uniform sampler2D tNoise;
void main() {
  float r = length(vQ); if (r > 1.) discard;
  float c = cos(vB.y), s = sin(vB.y); vec2 q = mat2(c, s, -s, c) * vQ;
  float n = texture(tNoise, q * .22 + vB.y).r * .65 + texture(tNoise, q * .6 - vB.y * .7).g * .35;
  float a = vA * smoothstep(1., .15, r) * smoothstep(.22, .62, n); 
  vec3 col = (uFog.rgb * .85 + lamps(vP, vec3(0., .6, -.8)) * .35) * (.85 + .3 * n);
  o = vec4(col * a, a);
}` }

// ---------- rain: short streaks that lean towards you the faster you go ----------
export const rain = {
  vs: `${FRAME}
layout(location = 0) in vec2 aP; layout(location = 1) in vec3 iA; uniform vec3 uFall; uniform float uLen; out float vA; out vec2 vQ;
void main() {
  vec3 box = vec3(9., 6., 13.), p = mod(iA * box + uFall, box) - vec3(4.5, 2.4, 11.5);
  vec3 dir = normalize(vec3(uFall.x * 0. + .02, -9., uRoad.z)), w = uCam.xyz + p, to = normalize(-p), side = normalize(cross(dir, to));
  w += dir * (aP.y * uLen) + side * aP.x * .0035 * (1. + length(p) * .12); vQ = aP; vA = smoothstep(.5, 2., length(p)) * smoothstep(12., 7., length(p)); gl_Position = uVP * vec4(w, 1.); }`,
  fs: `${FRAME}
in float vA; in vec2 vQ; out vec4 o; void main() { float a = vA * uMisc.x * .32 * (1. - abs(vQ.x)) * (1. - abs(vQ.y * 2. - 1.)); o = vec4((uFog.rgb * 1.15 + uBeam.z * .35) * a, a * .8); }` }

export const parts = { FRAME, PLACE, LIGHT }
