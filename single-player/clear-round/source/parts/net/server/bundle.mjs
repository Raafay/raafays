// parts/net/server/worker.js
import { DurableObject } from "cloudflare:workers";

// src/rules.js
var ROUND = 10;
var worth = (n) => n;
var JOKER = 2;
var REFUSAL = 4;
var REFUSALS_OUT = 2;
var NEXT_FENCE = 45e3;
var DOWNS_OUT = 3;
var PACE = { min: 325, max: 400 };
var TALLEST = 1.7;
var WIDEST = 2;
var WIDEST_TRIPLE = 2.2;
var WIDEST_WATER = 4;
var WIDEST_LIVERPOOL = 2;
var PER_FENCE = 60;
var ENDS = { f: "fall", t: "time", q: "retired" };
var Card = class {
  // one rider's score sheet
  constructor() {
    this.points = 0;
    this.fence = 1;
    this.round = 1;
    this.refusals = 0;
    this.inRow = 0;
    this.clear = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.downs = 0;
    this.jokers = 0;
    this.ms = 0;
    this.out = "";
    this.log = [];
  }
  // Adds something that happened. `ms` is the time since the last thing did; `over` is whole seconds over the time allowed, for `e` only.
  // Gives back how the points changed.
  add(what, ms, over = 0) {
    if (this.out) return 0;
    ms = Math.max(0, Math.round(ms));
    this.ms += ms;
    this.log.push(what === "e" ? [what, ms, over] : [what, ms]);
    const had = this.points, n = this.fence, double = worth(n) * JOKER;
    const jumped = (up) => {
      if (up) {
        this.clear++;
        this.streak++;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        this.inRow = 0;
      } else {
        this.downs++;
        this.streak = 0;
        if (++this.inRow >= DOWNS_OUT) this.out = "bell";
      }
      this.fence++;
    };
    if (what === "c") {
      this.points += worth(n);
      jumped(true);
    } else if (what === "d") jumped(false);
    else if (what === "j") {
      this.points += double;
      this.jokers++;
      jumped(true);
    } else if (what === "k") {
      this.points -= double;
      jumped(false);
    } else if (what === "r") {
      this.points -= REFUSAL;
      this.streak = 0;
      if (++this.refusals >= REFUSALS_OUT) this.out = "refusals";
    } else if (what === "e") {
      this.points -= over;
      this.round++;
    } else if (ENDS[what]) this.out = ENDS[what];
    if (this.points < 0) this.points = 0;
    return this.points - had;
  }
};
var write = (log) => log.map(([w, ms, over]) => w + ms + (over ? "+" + over : "")).join(" ");
function readLog(text) {
  if (typeof text !== "string" || text.length > 4e4) return null;
  const out = [];
  for (const s of text.split(" ")) {
    const m = /^([cdjkreftq])(\d{1,7})(?:\+(\d{1,4}))?$/.exec(s);
    if (!m || m[3] && m[1] !== "e") return null;
    out.push(m[1] === "e" ? [m[1], +m[2], +(m[3] || 0)] : [m[1], +m[2]]);
  }
  return out;
}

// parts/net/both.js
var VERSION = 4;
var OLDEST = 2;
var LETTERS = "CDFGHJKMNPQRTWXY34679";
var CODE = /^[CDFGHJKMNPQRTWXY34679]{5}$/;
var words = (v) => typeof v === "string" ? v : "";
var cleanCode = (text) => words(text).toUpperCase().replace(/[^A-Z0-9]/g, "");
var MOST = 40;
var CALLS = ["Follow me", "Wait for me", "Nice jump", "Race you", "Well done", "Oops", "Wave"];
var WAVE = CALLS.length - 1;
var GAMES = {
  tag: { ready: 6e3, lasts: 12e4, reach: 3.3, held: 2500, safe: 4500 },
  hide: { ready: 25e3, lasts: 18e4, reach: 9 }
};
var chasers = (n) => Math.max(1, Math.round(n / 9));
var SAME = { 0: "o", 1: "i", 2: "z", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g", l: "i", "\u0131": "i", "\u0142": "i", "\xF8": "o", "\u0111": "d", "\xF0": "d", "\xDF": "ss", "\xE6": "ae", "\u0153": "oe", "\xFE": "th" };
var flat = (text) => text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
function checkName(text) {
  const name = words(text).normalize("NFC").replace(/[\u2018\u2019\u02bc\u0060\u00b4]/g, "'").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim(), n = [...name].length;
  if (n < 2) return { say: "Use at least 2 letters." };
  if (n > 20) return { say: "Use 20 letters or fewer." };
  if (!/^[\p{Script=Latin}\p{M}0-9 '-]+$/u.test(name) || !/\p{Script=Latin}/u.test(name)) return { say: "Use letters and numbers." };
  if ((name.match(/[0-9]/g) || []).length > 4) return { say: "Use 4 numbers or fewer." };
  if (/\p{M}{2}/u.test(name) || /([^\p{L}0-9])\1/u.test(name) || /^-|-$/.test(name)) return { say: "Use letters and numbers." };
  const key = [...flat(name)].map((c) => SAME[c] ?? c).join("").replace(/[^a-z]/g, "").replace(/rn/g, "m").replace(/vv/g, "w");
  return key.length < 2 ? { say: "Use at least 2 letters." } : { name, key };
}
var DAY = 864e5;
var WEEK = 7 * DAY;
var lastSunday = (year, month) => {
  const d = new Date(Date.UTC(year, month + 1, 0));
  return Date.UTC(year, month + 1, 0) - d.getUTCDay() * DAY + 36e5;
};
var summer = (t) => {
  const y = new Date(t).getUTCFullYear();
  return t >= lastSunday(y, 2) && t < lastSunday(y, 9) ? 36e5 : 0;
};
var weekOf = (t) => Math.floor((t + summer(t) - 4 * DAY) / WEEK);
function weekStarts(n) {
  const t = n * WEEK + 4 * DAY;
  return t - summer(t);
}
var TOP = 9;
function par(c) {
  const quick = (a, b, spare2) => Math.max(300, Math.round((Math.hypot(a.x - b.x, a.z - b.z) - spare2) / TOP * 1e3)), f = c.fences;
  return { to: f.map((v, i) => quick(v, i ? f[i - 1] : c.start, i ? 4 : 3)), joker: quick(c.joker, f[8], 4), end: 200, whole: Math.round(c.length / TOP * 800), allowed: c.allowed };
}
var ANY = { to: [330, ...Array(9).fill(550)], joker: 550, end: 200, whole: 24e3, allowed: 0 };
var Sheet = class {
  constructor(log = []) {
    this.card = new Card();
    this.line = 0;
    this.ms = 0;
    this.after = "";
    for (const e of log) this.put(...e);
  }
  // line: fences since the start of the round. ms: time since then. after: the last thing that happened
  // `p` is the par for this round. `tight` holds them to 45 seconds between fences.
  fits(what, t, p, tight) {
    if (this.card.out || !Number.isInteger(t) || t < 0 || typeof what !== "string" || !/^[cdjkreftq]$/.test(what)) return false;
    const { line } = this, jump = "cdjk".includes(what), end = "ftq".includes(what);
    if (end) return true;
    if (what === "e" !== (line === ROUND) || "jk".includes(what) && line !== ROUND - 1 || tight && t > NEXT_FENCE + 3e3) return false;
    let least = what === "e" ? p.end : what === "r" ? 200 : "jk".includes(what) ? p.joker : p.to[line];
    if (jump && this.after === "r") least = Math.min(least, 1500);
    return t >= least && (what !== "e" || this.ms + t >= p.whole);
  }
  put(what, t, over = 0) {
    this.card.add(what, t, over);
    this.ms += t;
    if (what === "e") this.line = this.ms = 0;
    else if ("cdjk".includes(what)) this.line++;
    this.after = what;
  }
};
var late = (ms, allowed) => Math.max(0, Math.ceil(ms / 1e3 - allowed / 1e3));
var overTime = (ms, allowed, said = 0) => said === late(ms - 12, allowed) || said === late(ms + 12, allowed) ? said : late(ms, allowed);
function judge(log, pars, any = false) {
  const s = new Sheet();
  for (const [what, t, over] of log) {
    const p = pars(s.card.round);
    if (!p || !s.fits(what, t, p, true)) return null;
    s.put(what, t, what !== "e" ? 0 : any ? Math.max(over || 0, late(s.ms + t, 111e3)) : overTime(s.ms + t, p.allowed, over));
  }
  s.any = any;
  return s;
}
var SIZE = 27;
var JUMPING = 35;
var LEAD = 1;
var AIR = 2;
var PAT = 4;
var WAVED = 8;
var MOVED = 16;
var WINGS = 32;
var TRICK = 64;
var NONE = 255;
var TURN = Math.PI * 2;
var TRAIL = [null, "fore", "hind"];
function unpackHorse(d, at, o) {
  const f = d.getUint8(at);
  o.lead = f & LEAD ? 1 : -1;
  o.pat = f & PAT ? 1 : 0;
  o.wave = f & WAVED ? 1 : 0;
  o.moved = !!(f & MOVED);
  o.fly = f & WINGS ? 1 : 0;
  o.trick = !!(f & TRICK);
  o.t = d.getUint16(at + 1, true);
  o.x = d.getInt32(at + 3, true) / 1e3;
  o.z = d.getInt32(at + 7, true) / 1e3;
  o.y = d.getInt16(at + 11, true) / (o.fly ? 50 : 100);
  o.heading = d.getUint16(at + 13, true) / 65536 * TURN;
  o.speed = d.getInt16(at + 15, true) / 1e3;
  o.turn = d.getInt16(at + 17, true) / 4e3;
  o.gait = d.getUint8(at + 19) / 60;
  o.phase = d.getUint8(at + 20) / 256;
  o.rate = d.getUint8(at + 21) / 100;
  o.collect = d.getInt8(at + 22) / 100;
  o.refuse = d.getUint8(at + 23) / 250;
  o.fall = d.getUint8(at + 24) / 250;
  const n = d.getUint8(at + 25);
  o.near = n === NONE ? null : n / 500;
  o.yaw = d.getInt8(at + 26) / 50;
  o.vy = o.work = 0;
  if (o.fly) {
    o.vy = o.collect * 25;
    o.work = o.yaw;
    o.collect = o.yaw = 0;
  }
  o.jump = !!(f & AIR);
  if (!o.jump) return at + SIZE;
  o.airT = d.getUint16(at + 27, true) / 1e3;
  o.dur = d.getUint16(at + 29, true) / 1e3;
  o.rise = d.getUint8(at + 31) / 100;
  o.tuck = d.getUint8(at + 32) / 250;
  o.scope = d.getUint8(at + 33) / 250;
  o.trail = TRAIL[d.getUint8(at + 34)] || null;
  return at + JUMPING;
}
var sizeAt = (d, at) => d.getUint8(at) & AIR ? JUMPING : SIZE;
var EDGE = 2300 * 1e3;
function sound(d) {
  if (!d.byteLength || d.getUint8(0) > 127 || d.byteLength !== sizeAt(d, 0)) return false;
  const v = d.getInt16(15, true);
  if (Math.abs(d.getInt32(3, true)) > EDGE || Math.abs(d.getInt32(7, true)) > EDGE || v > (d.getUint8(0) & WINGS ? 32500 : 16e3) || v < -4e3 || (d.getUint8(0) & (WINGS | AIR)) === (WINGS | AIR) || Math.abs(d.getInt16(17, true)) > 2e4) return false;
  return d.byteLength === SIZE || d.getUint16(29, true) >= 150 && d.getUint16(29, true) <= 2500 && d.getUint16(27, true) <= 2500 && d.getUint8(34) < 3;
}
var still = (w) => w[15] === 0 && w[16] === 0;
function carry(a, dt, o) {
  const { speed: v, turn: w, heading: h } = a, k = h + w * dt;
  if (Math.abs(w) < 1e-3) {
    o.x = a.x + Math.sin(h) * v * dt;
    o.z = a.z + Math.cos(h) * v * dt;
  } else {
    o.x = a.x + v / w * (Math.cos(h) - Math.cos(k));
    o.z = a.z + v / w * (Math.sin(k) - Math.sin(h));
  }
  o.y = a.y + (a.fly ? a.vy * dt : 0);
  o.heading = k;
  o.phase = a.phase + a.rate * dt;
  return o;
}
var local = globalThis.location && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

// src/track.js
var TAU = Math.PI * 2;
var mod = (a) => {
  a = (a % TAU + TAU) % TAU;
  return TAU - a < 1e-9 ? 0 : a;
};
function ways(d, a, b) {
  const sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b), out = [];
  let p = 2 + d * d - 2 * cab + 2 * d * (sa - sb);
  if (p >= 0) {
    const t = Math.atan2(cb - ca, d + sa - sb);
    out.push(["LSL", mod(t - a), Math.sqrt(p), mod(b - t)]);
  }
  p = 2 + d * d - 2 * cab + 2 * d * (sb - sa);
  if (p >= 0) {
    const t = Math.atan2(ca - cb, d - sa + sb);
    out.push(["RSR", mod(a - t), Math.sqrt(p), mod(t - b)]);
  }
  p = -2 + d * d + 2 * cab + 2 * d * (sa + sb);
  if (p >= 0) {
    const q = Math.sqrt(p), t = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, q);
    out.push(["LSR", mod(t - a), q, mod(t - mod(b))]);
  }
  p = d * d - 2 + 2 * cab - 2 * d * (sa + sb);
  if (p >= 0) {
    const q = Math.sqrt(p), t = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, q);
    out.push(["RSL", mod(a - t), q, mod(b - t)]);
  }
  return out;
}
function lines(A, B, r) {
  const dz = B.z - A.z, dx = B.x - A.x, d = Math.hypot(dz, dx) / r, th = Math.atan2(dx, dz), a = mod(A.heading - th), b = mod(B.heading - th);
  return ways(d, a, b).map(([k, t, p, q]) => ({ from: A, r, parts: [[k[0], t * r], [k[1], p * r], [k[2], q * r]], len: (t + p + q) * r })).sort((m, n) => m.len - n.len);
}
function along(line, s, out = {}) {
  let { x, z, heading: h } = line.from;
  const { r } = line;
  for (let i = 0; i < 3; i++) {
    const [k, l] = line.parts[i], m = i === 2 ? s : Math.min(s, l);
    if (k === "S") {
      x += Math.sin(h) * m;
      z += Math.cos(h) * m;
    } else {
      const g = k === "L" ? 1 : -1, h2 = h + g * m / r;
      x += g * r * (Math.cos(h) - Math.cos(h2));
      z += g * r * (Math.sin(h2) - Math.sin(h));
      h = h2;
    }
    s -= m;
    if (s <= 1e-9) break;
  }
  out.x = x;
  out.z = z;
  out.heading = h;
  return out;
}
var ahead = (p, m, out = {}) => {
  out.x = p.x + Math.sin(p.heading) * m;
  out.z = p.z + Math.cos(p.heading) * m;
  out.heading = p.heading;
  return out;
};
var wrap = (a) => {
  a = mod(a + Math.PI) - Math.PI;
  return a;
};
function gap(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function mix(...n) {
  let h = 2166136261;
  for (const v of n) {
    h ^= v | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

// src/course.js
var RING = { x: 50, z: 32 };
var POLE = 3.5;
var STRIDE = 3.65;
var HALF = POLE / 2 + 0.75;
var lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
var cm = (v) => Math.round(v * 100) / 100;
var HEIGHTS = [[1, 0.8], [4, 0.92], [10, 1.1], [20, 1.29], [30, 1.43], [40, 1.53], [50, 1.6], [65, 1.65], [90, 1.7]];
function height(n) {
  let i = 1;
  while (i < HEIGHTS.length - 1 && HEIGHTS[i][0] < n) i++;
  const [a, h] = HEIGHTS[i - 1], [b, k] = HEIGHTS[i];
  return lerp(h, k, (n - a) / (b - a));
}
var hard = (n) => Math.min(1, (n - 1) / 55);
var turn = (n) => lerp(9, 6.6, hard(n));
var before = (n) => lerp(9.5, 7, hard(n));
var after = (n) => lerp(6, 4.8, hard(n));
var speed = (round) => Math.min(365, PACE.min + (round - 1) * 12);
function build(n, i, rng, last) {
  const pick2 = [], h = height(n) + (rng() - 0.5) * 0.06, add = (kind2, w, from = 1) => {
    if (n >= from) pick2.push([kind2, kind2 === last ? w * 0.25 : w]);
  };
  if (i === 0) {
    add(n < 4 ? "cross" : "oxer", 3);
    add("brush", 2);
    add("vertical", 1);
  } else if (n < 3) {
    add("vertical", 3);
    add("brush", 2);
    add("cross", 1);
  } else {
    add("vertical", 3);
    add("oxer", 4, 3);
    add("planks", 1.3, 4);
    add("gate", 1.2, 5);
    add("brush", n < 25 ? 1.2 : 0.5);
    add("wall", 1.4, 6);
    add("liverpool", 1.5, 8);
    add("triple", 1.5, 7);
    if (i > 2 && i < 8) add("water", 1.3, 14);
  }
  let t = rng() * pick2.reduce((a, b) => a + b[1], 0), kind = pick2[0][0];
  for (const [k, w] of pick2) if ((t -= w) <= 0) {
    kind = k;
    break;
  }
  const wide = (a, b, top) => Math.min(top, h * lerp(a, b, hard(n)) + (rng() - 0.5) * 0.12);
  let spread = 0, high = h;
  if (kind === "oxer") spread = wide(0.72, 1.2, WIDEST);
  else if (kind === "triple") spread = wide(0.95, 1.38, WIDEST_TRIPLE);
  else if (kind === "liverpool") spread = rng() < 0.5 ? 0 : wide(0.7, 1.1, WIDEST_LIVERPOOL);
  else if (kind === "water") {
    high = 0.45;
    spread = Math.min(WIDEST_WATER, lerp(2.7, 4, hard(n) * 1.3));
  } else if (kind === "cross") high = Math.min(0.75, h);
  return { kind, h: cm(Math.min(high, TALLEST)), spread: cm(spread) };
}
var inside = (p, m) => Math.abs(p.x) <= RING.x - m && Math.abs(p.z) <= RING.z - m;
function ends(f, extra = 0) {
  const c = Math.cos(f.heading), s = Math.sin(f.heading), w = HALF + extra, mx = f.x + s * f.spread / 2, mz = f.z + c * f.spread / 2;
  return [mx + c * w, mz - s * w, mx - c * w, mz + s * w];
}
var spot = {};
function clear(line, fences, edge, room2) {
  for (let s = 0; s <= line.len; s += 1.5) {
    along(line, s, spot);
    if (!inside(spot, edge)) return false;
    for (const f of fences) if (Math.abs(f.x - spot.x) + Math.abs(f.z - spot.z) < 14 && gap(spot.x, spot.z, ...ends(f)) < room2) return false;
  }
  return true;
}
var lands = (f, m) => ahead(f, f.spread + m);
var comes = (f, m) => ahead(f, -m);
function attempt(rng, round) {
  const fences = [], legs = [], first = (round - 1) * ROUND;
  let tries = 0;
  const options = (i) => {
    const n = first + i + 1, prev = fences[i - 1], b = build(n, i, rng, prev?.kind), r = turn(n), A = before(n) + (b.kind === "water" ? 3 : 0), from = i ? lands(prev, after(n - 1)) : null, out = [], side = legs.at(-1)?.bend || 0;
    const near = i > 0 && rng() < lerp(0.34, 0.52, hard(n)) && !(legs.at(-1)?.strides && legs.at(-2)?.strides);
    for (let t = 0; t < 130 && out.length < (i ? 14 : 3); t++) {
      let f, strides = 0;
      if (!i) {
        const long = rng() < 0.7;
        f = { x: (rng() - 0.5) * (long ? 50 : 76), z: (rng() - 0.5) * (long ? 44 : 14), heading: (long ? (rng() < 0.5 ? 1 : -1) * Math.PI / 2 : rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.7 };
      } else if (near && t < 40) {
        strides = 3 + Math.floor(rng() * 4);
        const off = (rng() - 0.5) * (n > 12 ? 0.5 : 0.22), awkward = n > 20 && rng() < 0.5 ? rng() < 0.5 ? -0.32 : 0.32 : 0;
        f = ahead({ ...lands(prev, 0), heading: prev.heading + off / 2 }, (strides + 1 + awkward) * STRIDE);
        f.heading = prev.heading + off;
      } else f = { x: (rng() - 0.5) * 2 * (RING.x - 6), z: (rng() - 0.5) * 2 * (RING.z - 5), heading: rng() * Math.PI * 2 };
      f = { ...f, ...b, n };
      if (!inside(lands(f, 7), 3) || !inside(comes(f, A), 2.6)) continue;
      const e = ends(f, 0.2);
      if (Math.abs(e[0]) > RING.x - 1.2 || Math.abs(e[2]) > RING.x - 1.2 || Math.abs(e[1]) > RING.z - 1.2 || Math.abs(e[3]) > RING.z - 1.2) continue;
      if (fences.some((g) => Math.hypot(g.x - f.x, g.z - f.z) < 9)) continue;
      if (legs.some((l) => {
        for (let s = 0; s <= l.line.len; s += 1.5) {
          along(l.line, s, spot);
          if (gap(spot.x, spot.z, ...e) < 2.7) return true;
        }
        return false;
      }) || fences.some((g) => {
        for (let m = -9; m < 8; m += 1.5) {
          const q = ahead(g, m);
          if (gap(q.x, q.z, ...e) < 2.7) return true;
        }
        return false;
      })) continue;
      const rest = fences.slice(0, -1);
      let line, score = 0;
      if (i && strides) {
        const D = Math.hypot(f.x - lands(prev, 0).x, f.z - lands(prev, 0).z);
        line = lines(lands(prev, 1.5), comes(f, 1.5), 16)[0];
        if (!line || line.len > D + 1.5 || !clear(line, rest, 2, 2.6)) continue;
        score = 3 + rng();
      } else if (i) {
        line = lines(from, comes(f, A), r).find((l) => l.len < 60 && clear(l, rest, 2.4, 2.7) && clear(l, [prev], 2.4, 2.2));
        if (!line) continue;
        const whole = line.len + A + after(n - 1), bend = wrap(f.heading - prev.heading), swing = line.parts.reduce((a, [k, l]) => a + (k === "S" ? 0 : l / r), 0);
        if (swing > 4.1) continue;
        score = 2 - Math.abs(whole - lerp(41, 35, hard(n))) / 14 - 1.6 * Math.max(0, swing - 3.2) - (Math.sign(bend) === side ? 0.5 : 0) + rng() * 0.7;
      } else score = rng();
      out.push({ f, line, score, strides, bend: i ? Math.sign(wrap(f.heading - prev.heading)) : 0 });
      if (strides && out.length > 1) break;
    }
    return out.sort((a, b2) => b2.score - a.score).slice(0, 3);
  };
  const lay = (i) => {
    if (i === ROUND) return true;
    if (++tries > 70) return false;
    for (const o of options(i)) {
      fences.push(o.f);
      if (i) legs.push({ line: o.line, strides: o.strides, bend: o.bend });
      if (lay(i + 1)) return true;
      fences.pop();
      if (i) legs.pop();
      if (tries > 70) return false;
    }
    return false;
  };
  return lay(0) ? { fences, legs } : null;
}
function dress(rng, fences, joker, round) {
  const set = [...Array(12).keys()].map((k) => [rng(), k]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  fences.forEach((f, i) => {
    f.style = set[i % 12];
    f.width = POLE;
    f.joker = false;
    f.heading = wrap(f.heading);
  });
  joker.style = set[11];
  joker.width = POLE;
  joker.joker = true;
  joker.heading = wrap(joker.heading);
}
var made = /* @__PURE__ */ new Map();
function course(seed, round = 1) {
  const key = seed + ":" + round;
  if (made.has(key)) return made.get(key);
  for (let go = 0; go < 400; go++) {
    const rng = dice(mix(seed, round, go)), a = attempt(rng, round);
    if (!a) continue;
    const { fences, legs } = a, n = round * ROUND, ten = fences[9], from = lands(fences[8], after(n - 1)), r = turn(n), A = before(n);
    let joker = null;
    for (const [side, along_] of [[1, 0], [-1, 0], [1, 3], [-1, 3], [1, -4], [-1, -4], [1.25, 0], [-1.25, 0]]) {
      const h = ten.heading, j = { x: ten.x + Math.cos(h) * side * 8.2 + Math.sin(h) * along_, z: ten.z - Math.sin(h) * side * 8.2 + Math.cos(h) * along_, heading: h, n, kind: rng() < 0.55 && n < 50 ? "vertical" : "oxer", h: cm(Math.min(TALLEST, height(n) + 0.13)), spread: 0 };
      if (j.kind === "oxer") j.spread = cm(Math.min(WIDEST, j.h * lerp(1, 1.25, hard(n))));
      const others = fences.slice(0, 9), e = ends(j, 0.3);
      if (!inside(lands(j, 9), 2.4) || !inside(comes(j, A), 2.4) || Math.abs(e[0]) > RING.x - 1.2 || Math.abs(e[2]) > RING.x - 1.2 || Math.abs(e[1]) > RING.z - 1.2 || Math.abs(e[3]) > RING.z - 1.2 || others.some((g) => Math.hypot(g.x - j.x, g.z - j.z) < 8.5)) continue;
      const way = lines(from, comes(j, A), r).find((l) => l.len < 75 && clear(l, fences.filter((f) => f !== fences[8]), 2.2, 2.5) && clear(l, [fences[8]], 2.2, 2.2));
      if (!way) continue;
      if ([0, 3, 6, 9].some((m) => {
        const q = comes(fences[0], m);
        return gap(q.x, q.z, ...e) < 2.6;
      })) continue;
      if (legs.some((l) => {
        for (let s = 0; s <= l.line.len; s += 1.5) {
          along(l.line, s, spot);
          if (gap(spot.x, spot.z, ...e) < 2.6) return true;
        }
        return false;
      })) continue;
      joker = j;
      joker.line = way;
      joker.side = side;
      break;
    }
    if (!joker) continue;
    const mid = { x: (ten.x + joker.x) / 2, z: (ten.z + joker.z) / 2, heading: ten.heading }, finish2 = { ...ahead(mid, Math.max(ten.spread, joker.spread) + 8.1), width: 15 };
    if (!inside(finish2, 2.5)) continue;
    const start = { ...comes(fences[0], 9), width: 9 };
    if (!inside(start, 2.5)) continue;
    let set = null;
    for (const back of [14, 11, 8]) for (const bend of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3]) {
      if (set) break;
      const p = ahead({ ...start, heading: start.heading + bend }, -back - Math.abs(bend) * 4);
      p.heading = start.heading + bend * 1.6;
      const l = lines(p, comes(start, 1), 8.5)[0];
      if (l && l.len < back + 12 && inside(p, 2.5) && clear(l, [...fences, joker], 2.5, 2.6)) set = { ...p, line: l };
    }
    if (!set) continue;
    const path = [], put = (p) => path.push({ x: cm(p.x), z: cm(p.z) }), run = (l) => {
      for (let s = 0; s < l.len; s += 2) put(along(l, s));
      put(along(l, l.len));
    };
    let length = 9;
    put(start);
    fences.forEach((f, i) => {
      put(f);
      put(lands(f, 0));
      if (i < 9) {
        run(legs[i].line);
        length += f.spread + (legs[i].strides ? legs[i].line.len + 3 : legs[i].line.len + after(f.n) + before(f.n + 1) + (fences[i + 1].kind === "water" ? 3 : 0));
      }
    });
    length += ten.spread + 8.1;
    put(finish2);
    length = Math.round(length);
    if (length > PER_FENCE * ROUND) continue;
    dress(rng, fences, joker, round);
    const c = { seed, round, fences, joker, start, finish: finish2, from: { x: set.x, z: set.z, heading: wrap(set.heading) }, legs: legs.map((l) => ({ metres: Math.round(l.line.len), strides: l.strides })), length, speed: speed(round), allowed: Math.ceil(length / speed(round) * 60) * 1e3, path };
    delete joker.line;
    made.set(key, c);
    if (made.size > 40) made.delete(made.keys().next().value);
    return c;
  }
  throw new Error("No course for " + key);
}

// src/look.js
var paint = (id, name, hex2, more = {}) => ({ id, name, hex: hex2, ...more });
var KINDS = [{ id: "horse", name: "Horse" }, { id: "unicorn", name: "Unicorn" }];
var BUILDS = [{ id: "sport", name: "Warmblood" }, { id: "blood", name: "Thoroughbred" }, { id: "arab", name: "Arab" }, { id: "cob", name: "Cob" }];
var COATS = [
  paint("bay", "Bay", "#7a3f20", { hair: "#14100e", points: "#17110f" }),
  paint("darkbay", "Dark bay", "#3b2118", { hair: "#0f0c0b", points: "#0f0c0b" }),
  paint("chestnut", "Chestnut", "#9a4a22", { hair: "#a65a2c" }),
  paint("liver", "Liver chestnut", "#4d2417", { hair: "#5b2e1c" }),
  paint("black", "Black", "#17161a", { hair: "#0b0a0c" }),
  paint("grey", "Dapple grey", "#9a9da1", { hair: "#c9c9c7", points: "#4a4c50", dapple: 1 }),
  paint("white", "White grey", "#e6e2da", { hair: "#efece6" }),
  paint("palomino", "Palomino", "#c89a55", { hair: "#efe6d2" }),
  paint("buckskin", "Buckskin", "#b98f58", { hair: "#17120f", points: "#17120f" }),
  paint("roan", "Strawberry roan", "#a5786a", { hair: "#7d4330", points: "#7d4330", roan: 1 }),
  paint("piebald", "Piebald", "#19181b", { hair: "#19181b", patches: "#ece7de" }),
  paint("skewbald", "Skewbald", "#8a4a28", { hair: "#ece7de", patches: "#ece7de" }),
  // unicorns only
  paint("pearl", "Pearl", "#f3eef2", { hair: "#ffffff", magic: 1 }),
  paint("pink", "Pink", "#f2a8c6", { hair: "#ff6fae", magic: 1 }),
  paint("lilac", "Lilac", "#c3aee6", { hair: "#8f6fd6", magic: 1 }),
  paint("sky", "Sky blue", "#a9d3ee", { hair: "#4f9fe0", magic: 1 }),
  paint("mint", "Mint", "#a8dfc6", { hair: "#3dbb93", magic: 1 }),
  paint("midnight", "Midnight", "#1c1f45", { hair: "#6d7bff", magic: 1 })
];
var FACES = [{ id: "none", name: "Plain" }, { id: "star", name: "Star" }, { id: "stripe", name: "Stripe" }, { id: "blaze", name: "Blaze" }, { id: "snip", name: "Snip" }];
var SOCKS = [{ id: "0000", name: "None" }, { id: "0010", name: "One behind" }, { id: "0011", name: "Two behind" }, { id: "1111", name: "Four short" }, { id: "2222", name: "Four long" }, { id: "0221", name: "Odd" }];
var MANES = [{ id: "natural", name: "Natural" }, { id: "plaited", name: "Plaited" }, { id: "long", name: "Long" }, { id: "hogged", name: "Hogged" }];
var HAIR = [{ id: "own", name: "Its own", hex: null }, paint("black", "Black", "#0f0d0d"), paint("flaxen", "Flaxen", "#e4d3ad"), paint("white", "White", "#f4f2ee"), paint("pink", "Pink", "#ff5fa8"), paint("purple", "Purple", "#8a5be0"), paint("blue", "Blue", "#3f8fe8"), paint("rainbow", "Rainbow", "#ff8a5c", { rainbow: 1 })];
var HORNS = [paint("pearl", "Pearl", "#efe6da"), paint("gold", "Gold", "#d9a93a"), paint("rose", "Rose", "#f0a3b8"), paint("crystal", "Crystal", "#bfe6ff")];
var SADDLES = [{ id: "jump", name: "Jumping" }, { id: "close", name: "Close contact" }, { id: "general", name: "General purpose" }];
var LEATHER = [paint("black", "Black", "#1a1817"), paint("havana", "Havana", "#3d2115"), paint("oak", "Oak", "#7a4522"), paint("tan", "London tan", "#a9672f"), paint("navy", "Navy", "#1d2745"), paint("white", "White", "#e9e4da"), paint("pink", "Pink", "#d9729a")];
var CLOTHS = [
  // saddle cloths, ear bonnets, boots and trims all come in these
  paint("white", "White", "#f1efea"),
  paint("black", "Black", "#1b1a1d"),
  paint("navy", "Navy", "#1b2a52"),
  paint("royal", "Royal blue", "#1f4fb5"),
  paint("sky", "Sky blue", "#8fc3e8"),
  paint("teal", "Teal", "#0f6e73"),
  paint("green", "Hunter green", "#1f4a33"),
  paint("red", "Red", "#b3202a"),
  paint("burgundy", "Burgundy", "#5d1626"),
  paint("orange", "Orange", "#d9691f"),
  paint("yellow", "Yellow", "#e6b92e"),
  paint("pink", "Pink", "#f07fae"),
  paint("purple", "Purple", "#5b3a8e"),
  paint("lilac", "Lilac", "#b9a2dc"),
  paint("grey", "Grey", "#85888d"),
  paint("champagne", "Champagne", "#cdb48c")
];
var JACKETS = [paint("navy", "Navy", "#1a2440"), paint("black", "Black", "#161518"), paint("red", "Red", "#a5161f"), paint("green", "Green", "#1d4030"), paint("grey", "Grey", "#5b5f66"), paint("royal", "Royal blue", "#1c48a4"), paint("burgundy", "Burgundy", "#561424"), paint("pink", "Pink", "#d8628f"), paint("purple", "Purple", "#4d3180"), paint("white", "White", "#e8e4dc")];
var HATS = [paint("black", "Black", "#151416"), paint("navy", "Navy", "#17203a"), paint("brown", "Brown", "#3a2419"), paint("grey", "Grey", "#4b4e53"), paint("pink", "Pink", "#c85a86"), paint("white", "White", "#e4e1da")];
var BREECHES = [paint("white", "White", "#ece8df"), paint("fawn", "Fawn", "#cdb892")];
var SKINS = [paint("1", "Skin 1", "#f1cdb4"), paint("2", "Skin 2", "#dca985"), paint("3", "Skin 3", "#b97f58"), paint("4", "Skin 4", "#8b5a3a"), paint("5", "Skin 5", "#5a3724")];
var ride = (id, sort, name, hex2, look2 = null, more = {}) => ({ id, sort, name, hex: hex2, look: look2, ...more });
var RIDES = [
  ride("own", "own", "My horse", null),
  ride("unicorn", "unicorn", "Pearl", "#f6eef4", { kind: "unicorn", coat: "pearl", hair: "rainbow", horn: "gold", mane: "long", build: "arab", bonnet: "none" }),
  ride("unicorn-pink", "unicorn", "Pink", "#f2a8c6", { kind: "unicorn", coat: "pink", hair: "white", horn: "crystal", mane: "long", build: "arab", bonnet: "none" }),
  ride("unicorn-sky", "unicorn", "Sky blue", "#a9d3ee", { kind: "unicorn", coat: "sky", hair: "rainbow", horn: "pearl", mane: "long", build: "arab", bonnet: "none" }),
  ride("pegasus", "pegasus", "White", "#ffffff", { kind: "horse", coat: "white", hair: "white", mane: "long", face: "none", bonnet: "none" }, { wings: { top: "#fbf6ee", tip: "#ffffff", small: "#f4ead8", edge: "#ffffff" } }),
  ride("pegasus-gold", "pegasus", "Gold", "#dcae62", { kind: "horse", coat: "palomino", hair: "flaxen", mane: "long", face: "blaze", bonnet: "none" }, { wings: { top: "#f3dfb4", tip: "#fff6e2", small: "#d9a95c", edge: "#f7e3b8" } }),
  ride("pegasus-black", "pegasus", "Black", "#2a2a33", { kind: "horse", coat: "black", hair: "own", mane: "long", face: "star", bonnet: "none" }, { wings: { top: "#2b2d3a", tip: "#8f9bb8", small: "#1b1c26", edge: "#525c78" } }),
  ride("alicorn", "alicorn", "Lilac", "#c3aee6", { kind: "unicorn", coat: "lilac", hair: "pink", horn: "gold", mane: "long", bonnet: "none" }, { wings: { top: "#cbb6f2", tip: "#ff9fd0", small: "#b79be8", edge: "#f4d9ff" } }),
  ride("alicorn-night", "alicorn", "Midnight", "#2b2f6b", { kind: "unicorn", coat: "midnight", hair: "blue", horn: "crystal", mane: "long", bonnet: "none" }, { wings: { top: "#23265e", tip: "#8a6bff", small: "#1b1d47", edge: "#5b62d8", stars: 1.6 } }),
  ride("alicorn-mint", "alicorn", "Mint", "#a8dfc6", { kind: "unicorn", coat: "mint", hair: "white", horn: "rose", mane: "long", bonnet: "none" }, { wings: { top: "#b9ecd4", tip: "#ffffff", small: "#8fd6b6", edge: "#e9fff5" } }),
  ride("dragon-fire", "dragon", "Fire", "#c0341f", null, { dragon: "fire" }),
  ride("dragon-ice", "dragon", "Ice", "#6fb4e2", null, { dragon: "ice" }),
  ride("dragon-forest", "dragon", "Forest", "#57a341", null, { dragon: "forest" }),
  ride("dragon-night", "dragon", "Night", "#4a3a94", null, { dragon: "night" })
];
var none = { id: "none", name: "None", hex: null };
var PARTS = [
  ["kind", KINDS],
  ["build", BUILDS],
  ["coat", COATS],
  ["face", FACES],
  ["socks", SOCKS],
  ["mane", MANES],
  ["hair", HAIR],
  ["horn", HORNS],
  ["saddle", SADDLES],
  ["leather", LEATHER],
  ["bridle", LEATHER],
  ["cloth", CLOTHS],
  ["trim", CLOTHS],
  ["bonnet", [none, ...CLOTHS]],
  ["boots", [none, ...CLOTHS]],
  ["jacket", JACKETS],
  ["hat", HATS],
  ["breeches", BREECHES],
  ["skin", SKINS],
  ["ride", RIDES]
];
var LIST = Object.fromEntries(PARTS);
var FIRST = { kind: "horse", build: "sport", coat: "bay", face: "blaze", socks: "0011", mane: "natural", hair: "own", horn: "pearl", saddle: "jump", leather: "havana", bridle: "havana", cloth: "white", trim: "navy", bonnet: "navy", boots: "black", jacket: "navy", hat: "navy", breeches: "white", skin: "2", ride: "own" };
var get = (part, id) => LIST[part].find((o) => o.id === id) || LIST[part][0];
function tidy(look2) {
  const o = {};
  for (const [k, list] of PARTS) o[k] = list.some((v) => v.id === look2?.[k]) ? look2[k] : FIRST[k];
  if (o.kind !== "unicorn" && get("coat", o.coat).magic) o.coat = "bay";
  return o;
}
var CODE2 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
var pack = (look2) => {
  const o = tidy(look2);
  return PARTS.map(([k, list]) => CODE2[list.findIndex((v) => v.id === o[k])]).join("");
};
function unpack(text) {
  const o = {};
  PARTS.forEach(([k, list], i) => {
    o[k] = list[CODE2.indexOf(String(text)[i])]?.id;
  });
  return tidy(o);
}

// parts/net/server/room.js
var GRACE = 6e4;
var QUIET = 1e4;
var HANDOVER = 12e3;
var MISSED = 5e3;
var DOZING = { tag: 12e3, hide: 3e4 };
var SLACK = 6;
var KEEP = 3 * 36e5;
var HOUSE = 30;
var paces = (n) => n <= 4 ? 100 : n <= 8 ? 120 : n <= 16 ? 160 : n <= 28 ? 200 : 240;
var PASS = /^[0-9a-f]{32}$/;
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var Room = class {
  constructor(out, saved = {}, now = Date.now()) {
    this.out = out;
    const r = saved.room;
    this.riders = /* @__PURE__ */ new Map();
    this.r = r ? { code: r.code, open: r.open, maker: r.maker, host: r.host, next: r.next, empty: r.empty, banned: r.banned, game: r.game || null, games: r.games || 0, went: r.went || {} } : null;
    this.fresh();
    for (const x of saved.riders || []) this.riders.set(x.id, this.rider(x, now));
    for (const x of this.riders.values()) x.c ??= this.colour();
  }
  fresh() {
    this.queue = [];
    this.flushed = this.last = this.ticked = this.looked = 0;
    this.gap = 100;
    this.slow = 1;
    this.told = 0;
    this.banned = new Set(this.r?.banned);
  }
  // A rider, as kept in storage, with what only matters while the ride is awake: the last place it was, and how much it may still say.
  rider(x, now) {
    return { ...x, door: "", seen: now, wire: null, at: 0, talk: 30, moves: 40, filled: now, bad: 0, said: 0 };
  }
  get here() {
    let n = 0;
    for (const x of this.riders.values()) if (!x.went) n++;
    return n;
  }
  save() {
    this.out.save("room", this.r);
  }
  keep(x) {
    this.out.save("r" + x.id, { id: x.id, pass: x.pass, name: x.name, look: x.look, c: x.c, since: x.since, ready: x.ready, went: x.went, old: x.old });
  }
  tell(...what) {
    this.out.all(JSON.stringify(what));
  }
  say(id, ...what) {
    this.out.send(id, JSON.stringify(what));
  }
  view(x) {
    return { id: x.id, name: x.name, look: x.look, c: x.c, ready: x.ready, here: !x.went };
  }
  colour() {
    const used = new Set([...this.riders.values()].map((x) => x.c));
    let c = 0;
    while (used.has(c)) c++;
    return c;
  }
  // the first balloon nobody has
  // Makes the ride. False if that code is in use.
  open({ code, maker }, now) {
    if (this.r) return false;
    this.r = { code, open: true, maker: PASS.test(maker) ? maker : "", host: 0, next: 1, empty: now, game: null, games: 0, went: {} };
    this.fresh();
    this.save();
    return true;
  }
  /* ---------- coming and going ---------- */
  // A phone says hello. Gives back { id } or { bye: why }.
  hello(m, door, now) {
    const r = this.r;
    if (!r) return { bye: "gone" };
    if (!m || !(m.v >= OLDEST && m.v <= VERSION)) return { bye: "old" };
    if (!PASS.test(m.pass) || this.banned.has(m.pass)) return { bye: "shut" };
    let x = [...this.riders.values()].find((x2) => x2.pass === m.pass);
    const back = !!x;
    if (x) {
      x.seen = now;
      x.went = 0;
      x.old = m.v < 3;
      if (m.look) x.look = pack(unpack(words(m.look)));
    } else {
      if (!r.open && m.pass !== r.maker) return { bye: "shut" };
      if ([...this.riders.values()].filter((x2) => x2.door === door && !x2.went).length >= (this.out.house || HOUSE)) return { bye: "full" };
      if (this.riders.size >= MOST) {
        const old = [...this.riders.values()].filter((x2) => x2.went).sort((a, b) => a.went - b.went)[0];
        if (!old) return { bye: "full" };
        this.remove(old, now, "away");
      }
      while (this.riders.has(r.next) || !r.next) r.next = (r.next + 1) % 250;
      const id = r.next;
      r.next = (r.next + 1) % 250;
      delete r.went[id];
      x = this.rider({ id, pass: m.pass, name: "", look: pack(unpack(words(m.look))), c: this.colour(), since: now, ready: false, went: 0, old: m.v < 3 }, now);
      x.name = this.name(m.name, x);
      this.riders.set(id, x);
      r.empty = 0;
      this.save();
    }
    x.door = door;
    x.seen = now;
    this.keep(x);
    this.out.all(JSON.stringify(["+", this.view(x)]), x.id);
    this.lead(now);
    return { id: x.id, back, hi: () => {
      this.welcome(x, now);
      this.pace();
      this.check(now);
    } };
  }
  welcome(x, now) {
    const r = this.r, before2 = x.old ? { kind: "casual", rounds: 1, phase: "gather", show: 0, round: 0, seed: 0, left: 0, log: 0, mine: "", rows: null } : {};
    this.say(x.id, "hi", { v: VERSION, me: x.id, code: r.code, open: r.open, host: r.host, every: this.every, game: this.state(now), riders: [...this.riders.values()].map((x2) => this.view(x2)), ...before2 });
    const last = [...this.riders.values()].filter((y) => y.wire && y !== x);
    if (last.length) this.out.send(x.id, this.frame(last.map((y) => [y.id, y.wire])));
  }
  // A name that is rude, silly or already in this ride is changed, not refused. Nobody should be kept out by it.
  name(text, x) {
    const c = checkName(text), used = new Set([...this.riders.values()].filter((y) => y !== x).map((y) => y.name.toLowerCase()));
    let name = c.say || this.out.rude(c.name) ? "Rider " + x.id : c.name;
    if (used.has(name.toLowerCase())) {
      for (let i = 2; ; i++) if (!used.has(`${name} ${i}`.toLowerCase())) {
        name += " " + i;
        break;
      }
    }
    return name;
  }
  dropped(id, now) {
    const x = this.riders.get(id);
    if (!x || x.went) return;
    x.went = now;
    this.keep(x);
    this.tell("here", id, 0);
    this.lead(now);
  }
  back(x, now) {
    x.seen = now;
    x.went = 0;
    this.keep(x);
    this.tell("here", x.id, 1);
    this.lead(now);
  }
  remove(x, now, why) {
    if (!this.riders.has(x.id)) return;
    this.riders.delete(x.id);
    this.out.drop("r" + x.id);
    const r = this.r;
    if (r.game?.who[x.id]) {
      delete r.game.who[x.id];
      this.save();
    }
    this.tell("-", x.id);
    if (why) this.out.shut(x.id, why);
    if (!this.riders.size) {
      r.empty = now;
      r.game = null;
      this.save();
    } else {
      this.lead(now);
      this.pace();
      this.looked = 0;
      this.check(now);
    }
  }
  // Whoever made the ride looks after it. While they are away it is whoever has been there longest.
  lead(now) {
    const r = this.r, all = [...this.riders.values()], here = all.filter((x) => !x.went).sort((a, b) => a.since - b.since), had = this.riders.get(r.host), maker = here.find((x) => x.pass === r.maker);
    const to = maker || (had && (!had.went || now - had.went < HANDOVER) ? had : here[0] || had);
    if (to && to.id !== r.host) {
      r.host = to.id;
      this.save();
      this.tell("host", to.id);
    }
  }
  get every() {
    return Math.round(paces(this.here) * this.slow);
  }
  pace() {
    const e = this.every;
    if (e !== this.told) {
      this.told = e;
      this.tell("pace", e);
    }
  }
  /* ---------- moving about ---------- */
  // Every phone may send sixteen places and four other things a second, with some to spare after a gap. One that keeps shouting is shown out.
  fill(x, now) {
    const s = Math.max(0, now - x.filled) / 1e3;
    x.filled = now;
    x.moves = Math.min(40, x.moves + s * 16);
    x.talk = Math.min(40, x.talk + s * 4);
    x.bad = Math.max(0, x.bad - s * 3);
  }
  // Where a horse is. It goes out to everyone else as it came, marked with the rider's number, which the phone has no say in.
  move(id, bytes, now) {
    const x = this.riders.get(id);
    if (!x) return;
    this.fill(x, now);
    if (x.moves < 1 || !sound(new DataView(bytes))) {
      if (++x.bad > 400) this.remove(x, now, "shut");
      return;
    }
    x.moves--;
    x.seen = now;
    if (x.went) this.back(x, now);
    if (!x.ready) {
      x.ready = true;
      this.keep(x);
      this.tell("+", this.view(x));
    }
    this.enter(x, now);
    x.wire = new Uint8Array(bytes);
    x.at = now;
    this.queue.push([id, x.wire]);
    this.gap += (Math.min(500, now - this.last) - this.gap) * 0.08;
    this.last = now;
    if (this.gap > 33 || now - this.flushed >= 40) this.flush(now);
    this.tick(now);
  }
  frame(list) {
    const b = new Uint8Array(list.reduce((n, [, w]) => n + w.length + 1, 0));
    let at = 0;
    for (const [id, w] of list) {
      b[at] = id;
      b.set(w, at + 1);
      at += w.length + 1;
    }
    return b;
  }
  flush(now) {
    if (!this.queue.length) return;
    const only = this.queue.every((q) => q[0] === this.queue[0][0]) ? this.queue[0][0] : 0;
    this.out.all(this.frame(this.queue), only);
    this.queue = [];
    this.flushed = now;
  }
  // Where a horse has got to by now, from the last that was heard of it.
  place(x, now) {
    if (!x.wire) return null;
    const w = x.wire, a = {};
    unpackHorse(new DataView(w.buffer, w.byteOffset, w.byteLength), 0, a);
    return carry(a, clamp((now - x.at) / 1e3, 0, 0.6), {});
  }
  /* ---------- everything else a phone can say ---------- */
  text(id, text, now) {
    const x = this.riders.get(id), r = this.r;
    if (!x || !r) return;
    this.fill(x, now);
    if (x.talk < 1 || text.length > 600) {
      if (++x.bad > 400) this.remove(x, now, "shut");
      return;
    }
    x.talk--;
    x.seen = now;
    if (x.went) this.back(x, now);
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (!Array.isArray(m)) return;
    const [what, a] = m, host = id === r.host, no2 = (say) => this.say(id, "no", say);
    if (what === "got") {
      if (Number.isInteger(a)) this.got(x, a, now);
      return this.tick(now);
    }
    if (what === "say") {
      if (Number.isInteger(a) && CALLS[a] && now - x.said > 900) {
        x.said = now;
        this.tell("say", id, a);
      }
      return;
    }
    if (what === "me" && a && typeof a === "object") {
      if (a.look) x.look = pack(unpack(words(a.look)));
      if (a.name) x.name = this.name(a.name, x);
      if ("ready" in a) x.ready = !!a.ready;
      this.keep(x);
      this.tell("+", this.view(x));
      return;
    }
    if (what === "bye") {
      if (x.pass === r.maker) {
        r.maker = "";
        this.save();
      }
      this.remove(x, now, "left");
      return;
    }
    if (["play", "stop", "set", "out", "start"].includes(what)) {
      if (!host) return no2("Only the host can do that.");
      if (what === "out") {
        const y = this.riders.get(a);
        if (y && y !== x) {
          this.banned.add(y.pass);
          r.banned = [...this.banned].slice(-50);
          this.save();
          this.remove(y, now, "shut");
        }
        return;
      }
      if (what === "set" && a && typeof a === "object") {
        if ("open" in a) r.open = !!a.open;
        this.save();
        this.tell("set", { open: r.open });
        return;
      }
      if (what === "start") return no2("Shows have gone. Refresh the page for the new games.");
      if (what === "stop") this.finish("stop", now);
      if (what === "play" && Object.keys(GAMES).includes(a) && !this.on) {
        const who = this.players;
        if (who.length < 2) return no2("You need at least two riders.");
        this.begin(a, who, now);
      }
    }
    this.tick(now);
  }
  /* ---------- games ---------- */
  // r.game: { kind, n, phase: 'ready' | 'play' | 'over', at: when it's on, ends, why: what ended it, rows, who: { rider: { on, since, time, got, times, found, first, late } } }
  //   on: chasing, or looking    since: when they began to    time: how long they have chased for    got: how many they have caught    times: how often they have been
  //   caught    found: how long they stayed hidden    first: started by looking    late: came in the middle
  get on() {
    return !!this.r?.game && this.r.game.phase !== "over";
  }
  get players() {
    return [...this.riders.values()].filter((x) => x.ready && !x.went && !x.old);
  }
  begin(kind, who, now) {
    const r = this.r, G = GAMES[kind], g = r.game = { kind, n: ++r.games, phase: "ready", at: now + G.ready, ends: now + G.ready + G.lasts, why: "", rows: null, who: {} };
    for (const x of who) g.who[x.id] = { on: 0, since: g.at, time: 0, got: 0, times: 0, found: 0, first: 0, late: 0 };
    for (const [, , x] of who.map((x2) => [r.went[x2.id] || 0, this.out.dice(), x2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, chasers(who.length))) {
      Object.assign(g.who[x.id], { on: 1, first: 1 });
      r.went[x.id] = g.n;
    }
    this.changed("start", now);
    for (const x of this.riders.values()) if (x.old && !x.went) this.say(x.id, "no", "Refresh the page to play. Clear Round has new games.");
  }
  // Somebody who arrives in the middle. In hide and seek there's nowhere left to hide once the looking has begun, so they help to look.
  enter(x, now) {
    const g = this.r.game;
    if (!this.on || g.who[x.id] || x.old) return;
    const play = g.phase === "play";
    g.who[x.id] = { on: play && g.kind === "hide" ? 1 : 0, since: now, time: 0, got: 0, times: 0, found: 0, first: 0, late: play ? 1 : 0 };
    this.changed("in", now, { who: x.id });
  }
  state(now) {
    const g = this.r.game;
    return g && { kind: g.kind, n: g.n, phase: g.phase, left: g.at - now, ends: g.ends - now, why: g.why, rows: g.rows, who: Object.entries(g.who).map(([id, a]) => [+id, a.on, now - a.since, a.got, a.found, a.first, a.late]) };
  }
  changed(what, now, more = {}) {
    this.save();
    this.tell("game", this.state(now), { what, ...more });
  }
  // A phone says its rider has caught somebody. Chasing is done by what the chaser sees, and this makes sure that it could be so.
  got(x, id, now) {
    this.turn(now);
    const g = this.r.game, y = this.riders.get(id), a = g?.who[x.id], b = g?.who[id];
    if (!this.on || g.phase !== "play" || !y || !a?.on || !b || b.on) return;
    const G = GAMES[g.kind], tag = g.kind === "tag";
    if (tag && (a.times && now - a.since < G.held * 0.8 || now < (b.safe || 0))) return;
    const p = this.place(x, now), q = this.place(y, now);
    if (p && q && Math.hypot(p.x - q.x, p.z - q.z) > G.reach + SLACK) return;
    a.got++;
    b.on = 1;
    b.since = now;
    if (tag) {
      a.on = 0;
      a.time += now - a.since;
      a.safe = now + G.safe * 0.8;
      b.times++;
    } else b.found = Math.max(1, now - g.at);
    this.looked = now;
    if (!tag && !this.hidden(now).length) return this.finish("all", now, { by: x.id, who: id });
    this.changed("got", now, { by: x.id, who: id });
  }
  still(id, now) {
    const x = this.riders.get(+id);
    return !!x && (!x.went || now - x.went < MISSED);
  }
  // here, or only just gone
  hidden(now) {
    const g = this.r.game;
    return Object.keys(g.who).filter((id) => !g.who[id].on && this.still(id, now));
  }
  turn(now) {
    const g = this.r.game;
    if (this.on && g.phase === "ready" && now >= g.at) {
      g.phase = "play";
      for (const a of Object.values(g.who)) a.since = Math.max(a.since, g.at);
      this.changed("go", now);
    }
  }
  // Is it over? Is there still somebody to chase, and somebody chasing?
  check(now) {
    if (!this.on) return;
    this.turn(now);
    const g = this.r.game;
    if (g.phase === "play" && now >= g.ends) return this.finish("time", now);
    if (now - this.looked < 250) return;
    this.looked = now;
    const here = Object.keys(g.who).filter((id2) => this.still(id2, now));
    if (here.length < 2) return this.finish("few", now);
    const free = here.filter((id2) => !g.who[id2].on);
    if (!free.length && g.kind === "hide") return this.finish(g.phase === "play" ? "all" : "few", now);
    if (!free.length) {
      const [id2, a2] = here.map((id3) => [id3, g.who[id3]]).sort((p, q) => p[1].since - q[1].since)[0];
      a2.on = 0;
      a2.time += Math.max(0, now - a2.since);
      return this.changed("swap", now, { who: +id2 });
    }
    const awake = (id2) => {
      const a2 = g.who[id2], x = this.riders.get(+id2);
      return g.phase !== "play" || now - Math.max(a2.since, x.at) < DOZING[g.kind];
    }, on = here.filter((id2) => g.who[id2].on);
    if (on.some(awake)) return;
    const pick2 = free.filter((id2) => g.kind === "hide" || g.phase !== "play" || now - this.riders.get(+id2).at < 1e4), list = pick2.length ? pick2 : on.length ? [] : free;
    if (!list.length) return;
    const id = list[Math.floor(this.out.dice() * list.length)], a = g.who[id];
    if (g.kind === "tag") for (const k of on) {
      const b = g.who[k];
      b.on = 0;
      b.time += now - b.since;
      b.safe = now + GAMES.tag.safe;
    }
    a.on = 1;
    a.since = Math.max(now, g.at);
    if (g.kind === "hide") a.first = 1;
    this.changed("swap", now, { who: +id });
  }
  finish(why, now, more) {
    const g = this.r.game;
    if (!this.on) return;
    if (g.phase === "play") {
      for (const a of Object.values(g.who)) if (a.on) a.time += now - a.since;
    }
    g.phase = "over";
    g.why = why;
    g.ends = now;
    if (why === "time" || why === "all") {
      const list = Object.entries(g.who).map(([id, a]) => ({ ...a, x: this.riders.get(+id) })).filter((a) => a.x), tag = g.kind === "tag", last = (a) => a.late || !tag && a.first ? 1 : 0, score = (a) => tag ? a.time : a.found ? -a.found : -1e9;
      list.sort((a, b) => last(a) - last(b) || score(a) - score(b) || a.times - b.times || b.got - a.got);
      g.rows = list.map((a) => ({ id: a.x.id, name: a.x.name, c: a.x.c, time: Math.round(a.time), got: a.got, times: a.times, found: Math.round(a.found), first: a.first, late: a.late }));
      g.rows.forEach((v, i) => {
        const u = g.rows[i - 1];
        v.place = last(v) ? 0 : u && !last(u) && score(u) === score(v) ? u.place : i + 1;
      });
    }
    this.changed("over", now, more);
  }
  /* ---------- the clock ---------- */
  // Called with every message, and by the alarm for when nobody is sending anything.
  tick(now, all) {
    const r = this.r;
    if (!r) return;
    this.check(now);
    if (!all && now - this.ticked < 500) return;
    this.ticked = now;
    for (const x of [...this.riders.values()]) {
      if (!x.went && now - x.seen > QUIET) {
        const a = this.out.alive(x.id);
        if (a > x.seen) x.seen = a;
        if (now - x.seen > QUIET) this.dropped(x.id, x.seen);
      }
      if (x.went && now - x.went >= GRACE) this.remove(x, now, "away");
    }
    if (this.riders.size) this.lead(now);
    else if (r.empty && now - r.empty >= KEEP) {
      this.r = null;
      this.out.clear();
    }
  }
  // When the alarm should go, in case nobody sends anything before then.
  due(now) {
    const r = this.r, g = r?.game;
    if (!r) return 0;
    if (!this.riders.size) return r.empty + KEEP;
    let t = now + 6e5;
    if (this.on) t = g.phase === "ready" ? g.at : g.ends;
    for (const x of this.riders.values()) if (x.went) {
      t = Math.min(t, x.went + GRACE);
      if (this.on && g.who[x.id] && x.went + MISSED > now) t = Math.min(t, x.went + MISSED + 20);
    }
    return Math.max(now + 20, t);
  }
};

// parts/net/server/words.js
var ANY2 = new Set("10748qe 10vvp7m 10w411u 10xihbf 11chyib 11sx6ip 122v6pi 12gd0o3 12puiis 12rsac5 12u3rrp 132vazu 135k5d 13li222 13plhte 13yl14k 1457wh4 14fkbtf 14h9oi0 14oshhs 1523hgc 155h3b9 15fvo3p 15mz6y3 16cyylz 16hao27 16ics0w 16jf6u5 16op402 16tu8qi 17rns84 17vzceh 185li1t 1867rv3 18mdytq 192aknu 19mj789 19o6l49 19v7bqx 19x3vw8 1a2g22p 1a6eaj9 1acumks 1aisa62 1apfjp2 1aphvlf 1b9ei9x 1binbgb 1bq7o9k 1bttyyw 1c9fh6a 1cien0s 1cnrk16 1d1vnt 1dgkyk4 1dldqgc 1eo29j1 1ewyjyb 1f6803z 1fe2xht 1fhzz46 1g854dz 1gmfyi2 1gqyp30 1h486qh 1htcpx1 1im1d8p 1iuunlx 1j8db50 1jrirfg 1jtls70 1jv0kp9 1keefks 1ld3dlm 1liyc50 1lzueg3 1m24kth 1mh66ym 1mnte35 1mov0o5 1mtzxqz 1n0vedo 1ne5s7q 1o2jgop 1o3wg8m 1ob5fz3 1ogqgnx 1owt4rq 1p1uv49 1ps55si 1q43yf6 1r0q734 1r8k3b 1revru5 1ry26ve 1s6uih8 1saxuls 1smf5ui 1snrtdf 1t7cbmx 1tu6jz6 1ubmu64 1ujn2g7 1ull9h3 1uyoy81 1vgj9iw 1vtioe1 1vucnvd 1wf51x4 1wktobu 1wqvgzk 1wuhlyc 1x0ftvd 1xivx62 1xvlao3 1xvmuu4 1y1pk5v 1y2hwt9 1y8fxld 1yawuzt 1ycbij3 1yjgybl 24pvx1 2ifzen 2r1dho 3c8qnm 40fdvk 4cloyi 4vw3ei 5zn972 63iiu2 6i2x4p 6ilkeh 6kw50h 7sm2f6 94e4qo 9cniv8 aff9i0 asl7el b85hk5 bnvb0f brtuq5 cvreka cy3lwm dfzkl0 dn85c5 e8zyog e91xab eb3vxx eqyc6t eze0q0 f79hgw fee1dy fh8483 gc2aul h4g14m huimf6 i091c0 io2faw ivwrkk j426f4 khi14r kqad62 lqohx5 m2iur4 ma7p1v mbg6m9 mfjkdy mhxtt3 mqhidl mrmald mt40h7 mw5ahn n057al ngd4e0 of67m2 oiynjz oq1ll pbhlmq pdfa6d pehdlk q7celv qb5o80 qmad7q qusyl6 r0bb7x ra21ld ryqn9k rzbhca s2vhx0 sj5aik tp9kdf u74m7v ugx6jf uinu1r uqygrm v5w3dm v7s6it vi8muy vri8fk w1l9s4 wpm3td x68qpc ykn8e7 yvi33c yzgqu6 z75u5u zk9ty6 zoniap zwanhs".split(" "));
var ALONE = new Set("1032mzp 1051mqh 10uwxrl 10yzs8e 11hi33s 11ulj2p 120hcjv 139yxdt 13ig1zx 13kvcww 13ukwqt 150zfe1 15jdodu 15wv286 16dnyit 16hn6os 16yqbm2 16z6v31 178w8xt 18f92hz 18yxyyv 1973omt 19dmk05 19o7sz0 19x2mwg 1aa0xqj 1axoqs0 1b08wvy 1b111oc 1b1tk5q 1b2ubtf 1ddoja5 1doppeb 1dx1jgv 1egjov3 1esczzy 1extm4i 1fcbu2d 1fo8x9s 1frp2cz 1g2gkbe 1g4wmwe 1gge2th 1j1d1vs 1kmcocs 1kp1lsp 1ks3thr 1mazmcr 1mb5nmv 1npkzk5 1nqu4as 1nwvla7 1on0gnc 1os2wyf 1pcg33z 1py54ae 1q5twaw 1q9hs5f 1qe90v8 1rd07dn 1rzpjqy 1sm6vk3 1t2mg9e 1tagl0t 1tuoqs8 1tykozq 1v7p2w2 1vhn6s4 1w2cd05 1xfgh2i 1y9t1r4 1yv8fki 1z9oui 20ekfr 2f6qh2 4iaw 5kl94a 6e8dxu 7i1t5t 7xq180 981yl8 9chorx 9qwfiv 9y1fov a1c0q6 a9xyrl aawr7v as9771 bfys50 ccykyw dikqxq dk39oj dzx596 egxquc fw7bk g9da5x gngj42 hbll45 hl3vp6 hwkbox iaifv6 id0657 iq6mrg l0zz4 l3qun lyntj1 n0oi0u nzn55j o5pdfr qf58z7 rglo6i rod1py rzttli s1z7ky s31e38 ue8jlk uf6j42 vy81mf wmjpjg wn47zj wq7c6b x1gwtw z4446r zf706j zmlmab zpgo8q zsp2h0".split(" "));
var scramble = (word) => {
  let h = 2166136261;
  for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
};
var LOOKS = { 0: "o", 1: "i", 2: "z", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g" };
var FINE = /penistone|scunthorpe|pussy ?(willow|cat)s?|dick turpin|shii?take|mishit|snigger|swank|\b\w+twater/g;
function rude(name, more = "") {
  const text = flat(String(name)).replace(/[0-9]/g, (c) => LOOKS[c]).replace(/'/g, "").replace(FINE, " "), words2 = text.split(/[^a-z]+/).filter(Boolean), all = words2.join(""), single = (t) => t.replace(/(.)\1+/g, "$1");
  const extra = String(more || "").toLowerCase().split(/\s+/).filter(Boolean), alone = new Set(extra.filter((w) => w[0] === "=").map((w) => w.slice(1))), any = extra.filter((w) => w[0] !== "=");
  if ([...words2, all].some((w) => ALONE.has(scramble(w)) || ALONE.has(scramble(single(w))) || alone.has(w) || alone.has(single(w)))) return true;
  for (const t of /* @__PURE__ */ new Set([all, single(all)])) {
    if (any.some((w) => t.includes(w))) return true;
    for (let a = 0; a < t.length - 3; a++) for (let b = a + 4; b <= Math.min(t.length, a + 12); b++) if (ANY2.has(scramble(t.slice(a, b)))) return true;
  }
  return false;
}

// parts/net/server/ranking.js
var enc = new TextEncoder();
var HOUR = 36e5;
var DAY2 = 24 * HOUR;
var TICKET = 9 * DAY2;
var SLOW = 2e4;
var HORSES = 12;
var LONGEST = 50;
var LIST2 = 10;
var Say = class extends Error {
  constructor(text, status = 400, about, more) {
    super(text);
    this.status = status;
    this.about = about;
    this.more = more;
  }
};
var hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
var random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
var sha = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
var signer = null;
async function sign(env, text) {
  if (!(env.SECRET?.length > 15)) throw new Error("SECRET has not been set in Cloudflare");
  signer ||= crypto.subtle.importKey("raw", enc.encode(env.SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", await signer, enc.encode(text))).slice(0, 40);
}
var same = (a, b) => {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return !d;
};
async function often(env, who, most) {
  const now = Date.now(), r = await env.DB.prepare("INSERT INTO tries (who, n, since) VALUES (?1, 1, ?2) ON CONFLICT (who) DO UPDATE SET n = CASE WHEN since < ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN since < ?3 THEN ?2 ELSE since END RETURNING n").bind(who, now, now - DAY2).first();
  if (r.n > most) throw new Say("Too many tries. Leave it until tomorrow.", 429);
}
async function address(env, req) {
  const ip = req.headers.get("CF-Connecting-IP") || "none", net = ip.includes(":") ? [...ip.split("::")[0].split(":"), 0, 0, 0, 0].slice(0, 4).join(":") : ip;
  return (await sign(env, `address|${new Date(Date.now()).toISOString().slice(0, 10)}|${net}`)).slice(0, 24);
}
var proper = (env, text) => {
  const c = checkName(text);
  if (c.say) throw new Say(c.say, 400, "name");
  if (rude(c.name, env.RUDE) || /^rider\d*$/i.test(c.name.replace(/\s/g, ""))) throw new Say("Pick a different name.", 400, "name");
  return c;
};
var find = (env, key) => env.DB.prepare("SELECT * FROM horses WHERE key = ?1").bind(key).first();
async function lock(env, id, code) {
  if (!new RegExp(`^[${LETTERS}]{8}$`).test(code)) throw new Say("That code isn\u2019t right.", 400, "code");
  return (await sign(env, `code|${id}|${code}`)).slice(0, 32);
}
async function mineBy(env, me, name) {
  const c = checkName(name), h = c.key && await find(env, c.key);
  if (h?.owner !== me) throw new Say("Give your horse a show name first.", 403, "name");
  return h;
}
async function room(env, me) {
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM horses WHERE owner = ?1").bind(me).first()).n >= HORSES) throw new Say(`One phone can hold ${HORSES} named horses. Give one up first.`, 400, "name");
}
var taken = () => new Say("That name is taken.", 409, "taken");
async function claim(env, me, b, req) {
  const { name, key } = proper(env, b.name), had = await find(env, key), look2 = pack(unpack(b.look));
  if (had && had.owner !== me) throw taken();
  if (had) {
    await env.DB.prepare("UPDATE horses SET name = ?1, look = ?2, code = ?3 WHERE id = ?4 AND owner = ?5").bind(name, look2, await lock(env, had.id, b.code), had.id, me).run();
    return { name };
  }
  await often(env, "claim " + await address(env, req), 300);
  await room(env, me);
  const id = random(8);
  try {
    await env.DB.prepare("INSERT INTO horses (id, key, name, owner, code, look, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)").bind(id, key, name, me, await lock(env, id, b.code), look2, Date.now()).run();
  } catch (e) {
    if (/UNIQUE|constraint/i.test(e.message)) throw taken();
    throw e;
  }
  return { name };
}
async function look(env, me, b) {
  const h = await mineBy(env, me, b.name), l = pack(unpack(b.look));
  if (l !== h.look) await env.DB.prepare("UPDATE horses SET look = ?1 WHERE id = ?2").bind(l, h.id).run();
  return {};
}
async function rename(env, me, b, req) {
  const h = await mineBy(env, me, b.name), { name, key } = proper(env, b.to), had = await find(env, key);
  if (had && had.id !== h.id) throw taken();
  await often(env, "claim " + await address(env, req), 300);
  try {
    await env.DB.prepare("UPDATE horses SET name = ?1, key = ?2 WHERE id = ?3 AND owner = ?4").bind(name, key, h.id, me).run();
  } catch (e) {
    if (/UNIQUE|constraint/i.test(e.message)) throw taken();
    throw e;
  }
  return { name };
}
async function bring(env, me, b, req) {
  const c = checkName(b.name);
  if (c.say) throw new Say(c.say, 400, "name");
  await often(env, "code " + await address(env, req), 100);
  await often(env, "code " + c.key, 15);
  const h = await find(env, c.key), code = await lock(env, h?.id || "none", b.code), next = await lock(env, h?.id || "none", b.next);
  if (h?.owner !== me) {
    if (!same(h?.code || "", code)) throw new Say("That code doesn\u2019t go with that name.", 403, "code");
    await room(env, me);
    await env.DB.prepare("UPDATE horses SET owner = ?1, code = ?2 WHERE id = ?3 AND code = ?4").bind(me, next, h.id, code).run();
    if ((await find(env, c.key))?.owner !== me) throw new Say("That code has been used.", 403, "code");
  } else await env.DB.prepare("UPDATE horses SET code = ?1 WHERE id = ?2 AND owner = ?3").bind(next, h.id, me).run();
  const best = await env.DB.prepare("SELECT board, points FROM scores WHERE horse = ?1 AND board IN (0, ?2)").bind(h.id, weekOf(Date.now())).all();
  return { name: h.name, look: h.look, best: { all: best.results.find((r) => !r.board)?.points ?? null, week: best.results.find((r) => r.board)?.points ?? null } };
}
async function giveUp(env, me, b) {
  const h = await mineBy(env, me, b.name);
  await env.DB.batch(["UPDATE boards SET n = n - 1 WHERE board IN (SELECT board FROM scores WHERE horse = ?1)", "DELETE FROM scores WHERE horse = ?1", "DELETE FROM horses WHERE id = ?1"].map((q) => env.DB.prepare(q).bind(h.id)));
  return {};
}
var horses = async (env, me) => ({ horses: (await env.DB.prepare("SELECT name, look FROM horses WHERE owner = ?1").bind(me).all()).results });
async function begin(env, me) {
  const now = Date.now(), seed = weekOf(now), text = [random(8), seed, now].join("."), top = await env.DB.prepare("SELECT h.name, s.points FROM scores s JOIN horses h ON h.id = s.horse WHERE s.board = ?1 ORDER BY -s.points, s.ms, s.at, s.horse LIMIT 50").bind(seed).all();
  return { ticket: `${text}.${await sign(env, `ride|${me}|${text}`)}`, seed, ends: weekStarts(seed + 1), rows: top.results };
}
var no = () => new Say("That ride could not be checked.", 403);
var known = /* @__PURE__ */ new Map();
var made2 = (env) => env.VERSION?.id || "here";
async function parsFor(env, seed, rounds) {
  const missing = () => {
    const m2 = [];
    for (let n = 1; n <= rounds; n++) if (!known.has(seed + ":" + n)) m2.push(n);
    return m2;
  };
  if (known.size > 400) known.clear();
  let m = missing();
  if (m.length) {
    for (const r of (await env.DB.prepare("SELECT round, par FROM pars WHERE made = ?1 AND seed = ?2 AND round <= ?3").bind(made2(env), seed, rounds).all()).results) known.set(seed + ":" + r.round, JSON.parse(r.par));
    m = missing();
  }
  while (m.length) {
    const some = m.slice(0, 5), got = await env.RIDE.getByName("judge").parsOf(seed, some);
    await env.DB.batch(some.map((n, i) => env.DB.prepare("INSERT OR IGNORE INTO pars (made, seed, round, par) VALUES (?1, ?2, ?3, ?4)").bind(made2(env), seed, n, JSON.stringify(got[i]))));
    some.forEach((n, i) => known.set(seed + ":" + n, got[i]));
    m = missing();
  }
  return (n) => known.get(seed + ":" + n);
}
async function finish(env, me, b) {
  const all = String(b.ticket || ""), cut = all.lastIndexOf("."), text = all.slice(0, cut), [ride2, week, began] = text.split("."), seed = +week, now = Date.now();
  if (!same(await sign(env, `ride|${me}|${text}`), all.slice(cut + 1))) throw no();
  if (now - began > TICKET) throw new Say("That ride was too long ago to go on the ranking.", 403);
  const log = readLog(b.log), ends2 = log ? log.filter((e) => e[0] === "e").length : 0, rounds = ends2 + 1, took = log ? log.reduce((n, e) => n + e[1], 0) : 0;
  if (!log?.length || ends2 > LONGEST) throw no();
  const early = took - SLOW - (now - began);
  if (early > 0) throw new Say("That ride can\u2019t go on the ranking just yet.", 429, "soon", { wait: early });
  const pars = await parsFor(env, seed, rounds), j = judge(log, pars) || judge(log, () => ANY, true), star = j && j.any ? "*" : "";
  if (!j || !j.card.out) throw no();
  const h = await mineBy(env, me, b.name), { points, ms, fence } = j.card, look2 = b.look ? pack(unpack(b.look)) : h.look;
  if (points > 0) {
    const onto = (board) => [
      // one more on the board if this horse is new to it, and then its best
      env.DB.prepare("INSERT INTO boards (board, n) SELECT ?1, 1 WHERE NOT EXISTS (SELECT 1 FROM scores WHERE board = ?1 AND horse = ?2) ON CONFLICT (board) DO UPDATE SET n = n + 1").bind(board, h.id),
      env.DB.prepare(`INSERT INTO scores (board, horse, points, ms, fence, at, ride, log) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (board, horse) DO UPDATE SET points = excluded.points, ms = excluded.ms, fence = excluded.fence, at = excluded.at, ride = excluded.ride, log = excluded.log
        WHERE excluded.points > scores.points OR (excluded.points = scores.points AND excluded.ms < scores.ms)`).bind(board, h.id, points, ms, fence, now, ride2, star + write(j.card.log))
    ];
    try {
      await env.DB.batch([env.DB.prepare("INSERT INTO used (ticket, at) VALUES (?1, ?2)").bind(ride2, now), ...onto(0), ...onto(seed), ...look2 !== h.look ? [env.DB.prepare("UPDATE horses SET look = ?1 WHERE id = ?2").bind(look2, h.id)] : []]);
    } catch (e) {
      if (!/UNIQUE|constraint/i.test(e.message)) throw e;
    }
    if (Math.random() < 0.02) await env.DB.batch([
      // now and then, throw out what is no longer needed
      env.DB.prepare("DELETE FROM scores WHERE board > 0 AND board < ?1").bind(weekOf(now) - 4),
      env.DB.prepare("DELETE FROM boards WHERE board > 0 AND board < ?1").bind(weekOf(now) - 4),
      env.DB.prepare("DELETE FROM pars WHERE made <> ?1 OR seed < ?2").bind(made2(env), weekOf(now) - 4),
      env.DB.prepare("DELETE FROM used WHERE at < ?1").bind(now - TICKET - DAY2),
      env.DB.prepare("DELETE FROM tries WHERE since < ?1").bind(now - 2 * DAY2),
      env.DB.prepare("DELETE FROM usage WHERE day < ?1").bind(new Date(now - 60 * DAY2).toISOString().slice(0, 10))
    ]);
  }
  const s = await standing(env, 0, h.id), w = await standing(env, seed, h.id);
  return { points, ms, fence, place: s.me?.place ?? null, of: s.of, best: s.me?.points ?? 0, better: s.me?.ride === ride2, rows: s.rows, week: { seed, place: w.me?.place ?? null, of: w.of, best: w.me?.points ?? 0, better: w.me?.ride === ride2, rows: w.rows } };
}
async function standing(env, board, horse) {
  const from = "FROM scores s JOIN horses h ON h.id = s.horse WHERE s.board = ?1", cols = "s.horse, h.name, h.look, s.points, s.ms, s.fence, s.at, s.ride", q = (sql, ...a) => env.DB.prepare(sql).bind(board, ...a), key = (r) => [-r.points, r.ms, r.at, r.horse];
  const [{ results: top }, { results: [count] }] = await env.DB.batch([q(`SELECT ${cols} ${from} ORDER BY -s.points, s.ms, s.at, s.horse LIMIT ${LIST2}`), q("SELECT n FROM boards WHERE board = ?1")]), list = top.map((r, i) => ({ place: i + 1, ...r }));
  let me = horse && list.find((r) => r.horse === horse);
  if (horse && !me && (me = await q(`SELECT ${cols} ${from} AND s.horse = ?2`, horse).first())) me = { place: (await q("SELECT COUNT(*) AS n FROM scores WHERE board = ?1 AND (-points, ms, at, horse) < (?2, ?3, ?4, ?5)", ...key(me)).first()).n + 1, ...me };
  if (me && me.place >= LIST2) {
    const next = async (side, way, place) => {
      const r = await q(`SELECT ${cols} ${from} AND (-s.points, s.ms, s.at, s.horse) ${side} (?2, ?3, ?4, ?5) ORDER BY -s.points ${way}, s.ms ${way}, s.at ${way}, s.horse ${way} LIMIT 1`, ...key(me)).first();
      if (r) list.push({ place, ...r });
    };
    if (me.place > LIST2 + 1) await next("<", "DESC", me.place - 1);
    if (me.place > LIST2) list.push(me);
    await next(">", "ASC", me.place + 1);
  }
  return { me, of: count?.n || 0, rows: list.map(({ place, horse: id, name, look: look2, points, ms, fence }) => ({ place, name, points, ms, fence, look: look2, ...id === horse && { me: true } })) };
}
async function table(env, me, b) {
  const week = weekOf(Date.now()), c = b.name ? checkName(b.name) : {}, h = c.key && await find(env, c.key), { rows, of } = await standing(env, b.when === "week" ? week : 0, h?.owner === me ? h.id : "");
  return { rows, of, seed: week, ends: weekStarts(week + 1) };
}
var DOES = { begin: (env, me) => begin(env, me), finish: (env, me, b) => finish(env, me, b), table: (env, me, b) => table(env, me, b), claim, rename, look, bring, giveup: (env, me, b) => giveUp(env, me, b), horses: (env, me) => horses(env, me) };
async function rank(req, env, what, b) {
  if (!Object.hasOwn(DOES, String(what))) throw new Say("Not found.", 404);
  if (!/^[0-9a-f]{32}$/.test(words(b.key)) || ["name", "to", "look", "code", "next", "ticket", "log", "when"].some((k) => b[k] != null && typeof b[k] !== "string")) throw new Say("Not understood.");
  return DOES[what](env, (await sha("clear round key " + b.key)).slice(0, 32), b, req);
}

// parts/net/server/worker.js
var SITE = /^https:\/\/((www\.)?raafays\.(com|co\.uk)|raafays\.vercel\.app)$/;
var HERE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
var DAY3 = 864e5;
var ALLOWED = 2e6;
var SOON = { allowUnconfirmed: true };
var BYE = 4e3;
var today = (now) => new Date(now).toISOString().slice(0, 10);
var Ride = class extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    const kv = ctx.storage.kv, now = Date.now(), room2 = kv.get("room");
    this.sockets = /* @__PURE__ */ new Map();
    this.alarmAt = 0;
    this.count = 0;
    this.room = new Room({
      send: (id, d) => this.post(this.sockets.get(id), d),
      all: (d, not) => {
        for (const [id, ws] of this.sockets) if (id !== not) this.post(ws, d);
      },
      shut: (id, why) => {
        const ws = this.sockets.get(id);
        this.sockets.delete(id);
        if (ws) this.bye(ws, why);
      },
      save: (k, v) => ctx.storage.put(k, v, SOON),
      drop: (k) => ctx.storage.delete(k, SOON),
      clear: () => {
        this.report(true);
        ctx.storage.deleteAlarm();
        ctx.storage.deleteAll();
      },
      alive: (id) => {
        const ws = this.sockets.get(id);
        return ws ? +(ctx.getWebSocketAutoResponseTimestamp(ws) || 0) : 0;
      },
      house: +env.HOUSE || 0,
      rude: (name) => rude(name, env.RUDE),
      dice: () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
    }, room2 ? { room: room2, riders: [...kv.list({ prefix: "r" })].filter(([k]) => k !== "room").map(([, v]) => v) } : {}, now);
    for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment(), x = this.room.riders.get(a?.id);
      if (x) {
        this.sockets.set(a.id, ws);
        x.door = a.door;
        if (a.wire) x.wire = new Uint8Array(a.wire);
      }
    }
    for (const x of this.room.riders.values()) if (!x.went && !this.sockets.has(x.id)) x.went = now;
  }
  post(ws, d) {
    try {
      ws?.send(d);
    } catch {
    }
  }
  bye(ws, why) {
    this.post(ws, JSON.stringify(["bye", why]));
    try {
      ws.serializeAttachment({ gone: 1 });
      ws.close(BYE, why);
    } catch {
    }
  }
  // Afterwards: put the alarm where it is needed, and now and then add up what today has used.
  settle() {
    const at = this.room.due(Date.now());
    if (at && (!this.alarmAt || at < this.alarmAt - 5)) {
      this.alarmAt = at;
      this.ctx.storage.setAlarm(at, SOON);
    }
    if (this.count >= 1e3) this.report();
  }
  async report(all) {
    const n = this.count;
    if (!n) return;
    this.count = 0;
    try {
      const r = await this.env.DB.prepare("INSERT INTO usage (day, messages) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET messages = messages + excluded.messages RETURNING messages").bind(today(Date.now()), n).first(), used = r.messages / +(this.env.ALLOWED || ALLOWED);
      this.room.slow = used < 0.5 ? 1 : used < 0.7 ? 1.5 : 2.2;
      if (!all && this.room.r) this.room.pace();
    } catch (e) {
      console.error("usage", e.message);
    }
  }
  // Called by the front door.
  make(o) {
    const ok = this.room.open(o, Date.now());
    if (ok) this.settle();
    return ok;
  }
  parsOf(seed, rounds) {
    return rounds.map((n) => par(course(seed, n)));
  }
  // for the ranking. Laying out a course is too much work for the front door, which is only given a hundredth of a second
  async fetch(req) {
    const now = Date.now(), open = this.ctx.getWebSockets();
    for (const ws of open) {
      const a = ws.deserializeAttachment();
      if (!a?.id && !a?.gone && now - (a?.at || 0) > 1e4) try {
        ws.close(BYE, "quiet");
      } catch {
      }
    }
    if (!this.room.r) return new Response("gone", { status: 404 });
    if (open.length > 60) return new Response("full", { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ door: req.headers.get("X-Door"), at: now });
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, m) {
    this.count++;
    try {
      this.hear(ws, m, ws.deserializeAttachment(), Date.now());
    } catch (e) {
      console.error(e.stack || e);
    }
    this.settle();
  }
  // nothing that one phone says can stop the ride for the rest
  hear(ws, m, a, now) {
    if (a?.gone) return;
    if (!a?.id) {
      let h = null;
      try {
        h = JSON.parse(m);
      } catch {
      }
      const r = Array.isArray(h) && h[0] === "hi" ? this.room.hello(h[1], a?.door, now) : { bye: "shut" };
      if (r.bye) return this.bye(ws, r.bye);
      const old = this.sockets.get(r.id);
      this.sockets.set(r.id, ws);
      ws.serializeAttachment({ id: r.id, door: a.door });
      if (old && old !== ws) this.bye(old, "moved");
      r.hi();
    } else if (this.sockets.get(a.id) !== ws) return this.bye(ws, "moved");
    else if (typeof m === "string") this.room.text(a.id, m, now);
    else {
      this.room.move(a.id, m, now);
      const w = this.room.riders.get(a.id)?.wire;
      if (w && still(w)) ws.serializeAttachment({ id: a.id, door: a.door, wire: w });
    }
  }
  webSocketClose(ws) {
    const id = ws.deserializeAttachment()?.id;
    if (id && this.sockets.get(id) === ws) {
      this.sockets.delete(id);
      this.room.dropped(id, Date.now());
      this.settle();
    }
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
  alarm() {
    this.alarmAt = 0;
    this.room.tick(Date.now(), true);
    this.settle();
  }
};
var NOT = /[FP][CGH]?[CK]K|CN?T|DCK|NG{1,2}R|KKK|WNK|TW[TNK]|F[G]{1,2}T|PRN|CMM|MF|RPD/;
var pick = () => {
  for (; ; ) {
    const c = Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => LETTERS[v % LETTERS.length]).join("");
    if (!NOT.test(c)) return c;
  }
};
function refuse(why) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.send(JSON.stringify(["bye", why]));
  server.close(BYE, why);
  return new Response(null, { status: 101, webSocket: client });
}
var spent = (e) => /exceeded|free tier|limit/i.test(e.message) ? new Say("That\u2019s all the riding with friends for today. It starts again after midnight.", 503, "busy") : e;
var spare = (e) => {
  if (e instanceof Say) throw e;
  console.error(e.message);
};
async function make(req, env, b) {
  await often(env, "ride " + await address(env, req), 400).catch(spare);
  const used = await env.DB.prepare("SELECT messages FROM usage WHERE day = ?1").bind(today(Date.now())).first("messages").catch(spare);
  if (used > +(env.ALLOWED || ALLOWED) * 0.85) throw spent({ message: "limit" });
  try {
    for (let i = 0; i < 6; i++) {
      const code = pick();
      if (await env.RIDE.getByName(code).make({ code, maker: words(b.pass) })) return { code };
    }
  } catch (e) {
    throw spent(e);
  }
  throw new Say("Couldn\u2019t start a lobby. Try again.", 503);
}
var WRONG = 300;
async function join(req, env, code) {
  if (env.LIMIT && !(await env.LIMIT.limit({ key: "join " + (req.headers.get("CF-Connecting-IP") || "none") })).success) return refuse("wait");
  try {
    const door = await address(env, req), who = "wrong " + door;
    if (await env.DB.prepare("SELECT n FROM tries WHERE who = ?1 AND n >= ?2 AND since > ?3").bind(who, WRONG, Date.now() - DAY3).first().catch(spare)) return refuse("gone");
    const r = await env.RIDE.getByName(code).fetch(new Request("https://ride/", { headers: { Upgrade: "websocket", "X-Door": door } }));
    if (r.status === 101) return r;
    if (r.status !== 404) return refuse("full");
    await often(env, who, 1e9).catch(spare);
    return refuse("gone");
  } catch (e) {
    console.error(e.message);
    return refuse(spent(e) === e ? "wait" : "busy");
  }
}
var worker_default = {
  async fetch(req, env, ctx) {
    const from = req.headers.get("Origin"), ok = from ? SITE.test(from) || env.LOCAL && HERE.test(from) : !!env.LOCAL, u = new URL(req.url), [, what, which] = u.pathname.split("/");
    if (what === "ride" && req.headers.get("Upgrade") === "websocket") {
      const code = cleanCode(which);
      if (!ok) return new Response("Not found.", { status: 404 });
      return CODE.test(code) ? join(req, env, code) : refuse("gone");
    }
    const head = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex", Vary: "Origin", ...ok && from ? { "Access-Control-Allow-Origin": from } : {} }, send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...head, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
    try {
      if (req.method !== "POST" || !ok) throw new Say("Not found.", 404);
      if (env.LIMIT && !(await env.LIMIT.limit({ key: "ask " + (req.headers.get("CF-Connecting-IP") || "none") })).success) throw new Say("Too many tries. Wait a minute.", 429);
      if (+req.headers.get("Content-Length") > 42e3) throw new Say("Too long.", 413);
      const text = await req.text();
      if (text.length > 42e3) throw new Say("Too long.", 413);
      let b;
      try {
        b = JSON.parse(text);
      } catch {
      }
      if (!b || typeof b !== "object") throw new Say("Not understood.");
      if (what === "ride" && !which) return send(await make(req, env, b));
      if (what === "rank") return send({ ...await rank(req, env, which, b), now: Date.now() });
      throw new Say("Not found.", 404);
    } catch (e) {
      if (e instanceof Say) return send({ say: e.message, about: e.about, ...e.more, now: Date.now() }, e.status);
      console.error(e.stack || e.message);
      return send({ error: "The server had a problem." }, 500);
    }
  }
};
export {
  Ride,
  worker_default as default
};
