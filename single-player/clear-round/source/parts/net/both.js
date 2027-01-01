// What the phone and the server both have to agree on: ride codes, the friendly calls, names, the week, what is possible on a course,
// and how a horse's movement is packed up to send. Nothing in here touches the page or the network.
import { ROUND, NEXT_FENCE, Card } from '../../src/rules.js'

export const VERSION = 4                       // goes up when an old phone and a new server could no longer talk to each other
export const OLDEST = 2                        // phones with a page from before the games can still ride along. They are only left out of the games
export const LETTERS = 'CDFGHJKMNPQRTWXY34679' // no vowels, so a code never spells anything, and nothing that looks like something else
export const CODE = /^[CDFGHJKMNPQRTWXY34679]{5}$/
export const words = v => typeof v === 'string' ? v : '' // what comes from a phone could be anything
export const cleanCode = text => words(text).toUpperCase().replace(/[^A-Z0-9]/g, '')
export const MOST = 40                         // riders in one ride
export const CALLS = ['Follow me', 'Wait for me', 'Nice jump', 'Race you', 'Well done', 'Oops', 'Wave']
export const WAVE = CALLS.length - 1

/* ---------- games ---------- */
// What everybody in a ride can play. Times are in thousandths of a second and distances in metres.
//   ready: from the start until it's on, which in hide and seek is the time there is to hide    lasts: how long it's on for
//   reach: how near is near enough to catch somebody    held: how long the one who has been caught waits before chasing    safe: how long whoever caught them can't be caught back
export const GAMES = {
  tag: { ready: 6000, lasts: 120000, reach: 3.3, held: 2500, safe: 4500 },
  hide: { ready: 25000, lasts: 180000, reach: 9 }
}
export const chasers = n => Math.max(1, Math.round(n / 9)) // how many start by chasing, or looking, when `n` are playing: one, and more in a crowd
// In hide and seek a hidden horse neighs now and then, and its balloon goes up for a moment. These are the moments, in seconds since the looking began.
export const NEIGHS = [35, 60, 80, 100, 115, 130, 142, 154, 164, 172]

/* ---------- names ---------- */
// A horse's show name: 2 to 20 letters, numbers, spaces, apostrophes and hyphens. Gives back { name, key } or { say: what is wrong }.
// `key` is the name with everything that can look the same taken out, so nobody can claim "Midnight Expre55" next to "Midnight Express".
const SAME = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', l: 'i', '\u0131': 'i', '\u0142': 'i', '\u00f8': 'o', '\u0111': 'd', '\u00f0': 'd', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u00fe': 'th' }
export const flat = text => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
export function checkName(text) {
  const name = words(text).normalize('NFC').replace(/[\u2018\u2019\u02bc\u0060\u00b4]/g, "'").replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim(), n = [...name].length
  if (n < 2) return { say: 'Use at least 2 letters.' }
  if (n > 20) return { say: 'Use 20 letters or fewer.' }
  if (!/^[\p{Script=Latin}\p{M}0-9 '-]+$/u.test(name) || !/\p{Script=Latin}/u.test(name)) return { say: 'Use letters and numbers.' }
  if ((name.match(/[0-9]/g) || []).length > 4) return { say: 'Use 4 numbers or fewer.' } // so nobody can give out a phone number
  if (/\p{M}{2}/u.test(name) || /([^\p{L}0-9])\1/u.test(name) || /^-|-$/.test(name)) return { say: 'Use letters and numbers.' }
  const key = [...flat(name)].map(c => SAME[c] ?? c).join('').replace(/[^a-z]/g, '').replace(/rn/g, 'm').replace(/vv/g, 'w')
  return key.length < 2 ? { say: 'Use at least 2 letters.' } : { name, key }
}

/* ---------- the week ---------- */
// Everyone's ranking ride is over the same courses for a week, which changes at midnight in Britain on Sunday night.
const DAY = 864e5, WEEK = 7 * DAY
const lastSunday = (year, month) => { const d = new Date(Date.UTC(year, month + 1, 0)); return Date.UTC(year, month + 1, 0) - d.getUTCDay() * DAY + 3600e3 } // at one in the morning, when the clocks change
export const summer = t => { const y = new Date(t).getUTCFullYear(); return t >= lastSunday(y, 2) && t < lastSunday(y, 9) ? 3600e3 : 0 }
export const weekOf = t => Math.floor((t + summer(t) - 4 * DAY) / WEEK)  // weeks since Monday 5 January 1970. It is also the seed
export function weekStarts(n) { const t = n * WEEK + 4 * DAY; return t - summer(t) }

/* ---------- what is possible ---------- */
// The shortest time each part of a round could take, in thousandths of a second. Worked out once for each course and kept, because
// laying out a course takes far longer than checking a ride. to: the first fence to the tenth, joker: the joker instead of the tenth.
const TOP = 9 // metres a second. Nobody goes faster than this on a course
export function par(c) {
  const quick = (a, b, spare) => Math.max(300, Math.round((Math.hypot(a.x - b.x, a.z - b.z) - spare) / TOP * 1000)), f = c.fences // `spare`: fences are wide and deep, so a line can be a bit shorter than middle to middle
  return { to: f.map((v, i) => quick(v, i ? f[i - 1] : c.start, i ? 4 : 3)), joker: quick(c.joker, f[8], 4), end: 200, whole: Math.round(c.length / TOP * 800), allowed: c.allowed }
}
// The par for the quickest course there could be, whatever the seed: fences nine metres apart, and 250 metres round.
export const ANY = { to: [330, ...Array(9).fill(550)], joker: 550, end: 200, whole: 24000, allowed: 0 }

// One rider's ride as the server keeps it: the card, and enough about the round so far to say whether the next thing could have happened.
export class Sheet {
  constructor(log = []) { this.card = new Card(); this.line = 0; this.ms = 0; this.after = ''; for (const e of log) this.put(...e) } // line: fences since the start of the round. ms: time since then. after: the last thing that happened
  // `p` is the par for this round. `tight` holds them to 45 seconds between fences.
  fits(what, t, p, tight) {
    if (this.card.out || !Number.isInteger(t) || t < 0 || typeof what !== 'string' || !/^[cdjkreftq]$/.test(what)) return false; const { line } = this, jump = 'cdjk'.includes(what), end = 'ftq'.includes(what)
    if (end) return true; if ((what === 'e') !== (line === ROUND) || ('jk'.includes(what) && line !== ROUND - 1) || (tight && t > NEXT_FENCE + 3000)) return false
    let least = what === 'e' ? p.end : what === 'r' ? 200 : 'jk'.includes(what) ? p.joker : p.to[line]; if (jump && this.after === 'r') least = Math.min(least, 1500) // it has already come most of the way
    return t >= least && (what !== 'e' || this.ms + t >= p.whole)
  }
  put(what, t, over = 0) { this.card.add(what, t, over); this.ms += t; if (what === 'e') this.line = this.ms = 0; else if ('cdjk'.includes(what)) this.line++; this.after = what }
}
// Whole seconds over the time allowed, a point for each one started. Worked out by the server, but the phone's own answer is taken if a hundredth of a second would make the difference.
export const late = (ms, allowed) => Math.max(0, Math.ceil(ms / 1000 - allowed / 1000))
export const overTime = (ms, allowed, said = 0) => said === late(ms - 12, allowed) || said === late(ms + 12, allowed) ? said : late(ms, allowed)
// Goes through a whole ride from its list. `pars(round)` gives the par for each round. `any` means the course isn't known, so the phone's word is taken for the
// seconds over the time, as long as they aren't fewer than the longest course there could be would give. Null if it couldn't have happened.
export function judge(log, pars, any = false) {
  const s = new Sheet(); for (const [what, t, over] of log) { const p = pars(s.card.round); if (!p || !s.fits(what, t, p, true)) return null; s.put(what, t, what !== 'e' ? 0 : any ? Math.max(over || 0, late(s.ms + t, 111000)) : overTime(s.ms + t, p.allowed, over)) } s.any = any; return s
}
export { ROUND, Card }

/* ---------- a horse, packed small ---------- */
// One horse at one moment is 27 bytes, or 35 while it is in the air. The clock is the sender's own, in thousandths of a second, and goes
// round every 65 seconds. The numbers are whole steps of the sizes below, so nothing silly like "not a number" can be sent at all.
//   0 which way it leads, and what else is going on    1 time    3 x and 7 z, millimetres    11 y, centimetres    13 heading, a turn is 65536    15 speed, mm a second
//   17 turning, 1/4000 radian a second    19 gait, sixtieths    20 stride, 1/256    21 strides a second, hundredths    22 collected, hundredths    23 refusing, 24 falling, 250ths
//   25 how soon it takes off, 1/500 s    26 where the rider looks, 1/50 radian    27 since take-off, 29 time in the air, thousandths    31 rise, cm    32 tuck, 33 scope    34 lazy legs
export const SIZE = 27, JUMPING = 35
// In the air on wings (WINGS) the same bytes mean other things: 11 y is counted in 2 cm, 20 and 21 are the wings' stroke and how many a second, 22 how fast it climbs, in quarters of a metre
// a second, 26 how hard the wings beat. A page from before the flying draws a horse on the ground below. TRICK: breathing fire, or scattering stars. What somebody is riding is the last letter of their look.
const LEAD = 1, AIR = 2, PAT = 4, WAVED = 8, MOVED = 16, WINGS = 32, TRICK = 64, NONE = 255, TURN = Math.PI * 2, TRAIL = [null, 'fore', 'hind']
const byte = v => Math.max(0, Math.min(250, Math.round(v * 250) || 0)), int = (v, by, top) => Math.max(-top, Math.min(top, Math.round(v * by) || 0))

// `s` is what the riding code keeps (see MOVE.md), `t` the time, `rate` strides a second, `moved` true if it was picked up and put somewhere else.
export function packHorse(d, s, t, rate, moved) {
  const fly = s.fly > .3, air = fly ? null : s.air
  d.setUint8(0, (fly ? WINGS : 0) | (s.trick ? TRICK : 0) | (s.lead > 0 ? LEAD : 0) | (air ? AIR : 0) | (s.pat > .05 ? PAT : 0) | (s.wave > .05 ? WAVED : 0) | (moved ? MOVED : 0)); d.setUint16(1, Math.round(t) & 65535, true)
  d.setInt32(3, int(s.x, 1000, 1e7), true); d.setInt32(7, int(s.z, 1000, 1e7), true); d.setInt16(11, int(s.y, fly ? 50 : 100, 32767), true); d.setUint16(13, Math.round(s.heading / TURN * 65536) & 65535, true)
  d.setInt16(15, int(s.speed, 1000, 32767), true); d.setInt16(17, int(s.turn, 4000, 32767), true); d.setUint8(19, int(Math.max(0, s.gait), 60, 240)); d.setUint8(20, Math.floor(((fly ? s.beat : s.phase) % 1 + 1) % 1 * 256) & 255); d.setUint8(21, int(Math.max(0, rate), 100, 255))
  d.setInt8(22, fly ? int(s.vy, 4, 127) : int(s.collect, 100, 100)); d.setUint8(23, byte(fly ? 0 : s.refuse || 0)); d.setUint8(24, byte(fly ? 0 : s.fall || 0)); d.setUint8(25, fly || s.near == null ? NONE : byte(Math.min(1, s.near * 2))); d.setInt8(26, int(fly ? s.work : s.look?.yaw || 0, 50, 127))
  if (!air) return SIZE
  d.setUint16(27, int(Math.max(0, air.t), 1000, 65535), true); d.setUint16(29, int(air.dur, 1000, 65535), true); d.setUint8(31, int(Math.max(0, air.rise), 100, 255)); d.setUint8(32, byte(air.tuck ?? 1)); d.setUint8(33, byte(air.scope ?? 0)); d.setUint8(34, Math.max(0, TRAIL.indexOf(s.trail))); return JUMPING
}
export function unpackHorse(d, at, o) {
  const f = d.getUint8(at); o.lead = f & LEAD ? 1 : -1; o.pat = f & PAT ? 1 : 0; o.wave = f & WAVED ? 1 : 0; o.moved = !!(f & MOVED); o.fly = f & WINGS ? 1 : 0; o.trick = !!(f & TRICK); o.t = d.getUint16(at + 1, true)
  o.x = d.getInt32(at + 3, true) / 1000; o.z = d.getInt32(at + 7, true) / 1000; o.y = d.getInt16(at + 11, true) / (o.fly ? 50 : 100); o.heading = d.getUint16(at + 13, true) / 65536 * TURN
  o.speed = d.getInt16(at + 15, true) / 1000; o.turn = d.getInt16(at + 17, true) / 4000; o.gait = d.getUint8(at + 19) / 60; o.phase = d.getUint8(at + 20) / 256; o.rate = d.getUint8(at + 21) / 100
  o.collect = d.getInt8(at + 22) / 100; o.refuse = d.getUint8(at + 23) / 250; o.fall = d.getUint8(at + 24) / 250; const n = d.getUint8(at + 25); o.near = n === NONE ? null : n / 500; o.yaw = d.getInt8(at + 26) / 50; o.vy = o.work = 0; if (o.fly) { o.vy = o.collect * 25; o.work = o.yaw; o.collect = o.yaw = 0 }
  o.jump = !!(f & AIR); if (!o.jump) return at + SIZE
  o.airT = d.getUint16(at + 27, true) / 1000; o.dur = d.getUint16(at + 29, true) / 1000; o.rise = d.getUint8(at + 31) / 100; o.tuck = d.getUint8(at + 32) / 250; o.scope = d.getUint8(at + 33) / 250; o.trail = TRAIL[d.getUint8(at + 34)] || null; return at + JUMPING
}
export const sizeAt = (d, at) => d.getUint8(at) & AIR ? JUMPING : SIZE
// The server's check on what a phone sends: the right length, on the map, and going at a speed a horse can go.
const EDGE = 2300 * 1000
export function sound(d) {
  if (!d.byteLength || d.getUint8(0) > 127 || d.byteLength !== sizeAt(d, 0)) return false
  const v = d.getInt16(15, true); if (Math.abs(d.getInt32(3, true)) > EDGE || Math.abs(d.getInt32(7, true)) > EDGE || v > (d.getUint8(0) & WINGS ? 32500 : 16000) || v < -4000 || (d.getUint8(0) & (WINGS | AIR)) === (WINGS | AIR) || Math.abs(d.getInt16(17, true)) > 20000) return false
  return d.byteLength === SIZE || (d.getUint16(29, true) >= 150 && d.getUint16(29, true) <= 2500 && d.getUint16(27, true) <= 2500 && d.getUint8(34) < 3)
}
export const still = w => w[15] === 0 && w[16] === 0 // a message from a horse that is standing

/* ---------- carrying on ---------- */
// Where a horse will be `dt` seconds after a message if it keeps doing what it was doing: the same curve, the same stride. The phone that
// sends uses this to tell when the others' picture of it has gone wrong, and only then sends again, so a steady canter costs very little.
export function carry(a, dt, o) {
  const { speed: v, turn: w, heading: h } = a, k = h + w * dt // (in the air it goes on climbing, too)
  if (Math.abs(w) < 1e-3) { o.x = a.x + Math.sin(h) * v * dt; o.z = a.z + Math.cos(h) * v * dt } else { o.x = a.x + v / w * (Math.cos(h) - Math.cos(k)); o.z = a.z + v / w * (Math.sin(k) - Math.sin(h)) }
  o.y = a.y + (a.fly ? a.vy * dt : 0); o.heading = k; o.phase = a.phase + a.rate * dt; return o
}
export const angle = a => a - TURN * Math.round(a / TURN) // to between minus half a turn and half a turn

/* ---------- where the server is ---------- */
// ?server=http://127.0.0.1:8370 works on a developer's own machine only.
const local = globalThis.location && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
export const server = () => globalThis.CLEAR_ROUND_SERVER ?? ((local && new URLSearchParams(location.search).get('server')) || 'https://raafays-clear-round.hasamzcars.workers.dev')
