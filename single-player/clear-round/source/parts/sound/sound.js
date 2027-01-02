// Every sound in Clear Round. The hooves, poles, bell, crowd, horse and countryside come from real recordings with open licences
// (all credited in NOTES.md). The wind, the ticks and the small notes are worked out here.
// Nothing in here may throw or hold the game up. If a file is missing that part is silent and the ride goes on.
const RATE = 44100, ISSUE = '?v=ecd188', LOUD = 1 // ISSUE is worked out from the sound files, so nobody's phone mixes an old file with a new list
const LIST = /*list*/{"hooves":{"sand0":[3882,10584,0.6833],"sand1":[16892,10584,0.6963],"sand2":[29902,10584,0.6912],"sand3":[42912,10584,0.7062],"sand4":[55922,10584,0.6684],"sand5":[68932,10584,0.68],"sand6":[81942,10584,0.6664],"sand7":[94952,10584,0.6931],"sand8":[107962,10584,0.6811],"sand9":[120972,10584,0.6787],"sand10":[133982,10584,0.6758],"sand11":[146992,10584,0.6924],"sand12":[160002,10584,0.6672],"sand13":[173012,10584,0.6851],"sand14":[186022,10584,0.6756],"sand15":[199032,10584,0.6846],"turf0":[212042,10584,0.7081],"turf1":[225052,10584,0.5615],"turf2":[238062,10584,0.5453],"turf3":[251072,10584,0.6186],"turf4":[264082,10584,0.6555],"turf5":[277092,10584,0.683],"turf6":[290102,10584,0.7005],"turf7":[303112,10584,0.6713],"turf8":[316122,10584,0.6719],"turf9":[329132,10584,0.6614],"turf10":[342142,10584,0.5324],"turf11":[355152,10584,0.5155],"turf12":[368162,10584,0.5501],"turf13":[381172,10584,0.6416],"turf14":[394182,10584,0.7027],"turf15":[407192,10584,0.681],"turf16":[420202,10584,0.6738],"turf17":[433212,10584,0.6091],"turf18":[446222,10584,0.702],"turf19":[459232,10584,0.7091],"hard0":[472242,10584,0.6647],"hard1":[485252,10584,0.6759],"hard2":[498262,10584,0.6632],"hard3":[511272,10584,0.6736],"hard4":[524282,10584,0.6709],"hard5":[537292,10584,0.661],"hard6":[550302,10584,0.6857],"hard7":[563312,10584,0.7036],"hard8":[576322,10584,0.6662],"hard9":[589332,10584,0.6641],"hard10":[602342,10584,0.6694],"hard11":[615352,10584,0.6552],"road0":[628362,9702,0.8179],"road1":[640490,9702,0.8143],"road2":[652618,9702,0.8551],"road3":[664746,9702,0.7939],"road4":[676874,9702,0.821],"road5":[689002,9702,0.8107],"road6":[701130,9702,0.8166],"road7":[713258,9702,0.8022],"road8":[725386,9702,0.8274],"road9":[737514,9702,0.8234],"road10":[749642,9702,0.8255],"road11":[761770,9702,0.8462],"road12":[773898,9702,0.8123],"road13":[786026,9702,0.7372],"wood0":[798154,14994,0.5895],"wood1":[815574,14994,0.652],"wood2":[832994,14994,0.673],"wood3":[850414,14994,0.6987],"wood4":[867834,14994,0.6596],"wood5":[885254,14994,0.6733],"wood6":[902674,14994,0.6513],"wood7":[920094,14994,0.5701],"wood8":[937514,14994,0.6556],"grit_sand0":[954934,11466,0.322],"grit_sand1":[968826,11466,0.3534],"grit_sand2":[982718,11466,0.3018],"grit_sand3":[996610,11466,0.2699],"grit_sand4":[1010502,11466,0.3174],"grit_sand5":[1024394,11466,0.2794],"grit_sand6":[1038286,11466,0.3102],"grit_sand7":[1052178,11466,0.2749],"grass0":[1066070,12348,0.5312],"grass1":[1080844,12348,0.3993],"grass2":[1095618,12348,0.4079],"grass3":[1110392,12348,0.4931],"grass4":[1125166,12348,0.4857],"grass5":[1139940,12348,0.4181],"grass6":[1154714,12348,0.3065],"grass7":[1169488,12348,0.2463],"grit0":[1184262,11466,0.3151],"grit1":[1198154,11466,0.3102],"grit2":[1212046,11466,0.4651],"grit3":[1225938,11466,0.5433],"grit4":[1239830,11466,0.5334],"grit5":[1253722,11466,0.6996],"grit6":[1267614,11466,0.6506],"grit7":[1281506,11466,0.7259],"plash0":[1295398,22932,0.6446],"plash1":[1320756,22932,0.7497],"plash2":[1346114,22932,0.6705],"plash3":[1371472,22932,0.6321],"plash4":[1396830,22932,0.934],"plash5":[1422188,22932,0.5847],"plash6":[1447546,22932,0.7265],"plash7":[1472904,22932,0.4451],"twig0":[1498262,13230,0.5588],"twig1":[1513918,13230,0.4812],"twig2":[1529574,13230,0.3101],"twig3":[1545230,13230,0.2958],"twig4":[1560886,13230,0.3995],"twig5":[1576542,13230,0.3669],"twig6":[1592198,13230,0.4461],"twig7":[1607854,13230,0.4296]},"fence":{"knock0":[3882,22050,0.8981],"knock1":[28358,22050,0.8255],"knock2":[52834,22050,0.7371],"knock3":[77310,22050,0.9187],"knock4":[101786,22050,0.8861],"cup0":[126262,13230,0.4999],"cup1":[141918,13230,0.6939],"cup2":[157574,13230,0.3983],"cup3":[173230,13230,0.7415],"cup4":[188886,13230,0.5465],"cup5":[204542,13230,0.5637],"land0":[220198,24255,1.108],"land1":[246879,24255,1.085],"land2":[273560,24255,1.138],"land3":[300241,24255,1.037],"land4":[326922,24255,1.402],"clack0":[353603,18522,0.7683],"clack1":[374551,18522,0.678],"clack2":[395499,18522,0.6985],"clack3":[416447,18522,0.9233],"clack4":[437395,18522,0.8193],"clack5":[458343,18522,0.8498],"plank0":[479291,24255,1.292],"plank1":[505972,24255,0.9323],"plank2":[532653,24255,1.104],"block0":[559334,18522,1.197],"block1":[580282,18522,0.9932],"block2":[601230,18522,1.006],"block3":[622178,18522,1.427],"block4":[643126,18522,1.046],"splash0":[664074,37485,0.8387],"splash1":[703985,57330,0.6764],"splash2":[763741,55125,1.167],"bell":[821292,158760,0.7687],"ringing":[982478,194040,0.7796],"bar0":[1178944,55125,0.5618],"bar1":[1236495,48510,0.5618],"bar2":[1287431,37485,0.5618],"bar3":[1327342,33075,0.5618],"bump0":[1362843,19845,0.7855],"bump1":[1385114,48510,0.4093]},"crowd":{"murmur0":[6528,476280,0.1804,1],"gasp0":[487880,57330,0.4891],"gasp1":[547636,88200,0.5472],"gasp2":[638262,92610,0.4047],"aww0":[733298,85995,0.4105],"aww1":[821719,93013,0.4494],"aww2":[917158,97913,0.4191],"clap0":[1017497,163170,0.5651],"clap1":[1183093,163170,0.3982],"clap2":[1348689,163170,0.6798],"cheer0":[1514285,141120,0.4628],"cheer1":[1657831,158760,0.347],"cheer2":[1819017,123480,0.3603],"whistle0":[1944923,55125,0.1257],"whistle1":[2002474,35280,0.1134]},"horse":{"out0":[3882,18522,0.2237],"out1":[24830,19845,0.2374],"out2":[47101,19404,0.201],"out3":[68931,18081,0.2085],"out4":[89438,24255,0.1602],"in0":[116119,11024,0.1125],"in1":[129569,7938,0.1429],"in2":[139933,8820,0.1693],"in3":[151179,8820,0.1841],"calm0":[162425,21168,0.1308],"calm1":[186019,20286,0.1399],"calm2":[208731,18522,0.134],"snort0":[229679,29988,0.4743],"snort1":[262093,22932,0.559],"snort2":[287451,18963,0.7276],"blow0":[308840,49392,0.6789],"blow1":[360658,70560,0.4464],"blow2":[433644,61740,0.4713],"whinny0":[497810,92610,0.6832],"whinny1":[592846,102312,0.2782],"whinny2":[697584,87318,0.4652],"nicker0":[787328,36162,0.7714],"nicker1":[825916,29106,0.6721],"creak0":[857448,22050,0.2582],"creak1":[881924,13230,0.3684],"creak2":[897580,22932,0.2757],"creak3":[922938,13230,0.194],"creak4":[938594,18522,0.2897],"creak5":[959542,15876,0.4049],"jingle0":[977844,19845,0.4298],"jingle1":[1000115,19845,0.2278],"jingle2":[1022386,15876,0.2909],"jingle3":[1040688,20286,0.3968],"jingle4":[1063400,27342,0.2119],"jingle5":[1093168,17640,0.4471],"jingle6":[1113234,17640,0.4155],"jingle7":[1133300,22050,0.3041]},"places":{"beck0":[6528,370440,0.185,1],"leaves0":[384686,260190,0.146,1],"lark0":[649948,72381,0.09691],"lark1":[724755,79772,0.1049],"lark2":[806953,68108,0.1306],"lark3":[877487,59799,0.1857],"lark4":[939712,75010,0.2008],"lark5":[1017148,68498,0.1546],"lark6":[1088072,78290,0.1602],"curlew0":[1168788,94815,0.3488],"curlew1":[1266029,125685,0.348],"lapwing0":[1394140,41895,0.2679],"lapwing1":[1438461,44100,0.1909],"sheep0":[1484987,55125,0.5379],"sheep1":[1542538,70560,0.4312],"sheep2":[1615524,61740,0.3854],"sheep3":[1679690,63945,0.5659],"song0":[1746061,66150,0.3061],"song1":[1814637,101430,0.2523],"song2":[1918493,103635,0.1952],"song3":[2024554,103635,0.2611],"song4":[2130615,83790,0.1801],"rook0":[2216831,37485,0.2271],"rook1":[2256742,37485,0.2322],"rook2":[2296653,35280,0.2426],"pigeon0":[2334359,103635,0.1168]}}/*end*/ // for each file: name: [first sample, how many, loudness, 1 if it goes round and round]
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const dB = d => 10 ** (d / 20), rnd = (a, b) => a + Math.random() * (b - a), rest = () => new Promise(r => setTimeout(r, 0)), num = (x, d) => Number.isFinite(x) ? x : d

// ---------- getting the files, in the background ----------
const fetched = {}, opened = {}, tries = {}
const grab = url => fetched[url] ||= fetch(url, { priority: 'low' }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).catch(e => { delete fetched[url]; throw e })
const room = () => { const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; return new C(1, 128, RATE) } // somewhere to decode before anyone has tapped the screen
const decode = (c, data) => new Promise((ok, no) => {
  const late = setTimeout(() => no(new Error('the decoder never answered')), 25000), good = b => { clearTimeout(late); ok(b) }, bad = e => { clearTimeout(late); no(e || new Error('could not be decoded')) }
  const p = c.decodeAudioData(data, good, bad); if (p && p.then) p.then(good, bad)
})
// Decoders add a little silence at the front, and not all the same amount. A short rising chirp marks the true start.
function mark(x) {
  const n = 882, m = new Float32Array(n), far = Math.min(8000, x.length - n); let best = 0, at = 0, first = 0; while (first < far && Math.abs(x[first]) < .04) first++
  for (let i = 0; i < n; i++) { const t = i / RATE; m[i] = Math.sin(2 * Math.PI * (600 * t + 8400 / (2 * n / RATE) * t * t)) * Math.sin(Math.PI * i / n) }
  for (let a = Math.max(0, first - 300); a < first + 40; a++) { let s = 0; for (let i = 0; i < n; i++) s += m[i] * x[a + i]; if (s > best) { best = s; at = a } } return at
}
async function work(base, name) { // decode one file and cut it up, a little at a time so the picture never stops
  const url = base + name + '.mp3' + ISSUE, c = room(), x = (await decode(c, await grab(url))).getChannelData(0), zero = mark(x), out = {}; delete fetched[url]; await rest(); let done = 0
  for (const [k, [at, n, g, round]] of Object.entries(LIST[name])) { const b = c.createBuffer(1, n, RATE); b.getChannelData(0).set(x.subarray(zero + at, zero + at + n)); out[k] = { buffer: b, g, round }; if ((done += n) > 4e5) { done = 0; await rest() } }
  return out
}
const open = (base, name) => opened[base + name] ||= work(base, name).catch(e => { // if it fails, try again now and then, but don't pester
  const id = base + name, n = tries[id] = (tries[id] || 0) + 1; if (n === 1) console.warn('No sound from', name, e.message); if (n < 5) setTimeout(() => { delete opened[id] }, 6000 * n); return null
})

// ---------- sounds that are made, not fetched ----------
const made = {}
function noise() { // two ears' worth of soft, wind-like noise
  const n = RATE * 7, f = 4410, one = () => { const d = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .10; b = .963 * b + w * .30; c = .57 * c + w * .50; d[i] = (a + b + c) * .16 } for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k) } return d.subarray(0, n - f) }
  made.left = one(); made.right = one()
}
function bar(hz, secs, parts, knock) { // a small wooden bar struck with something soft: each part is [times the note, how loud, how quickly it dies]
  const n = Math.round(secs * RATE), d = new Float32Array(n); let h = 0
  for (const [m, a, k] of parts) { const w = 2 * Math.PI * hz * m / RATE; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i) * Math.exp(-i / RATE / k) }
  for (let i = 0; i < n; i++) { const t = i / RATE; h += (Math.random() * 2 - 1 - h) * .22; d[i] = (d[i] + knock * h * Math.exp(-t / .006)) * Math.min(1, t / .0022) * Math.min(1, (secs - t) / .05) } return d
}
const steps = [noise, () => { made.note = bar(587.33, 1.5, [[1, 1, .33], [2.003, .10, .20], [3.94, .20, .085], [9.6, .05, .022]], .30) }, () => { made.tick = bar(1150, .14, [[1, 1, .016], [2.42, .5, .009], [4.1, .25, .005]], .9); made.tap = bar(330, .06, [[1, 1, .009], [2.7, .35, .005]], .7) }]
const make = () => { while (steps.length) steps.shift()() }, makeSome = () => { if (steps.length) { steps.shift()(); setTimeout(makeSome, 30) } }

// ---------- what each kind of ground does ----------
// Two real footfalls are laid together each time, hit (the hoof) and under (the weight), then dust: what flies up or gives way. The numbers are how loud each is, in decibels
const GROUND = {
  sand: { hit: 'sand', a: 0, under: 'turf', u: -4, dust: 'grit_sand', b: -15 }, grass: { hit: 'turf', a: 0, under: 'hard', u: -6, dust: 'grass', b: -17 }, track: { hit: 'turf', a: -1, under: 'hard', u: -1, dust: 'grit', b: -14 },
  road: { hit: 'road', a: -3, under: 'hard', u: -13 }, wood: { hit: 'wood', a: -2, under: 'road', u: -8 }, water: { hit: 'turf', a: -8, dust: 'plash', b: 1 }, heather: { hit: 'turf', a: -2, under: 'hard', u: -13, dust: 'twig', b: -14 }
}
// No two feet sound the same: each keeps to its own recordings, its own pitch, loudness and side. The front pair carry more of the horse
const LEG = { LF: [.965, .5, -.2, 0], RF: [1.0, 1, .2, 1], LH: [1.05, -2, -.15, 2], RH: [1.085, -1.5, .15, 3] }

// What there is to hear in each place. always: loops and how loud (dB). now and then: what calls, about how many seconds apart, how loud, and how far off it sounds (0 near to 1 far)
const PLACES = {
  ring: { always: { leaves: -17 }, calls: { song: [16, -16, .7], pigeon: [38, -18, .6], rook: [50, -19, .8], sheep: [80, -26, 1] }, lark: 0 },
  fields: { always: { leaves: -12 }, calls: { sheep: [18, -20, .8], song: [10, -12, .5], rook: [28, -15, .6], pigeon: [34, -14, .5], curlew: [75, -21, .9] }, lark: -18 },
  wood: { always: { leaves: -6 }, calls: { song: [5, -9, .3], pigeon: [13, -9, .3], twig: [9, -15, .3], rook: [40, -16, .7] }, lark: 0 },
  moor: { always: { leaves: -20 }, calls: { curlew: [17, -13, .5], lapwing: [31, -13, .5], sheep: [26, -20, .85] }, lark: -10 },
  beck: { always: { beck: -5, leaves: -13 }, calls: { song: [9, -12, .4], pigeon: [30, -14, .5], sheep: [34, -21, .85] }, lark: 0 }
}

const BARS = [349.1, 524.5, 782.9, 987.8] // the four real marimba notes, in cycles a second

export class Sound {
  constructor(base = './') { this.base = String(base).replace(/\/?$/, '/'); this.on = true; this.ready = false; this.one = {}; this.count = {}; this.hands = {}; this.busy = []; this.o = {}; this.due = {}; this.lacks = Object.keys(LIST) }

  // Called while the game loads. Starts everything and comes straight back.
  prepare() {
    for (const n of this.lacks) grab(this.base + n + '.mp3' + ISSUE).catch(() => { }); setTimeout(makeSome, 60)
    setTimeout(async () => { for (const n of Object.keys(LIST)) await this.fetch(n) }, 200)
  }
  fetch(n) { return open(this.base, n).then(f => { if (f && this.lacks.includes(n)) { this.lacks = this.lacks.filter(k => k !== n); this.take(f) } }) }
  all() { return Promise.all(this.lacks.map(n => this.fetch(n))) } // whatever hasn't arrived yet
  take(f) { Object.assign(this.one, f); for (const k in f) { const m = /^(\D+)(\d+)$/.exec(k); if (m) this.count[m[1]] = Math.max(this.count[m[1]] || 0, +m[2] + 1) } this.beds() }

  // Phones only allow sound after a tap, so this runs from a button.
  start(given) {
    if (this.ctx) { this.wake(); return }
    try {
      const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A && !given) return
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch { }
      const c = this.ctx = given || new A({ latencyHint: 'interactive' }); make(); this.build(c); this.ready = true; this.then = c.currentTime; this.wake(); this.out.gain.value = this.on ? LOUD : 0
      if (c.close) for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => { if (this.on && !this.asleep && c.state !== 'running') this.wake() }, { passive: true }) // an iPhone may only allow it on a later tap, or stop it for a phone call
      this.beds(); if (!given) this.all()
    } catch (e) { console.warn('No sound:', e.message); this.ready = false }
  }

  // The desk. Your own horse, other horses and fences, people, country and wind each have a fader.
  build(c) {
    const g = (v = 1, to) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n }
    const f = (type, hz, q = .7, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; if (to) n.connect(to); return n }
    const buf = (...d) => { const b = c.createBuffer(d.length, d[0].length, RATE); d.forEach((v, i) => b.getChannelData(i).set(v)); return b }
    const spin = (b, to, at = 0) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(c.currentTime, at); return s }
    Object.assign(this, { g, f, buf, spin })
    // the last things before the speaker: a gentle squeeze, then the volume, then a soft stop that nothing can get past
    const end = c.createWaveShaper(), curve = new Float32Array(2049), pre = g(1 / 1.6, end), press = c.createDynamicsCompressor()
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x) * 1.6; curve[i] = Math.sign(x) * (a < .6 ? a : .6 + .34 * Math.tanh((a - .6) / .34)) }
    end.curve = curve; end.connect(c.destination); press.threshold.value = -13; press.knee.value = 12; press.ratio.value = 4; press.attack.value = .004; press.release.value = .2
    this.out = g(0, pre); press.connect(this.out)
    this.mine = g(dB(3), press); this.field = g(dB(1), press); this.crowd = g(1, press); this.country = g(1, press); this.ui = g(1, press)
    // wind: a low rush, and the flutter past the ears
    const air = buf(made.left, made.right); this.windG = g(0, this.country); this.windF = f('lowpass', 260, .3, this.windG); spin(air, this.windF); this.earG = g(0, this.country); this.earF = f('bandpass', 700, .5, this.earG); spin(air, this.earF, 3.1)
    this.loops = {}; this.small = { note: buf(made.note), tick: buf(made.tick), tap: buf(made.tap) }
  }
  // The loops that come with the files, once they have arrived. Silent until update() wants them.
  beds() {
    if (!this.ready) return
    for (const [k, q] of Object.entries(this.one)) if (q.round && !this.loops[k]) { // each is played twice, out of step and at slightly different speeds, one to each side: wide, and nobody can hear it come round
      const c = this.ctx, g = this.g(0, k === 'murmur0' ? this.crowd : this.country), at = rnd(0, q.buffer.duration)
      for (const [side, speed, skip] of [[-.7, 1, 0], [.7, .965, .47]]) { const s = c.createBufferSource(); s.buffer = q.buffer; s.loop = true; s.playbackRate.value = speed; let n = s; if (c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = side; s.connect(n) } n.connect(g); s.start(c.currentTime, (at + skip * q.buffer.duration) % q.buffer.duration) }
      this.loops[k] = { g: g.gain, k: q.g }
    }
  }

  // Move a control smoothly. `k` is how long it takes, in seconds.
  to(p, v, k = .05) {
    if (!Number.isFinite(v) || p.was !== undefined && Math.abs(p.was - v) <= Math.abs(v) * .002 + 1e-6) return; const t = this.ctx.currentTime; p.was = v
    if ((p.moves = (p.moves || 0) + 1) > 50) { const now = p.value; p.moves = 0; p.cancelScheduledValues(0); p.setValueAtTime(now, t) } // some browsers never forget an old move, and slow down as they pile up
    p.setTargetAtTime(v, t, k)
  }
  toggle(on) { // switched off, the phone does no sound work at all
    this.on = on !== undefined ? !!on : !this.on; clearTimeout(this.nap); if (!this.ready) return this.on
    this.out.gain.cancelScheduledValues(this.ctx.currentTime); this.out.gain.setTargetAtTime(this.on ? LOUD : 0, this.ctx.currentTime, .04); if (this.on) { if (!this.asleep) this.wake() } else this.nap = setTimeout(() => { if (!this.on) this.hold() }, 400); return this.on
  }
  hold() { if (this.ctx?.close && this.ctx.state === 'running') this.ctx.suspend()?.catch?.(() => { }) }
  sleep() { // a quick soft fade, long enough for the button that did it to be heard, and then no work at all
    this.asleep = true; if (!this.ready) return; const t = this.ctx.currentTime, g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t + .05, .015)
    if (globalThis.document?.hidden) this.hold(); else setTimeout(() => { if (this.asleep) this.hold() }, 140)
  }
  wake() {
    this.asleep = false; if (!this.on || !this.ctx) return; if (this.ctx.close && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume()?.catch?.(() => { })
    if (this.ready) { const t = this.ctx.currentTime, g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(LOUD, t, .03) }
  }

  // ---------- one sound, once ----------
  // Deal the recordings out like a pack of cards, so none comes round again until the rest have been heard, and never twice running.
  // With `foot` (0 to 3) the pack is split in four and each foot has its own hand.
  deal(kind, foot = -1) {
    const n = this.count[kind]; if (!n) return null; const split = foot >= 0 && n >= 8, id = split ? kind + foot : kind; let h = this.hands[id]
    if (!h || !h.left.length) { const last = h?.last, left = []; for (let i = split ? foot : 0; i < n; i += split ? 4 : 1) left.push(i); for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [left[i], left[j]] = [left[j], left[i]] } if (left.length > 1 && left[left.length - 1] === last) left.unshift(left.pop()); h = this.hands[id] = { left, last } }
    return kind + (h.last = h.left.pop())
  }
  // `gain` means the same loudness whichever recording it is.
  play(name, { gain = 1, rate = 1, pan = 0, wait = 0, skip = 0, into = 0, low = 0, high = 0, stop = 0, bus = this.field } = {}) {
    const q = this.one[name]; if (!this.ready || !this.on || !q || !(gain > .002)) return null
    const c = this.ctx, now = c.currentTime, t = now + wait, secs = (q.buffer.duration - skip) / rate; if (this.busy.length > 40) { this.busy = this.busy.filter(e => e > now); if (this.busy.length > (gain > .2 ? 70 : 40)) return null } this.busy.push(t + secs)
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = q.buffer; s.playbackRate.value = rate; let n = s
    if (high) { const f = this.f('highpass', high, .6); n.connect(f); n = f } if (low) { const f = this.f('lowpass', low, .5); n.connect(f); n = f }
    n.connect(g); n = g; if (into) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * q.g, t + into) } else g.gain.value = gain * q.g
    if (stop) { g.gain.setValueAtTime(gain * q.g, t + stop); g.gain.linearRampToValueAtTime(0, t + stop + .25) }
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p }
    n.connect(bus); s.onended = () => n.disconnect(); s.start(t, skip); if (stop) s.stop(t + stop + .3); return { s, g }
  }

  // ---------- feet ----------
  // One footfall, right now. distance is how many metres off the horse is: nought from the saddle. Say `mine` when it's the player's own horse seen from outside, so it still breathes and creaks.
  hoof(surface = 'sand', strength = .6, leg = 'LF', pan = 0, distance = 0, mine = false) {
    if (!this.ready) return; const G = GROUND[surface] || GROUND.grass, L = LEG[leg] || LEG.LF, d = Math.max(0, num(distance, 0)), near = 1 / (1 + d / (mine ? 16 : 7)); if (near < .05) return
    const s = clamp(num(strength, .6), 0, 1.3), own = mine || d < .5, low = d > 7 ? 16000 / (1 + d / 14) : 0, bus = own ? this.mine : this.field, r = L[0] * rnd(.97, 1.03), side = clamp(num(pan, 0) || L[2], -1, 1) * (own ? .6 : 1), v = near * dB(rnd(-1.2, 1.2) + L[1]), t = this.ctx.currentTime
    let wait = 0; if (own) { if (t - (this.footed || 0) < .012) wait = rnd(.010, .022); this.footed = t } // a pair of feet never meets the ground at quite the same moment
    // a light step is quieter all through; a heavy one gains more in the thud than in the grit
    this.play(this.deal(G.hit, L[3]), { gain: v * dB(G.a - 13 * (1 - s)), rate: r, pan: side, low, wait, bus })
    if (G.under && near > .2) this.play(this.deal(G.under), { gain: v * dB(G.u - 16 * (1 - s)), rate: r * rnd(.95, 1.02), pan: side, low, wait, bus })
    if (G.dust && near > .3) this.play(this.deal(G.dust), { gain: v * dB(G.b - 8 * (1 - s)), rate: r * rnd(.92, 1.06), pan: side, low, wait, bus })
    if (own) this.stride(leg, s, near)
  }
  // What goes with your own horse's feet: its breath, and the leather and buckles it wears.
  stride(leg, s, near = 1) {
    const t = this.ctx.currentTime, front = leg === 'LF' || leg === 'RF', fast = (this.o.gait || 0) > 2.4, trot = (this.o.gait || 0) > 1.4, w = this.effort || 0
    if (front) { // in canter a horse can only breathe in time: out as the front legs land, in as it leaves the ground
      if (fast && t - (this.breathed || 0) > .30 && t > (this.held || 0)) { const g = near * dB(-13 + 9 * w + 3 * ease(this.o.gait, 3.1, 3.9)); this.play(this.deal('out'), { gain: g, rate: rnd(.95, 1.08), into: .03, wait: .015, bus: this.mine }); this.play(this.deal('in'), { gain: g * .7, rate: rnd(.95, 1.08), wait: rnd(.34, .38), bus: this.mine }); this.breathed = t }
    } else if (Math.random() < (fast ? .42 : trot ? .45 : .30) && t - (this.creaked || 0) > .4) { this.creaked = t; this.play(this.deal('creak'), { gain: near * dB(rnd(-11, -4) - 5 * (1 - s)), rate: rnd(.85, 1.12), wait: rnd(0, .06), pan: rnd(-.25, .25), bus: this.mine }) }
    if (front && Math.random() < (fast ? .34 : trot ? .4 : .16)) this.play(this.deal('jingle'), { gain: near * dB(rnd(-15, -8) - 5 * (1 - s)), rate: rnd(.92, 1.1), wait: rnd(.01, .07), bus: this.mine })
  }
  takeoff(effort = .5) { // the hind legs push: a deep shove at the ground, leather taking the strain, and a breath held
    if (!this.ready) return; const e = clamp(num(effort, .5), 0, 1), S = GROUND[this.o.surface] || GROUND.sand
    this.play(this.deal(S.hit), { gain: dB(-7 + 4 * e), rate: rnd(.84, .92), bus: this.mine }); this.play(this.deal(S.under || 'turf'), { gain: dB(-7 + 4 * e), rate: rnd(.80, .88), wait: rnd(.012, .024), bus: this.mine }); if (S.dust) this.play(this.deal(S.dust), { gain: dB(-13 + 4 * e), rate: rnd(.78, .88), wait: .03, bus: this.mine })
    this.play(this.deal('creak'), { gain: dB(-1 + 3 * e), rate: rnd(.8, .92), wait: .02, bus: this.mine }); this.play(this.deal('in'), { gain: dB(-9 + 6 * e), rate: rnd(.8, .9), bus: this.mine }); this.held = this.ctx.currentTime + 1.2
  }
  land(effort = .5, surface = this.o.surface) { // all the weight comes down through the front feet, and the breath with it. The feet themselves come from hoof()
    if (!this.ready) return; const e = clamp(num(effort, .5), 0, 1), S = GROUND[surface] || GROUND.sand; this.held = 0; this.breathed = this.ctx.currentTime
    this.play(this.deal(S.under || 'turf'), { gain: dB(-4 + 5 * e), rate: rnd(.74, .82), bus: this.mine }); if (S.dust) this.play(this.deal(S.dust), { gain: dB(-11 + 4 * e), rate: rnd(.8, .9), wait: .02, bus: this.mine })
    this.play(this.deal('out'), { gain: dB(-7 + 6 * e), rate: rnd(.85, .95), wait: .03, bus: this.mine }); this.play(this.deal('creak'), { gain: dB(-2 + 4 * e), rate: rnd(.85, 1), wait: .04, bus: this.mine }); this.play(this.deal('jingle'), { gain: dB(-5 + 3 * e), wait: .03, bus: this.mine }); this.play(this.deal('jingle'), { gain: dB(-10), wait: rnd(.10, .16), bus: this.mine })
  }

  // ---------- fences ----------
  touch(pan = 0) { // brushed: a light knock, and the pole jumps in its cups and settles
    if (!this.ready) return; this.play(this.deal('knock'), { gain: dB(rnd(-10, -7)), rate: rnd(1.12, 1.3), pan }); let at = rnd(.04, .06), gap = rnd(.075, .095), v = -3
    for (let i = 0, n = 4 + Math.floor(Math.random() * 3); i < n; i++) { this.play(this.deal('cup'), { gain: dB(v + rnd(-2, 2)), rate: rnd(.94, 1.08), wait: at, pan: pan + rnd(-.2, .2) }); at += gap; gap *= rnd(.62, .78); v -= 3 }
  }
  // Something comes down. `fall` is how many seconds it takes to reach the ground. With fall: 0 only the knock is played, and drop() gives each landing as it happens.
  down(kind = 'pole', { fall = .44, pan = 0, gain = 1 } = {}) {
    if (!this.ready) return; if (fall === 0) { const w = /wall|block|brick/.test(kind), k = gain * (w ? .5 : 1); this.play(this.deal('knock'), { gain: k, rate: w ? .8 : rnd(.95, 1.05), pan }); if (!w) { this.play(this.deal('cup'), { gain: gain * dB(-4), wait: .035, pan }); this.play(this.deal('cup'), { gain: gain * dB(-8), wait: rnd(.08, .12), pan }) } else this.play(this.deal('block'), { gain: gain * dB(-2), wait: .04, pan }); return }
    const T = Math.max(.1, num(fall, .44)) + rnd(-.03, .03), p = num(pan, 0), hit = (k, d, w, r = 1, spread = .22) => this.play(this.deal(k), { gain: gain * dB(d + rnd(-1.2, 1.2)), wait: Math.max(0, w), rate: r * rnd(.95, 1.05), pan: p + rnd(-spread, spread) })
    if (/wall|block|brick/.test(kind)) { // blocks: a shove, then several boxes tumbling
      hit('knock', -7, 0, .8); hit('block', -2, .05); let w = .17; for (let i = 0, n = 4 + Math.floor(Math.random() * 3); i < n; i++) { hit('block', -.5 - i * 1.6, w, rnd(.88, 1.12), .4); if (Math.random() < .75) hit('clack', -3 - i * 1.5, w + rnd(.01, .05), rnd(.8, 1), .4); w += rnd(.07, .17) } hit('land', -9, w + .05, 1.1)
    } else if (/water|splash|liver/.test(kind)) { hit('knock', -2, 0); hit('cup', -5, .05); hit('splash', 3, T); hit('land', -8, T, .9); hit('splash', -7, T + rnd(.22, .34), 1.15) }
    else if (/plank|gate|board/.test(kind)) { hit('knock', -3, 0, 1.15); hit('cup', -4, .045); hit('plank', 2, T); hit('plank', -5, T + rnd(.09, .16), 1.08); hit('clack', -6, T + rnd(.03, .08)); hit('plank', -12, T + rnd(.28, .36), 1.15) }
    else { // a pole: knocked, rattles out of its cups, one end lands and then the other, a bounce, wood on wood, still
      hit('knock', 0, 0); hit('cup', -4, .035); hit('cup', -8, .10); const b = T + rnd(.05, .14); hit('land', 2, T); hit('land', -1.5, b, 1.06); hit('clack', -4, T + rnd(.01, .05)); const c = b + rnd(.13, .19); hit('land', -8, c, 1.14); if (Math.random() < .7) hit('clack', -9, c + rnd(0, .05), 1.06); hit('land', -14, c + rnd(.10, .15), 1.2); hit('clack', -15, c + rnd(.16, .24), 1.1)
    }
  }
  // One piece meets the ground, right now: 'pole', 'plank', 'gate', 'block' or 'water', and how hard, 0 to 1. For the fence's own onLand.
  drop(kind = 'pole', strength = .7, pan = 0, distance = 0) {
    if (!this.ready) return; const s = clamp(num(strength, .7), 0, 1), d = Math.max(0, num(distance, 0)), v = dB(-17 * (1 - s)) / (1 + d / 12), p = clamp(num(pan, 0), -1, 1), low = d > 8 ? 16000 / (1 + d / 18) : 0, t = this.ctx.currentTime, o = { pan: p, low }
    if (/water|splash/.test(kind)) return void this.play(this.deal('splash'), { ...o, gain: v * dB(3) }); const wood = /plank|gate|board/.test(kind) ? 'plank' : /wall|block|brick/.test(kind) ? 'block' : 'land'
    this.play(this.deal(wood), { ...o, gain: v * dB(2), rate: rnd(.94, 1.05) * (1.12 - .12 * s) }); if (Math.random() < .6 && t - (this.clacked || 0) > .12) { this.clacked = t; this.play(this.deal('clack'), { ...o, gain: v * dB(-5), wait: rnd(.005, .04), rate: rnd(.92, 1.08) }) }
  }
  fall(surface = this.o.surface) { // the rider comes off, rolls over and sits up. A soft bump and a rustle, nothing nasty
    if (!this.ready) return; const G = GROUND[surface] || GROUND.sand, d = G.dust || 'grit_sand'; this.play('bump0', { gain: dB(-1), rate: rnd(.85, .95) }); this.play('bump1', { gain: dB(-4), wait: .10, rate: rnd(.92, 1) }); for (const [v, w] of [[-11, .03], [-13, .20], [-15, .42]]) this.play(this.deal(d), { gain: dB(v), wait: w, rate: rnd(.75, .9), pan: rnd(-.2, .2) }); this.play(this.deal('creak'), { gain: dB(-6), wait: .3 })
  }
  bell(kind = 'start') { // the judge's bell, from the box at the side of the ring
    if (!this.ready) return; if (kind === 'out') this.play('ringing', { gain: dB(-1), pan: .2 }); else if (kind === 'finish') { this.play('bell', { gain: dB(-7), pan: .2, stop: .55 }); this.play('bell', { gain: dB(-5), pan: .2, wait: .34 }) } else this.play('bell', { gain: dB(-2), pan: .2 })
  }

  // ---------- people ----------
  react(kind = 'clap', strength = .6) {
    if (!this.ready) return; const c = this.o.crowd === undefined ? .6 : clamp(this.o.crowd, 0, 1); if (c <= 0) return
    const s = clamp(num(strength, .6), 0, 1), v = dB(-8 + 7 * s) * (.3 + .7 * c), low = 3200 + 8000 * c, say = (k, d = 0, wait = 0, o = {}) => this.play(this.deal(k), { gain: v * dB(d), wait, low, rate: rnd(.96, 1.04), pan: rnd(-.45, .45), bus: this.crowd, ...o }); this.stir = kind === 'gasp' || kind === 'aww' ? -.4 - .5 * s : Math.max(this.stir || 0, .3 + .7 * s) // they all go quiet at a gasp, and chatter after a clap
    if (kind === 'gasp') { say('gasp', 2, .06); if (s > .55) say('gasp', -2, .14) } else if (kind === 'aww') { say('aww', 2, .12); if (s > .6) say('gasp', -5, .04) }
    else if (kind === 'cheer') { say('cheer', 2, .05); say('clap', 0, .2); if (s > .5) { say('cheer', -4, .5); say('clap', -3, 1.2) } if (Math.random() < .3 + .5 * s) say('whistle', -5, rnd(.5, 1.3)) }
    else if (kind === 'whistle') say('whistle', 0, 0); else { say('clap', 0, .05, s < .4 ? { stop: 1.6 } : {}); if (s > .5) say('clap', -3, rnd(.4, .9)); if (s > .7 && Math.random() < .5) say('whistle', -7, rnd(.5, 1.2)) }
  }

  // ---------- the horse's own voice ----------
  horse(kind = 'snort', { pan = 0, distance = 0 } = {}) { if (!this.ready) return; const d = Math.max(0, num(distance, 0)); this.play(this.deal(kind), { gain: dB({ whinny: -6.5, nicker: -12, blow: -11 }[kind] ?? -8) / (1 + d / 8), rate: rnd(.93, 1.05), pan, low: d > 4 ? 15000 / (1 + d / 18) : 0, bus: d ? this.field : this.mine }) }

  // ---------- in the air, and magic ----------
  // These are all worked out here, from the same wind and the same note as the rest: there is no recording of a dragon.
  rush({ gain = .2, from = 500, to = 200, q = .7, rise = .05, last = .3, wait = 0, pan = 0, bus = this.field, type = 'bandpass' }) { if (!this.ready || !this.on) return; const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); this.airy ||= (() => { const b = c.createBuffer(1, RATE * 2, RATE), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b })(); s.buffer = this.airy; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + rise + last); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + rise); g.gain.exponentialRampToValueAtTime(.0005, t + rise + last); let n = g; if (pan && c.createStereoPanner) { n = c.createStereoPanner(); n.pan.value = clamp(pan, -1, 1); g.connect(n) } s.connect(f); f.connect(g); n.connect(bus); s.onended = () => n.disconnect(); s.start(t, Math.random()); s.stop(t + rise + last + .05) }
  flap(k = .5, big = 1, pan = 0, distance = 0) { const near = 1 / (1 + distance / 12); this.rush({ gain: (.10 + .16 * k) * near * (big > 1.3 ? 1.5 : 1), from: big > 1.3 ? 260 : 620, to: big > 1.3 ? 90 : 210, rise: .07 * big, last: .2 * big, pan, bus: distance ? this.field : this.mine }); if (big > 1.3) this.rush({ gain: .22 * near, from: 90, to: 50, type: 'lowpass', rise: .05, last: .22, pan, bus: distance ? this.field : this.mine }) }
  sparkle() { const run = [0, 4, 7, 11, 14, 19, 23]; run.forEach((st, i) => { this.bit('note', .085 - i * .006, 2 ** ((st + 7) / 12), i * .055); if (i % 2) this.bit('note', .03, 2 ** ((st + 19) / 12), i * .055 + .12) }) }
  summon(sort) { if (sort === 'own') { this.play(this.deal('whistle'), { gain: dB(-7), bus: this.ui }); return } const tune = sort === 'dragon' ? [-12, -5, 0, 7] : [0, 7, 12, 16, 19]; tune.forEach((st, i) => { this.bit('note', .13, 2 ** (st / 12), i * .11); this.bit('note', .05, 2 ** ((st + 12) / 12), i * .11 + .02) }) }
  // A dragon's voice: a low growl that opens up and falls away. Big, but not frightening
  roar(k = 1, distance = 0) { if (!this.ready || !this.on) return; const c = this.ctx, t = c.currentTime, near = 1 / (1 + distance / 30), g = c.createGain(), f = c.createBiquadFilter(), w = c.createWaveShaper(), cu = new Float32Array(257), last = 1.25 + .5 * k; for (let i = 0; i < 257; i++) cu[i] = Math.tanh((i / 128 - 1) * 3.2); w.curve = cu; f.type = 'lowpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(240, t); f.frequency.linearRampToValueAtTime(980, t + .28); f.frequency.exponentialRampToValueAtTime(190, t + last); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.20 * k * near, t + .16); g.gain.setValueAtTime(.18 * k * near, t + .55); g.gain.exponentialRampToValueAtTime(.0006, t + last); for (const [hz, type] of [[62, 'sawtooth'], [93.5, 'sawtooth'], [47, 'triangle']]) { const o = c.createOscillator(), v = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(hz * .8, t); o.frequency.linearRampToValueAtTime(hz * 1.5, t + .3); o.frequency.exponentialRampToValueAtTime(hz * .7, t + last); v.frequency.value = 21 + hz * .05; a.gain.value = hz * .11; v.connect(a); a.connect(o.frequency); o.connect(w); o.start(t); v.start(t); o.stop(t + last); v.stop(t + last) } w.connect(f); f.connect(g); g.connect(this.field); setTimeout(() => g.disconnect(), last * 1000 + 300); this.rush({ gain: .10 * k * near, from: 500, to: 240, rise: .2, last: last * .7 }) }
  flame() { this.rush({ gain: .30, from: 380, to: 900, q: .4, rise: .10, last: .75, bus: this.mine }); this.rush({ gain: .24, from: 120, to: 70, type: 'lowpass', rise: .08, last: .8, bus: this.mine }) }

  // ---------- small, quiet ones ----------
  bit(name, gain, rate = 1, wait = 0) { if (!this.ready || !this.on) return; const c = this.ctx, s = c.createBufferSource(), g = this.g(gain, this.ui); s.buffer = this.small[name]; s.playbackRate.value = rate; s.connect(g); s.onended = () => g.disconnect(); s.start(c.currentTime + wait) }
  tick(high) { this.bit('tick', high ? .16 : .12, high ? 1.5 : 1); if (high) this.bit('note', .05, 1, .01) }
  tap() { this.bit('tap', .028, rnd(.96, 1.04)) }
  point(n = 1) { // a soft marimba note for each fence cleared, a step up a five-note scale each time. The tenth comes home, and each new round starts a little higher
    const i = Math.max(0, Math.floor(num(n, 1)) - 1), step = [-10, -8, -5, -3, 0, 2, 4, 7, 9, 12][i % 10] + Math.min(3, Math.floor(i / 10)) * 2
    const note = (st, v, wait) => { const hz = 587.33 * 2 ** (st / 12), k = BARS.reduce((m, b, j) => Math.abs(Math.log(hz / b)) < Math.abs(Math.log(hz / BARS[m])) ? j : m, 0); if (this.one['bar' + k]) this.play('bar' + k, { gain: v * 2 ** (-st / 40), rate: hz / BARS[k], wait, bus: this.ui }); else this.bit('note', v * .5, 2 ** (st / 12), wait) }
    note(step, .165, .02); note(step + (i % 10 === 9 ? 4 : 7), .06, .09)
  }

  // ---------- sounds that the other parts bring with them ----------
  // give({ boom: rate => samples }): each is worked out the first time it's wanted, or in a quiet moment before that. Samples go from -1 to 1. Two lists of them are left and right
  // hear('boom', { distance: metres }): plays it, quieter and duller the further off it is. reach: how many metres away it is half as loud. Gives back { stop() }
  give(set) { Object.assign(this.own ||= {}, set); clearTimeout(this.later); this.later = setTimeout(() => this.ahead(), 4000) }
  ahead() { if (!this.own) return; const n = this.ready && Object.keys(this.own).find(k => !this.made?.[k]); if (n) this.fetchOwn(n); if (n || !this.ready) this.later = setTimeout(() => this.ahead(), 350) }
  fetchOwn(n) { const made = this.made ||= {}; if (made[n] || !this.own?.[n] || !this.ready) return made[n]; try { const d = this.own[n](RATE), l = Array.isArray(d) ? d : [d]; return made[n] = this.buf(...l) } catch (e) { console.warn('sound', n, e.message); delete this.own[n] } }
  hear(n, { gain = 1, rate = 1, pan = 0, distance = 0, wait = 0, reach = 30, loop = false, bus = this.field } = {}) {
    if (!this.ready || !this.on) return null; const b = this.fetchOwn(n), near = 1 / (1 + distance / reach); if (!b || gain * near < .004) return null; const c = this.ctx, t = c.currentTime + wait, s = c.createBufferSource(), g = this.g(gain * near); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; let q = s
    if (distance > 12) { const f = this.f('lowpass', Math.max(500, 15000 / (1 + distance / 45)), .4); q.connect(f); q = f } q.connect(g); q = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); q.connect(p); q = p } q.connect(bus); s.onended = () => q.disconnect(); s.start(t)
    return { s, g, stop(k = .2) { try { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, k / 3); s.stop(t + k * 1.5) } catch { } } }
  }

  // ---------- every frame ----------
  update(o = {}) {
    this.o = o || {}; if (!this.ready || !this.on) return; const t = this.ctx.currentTime; if (t - this.then < .04) return; const dt = Math.min(t - this.then, .1), to = (p, v, k) => this.to(p, v, k); this.then = t // twenty times a second is plenty
    if (this.lacks.length && t > (this.retry || 0)) { this.retry = t + 7; this.all() }
    const v = Math.abs(num(o.speed, 0)), gait = num(o.gait, 0), up = o.air ? 1 : 0, crowd = clamp(num(o.crowd, 0), 0, 1), place = o.place || 'ring'
    const drift = (name, size, quick) => this[name] = (this[name] || 0) + (rnd(-1, 1) * size - (this[name] || 0)) * Math.min(1, dt * quick)
    // how blown the horse is: a gallop tells in a few seconds, and it takes longer to get its breath back
    const work = gait > 3.4 ? 1 : gait > 2.4 ? .5 : gait > 1.4 ? .22 : .04; this.effort = mix(this.effort || 0, work, dt / (work > (this.effort || 0) ? 14 : 24))
    if (gait < 2.4 && t > (this.next || 0)) { const w = this.effort, tired = ease(w, .3, .8); this.next = t + mix(rnd(2.6, 4.2), rnd(.85, 1.05), tired); this.play(tired > .25 ? this.deal('out') : this.deal('calm'), { gain: dB(-15 + 11 * tired), rate: rnd(.92, 1.05), bus: this.mine }) }
    // wind: a breath of it standing still, a rush at the gallop, never steady
    drift('gust', 5, .8); drift('puff', 2.6, 6); drift('blow', 12, .12); const breeze = clamp(.35 + .3 * this.blow + (place === 'moor' ? .25 : 0), .08, 1), u = Math.max(v / 11, num(o.wind, 0)) + .2 * breeze, gust = clamp(1 + .55 * this.gust + .16 * this.puff * u, .35, 1.9)
    to(this.windG.gain, .17 * u ** 1.35 * gust, .06); to(this.windF.frequency, (190 + 330 * u) * (1 + .1 * this.gust), .1); to(this.earG.gain, .062 * u ** 2.1 * gust * (up ? 1.25 : 1), .06); to(this.earF.frequency, 520 + 420 * u, .1)
    // people, murmuring, and louder for a while after something has happened
    this.stir = (this.stir || 0) * (1 - Math.min(1, dt / 3)); drift('hum', 12, .5); this.bed('murmur0', crowd ** 1.3 * dB(-5 + (this.stir > 0 ? 4 : 11) * clamp(this.stir, -1, 1) + this.hum), this.stir < -.3 ? .12 : .5)
    this.around(place, breeze, crowd, t)
  }
  // The country. Loops fade over a couple of seconds as you ride from one place to the next, and birds and beasts call in their own time.
  around(place, breeze, crowd, t) {
    if (place !== this.maybe) { this.maybe = place; this.since = t } if (this.was && t - this.since < .7) place = this.was // riding along the edge of the wood, it must not flick to and fro
    const W = PLACES[place] || PLACES.fields, hush = 1 - .55 * crowd; if (place !== this.was) { this.was = place; for (const k in W.calls) { const gap = W.calls[k][0], d = this.due[k]; if (!(d > t && d < t + 1.6 * gap)) this.due[k] = t + rnd(.15, .9) * gap } }
    for (const k of ['leaves', 'beck']) { const d = W.always[k], v = d === undefined ? 0 : dB(d) * (k === 'leaves' ? (.35 + 1.1 * breeze) * clamp(1 + .7 * this.gust, .3, 1.9) : 1) * hush; this.bed(k + '0', v, k === 'beck' && !v ? 2.6 : 1.1) }
    for (const k in W.calls) if (t > this.due[k]) { const [gap, d, far] = W.calls[k], f = clamp(far + rnd(-.3, .3), 0, 1); this.due[k] = t + gap * rnd(.45, 1.6); this.play(this.deal(k), { gain: dB(d - 7 * (f - far) / .3 * .5 + rnd(-2, 2)) * hush, rate: rnd(.96, 1.05), pan: rnd(-.9, .9), low: 11000 - 8800 * f, bus: this.country }) }
    // the skylark: a bout of ten seconds or more, phrase after phrase in a new order, then a rest
    if (W.lark && t > (this.larkRest || 0)) {
      if (!this.larkTill || t > this.larkTill) { if (this.larkTill) { this.larkTill = 0; this.larkRest = t + rnd(5, 14) * (W.lark < -10 ? 2.5 : 1); return } this.larkTill = t + rnd(11, 26); this.larkNext = Math.max(this.larkNext || 0, t + .1); this.larkPan = rnd(-.6, .6) }
      if (t > this.larkNext - .25) { const k = this.deal('lark'), q = this.one[k]; if (q) { this.larkPan = clamp(this.larkPan + rnd(-.12, .12), -.8, .8); this.play(k, { gain: dB(W.lark + rnd(-1.5, 1.5)) * hush, wait: Math.max(0, this.larkNext - t), pan: this.larkPan, low: 7500, bus: this.country }); this.larkNext = Math.max(this.larkNext, t) + q.buffer.duration - .035 } else this.larkNext = t + 1 }
    } else if (!W.lark) this.larkTill = 0
  }
  bed(name, v, k = .8) { const l = this.loops[name]; if (l) this.to(l.g, v * l.k, k) }
}
// Whatever goes wrong in here, the game must not notice: say so once and carry on.
let moaned = 0
for (const k of ['prepare', 'start', 'toggle', 'sleep', 'wake', 'update', 'hoof', 'takeoff', 'land', 'touch', 'down', 'bell', 'react', 'horse', 'tick', 'tap', 'point', 'drop', 'fall']) {
  const f = Sound.prototype[k]; Sound.prototype[k] = function (...a) { try { return f.apply(this, a) } catch (e) { if (moaned++ < 3) console.warn('Sound,', k + ':', e.message) } }
}
