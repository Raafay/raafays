// Every sound in the game. The engines are loops worked out from real gas flow and checked against real bikes; they fade
// into each other by engine speed and by throttle. The rest is open-licence recordings, and wind made here from noise.
// Nothing in here may throw or hold the game up. If a file is missing, that part is silent and the ride goes on.
const RATE = 44100, HERE = new URL('./sound/', import.meta.url), LOUD = .85, ISSUE = '?v=4' // change ISSUE whenever the files change, so nobody's phone mixes an old table with new sounds
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const dB = d => 10 ** (d / 20), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], rest = () => new Promise(r => setTimeout(r, 0))

// ---------- getting the files, in the background ----------
const fetched = {}, opened = {}
function grab(name) {
  return fetched[name] ||= fetch(new URL(name + ISSUE, HERE), { priority: 'low' }).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return name.endsWith('.json') ? r.json() : r.arrayBuffer() }).catch(e => { delete fetched[name]; throw e })
}
const room = () => { const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; return new C(1, 128, RATE) } // somewhere to decode before anyone has tapped the screen
const decode = (c, data) => new Promise((ok, no) => {
  const late = setTimeout(() => no(new Error('the decoder never answered')), 25000), good = b => { clearTimeout(late); ok(b) }, bad = e => { clearTimeout(late); no(e || new Error('could not be decoded')) }
  const p = c.decodeAudioData(data, good, bad); if (p && p.then) p.then(good, bad)
})
// Decoders add a little silence at the front, and not all the same amount. A short rising chirp marks the true start.
function mark(x) {
  const n = 882, m = new Float32Array(n), far = Math.min(6400, x.length - n); let best = 0, at = 0
  for (let i = 0; i < n; i++) { const t = i / RATE; m[i] = Math.sin(2 * Math.PI * (600 * t + 8400 / (2 * n / RATE) * t * t)) * Math.sin(Math.PI * i / n) }
  for (let a = 0; a < far; a++) { let s = 0; for (let i = 0; i < n; i += 1) s += m[i] * x[a + i]; if (s > best) { best = s; at = a } } return at
}
// No engine repeats itself exactly. A loop holds a few dozen turns; deal them out again in a new order until there is
// enough that nobody can hear it go round. Three channels: throttle open, holding a speed, throttle shut.
async function weave(c, x, zero, row) {
  const [rpm, N, L, ...q] = row, times = Math.max(3, Math.ceil(2.4 * RATE / L)), M = N * times, len = L * times, step = L / N, b = c.createBuffer(3, len, RATE), from = []
  while (from.length < M) { let k = Math.floor(Math.random() * N); for (let run = 3 + Math.floor(Math.random() * 7); run > 0 && from.length < M; run--) from.push(k++ % N) }
  const over = Math.floor(clamp(step * .3, 80, 480)), wrap = v => ((v % L) + L) % L, a1 = rnd(0, 6), a2 = rnd(0, 6), swell = m => 1 + .035 * Math.sin(2 * Math.PI * m / M + a1) + .025 * Math.sin(6 * Math.PI * m / M + a2)
  for (let ch = 0; ch < 3; ch++) {
    await rest(); const y = b.getChannelData(ch), s = zero + q[ch], end = s + L, g = q[ch + 3]
    for (let m = 0; m < M; m++) {
      const i0 = Math.ceil(m * step), i1 = Math.min(len, Math.ceil((m + 1) * step)), last = from[(m + M - 1) % M] + 1; let r = s + wrap(i0 + Math.round((from[m] - m) * step)), k = g * swell(m); const dk = (g * swell(m + 1) - k) / (i1 - i0)
      for (let i = i0; i < i1; i++) { y[i] = x[r] * k; k += dk; if (++r === end) r = s }
      if (last % N !== from[m]) { let o = s + wrap(i0 + Math.round((last - m) * step)); const h = g * swell(m); for (let i = 0; i < over && i0 + i < i1; i++) { y[i0 + i] += (x[o] * h - y[i0 + i]) * (1 - i / over); if (++o === end) o = s } }
    }
  }
  return { rpm, buffer: b }
}
async function work(name) { // decode one file and cut it up, a little at a time so the picture never stops
  const table = await grab('sounds.json'), info = table.files[name], data = await grab(name + '.mp3'), c = room(), out = { one: {}, loops: null }
  const x = (await decode(c, data)).getChannelData(0), zero = mark(x); delete fetched[name + '.mp3']; await rest()
  for (const [k, [at, n, g, p, q]] of Object.entries(info.one)) { const d = c.createBuffer(1, n, RATE); d.getChannelData(0).set(x.subarray(zero + at, zero + at + n)); out.one[k] = { buffer: d, g, p, q } }
  await rest()
  if (info.loops) { out.loops = []; for (const row of info.loops) out.loops.push(await weave(c, x, zero, row)) }
  return out
}
const files = { sport: 'engine-sport', super: 'engine-super' }, tries = {}
const open = name => opened[name] ||= work(name).catch(e => { // if it fails, try again now and then, but don't pester
  const n = tries[name] = (tries[name] || 0) + 1; if (n === 1) console.warn('No sound from', name, e.message); if (n < 5) setTimeout(() => { delete opened[name] }, 8000 * n); return null
})

// ---------- sounds that are made, not fetched ----------
const made = {}
function noise() { // two ears' worth of soft, wind-like noise, and some plain hiss
  const n = RATE * 7, f = 4410, one = soft => { const d = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (soft) { a = .997 * a + w * .10; b = .963 * b + w * .30; c = .57 * c + w * .50; d[i] = (a + b + c) * .16 } else d[i] = w * .5 } for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k) } return d.subarray(0, n - f) }
  made.left = one(true); made.right = one(true); made.hiss = one(false)
}
function ribs() { // the raised ribs along the edge of a motorway, half a metre apart, at 30 metres a second
  const step = RATE / 60, n = Math.round(step * 60), d = new Float32Array(n); for (let k = 0; k < 60; k++) { const g = rnd(.7, 1.1), at = Math.round(k * step); let h = 0; for (let i = 0; i < 1400; i++) { const t = i / RATE; h += ((Math.random() * 2 - 1) - h) * .35; d[(at + i) % n] += g * (Math.sin(2 * Math.PI * 78 * t) * Math.exp(-t * 95) * .8 + Math.sin(2 * Math.PI * 205 * t) * Math.exp(-t * 170) * .5 + h * Math.exp(-t * 260) * 1.7) * (1 - Math.exp(-t * 3000)) } } return d
}
const TEETH = [[18, .8, 0], [36, .5, 1], [54, .13, 2], [9.2, .22, .5], [27.6, .16, 1.7]] // how many times a turn of the engine each part of the note comes round, how loud, and where it starts
function whine() { // the gears that drive the supercharger: two clean lines, one twice the other, with the wobble real gears have. 8000 rpm
  const turns = 300, n = Math.round(turns * 60 / 8000 * RATE), d = new Float32Array(n), w = 2 * Math.PI * turns / n, slow = [1, 2, 3, 5, 7].map(k => [k * 2 * Math.PI / n, rnd(0, 6), rnd(.4, 1)]); let h1 = 0, h2 = 0
  let j = 0; for (let i = 0; i < n; i++) {
    if (i % 64 === 0) { j = 0; for (const [k, p, a] of slow) j += a * Math.sin(k * i + p) } const a = w * i, bend = .35 * Math.sin(a) + .25 * j, wob = 1 + .28 * Math.sin(a + .4) + .14 * Math.sin(2 * a + 1) + .16 * j; let v = 0
    for (const [o, g, p] of TEETH) v += g * Math.sin(o * a + p + bend)
    const r = Math.random() * 2 - 1; h1 += (r - h1) * .55; h2 += (h1 - h2) * .22; d[i] = v * wob * .5 + (h1 - h2) * .34 * wob
  } return d
}
function walls() { // how a road tunnel answers: a crowd of early returns, then a long ring that loses its top first
  const n = Math.round(RATE * 2.3), L = new Float32Array(n), R = new Float32Array(n)
  for (const d of [L, R]) { let lp = 0; for (let i = 0; i < n; i++) { const t = i / RATE, k = .62 * Math.exp(-t * 2.4) + .10; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 3.1) * (t < .012 ? 0 : 1) * .030 } for (let e = 0; e < 26; e++) { const t = .011 + .09 * Math.random() ** 1.4, i = Math.floor(t * RATE), g = rnd(-1, 1) * .07 * Math.exp(-t * 14); for (let k = 0; k < 9; k++) d[i + k] += g * (1 - k / 9) } } return [L, R]
}
const steps = [noise, () => { made.ribs = ribs() }, () => { made.whine = whine() }, () => { made.walls = walls() }], make = () => { while (steps.length) steps.shift()() }, makeSome = () => { if (steps.length) { steps.shift()(); setTimeout(makeSome, 30) } }

// Called once while the game loads. It starts everything and comes straight back.
export async function prepare() { grab('sounds.json').catch(() => { }); for (const n of ['engine-sport', 'ride', 'engine-super', 'crash']) grab(n + '.mp3').catch(() => { }); setTimeout(makeSome, 60); setTimeout(() => { open('ride').then(() => open('crash')) }, 400) }
// For tests: wait until everything has arrived.
export const all = () => Promise.all(['engine-sport', 'engine-super', 'ride', 'crash'].map(open))
if (typeof window !== 'undefined') prepare().catch(() => { })

export class Sound {
  constructor() { this.on = true; this.ready = false; this.mode = 'ride'; this.one = {}; this.busy = [] }

  // Phones only allow sound after a tap, so this runs from the Ride button.
  start(given) {
    if (this.ctx) { this.wake(); return }
    try {
      const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A && !given) return
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch { }
      const c = this.ctx = given || new A({ latencyHint: 'interactive' }); make(); this.build(c); this.ready = true; this.then = c.currentTime; this.wake(); this.fade(this.on ? LOUD : 0, .4)
      if (c.close) for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (!this.asleep && c.state !== 'running') this.wake() }, { passive: true }) // an iPhone may only allow it on a later tap
      for (const n of ['ride', 'crash']) open(n).then(f => { if (f) { Object.assign(this.one, f.one); this.beds() } })
    } catch (e) { console.warn('No sound:', e.message); this.ready = false }
  }

  // The desk: engine, road, others and head each have a fader; the ears close over all of it after a crash.
  build(c) {
    const g = (v = 1, to) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n }
    const f = (type, hz, q = .7, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; if (to) n.connect(to); return n }
    const buf = (...d) => { const b = c.createBuffer(d.length, d[0].length, RATE); d.forEach((v, i) => b.getChannelData(i).set(v)); return b }
    const spin = (b, to, at = 0) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(c.currentTime, at); return s }
    Object.assign(this, { g, f, buf, spin })
    // the last things before the speaker: a gentle squeeze, then the volume, then a soft stop that nothing can get past
    const end = c.createWaveShaper(), curve = new Float32Array(2049), pre = g(1 / 1.6, end), press = c.createDynamicsCompressor()
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x) * 1.6; curve[i] = Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)) }
    end.curve = curve; end.connect(c.destination)
    press.threshold.value = -12; press.knee.value = 10; press.ratio.value = 4; press.attack.value = .004; press.release.value = .22
    this.out = g(0, pre); press.connect(this.out); this.ui = g(this.on ? LOUD : 0, pre)
    this.ears = f('lowpass', 20000, .5, press); this.head = g(1, press); this.jolt = g(1, this.out) // the hit goes round the squeeze, so nothing softens it
    // the engine, from the pipes to the ear. `cut` is the spark, `shut` is what is left with the throttle closed
    this.engine = g(1, this.ears); this.bare = f('highshelf', 2600, .7, this.engine); this.bright = f('peaking', 2100, .8, this.bare); this.roar = f('peaking', 520, .8, this.bright)
    this.tone = f('lowpass', 7000, .5, this.roar); this.motor = g(1, this.tone); this.cut = g(1, this.motor); this.shut = g(1, this.motor)
    // a tunnel: the engine thrown back by the walls, drifting a little so that a steady note can't sit and cancel itself
    const v = c.createConvolver(), [wl, wr] = made.walls, wb = c.createBuffer(2, wl.length, c.sampleRate), drift = c.createDelay(.05), slow = c.createOscillator()
    wb.getChannelData(0).set(wl); wb.getChannelData(1).set(wr); v.normalize = false; v.buffer = wb; v.connect(this.ears)
    drift.delayTime.value = .010; slow.frequency.value = .63; slow.connect(g(.0017, drift.delayTime)); slow.start(); drift.connect(v); this.ring = g(0, f('highpass', 170, .6, drift)); this.echoes = 0
    // wind: the roar, the whistle round the visor, and the thump of dirty air behind a lorry
    const air = buf(made.left, made.right), hiss = this.hiss = buf(made.hiss), bed = name => this[name] = g(0, this.ears)
    spin(air, this.windF = f('lowpass', 300, .3, bed('wind'))); spin(air, this.whipF = f('bandpass', 900, .55, bed('whip')), 3.1); spin(air, f('lowpass', 85, 1.1, bed('thump')), 1.7)
    // the road, water off the tyres, the ribs and grit of the hard shoulder, and rain
    spin(air, f('bandpass', 170, .8, bed('road')), 5); spin(hiss, this.tyreF = f('bandpass', 2600, .5, bed('tyre')), 2); this.ribs = spin(buf(made.ribs), bed('rib')); spin(hiss, f('bandpass', 1500, .6, bed('grit')), 4); spin(hiss, f('highpass', 3800, .5, bed('pour')), 1); bed('patter')
    // what rings in the head after a crash
    this.tin = g(0, this.head); for (const [hz, a] of [[3150, 1], [4730, .3], [3150.7, .5]]) { const o = c.createOscillator(); o.frequency.value = hz; o.connect(g(a, this.tin)); o.start() }
  }
  // The loops that come with the files, once they have arrived.
  beds() { if (!this.ready || this.patterS || !this.one.drops) return; this.patterS = this.spin(this.one.drops.buffer, this.g(this.one.drops.g, this.patter)) }

  // The walls cost a phone some work, so they are only plugged in while something is going to them.
  echo(on) { const t = this.ctx.currentTime; if (on && !this.echoes) this.tone.connect(this.ring); if (on) this.echoes = t + 3; else if (this.echoes && t > this.echoes) { this.tone.disconnect(this.ring); this.echoes = 0 } }
  // Move a control smoothly. `k` is how long it takes, in seconds.
  to(p, v, k = .04) { if (!Number.isFinite(v)) return; if (p.was !== undefined && Math.abs(p.was - v) <= Math.abs(v) * .0005 + 1e-6) return; p.was = v; p.setTargetAtTime(v, this.ctx.currentTime, k) }

  clear(p) { p.cancelScheduledValues(this.ctx.currentTime); p.was = undefined; return p }

  // Put the right engine on the bench. All its loops start together and are pitched together, so they stay in step for ever.
  wants(bike) {
    if (!bike || this.bike === bike) return; this.bike = bike; const name = files[bike] || files.sport
    open(name).then(f => {
      if (this.bike !== bike || !this.ready) return; if (!f) { this.bike = null; this.retry = this.ctx.currentTime + 9; return }
      const c = this.ctx, t = c.currentTime, old = this.set, source = b => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s }
      if (old) { old.out.gain.setTargetAtTime(0, t, .03); old.sing?.setTargetAtTime(0, t, .03); setTimeout(() => { for (const s of [...old.loops.map(l => l.s), old.whine]) try { s?.stop() } catch { } old.out.disconnect() }, 400) }
      // every loop has three channels: open, holding, shut. They are mixed by engine speed first, then split and mixed by throttle
      const out = this.g(0), split = c.createChannelSplitter(3), on = this.g(0, this.cut), mid = this.g(0, this.cut), off = this.g(0, this.shut); out.channelInterpretation = 'discrete'; out.connect(split); split.connect(on, 0); split.connect(mid, 1); split.connect(off, 2)
      const loops = f.loops.map(({ rpm, buffer }) => { const g = this.g(0, out), s = source(buffer); g.channelInterpretation = 'discrete'; s.playbackRate.value = (this.rpm || 3000) / rpm; s.connect(g); s.start(t); return { rpm, s, g: g.gain } })
      const set = { bike, out, on: on.gain, mid: mid.gain, off: off.gain, loops, whine: null, sing: null, r: 0 }
      if (bike === 'super') { const g = this.g(0, this.motor); set.whine = source(this.buf(made.whine)); set.whine.connect(g); set.sing = g.gain; set.whine.start(t) }
      Object.assign(this.one, f.one); this.set = set; out.gain.setTargetAtTime(1, t, .05)
      for (const o of Object.values(files)) if (o !== name) delete opened[o] // the other bike's loops are big, so let them go
    })
  }
  // Turn the engine to a speed and a throttle. pitch bends it all, for the replay.
  turn(rpm, load, k = .03, pitch = 1) {
    const E = this.set; this.rpm = rpm; if (!E) return; const L = E.loops, r = clamp(rpm, 700, 15500) * pitch; let i = 0; while (i < L.length - 2 && rpm > L[i + 1].rpm) i++
    const q = clamp(Math.log(rpm / L[i].rpm) / Math.log(L[i + 1].rpm / L[i].rpm), 0, 1), w = v => v <= 0 ? 0 : v ** .85, t = this.ctx.currentTime
    if (Math.abs(r - E.r) > E.r * .0002) { E.r = r; for (const l of L) l.s.playbackRate.setTargetAtTime(r / l.rpm, t, k); E.whine?.playbackRate.setTargetAtTime(r / 8000, t, k) } // all or none, or they would drift apart
    L.forEach((l, j) => { this.to(l.g, j === i ? w(1 - q) : j === i + 1 ? w(q) : 0, .02) })
    const a = clamp(load / .3, 0, 1), b = clamp((load - .3) / .7, 0, 1); this.to(E.off, w(1 - a), .025); this.to(E.mid, w(a) * w(1 - b), .025); this.to(E.on, w(b), .025)
  }

  fade(v, t = .2) {
    if (!this.ready) return; const to = this.on ? v : 0; clearTimeout(this.nap); this.out.gain.setTargetAtTime(to, this.ctx.currentTime, t / 3)
    if (to > 0) this.wake(); else if (this.ctx.close && this.on) this.nap = setTimeout(() => this.sleep(), t * 1000 + 3500) // nothing to hear, so rest the phone
  }
  toggle(on) { this.on = on; if (!this.ready) return; this.fade(on ? LOUD : 0); this.ui.gain.setTargetAtTime(on ? LOUD : 0, this.ctx.currentTime, .05) }
  sleep() { this.asleep = true; this.beep(false); if (this.ctx?.close && this.ctx.state === 'running') this.ctx.suspend()?.catch?.(() => { }) }
  wake() { this.asleep = false; if (this.ctx?.close && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume()?.catch?.(() => { }) }

  // ---------- every frame of the ride ----------
  update(o) { // bike, rpm, throttle 0..1, speed m/s, wet, rain, tunnel, shoulder, engine 0..1, buffet 0..1
    if (!this.ready) { if (o?.bike) open(files[o.bike] || files.sport); return } if (!o) return // on the start screen: get the picked bike ready
    const t = this.ctx.currentTime, dt = clamp(t - this.then, .002, .1); this.then = t; this.sky = { wet: o.wet || 0, rain: o.rain || 0, tunnel: o.tunnel || 0 }
    if (o.engine > 0 && this.mode !== 'ride') this.again(); if (!this.bike && t > (this.retry || 0) || o.bike !== this.bike) this.wants(o.bike)
    if (this.mode === 'ride') this.ride(o, t, dt); else if (this.mode === 'done') this.easeOff(t)
  }
  ride(o, t, dt) {
    const v = clamp(o.speed || 0, 0, 130), eng = clamp(o.engine ?? 1, 0, 1), sup = o.bike === 'super', to = this.to.bind(this), tun = o.tunnel || 0, wet = o.wet || 0
    let load = clamp(o.throttle ?? .3, 0, 1), rpm = clamp(o.rpm || 1250, 900, 15000); const drift = (name, size, quick) => this[name] = (this[name] || 0) + (rnd(-1, 1) * size - (this[name] || 0)) * Math.min(1, dt * quick)
    // nobody holds a throttle perfectly still, and an idling engine hunts
    this.hunt = (this.hunt || 0) + (rnd(-1, 1) * .9 - (this.hunt || 0) * 2.2) * dt * 3; rpm *= 1 + this.hunt * (rpm < 2200 ? .020 : .0035); drift('sway', 1.5, 14)
    const blip = this.blip ? clamp(1 - (t - this.blip) / .16, 0, 1) : 0; if (blip > 0) load = Math.max(load, .85 * Math.min(1, blip * 2.2))
    const was = this.load ?? load, rise = (load - was) / dt; this.load = load; this.gasp = Math.max((this.gasp || 0) - dt * 1.9, clamp(rise * .16, 0, 1)) // the airbox gulps when the throttle snaps open
    this.turn(rpm, load); this.last = { rpm, speed: v, load, bike: o.bike }

    // the engine's tone: opens up with the throttle, hardens above 9000. `body` lifts the middle at low revs, which is all a small speaker can play
    const fast = ease(v, 38, 95), hard = ease(rpm, 8600, 12600), body = 1 - ease(rpm, 9000, 14500), sing = this.set?.sing
    to(this.engine.gain, eng * dB((sup ? -5 : -6.5) - 5 * fast + 3 * ease(rpm, 9000, 14500) * load + this.sway * 1.7), .05)
    to(this.tone.frequency, 1900 + 7600 * load ** .8 + rpm * .22, .05); to(this.bright.gain, 5 * body + load * (sup ? 2 + 3 * hard : 1 + 6 * hard), .06); to(this.roar.gain, 4 * body + 2.5 * load + 6 * this.gasp, .04)
    if (sing) to(sing, eng * dB(-38 + 6 * load + 9 * ease(rpm, 2000, 8000)), .06) // the supercharger, loudest on the throttle

    // throttle shut: fuel left in the pipes crackles, thick at first and then now and again
    if (load < .2) {
      this.shutFor = (this.shutFor || 0) + dt; const odds = (sup ? 13 : 11) * ease(rpm, 3400, 7500) * Math.exp(-this.shutFor / .9) + (sup ? .8 : .5) * ease(rpm, 4500, 8000)
      if (this.shutFor > .07 && Math.random() < odds * dt * eng) this.pop(-19 + 16 * Math.random() ** 1.8)
    } else { this.shutFor = 0; if (load > .45) this.boost = Math.min(1, (this.boost || 0) + dt * 2.5) }
    // and the supercharger's air has nowhere to go
    if (sup && load < .22 && was >= .22 && (this.boost || 0) > .35 && !(this.shifting > t)) {
      this.play(pick(['chirp1', 'chirp2', 'chirp3']), { gain: dB(-1) * this.boost * eng * ease(rpm, 3000, 7000), rate: rnd(.92, 1.08) * mix(.85, 1.12, ease(rpm, 4000, 12000)), bus: this.motor }); this.boost = 0
    }
    // tunnel: the walls throw the engine back, and there is less wind
    this.echo(tun > .01); to(this.ring.gain, eng * tun * dB(sup ? -4 : -5.5) * 1.05, .12)

    // wind. It passes the engine at about 100 mph, it is never steady, and it slaps about beside a lorry
    const buf = clamp(o.buffet || 0, 0, 1), u = Math.max(v, 1) / 44.7, w = eng * .47 * u ** 1.24 * (1 - .25 * tun); drift('gust', 2.4, 3 + v * .10); drift('slap', 3, 16); const gust = clamp(1 + this.gust * .22 + this.slap * .34 * buf, .25, 2.2)
    to(this.wind.gain, .62 * w * gust * (1 + .35 * buf), .035); to(this.windF.frequency, (210 + 420 * u) * (1 + .12 * this.gust), .05)
    to(this.whip.gain, .125 * w * u ** .35 * clamp(gust * 1.05, .3, 1.8), .04); to(this.whipF.frequency, 620 + 560 * u, .08)
    to(this.thump.gain, eng * buf * (.9 + .8 * Math.abs(this.slap)) * clamp(u, .4, 1.6) * 1.6, .03)
    // the road: a low roar, and water off the tyres when it is wet
    to(this.road.gain, eng * .25 * u ** 1.1, .08); to(this.tyre.gain, eng * .046 * u * (.22 + wet) * (1 - .3 * tun), .08); to(this.tyreF.frequency, 1500 + 1500 * u, .1)
    // rain on the helmet: single taps when slow, a steady rattle when fast
    const r = eng * (o.rain || 0); to(this.patter.gain, r * dB(-9 + 3.5 * ease(v, 5, 40)), .15); to(this.pour.gain, r * (.007 + .014 * u), .2); if (this.patterS) to(this.patterS.playbackRate, .95 + v * .0035, .2)
    // the hard shoulder: the ribs first, then rough, dirty tarmac
    this.edge = o.shoulder ? (this.edge || 0) + dt : 0; const over = o.shoulder ? eng : 0
    to(this.rib.gain, over * (this.edge < .55 ? .72 : .30), .015); to(this.ribs.playbackRate, clamp(v / 30, .3, 3.2), .03); to(this.grit.gain, over * .085 * clamp(u, .2, 1.6), .05)
  }
  easeOff(t) { // the finish: roll off and let it run down
    const q = t - this.doneAt, L = this.last || { rpm: 5000, speed: 30 }, k = Math.exp(-q / 1.1), u = L.speed / 44.7 * k, to = this.to.bind(this)
    this.turn(1300 + (L.rpm - 1300) * k, .06, .05); to(this.tone.frequency, 2600, .2); to(this.engine.gain, .8 * Math.max(0, 1 - q / 3.2), .1); if (this.set?.sing) to(this.set.sing, 0, .3)
    to(this.wind.gain, .29 * u ** 1.24, .1); to(this.whip.gain, .06 * u ** 1.6, .1); to(this.tyre.gain, .02 * u, .1); to(this.road.gain, .25 * u, .1); for (const n of ['rib', 'grit', 'thump', 'ring', 'patter', 'pour']) to(this[n].gain, 0, .1)
  }
  hush(k = .05) { for (const n of ['wind', 'whip', 'thump', 'tyre', 'road', 'rib', 'grit', 'pour', 'patter', 'ring', 'engine']) this.to(this[n].gain, 0, k); if (this.set?.sing) this.to(this.set.sing, 0, k) }
  // Back on the bike.
  again() {
    const t = this.ctx.currentTime, set = (p, v, k) => this.clear(p).setTargetAtTime(v, t, k); this.mode = 'ride'; clearTimeout(this.nap); this.stopScene(.25); this.to(this.bare.gain, 0, .05)
    set(this.ears.frequency, 20000, .15); set(this.tin.gain, 0, .1); set(this.cut.gain, 1, .02); set(this.shut.gain, 1, .02); this.clear(this.wind.gain); this.clear(this.whip.gain); this.free()
    this.boost = 0; this.shot = this.load = undefined
  }
  // Forget any engine speeds planned ahead. All the loops together, so they stay in step.
  free() { if (!this.set) return; const t = this.ctx.currentTime; this.set.r = 0; for (const l of this.set.loops) l.s.playbackRate.cancelScheduledValues(t); this.set.whine?.playbackRate.cancelScheduledValues(t) }

  // ---------- one-off sounds ----------
  // Every recording sits at the same loudness, so `gain` means the same thing for all of them.
  play(name, { gain = 1, rate = 1, pan = 0, pan2 = pan, wait = 0, skip = 0, into = .004, low = 0, high = 0, bus = this.ears, long = 0 } = {}) {
    const q = this.one[name]; if (!this.ready || !q || !(gain > .0008)) return null
    const c = this.ctx, t = c.currentTime + wait, secs = (q.buffer.length / RATE - skip) / rate; this.busy = this.busy.filter(e => e > c.currentTime); if (this.busy.length > 30) return null; this.busy.push(t + secs)
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = q.buffer; s.playbackRate.value = rate; let n = s
    for (const [type, hz] of [['lowpass', low], ['highpass', high]]) if (hz) { const f = this.f(type, hz, .6); n.connect(f); n = f }
    n.connect(g); n = g; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * q.g, t + into)
    if ((pan || pan2) && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(pan, t); if (pan2 !== pan) p.pan.linearRampToValueAtTime(pan2, t + (long || secs)); n.connect(p); n = p }
    n.connect(bus); s.onended = () => n.disconnect(); s.start(t, skip); return { s, g }
  }
  pop(loud = -6) { // a crack in the exhaust, sometimes with another on its heels
    const n = 1 + Math.floor(Math.random() * 6); this.play('pop' + n, { gain: dB(loud), rate: rnd(.86, 1.16), bus: this.motor }); if (Math.random() < .35) this.play('pop' + (1 + n % 6), { gain: dB(loud - 5), rate: rnd(.9, 1.2), wait: rnd(.025, .07), bus: this.motor })
  }
  shift() { // changing up: the spark is cut for a moment, the gear drops in, and it pulls again
    if (!this.ready) return; const t = this.ctx.currentTime, p = this.cut.gain, pulling = (this.last?.load || 0) > .4; this.shifting = t + .25
    p.cancelScheduledValues(t); p.setTargetAtTime(.05, t, .005); p.setTargetAtTime(1.12, t + .062, .012); p.setTargetAtTime(1, t + .13, .05)
    this.play('clunk', { gain: dB(-11), rate: rnd(.95, 1.1), wait: .012, bus: this.motor }); this.pop(pulling ? rnd(-9, -5) : -16); if (pulling && this.bike === 'super') this.play('peep', { gain: dB(-7), rate: rnd(1, 1.15), wait: .01, bus: this.motor })
  }
  drop() { if (!this.ready) return; this.blip = this.ctx.currentTime; this.play('clunk', { gain: dB(-9), rate: rnd(.82, .95), bus: this.motor }) } // changing down: a blip to match the revs
  clip() { this.play('bit3', { gain: dB(3), rate: rnd(.6, .72), low: 5000 }); this.play('bit2', { gain: dB(-1), rate: rnd(.8, .95), wait: .015 }); this.knock(92, .10, .5) }
  click() { this.play('click', { gain: dB(-14), rate: 1.05, bus: this.head }); this.play('click', { gain: dB(-19), rate: .9, wait: .11, bus: this.head }) }
  // Three small instruments: a dull knock, a puff of air, and a soft bell.
  knock(hz, secs, gain, wait = 0, bus = this.ears) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(hz * 1.5, t); o.frequency.exponentialRampToValueAtTime(hz * .7, t + secs)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + secs * 1.6); o.connect(g); g.connect(bus); o.start(t); o.stop(t + secs * 1.7)
  }
  puff(hz, secs, gain, { q = 1, wait = 0, pan = 0, to = hz, into = .004, bus = this.ears } = {}) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), f = this.f('bandpass', hz, q), g = c.createGain(); s.buffer = this.hiss; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + secs)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + into); g.gain.exponentialRampToValueAtTime(.0004, t + secs); s.connect(f); f.connect(g); let n = g; if (pan && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = pan; g.connect(n) }
    n.connect(bus); s.start(t, rnd(0, 5)); s.stop(t + secs + .02)
  }
  bell(hz, secs, gain, wait = 0) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + wait
    for (const [m, a, d] of [[1, 1, 1], [2, .22, .6], [3.01, .07, .35]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * a, t + .012); g.gain.setTargetAtTime(0, t + .02, secs * d / 4); o.connect(g); g.connect(this.ui); o.start(t); o.stop(t + secs * 1.6) }
  }
  tick(high) { if (high) { this.bell(587.3, .7, .075); this.bell(880, .9, .063, .13) } else { this.puff(1700, .15, 1.5, { q: .6, to: 520, into: .010 }); this.knock(105, .07, .34) } } // saved at a stop; or a near miss, a slap of air
  camera() { for (const w of [0, .46]) { this.puff(4200, .10, .70, { q: .8, to: 1500, into: .001, wait: w }); this.knock(240, .035, .2, w) } } // the box at the roadside flashes twice
  finish() { if (!this.ready) return; this.mode = 'done'; this.doneAt = this.ctx.currentTime; this.beep(false); for (const [hz, w] of [[293.7, 0], [440, .16], [587.3, .34]]) this.bell(hz, 2.6, .09, w) }

  // The rider's own twin horn, for as long as the button is held.
  beep(on) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime, q = this.one.horn, loud = dB(3.5)
    if (on) {
      if (this.horning || !q || this.mode !== 'ride') return; const s = c.createBufferSource(), g = this.g(q.g * loud, this.ears); s.buffer = q.buffer; s.loop = true; s.loopStart = q.p / RATE; s.loopEnd = q.q / RATE
      s.connect(g); g.connect(this.ring); s.start(t); this.horning = { s, g }
    } else if (this.horning) { const { s, g } = this.horning; this.horning = null; g.gain.setTargetAtTime(0, t, .012); try { s.stop(t + .12) } catch { } this.play('horn', { gain: loud, skip: q.q / RATE, into: .008 }) } // the end of the real recording
  }
  // Someone else's. `side` is -1 left, 1 right.
  horn(side = 1, big = false) {
    if (big) return void this.play('air1', { gain: dB(4), rate: rnd(.94, 1.04), pan: side * .35, pan2: side * .75, low: 5200 })
    const n = this.lastHorn = pick(['hornA', 'hornB', 'hornC', 'hornD', 'hornE'].filter(h => h !== this.lastHorn)), r = rnd(.95, 1.05), o = { gain: dB(rnd(-1, 3)), pan: side * .4, pan2: side * .8, low: 6500 }
    this.play(n, { ...o, rate: r }); if (n < 'hornD' && Math.random() < .5) this.play(n, { ...o, rate: r * .985, wait: rnd(.34, .5) }) // the short ones are often given twice
  }
  skid(side = 0) { this.play(pick(['skid1', 'skid2']), { gain: dB(rnd(0, 3)), rate: rnd(.9, 1.08), pan: side * .5, pan2: side * .8 }) }
  // Going past somebody. rush is how hard: the difference in speed and how close. kind can be a vehicle's type, if known.
  pass(side = 1, big = false, rush = .6, wet = this.sky?.wet || 0, kind = '') {
    const van = /\bvan|luton|works/.test(kind) || !kind && Math.random() < .15, n = pick(big ? ['lorry1', 'lorry2'] : van ? ['van1', 'van2'] : ['car1', 'car2', 'car3']), q = this.one[n]; if (!q) return
    const rate = clamp((big ? .80 : .92) + .30 * rush, .8, 1.45) * rnd(.95, 1.05), lead = big ? .16 : .09, near = clamp(rush, .2, 1.4) // `lead`: how long until it is loudest
    this.play(n, { gain: dB((big ? 4 : 0) + 8 * Math.log2(clamp(rush, .15, 1.8) + .25)), rate, skip: Math.max(0, q.p - lead * rate), into: big ? .05 : .03, pan: side * .35, pan2: side * .95, long: big ? .4 : .16, low: 2600 + 6500 * wet })
    if (big) this.puff(120, .55, .9 * near, { q: .7, to: 60, into: .09, pan: side * .4 }); if (wet > .15) this.puff(big ? 3000 : 4200, big ? .8 : .34, .10 * wet * near * (big ? 1.5 : 1), { q: .5, to: 1900, into: .05, pan: side * .7 })
  }

  // ---------- the crash ----------
  // The hit, from inside the helmet. Then the ears close, the engine screams for a moment and dies, pieces land, and it goes quiet.
  crash({ speed = 30, closing = speed, big = false } = {}) {
    if (!this.ready) return; this.beep(false); const t = this.ctx.currentTime, k = clamp(Math.abs(closing) / 28, .25, 1.15), L = this.last || { rpm: 7000 }, E = this.set
    this.mode = 'fall'; this.fell = this.down = t; this.landed = 0; this.stopScene(.05); this.crashed = { rpm: L.rpm, speed, big, k, bike: this.bike }
    this.play(big ? 'bang' : 'hit', { gain: dB(6 + 8 * Math.min(1, k)), rate: rnd(.95, 1.04), into: .0006, bus: this.jolt }); this.knock(big ? 40 : 52, .22, .9 * k, 0, this.jolt)
    // the wheel leaves the road: the engine runs up to its limit, stutters there, and is cut
    const p = this.cut.gain, up = Math.min(14200, L.rpm * 1.25 + 900); p.cancelScheduledValues(t); p.setTargetAtTime(.38, t, .01)
    if (E) { this.free(); for (const l of E.loops) { const r = l.s.playbackRate; r.setTargetAtTime(up / l.rpm, t, .06); r.setTargetAtTime(1500 / l.rpm, t + .42, .30) } if (E.sing) this.to(E.sing, 0, .1) }
    for (let i = 0; i < 5; i++) { p.setTargetAtTime(.06, t + .16 + i * .055, .004); p.setTargetAtTime(.34, t + .186 + i * .055, .006) } p.setTargetAtTime(0, t + .44, .05); this.shut.gain.setTargetAtTime(0, t + .5, .12)
    for (const n of ['wind', 'whip']) this.clear(this[n].gain).setTargetAtTime(0, t + .1, .55); for (const n of ['thump', 'rib', 'grit', 'patter', 'pour', 'road', 'tyre', 'ring']) this.to(this[n].gain, 0, .12)
    // the ears shut and slowly come back, with a thin ringing
    const e = this.clear(this.ears.frequency), q = this.clear(this.tin.gain); e.setTargetAtTime(8000, t, .02); e.setTargetAtTime(750, t + .30, .20); e.setTargetAtTime(1700, t + 1.7, 1.); q.setTargetAtTime(.030 * clamp(k, .5, 1), t + .28, .16); q.setTargetAtTime(.004, t + 1.6, 1.5)
    // pieces come down over the next couple of seconds
    for (let i = 0, n = 5 + Math.round(6 * k); i < n; i++) { const w = .22 + 1.7 * Math.random() ** 1.5; this.bit({ gain: dB(rnd(-9, 0) - w * 5), rate: rnd(.75, 1.25), wait: w, pan: rnd(-.8, .8), low: 5000 }) }
    // the slide waits for the bike to land. Then breathing, close, inside the helmet: the first is one let go
    this.grind = this.bed('scrape', { low: 5200 }); this.breath = this.bed('breath', { bus: this.head, wait: .72, at: 1.45 }); this.breath?.g.gain.setTargetAtTime(this.breath.k * dB(-6), t + .74, .22)
  }
  bit(o) { this.play('bit' + (1 + Math.floor(Math.random() * 6)), o) } // some piece of the bike
  // A loop that belongs to the crash or the closed road, and stops with it.
  bed(name, { gain = 0, rate = 1, low = 0, high = 0, pan = 0, bus = this.ears, at = 0, wait = 0 } = {}) {
    const q = this.one[name]; if (!q || !this.ready) return null; const c = this.ctx, s = c.createBufferSource(), g = this.g(gain * q.g), f = low ? this.f('lowpass', low, .5) : null, line = [s, f, high ? this.f('highpass', high, .5) : null, g]
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; line.push(p) } line.filter(Boolean).reduce((a, b) => (a.connect(b), b)).connect(bus)
    s.buffer = q.buffer; s.loop = true; s.playbackRate.value = rate; s.start(c.currentTime + wait, at); const b = { s, g, f, k: q.g, rate: s.playbackRate }; (this.scene ||= []).push(b); return b
  }
  stopScene(k = .2) { const t = this.ctx.currentTime; for (const b of this.scene || []) { b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, k); try { b.s.stop(t + k * 7) } catch { } } this.scene = []; this.grind = this.breath = this.rainy = null }
  // Every frame after the hit: how hard the bike is scraping, and how fast it is going.
  slide(level = 0, speed = 0) {
    if (!this.ready || this.mode !== 'fall' || !this.grind) return; const b = this.grind, v = clamp(speed / 30, 0, 1.6), a = clamp(level / 12, 0, 1.4) ** .5 * clamp(speed / 6, 0, 1), dull = ease(this.ctx.currentTime - this.fell, .7, 1.8)
    this.touch(level, speed, 1, false); this.to(b.g.gain, b.k * dB(4 - 7 * dull) * a * (.35 + .65 * v), .03); this.to(b.rate, .62 + .42 * v, .05); this.to(b.f.frequency, 900 + 4200 * v, .05)
  }

  // The bike spends a good part of a crash in the air. Each time it comes back down there is a bang, softer than the last.
  touch(level, speed, near, slow) {
    const t = this.ctx.currentTime, up = t - (this.down ?? t); if (level <= .6) return; this.down = t; if (up < (slow ? .5 : .13) || t - (this.landed || 0) < .16) return
    this.landed = t; const k = clamp(level / 9, .3, 1.2) * clamp(speed / 14, .35, 1.2) * clamp(up * 2.2, .5, 1) * near * (slow ? .34 : 1), r = slow ? .34 : 1
    this.play('bit5', { gain: dB(5) * k, rate: rnd(.52, .66) * r }); this.play('bit2', { gain: dB(4) * k, rate: rnd(.55, .7) * r, wait: .012 }); this.bit({ gain: k, rate: rnd(.8, 1.1) * r, wait: rnd(.04, .12) / r, pan: rnd(-.5, .5) }); this.knock(slow ? 42 : 74, slow ? .5 : .13, .55 * k)
  }

  // ---------- the replay, from outside ----------
  // Every frame. The pitch follows how fast the bike comes and goes, and how slowed down the picture is.
  film({ part = 'before', rate = 1, distance = 6, speed = 0, grind = 0, t = 0 } = {}) {
    if (!this.ready) return; const now = this.ctx.currentTime, to = this.to.bind(this), K = this.crashed || { rpm: 9000, speed: 40, k: .8, big: false }, slow = rate < .7, wet = this.sky?.wet || 0, rain = this.sky?.rain || 0
    if (this.mode !== 'film') { // the first picture: clear away what was heard inside the helmet
      this.mode = 'film'; this.stopScene(.22); this.hush(.05); this.free(); this.shot = null; this.hits = 0; this.clear(this.tin.gain).setTargetAtTime(0, now, .25); this.clear(this.ears.frequency).setTargetAtTime(20000, now, .2)
      for (const p of [this.cut.gain, this.shut.gain]) this.clear(p).setTargetAtTime(1, now, .02); this.grind = this.bed('scrape', { low: 5000 }); this.rainy = this.bed('rain', { low: 5000 })
    }
    let S = this.shot; if (!S || S.rate !== rate || t < S.t - .02 || t > S.t + .4) { // a new shot
      this.boom?.g.gain.setTargetAtTime(0, now, .07); this.boom = null; this.down = this.landed = now; S = this.shot = { rate, t: t - 1e-3, d: distance, v: 0, at: now - .016, hit: t > .02, fresh: true }
    }
    // how fast it is coming or going, in the story's own time, and so how far its note is bent
    const gone = t - S.t; if (gone > 1e-4) { const v = clamp((distance - S.d) / gone, -90, 90); S.v = S.fresh ? 0 : S.v + (v - S.v) * clamp((now - S.at) * 9, .05, .6); S.fresh = false }
    const hit = !S.hit && t >= 0, bend = 343 / (343 + S.v), far = 5.5 / Math.max(distance, 1.5), near = clamp(far ** .72, .06, 1.2), close = clamp(far, .03, 1.25), sing = this.set?.sing; S.hit ||= hit; S.t = t; S.d = distance; S.at = now

    if (part === 'before') { // under power, and no helmet out here. In slow motion, a low moan that all but dies away before the hit
      const u = clamp(speed / 44.7, 0, 2), rpm = clamp(slow ? K.rpm : K.rpm * clamp(speed / Math.max(K.speed, 5), .35, 1.05), 2500, 14000), loud = slow ? dB(-3) * close * (.025 + .055 * clamp(-t / .26, 0, 1)) : dB(-11) * close
      this.turn(rpm, slow ? .45 : .62, .04, bend * (slow ? rate ** .8 : 1)); to(this.engine.gain, loud, .05); this.echo(true); to(this.ring.gain, loud * (slow ? .8 : .16), .1); if (sing) to(sing, slow ? 0 : .05 * near, .1)
      to(this.tone.frequency, slow ? 700 : clamp(1200 + 15000 * near ** 1.5, 1200, 18000), .05); to(this.bright.gain, slow ? 0 : 5, .1); to(this.bare.gain, slow ? 0 : 15 * Math.min(near, 1), .05); to(this.roar.gain, 0, .1)
      to(this.wind.gain, slow ? .012 : .012 + .035 * u * close, .1); to(this.windF.frequency, slow ? 160 : 420, .1); to(this.whip.gain, 0, .1); to(this.tyre.gain, slow ? 0 : .12 * u * close * close * (.7 + .5 * wet), .06); to(this.tyreF.frequency, 4600, .1)
    } else { // no engine once it has hit; only what is left of it going down the road
      to(this.engine.gain, 0, slow ? .06 : .03); this.echo(false); to(this.ring.gain, 0, .2); to(this.wind.gain, slow ? .02 : .025, .3); to(this.windF.frequency, slow ? 140 : 300, .2); to(this.tyre.gain, 0, .1); to(this.whip.gain, 0, .1); if (sing) to(sing, 0, .05)
    }
    if (hit && slow) { // long and deep. The second time, from in front, it is further off and softer
      const again = this.hits++ > 0; this.boom = this.play('slow', { gain: dB(again ? 3.5 : 7), rate: clamp((rate / .22) ** .5, .85, 1.3) * (again ? 1.09 : 1) * (K.big ? .84 : 1), into: again ? .03 : .003, low: again ? 1500 : 0 }); this.knock(K.big ? 30 : 36, 1.1, .5 * K.k)
      for (let i = 0; i < 6; i++) this.bit({ gain: dB(rnd(-13, -6)), rate: rnd(.28, .42), wait: rnd(.7, 2.9), pan: rnd(-.6, .6), low: 2200 })
    } else if (hit) { // at full speed
      this.play(K.big ? 'bang' : 'hit', { gain: dB(9) * near, into: .0008, bus: this.jolt }); for (let i = 0; i < 7; i++) this.bit({ gain: dB(rnd(-10, -2)) * near, rate: rnd(.8, 1.3), wait: .2 + 1.6 * Math.random() ** 1.5, pan: rnd(-.6, .6) })
    }
    if (t > .06) this.touch(grind, 12, near, slow)
    const b = this.grind; if (b) {
      const v = clamp(Math.abs(speed) / 30, 0, 1.4), a = t < 0 ? 0 : clamp(grind / 12, 0, 1.4) ** .5; to(b.g.gain, b.k * a * near * (slow ? dB(-9) : dB(6) * (.3 + .7 * v)), slow ? .1 : .04)
      to(b.rate, (slow ? .34 : .66 + .42 * v) * bend, .05); to(b.f.frequency, slow ? 900 : clamp(1200 + 6500 * near, 1200, 7500), .06)
    }
    if (this.rainy) to(this.rainy.g.gain, this.rainy.k * dB(slow ? -30 : -19) * clamp(rain + wet * .3, 0, 1), .3)
    if (part === 'after' && !slow && t > 2.4 && !S.last) { S.last = true; for (let i = 0; i < 3; i++) this.bit({ gain: dB(rnd(-14, -9)) * near, rate: rnd(.8, 1.2), wait: rnd(.1, 1.8), pan: rnd(-.5, .5) }) } // the last few pieces
  }

  // ---------- an hour later ----------
  // Rain, two diesels idling a way off, a radio nobody can make out, and a siren that runs down once and doesn't come back.
  closed(on) {
    if (!this.ready) return; if (!on) { if (/closed|film|fall/.test(this.mode)) { this.again(); this.hush(.1) } return } if (this.mode === 'closed') return
    const t = this.ctx.currentTime, wet = clamp((this.sky?.rain || 0) + .55, .55, 1); this.mode = 'closed'; this.beep(false); this.stopScene(.5); this.hush(.25); this.boom?.g.gain.setTargetAtTime(0, t, .15)
    this.clear(this.tin.gain).setTargetAtTime(0, t, .4); this.clear(this.ears.frequency).setTargetAtTime(20000, t, .4); this.to(this.wind.gain, .016, 1); this.to(this.windF.frequency, 190, .5)
    const rise = (name, db, k, o) => { const b = this.bed(name, o); if (b) { b.g.gain.setTargetAtTime(b.k * dB(db), t, k); b.g.gain.setTargetAtTime(0, t + 170, 8) } } // it dies away if nobody comes back
    rise('rain', -25 + 5 * wet, 1.2, { pan: -.75, rate: .97, low: 7500 }); rise('rain', -25 + 5 * wet, 1.2, { pan: .75, rate: 1.03, at: 2, low: 7500 })
    rise('diesel', -15, 2, { pan: -.45, rate: .94, low: 520 }); rise('diesel', -18, 2.6, { pan: .5, rate: 1.07, at: 1.5, low: 380 }); rise('radio', -17, 3, { pan: .28, low: 1700, high: 420, at: .5 })
    this.play('siren', { gain: dB(-13), wait: .9, into: .5, pan: -.5, pan2: -.7, low: 1300 }); if (this.ctx.close) { clearTimeout(this.nap); this.nap = setTimeout(() => this.sleep(), 215000) }
  }
}
