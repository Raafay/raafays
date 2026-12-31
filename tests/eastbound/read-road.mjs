// Reads a real road file for testing in node: just the parts the traffic needs. The game has its own fuller reader, road.js.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'
const T = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, i32: Int32Array, u32: Uint32Array }, STEP = 16, RIGHT = 5.475, clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const FOLDER = process.env.ROADS || decodeURIComponent(new URL('../../single-player/eastbound/roads/', import.meta.url).pathname)
export function readRoad(id, folder = FOLDER) {
  const raw = gunzipSync(readFileSync(`${folder}${id}.road`)), n = raw.readUInt32LE(0), head = JSON.parse(raw.subarray(4, 4 + n).toString('utf8')), body = raw.subarray(4 + n)
  const file = k => { const a = head.arrays[k]; if (!a) return null; const bytes = body.subarray(a.at, a.at + a.len * T[a.t].BYTES_PER_ELEMENT), v = new T[a.t](bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); return Float32Array.from(v, q => q * (a.k ?? 1)) }
  const C = {}; for (const k of ['n', 'sh', 'gap', 'n2', 'sh2', 'div', 'lim', 'fl', 'slx', 'slw', 'slh', 'slk', 'fm', 'tl', 'dx', 'dn']) C[k] = file(k)
  const P = C.n.length, last = P - 1, loop = id === 'm25', real = i => loop ? ((i % last) + last) % last : clamp(i, 0, last)
  // how sharply it bends, and so the quickest a bike could go
  const turn = new Float32Array(P); for (let i = 1; i < P; i++) turn[i] = Math.atan2(C.dx[i], C.dn[i]); turn[0] = turn[1]
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), K = new Float32Array(P); for (let i = 1; i < P - 1; i++) K[i] = wrap(turn[i + 1] - turn[i]) / STEP
  const fast = new Float32Array(P); for (let i = 0; i < P; i++) fast[i] = Math.min(140, Math.sqrt(10.2 / Math.max(Math.abs(K[i]), Math.abs(K[Math.max(0, i - 1)]), Math.abs(K[Math.min(P - 1, i + 1)]), 1e-5))); for (let i = P - 2; i >= 0; i--) fast[i] = Math.min(fast[i], Math.sqrt(fast[i + 1] ** 2 + 2 * 6.5 * STEP))
  return {
    ...head, C, K, progress: s => clamp(s / head.length, 0, 1), between: (a, b) => head.things.filter(t => t.s >= a && t.s < b),
    quickest(s) { const f = s / STEP, i = Math.floor(f); return fast[real(i)] + (fast[real(i + 1)] - fast[real(i)]) * (f - i) },
    at(s, o = {}) {
      const f = s / STEP, k = Math.floor(f), t = f - k, i = real(k), i1 = real(k + 1), v = a => a[i] + (a[i1] - a[i]) * t, j = t < .5 ? i : i1, fl = C.fl[j], n = v(C.n), lw = head.lw, left = RIGHT - n * lw, shoulder = v(C.sh); let slip = null
      if (C.slk[j]) { const a = C.slk[i] ? i : j, b = C.slk[i1] ? i1 : j, w = C.slw[a] + (C.slw[b] - C.slw[a]) * t, off = C.slx[a] + (C.slx[b] - C.slx[a]) * t; slip = { kind: C.slk[j] === 1 ? 'off' : 'on', x: left - off, w, h: C.slh[a] + (C.slh[b] - C.slh[a]) * t, joined: off < w * .5 + .9 } }
      return Object.assign(o, { n, lanes: Math.max(1, Math.floor(n + .12)), lw, right: RIGHT, left, shoulder, outer: slip && slip.joined ? Math.min(left - shoulder, slip.x - slip.w / 2) : left - shoulder, gap: v(C.gap), n2: v(C.n2), shoulder2: v(C.sh2), limit: C.lim[j], lit: fl & 1 ? 1 : 0, tunnel: fl & 2 ? 1 : 0, bridge: fl & 4 ? 1 : 0, round: fl & 32 ? 1 : 0, town: fl & 64 ? 1 : 0, divider: C.div[j], slip, built: v(C.tl) / 255, moor: v(C.fm) / 255 })
    }
  }
}
