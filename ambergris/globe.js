// The living globe: real simulated journeys, black when fresh, whitening as they age.
function makeGlobe(canvas, D, opt) {
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const proj = d3.geoOrthographic().clipAngle(90).precision(0.6), path = d3.geoPath(proj, ctx);
  const grat = d3.geoGraticule().step([30, 30])();
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1, rot = [28, -34], want = null, mode = 'live', spin = true, on = false, raf = 0, last = 0;
  let drop = null, one = null, beads = [], tok = {};
  const rad = Math.PI / 180, STEP = D.step / 365.25;
  const col = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };   // the theme's colour, resolved for the canvas

  // one colour per age, in years: fresh black to weathered white
  const STOPS = [[0, 20, 17, 15], [1, 66, 60, 55], [2.5, 150, 143, 134], [5, 247, 243, 235]];
  const AGE = Array.from({ length: 61 }, (_, i) => {
    const y = i / 12; let k = 0; while (k < STOPS.length - 2 && y > STOPS[k + 1][0]) k++;
    const a = STOPS[k], b = STOPS[k + 1], t = Math.min(1, (y - a[0]) / (b[0] - a[0]));
    return `rgb(${[1, 2, 3].map(c => Math.round(a[c] + (b[c] - a[c]) * t)).join()})`;
  });
  const shade = y => AGE[Math.max(0, Math.min(60, Math.round(y * 12)))];

  const T = D.tracks;                               // {p:[lon,lat,...], end:stretch or -1, r:region index, days}
  const live = [];                                  // the background crowd
  const crowd = D.crowd;
  for (let i = 0; i < opt.crowd; i++) { const t = T[crowd[i % crowd.length]]; live.push({ t, age: Math.random() * (t.p.length / 2) * STEP }); }

  function size() {
    const b = canvas.getBoundingClientRect(); if (!b.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height; canvas.width = W * dpr; canvas.height = H * dpr;
    R = Math.min(W * opt.fill, H * .485, 400); cx = W / 2; cy = H / 2;
    proj.scale(R).translate([cx, cy]);
  }
  function tokens() { tok = { land: col('--land'), ink: col('--ink'), sea: col('--water'), buoy: '#ff5a1f', quiet: '#ffd93b' }; tok.dark = (tok.land.match(/[\d.]+/g) || [255]).slice(0, 3).reduce((x, y) => x + +y, 0) < 200; }

  // fast orthographic projection for points
  let sl, cl, sp, cp;
  function aim() { proj.rotate([rot[0], rot[1]]); const l = -rot[0] * rad, p = -rot[1] * rad; sl = Math.sin(l); cl = Math.cos(l); sp = Math.sin(p); cp = Math.cos(p); }
  function pt(lon, lat) {
    const a = lon * rad, b = lat * rad, cb = Math.cos(b), sb = Math.sin(b), sd = Math.sin(a) * cl - Math.cos(a) * sl, cd = Math.cos(a) * cl + Math.sin(a) * sl;
    const z = sp * sb + cp * cb * cd; return z > 0.02 ? [cx + R * cb * sd, cy - R * (cp * sb - sp * cb * cd)] : null;
  }
  function at(t, y) {                                // where a lump is, y years after leaving the whale
    const n = t.p.length / 2 - 1, f = Math.min(n, y / STEP), k = Math.min(n - 1, Math.floor(f)), u = f - k; let a = t.p[2 * k], b = t.p[2 * k + 2];
    if (b - a > 180) b -= 360; if (a - b > 180) b += 360; return [a + (b - a) * u, t.p[2 * k + 1] + (t.p[2 * k + 3] - t.p[2 * k + 1]) * u];
  }
  const life = t => (t.p.length / 2 - 1) * STEP;

  function trail(t, y, back, w, alpha) {
    ctx.globalAlpha = alpha; ctx.lineWidth = w; ctx.strokeStyle = shade(y); ctx.beginPath(); let pen = false;
    for (let s = 0; s <= 5; s++) { const q = at(t, Math.max(0, y - back * (1 - s / 5))), p = pt(q[0], q[1]); if (!p) { pen = false; continue; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  function dot(p, r, fill, line) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.283); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.lineWidth = line[1]; ctx.strokeStyle = line[0]; ctx.stroke(); } }

  function coastBeads(list, r, fill, ring) {
    for (const c of list) { const p = pt(c[0], c[1]); if (p) dot(p, r * (c[2] || 1), fill, ring); }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); aim();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fillStyle = tok.sea; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(43,122,128,.55)'; ctx.stroke();
    ctx.beginPath(); path(grat); ctx.lineWidth = .6; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
    ctx.beginPath(); path(D.land); ctx.fillStyle = tok.land; ctx.fill(); if (tok.dark) { ctx.lineWidth = .7; ctx.strokeStyle = 'rgba(233,241,239,.35)'; ctx.stroke(); }

    if (mode === 'whales') coastBeads(D.whales, 1.9, 'rgba(12,30,32,.85)');
    if (mode === 'land') coastBeads(D.hot, 1.7, tok.buoy);
    if (mode === 'quiet') { coastBeads(D.hot, 1.3, 'rgba(255,130,60,.55)'); coastBeads(D.finds, 3.4, '#fff', ['#0b2a2d', 1.6]); coastBeads(D.quiet, 3.6, tok.quiet, ['#0b2a2d', 1.2]); }

    if (mode !== 'whales') for (const b of beads) { const p = pt(b.x, b.y); if (!p) continue; const a = Math.max(0, 1 - b.t / b.life); ctx.globalAlpha = Math.min(1, a * 2); dot(p, b.big ? 4 : 1.8, tok.buoy); if (b.t < .9) { ctx.globalAlpha = 1 - b.t / .9; ctx.beginPath(); ctx.arc(p[0], p[1], (b.big ? 5 : 3) + b.t * 14, 0, 6.283); ctx.strokeStyle = tok.buoy; ctx.lineWidth = 1.5; ctx.stroke(); } ctx.globalAlpha = 1; }

    const busy = drop || one, dim = mode === 'quiet' ? .25 : busy ? .28 : mode === 'whales' ? .0 : 1;
    if (dim) for (const l of live) { const q = at(l.t, l.age), p = pt(q[0], q[1]); if (!p) continue; trail(l.t, l.age, .26, 1.4, .5 * dim); ctx.globalAlpha = dim; dot(p, 2.1, shade(l.age), tok.dark && ['rgba(255,255,255,.3)', .7]); ctx.globalAlpha = 1; }
    if (drop) for (const l of drop.set) { const y = Math.min(drop.y, life(l)), q = at(l, y), p = pt(q[0], q[1]); trail(l, y, 1.2, 1.8, .8); if (p) dot(p, 3.6, shade(y), ['#fff', .9]); }
    if (one) {
      const t = one.t, y = Math.min(one.y, life(t)); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.beginPath(); let pen = false;
      for (let s = 0; s <= 140; s++) { const yy = y * s / 140, q = at(t, yy), p = pt(q[0], q[1]); if (!p) { pen = false; continue; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } ctx.globalAlpha = .8; ctx.stroke(); ctx.globalAlpha = 1;
      const q = at(t, y), p = pt(q[0], q[1]); if (p) dot(p, 6, shade(y), ['#fff', 1.6]);
    }
  }

  function tick(now) {
    raf = 0; if (!on) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (want) { const dx = ((want[0] - rot[0] + 540) % 360) - 180, dy = want[1] - rot[1]; rot[0] += dx * Math.min(1, dt * 2.6); rot[1] += dy * Math.min(1, dt * 2.6); if (Math.abs(dx) + Math.abs(dy) < .3) want = null; }
    else if (spin && !held && !drop && !one) rot[0] -= dt * 2.4;
    for (const l of live) { l.age += dt / opt.secs; if (l.age >= life(l.t)) { if (l.t.end) beads.push({ x: l.t.p[l.t.p.length - 2], y: l.t.p[l.t.p.length - 1], t: 0, life: 14 }); l.t = T[crowd[(Math.random() * crowd.length) | 0]]; l.age = 0; } }
    if (beads.length > 700) beads.splice(0, beads.length - 700);
    for (const b of beads) b.t += dt; beads = beads.filter(b => b.t < b.life);
    if (drop) { drop.y += dt / 3; let ch = false; for (const l of drop.set) if (!l.done && drop.y >= life(l)) { l.done = true; ch = true; if (l.end) beads.push({ x: l.p[l.p.length - 2], y: l.p[l.p.length - 1], t: 0, life: 60, big: 1 }); } const over = drop.set.every(l => l.done); if (ch || over) opt.onDrop && opt.onDrop(drop.set, over, drop.y); if (over && !drop.over) { drop.over = true; } }
    if (one) { const L = life(one.t); one.y = Math.min(L + .6, one.y + dt * L / 9); const q = at(one.t, Math.min(one.y, L)); if (!held) { const dx = ((-q[0] - rot[0] + 540) % 360) - 180; rot[0] += dx * Math.min(1, dt * 1.8); rot[1] += (-q[1] * .8 - rot[1]) * Math.min(1, dt * 1.8); } opt.onOne && opt.onOne(one.t, Math.min(1, one.y / L)); }
    draw(); raf = requestAnimationFrame(tick);
  }
  function run(v) { on = v; if (on && !raf && !calm) { last = performance.now(); raf = requestAnimationFrame(tick); } if (calm) still(); }
  function still() { if (!beads.length && mode === 'live') for (const t of crowd.slice(0, 260)) { const q = T[t]; if (q.end) beads.push({ x: q.p[q.p.length - 2], y: q.p[q.p.length - 1], t: 1, life: 1e9 }); } draw(); }

  // hands on: drag to turn, tap the sea to drop a handful of lumps
  let held = null;
  canvas.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, r: rot.slice(), m: 0, id: e.pointerId }; });
  addEventListener('pointermove', e => { if (!held || e.pointerId !== held.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; held.m = Math.max(held.m, Math.hypot(dx, dy)); if (held.m > 5) { want = null; spin = false; canvas.setPointerCapture?.(e.pointerId); rot[0] = held.r[0] + dx * 57.3 / R; rot[1] = Math.max(-80, Math.min(80, held.r[1] - (e.pointerType === 'touch' ? 0 : dy * 57.3 / R))); if (calm) draw(); } }, { signal: opt.signal });
  const up = e => { if (!held || e.pointerId !== held.id) return; const tap = held.m <= 5 && e.type === 'pointerup'; held = null; if (tap) hit(e); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function hit(e) { const b = canvas.getBoundingClientRect(), g = proj.invert([e.clientX - b.left, e.clientY - b.top]); if (!g || Math.hypot(e.clientX - b.left - cx, e.clientY - b.top - cy) > R) return; const go = () => api.dropAt(g[0], g[1]); opt.ready ? opt.ready().then(go) : go(); }

  const api = {
    size() { size(); draw(); }, run, tokens() { tokens(); draw(); },
    mode(m) { mode = m; if (m !== 'live') drop = null; one = null; draw(); },
    look(lon, lat) { want = [-lon, -lat]; if (calm) { rot = want; want = null; draw(); } }, spin(v) { spin = v; },
    dropAt(lon, lat) {
      if (d3.geoContains(D.land, [lon, lat])) { opt.onDrop && opt.onDrop(null); return; }
      const near = T.map(t => { let dx = Math.abs(t.p[0] - lon); if (dx > 180) dx = 360 - dx; dx *= Math.cos(lat * rad); const dy = t.p[1] - lat; return [dx * dx + dy * dy, t]; }).sort((a, b) => a[0] - b[0]).slice(0, 12).filter(q => q[0] < 100).map(q => { q[1].done = false; return q[1]; });
      if (near.length < 4) { opt.onDrop && opt.onDrop(null, false, 0, true); return; }
      one = null; mode = 'live'; drop = { set: near, y: 0 }; want = [-lon, -lat * .85]; opt.onDrop && opt.onDrop(near, false, 0);
      if (calm) { drop.y = 9; near.forEach(l => l.done = true); rot = want; want = null; draw(); opt.onDrop && opt.onDrop(near, true, 9); }
    },
    clear() { drop = null; }, follow(i) { drop = null; mode = 'live'; one = { t: T[i], y: 0 }; if (calm) { one.y = life(one.t); const q = at(one.t, one.y); rot = [-q[0], -q[1]]; draw(); opt.onOne && opt.onOne(one.t, 1); } }
  };
  tokens(); size(); return api;
}
