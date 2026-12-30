// Local engine and road synthesis. All vehicles share one gesture-activated
// Web Audio context. No recordings, worklets, timers or network requests.
const limit = x => Math.max(0, Math.min(1, x));
const engines = {
  // Exhaust pulse weights in firing order, over two crank revolutions.
  r7:    { red:10000, idle:1350, pulses:[1,.87], phase:[0,270], bike:true,
           pipe:260, bark:1020, edge:.68, grit:.16, boost:0, pop:.44, cut:.078 },
  bmw:   { red:14600, idle:1420, pulses:[1,.79,.91,.84], bike:true,
           pipe:450, bark:2350, edge:1.08, grit:.08, boost:0, pop:.62, cut:.045 },
  golf:  { red:6700, idle:870, pulses:[.94,.68,1,.82],
           pipe:153, bark:770, edge:.58, grit:.14, boost:.8, pop:.55, cut:.072 },
  rs3:   { red:7100, idle:940, pulses:[1,.67,.91,.74,.95],
           pipe:192, bark:1090, edge:.87, grit:.11, boost:1, pop:.92, cut:.069 },
  '812': { red:8900, idle:1040, pulses:[1,.54,.9,.61,.97,.52,.96,.57,1,.61,.91,.56],
           pipe:415, bark:2800, edge:1.27, grit:.058, boost:0, pop:1, cut:.052 },
  agera: { red:8250, idle:990, pulses:[1,.56,.61,.97,.63,1,.94,.59],
           pipe:213, bark:1230, edge:.89, grit:.15, boost:1.27, pop:.86, cut:.081 }
};

function gain(ctx, out, value = 0) {
  const node = ctx.createGain();
  node.gain.value = value;
  node.connect(out);
  return node;
}
function filter(ctx, out, type, hz, q, db = 0) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  f.gain.value = db;
  f.connect(out);
  return f;
}
function pan(ctx, out, position) {
  if (!position || !ctx.createStereoPanner) return out;
  const p = ctx.createStereoPanner();
  p.pan.value = position;
  p.connect(out);
  return p;
}
const target = (param, value, time, tau) => param.setTargetAtTime(value, time, tau);

// Build a pair of synchronised loopable pressure traces. Each combustion
// event excites a short pressure wave followed by a delayed rarefaction.
// Cycle-to-cycle jitter, turbulence and collector differences keep the
// engine from sounding like a pitched oscillator at constant speed.
function traces(ctx, engine) {
  const rate = 32000, cycles = Math.round(engine.red / 100);
  const n = Math.round(rate * cycles * 120 / engine.red);
  const period = n / cycles, count = engine.pulses.length;
  const body = ctx.createBuffer(1, n, rate), rasp = ctx.createBuffer(1, n, rate);
  const a = body.getChannelData(0), b = rasp.getChannelData(0);
  const width = period / count;
  const size = Math.ceil(2.5 * width);
  const wave = new Float32Array(size), snap = new Float32Array(size);
  for (let j = 0; j < size; ++j) {
    const x = j / width;
    wave[j] = 3.3 * Math.sin(5.5*x) * Math.exp(-3.8*x) - .46 * Math.exp(-45*(x-.54)**2);
    snap[j] = Math.sin(19*x) * Math.exp(-8*x) + .32 * Math.sin(30*x) * Math.exp(-4*x);
  }
  for (let cycle = 0; cycle < cycles; ++cycle) {
    for (let i = 0; i < count; ++i) {
      const offset = engine.phase ? engine.phase[i] / 720 : i / count;
      const jitter = engine.grit * (Math.random() - .5);
      const start = Math.round((cycle + offset) * period + width * (.075 + .03*Math.sin(i*3.9) + jitter*.43));
      const pressure = engine.pulses[i] * (1 + jitter);
      for (let j = 0; j < size; ++j) {
        const k = (start + j) % n;
        const air = engine.grit * (Math.random() - .5);
        a[k] += pressure * wave[j] * (1 + air);
        b[k] += pressure * (snap[j] + 2.5 * air * wave[j]);
      }
    }
  }
  // The twin's uneven 270° spacing strongly excites the third harmonic.
  // Smooth the lower layer over the collector's short acoustic delay.
  if(engine.phase){
    const raw=a.slice(), delay=Math.round(period*.13);
    for(let j=0;j<n;j++)a[j]+=.12*raw[(j+n-delay)%n];
  }
  for (const data of [a,b]) {
    let sum = 0, squares = 0;
    for (let j=0;j<n;j++) { sum += data[j]; squares += data[j]**2; }
    const mean = sum/n, scale = .29 / Math.sqrt(squares/n - mean*mean);
    for (let j=0;j<n;j++) data[j] = (data[j]-mean)*scale;
  }
  return {body, rasp, rpm:cycles*rate*120/n};
}

export class RideAudio {
  constructor() {
    this.id = 'bmw';
    this.muted = false;
    this.running = false;
  }

  select(id) {
    if (!Object.hasOwn(engines, id) || this.id === id) return;
    this.pause();
    this.id = id;
  }

  enable() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context || this.failed) return;
      if (!this.ctx || this.ctx.state === 'closed') {
        const ctx = this.ctx = new Context();
        this.output = gain(ctx, ctx.destination, this.muted ? 0 : .84);
        this.master = ctx.createDynamicsCompressor();
        this.master.threshold.value = -10;
        this.master.knee.value = 9;
        this.master.ratio.value = 6;
        this.master.attack.value = .003;
        this.master.release.value = .16;
        this.master.connect(this.output);
        this.noise = ctx.createBuffer(1, ctx.sampleRate*3, ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i=0; i<data.length; ++i) data[i] = Math.random()*2-1;
        this.loops = new Map();
        this.bus = null;
        this.running = false;
      }
      this.ctx.resume().catch(() => {});
    } catch {
      this.failed = true;
      this.ctx?.close().catch(() => {});
      this.ctx = null;
    }
  }

  mute(muted) {
    this.muted = muted;
    if (this.ctx) target(this.output.gain, muted ? 0 : .84, this.ctx.currentTime, .009);
    if (muted && !this.running) this.pause();
  }

  pause() {
    this.running = false;
    if (!this.ctx || !this.bus) return;
    const t = this.ctx.currentTime;
    // This separate fader also cuts off pending preview events and road FX.
    target(this.bus.gain, 0, t, .008);
    for (const source of this.sources) source.stop(t + .06);
    this.sources.clear();
    this.bus = this.voice = null;
  }

  channel() {
    if (!this.bus) {
      this.bus = gain(this.ctx, this.master, 1);
      this.sources = new Set();
    }
    return this.bus;
  }

  start(node, t, offset = 0, duration = 0) {
    const sources = this.sources;
    sources.add(node);
    node.onended = () => sources.delete(node);
    if (node.buffer) node.start(t, offset);
    else node.start(t);
    if (duration) node.stop(t + duration);
    return node;
  }

  motor(preview) {
    this.pause();
    const c = this.ctx, e = engines[this.id];
    if (!this.loops.has(this.id)) this.loops.set(this.id, traces(c, e));
    const loops = this.loops.get(this.id);
    const out = this.channel(), t = c.currentTime + .005;
    const duration = preview ? 1.88 : 0;
    this.running = !preview;
    this.lastLoad = this.lastHorn = this.lastLift = -10;
    // Fixed resonances of the airbox, exhaust system and cabin stay put
    // as playback rate changes. The two traces share one ignition cut.
    const mix = gain(c, out);
    const cut = gain(c, mix, 1);
    const high = filter(c, cut, 'highpass', e.bike ? 61 : 38, .7);
    const pipe = filter(c, high, 'peaking', e.pipe, 1.1, 3.8);
    const bell = filter(c, pipe, 'peaking', e.bark, 1.55, 4.4);
    const lid = filter(c, bell, 'lowpass', 1800, .64);
    const body = gain(c, lid), rasp = gain(c, lid);
    // Short, unequal reflections from the garage walls or helmet/cabin.
    for (const side of [-1,1]) {
      const echo = c.createDelay(.12);
      echo.delayTime.value = preview ? .062 + side*.018 : .014 + side*.005;
      echo.connect(gain(c,pan(c,mix,side*.7),preview ? .2 : .095));
      high.connect(echo);
    }
    const source = (buffer, dest) => {
      const src = c.createBufferSource();
      src.loop = true;
      src.buffer = buffer;
      src.connect(dest);
      return src;
    };
    const core = source(loops.body, body), bite = source(loops.rasp, rasp);
    const air = source(this.noise, filter(c,gain(c,lid,.115),'bandpass',e.bark,.7));
    const rumble = filter(c, gain(c, core.detune, 180), 'lowpass', 25, .71);
    air.connect(rumble);
    // Send the same irregular pitch motion to both combustion layers.
    rumble.connect(gain(c,bite.detune,180));
    const breath = gain(c, cut);
    const intake = filter(c, breath, 'bandpass', e.pipe, 1.4);
    air.connect(intake);
    const whine = c.createOscillator();
    const turbine = gain(c, cut);
    whine.connect(turbine);
    if (e.boost) air.connect(filter(c,gain(c,turbine,3.5),'bandpass',3150,1.5));
    const wind = gain(c, mix), wet = gain(c, mix);
    const rush = filter(c,wind,'lowpass',375,.6);
    air.connect(filter(c,rush,'highpass',78,.7));
    air.connect(filter(c,wet,'bandpass',2750,.76));
    this.voice = {t,e,base:loops.rpm,core,bite,body,rasp,cut,lid,intake,breath,turbine,whine,wind,rush,wet,mix};
    for (const src of [core,bite,air,whine]) this.start(src,t,0,duration);
    target(mix.gain, preview ? .87 : 1, t, .025);
    return t;
  }

  // Both the garage and the ride drive this same engine model.
  tune(mph, rpm, load, t, first = false) {
    const v = this.voice, e = v.e;
    const speed = limit(mph / 190), rev = Math.min(e.red*1.04,Math.max(e.idle*.85, rpm));
    const norm = rev/e.red;
    for (const src of [v.core,v.bite]) {
      if (first) src.playbackRate.setValueAtTime(rev / v.base,t);
      else target(src.playbackRate,rev / v.base,t,.031);
    }
    target(v.body.gain, (.23 + .22*load) * (1-.11*norm), t, .026);
    target(v.rasp.gain, (.03 + .22*load) * (.4 + .68*norm) * e.edge, t, .02);
    target(v.lid.frequency, 660 + (750 + 3800*load) * norm * e.edge, t, .04);
    target(v.breath.gain, .16 + .42*load, t, .046);
    target(v.intake.frequency, e.pipe*.65 + rev*e.pulses.length/87, t, .039);
    target(v.whine.frequency, e.boost ? 820 + 2040*load*norm : 150 + rev*.13, t, e.boost ? .16 : .034);
    target(v.turbine.gain, (.004 + .023*e.boost) * load * norm, t, .117);
    const exposure = e.bike ? 1 : .6;
    target(v.wind.gain, exposure * .92 * speed, t, .12);
    target(v.rush.frequency, 310 + 530 * speed, t, .11);
    target(v.wet.gain, (.08 + .055 * (1-load)) * Math.sqrt(speed), t, .08);
  }

  update(mph, rpm, throttle, dt) {
    if (!this.ctx || this.muted) return;
    const first = !this.running, t = first ? this.motor(false) : Math.max(this.voice.t,this.ctx.currentTime);
    const load = limit(throttle);
    if (!first && dt < .25 && this.lastLoad > .46 && load < .22 &&
        rpm > this.voice.e.red*.39 && t-this.lastLift>.43) {
      this.overrun(t, rpm/this.voice.e.red);
      this.lastLift = t;
    }
    this.lastLoad = load;
    this.tune(mph,rpm,load,t,first);
  }

  preview() {
    if (this.muted) return;
    this.enable();
    if (!this.ctx) return;
    const t = this.motor(true), e = this.voice.e;
    // Schedule against the audio clock. The rev finishes even when the
    // garage is a completely static screen with no animation frames.
    const curve = [[0,0,.16],[.13,.02,.87],[.33,.34,1],[.58,.73,1],
      [.76,.97,1],[.84,.91,.14],[.91,.97,.73],[.96,.94,0],[1.24,.42,0],[1.62,.03,.08]];
    for (let i=0;i<=88;i++) {
      const now = i*.02;
      let k=0;
      while (k<curve.length-2 && now>curve[k+1][0]) k++;
      const [a,r,p]=curve[k], [b,s,q]=curve[k+1], f=limit((now-a)/(b-a));
      this.tune(0,e.idle+(e.red-e.idle)*(r+f*(s-r)),p+f*(q-p),t+now,i===0);
    }
    this.overrun(t+.97,.94);
    target(this.voice.mix.gain,0,t+1.62,.059);
  }

  // Short pass-by, pressure-release and scrape sounds share a noise pool.
  burst(t, side, level, high, low, attack, duration, q = .8) {
    const c = this.ctx;
    const env = gain(c, pan(c,this.channel(),side*.8));
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+attack);
    env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    const sweep = filter(c,env,'bandpass',high,q);
    sweep.frequency.setValueAtTime(high,t);
    sweep.frequency.exponentialRampToValueAtTime(low,t+duration*.64);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.connect(sweep);
    this.start(src,t,Math.random(),duration);
  }

  thump(t, level, freq, duration) {
    const c=this.ctx, env=gain(c,this.channel()), osc=c.createOscillator();
    osc.frequency.setValueAtTime(freq,t);
    osc.frequency.exponentialRampToValueAtTime(freq*.31,t+duration*.76);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(level,t+.003);
    env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(env);
    this.start(osc,t,0,duration);
  }

  pop(t, level) {
    this.thump(t,.37*level,146+Math.random()*91,.165);
    this.burst(t,0,1.04*level,1620+Math.random()*580,130,.002,.205,1);
  }

  overrun(t, rev) {
    const e = this.voice.e;
    if (e.boost) this.burst(t,0,.25*e.boost*rev,3800,975,.031,.56,1.6);
    const level = e.pop * limit(rev) * .89;
    for (let i=0; i<(level>.59 ? 4 : 2); i++) {
      t += .036 + Math.random()*.081;
      this.pop(t,level*(i===1 ? 1 : .4+Math.random()*.3));
    }
  }

  shift(up) {
    if (!this.running || !this.ctx || this.muted) return;
    const v=this.voice,t=Math.max(this.ctx.currentTime,v.t);
    const duration = up ? v.e.cut : .038;
    v.cut.gain.cancelScheduledValues(t);
    target(v.cut.gain,up?.073:.32,t,.004);
    target(v.cut.gain,1,t+duration,.011);
    this.thump(t,.115,121,.11);
    if (up && this.lastLoad>.35) {
      this.pop(t+.015,v.e.pop*.69);
      if (v.e.boost) this.burst(t+.008,0,.19*v.e.boost,3350,1220,.01,.315);
    } else if (!up) {
      this.burst(t+.018,0,.34,360,960,.052,.265,1.9);
      if (this.lastLoad<.26) this.pop(t+.089,v.e.pop*.46);
    }
  }

  horn() {
    if (this.muted || !this.ctx) return;
    const c=this.ctx,t=c.currentTime;
    if (t-this.lastHorn<.33) return;
    this.lastHorn=t;
    const bike=engines[this.id].bike;
    const env=gain(c,this.channel());
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(bike?.18:.122,t+.018);
    env.gain.setValueAtTime(bike?.16:.11,t+.225);
    env.gain.exponentialRampToValueAtTime(.0001,t+.34);
    const bell=filter(c,env,'lowpass',2300,.82);
    for (const hz of (bike?[485]:[397,501])) {
      const osc=c.createOscillator();
      osc.type='sawtooth';
      osc.frequency.setValueAtTime(hz*.93,t);
      target(osc.frequency,hz,t+.002,.009);
      osc.connect(bell);
      this.start(osc,t,0,.345);
    }
  }

  pass(side, clearance) {
    if (!this.ctx || this.muted || !this.running) return;
    const t=this.ctx.currentTime, proximity=1/(1+Math.max(0,clearance)*.78);
    this.burst(t,side,.69*proximity,1480,195,.039,.76);
    this.burst(t+.01,side,.27*proximity,4230,1440,.066,.61);
  }

  impact() {
    if (!this.ctx || this.muted) return;
    const t=this.ctx.currentTime;
    this.thump(t,.64,138,.62);
    this.burst(t,0,1.63,540,55,.007,.79);
    this.burst(t,0,.72,4550,515,.012,.36);
    this.burst(t+.04,0,.54,1780,173,.12,1.32);
    for (let i=0;i<5;i++) {
      this.burst(t+.044+i*.075,Math.random()*2-1,.32-i*.05,3210+Math.random()*2350,851,.003,.26,2.2);
    }
  }

  crash() {
    this.pause();
    this.impact();
  }
}
