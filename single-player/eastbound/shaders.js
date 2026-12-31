// Everything the graphics card runs. Distances are metres.
//
// The world is described along the road: x is across it (0 is the middle of lane 2, left is negative),
// y is up, and d is how far ahead of the rider. place() bends that straight road into the real one,
// so nothing else has to know about corners or hills.

export const N = 128, STEP = 16, BEHIND = 16, ROWS = 15, LOOP = 1800, RIGHT = 5.475
export const SLOT = { vp: 0, cam: 16, road: 20, pass: 24, amb: 28, fog: 32, beam: 36, misc: 40, view: 44, shade: 48, glow: 72, tint: 88, sun: 104, sunset: 108, end: 112 }

const FRAME = `
layout(std140) uniform Frame {
  mat4 uVP;
  vec4 uCam;    // where the camera is, and the time
  vec4 uRoad;   // distance ridden (loops), distance past the last curve point, speed, rider's x
  vec4 uPass;   // 0 picture, 1 movement, 2 wet reflection, 3 mirrors | 1 or -1 | lane width | how wet
  vec4 uAmb;    // light from the sky, and how dark it is
  vec4 uFog;    // haze colour and thickness
  vec4 uBeam;   // headlight x, how far in front of us it is, brightness | lamps on
  vec4 uMisc;   // rain, compass heading, how many emergency lights are on, middle of the reservation
  vec4 uView;   // size of the picture, and one over it
  vec4 uShade[6];
  vec4 uGlow[4];  // emergency lights: x, height, distance, brightness
  vec4 uTint[4];  // and their colours
  vec4 uSun;      // where the sun is: compass bearing, height (both in radians), how much it lights up the horizon, how broken the cloud is
  vec4 uSunset;   // the colour it gives, and how strongly it shines
};
uniform highp sampler2D tRoad;
const float RIGHT = 5.475;
`

const PLACE = `
// rows: 0 the curve | 1 left line, hard shoulder, edge of the tarmac, lanes | 2 other side: its inner line, lanes, shoulder, edge | 3 barrier, lamps, tunnel, bridge
// 4 and 5 slip roads: middle, width, height, kind | 6 to 9 the ground at 4, 8, 16 ... 512 m out, left then right | 10 woods and town | 11 moor, built-up, screens | 12 steel barriers, how far the land beside us is ours | 13 hills on the horizon | 14 how much higher the other side is than ours, and the ground between
vec4 row(int i, int r) { return texelFetch(tRoad, ivec2(i, r), 0); }
float slot(float d) { return clamp((d + uRoad.y) / ${STEP}. + ${BEHIND}., 1., ${N - 3}.999); }
vec4 at(float d, int r) { float f = slot(d); int i = int(f); return mix(row(i, r), row(i + 1, r), f - float(i)); }
vec4 smoothly(vec4 a, vec4 b, vec4 c, vec4 d, float t) { return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a))); }
vec4 along(float d, out float kap) { float f = slot(d); int i = int(f); vec4 b = row(i, 0), c = row(i + 1, 0); kap = (c.w - b.w) / ${STEP}.; return smoothly(row(i - 1, 0), b, c, row(i + 2, 0), f - float(i)); }
// The other carriageway can be higher or lower than ours. Everything over there goes up or down with it.
float level(float x, float d) { if (x < RIGHT + 1.) return 0.; float h = at(d, 14).x; return h == 0. ? 0. : h * smoothstep(RIGHT + 1., max(at(d, 2).x - 1., RIGHT + 1.5), x); }
vec3 place(vec3 p, out float turn) {
  float k; vec4 q = along(p.z, k); turn = q.w; float x = p.x, b = x * k; if (b > .02) x *= .85 * tanh(b / .85) / b; // the inside of a tight bend has less room than it looks
  return vec3(q.x + x * cos(q.w), q.y + (p.y + level(p.x, p.z)) * uPass.y, -(q.z - x * sin(q.w)));
}
vec4 scene(float d) { float f = slot(d); int i = int(f); f -= float(i); vec4 a = mix(row(i, 11), row(i + 1, 11), f), b = mix(row(i, 3), row(i + 1, 3), f); return vec4(a.xy, b.yz); }
// How high the ground is beside the road, from the survey.
float lift(vec4 a, vec4 b, float t) {
  if (t < 4.) { float k = clamp((t - .5) / 3.5, 0., 1.); return mix(-.05, a.x, k * k * (3. - 2. * k)); }
  float f = min(log2(t) - 2., 6.999); int i = int(f); float u = i < 4 ? a[i] : b[i - 4], v = i < 3 ? a[i + 1] : b[i - 3], k = f - float(i); return mix(u, v, k * k * (3. - 2. * k) * .5 + k * .5);
}
float ground(float x, float d) {
  vec4 e = at(d, 1), g = at(d, 2); float l = e.z - x, r = x - g.w;
  if (l > 0.) { float y = lift(at(d, 6), at(d, 7), l); vec4 s = at(d, 4); if (s.w > .5) y = mix(y, s.z - .07, 1. - smoothstep(s.y * .5 + .6, s.y * .5 + 5., abs(x - s.x))); return y; }
  vec4 h = at(d, 14); if (r > 0.) { float y = lift(at(d, 8) - h.x, at(d, 9) - h.x, r); vec4 s = at(d, 5); s.z -= h.x * smoothstep(0., 5., s.x - s.y * .5 - g.w); if (s.w > .5) y = mix(y, s.z - .07, 1. - smoothstep(s.y * .5 + .6, s.y * .5 + 5., abs(x - s.x))); return y; }
  float w = g.x - RIGHT; if (w > 8.) { float k = clamp((x - RIGHT - 1.) / (w - 2.), 0., 1.); return (k < .5 ? h.y * smoothstep(0., .5, k) : mix(h.y, h.x, smoothstep(.5, 1., k))) - level(x, d) - .04; }
  float a = min(x - RIGHT - 1.1, g.x - 1.1 - x); return a > 0. ? -.04 - .5 * smoothstep(0., 7., a) : 0.;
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
float outside(float d, float y) { // for grass, trees and houses, which are never inside a tunnel
  float k = 1.;
  for (int i = 0; i < 6; i++) { vec4 b = uShade[i]; if (b.z > 0. && b.z < .9) k *= 1. - b.z * smoothstep(b.x - 9., b.x + 1.5, d) * (1. - smoothstep(b.y - 1.5, b.y + 9., d)) * (1. - smoothstep(b.w - 1., b.w + 1., y)); }
  return k;
}
// The rider's own headlight, and the lamps down the middle of the motorway.
vec3 lamps(vec3 p, vec3 n) {
  vec3 o = vec3(0.);
  if (uBeam.z > 0. && p.z - uBeam.y > -1.) {
    float z = p.z - uBeam.y; vec3 L = vec3(uBeam.x, .82, uBeam.y + .4) - p; float r2 = dot(L, L); vec3 l = L * inversesqrt(r2);
    float a = atan(p.x - uBeam.x, max(z, .1)), e = (p.y - .82) / max(z, 1.);
    o += vec3(1., .95, .87) * uBeam.z * (exp(-a * a * 14.) * .75 + exp(-a * a * 2.6) * .25) * smoothstep(.13, -.012, e) * (max(dot(n, l), 0.) * .9 + .10) * 760. / (r2 * .5 + 200.);
  }
  if (uSunset.w > .01) { float a = uSun.x - uMisc.y; o += uSunset.rgb * uSunset.w * max(dot(n, vec3(sin(a) * cos(uSun.y), sin(uSun.y), cos(a) * cos(uSun.y))), 0.); }
  for (int i = 0; i < int(uMisc.z); i++) { vec3 L = uGlow[i].xyz - p; float r2 = dot(L, L); o += uTint[i].rgb * uGlow[i].w * (max(dot(n, L * inversesqrt(r2)), 0.) * .85 + .15) / (1. + r2 * .035); }
  return o;
}
vec3 street(vec3 p, vec4 L) {
  vec3 o = L.w > 0. ? L.w * vec3(.78, .86, .95) * (.34 + .13 * cos((uRoad.x + p.z) * .5236)) : vec3(0.); // strip lights in tunnels
  if (uBeam.w * L.z <= 0.) return o;
  float s = mod(uRoad.x + p.z + 18., 36.) - 18., x = abs(p.x - uMisc.w) - 2.2, h = max(11.5 - p.y, 0.);
  return o + vec3(1., .82, .58) * uBeam.w * L.z * .78 * h * h * h / pow(h * h + s * s * 1.25 + x * x, 1.5);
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
in vec2 vN; out vec4 o; uniform sampler2D tSky, tNoise; uniform vec3 uRight, uUp, uAhead; uniform vec4 uHills; // moorland, town, spare, distance
float skyline(float az) { float f = fract(az / 6.2831853) * 72.; int i = int(f); float a = texelFetch(tRoad, ivec2((i + 71) % 72, 13), 0).r, b = texelFetch(tRoad, ivec2(i % 72, 13), 0).r, c = texelFetch(tRoad, ivec2((i + 1) % 72, 13), 0).r, d = texelFetch(tRoad, ivec2((i + 2) % 72, 13), 0).r, t = f - float(i); return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a))); }
float ridge(vec2 q) { return texture(tNoise, q).r * .62 + texture(tNoise, q * 2.7 + .3).g * .28 + texture(tNoise, q * 7.1).g * .1; }
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = vec4(0., 0., 0., 1.); return; }
  vec3 v = normalize(uAhead + uRight * vN.x + uUp * vN.y); v.y *= uPass.y;
  float el = asin(clamp(v.y, -1., 1.)) * 57.29578, az = atan(v.x, -v.z) + uMisc.y;
  vec3 c = texture(tSky, vec2(az / 6.2831853, clamp((90. - el) / 95., 0., .999))).rgb * 2.6;
  c *= 1. - uAmb.w * .25;
  float low = exp(-max(el, 0.) * .16);
  c = c * uAmb.rgb; c = mix(c, uFog.rgb, low * .55 * smoothstep(-1., 2., el + 1.));
  // gaps in the cloud, and the light low down when the sun is near the horizon
  if (uSun.w > .01) { float lum = dot(c, vec3(.3, .5, .2)) / max(dot(uAmb.rgb, vec3(.3, .5, .2)), .01), drift = uCam.w * .0012, n = textureLod(tNoise, vec2(az * .4774648 + drift, el * .021), .5).r * .62 + textureLod(tNoise, vec2(az * 1.2732395 + drift * 2., el * .055 + .3), .5).g * .38 + (lum - .7) * .22, k = .52 + .30 * (1. - 2. * uSun.w); vec3 blue = mix(vec3(.60, .73, .90), vec3(.10, .22, .50), smoothstep(-4., 46., el)); c = mix(c, blue * uAmb.rgb, smoothstep(k - .09, k + .09, n) * .94 * smoothstep(0., 7., el)); }
  if (uSun.z > .01) { vec3 to = vec3(sin(uSun.x) * cos(uSun.y), sin(uSun.y), cos(uSun.x) * cos(uSun.y)), w = vec3(sin(az) * cos(el * .0174533), sin(el * .0174533), cos(az) * cos(el * .0174533)); float near = max(dot(to, w), 0.), band = exp(-pow((el - 3.) * .085, 2.)), side = pow(near, 3.);
    c = mix(c, c * .55 + uSunset.rgb * (.55 * side + .16), band * uSun.z * (.30 + .70 * side)); c += uSunset.rgb * uSun.z * (pow(near, 60.) * .55 + pow(near, 900.) * 2.2 * step(0., uSun.y)); }
  // two rows of hills, the far one paler
  vec2 dir = vec2(sin(az), cos(az));
  vec2 here = vec2(uHills.w * .00006, 0.);
  float top = skyline(az), f1 = top + (ridge(dir * .32 + here + .13) - .47) * min(top, 1.6) * .8, f2 = top * .62 + (ridge(dir * .21 + here * 1.8 + .61) - .46) * (.25 + top) * 1.1;
  float px = fwidth(el) + .02;
  vec3 land = mix(vec3(.052, .07, .034), vec3(.085, .074, .046), uHills.x) * uAmb.rgb;
  float t1 = texture(tNoise, vec2(az * 3., el * .22)).g;
  c = mix(c, mix(uFog.rgb, land * (.7 + .5 * t1), .34), smoothstep(-px, px, f1 - el));
  c = mix(c, mix(uFog.rgb, land * (.6 + .7 * t1), .6), smoothstep(-px, px, f2 - el));
  c = mix(c, uFog.rgb * .55 + land * .3, smoothstep(0., -1.5, el));
  o = vec4(c, 1.);
}` }

// ---------- the motorway itself ----------
export const road = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; // which edge (0 to 9), distance | 8 and 9 are the two sides of a slip road
uniform float uSlip; out vec3 vP; out vec3 vW; out vec4 vL; out vec4 vE; out vec4 vF; out vec4 vS; out vec4 vR; flat out float vD;
void main() {
  float t, y = 0., x; int c = int(aP.x + .5); vE = at(aP.y, 1); vF = at(aP.y, 2); vS = at(aP.y, 4); vR = at(aP.y, 5); vL = scene(aP.y); vD = row(int(slot(aP.y) + .5), 3).x;
  float g = min(1.1, (vF.x - RIGHT) * .5), lw = uPass.z;
  x = c == 0 ? vE.z : c == 1 ? vE.x : c == 2 ? RIGHT : c == 3 ? RIGHT + g : c == 4 ? vF.x - g : c == 5 ? vF.x : c == 6 ? vF.x + vF.y * lw : vF.w;
  if (uSlip > .5) { // a slip road once it has left ours, and the striped wedge between the two
    vec4 q = uSlip < 1.5 ? vS : vR; float side = uSlip < 1.5 ? 1. : -1., inner = uSlip < 1.5 ? vE.z : vF.w, near = q.x + side * (q.y * .5 + .7), apart = (inner - near) * side; bool gone = q.w < .5 || q.y < .4;
    if (apart < 5.) near = inner; x = c == 8 ? q.x - side * (q.y * .5 + .7) : near; if (uSlip > 1.5) q.z -= at(aP.y, 14).x * smoothstep(0., 5., apart); y = c == 8 || apart >= 5. ? q.z : 0.; if (gone || (inner - q.x) * side < q.y * .5) { x = inner; y = -.4; } else y -= .012;
  }
  vP = vec3(x, y, aP.y); vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec4 vL; in vec4 vE; in vec4 vF; in vec4 vS; in vec4 vR; flat in float vD; out vec4 o;
uniform sampler2D tTar, tNoise, tRefl; uniform float uMirrorOn, uSlip;
const float RED = 0.;
float upto(float x, float k) { float f = floor(x); return f * k + min(x - f, k); }
float dash(float s, float len, float per, float w) { float a = (s - .5 * w) / per, b = (s + .5 * w) / per, k = len / per; return clamp((upto(b, k) - upto(a, k)) / max(b - a, 1e-5), 0., 1.); }
float stripe(float x, float c, float w, float f) { return clamp((min(x + .5 * f, c + .5 * w) - max(x - .5 * f, c - .5 * w)) / f, 0., 1.); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  // the far carriageway is drawn as if it were ours, turned round
  float gap = vF.x - RIGHT, mid = RIGHT + gap * .5; bool far = uSlip > 1.5 || uSlip < .5 && vP.x > mid; if (uSlip < .5 && gap > 7. && vP.x > RIGHT + 1.1 && vP.x < vF.x - 1.1) discard;
  float s = uRoad.x + vP.z, x = far ? vF.x + RIGHT - vP.x : vP.x, side = far ? 1. : 0., lw = uPass.z, n = far ? vF.y : vE.w, left = RIGHT - n * lw, edge = far ? vF.x + RIGHT - vF.w : vE.z;
  vec4 S = far ? vR : vS; if (far) S.x = vF.x + RIGHT - S.x;
  float fx = max(fwidth(vP.x), .002), fs = max(fwidth(vP.z), .002), dist = length(vW - uCam.xyz);
  vec3 V = normalize(uCam.xyz - vW);
  bool onslip = S.w > .5 && x < min(S.x + S.y * .5 + .1, left), joined = uSlip < .5 && S.w > .5 && left - S.x < S.y * .5 + .9;
  float q = (RIGHT - x) / lw, lane = onslip ? -3. : floor(q), xl = onslip ? x - S.x : (.5 - fract(q)) * lw;
  bool shoulder = x < left && !onslip;
  // tarmac: a photo close up, then slower changes so it never looks tiled
  vec3 t = texture(tTar, vec2(vP.x, s) / 5.).rgb, t2 = texture(tTar, vec2(vP.x * 1.7 + .31, s) / 18.).rgb;
  float n1 = texture(tNoise, vec2(vP.x / 26., s / 60.)).r, n2 = texture(tNoise, vec2(vP.x / 7.5, s / 18.)).g, n3 = texture(tNoise, vec2(vP.x / 3.1 + .4, s / 200.)).g;
  float tone = .050 * (.72 + .56 * t.r) * (.8 + .4 * t2.r) * (.74 + .36 * n1 + .16 * n3);
  float rut = shoulder ? 0. : exp(-pow((abs(xl) - .86) / .34, 2.));
  tone *= 1. - .13 * rut - (shoulder ? 0. : .16 * exp(-pow(xl / .28, 2.)) * (.4 + n3));
  tone *= shoulder ? 1.16 : 1.;
  // stretches laid at different times, with sealed joints
  float bay = floor(s / 150.), lay = hash(vec2(shoulder ? 9. : lane + side * 9., bay));
  tone *= .84 + .3 * lay;
  float joint = stripe(mod(s, 150.) - 75., 0., .05, fs * .8 + .01) * .0 + (shoulder ? 0. : stripe(xl, lw * .5 - .1, .035, fx)) * .5;
  vec2 cell = vec2(lane + side * 11., floor(s / 22.5)); float hp = hash(cell + 3.7);
  if (hp > .86 && !shoulder) { // a patched repair
    vec2 q = vec2(xl - (hash(cell) - .5) * 1.6, mod(s, 22.5) - 11.25), z = vec2(.45 + hash(cell + 1.) * .9, 1. + hash(cell + 2.) * 6.), e = z - abs(q);
    float in_ = smoothstep(-.01, .02 + fs, min(e.x, e.y)); tone *= 1. - .3 * in_; joint = max(joint, in_ * smoothstep(.07 + fs, .02, min(e.x, e.y)) * .8);
  }
  tone *= 1. - .55 * joint;
  vec3 alb = tone * vec3(1., 1.005, 1.02);
  // the strip under the central barrier
  float cent = uSlip > .5 || gap < 1.5 ? 0. : smoothstep(RIGHT + .95, RIGHT + 1.1, x); alb = mix(alb, vec3(.105, .102, .092) * (.6 + .7 * n2) * (.8 + .4 * t.r), cent);
  // white lines, worn where tyres cross them
  float wear = smoothstep(.2, .52, n2 * .6 + t.r * .4) * (.78 + .22 * n1), w = 0.;
  float red = 0., rib = 0., stud = 0.; vec3 studC = vec3(1.);
  if (uSlip < .5) {
    float k = floor(q + .5), lx = RIGHT - k * lw; // the nearest lane line
    if (k > .5 && k < n - .3) { w = stripe(x, lx, .13, fx) * dash(s, 2., 9., fs); stud = stripe(x, lx, .1, fx) * dash(s - 5.44, .12, 18., fs); }
    float town = step(.5, vL.y);
    if (joined) { w = max(w, stripe(x, left, .2, fx) * dash(s, 1., 2., fs)); w = max(w, stripe(x, S.x - S.y * .5 + .12, .18, fx)); float g = stripe(x, left + .16, .1, fx) * dash(s - 5.44, .12, 9., fs); stud = max(stud, g); if (g > 0.) studC = vec3(.05, .9, .25); }
    else if (town > .5) red = (stripe(x, edge + .22, .08, fx) + stripe(x, edge + .42, .08, fx)) * smoothstep(1.4, .8, S.w); // no stopping: double red lines along the kerb
    else { w = max(w, stripe(x, left, .2, fx)); rib = stripe(x, left, .2, fx) * dash(s, .06, .5, fs); float g = stripe(x, left - .17, .1, fx) * dash(s - 5.44, .12, 18., fs); stud = max(stud, g); if (g > 0.) studC = vec3(1., .05, .03); }
    if (gap < 1.5) { w = max(w, stripe(x, mid - .11, .1, fx)); w = max(w, stripe(x, mid + .11, .1, fx)); } // only paint between us and them
    else { w = max(w, stripe(x, RIGHT, .2, fx)); float g = stripe(x, RIGHT + .17, .1, fx) * dash(s - 5.44, .12, 18., fs); stud = max(stud, g); if (g > 0.) studC = vec3(1., .5, .05); }
  } else { // slip roads: a line each side, and chevrons on the wedge
    float in_ = S.x + S.y * .5; w = max(stripe(x, S.x - S.y * .5 + .15, .15, fx), stripe(x, in_ - .1, .15, fx));
    if (x > in_ + .1 && x < edge - .15) w = max(w, max(stripe(x, edge - .15, .2, fx), dash(s + (S.w > 1.5 ? 1. : -1.) * abs(x - (in_ + edge) * .5) * 1.7, 1., 4., fs + fx)) * step(vP.y, .8));
  }
  alb = mix(alb, vec3(.50, .51, .50) * (.78 + .3 * t.r), clamp(w * wear, 0., 1.)); alb += rib * .03; alb = mix(alb, vec3(.30, .028, .022) * (.7 + .5 * t.r), clamp(red * wear, 0., 1.));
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
  vec3 P = vec3(vP.x, 0., vP.z), lit = uAmb.rgb * dim + lamps(P, vec3(0., 1., 0.)) + street(P, vL);
  vec3 c = alb * lit * (1. - F) + refl * F * mix(1., dim, .5);
  // paint and studs throw the headlight straight back
  float back = uBeam.z * exp(-pow(atan(vP.x - uBeam.x, max(vP.z - uBeam.y, .1)), 2.) * 14.) * step(1., vP.z - uBeam.y) / (1. + dist * .035);
  c += vec3(.5) * w * wear * back * .55 + studC * stud * back * 26.;
  o = vec4(haze(c, vW), 1.);
}` }

// ---------- grass banks and fields ----------
export const verge = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; uniform float uSide; out vec3 vP; out vec3 vW; out vec4 vL; out vec3 vG; out float vO; // how far out from the tarmac | 0 left, 1 right, 2 between
void main() {
  vec4 own = at(aP.y, 12); float t, a = uSide > .5 ? at(aP.y, 2).w : at(aP.y, 1).z, m = min(aP.x, uSide > .5 ? own.w : own.z), x = uSide > .5 ? a + m : a - m; vL = scene(aP.y);
  if (uSide > 1.5) { vec4 g = at(aP.y, 2); x = mix(RIGHT + 1., g.x - 1., aP.x); } // the grass between the carriageways, where they part
  float y = ground(x, aP.y); if (uSide > 1.5 && at(aP.y, 2).x - RIGHT < 6.9) y = -2.; vO = uSide > 1.5 ? 3. + abs(aP.x - .5) : m; if (uSide < 1.5 && m < 3.9 && at(aP.y, 3).w > 1.5) { y = ground(uSide > .5 ? a + 4. : a - 4., aP.y); vO = 4.; } vP = vec3(x, y, aP.y);
  float e = 1.5; vG = vec3(ground(x + e, aP.y) - y, e, ground(x, aP.y + e) - y);
  vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec4 vL; in vec3 vG; in float vO; out vec4 o; uniform sampler2D tGrass, tNoise, tTar;
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  if (uPass.y < 0. && vP.y < .02) discard;
  float s = uRoad.x + vP.z, t = vO, dist = length(vW - uCam.xyz); if (t < -.5) discard;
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
  if (vL.y > .02) { // town: a kerb, a pavement of slabs, then front gardens and yards
    vec2 sl = abs(fract(vec2(t / .6, s / .75)) - .5); float gap_ = smoothstep(.47, .49, max(sl.x, sl.y)) * smoothstep(40., 8., dist), h2 = fract(sin(dot(floor(vec2(t / .6, s / .75)), vec2(12.9, 78.2))) * 43758.5);
    vec3 slab = vec3(.155, .150, .140) * (.62 + .4 * m + .25 * h2) * (1. - .35 * gap_), yard = mix(vec3(.075, .073, .070) * (.6 + .8 * m), c, smoothstep(.40, .55, n + m * .2));
    c = mix(c, t < 2.9 ? slab : yard, smoothstep(.3, .7, vL.y) * smoothstep(70., 40., t)); if (t < .16) c = mix(c, vec3(.21, .205, .195) * (.7 + .4 * m), smoothstep(.3, .7, vL.y));
  }
  c = mix(c, vec3(.11, .108, .10) * (.6 + .5 * m), smoothstep(.3, .7, vL.w) * step(vO, 1.35)); // a bare walkway in tunnels
  c *= 1. - .3 * uPass.w * .6;
  vec3 N = normalize(vec3(-vG.x, vG.y, vG.z));
  float skyward = .72 + .28 * N.y, dim = vO < 1.35 ? under(vP.z, vP.y) : outside(vP.z, vP.y);
  vec3 P = vP, lit = uAmb.rgb * skyward * dim + lamps(P, normalize(vec3(-vG.x, vG.y, -vG.z))) + street(P, vL) * .7;
  o = vec4(haze(c * lit, vW), 1.);
}` }

// ---------- long strips: woods, hedges, rough grass, barriers ----------
export const strip = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; // 0 at the foot, 1 at the top | distance
uniform vec4 uS1; // distance out from the tarmac (left is negative), height, which density, lean
uniform vec4 uS2; // metres per repeat, offset, top row, bottom row
out vec3 vP; out vec3 vW; out vec2 vT; out float vK; out vec4 vL;
void main() {
  float t; vec4 L = at(aP.y, 10); vL = scene(aP.y); float r3 = at(aP.y, 3).w, wood = uS1.x < 0. ? L.x : L.y, town = uS1.x < 0. ? L.z : L.w;
  float k = uS1.z < .5 ? 1. - max(vL.y, r3) : uS1.z < 1.5 ? wood * (1. - .8 * vL.y) : step(wood, .3) * (1. - vL.x) * (1. - .8 * town) * (1. - r3);
  float x = uS1.x < 0. ? at(aP.y, 1).z + uS1.x : at(aP.y, 2).w + uS1.x; vec4 S = at(aP.y, uS1.x < 0. ? 4 : 5); vec4 own = at(aP.y, 12); if (S.w > .4 && abs(x - S.x) < S.y * .5 + 3.5 || abs(uS1.x) > (uS1.x < 0. ? own.z : own.w)) k = 0.; // leave slip roads clear, and don't stray over another bit of road
  x += uS1.w * aP.x; float y = ground(x, aP.y); vK = k * (1. - vL.w);
  vP = vec3(x, y - .12 + aP.x * (uS1.y * (.25 + .75 * k) + .12), aP.y);
  if (vK < .04) vP.y = y - 3.;
  vT = vec2((uRoad.x + aP.y) / uS2.x + uS2.y, mix(uS2.w, uS2.z, aP.x));
  vW = place(vP, t); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec2 vT; in float vK; in vec4 vL; out vec4 o; uniform sampler2D tStrips; uniform vec4 uTone; uniform float uFar;
void main() {
  if (vK < .04) discard;
  vec4 c = texture(tStrips, vT); c.rgb = pow(c.rgb / max(c.a, .02), vec3(2.2)) * .25;
  if (uFar > 0.) c.a *= 1. - smoothstep(uFar * .6, uFar, length(vW - uCam.xyz));
  if (uPass.y < 0. && vP.y < .02) discard;
  if (uPass.x > .5 && uPass.x < 1.5) { if (c.a < .4) discard; o = moving(vW, uRoad.z); return; }
  // sharpen the cut-out so it holds up in the distance
  float a = clamp((c.a - .42) / max(fwidth(c.a), .08) + .5, 0., 1.); if (a < .02) discard;
  vec3 P = vP, lit = uAmb.rgb * outside(vP.z, vP.y) + lamps(P, vec3(0., .5, -.86)) * .8 + street(P, vL) * .5;
  o = vec4(haze(c.rgb * uTone.rgb * lit, vW), a);
}` }

// ---------- single trees, always turned to face the camera ----------
export const tree = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; // x, distance, size, kind | flip, tint, spare
out vec3 vP; out vec3 vW; out vec2 vT; out vec4 vL; out float vC;
void main() {
  float t; vL = scene(iA.y); float y = ground(iA.x, iA.y);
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
  vec3 lit = uAmb.rgb * outside(vP.z, vP.y) + lamps(vP, vec3(0., .5, -.86)) * .8 + street(vP, vL) * .5;
  o = vec4(haze(c.rgb * mix(vec3(.8, .9, .8), vec3(1.25, 1.1, .85), vC) * lit, vW), a);
}` }

// ---------- solid things: barriers, bridges, gantries, lamp columns, signs ----------
const SOLID_FS = `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec3 vN; in vec4 vC; in vec2 vT; in vec4 vL; in float vG; out vec4 o; uniform sampler2D tNoise, tSigns; uniform float uSigns;
#ifdef PULLED
in float vOn;
#endif
void main() {
#ifdef PULLED
  if (vOn < .5) discard;
#endif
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
  else if (vC.a > .56 && vC.a < .60) { // brickwork: bricks of 225 by 75 mm with pale joints, weathered; it fades to its plain colour far off
    vec2 b = vec2(abs(N.x) > .6 ? s : vP.x, vP.y) / vec2(.225, .075); b.x += .5 * mod(floor(b.y), 2.); vec2 f = fwidth(b), e = abs(fract(b) - .5); float near = clamp(1.4 - 3.2 * max(f.x, f.y), 0., 1.), id = fract(sin(dot(mod(floor(b), 977.), vec2(41.3, 289.1))) * 43758.5453), m = texture(tNoise, vec2(s / 9. + vP.x * .11, vP.y / 4.)).g, k = texture(tNoise, vec2(s / 45., vP.y / 30.)).r;
    alb *= (.58 + .55 * m + .3 * k) * mix(1., .66 + .68 * id, near); alb = mix(alb, vec3(.21, .195, .17), .75 * near * max(smoothstep(.43 - f.x, .47, e.x), smoothstep(.36 - f.y, .43, e.y))); rough = .85; }
  else if (vC.a > .42 && vC.a < .47) { // clipped leaves
    vec2 q = vec2(s + vP.x * .83, vP.y + vP.x * .37); float n = texture(tNoise, q / 1.7).g, m = texture(tNoise, q / .45).r; alb *= .30 + 1.05 * n * (.35 + 1.1 * m); N = normalize(N + vec3(m - .5, n - .35, .5 - n) * 1.1); rough = .95; }
  if (vC.a > .96 && vC.a < .98 && uSigns < .5) {
    float a = abs(vT.x * 2. - 1.), n = texture(tNoise, vec2(vT.x * .8 + vC.g * 3., vT.y * 1.1 + vC.g)).g * .6 + texture(tNoise, vec2(vT.x * 2.1, vT.y * 2.7 + vC.g * 7.)).r * .4;
    float d = clamp((1.05 - a * a - (1. - n) * 1.25 * (.35 + vT.y)) * 2.4, 0., 1.) * smoothstep(1., .55, vT.y) * smoothstep(0., .05, vT.y) * vC.r;
    if (d < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
    o = vec4(haze(uAmb.rgb * (.62 + .5 * n + .25 * N.y) + uSunset.rgb * uSunset.w * .10 * (1. - d * .6), vW), 1.); return;
  }
  vec3 inside = vec3(0.);
  if (vC.a > .88 && vC.a < .92 && uSigns < .5) { // windows: vT is metres along the wall and up it, in bays of 3 by storeys of 3.2
    vec2 b = vT / vec2(3., 3.2), c = floor(b), q = abs(fract(b) - .5) * vec2(3., 3.2), f = fwidth(vT) + .01; float w = smoothstep(-f.x, f.x, 1.18 - q.x) * smoothstep(-f.y, f.y, .78 - q.y), id = fract(sin(dot(c, vec2(41.3, 289.1))) * 43758.5453);
    alb = mix(alb, vec3(.020, .024, .030), w); rough = mix(rough, .08, w); inside = mix(vec3(1., .74, .42), vec3(.86, .93, 1.), step(.6, fract(id * 13.))) * w * step(id, .42 * smoothstep(.25, .8, uAmb.w)) * (.25 + .5 * fract(id * 7.)); }
  float dim = under(vP.z, vP.y), sky_ = .5 + .5 * N.y;
  vec3 amb = mix(vec3(.16, .17, .16), vec3(1.), sky_ * .85 + .12) * uAmb.rgb * dim;
  vec3 lit = amb + lamps(vP, vec3(N.x, N.y, -N.z)) + street(vP, vL);
  float F = mix(.04, .6, metal) + .4 * pow(1. - clamp(dot(N, V), 0., 1.), 5.) * (1. - rough);
  vec3 c = alb * lit * (1. - metal * .6) + envMap(reflect(-V, N), 1.5 + rough * 5.) * uAmb.rgb * dim * F * mix(vec3(1.), alb * 2., metal) * (metal > .5 ? .8 : 1. - rough);
  if (uSigns > .5) {
    float r = length(vW - uCam.xyz), a = exp(-pow(atan(vP.x - uBeam.x, max(vP.z - uBeam.y, .1)), 2.) * 9.) * smoothstep(.35, .02, (vP.y - .82) / max(vP.z - uBeam.y, 1.));
    c += alb * uBeam.z * a * 1.5 / (1. + r * .012);                       // signs bounce the headlight back
    c = mix(c, alb * mix(2.2, 5., uAmb.w * .3), glow);                    // lit figures on the gantries
  }
  if (vC.a > .62 && vC.a < .68) c += alb * 9. * uBeam.w * vL.z; if (vC.a > .99 && uSigns < .5) c += alb * 9. * uBeam.w; if (vC.a > .82 && vC.a < .88) c += alb * mix(1.1, 7., uBeam.w); c += inside;
  o = vec4(haze(c, vW), 1.);
}`

export const solid = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec4 aC; layout(location = 3) in vec2 aT; layout(location = 4) in vec4 iA; layout(location = 5) in vec4 iB; layout(location = 6) in vec4 iT; layout(location = 7) in vec2 iL; // x, y, distance, turn | scale x, y, z, follow the ground | corner and size on the sign sheet | lit, spin
out vec3 vP; out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vT; out vec4 vL; out float vG;
void main() {
  float t, c = cos(iA.w), s = sin(iA.w), k = cos(iL.y), j = sin(iL.y); vec3 p = aP * iB.xyz; p.xy = vec2(p.x * k - p.y * j, p.x * j + p.y * k); p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  vP = p + vec3(iA.x, iA.y, iA.z); if (iB.w > .5 && iB.w < 1.5) vP.y += ground(iA.x, iA.z);
  vL = scene(vP.z); vW = place(vP, t); if (iB.w > 1.5) { if (iL.x != 0.) vP.y = max(vP.y, iL.x); t = 0.; vW = vec3(vP.x, vP.y * uPass.y, -vP.z); } vec3 n = normalize(aN / iB.xyz); n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  float ct = cos(t), st = sin(t); vN = vec3(n.x * ct + n.z * st, n.y, -(n.z * ct - n.x * st)); vC = aC; vT = iT.xy + aT * iT.zw; vG = iL.x;
  gl_Position = uVP * vec4(vW, 1.);
}`, fs: SOLID_FS }

// barriers, kerbs, walls and tunnels are one shape pulled along the whole road
export const rail = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec4 aC;
uniform vec4 uR; // what it is measured from: 0 middle, 1 our left edge, 2 their edge, 3 our right line, 4 their inner line | which fact switches it on | lowest and highest value of it that counts
uniform float uFollow; out float vOn; out vec3 vP; out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vT; out vec4 vL; out float vG;
void main() {
  float t; vL = scene(aP.z); vec4 g = at(aP.z, 2), k3 = row(int(slot(aP.z) + .5), 3); int a = int(uR.x + .5), w = int(uR.y + .5); vP = aP; vG = 0.;
  vP.x += a == 0 ? (RIGHT + g.x) * .5 : a == 1 ? at(aP.z, 1).z : a == 2 ? g.w : a == 3 ? RIGHT : g.x;
  float v = w == 0 ? k3.x : w == 1 ? at(aP.z, 12).x : w == 2 ? at(aP.z, 12).y : w == 3 ? vL.x : w == 4 ? vL.y : w == 5 ? at(aP.z, 11).z : w == 6 ? at(aP.z, 11).w : w == 7 ? at(aP.z, 3).w : vL.w, on = smoothstep(uR.z - .12, uR.z + .12, v) * (1. - smoothstep(uR.w - .12, uR.w + .12, v));
  if (w == 0 && a == 0) on *= step(1.5, g.x - RIGHT); if (uFollow > .5) vP.y += ground(vP.x, aP.z); vOn = on; if (w == 8) { if (max(on, max(scene(aP.z - 24.).w, scene(aP.z + 24.).w)) < .01) vP.y = -3.; } else { vP.y = mix(-3., vP.y, on); if (on < .02) vP.y = -3.; } // a tunnel is cut off square at its mouth, everything else sinks into the ground
  vW = place(vP, t); float ct = cos(t), st = sin(t); vN = vec3(aN.x * ct + aN.z * st, aN.y, -(aN.z * ct - aN.x * st)); vC = aC; vT = vec2(0.);
  gl_Position = uVP * vec4(vW, 1.);
}`, fs: SOLID_FS }

// ---------- buildings: one box with a roof, dressed by kind ----------
export const block = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; // a unit box, and a ridge on top (y = 2)
layout(location = 2) in vec4 iA; layout(location = 3) in vec4 iB; layout(location = 4) in vec4 iC; // x, foot, distance, turn | half length, half depth, wall height, roof height | kind, tone, spare
out vec3 vW; out vec3 vN; out vec3 vO; out vec3 vP; out vec4 vL; flat out vec4 vB; flat out vec4 vI;
void main() {
  float t; vec3 w = place(vec3(iA.x, 0., iA.z), t); float a = t + iA.w, c = cos(a), s = sin(a);
  vec3 p = vec3(aP.x * iB.y, aP.y < 1.5 ? (aP.y < .5 ? -3. : iB.z) : iB.z + iB.w, aP.z * iB.x); if (aP.y > 1.5) p.x = 0.;
  vO = p; vB = iB; vI = iC; vL = scene(iA.z); vec3 n = aN; if (aN.y > .5) n = normalize(vec3(sign(aP.x + aN.x) * iB.w, iB.y, 0.));
  // long side along z before turning; the world runs away from us in -z
  vW = vec3(w.x + p.x * c + p.z * s, w.y + (iA.y + p.y) * uPass.y, w.z - (p.z * c - p.x * s)); vN = vec3(n.x * c + n.z * s, n.y, -(n.z * c - n.x * s)); vP = vec3(iA.x + p.x, iA.y + p.y, iA.z + p.z); gl_Position = uVP * vec4(vW, 1.);
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vW; in vec3 vN; in vec3 vO; in vec3 vP; in vec4 vL; flat in vec4 vB; flat in vec4 vI; out vec4 o; uniform sampler2D tNoise;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  if (uPass.y < 0. && vP.y < .02) discard; if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, uRoad.z); return; }
  vec3 N = normalize(vN), V = normalize(uCam.xyz - vW); N.y *= uPass.y; int k = int(vI.x + .5); float tone = vI.y, far = length(vW - uCam.xyz); bool top = vO.y > vB.z - .02 && abs(vN.y) > .3;
  bool end = abs(vN.y) < .3 && abs(abs(vO.z) - vB.x) < .05 && abs(vO.x) < vB.y - .001; float u = end ? vO.x : vO.z, y = vO.y; vec3 alb, e = vec3(0.); float rough = .8, F0 = .03;
  float n1 = texture(tNoise, vec2(u / 7., y / 6.) + tone).g, n2 = texture(tNoise, vec2(u / 1.7, y / 1.4) + tone).r;
  if (top) { bool tiles = k < 2 || k == 7 || k == 10; vec2 q = vec2(u / .3, vO.x / .32); alb = tiles ? mix(vec3(.105, .050, .036), vec3(.062, .060, .062), step(.45, fract(tone * 7.3))) * (.6 + .6 * n2) * (.82 + .18 * step(.12, fract(q.y))) : vec3(.10, .10, .105) * (.7 + .5 * n1); }
  else {
    // walls: brick, render, concrete, cladding
    vec3 brick = mix(vec3(.165, .070, .045), vec3(.215, .150, .085), fract(tone * 3.7)), render = mix(vec3(.42, .40, .36), vec3(.33, .32, .30), fract(tone * 5.1)), slab = vec3(.25, .25, .245), clad = tone < .3 ? vec3(.34, .36, .38) : tone < .55 ? vec3(.09, .14, .22) : tone < .8 ? vec3(.40, .40, .37) : vec3(.12, .19, .15);
    bool house = k < 2; float storey = house || k == 9 || k == 10 ? 2.7 : k == 5 ? 3.8 : k == 6 ? 9. : 3.1, wide = house ? 3.05 : k == 6 ? 6. : k == 4 ? 1.55 : 2.9; float fl = floor(y / storey), fy = fract(y / storey) * storey, cu = (u + (end ? vB.y : vB.x)) / wide, cell = floor(cu), fu = (fract(cu) - .5) * wide;
    alb = k == 6 ? clad * (.82 + .3 * step(.25, fract(u / .33))) : k == 4 ? mix(slab, vec3(.10, .12, .14), .5) : k == 3 || k == 8 ? mix(slab, brick, step(.6, fract(tone * 9.1))) : house && fl > .5 && fract(tone * 11.) < .45 ? render : k == 5 && fl < .5 ? slab : brick; alb *= .72 + .34 * n1 + .18 * n2;
    float hw = house ? .95 : k == 4 ? .70 : k == 3 || k == 2 ? .85 : .8, y0 = k == 4 ? .75 : .95, y1 = k == 4 ? 2.75 : 2.2; float id = hash(vec2(cell + (end ? 37. : 0.) + (vO.x > 0. ? 11. : 0.), fl) + tone * 91.);
    bool room = y > .2 && y < vB.z - .15 && (k != 6 && k != 9) && !(house && end) && !(k == 7) && !(k == 10); float w = 0.;
    if (k == 5 && fl < .5) { y0 = .5; y1 = 2.7; hw = wide * .5 - .12; } // shop fronts
    if (room) { float dx = hw - abs(fu), dy = min(fy - y0, y1 - fy), aa = fwidth(u) + .01; w = smoothstep(-aa, aa, dx) * smoothstep(-aa, aa, dy); float bar = smoothstep(.05 + aa, .05, abs(min(dx, dy) - .03)) * w + (house || k == 2 ? smoothstep(.03 + aa, .02, abs(fu)) * w : 0.); alb = mix(alb, vec3(.018, .021, .025), w); if (house || k == 2) alb = mix(alb, vec3(.42), clamp(bar, 0., 1.)); rough = mix(.8, .06, w * (1. - bar)); F0 = mix(.03, .06, w);
      float lit = step(id, (k == 4 ? .5 : k == 5 ? .75 : .42) * smoothstep(.25, .8, uAmb.w)); vec3 warm = mix(vec3(1., .74, .42), vec3(.86, .93, 1.), k == 4 || k == 5 ? .75 : step(.85, fract(id * 13.))); e = warm * lit * w * (1. - bar) * (.30 + .5 * fract(id * 7.)) * (k == 5 && fl < .5 ? 1.6 : 1.); }
    if (house && end) alb *= .94; if (k == 6) { float door = step(abs(fu), 2.) * step(y, 4.4) * step(.62, id); alb = mix(alb, vec3(.16, .17, .18), door); alb = mix(alb, vec3(.5, .5, .48) * (.4 + .6 * step(.3, fract(tone * 17.))), step(vB.z - 1.7, y) * step(y, vB.z - .6) * step(.7, fract(cu * .37 + tone))); }
    alb *= 1. - .35 * smoothstep(1.4, -.2, y);
  }
  float sky_ = .5 + .5 * N.y; vec3 amb = mix(vec3(.20, .21, .20), vec3(1.), sky_ * .8 + .14) * uAmb.rgb, lit = amb + lamps(vP, vec3(N.x, N.y, -N.z)) + street(vP, vL) * .55;
  float F = F0 + (1. - F0) * pow(1. - clamp(dot(N, V), 0., 1.), 5.) * (1. - rough); vec3 c = alb * lit * (1. - F) + envMap(reflect(-V, N), 1. + rough * 5.) * uAmb.rgb * F + e;
  o = vec4(haze(c, vW), 1.);
}` }

// ---------- traffic ----------
export const car = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec4 aD; // shade, lamp, surface, picture
layout(location = 4) in vec4 iA; layout(location = 5) in vec4 iB; layout(location = 6) in vec4 iC; // x, tilt, distance, turn | speed past us, lamps, dirt, plate | paint, livery
uniform vec3 uSize, uBase; flat out float vSq; out vec3 vObj;
out vec3 vP; out vec3 vW; out vec3 vN; out vec2 vT; flat out vec4 vD; out float vAO; out vec3 vPaint; flat out vec4 vI; out vec4 vL; out float vH;
void main() {
  vec3 p = aP * uSize + uBase; if (uSize.y < .2) p.y += iC.x; vH = p.y; float c = cos(iA.w), s = sin(iA.w), t; p.x += p.y * iA.y;
  vP = vec3(p.x * c + p.z * s + iA.x, p.y, p.z * c - p.x * s + iA.z); vL = scene(vP.z); vW = place(vP, t);
  vec3 n = vec3(aN.x * c + aN.z * s, aN.y, aN.z * c - aN.x * s); float ct = cos(t), st = sin(t);
  vN = vec3(n.x * ct + n.z * st, n.y, -(n.z * ct - n.x * st));
  vT = aT; vAO = aD.x; vD = floor(aD * 255. + .5); vPaint = iC.rgb; vI = iB; gl_Position = uVP * vec4(vW, 1.);
  vSq = iC.w; vObj = p; if (vD.y == 9.) vT.y += iB.w * 64. / 1760.; // number plates
  if (vD.z == 6. && iC.w > 0. && iC.w < 8.) { if (aT.y < .535) vT += vec2(mod(iC.w, 2.) * .5, floor(iC.w * .5) * 216. / 1760.); else if (aT.y < .701 && aT.x > .49) vT.x += iC.w * 258. / 2048.; }
}`,
  fs: `${FRAME}${LIGHT}
in vec3 vP; in vec3 vW; in vec3 vN; in vec2 vT; flat in vec4 vD; in float vAO; in vec3 vPaint; flat in vec4 vI; in vec4 vL; in float vH; flat in float vSq; in vec3 vObj; out vec4 o;
uniform sampler2D tCars, tParts, tNoise;
#ifdef BODY
uniform sampler2D tCrash, tOwn; uniform float uClear; // pictures for the crash, and the rider's own number plate | 1 while a bike's screen is drawn
#endif
void main() {
  if (uPass.x > .5 && uPass.x < 1.5) { o = moving(vW, vI.x); return; }
#ifdef BODY
  if (uPass.y < 0. && vP.y < .01) discard;
  vec4 t = vD.y == 11. ? texture(tOwn, vT) : vD.w < .5 ? texture(tCars, vT) : vD.w < 1.5 ? texture(tParts, vT) : texture(tCrash, vT);
#else
  vec4 t = vD.w < .5 ? texture(tCars, vT) : texture(tParts, vT);
#endif
  float key = min(t.r, t.b), mk = clamp((key - t.g) / max(max(t.r, t.b), .004) * 1.15, 0., 1.);
  vec3 V = normalize(uCam.xyz - vW), N = normalize(vN); N.y *= uPass.y; 
#ifdef BODY
  if (dot(N, V) < -.12) N = -N; // the far side of a thin panel
#endif
 
  int lamp = int(vD.y), kind = int(vD.z); // kinds: 0 painted body, 1 glass, 2 rubber, 3 wheel, 4 lamp, 5 plain, 6 cloth side
  float mask = kind == 0 ? mk : 0.;
  
#ifdef BODY
  float mag = max(key - t.g, 0.); vec3 alb = max(t.rgb - vec3(mag, 0., mag), 0.) * smoothstep(1., .8, mk) + mk * max(t.r, t.b) * vPaint, tint = vec3(1.); // clean edges between stripes and paint
#else
  vec3 alb = mix(t.rgb, max(t.r, t.b) * vPaint, mk), tint = vec3(1.);
#endif
  float rough = mix(.5, .12, mask), f0 = .04, coat = mix(.35, 1., mask);
  if (kind == 1) { alb = vec3(.012); rough = .02; coat = 1.; f0 = .06; }
  else if (kind == 2) { alb = vec3(.02); rough = .8; coat = .3; }
  else if (kind == 3) { rough = .35; coat = .7; }
  else if (kind == 6) { rough = .45; coat = .4; }
#ifdef BODY
  else if (kind == 7) { rough = .60; coat = .50; vec2 g = texture(tNoise, vObj.zy * 11. + vObj.x * 7.).gb - .5; N = normalize(N + vec3(g.x, g.y, g.x - g.y) * .16); } // leather and seat covers
  else if (kind == 8) { tint = t.rgb * 1.7; f0 = .62; rough = .32; coat = 1.; alb = t.rgb * .42; } // bare metal, tinted by its own colour
  else if (kind == 9) { rough = .16; coat = .9; } // glossy print: stripes, squares and lettering
#endif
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
#ifdef BODY
  vec3 R = reflect(-V, N), T = vec3(N.x, N.y * uPass.y, N.z); R.y *= uPass.y; vec3 refl = envMap(R, rough * 6.) * uAmb.rgb * tint; // in the wet road everything is upside down, so the sky and the lamps are looked up the right way round
#else
  vec3 R = reflect(-V, N), T = N, refl = envMap(R, rough * 6.) * uAmb.rgb * tint;
#endif
  float open = mix(vAO, 1., .35);
  vec3 lit = uAmb.rgb * vAO * dim + lamps(vP, vec3(T.x, T.y, -T.z)) + street(vP, vL) * (.35 + .65 * max(T.y, 0.));
  vec3 c = alb * lit * (1. - F) + refl * F * open * mix(1., dim, .7);
  c += street(vP, vL) * coat * pow(max(dot(R, vec3(0., 1., 0.)), 0.), 24.) * 1.6;
  int on = int(vI.y + .5); vec3 e = vec3(0.);
  if (kind == 4 || lamp > 0) {
    bool brake = (on & 1) > 0, left = (on & 2) > 0, right = (on & 4) > 0, lights = (on & 8) > 0, hazard = false;
    vec3 k = .35 + 1.3 * t.rgb;
    if (lamp == 1) e = vec3(1., .035, .02) * k * (brake ? 11. : lights ? 1.9 : 0.);
    else if (lamp == 2 && left || lamp == 3 && right) e = vec3(1., .38, .02) * k * 9.;
    else if (lamp == 5 && lights) e = vec3(1., .97, .92) * k * 13. * smoothstep(-.1, .75, dot(N, V));
    else if (lamp == 7 && brake) e = vec3(1., .035, .02) * 14.;
#ifdef BODY
    else if (lamp == 8) { float f = fract(uCam.w * 1.7 + vT.x * 2. + vI.w * .17); e = ((on & 16) > 0 ? vec3(.05, .16, 1.) : vec3(1., .42, .02)) * 22. * (f < .5 ? step(.35, fract(f * 4.)) : 0.); } // two quick flashes on one side, then two on the other
#else
    else if (lamp == 8) e = ((on & 16) > 0 ? vec3(.05, .16, 1.) : vec3(1., .42, .02)) * 16. * step(.5, fract(uCam.w * 2.6 + vT.x * 2.)) * float((on & 48) > 0);
#endif
    else if (lamp == 9 && lights) e = t.rgb * .25 * uAmb.w;
    else if (lamp == 10) e = vec3(1., .4, .02) * (lights ? 2.4 : .0);
    // clear or coloured plastic with the bulb off
    c += e;
  }
#ifdef BODY
  o = vec4(haze(c, vW), uClear > .5 ? clamp(.42 + F, 0., 1.) : 1.); // a bike's screen lets some of what is behind it through
#else
  o = vec4(haze(c, vW) , 1.);
#endif
}` }

// ---------- one loose thing that can be anywhere and any way up: a wreck, a rider, an ambulance ----------
export const body = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec4 aD;
uniform vec3 uSize, uBase, uPaint; uniform mat4 uAt; uniform vec4 uI; uniform float uKind; // how it is turned and where it is, along the road | speed past us, lamps, dirt, plate | livery
flat out float vSq; out vec3 vObj; out vec3 vP; out vec3 vW; out vec3 vN; out vec2 vT; flat out vec4 vD; out float vAO; out vec3 vPaint; flat out vec4 vI; out vec4 vL; out float vH;
float skyward(float y) { return .14 + .86 * (.5 + .5 * y); } // how much sky a surface sees from the way it faces
void main() {
  vec3 p = aP * uSize + uBase, n = normalize(mat3(uAt) * aN); float t; vObj = p; vH = p.y; vP = (uAt * vec4(p, 1.)).xyz; vL = scene(vP.z); vW = place(vP, t);
  float ct = cos(t), st = sin(t); vN = vec3(n.x * ct + n.z * st, n.y, -(n.z * ct - n.x * st)); vT = aT; vAO = clamp(aD.x * skyward(n.y) / skyward(aN.y), 0., 1.); vD = floor(aD * 255. + .5); vPaint = uPaint; vI = uI; vSq = uKind; if (vD.y == 9.) vT.y += uI.w * 64. / 1760.;
  gl_Position = uVP * vec4(vW, 1.);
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

// ---------- sparks: tiny bright streaks ----------
export const spark = {
  vs: `${FRAME}${PLACE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec4 iA; layout(location = 2) in vec4 iB; // x, height, distance, how fresh | where it will be a moment later
out vec2 vQ; out float vA; void main() {
  float t; vec3 a = place(iA.xyz, t), b = place(iB.xyz, t), d = b - a, f = uCam.xyz - a; vec3 side = normalize(cross(d + vec3(1e-4), f)); float w = .007 + length(f) * .0011;
  vec3 p = mix(a, b, aP.y * .5 + .5) + side * aP.x * w; vQ = aP; vA = iA.w; gl_Position = uVP * vec4(p, 1.); }`,
  fs: `${FRAME}
in vec2 vQ; in float vA; out vec4 o; void main() { float a = (1. - abs(vQ.x)) * (1. - vQ.y * vQ.y) * vA; o = vec4(mix(vec3(1., .22, .03), vec3(1., .72, .35), vA) * a * 16., 0.); }` }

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
