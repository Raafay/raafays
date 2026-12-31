// Everyone else on the road when you ride with friends: where they are between one message and the next, what they look like,
// and the little number plate over each of them. lobby.js brings the messages, and Flow in flow.js has the traffic.
import * as G from './gl.js'
import { dress, stand } from './cast.js'
import { Film, PAINTS, PAINT } from './film.js'
import { picture, plate, check, face } from './plates.js'
const { min, max, abs, exp, sign } = Math, clamp = (x, a, b) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t

/* ---------- what the phones tell each other ---------- */
// One bike's place in 18 bytes: whose it is, what it is up to, when that was, how far along and across it is, how fast it is
// going both ways, its lean, and how hard it is pulling or braking. The server only ever looks at the first byte.
export const SIZE = 18, BRAKE = 1, DOWN = 2, DONE = 4, AWAY = 8, HORN = 16
export function write({ t, s, x, v, u = 0, lean = 0, push = 0, flags = 0 }) {
  const d = new DataView(new ArrayBuffer(SIZE)), r = Math.round; d.setUint8(1, flags); d.setInt32(2, r(t * 1000)); d.setInt32(6, r(s * 1000)); d.setInt16(10, r(x * 100)); d.setUint16(12, r(max(0, v) * 100)); d.setInt16(14, r(u * 100)); d.setInt8(16, r(clamp(lean, -1.2, 1.2) * 100)); d.setInt8(17, r(clamp(push, -12.7, 12.7) * 10)); return d.buffer
}
export function read(buffer) { // a bundle of them, one from everybody who has moved
  const d = new DataView(buffer), out = []; for (let i = 1; i + SIZE <= d.byteLength; i += SIZE) out.push({ id: d.getUint8(i), flags: d.getUint8(i + 1), t: d.getInt32(i + 2) / 1000, s: d.getInt32(i + 6) / 1000, x: d.getInt16(i + 10) / 100, v: d.getUint16(i + 12) / 100, u: d.getInt16(i + 14) / 100, lean: d.getInt8(i + 16) / 100, push: d.getInt8(i + 17) / 10 }); return out
}

/* ---------- lining up ---------- */
export const LINE = 140 // GO is this far past the place the ride starts from, so that everyone can roll up to it together
// Where rider number i is at the moment of GO: two to a lane, from the middle of the road outwards, then the next row behind.
export function slot(road, from, i) {
  const w = road.at(from + LINE, {}), n = max(1, Math.round(w.lanes)) * 2, row = Math.floor(i / n), k = [...Array(n).keys()].sort((a, b) => abs(a - (n - 1) / 2) - abs(b - (n - 1) / 2) || a - b)[i % n]
  return { s: from + LINE - row * 7 - (k % 2) * 1.2, x: w.right - w.lw * (Math.floor(k / 2) + .5) + (k % 2 ? -.88 : .88), v: min(24, w.limit * .44704 * .9) }
}

/* ---------- one of the others ---------- */
// A message is already old when it arrives, and the next is a tenth of a second or more away. So each bike is drawn where it must have
// got to by now. When the next message puts it somewhere a little different it glides across, so nobody jumps.
export class Mate {
  constructor(id) { Object.assign(this, { id, slot: null, last: null, es: 0, ex: 0, te: 0, s: 0, x: 0, v: 0, u: 0, lean: 0, push: 0, lying: 0, on: false, side: 0 }) }
  hear(m, t) {
    if (this.last && m.t <= this.last.t) return; const was = this.last || this.slot ? this.guess(t) : null; if (was) { was.s += this.es * exp(-(t - this.te) / .18); was.x += this.ex * exp(-(t - this.te) / .18) }
    this.last = m; const now = this.guess(t); this.es = was && abs(was.s - now.s) < 50 ? was.s - now.s : 0; this.ex = was && this.es ? was.x - now.x : 0; this.te = t
  }
  guess(t) {
    const m = this.last; if (!m) { const g = this.slot; return { s: g.s + g.v * t, x: g.x, v: g.v, u: 0, lean: 0, push: 0, flags: 0 } } const dt = clamp(t - m.t, -.3, 4), k = min(max(dt, 0), .7), a = m.v < 1 && m.push < 0 ? 0 : m.push
    const v = max(0, m.v + a * k); return { s: m.s + m.v * dt + (dt > 0 ? a * k * (dt - k / 2) : 0), x: m.x + m.u * .5 * (1 - exp(-max(dt, 0) / .5)), v, u: m.u * exp(-max(dt, 0) / .5), lean: m.lean, push: m.push, flags: m.flags }
  }
  move(t, dt) {
    const m = this.last; this.on = !!(m || this.slot) && (t < 0 ? !!this.slot : m ? !(m.flags & AWAY) && (m.v < .6 || t - m.t < 5) : t < 4); if (!this.on) return
    const g = t < 0 && this.slot ? { ...this.slot, s: this.slot.s + this.slot.v * t, u: 0, lean: 0, push: 0, flags: 0 } : this.guess(t), e = exp(-(t - this.te) / .18); this.s = g.s + this.es * e; this.x = g.x + this.ex * e; this.v = g.v; this.u = g.u; this.push = g.push; this.brake = !!(g.flags & BRAKE); this.done = !!(g.flags & DONE)
    this.lying = clamp(this.lying + (g.flags & DOWN ? dt * 4 : -dt * 20), 0, 1); const lean = mix(g.lean, (g.lean < 0 ? -1 : 1) * 1.42, this.lying); this.lean += (lean - this.lean) * min(1, dt * 11)
  }
}

/* ---------- a lighter bike for the distance ---------- */
// A bike and its rider are forty thousand triangles in fourteen pieces. From thirty metres off, one piece with a fifth of that looks the same:
// everything within a few centimetres is gathered into one point, and the triangles that come to nothing are left out.
export function squeeze(models, bike, cell = .052) {
  const list = dress(Film.prototype.riding.call({ at: 0 }, { s: 0, x: 0, u: 0, v: 30, lean: 0 }), { bike, at: 0, s: 0, v: 30 }), cells = new Map(), points = new Map(), all = [], tris = []
  for (const b of list) {
    const M = models[b.name]; if (!M?.raw) continue; const n = M.raw.byteLength / 20, i16 = new Int16Array(M.raw), u16 = new Uint16Array(M.raw), i8 = new Int8Array(M.raw), u8 = new Uint8Array(M.raw), A = b.at, ids = new Int32Array(n)
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map(k => i16[i * 10 + k] / 32767 * M.sz[k] + M.lo[k]), q = [0, 1, 2].map(k => i8[i * 20 + 8 + k] / 127), x = A[0] * p[0] + A[4] * p[1] + A[8] * p[2] + A[12], y = A[1] * p[0] + A[5] * p[1] + A[9] * p[2] + A[13], z = A[2] * p[0] + A[6] * p[1] + A[10] * p[2] + A[14], N = [0, 1, 2].map(k => A[k] * q[0] + A[4 + k] * q[1] + A[8 + k] * q[2])
      const c = (Math.floor(x / cell) + 64) + 128 * (Math.floor(y / cell) + 8) + 16384 * (Math.floor(z / cell) + 64); let C = cells.get(c); if (!C) cells.set(c, C = { x: 0, y: 0, z: 0, n: 0 }); C.x += x; C.y += y; C.z += z; C.n++
      const o = i * 20 + 16, key = c * 65536 + ((u16[i * 10 + 6] >> 11) << 11 | (u16[i * 10 + 7] >> 11) << 6 | (N[0] > 0) << 5 | (N[1] > 0) << 4 | (N[2] > 0) << 3 | (u8[o + 1] * 5 + u8[o + 2] * 3 + u8[o + 3]) & 7); let P = points.get(key); if (!P) { points.set(key, P = { i: all.length, C, N: [0, 0, 0], uv: [u16[i * 10 + 6], u16[i * 10 + 7]], d: [0, u8[o + 1], u8[o + 2], u8[o + 3]], m: 0 }); all.push(P) }
      for (let k = 0; k < 3; k++) P.N[k] += N[k]; P.d[0] += u8[o]; P.m++; ids[i] = P.i
    }
    const end = M.solid || M.index.length; for (let i = 0; i < end; i += 3) { const [a, b_, c] = [ids[M.index[i]], ids[M.index[i + 1]], ids[M.index[i + 2]]], [p, q, r] = [all[a].C, all[b_].C, all[c].C]; if (p !== q && q !== r && p !== r) tris.push(a, b_, c) }
  }
  if (!tris.length) return null; const at = P => [P.C.x / P.C.n, P.C.y / P.C.n, P.C.z / P.C.n], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of all) at(P).forEach((v, k) => { lo[k] = min(lo[k], v); hi[k] = max(hi[k], v) })
  const sz = hi.map((v, k) => v - lo[k]), raw = new ArrayBuffer(all.length * 20), i16 = new Int16Array(raw), u16 = new Uint16Array(raw), i8 = new Int8Array(raw), u8 = new Uint8Array(raw)
  all.forEach((P, i) => { const p = at(P), l = Math.hypot(...P.N) || 1; for (let k = 0; k < 3; k++) { i16[i * 10 + k] = Math.round((p[k] - lo[k]) / sz[k] * 32767); i8[i * 20 + 8 + k] = Math.round(P.N[k] / l * 127) } u16[i * 10 + 6] = P.uv[0]; u16[i * 10 + 7] = P.uv[1]; u8[i * 20 + 16] = Math.round(P.d[0] / P.m); u8.set(P.d.slice(1), i * 20 + 17) }); return { raw, index: all.length > 65535 ? new Uint32Array(tris) : new Uint16Array(tris), lo, sz }
}

/* ---------- all of them ---------- */
const NEAR = 26, MOST = 5, FAR = 640, DRAWN = 40, DOTS = 12, TAGS = 6 // how near a bike has to be to be drawn in full, how many can be at once, how far off they can be seen, how many are drawn at all, how many have a dot over them, and how many a name
export const named = r => r.plate && !check(r.plate).say ? face(r.plate).text : `Rider ${r.id}` // somebody with no plate is Rider 2
export class Pack {
  // box: the piece of the page the plates float in. on: { pass, horn }, for the sounds of the others.
  constructor(engine, box, on = {}) { Object.assign(this, { engine, box, on, mates: new Map(), me: 0, near: 1e9, own: null }) }
  clear() { for (const m of this.mates.values()) this.drop(m); this.mates.clear(); this.near = 1e9; this.own = null }
  drop(m) { if (m.tex) G.gl.deleteTexture(m.tex.tex); m.tex = null; m.tag?.remove(); m.tag = null }
  // Who is who, from what the lobby last said.
  know(state) {
    this.me = state.you; const seen = new Set(); for (const r of state.riders) {
      if (r.id === state.you) continue; seen.add(r.id); let m = this.mates.get(r.id); if (m && m.at !== r.at) { this.drop(m); m = null } if (!m) this.mates.set(r.id, m = new Mate(r.id)); const good = r.plate && !check(r.plate).say ? r.plate : null
      if (m.at !== r.at || m.plate !== good || m.coat !== r.coat) this.drop(m); Object.assign(m, { at: r.at, plate: good, coat: PAINTS[r.coat] ? r.coat : 'black', bike: r.bike === 'super' ? 'super' : 'sport', name: named(r), here: r.on })
    }
    for (const [id, m] of this.mates) if (!seen.has(id)) { this.drop(m); this.mates.delete(id) }
  }
  // A new ride: nothing heard before counts, and then everyone goes to their place on the grid.
  forget() { this.own = null; this.seen = []; for (const m of this.mates.values()) Object.assign(m, { last: null, slot: null, es: 0, ex: 0, te: 0, lying: 0, lean: 0, side: 0, in: false, on: false, done: false, away: null, until: 0 }) }
  line(ride, road, from) { for (const m of this.mates.values()) { const i = ride.who.findIndex(q => q.id === m.id), q = ride.who[i]; m.slot = q && !q.late ? slot(road, from, i) : null; m.in = !!q && !q.out } }
  hear(buffer, t) { for (const q of read(buffer)) { if (q.id === this.me) { this.own = q; continue } const m = this.mates.get(q.id); if (!m) continue; m.hear(q, t); if (q.flags & HORN && t - (m.honked || -9) > .6) { m.honked = t; this.on.horn?.(m) } } }
  // Moves everybody on to time t, and notices who goes past whom.
  move(t, dt, me) {
    this.near = 1e9; for (const m of this.mates.values()) {
      if (!m.in) { m.on = false; continue } m.move(t, dt); if (!m.on) continue; const d = m.s - me.s; this.near = min(this.near, abs(d)); const side = abs(d) < 1.5 ? m.side : sign(d); if (m.side && side !== m.side && abs(m.x - me.x) < 9 && t > 1) this.on.pass?.(m, sign(m.x - me.x) || 1, abs(m.v - me.v)); m.side = side
    }
  }
  // In the lobby they ride along beside you, the way they will on the road.
  parade(t, me, road, side) { let i = 0; const w = road.at(me.s, {}), at = [[-2.5, 2.3], [-.3, 6.6], [2.6, 4.4], [-3.4, 9.4], [2.4, 11.5], [-.8, 15], [-3.6, 19], [2.8, 21], [0, 26], [-3.2, 31]].map(p => [p[0] * side, p[1]]); for (const m of this.mates.values()) { const p = at[i]; m.on = !!p && m.here; if (!m.on) continue; i++; const x = me.x + p[0]; Object.assign(m, { s: me.s + p[1] + Math.sin(t * .5 + m.id) * .5, x: clamp(x, w.left + .7, w.right - .6) + Math.sin(t * .7 + m.id * 2) * .12, v: me.v, u: 0, lean: me.lean + Math.sin(t * .7 + m.id * 2 + 1.2) * .012, push: 0, lying: 0, brake: false }) } }

  // Puts them in the picture. `me` is given when it is seen from the saddle, so that a bike in the very same place doesn't fill the screen.
  show(st, me) {
    const E = this.engine; if (!E.dressed) return; if (!E.models.mate_sport) this.ready(); const bodies = st.bodies ||= [], dark = st.dark ||= [], list = this.seen = []; for (const m of this.mates.values()) { const d = m.s - st.s; if (m.on && d > -60 && d < FAR && !(me && abs(m.s - me.s) < 2 && abs(m.x - me.x) < .7)) list.push(m); m.d = d }
    list.sort((a, b) => abs(a.d) - abs(b.d)); list.length = min(list.length, DRAWN); let full = 0; for (const m of list) {
      const far = !E.models['mate_' + m.bike] ? false : abs(m.d) > NEAR || full >= MOST, o = { bike: m.bike, at: m.s, s: st.s, v: st.v, rider: !far }, how = Film.prototype.riding.call({ at: m.s }, m), paint = PAINTS[m.coat].coat || PAINT[m.bike]; how.brake = m.brake; if (!far) full++
      m.tex ||= G.texture(picture(m.plate || '', { bike: true, width: 256 }), { srgb: true, aniso: 4 }); const all = far ? [{ name: 'mate_' + m.bike, at: stand(how, o), on: 8 | (m.brake ? 1 : 0), rel: st.v - m.v }] : dress(how, o); for (const b of all) { b.paint = paint; b.own = m.tex; bodies.push(b) }
      if (far) dark.push({ x: m.x, d: m.d, turn: 0, w: .22, l: 1, k: .72 }); else dark.push(...o.dark)
    }
  }
  // A dot in their own colour over each of them, so that they stand out from the traffic, and who it is for a few seconds when they come close.
  // Called once the picture has been drawn. hide: not just now. all: everybody's name, all the time. top: keep them below this, where something else is.
  tags(st, { hide = false, all = false, top = 0, me = null, now = 0 } = {}) {
    const E = this.engine, W = innerWidth, H = innerHeight, taken = []; let n = hide ? 99 : 0; for (const m of this.mates.values()) m.up = false
    if (this.seen && E.VP) for (const m of this.seen) {
      if (me) { const d = abs(m.s - me.s); if (d > 90) m.away = true; else if (d < 50 && m.away !== false) { m.away = false; m.until = now + 3.5 } } if (n >= DOTS || m.d < 1.5) continue
      const p = E.where(m.x, 1.62 + min(m.d, 300) * .005, m.d), q = E.seen(p), x = (q[0] * .5 + .5) * W, y = (.5 - q[1] * .5) * H; if (!(x > -30 && x < W + 30 && y > top + 26 && y < H)) continue
      const k = clamp(1.02 - m.d / 420, .56, 1), w = 40 * k, h = 15 * k; let named_ = all || now < m.until; if (named_ && (taken.length >= TAGS || taken.some(r => abs(r[0] - x) < r[2] + w && abs(r[1] - y) < r[3] + h))) named_ = false; if (named_) taken.push([x, y, w, h]); else if (m.d < 13) continue // this near, the bike itself says who it is
      n++; m.up = true; if (!m.tag) { m.tag = document.createElement('span'); m.tag.className = 'tag'; m.tag.style.setProperty('--coat', PAINTS[m.coat].css); const who = document.createElement('b'); who.append(m.plate ? plate(m.plate, { small: true }) : m.name); m.tag.append(document.createElement('i'), who); this.box.append(m.tag) }
      if (m.tag.named !== named_) m.tag.classList.toggle('named', m.tag.named = named_); m.tag.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%) scale(${k.toFixed(3)})`; m.tag.style.opacity = (clamp((m.d - 1.5) / 3, 0, 1) * clamp((FAR - m.d) / 90, 0, 1)).toFixed(2)
    }
    for (const m of this.mates.values()) if (!m.up && m.tag) m.tag.style.opacity = 0
  }
  // The light bikes are made once, when they are first wanted.
  ready() { const E = this.engine, M = E.models; if (!E.dressed) return false; for (const b of ['sport', 'super']) if (!M['mate_' + b]) { const q = squeeze(M, b); if (!q) return false; const gl = G.gl, buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, q.raw, gl.STATIC_DRAW); M['mate_' + b] = { parts: [{ loc: 0, size: 3, type: gl.SHORT, norm: true, buffer, stride: 20, offset: 0 }, { loc: 1, size: 3, type: gl.BYTE, norm: true, buffer, stride: 20, offset: 8 }, { loc: 2, size: 2, type: gl.UNSIGNED_SHORT, norm: true, buffer, stride: 20, offset: 12 }, { loc: 3, size: 4, type: gl.UNSIGNED_BYTE, norm: true, buffer, stride: 20, offset: 16 }], index: q.index, lo: q.lo, sz: q.sz } } return true }
}

// Who is winning: those who have finished, quickest first, then whoever is furthest along, then anyone who has stopped.
export function order(who, places) { return who.map(q => ({ ...q, s: places(q.id) })).sort((a, b) => (a.out && !a.end) - (b.out && !b.end) || !a.end - !b.end || (a.end && b.end ? a.end - b.end : b.s - a.s)) }
