/* The map: Britain at night, one light for every supplier. Zoom in and the lights turn into photos.
   Drawn with MapLibre from our own small map files, so nothing is asked of another website. */
{
const W = [[-11.2005615, 61.1988597], [2.9992676, 61.1988597], [2.9992676, 48.9982401], [-11.2005615, 48.9982401]];      /* the corners of relief.webp */
const NIGHT = '#050b1a', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mx = lo => (lo + 180) / 360, my = la => { const s = Math.sin(la * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

/* ---------- the packed map tiles ---------- */
const packs = new Map(); let known;
const list = () => known ??= fetch('map/t/list.json').then(r => r.json()).then(o => ({ split: o.split, to: o.to, has: new Set(o.packs) }));
async function pack(k) {
  if (!packs.has(k)) packs.set(k, (async () => {
    if (!(await list()).has.has(k)) return null;
    const r = await fetch(`map/t/${k}.json`); if (!r.ok) throw Error(r.status); return r.json();
  })().catch(e => { packs.delete(k); throw e; }));
  return packs.get(k);
}
async function tile(z, x, y) {
  const c = (await list()).split, p = await pack(z < c ? 'base' : `${x >> (z - c)}-${y >> (z - c)}`), a = p?.[`${z}/${x}/${y}`];
  if (!a) return new ArrayBuffer(0);
  return new Response(new Blob([Uint8Array.from(atob(a), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const by = (...a) => ['interpolate', ['linear'], ['zoom'], ...a], grow = (...a) => ['interpolate', ['exponential', 1.6], ['zoom'], ...a];
const line = (id, src, c, color, width, opacity, minzoom = 0) => ({ id, type: 'line', source: 'v', 'source-layer': src, minzoom, ...(c && { filter: ['==', ['get', 'c'], c] }), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, 'line-opacity': opacity } });
const STYLE = {
  version: 8, sources: { relief: { type: 'image', url: 'map/relief.webp', coordinates: W }, v: { type: 'vector', tiles: ['wp://{z}/{x}/{y}'], minzoom: 5, maxzoom: 12, attribution: '' } },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': by(7, NIGHT, 9.5, '#081226') } },
    { id: 'land', type: 'fill', source: 'v', 'source-layer': 'land', minzoom: 7, paint: { 'fill-color': '#1a2742', 'fill-opacity': by(7.6, 0, 9, 1), 'fill-antialias': false } },
    { id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-opacity': by(8, 1, 10.5, .34, 12.5, .12), 'raster-fade-duration': 0, 'raster-resampling': 'linear' } },
    { id: 'urban', type: 'fill', source: 'v', 'source-layer': 'urban', minzoom: 8, paint: { 'fill-color': '#37486d', 'fill-opacity': by(8, 0, 9.4, .34, 12, .42), 'fill-antialias': false } },
    { id: 'green', type: 'fill', source: 'v', 'source-layer': 'green', minzoom: 10, paint: { 'fill-color': '#1f4047', 'fill-opacity': by(10, 0, 11.4, .55), 'fill-antialias': false } },
    { id: 'water', type: 'fill', source: 'v', 'source-layer': 'water', minzoom: 9, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#0a1730', 'fill-opacity': by(9, 0, 10, .95) } },
    { id: 'river', type: 'line', source: 'v', 'source-layer': 'water', minzoom: 9, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#0a1730', 'line-width': grow(9, .5, 14, 5), 'line-opacity': by(9, 0, 10, .9) } },
    line('rail', 'rail', '', '#53658c', grow(11, .5, 14, 1.6), by(11, 0, 12, .4), 11),
    line('tertiary', 'road', 'tertiary', '#4d5f8a', grow(12, .6, 14, 3), by(12, 0, 12.7, .62), 12),
    line('secondary', 'road', 'secondary', '#586b98', grow(10, .5, 14, 4), by(10, 0, 11.4, .7), 10),
    line('primary', 'road', 'primary', '#667aa9', grow(9, .4, 14, 5), by(9, 0, 10.4, .75), 9),
    line('trunk', 'road', 'trunk', '#7287b8', grow(7, .4, 14, 6), by(7, 0, 9, .8), 7),
    line('motorway', 'road', 'motorway', '#8298ca', grow(5, .4, 9, 1.4, 14, 7.5), by(5.6, 0, 7.4, .5, 10, .85)),
    { id: 'places', type: 'symbol', source: 'v', 'source-layer': 'place', filter: ['<=', ['get', 'z'], ['zoom']],
      layout: { 'text-field': ['get', 'n'], 'text-font': ['Gabarito Medium'], 'symbol-sort-key': ['-', ['get', 'z'], ['/', ['get', 'w'], 1e7]], 'text-max-width': 7, 'text-padding': 7, 'text-letter-spacing': .005,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'z'], 5], 12.5, 11], 9, ['case', ['<=', ['get', 'z'], 6], 17, ['<=', ['get', 'z'], 8], 14, 12], 13, ['case', ['<=', ['get', 'z'], 6], 23, ['<=', ['get', 'z'], 9], 17, 13.5]], 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': .35 },
      paint: { 'text-color': ['case', ['<=', ['get', 'z'], 8], '#eef2ff', '#b9c5e4'], 'text-halo-color': '#081226', 'text-halo-width': 1.5, 'text-halo-blur': .6, 'text-opacity': by(5, .82, 7, 1) } }
  ]
};

/* ---------- the lights ---------- */
const INTRO = 1500;                                             /* how long the first lighting-up takes: London first, then outwards */
const OX = mx(-3), OY = my(54.5);                              /* everything is measured from the middle of the map, so the numbers stay small and exact */
class Lights {
  id = 'lights'; type = 'custom'; renderingMode = '2d';
  constructor(D, hold) { this.load(D); this.halo = { n: 0 }; this.first = true; this.held = hold; this.t0 = 0; }
  load({ la, lo, off }) {
    const n = this.n = la.length; this.pos = new Float32Array(n * 2); this.delay = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.pos[i * 2] = mx(lo[i]) - OX; this.pos[i * 2 + 1] = my(la[i]) - OY; const d = Math.hypot(lo[i] + .12, (la[i] - 51.5) * 1.6); this.delay[i] = Math.min(1, d / 11); }
    this.off = off; this.was = new Uint8Array(n); this.now = new Uint8Array(n);
    if (this.gl) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.b.p); gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, this.b.d); gl.bufferData(gl.ARRAY_BUFFER, this.delay, gl.STATIC_DRAW); this.dirty = true; }
  }
  /* on: 0 dark, 1 to 255 how bright */
  set(on) {
    const t = this.mix(); for (let i = 0; i < this.n; i++) { this.was[i] = this.was[i] + (this.now[i] - this.was[i]) * t; this.now[i] = this.off[i] ? 0 : on[i]; }
    /* the soft glow over towns is made from groups of lights, which keeps it cheap */
    const G = new Map(), S = 480; for (let i = 0; i < this.n; i++) if (this.now[i] > 40) { const x = Math.floor(this.pos[i * 2] * S * 8), y = Math.floor(this.pos[i * 2 + 1] * S * 8), k = x * 65536 + y; let g = G.get(k); if (!g) G.set(k, g = [0, 0, 0]); g[0] += this.pos[i * 2]; g[1] += this.pos[i * 2 + 1]; g[2]++; }
    const h = new Float32Array(G.size * 3); let j = 0; for (const [x, y, n] of G.values()) { h[j++] = x / n; h[j++] = y / n; h[j++] = Math.log2(1 + n); }
    let c = 0; for (let i = 0; i < this.n; i++) c += this.now[i] > 40; this.big = c > 20000 ? 1 : c > 5000 ? 1.2 : c > 800 ? 1.45 : 1.7;      /* the fewer they are, the larger each one shines */
    this.old = this.halo.n ? this.halo : null; this.halo = { n: G.size, data: h }; this.lit = G.size; this.t0 = performance.now(); this.dirty = true; this.map?.triggerRepaint();
  }
  mix() { const t = calm ? 1 : Math.min(1, (performance.now() - this.t0) / (this.first ? INTRO : 520)); return this.first ? 1 : t * (2 - t); }
  onAdd(map, gl) {
    this.map = map; this.gl = gl;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
    this.dot = prog(`precision highp float;attribute vec2 p;attribute float a,b,d;uniform mat4 m;uniform float t,s,intro;varying float v;
      void main(){gl_Position=m*vec4(p,0.,1.);float w=mix(a,b,t);float up=intro<0.?1.:smoothstep(d*.72,d*.72+.28,intro);v=w*up;gl_PointSize=max(1.,s*(.62+.38*w)*(intro<0.?1.:1.+.9*(1.-up)));if(w<.02)gl_Position=vec4(2.,2.,2.,1.);}`,
      `precision highp float;varying float v;uniform float soft,k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float core=smoothstep(soft,soft*.35,r),glow=pow(1.-r,2.2);vec3 c=mix(vec3(1.,.66,.28),vec3(1.,.95,.84),core);float a=(core*.95+glow*.42)*v*k;gl_FragColor=vec4(c*a,a*.55);}`);
    this.glow = prog(`precision highp float;attribute vec3 h;uniform mat4 m;uniform float s,intro;varying float v;void main(){gl_Position=m*vec4(h.xy,0.,1.);v=min(1.,.2+h.z*.1);gl_PointSize=max(2.,s*(.5+h.z*.2));}`,
      `precision highp float;varying float v;uniform float k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float g=pow(1.-r,2.6)*v*k;gl_FragColor=vec4(vec3(1.,.62,.27)*g,0.);}`);
    const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
    this.b = { p: buf(this.pos), d: buf(this.delay), a: gl.createBuffer(), z: gl.createBuffer(), h: gl.createBuffer(), o: gl.createBuffer() }; this.dirty = true;
  }
  render(gl, a) {
    const src = a.defaultProjectionData?.mainMatrix ?? a, M = new Float32Array(16); for (let i = 0; i < 16; i++) M[i] = src[i];      /* move the origin to the middle of the map */
    for (let i = 0; i < 4; i++) M[12 + i] = src[i] * OX + src[4 + i] * OY + src[12 + i];
    const z = this.map.getZoom(), dpr = this.map.getPixelRatio(), U = (p, n, v) => gl.uniform1f(gl.getUniformLocation(p, n), v), intro = this.held ? 0 : this.first ? (calm ? 2 : Math.max(0, (performance.now() - this.t0) / INTRO)) : -1, t = this.mix(), B = this.b;
    if (this.dirty) { const up = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }; up(B.a, this.was); up(B.z, this.now); if (this.halo.data) up(B.h, this.halo.data); if (this.old?.data) up(B.o, this.old.data); this.dirty = false; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);
    const lerp = (...s) => { for (let i = 0; i + 3 < s.length; i += 2) if (z <= s[i + 2]) return s[i + 1] + (s[i + 3] - s[i + 1]) * Math.max(0, (z - s[i]) / (s[i + 2] - s[i])); return s.at(-1); };
    const glowK = lerp(5, .5, 8, .34, 10.5, .1, 12, 0), draw = (b, n, k) => { if (!n || k < .004) return; const p = this.glow; gl.useProgram(p); gl.uniformMatrix4fv(gl.getUniformLocation(p, 'm'), false, M); U(p, 's', lerp(4.4, 9, 6, 17, 8, 38, 11, 90) * dpr); U(p, 'k', k); const l = gl.getAttribLocation(p, 'h'); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, n); };
    if (this.old && t < 1) draw(B.o, this.old.n, glowK * (1 - t));
    draw(B.h, this.halo.n, glowK * (intro >= 0 ? Math.min(1, Math.max(0, intro * 1.5 - .35)) : t));
    const p = this.dot; gl.useProgram(p); gl.uniformMatrix4fv(gl.getUniformLocation(p, 'm'), false, M); U(p, 't', t); U(p, 'intro', intro >= 0 && intro < 1.3 ? intro : -1); U(p, 's', lerp(4.4, 2.1, 6, 3, 8, 6.8, 10, 14.5, 12, 24, 14, 32) * dpr * this.big); U(p, 'soft', lerp(4.4, .9, 7, .62, 10, .4, 14, .34)); U(p, 'k', lerp(4.4, .3, 6, .42, 8, .72, 9.5, 1));
    for (const [n, b, size, type, norm] of [['p', B.p, 2, gl.FLOAT, false], ['d', B.d, 1, gl.FLOAT, false], ['a', B.a, 1, gl.UNSIGNED_BYTE, true], ['b', B.z, 1, gl.UNSIGNED_BYTE, true]]) { const l = gl.getAttribLocation(p, n); if (l < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, 0, 0); }
    gl.drawArrays(gl.POINTS, 0, this.n); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.held) return; if (intro >= 0 && intro < 1.3 || t < 1 && !this.first) this.map.triggerRepaint(); else if (this.first) this.first = false;
  }
}

/* ---------- putting it together ---------- */
globalThis.makeMap = async function (el, { data: D, onMove, onPick, pad, hold }) {
  await Promise.all([document.fonts.load('500 24px "Gabarito Medium"', 'Aé'), document.fonts.ready]).catch(() => {});
  if (innerWidth < 900) STYLE.sources.relief.url = 'map/relief-s.webp';      /* the same picture at half the size, a quarter of the memory */
  STYLE.sources.v.maxzoom = (await list()).to; maplibregl.addProtocol('wp', async r => { const [z, x, y] = r.url.slice(5).split('/').map(Number); return { data: await tile(z, x, y) }; });
  const UK = [-7.9, 49.9, 1.8, 58.75], LEAST = 3.72;
  const aim = ([w, s, e, n], room = 0, most = 7) => {
    const p = pad(), W = el.clientWidth - p.left - p.right - room * 2, H = el.clientHeight - p.top - p.bottom - room * 2, x = [mx(w), mx(e)], y = [my(n), my(s)], c = (y[0] + y[1]) / 2; let z = Math.log2(Math.min(Math.max(60, W) / Math.max(1e-7, x[1] - x[0]), Math.max(60, H) / Math.max(1e-7, y[1] - y[0])) / 512);
    if (z < LEAST) { z = LEAST; p.top = Math.max(0, el.clientHeight - p.bottom - (y[1] - y[0]) * 512 * 2 ** z); }      /* a short screen: the south rests just above the list and the far north goes behind the title */
    return { center: [(w + e) / 2, Math.atan(Math.sinh(Math.PI * (1 - 2 * c))) * 180 / Math.PI], zoom: Math.min(most, z), padding: p };
  };
  const map = new maplibregl.Map({ container: el, style: STYLE, ...aim(UK), minZoom: 3.6, maxZoom: 15, maxBounds: [[-34, 38], [26, 69]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, fadeDuration: calm ? 0 : 200, maxPitch: 0 });
  map.jumpTo(aim(UK)); map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); map.getCanvas().setAttribute('aria-label', 'Map of suppliers. Use the arrow keys to move and plus or minus to zoom.');
  const lights = new Lights(D, hold); let bubbles = new Map(), chosen = null, own = false, goal = null;
  /* while the map flies somewhere, everyone asks about the place it is going to, not about what passes by on the way */
  const fly = (to, mine, how) => { own = true; map.stop(); own = mine; goal = to; how ? map.flyTo({ ...to, ...how, ...(calm && { duration: 0 }) }) : map.jumpTo(to); };
  const NONE = { type: 'FeatureCollection', features: [] }; let ringed = '';
  const ready = new Promise(r => map.once('style.load', () => {
    map.addLayer(lights, 'places'); map.addSource('ring', { type: 'geojson', data: NONE, tolerance: 0 });              /* everything outside the chosen distance is dimmed */
    map.addLayer({ id: 'beyond', type: 'fill', source: 'ring', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': NIGHT, 'fill-opacity': .5, 'fill-antialias': false } }, 'places');
    map.addLayer({ id: 'ring', type: 'line', source: 'ring', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#ffd9a0', 'line-opacity': .5, 'line-width': 1.3 } }, 'places'); r();
  }));
  /* what can be seen between the search box and the list */
  const rect = () => {
    const p = pad(), w = el.clientWidth, h = el.clientHeight, sw = [p.left - 10, h - p.bottom + 14], ne = [w - p.right + 10, p.top - 10]; let at = q => map.unproject(q);
    if (goal) { const S = 512 * 2 ** goal.zoom, q = goal.padding, x = mx(goal.center[0]), y = my(goal.center[1]); at = ([a, b]) => ({ lng: (x + (a - (q.left + w - q.right) / 2) / S) * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (b - (q.top + h - q.bottom) / 2) / S)))) * 180 / Math.PI }); }
    const a = at(sw), b = at(ne); return { w: a.lng, s: a.lat, e: b.lng, n: b.lat };
  };
  map.on('moveend', () => { const mine = own; own = false; goal = null; onMove(!mine); });
  map.on('click', e => {
    const z = map.getZoom(), c = map.unproject([e.point.x + 1, e.point.y]), one = Math.abs(c.lng - e.lngLat.lng), reach = z < 9 ? 26 : 20; let best = -1, bd = reach * reach, close = 0;
    for (let i = 0; i < lights.n; i++) if (lights.now[i] > 40) { const dx = (D.lo[i] - e.lngLat.lng) / one, dy = (D.la[i] - e.lngLat.lat) / one / Math.cos(D.la[i] * Math.PI / 180); const d = dx * dx + dy * dy; if (d < reach * reach) close++; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    if (close > 5 && z < 13) { own = false; map.easeTo({ center: e.lngLat, zoom: Math.min(14, z + (z < 8 ? 2.4 : 1.7)), padding: pad(), duration: calm ? 0 : 900 }); } else onPick(best);
  });
  map.on('mousemove', e => { map.getCanvas().style.cursor = ''; });
  return {
    map, ready, rect, light: on => ready.then(() => lights.set(on)), grow() { lights.load(D); },
    /* how close to look so that this many miles around a place fill the screen */
    reach(p, far) { const q = pad(), w = el.clientWidth - q.left - q.right, h = el.clientHeight - q.top - q.bottom; return Math.min(13, Math.log2(40075016 * Math.cos(p.la * Math.PI / 180) * Math.max(120, Math.min(w, h * (innerWidth < 900 ? 1.5 : 1))) / (far * 3218.7 * 1.05) / 512)); },
    ring(p, far) {
      const key = p ? [p.la, p.lo, far].join() : ''; if (key === ringed) return; ringed = key;
      const line = p && Array.from({ length: 121 }, (_, k) => { const a = k * Math.PI / 60; return [p.lo + far * 1.609 * Math.sin(a) / (111.32 * Math.cos(p.la * Math.PI / 180)), p.la + far * 1.609 * Math.cos(a) / 111.2]; });
      ready.then(() => map.getSource('ring').setData(p ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-40, 30], [40, 30], [40, 75], [-40, 75], [-40, 30]], line] } }, { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } }] } : NONE));
    },
    go(p, zoom, now) { fly({ center: [p.lo, p.la], zoom, padding: pad() }, true, !now && { speed: 1.5, curve: 1.5 }); },
    level: () => goal ? goal.zoom : map.getZoom(), flying: () => !!goal, centre: () => goal ? { lng: goal.center[0], lat: goal.center[1] } : map.getCenter(),
    /* for the loading page: wait until the map is on screen, say where some of its lights are, then light it */
    drawn: () => new Promise(r => { const t = setTimeout(r, 2600); map.once('idle', () => { clearTimeout(t); r(); }); map.triggerRepaint(); }),
    landing(k) {
      const box = el.getBoundingClientRect(), W = box.width, H = box.height, seen = []; for (let j = 0, i = 0; j < 60000 && seen.length < k; j++) { i = Math.floor(Math.random() * lights.n); if (lights.now[i] < 41) continue; const q = map.project([D.lo[i], D.la[i]]); if (q.x > 0 && q.x < W && q.y > 0 && q.y < H) seen.push([box.left + q.x, box.top + q.y, .72 + lights.delay[i] * .72 * INTRO / 1000 + .16]); }
      return seen.length > 20 ? Array.from({ length: k }, (_, i) => seen[i % seen.length]) : null;
    },
    begin() { lights.held = false; lights.t0 = performance.now() + (calm ? 0 : 720); lights.first = true; map.triggerRepaint(); },
    all() { fly(aim(UK), true, { speed: 1.6 }); },
    fit(ids) { let w = 9, s = 99, e = -99, n = -99; for (const i of ids) if (!D.off[i]) { w = Math.min(w, D.lo[i]); e = Math.max(e, D.lo[i]); s = Math.min(s, D.la[i]); n = Math.max(n, D.la[i]); } if (e < -90) return; fly(aim([w, s, e, n], 44, 12.5), false, { speed: 1.4 }); },
    zoom(d) { map.zoomTo(map.getZoom() + d, { duration: calm ? 0 : 350 }); }, resize() { map.resize(); },
    spread(ids, room = 58, place) {                                      /* of these, the ones whose photos would not cover each other */
      const got = [], p = pad(), R = el.clientWidth - p.right - 22, B = el.clientHeight - p.bottom - 34, t = place && map.project([place.lo, place.la]), half = place ? 34 + place.n.length * 5 : 0; for (const i of ids) { const q = map.project([D.lo[i], D.la[i]]); if (t && Math.abs(t.x - q.x) < half && Math.abs(t.y - q.y) < 38) continue; if (q.x > p.left + 18 && q.x < R && q.y > p.top + 20 && q.y < B && got.every(g => Math.hypot(g.x - q.x, g.y - q.y) > room)) got.push({ i, x: q.x, y: q.y }); if (got.length >= 26) break; } return got.map(g => g.i);
    },
    photos(list) {                                                /* [{i, src, name}] */
      const keep = new Set(list.map(p => p.i)); for (const [i, m] of bubbles) if (!keep.has(i) && i !== chosen) { m.getElement().classList.add('out'); setTimeout(() => m.remove(), 200); bubbles.delete(i); }
      for (const p of list) if (!bubbles.has(p.i)) {
        const b = document.createElement('button'); b.className = 'bubble'; b.setAttribute('aria-label', p.name); b.innerHTML = '<span></span>'; const im = new Image(); im.alt = ''; im.src = p.src; b.firstChild.append(im); b.onclick = e => { e.stopPropagation(); onPick(p.i); };
        bubbles.set(p.i, new maplibregl.Marker({ element: b }).setLngLat([D.lo[p.i], D.la[p.i]]).addTo(map));
      }
    },
    choose(i) { for (const [k, m] of bubbles) m.getElement().classList.toggle('on', k === i); chosen = i; }
  };
};
}
