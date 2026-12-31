// Every sound is made here in the browser: a four-cylinder engine, the wind, wet tyres, traffic going by and the crash.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), RATE = 44100

// One loop of engine at a steady speed. Four bangs every two turns, each slightly different, ringing down the exhaust.
function engineLoop(rpm, load) {
  const sr = RATE, cycle = 120 / rpm, turns = Math.max(8, Math.round(1.6 / cycle)), n = Math.round(turns * cycle * sr), d = new Float32Array(n), out = new Float32Array(n)
  let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, lag = [0, .010, -.008, .013], amp = [1, .86, 1.10, .80], step = n / turns
  for (let c = 0; c < turns; c++) for (let k = 0; k < 4; k++) {
    const t0 = (c + k / 4 + lag[k]) * step, a = amp[k] * (.90 + r() * .20), len = Math.min(step, sr * .020), up = sr * .00035, fall = sr * (.0013 + .0004 * load); let soft = 0
    for (let i = 0; i < len; i++) { const e = (1 - Math.exp(-i / up)) * Math.exp(-i / fall), tail = (1 - Math.exp(-i / fall)) * Math.exp(-i / (fall * 2.6)); soft += ((r() - .5) - soft) * .5; out[(Math.floor(t0) + i + n) % n] += a * (e - .46 * tail + soft * e * 1.1 * load) }
  }
  // the pipes and the airbox send a few copies back, late and fainter
  const pipes = [[0, 1], [.00118, -.52], [.00236, .40], [.0039, .34], [.0061, -.26], [.0094, .20], [.0143, -.12]].map(([t, g]) => [Math.round(t * sr), g]); let lp = 0, lp2 = 0, hp = 0
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { let v = 0; for (const [t, g] of pipes) v += g * out[(i - t + n) % n]; lp += (v - lp) * .40; lp2 += (lp - lp2) * .55; hp += (lp2 - hp) * .006; d[i] = lp2 - hp }
  let q = 0; for (let i = 0; i < n; i++) q += d[i] * d[i]; q = Math.sqrt(q / n); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / q * .85) * .8; let m = 0; for (const v of d) m += v; m /= n; for (let i = 0; i < n; i++) d[i] -= m; return d
}
function noise(secs, soft) {
  const n = Math.round(RATE * secs), d = new Float32Array(n), f = Math.round(RATE * .1); let a = 0, c = 0
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = a * .985 + w * .015; c = c * .90 + w * .10; d[i] = soft ? a * 5 + c * .9 : w }
  for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k) } return d.subarray(0, n - f)
}
const LOOPS = [3200, 5600, 8800, 12400], made = {}
// Worked out while the game loads, a piece at a time, so pressing Ride starts at once.
export async function prepare() { for (const r of LOOPS) { made[r] = engineLoop(r, .8); await new Promise(r => setTimeout(r, 0)) } made.soft = noise(2.7, true); made.hard = noise(2.1, false) }

export class Sound {
  constructor() { this.on = true; this.ready = false }
  // Phones only allow sound after a tap, so this runs from the Ride button.
  start() {
    if (this.ctx) { this.ctx.resume(); return }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch { }
    const c = this.ctx = new A({ latencyHint: 'interactive' }); this.out = c.createGain(); this.out.gain.value = 0; const press = c.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; this.out.connect(press); press.connect(c.destination)
    const clip = d => { const b = c.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); return b }, loop = (buf, gain, ...chain) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const g = c.createGain(); g.gain.value = gain; let n = s; for (const x of chain) { n.connect(x); n = x } n.connect(g); g.connect(this.out); s.start(); return { s, g } }
    const filt = (type, f, q = .7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x }
    this.tone = filt('lowpass', 2600, .5); this.tone.connect(this.out); this.revs = LOOPS.map(rpm => { const s = c.createBufferSource(); s.buffer = clip(made[rpm]); s.loop = true; const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.tone); s.start(); return { rpm, s, g } })
    const soft = clip(made.soft), hard = clip(made.hard); this.hard = hard; this.soft = soft
    this.windF = filt('lowpass', 500, .4); this.wind = loop(soft, 0, this.windF); this.hissF = filt('bandpass', 2600, .5); this.hiss = loop(hard, 0, this.hissF); this.patterF = filt('highpass', 4200, .4); this.patter = loop(hard, 0, this.patterF); this.rumbleF = filt('lowpass', 95, 1.4); this.rumble = loop(soft, 0, this.rumbleF); this.ready = true; this.fade(this.on ? .85 : 0, .4)
  }
  fade(v, t = .2) { if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, t / 3) }
  toggle(on) { this.on = on; this.fade(on ? .85 : 0) }
  sleep() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend() }
  wake() { if (this.ctx) this.ctx.resume() }

  update(o) { // rpm, throttle 0..1, speed m/s, wet, rain, shoulder
    if (!this.ready) return; const t = this.ctx.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k), rpm = clamp(o.rpm, 1500, 14000), L = this.revs
    let i = 0; while (i < L.length - 2 && rpm > L[i + 1].rpm) i++; const k = clamp((rpm - L[i].rpm) / (L[i + 1].rpm - L[i].rpm), 0, 1), vol = (.20 + .34 * o.throttle) * o.engine
    L.forEach((q, j) => { set(q.s.playbackRate, rpm / q.rpm, .025); set(q.g.gain, j === i ? vol * Math.cos(k * 1.5708) : j === i + 1 ? vol * Math.sin(k * 1.5708) : 0) }); set(this.tone.frequency, 900 + 3600 * o.throttle + rpm * .22)
    const v = o.speed / 80; set(this.wind.g.gain, .62 * v * v * o.engine); set(this.windF.frequency, 240 + 1500 * v); set(this.hiss.g.gain, .055 * v * (.3 + o.wet)); set(this.hissF.frequency, 1500 + 2600 * v); set(this.patter.g.gain, .05 * o.rain); set(this.rumble.g.gain, o.shoulder ? .9 : .0, .02)
  }
  burst(buf, { type = 'bandpass', f0, f1, q = .8, gain, time, pan = 0, attack = .02, wait = 0 }) {
    const c = this.ctx; if (!this.ready || !this.on) return; const t = c.currentTime + wait, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + time); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + time); s.connect(f); f.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.out) } else g.connect(this.out); s.start(t, Math.random() * 1.5); s.stop(t + time + .05)
  }
  pass(side, big, rush) { this.burst(this.soft, { type: 'lowpass', f0: big ? 900 : 1700, f1: big ? 160 : 320, gain: clamp((big ? .95 : .5) * rush, .05, 1.2), time: big ? .75 : .36, pan: side * .75, attack: big ? .10 : .04 }) }
  horn(side, big) {
    if (!this.ready || !this.on) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = big ? 1100 : 2300; if (p.pan) p.pan.value = side * .6
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .02); g.gain.setValueAtTime(.16, t + .30); g.gain.exponentialRampToValueAtTime(.001, t + .95)
    for (const h of big ? [146, 184, 220] : [392, 494]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * 1.06, t); o.frequency.exponentialRampToValueAtTime(h * .90, t + .7); o.connect(f); o.start(t); o.stop(t + 1) } f.connect(g); g.connect(p); p.connect(this.out)
  }
  tick(high) { if (!this.ready || !this.on) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = high ? 1320 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.10, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .2) }
  shift() { this.burst(this.hard, { type: 'lowpass', f0: 1400, f1: 240, gain: .22, time: .07, attack: .004 }) }
  clip() { this.burst(this.hard, { type: 'bandpass', f0: 2400, f1: 700, q: 1.2, gain: .8, time: .16, attack: .002 }) }
  crash() {
    if (!this.ready) return; this.burst(this.hard, { type: 'lowpass', f0: 5200, f1: 90, gain: 1.1, time: .55, attack: .002 }); this.burst(this.hard, { type: 'bandpass', f0: 5200, f1: 2600, q: 3, gain: .5, time: .5, attack: .003, wait: .05 }); this.burst(this.hard, { type: 'bandpass', f0: 1700, f1: 500, q: 1.6, gain: .55, time: 1.5, attack: .08, wait: .12 })
    if (this.on) { const c = this.ctx, t = c.currentTime + .5, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 3100; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.022, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + 3.4); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 3.6) }
  }
}
