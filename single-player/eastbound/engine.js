// Loads everything, then draws one frame of the ride at a time.
import * as G from './gl.js'
import * as sh from './shaders.js'
import * as lens from './lens.js'
import { World } from './world.js'
import { Traffic } from './traffic.js'
import { gunzipSync } from './unzip.js'
import { learn } from './cast.js'

const { SLOT } = sh, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t
export const EYE = [0, 1.24, .12]

// ---------- models: undo the squeezing ----------
function unpack(bytes) {
  const raw = gunzipSync(bytes), dv = new DataView(raw.buffer, raw.byteOffset), n = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), body = raw.subarray(4 + n), out = {}, gl = G.gl
  for (const [name, m] of Object.entries(head.meshes)) {
    const k = m.v, v = new ArrayBuffer(k * 20), i16 = new Int16Array(v), u16 = new Uint16Array(v), i8 = new Int8Array(v), u8 = new Uint8Array(v); let at = m.at
    const wide = (arr, off) => { let q = 0; for (let i = 0; i < k; i++) { q = (q + body[at + i] + (body[at + k + i] << 8)) & 65535; arr[i * 10 + off] = q } at += 2 * k }, thin = (arr, off) => { let q = 0; for (let i = 0; i < k; i++) { q = (q + body[at + i]) & 255; arr[i * 20 + off] = q } at += k }
    wide(i16, 0); wide(i16, 1); wide(i16, 2); wide(u16, 6); wide(u16, 7); thin(i8, 8); thin(i8, 9); thin(i8, 10); for (let j = 0; j < 4; j++) thin(u8, 16 + j)
    const ix = k > 65535 ? new Uint32Array(m.i) : new Uint16Array(m.i), c = m.i; let q = 0; for (let i = 0; i < c; i++) { const z = body[at + i] | body[at + c + i] << 8 | body[at + 2 * c + i] << 16; q += z >>> 1 ^ -(z & 1); ix[i] = q }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW)
    out[name] = { parts: [{ loc: 0, size: 3, type: gl.SHORT, norm: true, buffer: b, stride: 20, offset: 0 }, { loc: 1, size: 3, type: gl.BYTE, norm: true, buffer: b, stride: 20, offset: 8 }, { loc: 2, size: 2, type: gl.UNSIGNED_SHORT, norm: true, buffer: b, stride: 20, offset: 12 }, { loc: 3, size: 4, type: gl.UNSIGNED_BYTE, norm: true, buffer: b, stride: 20, offset: 16 }], index: ix, lo: m.lo, sz: m.sz, solid: m.solid, raw: /^(bike|rider)_/.test(name) ? v : null }
  }
  return out
}

const FILES = [['models', 'models.bin', 1991], ['strips', 'strips.webp', 844], ['cars', 'cars.jpg', 612], ['trees', 'trees.webp', 359], ['parts', 'parts.jpg', 512], ['tarmac', 'tarmac.jpg', 360], ['sky', 'sky.jpg', 152], ['grass', 'grass.jpg', 158], ['noise', 'noise.png', 148], ['env', 'env.png', 60]]
const HOW = gl => ({ strips: { premultiply: true, wrapS: gl.REPEAT, aniso: 4 }, trees: { premultiply: true }, cars: { srgb: true, aniso: 4 }, parts: { srgb: true, aniso: 8 }, tarmac: { wrap: gl.REPEAT, aniso: 8 }, sky: { srgb: true, wrapS: gl.REPEAT, mips: false }, grass: { srgb: true, wrap: gl.REPEAT, aniso: 4 }, noise: { wrap: gl.REPEAT }, env: { srgb: true, wrapS: gl.REPEAT } })

export class Engine {
  constructor(canvas) { this.canvas = canvas; this.ok = G.start(canvas); this.level = 2; this.full = this.budget = 1750; this.tick = 0; this.drops = []; this.frameTimes = [] }

  async load(base, progress) {
    const gl = G.gl, total = FILES.reduce((a, f) => a + f[2], 0); let done = 0
    const get = async ([k, f, kb]) => {
      const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status)
      let got = 0, bytes; const parts = []
      if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (; ;) { const { done: end, value } = await rd.read(); if (end) break; parts.push(value); got += value.length; done += value.length / 1024; progress(Math.min(.97, done / total)) } bytes = new Blob(parts) } else { bytes = await r.blob(); done += kb; progress(Math.min(.97, done / total)) }
      if (k === 'models') return [k, new Uint8Array(await bytes.arrayBuffer())]
      const im = new Image(); im.src = URL.createObjectURL(new Blob([bytes], { type: f.endsWith('webp') ? 'image/webp' : f.endsWith('png') ? 'image/png' : 'image/jpeg' })); await im.decode(); return [k, im]
    }
    const fonts = Promise.all([new FontFace('Signs', `url(${base}signs.woff2)`, { weight: '700' }), new FontFace('Dash', `url(${base}dash.woff2)`, { weight: '600' })].map(f => f.load().then(f => document.fonts.add(f)))).catch(() => { })
    const got = Object.fromEntries(await Promise.all(FILES.map(get))); await fonts
    const how = HOW(gl), P = this.pics = {}
    for (const [k, im] of Object.entries(got)) if (k !== 'models') { P[k] = G.texture(im, how[k]); URL.revokeObjectURL(im.src) }
    this.models = unpack(got.models); this.world = new World(P); this.traffic = new Traffic(this.models, P); this.world.red = s => this.traffic.red?.(s)
    this.frame = G.frameBuffer(SLOT.end); this.table = G.shared.tRoad = G.table(sh.N, sh.ROWS)
    const M = this.models.bike; this.bike = G.mesh(M.parts, M.index); this.bikeInfo = M
    this.own = { bike: G.program('bike', lens.bike.vs, lens.bike.fs), smear: G.program('smear', lens.smear.vs, lens.smear.fs, '#define TAPS 12\n'), crisp: G.program('crisp', lens.smear.vs, lens.smear.fs, '#define TAPS 12\n#define CRISP\n'), down: G.program('down', lens.down.vs, lens.down.fs), up: G.program('up', lens.up.vs, lens.up.fs), soft: G.program('soft', lens.soft.vs, lens.soft.fs), drops: G.program('drops', lens.drops.vs, lens.drops.fs), develop: G.program('develop', lens.develop.vs, lens.develop.fs), rain: G.program('rain', sh.rain.vs, sh.rain.fs), body: G.program('body', sh.body.vs, sh.car.fs, '#define BODY\n'), spark: G.program('spark', sh.spark.vs, sh.spark.fs) }
    const all = [...Object.values(this.own), ...Object.values(this.world.pr), ...Object.values(this.traffic.pr)]; all.forEach(G.finish); await new Promise(r => setTimeout(r, 30)); all.forEach(G.settle)
    // screens on the bike
    this.dash = document.createElement('canvas'); this.dash.width = 512; this.dash.height = 304; this.dg = this.dash.getContext('2d'); this.dg.fillRect(0, 0, 512, 304); P.dash = G.texture(this.dash, { mips: false }); this.dashAt = -1
    // rain and lens drops
    const quad = new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), sq = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), ix = new Uint16Array([0, 1, 2, 0, 2, 3]), seeds = new Float32Array(900 * 3).map(() => Math.random())
    this.streaks = G.mesh([{ loc: 0, size: 2, data: quad }, { loc: 1, size: 3, data: seeds, div: 1 }], ix); this.fall = [0, 0, 0]
    this.dd = new Float32Array(48 * 8); this.db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.db); gl.bufferData(gl.ARRAY_BUFFER, this.dd.byteLength, gl.DYNAMIC_DRAW); this.dropMesh = G.mesh([{ loc: 0, size: 2, data: sq }, { loc: 1, size: 4, buffer: this.db, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.db, stride: 32, offset: 16, div: 1 }], ix)
    this.fd = new Float32Array(420 * 8); this.fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); gl.bufferData(gl.ARRAY_BUFFER, this.fd.byteLength, gl.DYNAMIC_DRAW); this.fire = G.mesh([{ loc: 0, size: 2, data: sq }, { loc: 1, size: 4, buffer: this.fb, stride: 32, offset: 0, div: 1 }, { loc: 2, size: 4, buffer: this.fb, stride: 32, offset: 16, div: 1 }], ix)
    progress(1); this.size()
  }

  // The bikes, the rider and the emergency vehicles. They are only needed after a crash, so they come once the ride has begun.
  extras(base) { return this.asked ||= this.dressing(base).catch(e => { this.asked = null; throw e }) }
  async dressing(base) {
    const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()) }
    const [a, c, p] = await Promise.all([get('crash.bin'), get('crash.webp'), fetch(base + 'pose.json').then(r => r.json())]), im = new Image(); im.src = URL.createObjectURL(new Blob([c], { type: 'image/webp' })); await im.decode(); this.pics.crash = G.texture(im, { srgb: true, aniso: 8 }); URL.revokeObjectURL(im.src); Object.assign(this.models, unpack(a)); learn(p); this.dressed = true
  }

  // Puts the rider's own number plate on the back of the bike.
  wear(canvas) { const P = this.pics; if (P.own) G.gl.deleteTexture(P.own.tex); P.own = G.texture(canvas, { srgb: true, aniso: 8 }) }

  setRoad(road) { this.road = this.traffic.road = road; this.world.landmarks(road.marks) }

  // ---------- sizes, chosen to suit the machine ----------
  size() {
    const css = this.canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3); this.need = Math.max(1, css.width * css.height * dpr * dpr / 1000)
    this.level = this.budget > 1150 ? 2 : this.budget > 600 ? 1 : 0; const k = Math.min(1, Math.sqrt(this.budget / this.need)) // the budget is in thousands of dots
    const w = Math.max(160, Math.round(css.width * dpr * k)), h = Math.max(160, Math.round(css.height * dpr * k)); if (this.w === w && this.h === h && this.built === this.level) return
    this.w = w; this.h = h; this.built = this.level; this.tick = 0; this.canvas.width = w; this.canvas.height = h; this.aspect = w / h
    const T = this.T || {}; Object.values(T).flat().forEach(G.drop); const q = this.level, hdr = true, t = this.T = {}
    t.scene = G.target(w, h, { hdr, depth: true, samples: q > 0 ? 4 : 2 }); t.wet = G.target(w * [.28, .4, .5][q], h * [.28, .4, .5][q], { hdr, depth: true, mips: true }); t.rear = G.target([256, 384, 512][q], [96, 144, 192][q], { hdr, depth: true, samples: q > 1 ? 4 : 1 })
    t.move = G.target(w / 4, h / 4, { depth: true }); t.smear = G.target(w, h, { hdr }); const b = q > 1 ? .8 : .66; t.bike = G.target(w * b, h * b, { hdr, depth: true, samples: 4 }); t.soft = G.target(w * b * .75, h * b * .75, { hdr })
    t.down = []; t.up = []; let x = w / 2, y = h / 2; for (let i = 0; i < 6; i++) { t.down.push(G.target(x, y, { hdr })); if (i < 5) t.up.push(G.target(x, y, { hdr })); x /= 2; y /= 2 }
    t.drops = G.target(w / 3, h / 3, {}); G.gl.bindFramebuffer(G.gl.FRAMEBUFFER, null)
  }
  // Keep it smooth: draw fewer dots if frames run late, and try for more again once there is room. Changing the size wipes the picture, so this has to
  // come before a frame is drawn and never after, or the screen goes black for a moment. `kept` hears what has worked, for next time.
  pace(ms) {
    if (this.wait > 0) { this.wait--; return } // the first few after a change don't count
    const f = this.frameTimes; f.push(ms); if (f.length < 24) return; f.sort((a, b) => a - b); const mid = f[12], slow = f[18], want = this.cap || 17, now = Math.min(this.budget, this.need); f.length = 0
    if (slow > want * 1.25) {
      if (this.last) { this.budget = this.last; this.last = 0 } // that was too much, so go back to what worked
      else if (this.before && mid > this.before.mid * .93) { this.cap = mid; this.budget = this.before.budget; this.before = null } // fewer dots changed nothing, so the phone is holding the speed down itself, as Low Power Mode does
      else { if (now <= 300) return; this.before = { mid, budget: this.budget }; this.budget = Math.max(300, now * clamp(want / mid, .5, .85)) }
      this.good = 0; this.wait = 6; this.size(); this.kept?.(this.budget)
    } else { this.before = null; if (mid < want * 1.06 && this.budget < this.full && !this.tried && (this.good = (this.good || 0) + 1) > 7) { this.tried = true; this.last = this.budget; this.budget = Math.min(this.full, this.budget * 1.3); this.wait = 6; this.size() } }
  }

  setFrame(vp, pos, pass, st) {
    const D = this.frame.data; D.set(vp, SLOT.vp); D.set([...pos, st.time], SLOT.cam); D[SLOT.road + 2] = st.v; D[SLOT.road + 3] = st.x; D.set([pass, pass === 2 ? -1 : 1, this.road.lw, st.wet], SLOT.pass)
    const [w, h] = this.into; D.set([w, h, 1 / w, 1 / h], SLOT.view)
  }

  paintDash(st) {
    const g = this.dg, W = 512, H = 304, night = st.night > .3, ink = '#f4f7fb', dim = '#7f8ea3'; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#04070d'; g.fillRect(0, 0, W, H)
    const mph = Math.round(st.v / .44704), rev = clamp(st.rev, 0, 1), n = 30
    for (let i = 0; i < n; i++) { const a = i / n, on = a < rev; g.fillStyle = !on ? '#141d2b' : a > .86 ? '#ff3b30' : a > .72 ? '#ffb020' : '#58a6ff'; const h = 30 + a * 26; g.fillRect(18 + i * 16, 74 - h, 12, h) }
    g.fillStyle = dim; g.font = '600 20px Dash'; g.textAlign = 'center'; for (let i = 0; i <= 14; i += 2) g.fillText(String(i), 24 + i / 14 * 462, 95)
    g.fillStyle = ink; g.font = '600 158px Dash'; g.textAlign = 'right'; g.fillText(String(mph), 300, 232); g.font = '600 30px Dash'; g.fillStyle = dim; g.textAlign = 'left'; g.fillText('mph', 308, 232)
    g.fillStyle = '#58a6ff'; g.font = '600 104px Dash'; g.textAlign = 'center'; g.fillText(String(st.gear), 436, 200); g.fillStyle = dim; g.font = '600 20px Dash'; g.fillText('GEAR', 436, 226)
    g.fillStyle = '#141d2b'; g.fillRect(0, 252, W, 52); g.fillStyle = ink; g.font = '600 27px Dash'; g.textAlign = 'left'; g.fillText(st.clock, 20, 288); g.textAlign = 'center'; g.fillText(st.placeShort || '', W / 2, 288); g.textAlign = 'right'; g.fillText(st.trip, W - 20, 288)
    G.repaint(this.pics.dash, this.dash)
  }

  render(st) {
    const gl = G.gl, T = this.T, P = this.pics, D = this.frame.data, q = this.level, a = this.aspect; this.tick++
    // where the camera is and which way it looks: on the rider's helmet, or anywhere at all when st.cam says so
    const free = st.cam, f = free ? .5 / Math.tan(free.fov / 2) * Math.pow(a / .46, .38) : .375 * Math.pow(a / .46, .38) * (1 - .05 * st.rush), fov = 2 * Math.atan(.5 / f), line = a < 1 ? .385 : .415, lean = st.lean, look = free ? free.roll || 0 : lean * .60 + st.shakeR, tilt = free ? free.pitch : -Math.atan((.5 - line) / f) + st.nod
    const cl = Math.cos(lean), sl = Math.sin(lean), yaw = free ? free.yaw : st.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(st.dive), sp = Math.sin(st.dive)
    // bike space to world: lean, then dive, then turn
    const X = [cl, -sl, 0], Y = [sl, cl, 0], Zz = [0, 0, -1], turn = v => { const y1 = v[1] * cp - v[2] * -sp, z1 = v[2] * cp + v[1] * -sp; return [v[0] * cy - z1 * sy, y1, z1 * cy + v[0] * sy] }, [bx, by, bz] = [turn(X), turn(Y), turn(Zz)]
    const B = new Float32Array([...bx, 0, ...by, 0, ...bz, 0, st.x, st.lift, 0, 1]), at = (x, y, z) => [B[0] * x + B[4] * y + B[8] * z + B[12], B[1] * x + B[5] * y + B[9] * z + B[13], B[2] * x + B[6] * y + B[10] * z + B[14]]
    const pos = free ? free.pos : at(EYE[0] + st.headX, EYE[1] + st.headY, EYE[2] + st.headZ), ax = free ? free.axes || G.axes(yaw, tilt, look) : G.axes(yaw * .7 + st.gaze, tilt, look), V = G.view(pos, ax), VP = this.VP = G.times(G.perspective(fov, a, free ? .12 : .25, 4200), V)
    const road = this.road, now = road.send(this.table.data, st.s); G.fill(this.table); D[SLOT.road] = now.loop; D[SLOT.road + 1] = now.past
    const night = st.night, amb = st.amb, fog = st.fog, glows = st.glows || []; D.set([...amb, night], SLOT.amb); D.set([...fog, st.haze], SLOT.fog); D.set([st.crisp ? st.lamp.x : st.x + Math.sin(lean) * .8, st.crisp ? st.lamp.d : 0, st.beam, st.lamps], SLOT.beam); D.set([st.rain, now.heading, Math.min(4, glows.length), now.right + now.gap / 2], SLOT.misc)
    const sun = st.sun || [0, 0, 0, 0]; D.set(sun, SLOT.sun); const gold = st.sunset || [0, 0, 0, 0]; D.set([gold[0], gold[1], gold[2], gold[3] * (1 - now.tunnel)], SLOT.sunset)
    for (let i = 0; i < 4; i++) { const g = glows[i]; D.set(g ? [g.x, g.y, g.d, g.on] : [0, 0, 0, 0], SLOT.glow + i * 4); D.set(g ? [...g.colour, 0] : [0, 0, 0, 0], SLOT.tint + i * 4) }
    this.world.gather(road, st.s, st.time, night, st.limits); this.traffic.gather({ s: st.s, x: st.x, v: st.v, eye: st.crisp ? pos[1] : 0 }, st.time, st.wet, night, q)
    const cones = this.world.kinds.cone; cones.n = 0; for (const c of this.traffic.cones) { const d = c.s - st.s; if (d > -20 && d < 520 && cones.n < cones.max) { const o = cones.n++ * 14; cones.inst.set([c.x, c.hit ? .1 : 0, d, c.hit ? c.hit : 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, c.hit || 0], o) } } if (cones.n) G.update(cones.ib, cones.inst, cones.n * 14)
    for (let i = 0; i < 6; i++) D.set(this.world.shade[i] || [0, 0, 0, 0], SLOT.shade + i * 4)
    this.traffic.under(st.dark)
    let over = 1; for (const b of this.world.shade) { const k = (x, p, r) => { const t = clamp((x - p) / (r - p), 0, 1); return t * t * (3 - 2 * t) }; over *= 1 - b[2] * k(0, b[0] - 9, b[0] + 1.5) * (1 - k(0, b[1] - 1.5, b[1] + 9)) }
    const hills = [now.moor, now.built, 0, st.s], tanV = .5 / f, view = { pass: 0, right: ax.r.map(v => v * tanV * a), up: ax.u.map(v => v * tanV), ahead: ax.f, hills, samples: T.scene.samples }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND)
    const horizon = [fog[0], fog[1], fog[2], 1]

    // 1. the view behind, for the mirrors
    if (!free && (this.tick % (q > 1 ? 2 : 3) === 1 || st.still)) {
      const p = at(0, 1.10, .7), ra = G.axes(Math.PI + yaw, -.035, -lean * .8), pr = G.perspective(2 * Math.atan(Math.tan(.61) * T.rear.h / T.rear.w), T.rear.w / T.rear.h, .5, 1200); pr[0] *= -1
      this.into = [T.rear.w, T.rear.h]; this.setFrame(G.times(pr, G.view(p, ra)), p, 3, st); G.sendFrame(this.frame); G.into(T.rear, horizon); const th = Math.tan(.61), tv = th * T.rear.h / T.rear.w
      this.world.draw({ pass: 3, right: ra.r.map(v => -v * th), up: ra.u.map(v => v * tv), ahead: ra.f, hills, samples: 1 }, null); this.traffic.draw(3); this.bodies(st); G.resolve(T.rear)
    }
    // 2. what the wet road reflects: the same view with the world turned upside down
    const wetOn = st.wet > .04; if (wetOn) { this.into = [T.wet.w, T.wet.h]; this.setFrame(VP, pos, 2, st); G.sendFrame(this.frame); G.into(T.wet, horizon); this.world.draw({ ...view, pass: 2, samples: 1 }, null); this.traffic.draw(2); this.bodies(st); G.resolve(T.wet) }
    // 3. the picture
    this.into = [T.scene.w, T.scene.h]; this.setFrame(VP, pos, 0, st); G.sendFrame(this.frame); G.into(T.scene, horizon); this.world.draw(view, wetOn ? T.wet : null); this.traffic.draw(0); this.bodies(st); this.traffic.drawSpray(); this.sparks(st)
    if (st.rain > .03) { const o = this.own.rain; G.use(o); this.fall = [0, this.fall[1] - 9 * st.dt, this.fall[2] + st.v * st.dt]; gl.uniform3f(o.u.uFall, 0, this.fall[1] % 600, this.fall[2] % 1300); gl.uniform1f(o.u.uLen, .10 + st.v * .0085); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); G.draw(this.streaks, Math.round([260, 520, 900][q] * clamp(st.rain * 1.2, 0, 1))); gl.depthMask(true); gl.disable(gl.BLEND) }
    G.resolve(T.scene)
    // 4. how fast each part of it is moving
    this.into = [T.move.w, T.move.h]; this.setFrame(VP, pos, 1, st); G.sendFrame(this.frame); G.into(T.move, [0, 0, 0, 1]); this.world.draw({ ...view, pass: 1, samples: 1 }, null); this.traffic.draw(1); this.bodies(st, true)
    // 5. the bike
    if (!free && (st.time - this.dashAt > .07 || st.still)) { this.dashAt = st.time; this.paintDash(st) }
    const nearP = G.times(G.perspective(fov, a, .03, 12), V); this.into = [T.bike.w, T.bike.h]; this.setFrame(VP, pos, 0, st); G.sendFrame(this.frame); G.into(T.bike, [0, 0, 0, 0]); const b = this.own.bike; G.use(b, { tEnv: P.env, tNoise: P.noise, tDash: P.dash, tRear: T.rear })
    gl.uniformMatrix4fv(b.u.uBike, false, B); gl.uniformMatrix4fv(b.u.uBikeVP, false, nearP); gl.uniform3fv(b.u.uSize, this.bikeInfo.sz); gl.uniform3fv(b.u.uBase, this.bikeInfo.lo); gl.uniform1f(b.u.uFlap, clamp(st.v / 30, 0, 1.4)); gl.uniform4f(b.u.uKit, mix(2.1, .85, night), st.wet, over, now.lit); gl.uniform3fv(b.u.uCoat, this.coat || [.010, .013, .018])
    if (!st.gone && !free) { this.bike.start = 0; this.bike.count = this.bikeInfo.solid; G.draw(this.bike); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.bike.start = this.bikeInfo.solid * (this.bike.type === gl.UNSIGNED_INT ? 4 : 2); this.bike.count = this.bikeInfo.index.length - this.bikeInfo.solid; G.draw(this.bike); gl.depthMask(true); gl.disable(gl.BLEND) } G.resolve(T.bike)

    // 6. through the lens
    gl.disable(gl.DEPTH_TEST); const O = this.own, face = free ? 0 : yaw, wx = Math.sin(face), wz = -Math.cos(face), way = [VP[0] * wx + VP[8] * wz, VP[1] * wx + VP[9] * wz, VP[3] * wx + VP[11] * wz] // everything streams along the road, wherever the camera looks
    const sm = st.crisp ? O.crisp : O.smear; G.into(T.smear); G.use(sm, { tA: T.scene, tMove: T.move, tNoise: P.noise }); gl.uniform4f(sm.u.uWay, way[0], way[1], st.shutter, 1); gl.uniform1f(sm.u.uAhead, way[2]); gl.uniform4f(sm.u.uSpin, st.spin[0] / (tanV * a), st.spin[1] / tanV, st.spin[2], a); gl.uniform4f(sm.u.uTex, 1.5 / T.move.w, 1.5 / T.move.h, 0, 0); G.screen()
    const so = O.soft, dashY = this.project(VP, at(0, .99, .62)), yokeY = this.project(VP, at(0, .90, .42)); G.into(T.soft); G.use(so, { tA: T.bike }); const span = Math.max(.05, (dashY[1] - yokeY[1]) / 2), roll = -Math.tan(look - lean) * a; gl.uniform4f(so.u.uTex, 1 / T.soft.w, 1 / T.soft.h, 0, 0); gl.uniform4f(so.u.uFocus, dashY[1] * .5 + .5 - .035, 1 / (span * 1.25), T.soft.h * .0100, clamp(roll, -.6, .6)); G.screen()
    const dn = O.down; let src = T.smear; for (const t of T.down) { G.into(t); G.use(dn, { tA: src, tB: T.soft }); gl.uniform4f(dn.u.uTex, .75 / t.w, .75 / t.h, src === T.smear ? 1 : 0, 0); G.screen(); src = t }
    const u = O.up; let low = T.down[5]; for (let i = 4; i >= 0; i--) { G.into(T.up[i]); G.use(u, { tA: low, tB: T.down[i] }); gl.uniform4f(u.u.uTex, .5 / low.w, .5 / low.h, .62, 0); G.screen(); low = T.up[i] }
    if (st.crisp) this.drops.length = 0; this.drawDrops(st) // no rain on the glass when nobody is looking through any
    const de = O.develop; G.into(null); G.use(de, { tA: T.smear, tGlow: T.up[0], tBike: T.soft, tDrops: T.drops, tHaze: T.down[2], tNoise: P.noise }); gl.uniform4f(de.u.uLens, this.bend, .0032, a, 1); gl.uniform4f(de.u.uTone, st.exposure, night, st.crash, st.time); gl.uniform4f(de.u.uPix, this.w, this.h, Math.random(), Math.random())
    const g = st.glass, m = this.w / innerWidth, n = this.h / innerHeight; gl.uniform4f(de.u.uGlass, g ? g.x * m : 0, g ? this.h - g.y * n : 0, g ? g.r * m : 1, g ? g.on : 0); gl.uniform4f(de.u.uKnob, g ? g.kx * m : 0, g ? this.h - g.ky * n : 0, g ? g.kr * m : 1, 0); G.screen() // the joystick, from dots on the page to dots in the picture
  }
  // Loose things: each has a shape, and a matrix that says where it is along the road and which way up.
  bodies(st, moving) {
    const L = st.bodies; if (!L || !L.length) return; const gl = G.gl, P = this.pics, o = this.own.body, u = o.u; G.use(o, { tEnv: P.env, tNoise: P.noise, tCars: P.cars, tParts: P.parts, tCrash: P.crash || P.parts, tOwn: P.own || P.parts })
    let worn = null; const wear = t => { if (t === worn) return; worn = t; gl.activeTexture(gl.TEXTURE0 + o.slots.tOwn); gl.bindTexture(gl.TEXTURE_2D, (t || P.own || P.parts).tex) } // each rider's own number plate
    const late = [], put = (b, m) => { wear(b.own || null); gl.uniform3fv(u.uSize, m.sz); gl.uniform3fv(u.uBase, m.lo); gl.uniformMatrix4fv(u.uAt, false, b.at); gl.uniform4f(u.uI, b.rel || 0, b.on || 0, b.dirt || 0, b.plate || 0); gl.uniform3fv(u.uPaint, b.paint || [.02, .02, .022]); gl.uniform1f(u.uKind, b.kind || 0); G.draw(m.m) }
    gl.uniform1f(u.uClear, 0); for (const b of L) { const m = this.shape(b.name); if (!m) continue; m.m.start = 0; m.m.count = m.solid || m.all; if (m.solid) late.push([b, m]); put(b, m) }
    if (!late.length || moving) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(u.uClear, 1); for (const [b, m] of late) { m.m.start = m.solid * (m.m.type === gl.UNSIGNED_INT ? 4 : 2); m.m.count = m.all - m.solid; put(b, m) } gl.depthMask(true); gl.disable(gl.BLEND) // the bike's screen goes on last
  }
  sparks(st) { // eight numbers each: where it is and how fresh, then where it is going
    const L = st.sparks; if (!L || !L.length) return; const n = Math.min(420, L.length / 8), gl = G.gl; this.fd.set(L.length > 3360 ? L.slice(-3360) : L); G.update(this.fb, this.fd, n * 8); G.use(this.own.spark); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); G.draw(this.fire, n); gl.depthMask(true); gl.disable(gl.BLEND)
  }
  shape(name) { const M = this.models[name]; if (!M) return null; return M.own ||= { m: G.mesh(M.parts, M.index), sz: M.sz, lo: M.lo, solid: M.solid, all: M.index.length } }
  // Where a point beside or along the road really is, seen from st.s. The graphics card does the same sum for everything it draws.
  where(x, y, d) {
    const D = this.table.data, N = sh.N, f = clamp((d + this.road.now.past) / sh.STEP + sh.BEHIND, 1, N - 3.001), i = Math.floor(f), t = f - i, at = c => { const a = D[(i - 1) * 4 + c], b = D[i * 4 + c], e = D[(i + 1) * 4 + c], g = D[(i + 2) * 4 + c]; return b + .5 * t * (e - a + t * (2 * a - 5 * b + 4 * e - g + t * (3 * (b - e) + g - a))) }
    const g = q => D[q * N * 4 + i * 4] * (1 - t) + D[q * N * 4 + i * 4 + 4] * t, up = x > sh.RIGHT + 1 ? g(14) * (q => q * q * (3 - 2 * q))(clamp((x - sh.RIGHT - 1) / Math.max(g(2) - 2 - sh.RIGHT, .5), 0, 1)) : 0, a = at(3); return [at(0) + x * Math.cos(a), at(1) + y + up, -(at(2) - x * Math.sin(a))]
  }
  get bend() { return this.aspect < 1 ? .20 : .24 } // how much the lens bulges
  // Where a point comes out on the screen after the lens has bent the picture, which `develop` in lens.js works out the other way round.
  seen(p) { const [x, y] = this.project(this.VP, p), a = this.aspect, k = this.bend, m = a * a + 1; let u = x * (1 + k), v = y * (1 + k); for (let i = 0; i < 4; i++) { const q = (1 + k) / (1 + k * (u * u * a * a + v * v) / m); u = x * q; v = y * q } return [u, v] }
  project(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w] }

  // Drops land on the lens, creep outwards in the wind and dry off.
  drawDrops(st) {
    const gl = G.gl, L = this.drops, rate = (st.wet * .5 + st.rain * 5 + st.mist * 9) * clamp(st.v / 32, .15, 1.6)
    if (Math.random() < rate * st.dt && L.length < 44) { const r = Math.random(), big = r < .16; L.push({ x: Math.random(), y: Math.random(), r: big ? .035 + Math.random() * .045 : .008 + Math.random() * .022, sq: .7 + Math.random() * .7, a: Math.random() * 3, t: 0, life: big ? 1.4 + Math.random() * 2 : 1.2 + Math.random() * 3.4, blur: big ? .95 : .7, seed: Math.random() * 9 }) }
    let n = 0; for (let i = L.length - 1; i >= 0; i--) { const d = L[i]; d.t += st.dt; if (d.t > d.life) { L.splice(i, 1); continue } const k = clamp(d.t / .12, 0, 1) * clamp((d.life - d.t) / (d.life * .6), 0, 1), pull = st.dt * .035 * (st.v / 40); d.x += (d.x - .5) * pull; d.y += (d.y - .42) * pull; this.dd.set([d.x, d.y, d.r * (1 + .3 * clamp(d.t * 3, 0, 1)), d.sq, k, d.a, d.seed, d.blur], n++ * 8) }
    G.into(this.T.drops, [0, 0, 0, 0]); if (!n) return; G.update(this.db, this.dd, n * 8); const o = this.own.drops; G.use(o); gl.uniform1f(o.u.uShape, this.aspect); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); G.draw(this.dropMesh, n); gl.disable(gl.BLEND)
  }
}
