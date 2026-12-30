// All sound is synthesised locally. One persistent graph, started by a gesture.
const clamp = x => Math.max(0, Math.min(1, x));

function gain(ctx, destination, volume = 0) {
  const g = ctx.createGain();
  g.gain.value = volume;
  g.connect(destination);
  return g;
}

function filter(ctx, destination, type, frequency, q) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  f.connect(destination);
  return f;
}

// One waveform spans two crank revolutions. Slightly different exhaust pulses
// per cylinder give the four dominant firings a lower, uneven undertone.
function exhaust(ctx) {
  const re = new Float32Array(73), im = new Float32Array(73);
  for (let n = 1; n < re.length; ++n) {
    const a = 1 / (1 + (n / 7) ** 1.4);
    [1, .79, .92, .68].forEach((strength, i) => {
      const phase = n * (i * Math.PI / 2 + .024 * Math.sin(i * 4)) + .8 * Math.sin(n * 2);
      re[n] += strength * a * Math.cos(phase);
      im[n] += strength * a * Math.sin(phase);
    });
  }
  return ctx.createPeriodicWave(re, im);
}

export class RideAudio {
  enable() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || this.failed) return;
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Context();
        this.build(this.ctx);
      }
      this.ctx.resume().catch(() => {});
    } catch {
      this.failed = true;
      this.ctx?.close().catch(() => {});
      this.ctx = null;
    }
  }

  build(ctx) {
    this.output = gain(ctx, ctx.destination, this.muted ? 0 : .72);
    this.mix = gain(ctx, this.output);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; ++i) data[i] = Math.random() * 2 - 1;

    const motor = this.motor = ctx.createOscillator();
    motor.setPeriodicWave(exhaust(ctx));
    motor.frequency.value = 40;
    this.power = gain(ctx, this.mix);
    this.pipe = filter(ctx, this.power, 'lowpass', 1400, .65);
    motor.connect(this.pipe);

    // Low, irregular pitch fluctuations and an intake resonance track the revs.
    const air = this.source();
    air.loop = true;
    air.connect(filter(ctx, gain(ctx, motor.detune, 250), 'lowpass', 21, .6));
    this.intake = gain(ctx, this.pipe);
    this.throat = filter(ctx, this.intake, 'bandpass', 400, 2.3);
    air.connect(this.throat);
    this.wind = gain(ctx, this.mix);
    this.rush = filter(ctx, this.wind, 'lowpass', 260, .55);
    air.connect(filter(ctx, this.rush, 'highpass', 68, .7));
    this.tyres = gain(ctx, this.mix);
    air.connect(filter(ctx, this.tyres, 'bandpass', 2400, .85));
    air.start();
    motor.start();
  }

  source() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    return src;
  }

  mute(muted) {
    this.muted = muted;
    if (this.ctx) this.output.gain.setTargetAtTime(muted ? 0 : .72, this.ctx.currentTime, .012);
  }

  update(mph, rpm, throttle, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, load = clamp(throttle), speed = clamp(mph / 185);
    const rev = Math.max(2000, Math.min(rpm, 14000));
    if (!this.running) {
      this.running = true;
      this.motor.frequency.setValueAtTime(rev / 120, t);
      this.mix.gain.setTargetAtTime(1, t, .06);
    } else if (dt < .15 && this.last - rev > 650) {
      // Brief ignition cut on upshift.
      this.cutUntil = t + .065;
    }
    this.last = rev;
    const cut = t < this.cutUntil ? .32 : 1;
    this.motor.frequency.setTargetAtTime(rev / 120, t, .033);
    this.power.gain.setTargetAtTime((.24 + .23 * load) * cut, t, .017);
    this.pipe.frequency.setTargetAtTime(620 + rev * (.078 + .11 * load), t, .04);
    this.intake.gain.setTargetAtTime(.28 + .65 * load, t, .04);
    this.throat.frequency.setTargetAtTime(rev / 17, t, .035);
    this.wind.gain.setTargetAtTime(.17 + .74 * speed, t, .12);
    this.rush.frequency.setTargetAtTime(280 + 510 * speed, t, .11);
    this.tyres.gain.setTargetAtTime(.028 + .086 * speed, t, .08);
  }

  // Each transient uses a different segment of the same noise buffer.
  burst(side, level, high, low, attack, duration) {
    const ctx = this.ctx, t = ctx.currentTime;
    const src = this.source();
    let bus = this.output;
    if (side && ctx.createStereoPanner) {
      bus = ctx.createStereoPanner();
      bus.pan.value = side * .78;
      bus.connect(this.output);
    }
    const env = gain(ctx, bus);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(.0001, t + duration);
    const sweep = filter(ctx, env, 'bandpass', high, .8);
    sweep.frequency.setValueAtTime(high, t);
    sweep.frequency.exponentialRampToValueAtTime(low, t + duration * .64);
    src.connect(sweep);
    src.start(t, Math.random(), duration);
  }

  pass(side, clearance) {
    if (!this.ctx || this.muted || !this.running) return;
    this.burst(side, .59 / (1 + Math.max(0, clearance) * .8), 1480, 195, .055, .84);
  }

  crash() {
    this.pause();
    if (!this.ctx || this.muted) return;
    this.burst(0, 1.65, 480, 55, .008, .74);
    this.burst(0, .68, 4200, 440, .014, .35);
    this.burst(0, .45, 1900, 185, .13, 1.35);
  }

  pause() {
    this.running = false;
    this.cutUntil = 0;
    if (this.ctx) this.mix.gain.setTargetAtTime(0, this.ctx.currentTime, .02);
  }
}
