// The live map: the real streets around you, drawn the way a sat nav shows them, with your road picked out and a warning for
// whatever is coming up. It looks ahead from just behind you, and further ahead the faster you go. Street data is in roads/*.map.
import { gunzipSync } from './unzip.js'
import { sky } from './daylight.js'
const MPH = .44704, MILE = 1609.344, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, BLOCK = 1000
const DAY = { land: '#e9edf0', town: '#dfe4ea', green: '#c4e3bd', water: '#9fd2f3', rail: '#a9b0bb', edge: '#b9c2cd', road: ['#fdc95a', '#fde3a3', '#ffe9ad', '#ffffff', '#ffffff', '#ffffff'], rim: ['#d99a27', '#dcb35c', '#d8bd72', '#b9c2cd', '#c3cbd5', '#ccd3dc'], route: '#6a4dff', deep: '#3d25b8', gone: '#a7a3c9', text: '#3a4557', halo: '#ffffffd9', sky: '233,237,240' }
const NIGHT = { land: '#1b2433', town: '#222d3e', green: '#1d3a37', water: '#17436b', rail: '#4b586c', edge: '#0f1520', road: ['#8a6a2c', '#6f5a33', '#66583c', '#4b5a72', '#435168', '#3a475c'], rim: ['#0f1520', '#0f1520', '#0f1520', '#0f1520', '#0f1520', '#0f1520'], route: '#8b74ff', deep: '#0d0a26', gone: '#56537a', text: '#d8e0ee', halo: '#111927d9', sky: '27,36,51' }
const SLOW = { 1: '#ff9d1f', 2: '#ef3b3b' }
// Every warning has a colour, a picture drawn on a 24 by 24 square, and how far off it is worth knowing about, in seconds and metres.
export const KINDS = {
  police: ['#2f6bff', 'M12 3.200 19.200 6v5.200c0 4.600-3 8-7.200 9.600-4.200-1.600-7.200-5-7.200-9.600V6zM12 8.200l1.100 2.300 2.500.3-1.800 1.700.4 2.500L12 13.800 9.800 15l.4-2.500-1.800-1.700 2.500-.3z', 1400],
  camera: ['#394255', 'M4 8.500h4L9.600 6h4.800L16 8.500h4V18H4zM12 10a3.100 3.100 0 1 0 0 6.200A3.100 3.100 0 0 0 12 10z', 900],
  works: ['#c75a00', 'M10.300 4h3.400l1 3.500H9.300zM8.700 9.700h6.600l1.200 4.100h-9zM6.900 16h10.200l.7 2.300H20V20H4v-1.700h2.200z', 1300],
  car: ['#c75a00', 'M5 11.500 6.600 7h10.800L19 11.500c.8.300 1.200.9 1.200 1.700V18h-2.700v-1.700h-11V18H3.800v-4.800c0-.8.400-1.400 1.200-1.700zM7.100 11h9.800l-.9-2.300H8zM7 12.800a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm10 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z', 1200],
  queue: ['#d92626', 'M8 3.500h8l1 3.500v2.500H7V7zM7.500 11h9l1.200 3.200V17H6.300v-2.800zM6.500 18.200h11V21h-11z', 1400],
  slow: ['#c75a00', 'M3.500 6.500h10V16h-10zM14.500 9.500h3.300L20.500 13v3h-6zM7 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 900],
  bend: ['#c75a00', 'M7 20v-6.500C7 10 9.300 8 12.500 8H14V4.500L20 9.700 14 15v-3.400h-1.500c-1.200 0-1.900.7-1.900 1.900V20z', 900],
  ends: ['#c75a00', 'M14 20h3.500V11H20l-4.300-5.500L11.500 11H14zM5 20h3.200c0-2.800.7-4.300 2.900-5.700l-1.800-2.900C6.200 13.300 5 15.800 5 20z', 700],
  stop: ['#0a7d4f', 'M5 4h8.500v7h1.200c1 0 1.800.8 1.800 1.800v3.400c0 .5.300.8.700.8s.7-.3.700-.8V9.500L16 7.600l1-1.200 2.700 2.300c.4.300.6.800.6 1.300v6.200c0 1.500-1.200 2.600-2.600 2.600-1.500 0-2.600-1.100-2.600-2.600v-3h-1.600V20H5zM7 6v4h4.500V6z', 1500]
}
const ICON = {}

// The next bend that can't be taken at this speed, if there is one within nine seconds, and the most it can be taken at.
export function bend(road, me) {
  const K = road.K, a = Math.floor(me.s / 16) + 40, need = me.v * me.v / 9.6; if (me.v > 20) for (let i = a + 1; i < Math.min(road.count, a + Math.ceil(me.v * 9 / 16)); i++) if (Math.abs(K[i]) * need > 1) {
    let worst = 0; for (let j = i; j < Math.min(road.count, i + 30); j++) worst = Math.max(worst, Math.abs(K[j])); return { kind: 'bend', flip: K[i] < 0, s: (i - 40) * 16, mph: Math.max(20, Math.floor(Math.sqrt(9.6 / worst) / MPH / 5) * 5), d: Math.max(0, (i - 40) * 16 - me.s) }
  } return null
}

// How the traffic is doing between two places, worked out from the same things the drivers go by: 0 moving, 1 slow, 2 crawling.
export function ahead(road, traffic, me) { // what is coming up, nearest first
  const out = [], add = (kind, s, name, far = 0) => { const d = s - me.s; if (d > -40 && d < Math.max(far || KINDS[kind][2], me.v * 14)) out.push({ kind, s, name, d: Math.max(0, d) }) }
  for (const t of road.between(me.s - 40, me.s + 1700)) if (t.k === 'cam') add('camera', t.s, 'Speed camera'); else if (t.k === 'ends' && me.x < t.x + 1.2) add('ends', t.s, 'Lane ends')
  for (const e of traffic.events) {
    if (e.kind === 'works' && me.s < e.s1) add('works', Math.max(e.s0, me.s), 'Roadworks')
    else if (e.kind === 'stopped' && me.s < e.s1) add(e.police ? 'police' : 'car', e.s0 + 10, e.police ? 'Police ahead' : e.lane < 0 ? 'Car on hard shoulder' : 'Car stopped in lane')
    else if (e.kind === 'queue' && me.s < e.s1 && !e.gone) add('queue', Math.max(e.s0, me.s), e.red ? 'Red light' : 'Traffic jam')
    else if (e.kind === 'convoy' && e.cars?.length && me.s < e.s0 + 20) add('slow', e.s0, e.wide ? 'Wide load' : 'Slow lorries')
    else if (e.kind === 'blues' && e.it && e.s1 > 0) { const d = e.it.s - me.s; if (Math.abs(d) < 500) out.push({ kind: 'police', s: e.it.s, name: d < 0 ? 'Police behind you' : 'Police ahead', d: Math.max(0, d) }) }
  }
  const b = bend(road, me); if (b) out.push({ ...b, name: `Bend, ${b.mph} mph` })
  for (const q of road.stops) if (q.kind === 'services' || q.kind === 'fuel') add('stop', q.s, q.name, q.kind === 'fuel' ? 700 : 0)
  return out.sort((p, q) => p.d - q.d)
}
const far = m => { const yd = m / .9144; return m < 40 ? 'now' : yd < 800 ? `${Math.max(50, Math.round(yd / 50) * 50)} yds` : `${(m / MILE).toFixed(m < 16000 ? 1 : 0)} mi` }

export class LiveMap {
  constructor(card) {
    this.card = card; this.canvas = card.querySelector('canvas'); this.g = this.canvas.getContext('2d'); this.strip = card.querySelector('.next'); this.pic = this.strip.querySelector('path'); this.where = this.strip.querySelector('b'); this.name = this.strip.querySelector('span'); this.limit = card.querySelector('.limit'); this.left = ''; this.passing = null
    this.data = {}; this.clock = 9; this.think = 9; this.pace = 31; this.zoom = .3; this.turn = null; this.on = true; this.stamp = 0; this.list = []; this.dark = false; this.shown = {}; this.mates = null
  }
  // The streets come after everything else, so nobody waits for them. Until then it shows our own road.
  async open(road, goal = null) { // goal: where this ride ends, if that isn't the end of the road
    this.road = road; this.goal = goal; this.turn = null; this.pace = 31; if (this.data[road.id] !== undefined) return; this.data[road.id] = null
    try {
      const r = await fetch(`roads/${road.id}.map`); if (!r.ok) throw new Error('map ' + r.status); const q = JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(await r.arrayBuffer())))), blocks = new Map(), all = [], laps = Math.max(1, Math.round(road.length / BLOCK))
      const take = (o, nums) => { const n = nums.length / 2, p = o.p = new Float32Array(nums.length); let e = 0, u = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { e += nums[i * 2]; u += nums[i * 2 + 1]; p[i * 2] = e; p[i * 2 + 1] = u; x0 = Math.min(x0, e); x1 = Math.max(x1, e); y0 = Math.min(y0, u); y1 = Math.max(y1, u) } o.e = (x0 + x1) / 2; o.n = (y0 + y1) / 2; o.r = Math.hypot(x1 - x0, y1 - y0) / 2; o.seen = 0; all.push(o); for (let b = Math.floor(o.a / BLOCK), z = Math.min(Math.floor(o.b / BLOCK), b + 24); b <= z; b++) (blocks.get(b) || blocks.set(b, []).get(b)).push(o) }
      for (const [k, ref, a, b, nums] of q.lines) take({ k, ref, a, b }, nums); for (const [k, a, b, nums] of q.areas) take({ k: 10 + k, a, b }, nums)
      this.data[road.id] = { blocks, laps, places: q.places.map(([name, size, s, e, n]) => ({ name, size, s, e, n })) }
    } catch (e) { console.warn('The map shows only our own road:', e.message) }
  }
  size() { const c = this.canvas; if (!this.head) { const q = getComputedStyle(this.card); this.head = parseFloat(q.getPropertyValue('--head')) || 48; this.foot = parseFloat(q.getPropertyValue('--foot')) || 38 } const d = Math.min(2, devicePixelRatio || 1), w = Math.round(this.card.clientWidth * d), h = Math.round(this.card.clientHeight * d); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; this.head = 0 } this.d = d; return w }

  // Called every frame while riding. It redraws about twenty times a second, which is plenty for a map.
  tick(dt, me, traffic, ms) {
    this.clock += dt; this.think += dt; this.pace = mix(this.pace, Math.max(me.v, 9), 1 - Math.exp(-dt / 45)); if (!this.on || !this.road) return
    if (this.think > .25) { this.think = 0; this.list = ahead(this.road, traffic, me); this.words(me, traffic) }
    if (this.clock < .048) return; this.draw(Math.min(this.clock, .2), me, traffic); this.clock = 0
  }
  put(el, key, text) { if (this.shown[key] !== text) { this.shown[key] = text; el.textContent = text } }
  // A junction goes by: its sign takes over the strip for a moment.
  pass(ref, name, green) { this.passing = { kind: green ? 'green' : 'blue', d: 0, name, ref: /^\d/.test(ref) ? 'J' + ref : ref, until: performance.now() + 2600 } }
  words(me, traffic) {
    const R = this.road, w = this.list.find(q => q.kind !== 'stop') || this.list[0], j = R.junctions.find(j => (j.off ? j.off[0] : j.s) > me.s + 30 && (j.ref || j.name) && !(this.goal && j.s > this.goal.s - 60)), end = Math.max(0, (this.goal?.s ?? R.length) - me.s); if (this.passing && performance.now() > this.passing.until) this.passing = null
    const look = w && (w.d < Math.max(700, me.v * 11) || w.kind === 'police') ? w : this.passing, k = look ? look.kind : '', key = k + (look?.flip ? '-' : ''), K = KINDS[k]
    if (this.shown.kind !== key) { this.shown.kind = key; this.strip.className = 'next' + (K ? ' warn' : k ? ' sign' : ''); this.strip.style.background = K ? K[0] : k === 'green' ? '#00693c' : k ? '#0b5fae' : ''; this.pic.setAttribute('d', K ? K[1] : 'M10.200 20.500v-9H6L12 3.500l6 8h-4.200v9z'); this.pic.setAttribute('transform', look?.flip ? 'matrix(-1 0 0 1 24 0)' : '') }
    const d = look ? look.d : j ? (j.off ? j.off[0] : j.s) - me.s : end; this.put(this.where, 'where', look?.ref ?? (k && !K ? '' : far(d))); this.put(this.name, 'name', look ? look.name : j ? [j.ref, j.name].filter(Boolean).join(' ') : this.goal?.name || 'Finish')
    const m = Math.max(1, Math.round(end / this.pace / 60)); this.left = `${(end / MILE).toFixed(end < 16000 ? 1 : 0)} mi \u00b7 ${m > 59 ? `${Math.floor(m / 60)} h ` : ''}${m % 60 || m < 60 ? `${m % 60} min` : ''}`.trim()
    const sign = traffic.advice?.(me.s, 9), n = Math.min(R.at(me.s, {}).limit, sign > 0 ? sign : 999); // roadworks and rain can lower it
    this.put(this.limit, 'limit', String(n)); this.limit.classList.toggle('over', me.v / MPH > n * 1.1 + 2)
  }

  draw(dt, me, traffic) {
    const W = this.size(); if (!W) return; const c = this.canvas, H = c.height, g = this.g, D = this.d, R = this.road, f0 = me.s / 16 + 40, i0 = Math.floor(f0), t0 = f0 - i0, E0 = mix(R.E[i0], R.E[i0 + 1], t0), N0 = mix(R.Q[i0], R.Q[i0 + 1], t0)
    const night = sky(R, me.s).night; const was = this.dark; this.dark = night > (was ? .42 : .56); if (was !== this.dark) this.card.classList.toggle('dark', this.dark); const C = this.dark ? NIGHT : DAY
    // look along the road a little way ahead, and turn smoothly
    const i1 = Math.min(R.count - 2, i0 + 3 + Math.round(me.v / 9)), to = Math.atan2(R.E[i1] - E0, R.Q[i1] - N0); if (this.turn == null) this.turn = to; let by = to - this.turn; by -= Math.round(by / 6.2831853) * 6.2831853; this.turn += by * (1 - Math.exp(-dt * 3.2)); const sn = Math.sin(this.turn), cs = Math.cos(this.turn)
    this.zoom += (clamp(.46 - me.v * .0034, .115, .42) - this.zoom) * (1 - Math.exp(-dt * .8)); const S = this.zoom * D * (W / D) / 172, TOP = this.head * D, LOW = this.foot * D, y0 = H - LOW - 21 * D, yh = TOP - 9 * D, d0 = (y0 - yh) / (S * .56), A = (y0 - yh) * d0, B = S * d0, cx = W / 2, end = d0 * 4.6, low = -d0 * .46
    const X = [0, 0], at = (e, n) => { const x = e - E0, y = n - N0, f = Math.max(low, x * sn + y * cs), q = 1 / (f + d0); X[0] = cx + B * (x * cs - y * sn) * q; X[1] = yh + A * q; return q }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = C.land; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'
    // what is in view, sorted into kinds and into near, middling and far
    const Z = this.data[R.id], sets = new Map(); this.stamp++; const home = R.home || (s => s); if (Z) for (let q = me.s - 900 - BLOCK; q < me.s + end * 1.15 + BLOCK; q += BLOCK) { const b = Math.floor(home(q) / BLOCK); for (const o of Z.blocks.get(R.loop ? (b % Z.laps + Z.laps) % Z.laps : b) || []) { // streets are kept by where they are along the road file
      if (o.seen === this.stamp) continue; o.seen = this.stamp; if (o.k === 5 && this.zoom < .19 || o.k === 4 && this.zoom < .125) continue
      const x = o.e - E0, y = o.n - N0, f = x * sn + y * cs, r = x * cs - y * sn; if (f + o.r < low || f - o.r > end) continue; const near = Math.max(f - o.r, low * .5), reach = (Math.max(f + o.r, 0) + d0) / B * cx; if (Math.abs(r) - o.r > reach) continue
      const q = d0 / (Math.max(near * .5 + f * .5, 0) + d0), band = q > .62 ? 0 : q > .32 ? 1 : 2, key = o.k * 4 + band; (sets.get(key) || sets.set(key, []).get(key)).push(o)
    } }
    const trace = list => { g.beginPath(); for (const o of list) { const p = o.p; at(p[0], p[1]); g.moveTo(X[0], X[1]); for (let i = 2; i < p.length; i += 2) { at(p[i], p[i + 1]); g.lineTo(X[0], X[1]) } if (o.k > 9) g.closePath() } }, THIN = [1, .64, .4], u = D * clamp(this.zoom / .3, .62, 1.12)
    for (const [k, colour] of [[12, C.town], [11, C.green], [10, C.water]]) for (let b = 0; b < 3; b++) { const L = sets.get(k * 4 + b); if (L) { trace(L); g.fillStyle = colour; g.fill('evenodd') } }
    for (let b = 2; b >= 0; b--) { const L = sets.get(24 + b); if (L) { trace(L); g.strokeStyle = C.water; g.lineWidth = 5 * u * THIN[b]; g.stroke() } const Q = sets.get(28 + b); if (Q) { trace(Q); g.strokeStyle = C.rail; g.lineWidth = 1.5 * u * THIN[b]; g.stroke() } }
    const WIDE = [8.5, 5, 7, 6, 5, 4]; for (const rim of [true, false]) for (let k = 5; k >= 0; k--) for (let b = 2; b >= 0; b--) { const L = sets.get(k * 4 + b); if (!L) continue; if (rim) trace(L), g.strokeStyle = C.rim[k], g.lineWidth = (WIDE[k] * THIN[b] + 1.7) * u; else trace(L), g.strokeStyle = C.road[k], g.lineWidth = WIDE[k] * THIN[b] * u; g.stroke() }
    // our own road, as a ribbon that narrows into the distance
    const ribbon = (a, b, wide, colour) => {
      a = clamp(a, (-39) * 16, (R.count - 42) * 16); b = clamp(b, a, (R.count - 42) * 16); if (b - a < 1) return; const l = [], r = []; for (let s = a, stop = false; !stop;) { if (s >= b) { s = b; stop = true } const q = s / 16 + 40, i = Math.min(R.count - 2, Math.floor(q)), t = q - i, T = mix(R.T[i], R.T[i + 1], t), e = mix(R.E[i], R.E[i + 1], t), n = mix(R.Q[i], R.Q[i + 1], t), z = at(e, n), m = Math.max(wide * D * .5 * (.28 + .72 * d0 * z), 1.3 * D), rel = T - this.turn, nx = Math.cos(rel), ny = Math.sin(rel) * .56; l.push(X[0] - nx * m, X[1] - ny * m); r.push(X[0] + nx * m, X[1] + ny * m); s += Math.max(16, (s - me.s) / 26) }
      g.beginPath(); g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); for (let i = r.length - 2; i >= 0; i -= 2) g.lineTo(r[i], r[i + 1]); g.closePath(); g.fillStyle = colour; g.fill()
    }
    const last = Math.min(me.s + end, this.goal?.s ?? R.length), w = 11; ribbon(me.s - d0 * .5, last, w + 4.5, C.deep); ribbon(me.s - d0 * .5, me.s, w, C.gone); ribbon(me.s, last, w, C.route)
    for (const e of traffic.events) { const how = e.kind === 'queue' && !e.gone ? 2 : e.kind === 'works' || e.kind === 'convoy' ? 1 : 0; if (how && e.s1 > me.s && e.s0 < last) ribbon(Math.max(me.s, e.s0 - (how > 1 ? 120 : 40)), Math.min(last, e.s1), w - 2, SLOW[how]) }
    const fog = g.createLinearGradient(0, TOP - 8 * D, 0, TOP + 24 * D); fog.addColorStop(0, '#000'); fog.addColorStop(1, '#0000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = fog; g.fillRect(0, 0, W, TOP + 24 * D); g.globalCompositeOperation = 'source-over' // the far end melts into the glass behind the clock
    // names of places and roads, wherever there is room for them
    const taken = [[0, 0, W, TOP + 9 * D], [0, H - LOW - 2 * D, W, H], [0, H - LOW - 38 * D, 38 * D, H], [cx - 19 * D, y0 - 22 * D, cx + 19 * D, y0 + 18 * D]], fits = (x, y, a, b) => { const q = [x - a / 2, y - b / 2, x + a / 2, y + b / 2]; if (q[0] < 3 * D || q[2] > W - 3 * D || taken.some(t => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1])) return false; taken.push(q); return true }
    const pins = this.list.filter(q => q.d > 25 && q.d < end * .7).slice(0, 4).map(q => { const i = clamp(Math.floor(q.s / 16) + 40, 0, R.count - 1), z = at(R.E[i], R.Q[i]), k = clamp(.5 + .42 * d0 * z, .6, .88) * D; return { q, x: X[0], y: X[1], k } }).filter(p => p.y - 35 * p.k > TOP + D); for (const p of pins) taken.push([p.x - 14 * p.k, p.y - 34 * p.k, p.x + 14 * p.k, p.y])
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    if (Z) { for (const q of Z.places) { const x = q.e - E0, y = q.n - N0, f = x * sn + y * cs; if (f < 0 || f > end * .8) continue; at(q.e, q.n); const px = (9.5 + q.size) * D; g.font = `700 ${px}px Signs,Arial,sans-serif`; const m = g.measureText(q.name).width; if (fits(X[0], X[1], m + 6 * D, px * 1.2)) { g.strokeStyle = C.halo; g.lineWidth = 3.5 * D; g.strokeText(q.name, X[0], X[1]); g.fillStyle = C.text; g.fillText(q.name, X[0], X[1]) } }
      let n = 0; const said = new Set(); for (const k of [0, 2, 3]) for (let b = 0; b < 2; b++) for (const o of sets.get(k * 4 + b) || []) { if (!o.ref || n > 3 || said.has(o.ref) || o.ref === R.label) continue; const m = (o.p.length >> 2) * 2; const x = o.p[m] - E0, y = o.p[m + 1] - N0; if (x * sn + y * cs < 0) continue; at(o.p[m], o.p[m + 1]); const px = 9 * D; g.font = `700 ${px}px Signs,Arial,sans-serif`; const wide = g.measureText(o.ref).width + 8 * D; if (!fits(X[0], X[1], wide, px * 1.55)) continue; said.add(o.ref); n++; const M = o.ref[0] === 'M' || / ?\(M\)/.test(o.ref); g.fillStyle = M ? '#0b5fae' : k ? '#fff' : '#00693c'; g.beginPath(); g[g.roundRect ? 'roundRect' : 'rect'](X[0] - wide / 2, X[1] - px * .78, wide, px * 1.55, 3.5 * D); g.fill(); g.strokeStyle = k && !M ? '#3a4557' : '#fff'; g.lineWidth = 1 * D; g.stroke(); g.fillStyle = M ? '#fff' : k ? '#1c2330' : '#ffd200'; g.fillText(o.ref, X[0], X[1] + px * .06) } }
    // warnings stand up off the road like pins
    for (const { q, x, y, k } of pins.reverse()) { const [colour, d] = KINDS[q.kind], r = 12.5 * k, py = y - 21 * k; g.fillStyle = '#0004'; g.beginPath(); g.ellipse(x, y, 5 * k, 2.4 * k, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6 * k, py + r * .8); g.lineTo(x + 6 * k, py + r * .8); g.fill(); g.beginPath(); g.arc(x, py, r + 1.8 * k, 0, 7); g.fill(); g.fillStyle = colour; g.beginPath(); g.arc(x, py, r, 0, 7); g.fill(); const z = k * .82; g.save(); g.translate(x, py); g.scale(q.flip ? -z : z, z); g.translate(-12, -12); g.fillStyle = '#fff'; g.fill(ICON[q.kind] ||= new Path2D(d), 'evenodd'); g.restore() }
    // friends, if you are riding with any
    for (const q of this.mates || []) { if (q.s < me.s - d0 * .42 || q.s > me.s + end * .8) continue; const f = q.s / 16 + 40, i = clamp(Math.floor(f), 0, R.count - 2), t = f - i, k = clamp(.45 + .55 * d0 * at(mix(R.E[i], R.E[i + 1], t), mix(R.Q[i], R.Q[i + 1], t)), .6, 1) * D; if (X[1] < TOP + 2 * D) continue; g.beginPath(); g.arc(X[0], X[1], 6.4 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(X[0], X[1], 4.4 * k, 0, 7); g.fillStyle = q.css; g.fill() }
    // and you
    g.save(); g.translate(cx, y0); g.fillStyle = this.dark ? '#8b74ff40' : '#6a4dff30'; g.beginPath(); g.ellipse(0, 0, 18 * D, 11 * D, 0, 0, 7); g.fill(); g.transform(1, 0, 0, .8, 0, 0); g.rotate(clamp(Math.atan2(me.u || 0, Math.max(me.v, 5)) * 3 + (me.lean || 0) * .3, -.6, .6)); const s = .88 * D; g.beginPath(); g.moveTo(0, -15 * s); g.lineTo(11 * s, 12 * s); g.quadraticCurveTo(0, 5 * s, -11 * s, 12 * s); g.closePath(); g.lineWidth = 5 * D; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#ff3d71'; g.fill(); g.restore()
  }
}
