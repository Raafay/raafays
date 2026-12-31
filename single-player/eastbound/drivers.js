// How everyone else drives: who they are, how they follow, overtake, join, leave and make mistakes, and what goes wrong up ahead.
// Nothing is drawn in here, so it also runs in plain node, which is how it is tested. The pictures are in traffic.js.
//
// Lanes are counted from the outside: 0 is the fast lane next to the middle of the road, the highest number is the slow lane.
// A slip road is lane SLIP and the hard shoulder is lane -1. Everything is in metres and seconds.
export const MPH = .44704, RIGHT = 5.475, SLIP = 6
const G = 16, BACK = 640, PAST = 1600 // the road is looked at every 16 metres, from a little before the start to a little past the finish
const HALF = .36, NOSE = 1           // the rider: half the width, and how far the bike reaches fore and aft
const CELL = .25, SLICE = .25, X0 = -20, CELLS = 110 // the grid used to check there is always a way through

// wide, long, tall and where the middle is, measured from the models. For when there are no models to measure, as in node.
export const SIZES = {
  hatch: [1.637, 3.967, 1.352, .005], compact: [1.511, 3.269, 1.315, .006], saloon: [1.825, 4.371, 1.342, .006], estate: [1.833, 4.394, 1.38, .006], suv: [1.944, 4.629, 1.733, .001],
  mpv: [1.756, 4.619, 1.763, .005], fourby: [1.842, 3.939, 1.57, 0], coupe: [1.771, 4.251, 1.278, .006], hgv: [2.55, 16.516, 3.995, -.004], van: [2.04, 5.99, 2.508, -.025],
  luton: [2.24, 6.725, 3.296, -.013], coach: [2.55, 12.392, 3.715, .084], caravan: [2.24, 6.31, 2.617, .145], works: [2.5, 9.21, 3.895, -.001]
}
const PAINTS = [[.60, .61, .61], [.60, .61, .61], [.018, .019, .021], [.018, .019, .021], [.018, .019, .021], [.10, .105, .11], [.10, .105, .11], [.24, .25, .255], [.24, .25, .255], [.030, .055, .16], [.018, .035, .10], [.36, .018, .018], [.22, .010, .012], [.045, .11, .22], [.03, .07, .05], [.30, .28, .23], [.42, .10, .015]]
const VANS = [[.62, .62, .61], [.62, .62, .61], [.62, .62, .61], [.24, .25, .255], [.018, .019, .021], [.03, .055, .16]]
const CABS = [[.60, .61, .61], [.36, .018, .018], [.03, .06, .20], [.02, .02, .022], [.03, .10, .06], [.50, .22, .01]]
const WHITE = [.62, .62, .61], AMBER = [.60, .42, .01], HIVIS = [.66, .68, .03]
export const CARS = ['hatch', 'hatch', 'hatch', 'compact', 'saloon', 'saloon', 'estate', 'suv', 'suv', 'mpv', 'fourby', 'coupe']

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)
// Numbers that look random but come out the same every time for the same seed, so a test ride can be repeated.
export const random = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

// How the ride feels: p runs from 0 at the start line to 1 at the finish, however long the road is.
export function mood(p) {
  const k = clamp(p || 0, 0, 1), up = (a, b) => a + (b - a) * k
  return {
    p: k,
    crowd: up(.85, 1.5), lorries: up(.95, 1.25),                 // how much traffic, against an ordinary daytime
    fidget: up(.06, .50), late: up(.10, .40),                    // changing lanes for no good reason, and leaving it late to come off
    blind: up(.06, .60), kind: up(.50, .22), hot: up(.08, .24), jam: up(.06, .17),  // who doesn't see the bike, who moves over for it, who has a temper, and how much slower rush hour is
    mute: up(.06, .34), signal: up(1.9, .85),                    // who doesn't signal, and how many seconds the others do
    hug: up(.10, .32), sway: up(.04, .14), tail: up(.10, .28), hush: up(1, .4), settled: up(2.4, 1.4), // seconds before the bike arrives when everyone stops shuffling about
      // on the white line, wandering, too close to the one in front
    grace: { react: up(.85, .45), side: up(3.2, 5.6), room: up(.40, .12) }, // what the rider is always left: time to react, how fast they must move across, space each side
    open: { react: .2, side: up(3.2, 5.6), room: up(.40, .12) }             // the same, for things they can already see
  }
}

// A quiet morning, for the chilled ride: plenty of room, and nobody in a hurry.
export const CALM = { ...mood(0), crowd: .5, lorries: .8, fidget: .03, late: .04, blind: 0, kind: .85, hot: 0, jam: 0, mute: 0, signal: 2.2, hug: .05, sway: .02, tail: 0 }

// What the Department for Transport counted in 2025 on the stretch after each junction (on the A406, after each point in kilometres):
// thousands of vehicles a day both ways, lorries %, vans %. From roadtraffic.dft.gov.uk, Open Government Licence v3.0.
const COUNTS = {
  a406: '0 39 3 18,1.1 26 4 19,2.4 31 5 19,4.6 88 5 21,6 102 5 21,8.2 117 5 22,10.9 78 5 23,11.4 66 4 18,12 102 4 22,12.6 82 3 20,13.4 74 3 21,14.9 78 4 21,17.4 92 4 21,19.9 45 5 23,21.9 66 4 23,23.7 86 3 21,25 98 3 20,26.1 102 4 22,27.9 115 4 20,29.6 124 4 21,31.1 150 3 19,32.6 112 5 18,34.2 123 5 21,35 97 5 19,37 120 5 18,40.2 108 5 18',
  m62: '4 62 4 17,5 78 3 17,6 109 8 17,7 104 11 19,8 129 10 18,9 130 11 17,10 120 13 20,11 130 11 20,12 201 9 17,13 167 10 17,14 170 12 25,15 172 11 18,16 177 10 21,17 167 11 20,18 145 14 20,19 144 12 19,20 119 14 21,21 106 15 21,22 109 16 19,23 104 16 19,24 112 13 20,25 124 13 18,26 150 12 21,27 118 15 18,28 133 14 20,29 112 14 19,30 112 15 18,31 107 14 18,32 87 17 20,32a 73 18 18,33 66 22 20,34 60 22 21,35 61 16 20,36 54 14 15,37 45 15 20',
  m25: '1b 134 13 23,2 131 13 24,3 119 8 23,4 106 8 22,5 127 10 23,6 144 10 20,7 154 9 18,8 153 8 17,9 142 9 17,10 159 8 25,11 160 8 16,12 193 7 16,13 210 9 21,14 213 7 17,15 209 11 21,16 167 12 20,17 179 8 20,18 170 8 20,19 146 9 19,20 168 9 21,21 151 13 21,21a 145 13 21,22 137 14 21,23 148 14 22,24 158 14 22,25 134 14 21,26 120 16 21,27 144 18 25,28 135 18 20,29 131 21 19,30 80 16 21,31 122 15 22'
}

// A plain three-lane motorway, for when no road has been given.
const PLAIN = { length: 4000, at: () => ({ n: 3, lanes: 3, lw: 3.65, right: RIGHT, left: -RIGHT, shoulder: 3.3, outer: -8.775, gap: 3.45, n2: 3, shoulder2: 3.3, limit: 70, lit: 0, tunnel: 0, bridge: 0, divider: 1, slip: null }) }

// The whole road, looked over once when it is given to us, so that asking about any part of it afterwards costs next to nothing.
export class Survey {
  constructor(road) {
    const far = Math.min(road.length > 0 ? road.length : 4000, 4e5), n = this.count = Math.ceil((BACK + far + PAST) / G) + 1, F = v => new Float32Array(n).fill(v || 0), B = () => new Uint8Array(n), o = {}
    Object.assign(this, { road, lanes: B(), n2: B(), kind: B(), join: B(), paint: B(), calm: B(), solo: B(), thick: F(), lw: F(), edge: F(), side: F(), gap: F(), lim: F(), pace: F(), bend: F(99), cam: F(99), sx: F(), sw: F(), sh: F(), busy: F(), big: F(.1), vans: F(.2) })
    for (let i = 0; i < n; i++) {
      const s = i * G - BACK, r = road.at(s, o), p = r.slip
      this.lanes[i] = clamp(r.lanes ?? Math.floor(r.n + .12), 1, 6); this.n2[i] = clamp(Math.floor((r.n2 ?? 3) + .3), 0, 6); this.lw[i] = r.lw || 3.65; this.edge[i] = r.left; this.side[i] = r.shoulder || 0; this.gap[i] = r.gap ?? 3.45
      this.paint[i] = !r.divider || r.gap < 1.5 ? 1 : 0; this.calm[i] = r.tunnel > .5 ? 1 : 0; this.solo[i] = this.paint[i] && this.lanes[i] < 2 ? 1 : 0; this.lim[i] = this.pace[i] = (r.limit || 70) * MPH
      if (p) { this.kind[i] = p.kind === 'on' ? 2 : 1; this.join[i] = p.joined ? 1 : 0; this.sx[i] = p.x; this.sw[i] = p.w; this.sh[i] = p.h || 0 }
      // how fast an ordinary driver takes the bend. The road may say how sharp it is, or how fast a bike could take it
      if (road.quickest) this.bend[i] = Math.min(99, .54 * road.quickest(s)); else if (r.bend) this.bend[i] = Math.min(99, Math.sqrt(3 / Math.abs(r.bend)))
      this.busy[i] = (this.lanes[i] > 3 ? 1 : this.lanes[i] > 2 ? .88 : .72) + (r.lit ? .08 : -.05) - .2 * (r.moor || 0)
    }
    const at = this.at = i => i * G - BACK, lanes = this.lanes
    // people slow down before a bend, a lower limit or a camera, not when they get to it
    const things = road.things || []; for (const t of things) if (t.k === 'cam') for (let i = this.i(t.s - 60); i <= this.i(t.s + 10); i++) this.cam[i] = Math.min(this.cam[i], (t.lim ? t.lim * MPH : this.lim[i]) * 1.03)
    for (const [a, slow] of [[this.bend, 1.3], [this.pace, .8], [this.cam, 2.1]]) for (let i = n - 2; i >= 0; i--) a[i] = Math.min(a[i], Math.sqrt(a[i + 1] ** 2 + 2 * slow * G))
    // where each lane comes to an end: 1e9 if it never does, -1e9 where there is no such lane
    this.ends = [0, 1, 2, 3, 4, 5].map(k => { const e = F(); let end = 1e9; for (let i = n - 1; i >= 0; i--) if (lanes[i] <= k) { end = at(i); e[i] = -1e9 } else e[i] = end; return e })
    // the slip roads: where they start, the part beside us with only a broken line between, and where they go out of sight
    this.offs = []; this.ons = []
    for (let i = 0, z; i < n; i = z + 1) {
      z = i; const k = this.kind[i]; if (!k) continue; while (z + 1 < n && this.kind[z + 1] === k) z++
      const beside = j => this.join[j] && this.sw[j] > 1.8, off = k === 1; let a = -1, b = -1
      if (off) { for (let j = i; j <= z && a < 0; j++) if (beside(j)) a = j; if (a >= 0) { b = a; while (b < z && (beside(b + 1) || b + 2 <= z && beside(b + 2))) b++ } }
      else { for (let j = z; j >= i && b < 0; j--) if (beside(j)) b = j; if (b >= 0) { a = b; while (a > i && (beside(a - 1) || a - 2 >= i && beside(a - 2))) a-- } }
      if (a >= 0 && b > a) {
        const q = { off, from: at(i), a: at(a), b: at(b), to: at(z), next: -1, share: .16, newest: null, k: -1 }
        if (off) { const j = Math.max(0, a - 8); q.drop = lanes[j] > lanes[Math.min(n - 1, b + 6)]; if (q.drop) { q.k = lanes[j] - 1; q.end = this.ends[q.k][j]; if (q.end < q.a - 90 || q.end > q.b + 60) { q.drop = false; q.k = -1 } } this.offs.push(q) }
        else { let j = b, most = 0; for (let m = b; m <= Math.min(n - 1, b + 8); m++) if (lanes[m] > most) { most = lanes[m]; j = m } q.gain = most > lanes[Math.max(0, a - 4)]; q.k = most - 1; q.lasts = q.gain && this.ends[most - 1][j] - at(b) > 320; this.ons.push(q) } // does it turn into a new lane, and does that lane last?
      }
      for (let j = 1; j < 9; j++) { if (i - j >= 0 && !this.kind[i - j]) { this.sx[i - j] = 2 * this.sx[i - j + 1] - this.sx[Math.min(n - 1, i - j + 2)]; this.sh[i - j] = this.sh[i] } if (z + j < n && !this.kind[z + j]) { this.sx[z + j] = 2 * this.sx[z + j - 1] - this.sx[Math.max(0, z + j - 2)]; this.sh[z + j] = this.sh[z] } } // so nothing jumps at the ends
    }
    this.lights = things.filter(t => t.k === 'signal' || t.k === 'cross' && t.signals).map(t => t.s)
    this.count_(road); this.crowds()
  }
  // Real traffic counts where we have them.
  count_(road) {
    const rows = COUNTS[road.id]; if (!rows) return; const name = q => String(q).toLowerCase().replace(/^j/, ''), told = new Map(rows.split(',').map(r => { const [k, ...v] = r.split(' '); return [k, v.map(Number)] })), home = road.home || (s => s) // counts go by the road file, whichever way round we are riding it
    const J = (road.junctions || []).filter(j => told.has(name(j.ref))).map(j => [home(j.s), told.get(name(j.ref))]), list = (J.length ? J : [...told].map(([km, v]) => [+km * 1000, v])).sort((a, b) => a[0] - b[0]), first = told.values().next().value
    for (let i = 0; i < this.count; i++) { const s = home(this.at(i)) + G; let v = first; for (const q of list) if (q[0] < s && q[0] > 0) v = q[1]; else if (q[0] >= s) break; this.busy[i] = v[0] * .0271 / this.lanes[i]; this.big[i] = v[1] / 100; this.vans[i] = v[2] / 100 }
  }
  // Busier round junctions and lights, with slow ebbs and flows that always fall in the same places.
  crowds() {
    const n = this.count, b = this.busy, near = new Float32Array(n); for (const q of this.ons) for (let i = this.i(q.a - 500); i <= this.i(q.b + 700); i++) near[i] = Math.max(near[i], 1 - Math.abs(this.at(i) - q.b) / 800); for (const s of this.lights) for (let i = this.i(s - 400); i <= this.i(s + 100); i++) near[i] = Math.max(near[i], .6)
    const lump = q => { const r = random(q * 7919 + 13); r(); return r() }; let run = b[0]
    for (let i = 0; i < n; i++) { run += (b[i] - run) * .035; const q = this.at(i) / 1300, k = Math.floor(q); b[i] = clamp(run * (1 + .16 * near[i] + .26 * (mix(lump(k), lump(k + 1), ease(q - k)) - .5)), .42, 1.35); const town = clamp((28 - this.lim[i]) / 8, 0, 1); if (b[i] < 1.02) b[i] += (1.02 - b[i]) * .62 * town // town roads are never really quiet
      this.thick[i] = town * clamp((b[i] - .45) / .5, 0, 1) } // thick: how much it feels like rush hour in town
  }
  i(s) { return clamp((s + BACK) / G | 0, 0, this.count - 2) }
  part(a, s) { const f = clamp((s + BACK) / G, 0, this.count - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i) }
  across(lane, s) { return lane === SLIP ? this.part(this.sx, s) : RIGHT - this.part(this.lw, s) * (lane + .5) }
  // The next place to come off after s, if it is near.
  nextOff(s) { for (const q of this.offs) if (q.b > s + 30) return q; return null }
}

// How hard whatever is `gap` metres ahead doing `v` presses on a driver: 1 is enough to stop them pulling away, more makes them brake.
const press = (c, gap, v, T) => { const want = 2.2 + Math.max(0, c.v * T + c.v * (c.v - v) / (2 * Math.sqrt(c.pull * 3))); return (want / Math.max(gap, .4)) ** 2 }
const sits = (o, lane) => o.lane === lane || o.go === lane // in this lane, or on the way into it

export class Drivers {
  constructor(size) {
    this.size = size || Object.fromEntries(Object.entries(SIZES).map(([k, [wide, long, tall, mid]]) => [k, { wide, long, tall, mid }]))
    this.road = null; this.view = null; this.rain = 0; this.id = 0; this.t = 0; this.now = mood(0); this.shown = null; this.ticks = 0
    const f = () => new Float32Array(200); this.hits = { n: 0, c: [], t0: f(), t1: f(), x: f(), h: f(), m: f(), w: f(), T: f() }; this.open = new Uint8Array(CELLS); this.spare_ = new Int16Array(CELLS)
    this.seed(Math.random() * 4294967296); this.reset(0)
  }
  static mood(p) { return mood(p) }
  seed(n) { this.rand = random(n); return this }
  rnd(a, b) { return a + this.rand() * (b - a) }
  pick(a) { return a[this.rand() * a.length | 0] }
  odds(p) { return this.rand() < p }
  about() { return (this.rand() + this.rand() + this.rand()) / 1.5 - 1 } // mostly close to 0, never past -1 or 1

  // Start afresh at s, with nothing at all on the first 200 metres.
  reset(s) {
    const road = this.road || PLAIN; if (!this.view || this.view.road !== road) this.view = new Survey(road)
    if (this.flow) return this.flow.reset(this, s); this.all = []; this.other = []; this.events = []; this.cones = []; this.shown = null; this.live = null
    this.laid = [0, 1, 2, 3, 4, 5].map(() => s + 206 + this.rnd(0, 60)); this.laid2 = this.laid.map(() => s - 150 + this.rnd(0, 60)); this.tail = this.laid.map(() => this.rnd(20, 90)); for (const q of this.view.ons) { q.next = -1; q.newest = null }
    this.first = new Array(7).fill(null); this.last = new Array(7).fill(null); this.rear = new Array(7).fill(null); this.ahead2 = new Array(7).fill(null)
    this.nextEvent = s + this.rnd(1100, 1800); this.lastEvent = ''; this.din = 0; this.fell = -1; this.lying = []; this.seen = 1; this.was = null; this.slide = 0; this.check = 0
    this.now = this.calm ? CALM : mood(this.progress(s)); this.me = { s, x: 0, v: 20, live: false }; this.fill({ s, x: 0, v: 20, live: true }, this.now); this.sort(this.all)
  }
  progress(s) { return this.road && this.road.progress ? this.road.progress(s) : 0 }
  sort(A) { for (let i = 1; i < A.length; i++) { const c = A[i]; let j = i - 1; while (j >= 0 && A[j].s > c.s) { A[j + 1] = A[j]; j-- } A[j + 1] = c } } // nearly in order already, so this is quick

  // ---------- who is out there ----------
  make(type, o) {
    const z = this.size[type] || this.size.hatch, R = this.rand, hgv = type === 'hgv', coach = type === 'coach', van = type === 'van' || type === 'luton'
    return Object.assign({
      id: this.id++, type, s: 0, x: 0, y: 0, v: 25, lane: 1, wide: z.wide, broad: z.wide, long: z.long, tall: z.tall, mid: z.mid,
      paint: hgv ? this.pick(CABS) : van ? this.pick(VANS) : coach ? WHITE : this.pick(PAINTS), livery: hgv ? R() * 4 | 0 : 0, plate: R() * 8 | 0, dirt: hgv || coach || van ? this.rnd(.4, 1) : this.rnd(.05, .75), lights: R() < .5, flash: false, patrol: 0, card: null,
      turn: 0, lean: 0, ind: 0, brake: false, hazard: false, still: false, loose: false, tow: null, trail: null,
      eager: 1, top: 60, T: 1.2, pull: 1.5, nerve: 1, quick: 1.5, big: hgv || coach, hog: false, blind: false, kind: false, tells: true, temper: R() * .7, // what sort of driver
      off: 0, u: 0, drift: this.rnd(-.2, .2), sway: .07, wander: R() * 9, aside: null, asideTo: 0,       // where in the lane they sit
      go: -1, tx: null, wait: 0, must: false, hold: this.rnd(.4, 5), acc: 0, let: null, letTo: -99, nudge: 0, nudgeTo: 0, boost: 0, dab: 0, dabTo: 0, warnTo: 0, // what they are doing about it
      out: null, asked: null, notice: this.rnd(280, 900), slip: null, todo: null, pester: 0, pestered: 0, awareTo: 0, giving: false, makeWay: 0, siren: 0, kept: 0, dodge: 0, flee: 0, from: null, most: 99, stopped: false, wreck: false, blue: false, done: false, at: -1,
      passed: false, near: 9, clip: false, whoosh: false // for the rider to keep count with
    }, o)
  }
  // Give a driver a character. f is where they turned up: 0 in the fast lane, 1 in the slow lane.
  person(c, f, M, fast) {
    const n = () => this.about(); c.eager = 1.125 - .225 * f + n() * .09; c.T = 1.25 + n() * .45; c.pull = 1.5 + n() * .4; c.nerve = 1 + n() * .12; c.blind = this.odds(M.blind); c.kind = !c.blind && this.odds(M.kind); c.tells = !this.odds(M.mute); if (this.odds(M.hot)) c.temper = this.rnd(.7, 1)
    if (f > 0 && f < 1 && fast && this.odds(.17)) { c.hog = true; c.eager = this.rnd(.88, .97) } // sits in the middle whatever happens
    if (this.odds(M.tail * (1.5 - f))) { c.T = this.rnd(.35, .6); c.eager += .04; c.temper = Math.max(c.temper, .5) }
    if (c.type === 'van') { c.eager += .02; c.T *= .85 } else if (c.type === 'luton') { c.top = 28; c.pull = 1; c.quick = 1.3 }
    if (c.type === 'hgv') { c.top = 25.05 + n() * .5; c.eager = .99 + n() * .04; c.pull = .55; c.T = this.rnd(1, 1.9); c.quick = 1.05; c.hog = false } // held to 56 mph
    else if (c.type === 'coach') { c.top = 27.6; c.eager = Math.min(c.eager, 1); c.pull = .8; c.quick = 1.15 }
    return c
  }
  // Plenty of people drive right on the white line, and a few wander about.
  settle(c, lw, M) { const room = (lw - c.wide) / 2; c.drift = clamp(c.drift, -room * .5, room * .5); if (this.odds(M.hug)) c.drift = (this.odds(.5) ? -1 : 1) * Math.max(0, Math.min(room, this.lean(c, lw)) - this.rnd(.02, .16)); else if (this.odds(M.sway)) c.sway = room * this.rnd(.6, .9); c.off = c.drift; return c }

  // How far to one side of a lane this wide they can sit and still leave a bike a way past somebody in the middle of the next one.
  lean(c, lw) { return Math.max(.05, lw - (c.broad + 1.85) / 2 - HALF * 2 - .26) }

  // Keep the road supplied, ahead and, when the rider is slower than the traffic, behind.
  fill(me, M) {
    const V = this.view, here = V.i(me.s), far = me.s + (V.lim[here] > 26 ? 980 : 800 - 120 * V.thick[here]), full = this.all.length > 170
    for (let k = 0; k < 6; k++) {
      const top = this.first[k]; let at = this.laid[k]; if (top) at = Math.max(at, top.s + top.long / 2 + 4 + top.v * .8); at = Math.min(at, far + 120)
      while (at < far && !full) { const i = V.i(at); if (V.ends[k][i] - at < 150) { at += G; continue } at = this.enter(k, at, i, M) }
      this.laid[k] = at
    }
    for (const q of V.ons) if (q.b > me.s + 60 && q.from < me.s + 1050) this.joiners(q, me, M)
    for (let k = 0; k < V.lanes[here]; k++) { // catching the rider up from behind
      const back = this.rear[k], s = me.s - 205, i = V.i(s), f = V.lanes[i] > 1 ? k / (V.lanes[i] - 1) : 1, v = V.pace[i] * (1.1 - .22 * f); if (v < me.v + 1.5 || s < -BACK || V.lanes[i] <= k || full || back && back.s - back.long / 2 < s + 9 + this.tail[k]) continue
      const c = this.person(this.make(this.kindFor(k, i, M), { lane: k }), f, M, V.lim[i] > 26); c.s = s; this.settle(c, V.lw[i], M); c.v = Math.min(c.top, v, back ? back.v + 3 : 99); c.x = V.across(k, s) + c.off; this.all.unshift(c); this.rear[k] = c; this.tail[k] = this.gapFor(k, i, M, c.v, s)
    }
    // the other carriageway
    const lim = V.lim[here]; for (let k = 0; k < 6; k++) while (this.laid2[k] < me.s + 1050) {
      const at = this.laid2[k], i = V.i(at), n = V.n2[i]; if (n <= k) { this.laid2[k] += G; continue }
      const f = n > 1 ? k / (n - 1) : 1, type = this.kindFor(k, i, M, n), c = this.make(type, { lane: k, v: Math.min(type === 'hgv' ? 25 : 99, V.pace[i] * (1.12 - .24 * f + this.about() * .06)), lights: true }); c.top = c.v; c.s = at + c.long / 2; c.off = c.drift; c.x = RIGHT + V.gap[i] + V.lw[i] * (k + .5) + c.off; this.other.push(c)
      this.laid2[k] = at + c.long + [70, 60, 54, 60, 70, 80][k] * Math.max(1, n / 3.4) * this.rnd(.45, 1.9) * lim / 31 / clamp(V.busy[i], .6, 1.1)
    }
  }
  // Lorries keep to the slow lane and, by law, out of the fast lane of a motorway.
  kindFor(k, i, M, lanes = this.view.lanes[i]) {
    const V = this.view, fast = V.lim[i] > 26, r = this.rand(), slow = k === lanes - 1, h = Math.min(.66, V.big[i] * M.lorries * lanes * (slow ? .74 : k === lanes - 2 ? (lanes > 2 ? .24 : .10) : 0))
    if (r < h) return this.odds(fast ? .8 : .42) ? 'hgv' : 'luton'; const q = (r - h) / (1 - h), coach = k ? .02 : 0, van = coach + V.vans[i] * (slow ? 1 : k ? 1.1 : .85), tow = van + (fast && k ? .022 : 0)
    return q < coach ? 'coach' : q < van ? 'van' : q < tow && lanes > 1 ? 'tow' : this.pick(CARS)
  }
  // The space in front of the next one along: small when it is busy, and people do tend to bunch up.
  gapFor(k, i, M, v, at) {
    const V = this.view, lanes = V.lanes[i], f = lanes > 1 ? k / (lanes - 1) : .5, late = ease(clamp((M.p - .5) / .45, 0, 1)), busy = mix(V.busy[i], Math.max(V.busy[i], 1), late), load = busy * M.crowd, tilt = clamp(1 - load / 1.15, -.12, .75)
    const thick = V.thick[i], flow = Math.min(2000 + 150 * thick, 1200 * load * (1 + .55 * thick) * (1 + (2 * f - 1) * tilt)) / 3600, least = 3 + (.42 - .08 * thick) * v, mean = Math.max(least + 5, v / flow - 5), q = at / 240, n = Math.floor(q), bump = m => { const r = random(m * 31 + 7); r(); return r() }, wave = mix(bump(n), bump(n + 1), ease(q - n)) * 2 - 1
    return least + (mean - least) * Math.min(3.2, -Math.log(1 - this.rand())) * 1.04 * (1 - .5 * wave)
  }
  // Someone new in lane k with their back bumper at `at`. Returns where the next one may go.
  enter(k, at, i, M) {
    const V = this.view, lanes = V.lanes[i], f = lanes > 1 ? k / (lanes - 1) : 1, fast = V.lim[i] > 26; let v = 99, close = 0
    for (const e of this.events) {
      if (at < e.s0 - 330 || at > e.s1 + 30) continue
      if ((e.kind === 'works' || e.kind === 'stopped') && e.lane === k && at > e.s0 - 130) return e.s1 + this.rnd(25, 90)
      if (e.kind === 'convoy' && !e.cars.length && k === lanes - 1 && at > e.s0) return this.sendConvoy(e, k, at, i)
      if (e.kind === 'queue' && !e.gone && at < e.s1) { v = Math.sqrt(e.v * e.v + 3 * Math.max(0, e.s0 - at)); if (at > e.s0) { close = this.rnd(1.8, e.red ? 3.5 : 7); if (e.red && at > e.s1 - 20) return e.s1 + this.rnd(30, 120) } }
    }
    let type = this.kindFor(k, i, M); const tow = type === 'tow', c = this.person(this.make(tow ? this.pick(['suv', 'estate', 'fourby']) : type, { lane: k }), f, M, fast)
    this.settle(c, V.lw[i], M); c.s = at + c.long / 2; if (tow) this.hitch(c, at)
    c.v = Math.min(v, c.top, V.pace[i] * c.eager * (1 - M.jam * V.thick[i]), V.bend[i] * c.nerve); const more = this.behind(k, at, c.v) - at; if (more > 0) { c.s += more; if (c.trail) c.trail.s += more } // whoever is behind needs time to slow down
    if (c.trail) c.trail.v = c.v; c.x = V.across(k, c.s) + c.off; this.all.push(c); this.first[k] = c
    return c.s + c.long / 2 + (close || this.gapFor(k, i, M, Math.max(c.v, 8), at))
  }
  behind(k, at, v) { const top = this.first[k]; return top ? Math.max(at, top.s + top.long / 2 + 4 + Math.max(0, top.v * top.v - v * v) / 5) : at }
  hitch(c, at) { const q = this.make('caravan', { lane: c.lane, tow: c, plate: c.plate, off: c.off }); q.s = at + q.long / 2; c.s = q.s + 3.7 + c.long / 2; c.trail = q; c.broad = q.wide; const room = Math.max(0, (this.view.lw[this.view.i(at)] - q.wide) / 2 - .02); c.drift = c.off = q.off = clamp(c.drift, -room, room); c.sway = Math.min(c.sway, room * .5); c.top = 26.8; c.eager = Math.min(c.eager, .96); c.pull = .9; c.quick = 1.1; c.T += .3; q.x = this.view.across(c.lane, q.s) + c.off; q.v = c.v; this.all.push(q) }
  // People coming down a slip road towards us.
  joiners(q, me, M) {
    const V = this.view, busy = V.busy[V.i(q.b)] * M.crowd, add = back => { // someone with their back bumper here
      const i = V.i(back), type = this.odds(V.big[i] * .8) ? 'hgv' : this.odds(V.vans[i]) ? 'van' : this.pick(CARS), c = this.person(this.make(type, { lane: SLIP, slip: q }), this.rnd(.2, 1), M, V.lim[i] > 26), s = c.s = back + c.long / 2; c.v = Math.min(c.top, clamp(13 + (s - q.from) * .05, 13, 24)); this.settle(c, Math.max(3, V.sw[i]), { hug: 0, sway: 0 }); c.x = V.across(SLIP, s) + c.off; c.y = V.part(V.sh, s); this.all.push(c); q.newest = c; return s + c.long / 2
    }
    if (q.next < 0) { q.next = this.t + this.rnd(1, 5) / busy; for (let s = q.from + this.rnd(0, 60); s < Math.min(q.b - 30, Math.max(q.from + 5, q.a)); s += this.rnd(15, 80) / busy) if (s > me.s + 230) s = add(s); return } // some are on their way already
    if (this.t < q.next || q.from < me.s + 330) return; const c = q.newest; if (!c || c.s - c.long / 2 > q.from + 28 || c.lane !== SLIP) add(q.from); q.next = this.t + this.rnd(1.6, 6) / busy
  }

  // ---------- one small step of time ----------
  // me: where the rider is, { s, x, v, live }. p: how far through the ride, 0 to 1. The road works it out if it isn't given.
  step(dt, me, p = this.progress(me.s)) {
    if (this.shown) return // a replay is showing
    if (this.flow) { this.t += dt; this.me = me; this.mine = me.s; return this.flow.move(this, dt, me) } // riding with others: flow.js has the same traffic for everyone
    const q = Math.round(clamp(p || 0, 0, 1) * 400) / 400; if (this.calm) this.now = CALM; else if (this.now.p !== q || this.now === CALM) this.now = mood(q); const M = this.now, A = this.all, V = this.view; this.fallen(me, dt)
    this.t += dt; this.ticks++; this.mine = me.s; this.me = me
    this.seen = clamp((44 - me.v + V.pace[V.i(me.s)] * .85) / 26, 0, 1) // the slower the bike comes up on them, the more people see it and make room: 1 at 80 mph on a 40 mph road, 0 at 160
    this.din -= this.din * dt / 14; if (this.was != null) this.slide += (clamp((me.x - this.was) / dt, -9, 9) - this.slide) * Math.min(1, dt * 12); this.was = me.x
    this.tend(me); this.fill(me, M); this.sort(A); this.first.fill(null); this.last.fill(null); this.follow(me)
    for (let i = A.length - 1; i >= 0; i--) this.drive(A[i], i, dt, me, M)
    for (let k = 0; k < 7; k++) this.rear[k] = this.last[k]
    this.oncoming(dt, me)
    for (let k = 0; k < 6; k++) { const i = V.i(this.laid[k]), top = this.first[k]; this.laid[k] += (top ? top.v : V.pace[i]) * dt; this.laid2[k] -= V.pace[i] * dt }
    if ((this.check -= dt) < 0) { this.check = .12; this.keepOpen(me, M) }
    this.tidy(me)
  }
  // Forget whatever the rider has left behind, or who has got too far ahead.
  tidy(me) {
    const A = this.all, O = this.other, gone = c => c.s < me.s - (c.trail ? 235 : 225) || !c.still && c.s > me.s + 1130 || c.done; let j = 0
    for (let i = 0; i < A.length; i++) { const c = A[i]; if (c.tow ? !gone(c.tow) : !gone(c)) A[j++] = c } A.length = j; j = 0
    for (let i = 0; i < O.length; i++) if (O[i].s > me.s - 175) O[j++] = O[i]; O.length = j
    if (this.cones.length && this.cones[0].s < me.s - 260) this.cones = this.cones.filter(c => c.s > me.s - 60); if (this.events.length && this.events[0].s1 < me.s - 230) this.events = this.events.filter(e => e.s1 > me.s - 200)
  }

  drive(c, i, dt, me, M) {
    const V = this.view, last = this.last
    if (c.tow) { const d = c.tow; c.s = d.s - d.long / 2 - 3.7; c.v = d.v; const x = c.x; c.x += (d.x - c.x) * Math.min(1, dt * 2.2); c.turn = Math.atan2(c.x - x, Math.max(c.v, 8) * dt); c.lane = d.lane; c.go = d.go; c.ind = d.ind; c.brake = d.brake; c.hazard = d.hazard; if (c.lane >= 0) last[c.lane] = c; if (c.tx = d.tx, c.go >= 0 && d.tx != null) last[c.go] = c; return }
    if (c.still || c.loose) { if (c.lane >= 0) { last[c.lane] = c } return }
    if (c.out && c.out.k === c.lane && c.tx == null && c.s > Math.min(c.out.end, c.out.a) && V.kind[V.i(c.s)] === 1) { c.slip = c.out; c.lane = SLIP; c.off = c.x - V.across(SLIP, c.s); c.go = -1; c.ind = -1; c.must = false } // their lane has become the slip road
    const k = V.i(c.s), lane = c.lane, nose = c.s + c.long / 2, same = o => o && (o.lane !== SLIP || lane !== SLIP || o.slip === c.slip) ? o : null, lead = same(last[lane]), next = c.tx != null ? last[c.go] : lane === SLIP && c.slip && c.slip.gain && c.s > c.slip.a - 60 ? last[c.slip.k] : null, T = c.T
    // how fast they would like to go here
    let want = Math.min(c.top, V.pace[k] * c.eager, V.bend[k] * c.nerve, c.eager > 1 ? V.cam[k] : 99) * (1 - .07 * this.rain) * (1 - M.jam * V.thick[k]), push = 0; if (c.blue) want = Math.min(V.bend[k] * 1.3, c.top)
    if (lane === SLIP) want = this.slipway(c, k, want)
    for (const e of this.events) {
      if (c.s > e.s1 || c.s < e.s0 - 420 || c.blue) continue; const d = e.s0 - c.s
      if (e.kind === 'queue') { if (e.gone) continue; if (e.red) push = Math.max(push, press(c, e.s1 - nose, 0, T)); else want = Math.min(want, e.v + clamp(d / 330, 0, 1) * Math.max(0, want - e.v)) }
      else if (e.kind === 'works') want = Math.min(want, e.limit * MPH * (.98 + .06 * c.eager)); else if (e.kind === 'stopped') want *= e.lane < 0 ? 1 - .06 * clamp(1 - d / 160, 0, 1) : 1 - .22 * clamp(1 - d / 300, 0, 1)
    }
    if (c.boost > this.t) want *= 1.16; c.wish = want
    // stay behind whoever is in front, in this lane and in the one being moved into
    const back = o => o.s - o.long / 2 - nose
    const over = c.tx != null, out = over && (lead ? Math.abs(lead.x - c.x) > (lead.wide + c.broad) / 2 + .15 : Math.abs(c.off) < V.lw[k] - c.wide / 2 - 1.8); if (c.blue) { push = this.rush(c, i, nose); want = Math.min(want, c.cap) } else if (lead && !out) push = Math.max(push, press(c, back(lead), lead.v, T)); if (next && (next !== lead || out)) push = Math.max(push, press(c, back(next), next.v, T * .8))
    const A = this.all; for (let j = i + 1; j < A.length && j < i + 6; j++) { const o = A[j]; if (o.s - c.s > 40) break; if (o !== lead && o !== next && o.tow !== c && c.tow !== o && Math.abs(o.x - c.x) < (o.wide + c.wide) / 2 + .08) push = Math.max(push, press(c, back(o), o.v, .4)) } // and nobody at all, whatever lane either of them thinks it is in
    if (c.let) { const o = c.let; if (this.t > c.letTo || o.go !== lane || o.tx != null || over) c.let = null; else { const g = back(o); if (g < 1.9) c.let = null; else push = Math.max(push, Math.min(press(c, Math.max(g - 2.6, .8), o.v, T * .7), 3)) } } // letting someone in
    const gone = !over && lane < SLIP && V.ends[lane][k] < 0 && V.lanes[V.i(c.s + 110)] <= lane; if (gone) { want = Math.min(want, 3.5); c.wish = want }
    const end = over || gone || c.out && c.out.k === lane ? 1e9 : lane < SLIP ? Math.min(V.ends[lane][k] < 0 ? 1e9 : V.ends[lane][k], this.shut(lane, c.s)) : c.slip && !c.slip.off && !c.slip.gain ? c.slip.b + 12 : 1e9; if (end - nose < 420) push = Math.max(push, press(c, end - 3 - nose, 0, T * .6))
    // they do try not to run the rider over from behind
    const d = me.s - NOSE - nose; if (me.live && d > -1 && d < 160 && me.v < c.v + 5 && Math.abs(me.x - c.x) < c.wide / 2 + HALF + .28) push = Math.max(push, press(c, d, me.v, Math.max(T, .8)))
    const hard = me.live ? 0 : this.avoid(c, i, nose)
    let acc = Math.min(clamp(c.pull * (1 - (c.v / Math.max(want, .5)) ** 4), -2.2, c.pull), c.pull * (1 - push))
    if (this.t < c.nudgeTo) acc = Math.min(acc + c.nudge, c.nudge > 0 ? 1.8 : 9); if (this.t < c.dabTo) acc = Math.min(acc, c.dab)
    if (hard) acc = Math.min(acc, -hard); c.acc += (clamp(acc, -Math.max(8.5, hard), c.boost > this.t ? 2.4 : c.pull + .4) - c.acc) * Math.min(1, dt * (hard > 6 ? 18 : 6)); c.v = Math.max(0, c.v + c.acc * dt); if (hard && c.v > c.most) c.v = c.most; c.s += c.v * dt
    c.brake = c.acc < -1.1 || c.brake && c.acc < -.35 || c.v < .3; if (c.acc < -4.2 && c.v > 8 && V.lim[k] > 21) c.warnTo = this.t + 3.5; c.hazard = c.warnTo > this.t || c.stopped
    // looking, signalling and moving
    if (c.todo && this.t >= c.todo.at) this.act(c, i, me, M)
    c.hold -= dt; if (c.tx == null) { if (c.go < 0) { if (c.hold < 0 && me.live) this.think(c, i, k, lead, me, M) } else if ((c.wait -= dt) < 0) this.moveOff(c, i, me, M) }
    this.steer(c, i, dt)
    const first = this.first; if (!first[c.lane]) first[c.lane] = c; if (!out || c.tx == null) last[c.lane] = c; if (c.go >= 0) { if (!first[c.go]) first[c.go] = c; if (c.tx != null) last[c.go] = c }
  }
  // Blue lights: down the fast lane, or along the gap in the middle once the others have pulled over.
  rush(c, i, nose) {
    const A = this.all, V = this.view, mid = V.across(0, c.s), lw = V.part(V.lw, c.s); let push = 0, right = 99, left = -99; c.cap = 99
    for (let j = Math.max(0, i - 4); j < A.length; j++) {
      const o = A[j], g = o.s - o.long / 2 - nose; if (o === c || g < -c.long - o.long - 3) continue; if (g > 120) break; if (o.lane > 1 && o.go !== 1) continue
      if (g < 90) { if (o.x > mid - lw * .5) right = Math.min(right, o.x - o.wide / 2); else left = Math.max(left, o.x + o.wide / 2) } if (g > 0 && g < 70 && o.v < c.cap - 11) c.cap = o.v + 11
      if (g > -1 && Math.abs(o.x - c.x) < (o.wide + c.wide) / 2 + .1) push = Math.max(push, press(c, g, o.v, .4))
    }
    c.aside = V.solo[V.i(c.s)] ? .3 : right > 90 ? 0 : clamp((left < -90 ? right - c.wide / 2 - .5 : (left + right) / 2) - mid, -lw, 0); c.asideTo = this.t + 1; return push
  }
  // Sideways: ease in, hold, ease out, the way a real change of lane goes. `off` is how far they are from the middle of the lane they are headed for.
  steer(c, i, dt) {
    const V = this.view, me = this.me, base = c.tx == null ? c.lane : c.go, mid = V.across(base, c.s), ds = c.s - me.s, bike = me.x - c.x, reach = c.long / 2 + 2.5, by = me.live && ds > -reach && ds < reach + Math.max(0, me.v - c.v) * this.now.hush && Math.abs(bike) < c.wide / 2 + 1.7 // the bike is alongside, or just about to be
    if (c.aside != null && this.t > c.asideTo && !by) c.aside = null
    const k = V.i(c.s); let to = c.aside; if (to == null) { const most = this.lean(c, V.lw[k]); to = clamp(c.drift + Math.sin(this.t * (c.sway > .2 ? 1.1 : .5) + c.wander) * c.sway, -most, most); if (c.v < 15 && base < 2 && V.lanes[k] > 1) to = this.filter(c, base, V.lw[k], to) }
    if (V.solo[k] && base === c.lane && c.lane < SLIP) to = Math.min(to, (V.lw[k] - c.broad) * -.38)
    if (c.tx == null && Math.abs(to) > .22 && !c.blue) to = this.beside(c, i, to)
    const d = to - c.off, swerve = c.dodge > this.t, most = swerve ? 4 : c.tx == null && !c.blue ? Math.min(c.quick, .9) : c.quick, still = by && c.tx == null && !swerve && d * bike > 0, u = still ? 0 : clamp(d * (swerve ? 3 : 1.15), -most, most) * Math.max(c.tx != null ? .35 : 0, Math.min(1, c.v / 5)), a = swerve ? 14 : still ? 5 : c.quick > 1.8 ? 3 : 1.7 // nobody drifts into a bike that is right beside them
    c.u += clamp(u - c.u, -a * dt, a * dt); c.off += c.u * dt; const was = c.x; c.x = mid + c.off; if (c.tx != null) c.tx = mid
    c.turn = Math.atan2(base === SLIP ? (c.x - was) / dt : c.u, Math.max(c.v, 8)); c.lean += ((u - c.u) * -.016 - c.lean) * Math.min(1, dt * 4); c.y = base === SLIP ? V.part(V.sh, c.s) : 0
    if (c.tx != null && Math.abs(d) < .4) { c.lane = c.go; c.go = -1; c.tx = null; c.ind = 0; c.must = c.giving = false; c.quick = c.big ? 1.05 : 1.5; c.hold = this.rnd(4, 12); if (c.lane !== SLIP) c.slip = null }
  }
  // In slow traffic there is always a line for bikes between the two outer lanes. Most people lean away from it, and nobody sits in it.
  filter(c, lane, lw, to) { const free = Math.max(0, (lw - c.broad) / 2 - .06), away = Math.min(free, c.big || c.kind || c.wander < 6.5 - 3.5 * this.now.p ? .38 : -.08); return lane ? Math.min(to, -away) : Math.max(to, away) }
  // Keep a little space from anyone alongside on the side they are leaning towards.
  beside(c, i, to) {
    const A = this.all, side = Math.sign(to); for (const step of [1, -1]) for (let j = i + step; j >= 0 && j < A.length; j += step) {
      const o = A[j], ds = Math.abs(o.s - c.s); if (ds > 36) break; const dx = (o.x - c.x) * side; if (dx < 0 || dx > 5 || ds > (o.long + c.long) / 2 + 1.5 + Math.abs(o.v - c.v) * 1.2 || o.tow === c || c.tow === o) continue
      const spare = dx - (o.wide + c.broad) / 2 - (c.dodge > this.t ? .06 : .22); if ((to - c.off) * side > spare) to = c.off + side * spare
    } return to
  }
  // How far ahead lane k is closed off by roadworks or something broken down in it.
  shut(lane, s) { let at = 1e9; for (const e of this.events) if (e.lane === lane && (e.kind === 'works' || e.kind === 'stopped') && s < e.s1 && e.s0 - s < 900) at = Math.min(at, Math.max(e.s0, s)); return at }
  // May this vehicle use lane k here, and will it still be there in a little while?
  allowed(c, lane, k) {
    const V = this.view, lanes = V.lanes[k]; if (lane < 0 || lane >= lanes || V.ends[lane][k] - c.s < 260 || this.shut(lane, c.s) - c.s < 700) return false
    return !(lane === 0 && (c.siren > this.t || lanes > 2 && (c.big || c.trail || c.type === 'luton')))
  }
  // Something has made them want another lane. Start signalling, or just go if they are the sort who doesn't.
  start(c, go, wait, must, quick) { const V = this.view, dx = V.across(go, c.s) - c.x; c.go = go; c.ind = Math.sign(dx) || 1; c.must = !!must; c.wait = wait; if (quick) c.quick = quick; if (!c.tells && !must) { c.wait = 0; c.ind = Math.sign(dx) || 1 } }
  moveOff(c, i, me, M) {
    const V = this.view, k = V.i(c.s), there = c.go === SLIP ? V.kind[k] === 1 && V.join[k] : V.lanes[k] > c.go
    if (there && this.room(c, i, c.go, me, M, c.must ? this.hurry(c, k) : c.giving ? .55 : 0, c.giving)) { c.tx = V.across(c.go, c.s); c.off = c.x - c.tx; return }
    if (c.must && there) { c.wait = .2; this.ask(c, i) } else { c.ind = 0; c.go = -1; c.must = c.giving = false; c.hold = this.rnd(.5, 2) }
  }
  // How badly they need to get over: 0 no rush, 1 now or never.
  hurry(c, k) { const V = this.view, end = c.lane === SLIP ? c.slip ? c.slip.b + 12 : 1e9 : Math.min(V.ends[c.lane][k], this.shut(c.lane, c.s), c.out ? c.out.a + 60 : 1e9); return clamp(1.1 - (end - c.s - 40) / 330, .15, 1) }
  // Whoever is just behind the gap they need may let them in.
  ask(c, i) { const A = this.all, tail = (c.trail || c).s - (c.trail || c).long / 2; for (let j = i - 1; j >= 0; j--) { const o = A[j]; if (tail - o.s > 90) break; const room = tail - o.s - o.long / 2, dv = o.v - c.v; if (o.lane !== c.go || o.tow || o.still || room < 3 + Math.max(0, dv) * .5 + (dv > 0 ? dv * dv / 6 : 0)) continue; if (!o.let && o.temper < .85 && this.t > o.letTo + 9) { o.let = c; o.letTo = this.t + 6 } break } }

  // Doesn't know the bike is there. Fewer are caught out when it isn't coming up so fast.
  sleepy(c) { return c.blind && this.t > c.awareTo && c.temper > this.seen * .5 }
  // Is there room in that lane? push runs from 0, no rush, to 1, desperate.
  room(c, i, lane, me, M, push, giving) {
    const A = this.all, soft = 1 - .75 * push, slow = dv => dv > 0 ? dv * .6 + dv * dv / (9 - 4 * soft) : 0, nose = c.s + c.long / 2, tail = c.trail ? c.trail.s - c.trail.long / 2 : c.s - c.long / 2
    for (let j = i + 1; j < A.length; j++) { const o = A[j]; if (o.s - c.s > 140) break; if (o === c || !sits(o, lane)) continue; const g = o.s - o.long / 2 - nose; if (g < 1.5 + soft * (1 + c.v * .3) + slow(c.v - o.v)) return false; if (o.lane === lane && o.tx == null) break }
    for (let j = i - 1; j >= 0; j--) { const o = A[j]; if (c.s - o.s > 150) break; if (o === c || o.tow === c || !sits(o, lane)) continue; const g = tail - o.s - o.long / 2; if (g < 1.5 + soft * (1.5 + o.v * .3) + slow(o.v - c.v)) return false; if (o.lane === lane && o.tx == null) break }
    return this.spares(c, lane, me, M, giving)
  }
  // Would this move catch the rider out? Careful drivers leave a bike plenty of time. Some don't see it, but nobody is ever left with no way out.
  spares(c, lane, me, M, giving) {
    if (!me.live) return true
    const to = this.view.across(lane, c.s), d = c.s - me.s, reach = c.long / 2 + NOSE, rel = me.v - c.v, wide = c.wide / 2 + HALF, lo = Math.min(c.x, to) - wide, hi = Math.max(c.x, to) + wide, across = me.x > lo - .3 && me.x < hi + .3
    if (c.trail && d > 0 && d < 24 && across && rel > -4) return false
    if (d < -reach) return !(Math.abs(me.x - to) < wide + .5) || -d - reach > 3 + c.v * .4 + Math.max(0, -rel) * 2.5 // the rider is in front
    if (across && d < reach + 2.5) return false // right alongside
    const t = rel > .5 ? (d - reach) / rel : 99; if (t > 10) return true
    if (across && !giving && (t < .8 || !this.sleepy(c) && d < 34 + rel * 1.35)) return false // they judge by how far back the bike is. Nobody expects how fast it might be coming
    if (giving && t < 2.8 && (me.x - c.x) * (to - c.x) > 0 && Math.abs(me.x - c.x) > .6) return false // moving over must not mean moving into the bike
    const m = to - c.x, T = Math.abs(m) / c.quick + .9, tight = this.way(me, M.open); if (tight < 90) return giving && this.way(me, M.open, c, m, 0, T) > tight // it is tight enough already
    return this.way(me, M.grace, c, m, 0, T) > 90 || t > 2.5 && this.way(me, M.grace) < 90 && this.way(me, M.open, c, m, 0, T) > 90
  }

  // ---------- making up their minds ----------
  think(c, i, k, lead, me, M) {
    const V = this.view, lane = c.lane, lanes = V.lanes[k], inside = lanes - 1, R = this.rand; c.hold = this.rnd(.4, 1.3); if (c.blue) return
    if (c.makeWay > this.t && lane === 0 && lanes > 1 && this.allowed(c, 1, k) && this.room(c, i, 1, me, M, .6, true)) { this.start(c, 1, .2, false, 2); c.giving = true; return }
    if (lane === SLIP) { // coming down a slip road: get into the traffic before it runs out
      const q = c.slip; if (!q || q.off || q.lasts) return
      if (c.s > q.a - 25) { this.start(c, inside, this.rnd(.2, 1.1), true); c.hold = 0 } return
    }
    // is this lane about to end, or be closed?
    const end = Math.min(V.ends[lane][k], this.shut(lane, c.s)), soon = end - c.s; const q = V.nextOff(c.s); if (q && q.k === lane && c.out !== q && q.end - c.s < 130) c.out = q // too late to get over, so go where the lane goes
    if (c.out && c.out.k === lane) { if (!c.ind && c.out.a - c.s < 220) c.ind = -1; return }
    if (soon < 0 && lane >= lanes) return V.lanes[V.i(c.s + 110)] > lane ? undefined : this.start(c, inside, .1, true); if (soon < 700 && lanes > 1 && (soon < 330 || this.odds(.45))) return this.start(c, lane ? lane - 1 : 1, this.rnd(.4, M.signal), true)
    // coming off at the next junction? Most get over in good time
    if (q && c.asked !== q && q.a - c.s < c.notice) { c.asked = q; const f = inside ? lane / inside : 1; if (this.odds(q.drop && lane === inside ? .7 : q.share * (.2 + 1.5 * f * f + (M.late - .1) * (1 - f))) && (c.eager < 1.2 || f)) c.out = q }
    if (c.out) {
      const left = inside - lane, dist = c.out.a - c.s; if (c.s > c.out.b - 25 && lane !== SLIP) { c.out = null; return } // missed it
      if (left > 0) { if (dist < 240 + left * 210) return this.start(c, lane + 1, this.rnd(.3, M.signal), true, dist < 150 ? 2.1 : 0) }
      else if (dist < 0 && V.kind[k] === 1 && V.join[k]) { c.slip = c.out; return this.start(c, SLIP, this.rnd(0, .4), true) }
      if (dist < 500) return
    }
    if (this.events.some(e => e.kind === 'queue' && c.s > e.s0 - 60 && c.s < e.s1 && this.rand() > .12)) return // no point in a queue
    const slowed = lead ? c.wish - lead.v : 0, gap = lead ? lead.s - lead.long / 2 - c.s - c.long / 2 : 999; let go = -1
    if (slowed > (c.big ? .4 : 1.8) && gap < 8 + c.v * (.9 + slowed * .16) && (c.big ? this.odds(.12) : this.odds(.55))) { // held up: go round on the right, as you should
      if (this.allowed(c, lane - 1, k) && this.better(c, i, lane - 1, lead)) go = lane - 1
      else if (lane < inside && c.temper > .84 && this.odds(.35) && this.allowed(c, lane + 1, k) && this.better(c, i, lane + 1, lead)) go = lane + 1 // or on the left, as you shouldn't
    } else if (lane < inside && !c.hog && this.odds(.22) && this.allowed(c, lane + 1, k) && this.clearFor(c, i, lane + 1) > (c.big ? 8 : 14)) go = lane + 1 // done overtaking, so back to the left
    if (go < 0 && lane === inside && lane > 0 && R() < .4) { const on = V.kind[Math.min(V.count - 1, k + 9)] === 2 && this.last[SLIP]; if (on && Math.abs(on.s - c.s - 30) < 70 && this.allowed(c, lane - 1, k)) go = lane - 1 } // making room for people joining
    if (go < 0 && !V.calm[k] && this.odds(M.fidget * (V.busy[k] > .95 ? .13 : .08) * (V.lim[k] < 26 && q && q.a - c.s < 700 ? 1.8 : 1))) { go = lane + (this.odds(.6) ? 1 : -1); if (!this.allowed(c, go, k)) go = -1 }
    if (go >= 0 && this.room(c, i, go, me, M, 0)) this.start(c, go, M.signal * this.rnd(.7, 1.3))
  }
  // Would that lane get them past whoever is holding them up?
  better(c, i, lane, lead) { const A = this.all; for (let j = i + 1; j < A.length; j++) { const o = A[j]; if (o.s - c.s > 110) break; if (o.lane === lane && !o.tow) return o.v > lead.v + .4 || o.s > lead.s + 45 } return true }
  // Seconds before they would catch someone up in that lane.
  clearFor(c, i, lane) { const A = this.all; for (let j = i + 1; j < A.length; j++) { const o = A[j]; if (o.s - c.s > 330) break; if (o.lane === lane) { const v = c.wish - o.v, g = o.s - o.long / 2 - c.s - c.long / 2; return g < 12 ? 0 : v > .3 ? g / v : 99 } } return 99 }

  // On a slip road: speed up to join, or slow down once clear of the traffic.
  slipway(c, k, want) {
    const V = this.view, q = c.slip; if (!q) return 15
    if (q.off) { // at the top they wait, as you would at a roundabout, and are taken away once the rider can't be looking
      if (c.s > q.to - 14) { c.end ||= this.t; const d = c.s - this.mine; if (d > 140 || d < -14 || this.t - c.end > 6) c.done = true } if (c.s > q.to - 62) return clamp((q.to - 4 - c.s) * .22, 0, 13); return c.s > q.b - 40 ? Math.max(15, 24 - (c.s - q.b) * .035) : want }
    if (q.gain && c.s > q.b - 8 && c.tx == null) { c.off = c.x - V.across(q.k, c.s); c.lane = q.k; c.slip = null; c.go = -1; c.ind = 0; c.must = false; c.hold = q.lasts ? this.rnd(2, 6) : 0; return want } // the slip road is a lane now
    return Math.min(c.top, Math.max(want * .97, 21), 14 + Math.max(0, c.s - q.from) * .075 + 4)
  }
  // ---------- after a crash ----------
  // Somebody has come off. What is lying in the road: the rider, the bike, and whatever they hit, some of it still sliding.
  fallen(me, dt) {
    if (me.live) { if (this.fell >= 0) { this.fell = -1; this.lying = [] } return } const was = this.fell < 0 ? [] : this.lying, L = this.lying = []; if (this.fell < 0) this.fell = this.t
    const put = (key, o) => { const w = was.find(q => q.key === key), u = w ? clamp((o.x - w.x) / dt, -12, 12) : 0, f = w ? clamp((o.s - w.s) / dt, 0, 130) : o.v; L.push({ key, ...o, v: w ? w.v + (f - w.v) * .3 : o.v, u: w ? w.u + (u - w.u) * .2 : 0 }) }
    ;(me.wrecks || [me]).forEach((w, i) => put(i, { s: w.s, x: w.x, v: Math.abs(w.v || 0), r: 1.3, w: .95 }))
    for (const c of this.all) if (c.wreck) { const a = Math.abs(Math.sin(c.turn)), b = Math.abs(Math.cos(c.turn)); put('c' + c.id, { s: c.s, x: c.x, v: Math.max(0, c.v), r: c.long / 2 * b + c.wide / 2 * a, w: c.long / 2 * a + c.wide / 2 * b, c }) }
  }
  // Everyone behind stops short of it with their hazard lights on, or moves over if it is too late to stop. Those in front get out of its way.
  // Returns how hard they have to brake.
  avoid(c, i, nose) {
    let hard = 0, worst = null, when = 1e9, wx = 0, room = 0; c.most = 99; c.stopped = c.v < 2 && c.s < this.lying[0].s; const early = this.t - this.fell < .28 + (c.id % 7) * .07, tail = c.s - c.long / 2 // it takes a moment to sink in
    const flee = (h, t, x, clear) => { if (t < when) { when = t; worst = h; wx = x; room = clear } }
    for (const h of this.lying) {
      if (h.c === c) continue; const rear = h.s - h.r, front = h.s + h.r
      if (tail > front - .3) { // sliding up behind them: out of its way first, then let it go by
        if (h.v < c.v + 1 || tail - h.s > h.v * h.v / 9 - c.v * c.v / 40 + 8) continue; const t = (tail - front) / (h.v - c.v), x = h.x + h.u * Math.min(t, 1) * .4, clear = c.wide / 2 + h.w + .1; if (t > 3.4) continue
        if (Math.abs(c.x - x) < clear) { flee(h, t, x, clear); if (Math.abs(c.x - x) < clear - .5) c.boost = this.t + .4 } else hard = Math.max(hard, 4.5); continue
      }
      const side = c.x - h.x, clear = c.wide / 2 + h.w + .3, close = rear - nose, blocked = Math.abs(side) < clear || Math.abs(side - h.u * .5) < clear + (close < 16 ? .5 : 0), rest = rear + h.v * h.v / 14, line = rest - (blocked ? 3.5 : 9) - (c.id % 5) * 2.6, gap = line - nose, need = c.v * c.v / (2 * Math.max(gap, .4))
      if (blocked && c.v > h.v) c.most = Math.min(c.most, h.v + Math.sqrt(32 * Math.max(0, close - .5))) // whatever happens, nobody goes through anybody
      if (blocked && close < 14) { flee(h, Math.max(0, close) / 20, h.x + h.u * .3, clear); if (close > 0 || h.v > c.v) hard = Math.max(hard, 8.5) }
      if (early && close > 25) continue
      if (need < (blocked ? 8.5 : 5)) { if (gap < c.v * 4.5) hard = Math.max(hard, need, c.v > 3 ? 3 : 0) } // time to stop
      else if (!blocked) { if (c.v > 8) hard = Math.max(hard, 4.5) } // not in the way, but too close to stop: slow right down going by
      else { hard = Math.max(hard, Math.min(need, 9)); flee(h, 1 + Math.max(0, close) / 20, h.x + h.u * .4, clear) }
    }
    if (worst) this.dodge(c, i, worst, wx, room); return hard
  }
  // Too late to stop: steer for whatever is clear, by preference on the side they are on already.
  dodge(c, i, h, hx, clear) {
    if (c.tow || c.dodge > this.t + 5.6) return; const V = this.view, A = this.all, k = V.i(c.s), lo = V.edge[k] - (V.side[k] > 2 ? V.side[k] : .3) + c.wide / 2, hi = RIGHT + .5 - c.wide / 2, same = c.dodge > this.t && c.from === h.key, mine = same ? c.flee : Math.sign(c.x - hx) || 1; let best = null, least = 1e9
    for (const s of [mine, -mine]) for (const more of [.1, 1.4, 2.8]) {
      const x = hx + s * (clear + more), far = Math.abs(x - c.x) + (s === mine ? 0 : same ? 4 : 1.2); if (x < lo || x > hi || far > least || this.lying.some(q => q !== h && q.s > c.s - 8 && Math.abs(x - q.x) < c.wide / 2 + q.w)) continue; let busy = false
      for (let j = Math.max(0, i - 7); j < Math.min(A.length, i + 8) && !busy; j++) { const o = A[j]; if (o !== c && o.tow !== c && o !== h.c && Math.abs(o.s - c.s) < (o.long + c.long) / 2 + 2 + Math.max(0, (o.s < c.s ? o.v - c.v : c.v - o.v) * 1.2) && o.x - o.wide / 2 < Math.max(x, c.x) + c.wide / 2 + .1 && o.x + o.wide / 2 > Math.min(x, c.x) - c.wide / 2 - .1) busy = true }
      if (!busy) { best = x; least = far }
    }
    if (best == null) best = clamp(c.x + mine * .8, lo, hi); c.flee = Math.sign(best - hx) || mine; c.from = h.key; if (c.tx != null) { c.off = c.x - V.across(c.lane, c.s); c.tx = null; c.go = -1 } c.ind = 0; c.aside = best - V.across(c.lane, c.s); c.asideTo = c.dodge = this.t + 6
  }

  // ---------- always a way through ----------
  // Who the rider is about to meet: when each will be alongside, where across the road, and any move they are making.
  follow(me) {
    const H = this.hits, A = this.all, V = this.view; H.n = 0; if (!me.live) return
    for (let i = 0; i < A.length && H.n < 200; i++) {
      const c = A[i], d = c.s - me.s, reach = c.long / 2 + NOSE; c.at = -1; if (d < -reach) continue
      const v = Math.max(0, c.v + c.acc * .7), rel = me.v - v; let t0, t1; if (rel > .3) { t0 = Math.max(0, (d - reach) / rel); t1 = (d + reach) / rel } else if (d < reach) { t0 = 0; t1 = rel < -.3 ? (d - reach) / rel : 12 } else continue
      if (t0 > 12) continue; const j = H.n++; H.c[j] = c; H.t0[j] = t0; H.t1[j] = t1; H.x[j] = c.x; H.h[j] = c.wide / 2 + HALF; c.at = j
      if (c.tx != null) { H.m[j] = V.across(c.go, c.s) - c.x; H.w[j] = 0; H.T[j] = Math.abs(H.m[j]) / c.quick + .35 } else if (c.ind && c.go >= 0) { H.m[j] = V.across(c.go, c.s) - c.x; H.w[j] = Math.max(0, c.wait); H.T[j] = Math.abs(H.m[j]) / c.quick + .9 } else { H.m[j] = c.aside != null ? c.aside - c.off : 0; H.w[j] = 0; H.T[j] = Math.abs(H.m[j]) / .8 + .4 }
    }
  }
  // Follow every line the rider could take from here, a quarter of a second at a time, until they are past everyone.
  // Returns how many seconds it is before they would be boxed in, or 99 if they never are. who, m, w, T, shift: what if this one did that instead?
  way(me, g, who = null, m = 0, w = 0, T = 1, shift = 0) {
    const H = this.hits, V = this.view, open = this.open, far = this.spare_, j = who ? who.at : -1; if (who && j < 0) return 99
    let end = 0; for (let q = 0; q < H.n; q++) if (H.t1[q] > end) end = H.t1[q]; end = Math.min(end, 12); open.fill(0); let spread = 0, first = true; const here = Math.round((me.x + this.slide * .15 - X0) / CELL)
    for (let t = 0; t < end; t += SLICE) {
      const i = V.i(me.s + me.v * t), a = Math.max(1, Math.ceil(((V.kind[i] && V.join[i] ? V.sx[i] - V.sw[i] / 2 + .4 : V.edge[i]) - X0) / CELL)), b = Math.min(CELLS - 2, Math.max(t < 1.5 ? here : 0, Math.floor((RIGHT + (V.solo[i] ? V.gap[i] * .5 + .35 : V.paint[i] ? -.3 : .12) - X0) / CELL)))
      if (first) { open[clamp(here, a, b)] = 1; first = false }
      for (let x = 0; x < a; x++) open[x] = 0; for (let x = b + 1; x < CELLS; x++) open[x] = 0
      const r = Math.floor(Math.max(0, t + SLICE - g.react) * g.side / CELL) - spread
      if (r > 0) { spread += r; let d = 999; for (let x = a; x <= b; x++) far[x] = d = open[x] ? 0 : d + 1; d = 999; for (let x = b; x >= a; x--) { d = open[x] ? 0 : d + 1; if (far[x] <= r || d <= r) far[x] = -1 } for (let x = a; x <= b; x++) if (far[x] < 0) open[x] = 1 }
      const room = g.room * clamp((t - .3) / .7, 0, 1)
      for (let q = 0; q < H.n; q++) {
        const mine = q === j, s = mine ? shift : 0; if (H.t0[q] + s > t + SLICE || H.t1[q] + s < t) continue
        const M = mine ? m : H.m[q]; let xa = H.x[q], xb = xa; if (M) { const W = mine ? w : H.w[q], D = mine ? T : H.T[q], ua = clamp((t - W) / D, 0, 1), ub = clamp((t + SLICE - W) / D, 0, 1); xa += M * ease(ua); xb += M * ease(ub) }
        const h = H.h[q] + room, lo = Math.max(a, Math.ceil((Math.min(xa, xb) - h - X0) / CELL)), hi = Math.min(b, Math.floor((Math.max(xa, xb) + h - X0) / CELL)); for (let x = lo; x <= hi; x++) open[x] = 0
      }
      for (const e of this.events) if (e.kind === 'works') { const s = me.s + me.v * t; if (s > e.s0 + 45 && s < e.s1) { if (e.lane === 0) for (let x = Math.ceil((e.x - HALF - X0) / CELL); x <= b; x++) open[x] = 0; else for (let x = a; x <= Math.floor((e.x + HALF - X0) / CELL); x++) open[x] = 0 } }
      let any = false; for (let x = a; x <= b; x++) if (open[x]) { any = true; break } if (!any) return t
    }
    return 99
  }
  // If the gaps ahead are about to close up, somebody moves over a little, thinks better of it, hangs back or gets on with it.
  // First make sure there is any gap at all, then make it a comfortable one: it can take two people moving apart.
  keepOpen(me, M) {
    if (!me.live || me.v < 8) return; const H = this.hits, V = this.view; let runs = 0
    for (const share of [.15, .55, 1]) {
      const g = { react: M.open.react, side: M.open.side, room: (M.open.room + .24 * this.seen) * share }; let t = this.way(me, g)
      for (let tries = 0; t < 90 && tries < 3 && runs < 40; tries++) {
        let top = t + .4, best = null
        for (let j = 0; j < H.n && runs < 40; j++) {
          const c = H.c[j]; if (c.still || c.tow || c.loose || c.lane === SLIP || H.t0[j] > t + .5 || H.t1[j] < t - .75) continue
          const mid = V.across(c.tx == null ? c.lane : c.go, c.s), free = Math.max(0, (V.lw[V.i(c.s)] - c.broad) / 2 - .06), rel = me.v - c.v, soon = H.t0[j] < M.settled; if (soon || c.blue && rel <= 3) continue // too late to start moving about: the rider has already chosen a side
          const tryOut = (how, m, w, T, shift, o) => { runs++; const q = this.way(me, g, c, m, w, T, shift); if (q > top) { top = q; best = { how, c, j, m, w, T, shift, ...o } } }
          if (c.ind && c.tx == null && !c.must) tryOut('stay', 0, 0, 1, 0)
          if (c.blue); else if (c.tx == null) for (const side of c.kept > this.t ? [] : [-1, 1]) { const m = mid + side * free - c.x; if (Math.abs(m) > .12) tryOut('aside', m, 0, Math.abs(m) / .8 + .4, 0, { side, free }) }
          else if (Math.abs(c.off) > 1.9) tryOut('back', V.across(c.lane, c.s) - c.x, 0, 1.6, 0)
          if (rel > 3) for (const a of [-.9, .7]) tryOut('nudge', H.m[j], H.w[j], H.T[j], .5 * a * Math.min(H.t0[j], 6) ** 2 / rel, { a })
        }
        if (!best) break; const c = best.c, j = best.j
        if (best.how === 'stay') { c.ind = 0; c.go = -1; c.hold = this.rnd(2, 4) } else if (best.how === 'aside') { c.aside = best.side * best.free; c.asideTo = this.t + H.t1[j] + 1; c.kept = H.t0[j] > M.settled + 2.4 ? this.t + 1.5 : c.asideTo } // asked early, they can be asked again if the rider changes sides
        else if (best.how === 'back') { c.off = c.x - V.across(c.lane, c.s); c.tx = null; c.go = -1; c.ind = 0; c.must = false; c.hold = this.rnd(2, 4); c.quick = 2 } else { c.nudge = best.a; c.nudgeTo = this.t + Math.min(H.t0[j], 6) }
        H.m[j] = best.m; H.w[j] = best.w; H.T[j] = best.T; H.t0[j] += best.shift; H.t1[j] += best.shift; t = top
      }
      if (t < 90) break
    }
    // and the kind ones make space for a bike coming up between the lanes without being made to
    for (let j = 0; j < H.n; j++) { const c = H.c[j]; if (!(c.kind || !c.blind && c.temper < this.seen * .6) || c.tx != null || c.aside != null || H.t0[j] > 5 || H.t0[j] < M.settled * .6) continue; const dx = c.x - me.x; if (Math.abs(dx) < c.wide / 2 + 1.35 && Math.abs(dx) > .8) { c.aside = Math.sign(dx) * Math.max(0, (V.lw[V.i(c.s)] - c.broad) / 2 - .12); c.asideTo = this.t + H.t1[j] + .8 } }
  }

  // ---------- horn and headlight ----------
  // The rider has pressed the horn or flashed the headlight. Who notices, and what do they make of it?
  // Returns what each of them is going to do, nearest first: { id, did: 'moved' | 'sped' | 'braked' | 'ignored', side: -1 left, 1 right, 0 neither, wait: seconds until they do it }.
  signal(kind, me) {
    const horn = kind === 'horn', V = this.view, A = this.all, out = [], seen = []; if (!me.live || this.shown || this.flow) return out
    this.din = Math.min(6, this.din + 1) // fades away over half a minute
    for (let i = 0; i < A.length && out.length < 6; i++) {
      const c = A[i], d = c.s - c.long / 2 - me.s, dx = c.x - me.x, off = Math.abs(dx), line = off < c.wide / 2 + .8; if (d < -c.long - 16 || d > (this.dark ? 340 : 260) || c.lane === SLIP && off > 6) continue
      let odds = 0
      if (horn) { const far = Math.hypot(Math.max(0, d + (c.big ? c.long * .8 : 0)), off * 1.4); odds = far < 62 ? .97 - far / 85 : 0; if (c.blind) odds *= .85 } // heard all round, but not far: most have the windows up and the radio on
      else if (d > 0) { odds = seen.some(o => Math.abs(o.x - c.x) < 1.3) ? 0 : line ? .97 - d / 430 : off < 4.4 && d < 100 ? .3 : 0; if (c.blind) odds *= .5 } // seen in the mirrors, further off, if nobody is in the way
      if (d > 0) seen.push(c); if (c.still || c.tow || c.loose || c.blue || !this.odds(odds)) continue
      // how fed up they are: with this rider, and with all the noise in general
      const fed = c.pester * Math.exp((c.pestered - this.t) / 25) + Math.max(0, this.din - 1) * .22, hot = c.temper > .72, tired = .62 ** fed, k = V.i(c.s), inside = V.lanes[k] - 1; c.pester = Math.min(6, c.pester * Math.exp((c.pestered - this.t) / 25) + 1); c.pestered = this.t; c.awareTo = this.t + 12; if (fed > .8) c.temper = Math.min(1, c.temper + .09) // once is a warning. Keep on and even the patient ones lose it
      const moved = (c.big ? .14 : .64) * tired * (c.kind ? 1.4 : 1) * (hot ? .55 : 1), sped = c.big ? 0 : .12 * (hot ? 1.8 : 1), braked = (c.big ? .03 : .07) * (1 + fed * 1.1) * (hot ? 2.4 : 1), panic = c.big ? 0 : .035, ignored = (c.big ? .83 : .13) * (1 + fed * .6) + (line ? 0 : .8)
      let r = this.rand() * (moved + sped + braked + panic + ignored), did = (r -= moved) < 0 ? 'moved' : (r -= sped) < 0 ? 'sped' : (r -= braked) < 0 ? 'braked' : (r -= panic) < 0 ? 'panic' : 'ignored', side = 0, act = did; const wait = this.rnd(.3, .95)
      if ((did === 'braked' || did === 'panic') && line && d / Math.max(me.v - c.v, .1) < wait + .8) did = act = 'ignored' // the bike is past before they can
      if (did === 'moved') { // left if that clears the way, otherwise over to whichever side of the lane the bike isn't
        side = dx > .7 ? 1 : -1; act = side < 0 && line && !c.big && !c.trail && c.lane < inside && this.allowed(c, c.lane + 1, k) ? 'left' : 'aside'
      }
      if (did === 'panic') { did = 'braked'; act = 'panic' } if (act !== 'ignored' && c.tx == null) c.todo = { act, side, at: this.t + wait }; else if (did !== 'ignored') { did = 'ignored'; side = 0 }
      out.push({ id: c.id, did, side, wait })
    }
    return out
  }
  // What they made up their mind to do about it.
  act(c, i, me, M) {
    const V = this.view, q = c.todo, free = Math.max(0, (V.part(V.lw, c.s) - c.broad) / 2 - .08), t = this.t
    if (q.act === 'left' && c.tx == null) {
      const k = V.i(c.s); if (this.allowed(c, c.lane + 1, k) && this.room(c, i, c.lane + 1, me, M, .55, true)) { this.start(c, c.lane + 1, c.tells ? .3 : 0, false, 2); c.giving = true; c.todo = null }
      else { c.aside = -free; c.asideTo = t + 1.2; c.nudge = .5; c.nudgeTo = t + .5; if (t > q.at + 4) c.todo = null } return // no gap yet, so tuck in and keep looking
    }
    c.todo = null
    if (q.act === 'aside') { c.aside = q.side * free; c.asideTo = t + 5 } else if (q.act === 'sped') c.boost = t + this.rnd(5, 8)
    else if (q.act === 'braked') { c.dab = -this.rnd(2.2, 3.8); c.dabTo = t + this.rnd(.5, 1) } else if (q.act === 'panic') { c.dab = -6; c.dabTo = t + this.rnd(.7, 1.2); c.aside = free * this.rnd(-1, 1); c.asideTo = t + 1.6 }
  }

  // ---------- the other carriageway ----------
  // They come towards us, so the one in front is the one with the smaller s.
  oncoming(dt, me) {
    const V = this.view, O = this.other, last = this.ahead2; last.fill(null); this.sort(O)
    for (let i = 0; i < O.length; i++) {
      const c = O[i], k = V.i(c.s), n = V.n2[V.i(c.s - 90)]; if (c.lane > 0 && c.lane >= n && n) { c.off += V.lw[k]; c.lane-- }
      const lead = last[c.lane], gap = lead ? c.s - lead.s - (c.long + lead.long) / 2 : 999; let acc = clamp((Math.min(c.top, V.pace[k] * 1.2) - c.v) * .4, -2, 1); if (gap < 6 + c.v * 1.1) acc = Math.min(acc, clamp((lead.v - c.v) * .8 + (gap - c.v * .8 - 4) * .12, -7, 1))
      const near = me.live && V.paint[k] && me.x > RIGHT + V.gap[k] * .5 && c.s - me.s > -5 && c.s - me.s < 260 && Math.abs(c.x - me.x) < 2.6; if (near) { acc = Math.min(acc, -5); c.off += (1 - c.off) * Math.min(1, dt * 1.4); c.lights = this.t * 4 % 1 < .5 } else { const to = V.paint[k] ? Math.max(Math.abs(c.drift), n < 2 ? (V.lw[k] - c.wide) * .38 : 0) : c.drift; c.off += clamp(to - c.off, -1.4 * dt, 1.4 * dt); c.lights = true }
      c.v = Math.max(0, c.v + acc * dt); c.brake = acc < -1.1; c.s -= c.v * dt; c.x = RIGHT + V.part(V.gap, c.s) + V.part(V.lw, c.s) * (c.lane + .5) + c.off; last[c.lane] = c
    }
  }

  // ---------- things that happen ----------
  // Is this stretch the same all the way along, with nobody joining or leaving? Returns how many lanes it has, or 0.
  steady(a, b, clear) { const V = this.view, n = V.lanes[V.i(a)]; for (let i = V.i(a); i <= V.i(b); i++) if (V.lanes[i] !== n || clear && V.kind[i]) return 0; return n }
  // Something to deal with further up the road, chosen to suit the place. Returns it when there is a new one.
  plan(s, p = this.progress(s)) {
    if (this.shown || this.flow || s + 1900 < this.nextEvent) return null
    const V = this.view, k = clamp(p || 0, 0, 1), from = this.nextEvent, end = this.road && this.road.length || 1e12, ideas = []; if (from > end - 900) { this.nextEvent = 1e12; return null } // nothing new right before the finish
    // the first spot in the next kilometre where it could happen
    const where = test => { for (let at = from; at < Math.min(from + 1000, end - 700); at += 48) if (test(at, V.i(at))) return at; return -1 }, idea = (kind, odds, at, o) => { if (at >= 0 && odds > 0) ideas.push({ kind, odds: kind === this.lastEvent ? odds * .15 : odds, at, o }) }
    const fast = i => V.lim[i] > 26, long = Math.round(fast(V.i(from)) ? 430 + k * 320 : 180 + k * 160), jam = i => Math.min(240 + k * 260, 760 / V.lanes[i])
    idea('stopped', 3.2 - 1.6 * k, where((at, i) => V.side[i] >= 2.4 && V.side[V.i(at + 60)] >= 2.4 && !V.kind[i] && !V.kind[V.i(at + 60)]), { lane: -1 })
    idea('stopped', .4 + 1.6 * k, where((at, i) => V.side[i] < 1.5 && V.lanes[i] > (k < .35 ? 2 : 1) && this.steady(at - 260, at + 130, true)), { lane: 1 })
    idea('works', k > .05 ? 1.2 + k : 0, where((at) => this.steady(at - 260, at + long + 60, true) > 2), { long })
    idea('queue', k > .12 ? .5 + 1.9 * k : 0, where((at, i) => V.busy[i] > .8 && V.lanes[i] > 1 && this.steady(at - 60, at + jam(i))), {})
    const light = V.lights.find(q => q > from + 60 && q < Math.min(from + 1100, end - 500) && V.lanes[V.i(q)] > 1); if (light) idea('queue', 1.6 + k, light, { light })
    idea('convoy', 1 + .3 * k, where((at, i) => V.lanes[i] > 1 && this.steady(at - 30, at + 160)), {})
    idea('blues', .35 + .5 * k, where((at, i) => this.steady(at, at + 480) > 2), {})
    if (!ideas.length) { this.nextEvent = from + 500; return null }
    let r = this.rand() * ideas.reduce((a, q) => a + q.odds, 0); const q = ideas.find(q => (r -= q.odds) < 0) || ideas[0], e = this[q.kind](q.at, q.o, k, V.i(q.at)); this.lastEvent = q.kind
    this.nextEvent = Math.max(from, e.s1) + this.rnd(900, 1700) * (1.3 - .45 * k); this.events.push(e); return e
  }
  // Broken down: on the hard shoulder, or in the slow lane where there isn't one. Sometimes with help parked behind.
  stopped(at, o, k, i) {
    const V = this.view, live = o.lane > 0, lane = live ? V.lanes[i] - 1 : -1, x = live ? V.across(lane, at) - .25 : V.edge[i] - V.side[i] / 2, type = this.pick([...CARS, 'van', ...(V.big[i] > .08 ? ['hgv'] : [])]), c = this.make(type, { x, lane, s: at + 24, v: 0, still: true, hazard: true, lights: true })
    let police = false; this.all.push(c); if (live ? this.odds(.75) : this.odds(.55)) { police = live && this.odds(.5); const s = c.s - c.long / 2 - (live ? 20 : 13); this.all.push(this.make('suv', { x: x + (live ? .15 : .1), lane, s, v: 0, still: true, flash: true, lights: true, dirt: .15, ...(police ? { patrol: 9, paint: WHITE } : { patrol: 10, paint: HIVIS }) })) }
    return { kind: 'stopped', police, lane, side: 'left', s0: at - (live ? 6 : 0), s1: c.s + c.long / 2 + 8, limit: live ? (V.lim[i] > 26 ? 40 : 30) : 0 }
  }
  // A lane coned off, with a works lorry and a van inside it. It can be the fast lane or the slow one.
  works(at, o, k, i) {
    const V = this.view, n = V.lanes[i], lw = V.lw[i], lane = this.odds(.5) ? 0 : n - 1, side = lane ? -1 : 1, s1 = at + o.long, line = RIGHT - lw * (lane ? n - 1 : 1), x = line + side * .35, out = lane ? RIGHT - lw * n - .12 : RIGHT - .08, taper = V.lim[i] > 26 ? 110 : 64, amber = { v: 0, lane, still: true, flash: true, lights: true, paint: AMBER, dirt: .5 }
    for (let q = 0; q <= 13; q++) this.cones.push({ s: at + q / 13 * taper, x: out + (x - out) * q / 13 }); for (let q = at + taper + 9; q < s1; q += 9) this.cones.push({ s: q, x })
    this.all.push(this.make('works', { x: V.across(lane, at), s: at + taper + 32, ...amber }), this.make('van', { x: V.across(lane, at) + side * .5, s: s1 - Math.min(60, o.long * .2), ...amber }))
    return { kind: 'works', lane, side: lane ? 'left' : 'right', s0: at, s1, x, limit: Math.max(30, Math.round(V.lim[i] / MPH) - 20) }
  }
  // Slow traffic: crawling along, or waiting at a red light.
  queue(at, o, k, i) {
    const V = this.view, j = V.lanes[i]; if (o.light) return { kind: 'queue', red: true, light: o.light, s0: o.light - 6 - Math.min(90 + k * 130, 420 / j) * this.rnd(.6, 1), s1: o.light - 6, v: 0, go: this.rnd(-30, 330), limit: 0 }
    return { kind: 'queue', s0: at, s1: at + Math.min(240 + k * 260, 760 / j), v: this.rnd(22 - 9 * k, 30 - 7 * k) * MPH, limit: V.lim[i] > 26 ? 40 : 0 }
  }
  // Lorries nose to tail, or a wide load with an escort. They set off when the traffic around them is laid down.
  convoy(at, o, k, i) { return { kind: 'convoy', lane: this.view.lanes[i] - 1, s0: at, s1: at + 150, cars: [], wide: this.odds(.45), limit: 0 } }
  sendConvoy(e, k, at, i) {
    const V = this.view, v = e.wide ? this.rnd(17, 21) : Math.min(this.rnd(21, 23.5), V.lim[i]), list = e.wide ? ['van', 'works', 'van'] : Array.from({ length: 3 + this.rand() * 3 | 0 }, () => 'hgv'), way = { patrol: 8, flash: true, lights: true, paint: AMBER, dirt: .3 }; at = this.behind(k, at, v)
    for (const type of list) { const c = this.make(type, { lane: k, v, top: v, T: .5, pull: .7, quick: 1, eager: 1, big: true, hog: true, temper: 0, ...(e.wide ? type === 'van' ? way : { flash: true, lights: true, paint: AMBER } : {}) }); c.settled = true; c.s = at + c.long / 2; c.off = c.drift = this.rnd(-.12, .12); c.x = V.across(k, c.s) + c.off; this.all.push(c); this.first[k] = c; e.cars.push(c); at += c.long + (e.wide ? 11 : this.rnd(7, 15)) }
    return at + this.rnd(20, 60)
  }
  // Police or an ambulance coming through, with everyone getting out of the way.
  blues(at, o, k, i) { return { kind: 'blues', s0: at, s1: at + 1800, due: at - 1300, car: null, limit: 0 } }
  sendBlues(e, me) {
    const V = this.view, front = me.v > 40, s = front ? me.s + 760 : me.s - 200, i = V.i(s), v = Math.min(47, V.lim[i] * 1.45), c = this.make(this.pick(['estate', 'suv', 'saloon']), { lane: 0, s, v, top: v, T: .7, pull: 2.2, quick: 2, blue: true, patrol: 9, flash: true, lights: true, paint: WHITE, dirt: .1, drift: 0, sway: 0 })
    c.x = V.across(0, s); for (const q of this.all) { const d = q.s - s; if (d > -40 && d < 14 && sits(q, 0) || d > 0 && d < 150 && q.go === 0) return; if (d > 0 && d < 160 && q.lane < 2) c.v = Math.min(c.v, q.v + 10 + d * .12) } // no room for it just now
    this.all.push(c); this.sort(this.all); e.car = c.id; e.it = c
  }
  // Keep each thing going: lights change, convoys move along, and people get out of the way of blue lights.
  tend(me) {
    for (const e of this.events) {
      if (e.red && this.calm && me.v < 2 && e.s1 - me.s < 320) e.held ??= this.t // a chilled ride waits its turn, so the light changes after a few seconds
      if (e.red && (e.s1 - me.s < e.go || this.t - e.held > 5)) { e.red = false; e.gone = true }
      if (e.cars && e.cars.length) { e.s0 = e.cars[0].s - 20; e.s1 = e.cars[e.cars.length - 1].s + 20 }
      if (e.kind !== 'blues') continue; if (!e.it) { if (me.s > e.due && me.live) this.sendBlues(e, me); continue }
      const b = e.it, V = this.view; e.s0 = b.s - 30; e.s1 = b.s + 200; if (b.s < me.s - 210 || b.s > me.s + 1100) { e.s1 = -1e9; continue }
      for (const c of this.all) { const d = c.s - b.s; if (d < -14 || d > 230 || c.still || c.tow || c === b) continue; c.awareTo = Math.max(c.awareTo, this.t + 2); c.makeWay = this.t + 1.5; c.siren = this.t + 2; if (c.lane > 1) continue
        const free = Math.max(0, (V.lw[V.i(c.s)] - c.broad) / 2 - .05), late = d < 80 || c.v < 14 // time to pull over, or only to squeeze up against the side
        if (c.lane === 0 && !late) { if (c.tx == null && !c.ind) c.hold = Math.min(c.hold, .4) } else { c.makeWay = 0; if (c.tx == null && c.kept < this.t) { c.aside = c.lane ? -free : free; c.asideTo = this.t + 1; if (c.ind) { c.ind = 0; c.go = -1; c.must = c.giving = false } c.hold = Math.max(c.hold, 1) } } }
    }
  }

  // ---------- for the signs, the lights and the replay ----------
  // What the sign over a lane should show at s: a speed in mph, 'shut', or 0 for nothing.
  advice(s, lane) { for (const e of this.events) { if (!e.limit || e.s0 - s > 950 || s > e.s1) continue; return e.lane === lane && e.kind !== 'queue' ? 'shut' : e.limit } return this.rain > .4 ? 60 : 0 }
  // Is the traffic light at s against us? They are green unless a queue is waiting there.
  red(s) { return this.events.some(e => e.red && Math.abs(e.light - s) < 12) }

  // Everything that can be seen of the traffic at this moment, small enough to keep thirty times a second.
  // What never changes about a vehicle (type, paint, plate...) is written on a card once and shared by every snapshot it is in.
  snapshot() {
    const A = this.all, O = this.other, a = A.length, n = a + O.length, f = new Float32Array(n * 6), b = new Uint8Array(n), who = new Array(n), s0 = a ? A[0].s : n ? O[0].s : 0, down = []
    for (let i = 0, q = 0; i < n; i++) {
      const c = i < a ? A[i] : O[i - a]; who[i] = c.card ||= { id: c.id, type: c.type, wide: c.wide, long: c.long, tall: c.tall, mid: c.mid, paint: c.paint, livery: c.livery, plate: c.plate, dirt: c.dirt, patrol: c.patrol, flash: c.flash, still: c.still }
      f[q++] = c.s - s0; f[q++] = c.x; f[q++] = c.y; f[q++] = c.v; f[q++] = c.turn; f[q++] = c.lean; b[i] = (c.brake ? 1 : 0) | (c.hazard ? 2 : 0) | (c.lights ? 4 : 0) | (c.ind < 0 ? 8 : c.ind > 0 ? 16 : 0)
    }
    this.cones.forEach((c, i) => { if (c.hit) down.push(i, c.hit) }); return { t: this.t, s0, a, n, f, b, who, cones: this.cones, down }
  }
  // Show a saved moment, or a point between two of them (k from 0 to 1) so slow motion stays smooth. With nothing, back to the live traffic.
  restore(shot, next = null, k = 0) {
    if (!shot) { if (this.live) Object.assign(this, this.live); this.live = this.shown = null; return }
    this.live ||= { all: this.all, other: this.other, cones: this.cones }; this.shown = shot
    const pool = this.pool ||= [], to = next && k > 0 ? next.at ||= new Map(next.who.map((c, i) => [c, i])) : null, all = [], other = [], { f, b, who } = shot
    for (let i = 0; i < shot.n; i++) {
      const c = Object.assign(pool[i] ||= {}, who[i]), q = i * 6, bits = b[i], j = to ? to.get(who[i]) : undefined, at = m => j === undefined ? f[q + m] : f[q + m] + (next.f[j * 6 + m] - f[q + m]) * k
      c.s = shot.s0 + f[q]; if (j !== undefined) c.s += (next.s0 + next.f[j * 6] - c.s) * k; c.x = at(1); c.y = at(2); c.v = at(3); c.turn = at(4); c.lean = at(5); c.brake = !!(bits & 1); c.hazard = !!(bits & 2); c.lights = !!(bits & 4); c.ind = bits & 8 ? -1 : bits & 16 ? 1 : 0; (i < shot.a ? all : other).push(c)
    }
    this.all = all; this.other = other; this.cones = shot.cones.length ? shot.cones.map(c => ({ s: c.s, x: c.x })) : []; for (let i = 0; i < shot.down.length; i += 2) this.cones[shot.down[i]].hit = shot.down[i + 1]
  }
}
