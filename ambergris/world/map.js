// The zoomable coast map. One canvas, Mercator, drawn from this page's own files: no outside map service.
function makeMap(box, D, opt) {
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 20, z = 1.2, view = 'land', pick = null, queued = false, full = !!opt.full, tok = {}, goal = null;
  const rad = Math.PI / 180, DET = 4.1, LINE = 5.2;
  const mx = lon => (lon + 180) / 360, my = lat => { const s = Math.sin(Math.max(-84, Math.min(84, lat)) * rad); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const un = y => (2 * Math.atan(Math.exp(Math.PI * (1 - 2 * y))) - Math.PI / 2) / rad, S = () => 256 * 2 ** z;
  const px = lon => W / 2 + ((((mx(lon) - mx(cx)) % 1) + 1.5) % 1 - .5) * S(), py = lat => H / 2 + (my(lat) - my(cy)) * S();
  const at = (x, y) => [((cx + (x - W / 2) / S() * 360 + 540) % 360) - 180, un(my(cy) + (y - H / 2) / S())];

  // shapes are kept as paths in world units and moved by the canvas transform, so panning stays quick
  function shape(rings, q) { const p = new Path2D(); for (const r of rings) { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; const a = mx(x / q), b = my(y / q); i ? p.lineTo(a, b) : p.moveTo(a, b); } p.closePath(); } return p; }
  const world = shape(D.land.rings, D.land.q), tiles = new Map();
  const BIN = ['#8fb4b3', '#ffd9bd', '#ffab73', '#ff6a2b', '#c62f08'];
  const bin = x => x < 10 ? 0 : x < 20 ? 1 : x < 40 ? 2 : x < 80 ? 3 : 4;

  async function tile(key) {
    if (tiles.has(key)) return tiles.get(key); const t = { wait: true }; tiles.set(key, t);
    if (!D.has.has(key)) { t.wait = false; t.none = true; return t; }
    try {
      const rows = await D.tile(key), head = rows.shift();
      t.land = shape(head.land, 500); t.towns = head.towns; t.rows = rows;
      for (const r of rows) { r.c = head.c[r.c]; r.path = new Path2D(); for (const ln of r.g) { let x = 0, y = 0; for (let i = 0; i < ln.length; i += 2) { x += ln[i]; y += ln[i + 1]; const a = mx(x / 500), b = my(y / 500); i ? r.path.lineTo(a, b) : r.path.moveTo(a, b); } } }
    } catch (e) { tiles.delete(key); }
    t.wait = false; ask(); return t;
  }
  function inView() {
    const out = [], a = at(0, 0), b = at(W, H), wide = W / S() * 360; let x0 = cx - wide / 2, x1 = cx + wide / 2;
    for (let x = Math.floor(x0 / 20) * 20; x < x1; x += 20) for (let y = Math.floor(b[1] / 20) * 20; y < a[1]; y += 20) out.push((((x + 540) % 360) - 180) + '_' + y);
    return out;
  }
  function tokens() { const g = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }; tok = { land: g('--land'), ink: g('--ink'), water: g('--water') }; }
  function size() { const r = box.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ask(); }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function clamp() { z = Math.max(Math.log2(Math.max(W / 256, H / 256 * .8)), Math.min(11, z)); const half = H / 2 / S(); let m = my(cy); m = Math.max(my(80) + half * .6, Math.min(my(-68) - half * .6, m)); if (half < .4) cy = un(m); cx = ((cx + 540) % 360) - 180; }

  function world2(fn) { const s = S(), ox = W / 2 - mx(cx) * s, oy = H / 2 - my(cy) * s; for (const k of [-1, 0, 1]) { const l = ox + k * s; if (l > W || l + s < 0) continue; ctx.setTransform(s * dpr, 0, 0, s * dpr, l * dpr, oy * dpr); fn(s); } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function tag(t, x, y, o = {}) { ctx.font = (o.b ? '600 ' : '400 ') + (o.s || 13) + 'px "Libre Franklin",sans-serif'; ctx.textAlign = o.c ? 'center' : 'left'; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width, l = o.c ? x - w / 2 : x, r = [l - 3, y - 9, l + w + 3, y + 9]; if (!o.force && used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) return false; used.push(r); ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = o.halo || tok.land; ctx.strokeText(t, x, y); ctx.fillStyle = o.f || tok.ink; ctx.fillText(t, x, y); return true; }
  let used = [];

  function draw() {
    queued = false; if (!W) return;
    if (goal) { const k = calm ? 1 : .16; cx += (((goal.lon - cx + 540) % 360) - 180) * k; cy += (goal.lat - cy) * k; z += (goal.z - z) * k; if (Math.abs(goal.z - z) < .01 && Math.abs(goal.lat - cy) < .002 && Math.abs(goal.lon - cx) < .002) goal = null; else ask(); }
    clamp(); used = []; const fine = z >= DET, line = z >= LINE, keys = fine ? inView() : []; if (fine) keys.forEach(tile);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = tok.water; ctx.fillRect(0, 0, W, H);
    const got = fine ? keys.map(k => tiles.get(k)).filter(t => t && t.land) : [], all = fine && keys.every(k => { const t = tiles.get(k); return t && !t.wait; });
    world2(s => { ctx.fillStyle = tok.land; if (!all) ctx.fill(world); for (const t of got) { ctx.fill(t.land); ctx.lineWidth = .7 / s; ctx.strokeStyle = tok.land; ctx.stroke(t.land); } });

    const quiet = view === 'quiet';
    if (line && got.length) {
      const w = Math.min(6.5, 2.4 + (z - LINE) * 1.2);
      world2(s => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const t of got) for (const r of t.rows) { if (pick && r.i === pick.i) { ctx.lineWidth = (w + 6) / s; ctx.strokeStyle = tok.ink; ctx.stroke(r.path); } } for (const t of got) for (const r of t.rows) { ctx.lineWidth = w / s; ctx.strokeStyle = quiet ? (r.q ? '#ffd23f' : '#8fb4b3') : BIN[bin(r.x)]; ctx.stroke(r.path); } });
    } else {
      const c = D.dots, r = Math.max(1.1, Math.min(3.4, 1 + (z - 1) * .55));
      for (let b = 0; b < 5; b++) { if (quiet && b) break; ctx.beginPath(); for (let i = 0; i < c.la.length; i++) { const q = c.q[i], v = bin(c.x[i]); if (quiet ? !q : v !== b) continue; if (!quiet && !b) continue; const x = px(c.lo[i] / 100), y = py(c.la[i] / 100); if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue; const k = quiet ? r + .5 : r * (.7 + b * .16); ctx.moveTo(x + k, y); ctx.arc(x, y, k, 0, 6.283); } ctx.fillStyle = quiet ? '#ffd23f' : BIN[b]; ctx.fill(); }
      if (pick) { const x = px(pick.lo), y = py(pick.la); ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    }

    if (view === 'finds') for (const f of D.finds) { const x = px(f.lo), y = py(f.la); if (x < -9 || x > W + 9 || y < -9 || y > H + 9) continue; ctx.beginPath(); ctx.arc(x, y, Math.min(9, 3.6 + Math.sqrt(f.n)), 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0c2b2e'; ctx.stroke(); }
    const marks = quiet ? D.quiet : view === 'land' ? D.best : [];
    for (const m of marks) { const x = px(m.lo), y = py(m.la); if (x < -20 || x > W + 20 || y < -20 || y > H + 20 || z > 7.5) continue; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.283); ctx.lineWidth = 2; ctx.fillStyle = quiet ? '#ffd23f' : '#ff5a1f'; ctx.strokeStyle = '#0c2b2e'; ctx.fill(); ctx.stroke(); if (z > 2 || W > 700) tag(m.short, x + 9, y, { b: 1, s: 13, f: '#fff', halo: '#0c4a50' }); }
    if (fine) { const list = []; for (const t of got) for (const p of t.towns || []) if (z >= p[3]) list.push(p); for (const p of list) { const x = px(p[1]), y = py(p[2]); if (x < 0 || x > W || y < 10 || y > H - 10) continue; if (tag(p[0], x + 5, y, { s: 13 })) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.283); ctx.fillStyle = tok.ink; ctx.fill(); } } }
    if (z >= 8) for (const t of got) for (const r of t.rows) for (const b of r.b || []) { const x = px(b[1]), y = py(b[2]); if (x < 0 || x > W || y < 10 || y > H - 10) continue; if (tag(b[0], x + 8, y, { s: 13, f: '#fff', halo: '#0c4a50' })) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#0c4a50'; ctx.stroke(); } }
    opt.onZoom && opt.onZoom(z, line);
  }

  // choosing a stretch: nearest one to the tap
  async function choose(lon, lat, max = 1e9) {
    const key = Math.floor(lon / 20) * 20 + '_' + Math.floor(lat / 20) * 20, seen = new Set([key]); for (const [a, b] of [[-3, 0], [3, 0], [0, 3], [0, -3]]) seen.add((((Math.floor((lon + a) / 20) * 20) + 540) % 360 - 180) + '_' + Math.floor((lat + b) / 20) * 20);
    let best = null, bd = 1e9; const c = Math.cos(lat * rad); await Promise.all([...seen].map(tile));
    for (const k of seen) for (const r of (tiles.get(k) || {}).rows || []) { let dx = Math.abs(r.lo - lon); if (dx > 180) dx = 360 - dx; const d = Math.hypot(dx * c, r.la - lat) * 111; if (d < bd) { bd = d; best = r; } }
    if (best && bd <= max) { pick = best; opt.onPick(best); ask(); return best; } opt.onPick(null); return null;
  }

  // fingers and mouse
  const P = new Map(); let start = null;
  cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.offsetX, e.offsetY]); goal = null; if (P.size === 1) start = { x: e.offsetX, y: e.offsetY, m: 0 }; if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) return; const n = [e.offsetX, e.offsetY];
    if (P.size === 1) { const s = S(); if (start) start.m = Math.max(start.m, Math.hypot(n[0] - start.x, n[1] - start.y)); if (start && start.m < 5) return; cx -= (n[0] - p[0]) / s * 360; if (full || e.pointerType === 'mouse') cy = un(my(cy) - (n[1] - p[1]) / s); }
    else { const o = [...P.entries()].find(q => q[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(n[0] - o[0], n[1] - o[1]); if (start) start.m = 99; zoomAt((n[0] + o[0]) / 2, (n[1] + o[1]) / 2, Math.log2(b / (a || 1))); cx -= (n[0] - p[0]) / 2 / S() * 360; cy = un(my(cy) - (n[1] - p[1]) / 2 / S()); }
    P.set(e.pointerId, n); ask();
  });
  const off = e => { const was = P.delete(e.pointerId); if (was && start && start.m < 5 && e.type === 'pointerup' && !P.size) { const g = at(e.offsetX, e.offsetY); if (z < 3.4) fly(g[0], g[1], 5.6); choose(g[0], g[1], Math.max(60, 40 / S() * 40000)); } if (!P.size) start = null; };
  cv.addEventListener('pointerup', off); cv.addEventListener('pointercancel', off);
  cv.addEventListener('wheel', e => { if (!full && !e.ctrlKey && !e.metaKey) return; e.preventDefault(); goal = null; zoomAt(e.offsetX, e.offsetY, -e.deltaY * (e.ctrlKey ? .012 : .0022)); }, { passive: false });
  cv.addEventListener('dblclick', e => { const g = at(e.offsetX, e.offsetY); fly(g[0], g[1], z + 1.5); });
  cv.addEventListener('keydown', e => { const s = 60 / S(); const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { cx += k[0] * s * 360; cy = un(my(cy) + k[1] * s); } else if (e.key === '+' || e.key === '=') z += .6; else if (e.key === '-') z -= .6; else if (e.key === 'Enter') { choose(cx, cy); } else return; e.preventDefault(); ask(); });
  function zoomAt(x, y, d) { const g = at(x, y); z += d; clamp(); const h = at(x, y); cx += g[0] - h[0]; cy = un(my(cy) + my(g[1]) - my(h[1])); ask(); }
  function fly(lon, lat, to, lift = W < 600 ? .2 : 0) { const k = Math.min(11, to); lat = un(my(lat) + lift * H / (256 * 2 ** k)); goal = { lon, lat, z: k }; let d = goal.lon - cx; if (d > 180) goal.lon -= 360; if (d < -180) goal.lon += 360; ask(); }

  new ResizeObserver(size).observe(box);
  if (full) cv.style.touchAction = 'none'; tokens(); size();
  return { fly, choose, zoom(d) { const t = goal ? goal.z : z; goal = { lon: goal ? goal.lon : cx, lat: goal ? goal.lat : cy, z: Math.max(1, Math.min(11, t + d)) }; ask(); }, view(v) { view = v; ask(); }, full(v) { full = v; cv.style.touchAction = v ? 'none' : 'pan-y'; setTimeout(size, 30); }, tokens() { tokens(); ask(); }, clear() { pick = null; ask(); }, home() { goal = null; cx = 0; cy = 20; z = 0; pick = null; ask(); }, get z() { return z; } };
}
