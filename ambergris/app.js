// The open page shows the globe and its story. The ranked coasts, the map and the place search are sealed files in locked/,
// and nothing here can open them without the password. Values from files go in as text; the one piece of markup is the sealed page itself.
{
  const V = document.currentScript.dataset.v, PLAIN = 'plain' in document.currentScript.dataset;   // plain: the private copy, with nothing sealed
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const put = (e, a, k) => { for (const n in a) if (a[n] != null) n === 'on' ? e.addEventListener('click', a[n]) : e.setAttribute(n, a[n]); e.append(...k.flat(9).filter(x => x != null && x !== '')); return e; };
  const h = (t, a = {}, ...k) => put(document.createElement(t), a, k), s = (t, a = {}, ...k) => put(document.createElementNS('http://www.w3.org/2000/svg', t), a, k);
  const get = f => fetch(f + '?v=' + V).then(r => { if (!r.ok) throw Error(f); return r.json(); });
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], M3 = MON.map(m => m.slice(0, 3)), BIN = ['#8fb4b3', '#ffd9bd', '#ffab73', '#ff6a2b', '#c62f08'];
  const NOW = new Date().getMonth(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const DIR = ['north', 'north northeast', 'northeast', 'east northeast', 'east', 'east southeast', 'southeast', 'south southeast', 'south', 'south southwest', 'southwest', 'west southwest', 'west', 'west northwest', 'northwest', 'north northwest'];
  const KEEP = { y: ['Yes', 'y'], t: ['Tell the authorities', 't'], h: ['Must be handed in', 'n'], n: ['No', 'n'], u: ['Not confirmed', 'u'] };
  const num = x => (x >= 10 ? Math.round(x) : x.toFixed(1)) + '×', span = m => m < 0 ? 'Much the same all year' : M3[m] + ' to ' + M3[(m + 2) % 12];
  const where2 = p => p.name.includes(p.country) ? '' : p.country;
  const side = d => d < 0 ? 'All sides' : 'The ' + DIR[d];
  const years = d => d < 11 / 12 ? Math.round(d * 12) + ' months' : d.toFixed(1).replace('.0', '') + (d.toFixed(1) === '1.0' ? ' year' : ' years');

  // ---------- screens ----------
  // One screen at a time, each with its own address (#map, #tests). A click swaps the screen; Back returns to where you were.
  const bar = $('.top nav'), left = {}; let here = 'globe';
  const known = n => { const e = n && document.getElementById(n); return e && e.matches('main > .screen') ? n : ''; }, asked = () => decodeURIComponent(location.hash.slice(1)), real = n => known(n) || (n && (known('coasts') || known('best'))) || 'globe';   // a locked screen leads to the password
  function show(n, y = 0) {
    here = n = real(n);
    $$('main > .screen').forEach(s => s.classList.toggle('on', s.id === n)); document.body.dataset.at = n; let name = '';
    $$('a', bar).forEach(a => { if (a.hash !== '#' + n) return a.removeAttribute('aria-current'); a.setAttribute('aria-current', 'page'); name = a.textContent; bar.scrollLeft = a.offsetLeft - bar.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2; });
    document.title = n === 'globe' ? 'Ambergris Finder' : name + ' | Ambergris Finder'; scrollTo({ top: y, behavior: 'instant' }); dispatchEvent(new CustomEvent('screen', { detail: n }));
  }
  function go(n) {
    if (n !== here) history.pushState(null, '', n === 'globe' ? location.pathname + location.search : '#' + n); left[n] = 0; show(n);
    const head = $('h1,h2', document.getElementById(here)); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
  }
  history.scrollRestoration = 'manual'; addEventListener('scroll', () => { left[here] = scrollY; }, { passive: true });
  addEventListener('popstate', () => { const n = real(asked()); show(n, left[n] || 0); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(a.hash.slice(1)); });

  // ---------- night mode ----------
  // Follows the device until the button is pressed. The choice is kept on this device, and let go when it matches the device again.
  const root = document.documentElement, night = $('#night'), device = matchMedia('(prefers-color-scheme:dark)'), dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : device.matches;
  const lamp = () => { night.setAttribute('aria-pressed', dark()); $$('meta[name=theme-color]').forEach(m => { m.content = dark() ? '#0d1e20' : '#ffffff'; }); }, save = v => { try { v ? localStorage.setItem('atlas-theme', v) : localStorage.removeItem('atlas-theme'); } catch {} };
  try { const v = localStorage.getItem('atlas-theme'); if (v) root.dataset.theme = v; } catch {}
  night.addEventListener('click', () => { const v = dark() ? 'light' : 'dark', same = !PLAIN && (v === 'dark') === device.matches; if (same) delete root.dataset.theme; else root.dataset.theme = v; save(same ? '' : v); });
  new MutationObserver(lamp).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); device.addEventListener('change', lamp); lamp();

  const themed = []; new MutationObserver(() => themed.forEach(f => f())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => themed.forEach(f => f()));

  // small chart sheet for one coast
  function mini(m, label) {
    const g = s('svg', { class: 'mini', viewBox: `0 0 ${m.w} ${m.h}`, role: 'img', 'aria-label': label }, s('path', { d: m.land, style: 'fill:var(--land)' }));
    for (const [b, d] of m.coast) g.append(s('path', { d, fill: 'none', stroke: BIN[b], 'stroke-width': m.sw || 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    if (m.arrow) { const [x, y, a] = m.arrow; g.append(s('g', { transform: `translate(${x} ${y}) rotate(${a})` }, s('path', { d: 'M0 30V-22M-11 -10L0 -23L11 -10', fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))); }
    for (const [t, x, y, side] of m.pts) g.append(s('circle', { cx: x, cy: y, r: 4, fill: '#fff', stroke: '#0c2b2e', 'stroke-width': 1.6 }), s('text', { x: x + (side < 0 ? -8 : 8), y: y + 5, 'text-anchor': side < 0 ? 'end' : 'start', style: 'font:600 14.5px "Libre Franklin",sans-serif;paint-order:stroke;stroke-width:3.5px;stroke-linejoin:round;stroke:#0c4a50;fill:#fff' }, t));
    if (m.km) g.append(s('path', { d: `M12 ${m.h - 12}h${m.km[1]}`, stroke: '#fff', 'stroke-width': 3 }), s('text', { x: 12, y: m.h - 19, style: 'font:500 13.5px "Libre Franklin",sans-serif;fill:#fff;paint-order:stroke;stroke:#0c4a50;stroke-width:3px' }, m.km[0] + ' km'));
    return g;
  }
  const facts = rows => h('dl', { class: 'facts' }, rows.filter(r => r[1]).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]));
  const keep = k => h('span', { class: 'keep ' + KEEP[k][1] }, KEEP[k][0]);
  let atlas, goMap;

  function card(p, maps) {
    return h('article', { class: 'card' }, h('div', { class: 'cardtop' }, mini(maps[p.id], 'Map of ' + p.name + ', coast coloured by how much ambergris lands'), h('div', {}, h('h3', {}, p.name), h('div', { class: 'c' }, p.country), h('div', { class: 'big' }, h('b', {}, num(p.x)), h('span', {}, 'an average shore, on the best 10 km of beach')))), h('p', {}, p.why),
      facts([['Where to walk', p.walk], ['Beach in reach', (p.beach >= 100 ? 'About ' : '') + p.beach + ' km'], ['Could be', num(p.v[0]) + ' to ' + num(p.v[1]) + ', depending on the version of the model'], ['Best months', span(p.m0)], ['Washes in from', side(p.from)], ['Time at sea', 'Half land within ' + years(p.age)], ['Can you keep it?', [keep(p.keep), ' ' + (p.keepnote || '')]], ['Take care', p.care]]),
      h('button', { class: 'btn', on: () => goMap(p.at[0], p.at[1], p.z || 8) }, 'Open on the map'));
  }
  function picker(box, list, maps) {
    const wide = matchMedia('(min-width:900px)'), aside = $('.side', box), mx = Math.max(...list.map(p => p.x)); let at = -1, open;
    const rows = list.map((p, i) => h('button', { 'aria-expanded': 'false', on: () => pick(i) }, h('span', { class: 'n' }, (i + 1) + '. ' + p.name + ' ', h('i', {}, where2(p))), h('span', { class: 'b' }, h('u', { style: `width:${p.x / mx * 78}%` }), h('b', {}, num(p.x)))));
    function pick(i, quiet) {
      const y = rows[i].getBoundingClientRect().top, shut = !quiet && !wide.matches && i === at; open?.remove(); rows.forEach(r => r.setAttribute('aria-expanded', 'false')); at = shut ? -1 : i;
      if (!shut) { open = card(list[i], maps); wide.matches ? aside.replaceChildren(open) : rows[i].after(open); rows[i].setAttribute('aria-expanded', 'true'); }
      if (!quiet) scrollBy({ top: rows[i].getBoundingClientRect().top - y, behavior: 'instant' });       // the row you tapped stays under your finger
    }
    $('.rank', box).append(...rows.map(r => h('li', {}, r))); if (wide.matches) pick(0, true);
    wide.addEventListener('change', () => { if (wide.matches || at >= 0) pick(Math.max(0, at), true); });
  }

  function strip(m) { return h('div', { class: 'strip' }, m.map((v, i) => { const r = v * 12 / 100, k = Math.max(0, Math.min(1, (r - .55) / 1.25)); return h('span', { class: i === NOW ? 'now' : null, title: MON[i] + ': ' + v.toFixed(0) + '% of the year’s landings', style: `background:color-mix(in oklab,#ffe7d6,#c62f08 ${Math.round(k * 100)}%);color:${k > .55 ? '#fff' : '#3a1500'}` }, M3[i][0]); })); }

  // the chart of landings against watchers
  function scatter(box, S) {
    const g = s('svg', { role: 'img', 'aria-label': 'Each dot is a coast. Up means more ambergris lands there. Left means fewer people are around to find it.' }); box.append(g);
    const draw = () => {
      const W = box.clientWidth; if (!W) return; const H = W < 600 ? 430 : 480, L = 40, R = 14, T = 30, B = 46, X = e => L + (W - L - R) * e / 100, lg = Math.log2, Y = v => T + (H - T - B) * (1 - (lg(Math.max(.5, Math.min(S.top, v))) + 1) / (lg(S.top) + 1)); g.replaceChildren(); g.setAttribute('viewBox', `0 0 ${W} ${H}`); g.style.height = H + 'px';
      for (const v of [1, 2, 4, 8, 16].filter(v => v <= S.top)) g.append(s('path', { d: `M${L} ${Y(v)}H${W - R}`, stroke: '#fff', 'stroke-opacity': v === 1 ? .8 : .25, 'stroke-width': 1 }), s('text', { x: L - 8, y: Y(v) + 5, 'text-anchor': 'end' }, v + '×'));
      g.append(s('text', { x: L - 8, y: Y(.5) + 5, 'text-anchor': 'end' }, '½×'));
      g.append(s('text', { x: L, y: H - 10 }, 'Hardly anyone about'), s('text', { x: W - R, y: H - 10, 'text-anchor': 'end' }, 'Busy, well watched'), s('text', { x: L, y: 14 }, 'Lands, against the world average'));
      for (const p of S.dots) g.append(s('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3, fill: '#fff', 'fill-opacity': .34 }));
      const used = [], names = [];
      for (const [list, c] of [[S.best, '#ff5a1f'], [S.quiet, '#ffd23f']]) for (const p of list) { const x = X(p.e), y = Y(p.sx); g.append(s('circle', { cx: x, cy: y, r: 7, fill: c, stroke: '#0c2b2e', 'stroke-width': 1.6 })); used.push([x - 9, y - 9, x + 9, y + 9]); names.push([p.short, x, y, c]); }
      names.sort((a, b) => (a[3] === '#ffd23f' ? 0 : 1) - (b[3] === '#ffd23f' ? 0 : 1));
      for (const [t, x, y] of names) { const w = t.length * 7.3; for (const [a, dx, dy] of [['start', 12, 5], ['end', -12, 5], ['start', 6, -13], ['end', -6, -13], ['start', 6, 23], ['end', -6, 23]]) { const l = a === 'start' ? x + dx : x + dx - w, r = [l - 2, y + dy - 13, l + w + 2, y + dy + 4]; if (l < L - 30 || l + w > W || r[1] < 16 || used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue; used.push(r); g.append(s('text', { x: x + dx, y: y + dy, 'text-anchor': a, class: 'b' }, t)); break; } }
    };
    new ResizeObserver(() => requestAnimationFrame(draw)).observe(box);
  }

  const decode = t => t.rows.map(r => { const p = [], q = t.q; let x = r[1], y = r[2]; p.push(x / q, y / q); for (let i = 3; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; let a = x / q; a = ((a + 540) % 360 + 360) % 360 - 180; p.push(a, y / q); } return { p, end: r[0] }; });

  function start(site, m, read) {
    picker($('#best'), site.best, m); picker($('#quiet'), site.quiet, m); scatter($('#eyes'), { top: site.top, dots: site.dots, best: site.best, quiet: site.quiet });
    $('#nowm').textContent = MON[NOW]; const good = [...site.best, ...site.quiet].filter(p => p.m0 >= 0 && [0, 1, 2].some(k => (p.m0 + k) % 12 === NOW)).map(p => p.short); $('#nowlist').textContent = good.length ? good.slice(0, -1).join(', ') + (good.length > 1 ? ' and ' : '') + good.at(-1) : 'none of these coasts';
    $('#months').append(...[...site.best, ...site.quiet, ...site.home.list.filter(p => !site.quiet.some(q => q.short === p.short)).slice(0, 2)].map(p => h('div', { class: 'mrow' }, h('b', {}, p.name + (where2(p) ? ', ' + where2(p) : '')), strip(p.m))));
    $('#homemap').append(mini(site.home.map, 'Map of Britain and Ireland, coast coloured by how much ambergris lands')); $('#homelist').append(...site.home.list.map(p => h('li', {}, h('button', { on: () => goMap(p.at[0], p.at[1], 8.6) }, h('div', {}, h('b', {}, p.name), h('br'), h('span', {}, p.note)), h('em', {}, num(p.x))))));
    lazyMap(site, read);
  }

  // runs the globe and its four steps; returns a way to end it
  function globe(site, land, t0, extra) {
    const cv = $('#ball'), said = $('#said'), first = said.textContent, end = new AbortController(), signal = end.signal;
    const geo = { type: 'MultiPolygon', coordinates: land.rings.map(r => { const o = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([x / land.q, y / land.q]); } if (o[0][0] !== o.at(-1)[0] || o[0][1] !== o.at(-1)[1]) o.push(o[0]); return [o]; }) };
    const T = decode(t0), D = { step: t0.step, tracks: T, crowd: T.map((_, i) => i).slice(1), whales: site.whales, hot: site.hot, finds: site.finds.map(f => [f[0], f[1], Math.min(1.9, .85 + .12 * (f[3] || 1))]), quiet: site.quiet.map(p => [p.lo, p.la]), land: geo };
    const say = t => { said.textContent = t; }, where = e => site.where[e - 1];
    let more; const top = () => more ||= extra().then(t => { T.push(...decode(t)); }).catch(e => console.error(e));
    const g = makeGlobe(cv, D, {
      ready: top, signal, crowd: innerWidth < 700 ? 340 : 560, fill: innerWidth < 900 ? .46 : .47, secs: 7,
      onDrop(set, over, y, none) {
        if (!set) { say(none ? 'No journeys start near there. Try warmer or deeper water.' : 'That is land. Tap the sea to drop some lumps.'); return; }
        const ash = set.filter(l => l.done && l.end), n = {}; ash.forEach(l => { const c = where(l.end); n[c] = (n[c] || 0) + 1; }); const list = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([c, k]) => c + ' ' + k).join(', ');
        say(over ? (ash.length ? `${ash.length} of ${set.length} came ashore: ${list}.` : `All ${set.length} were still at sea after six years, or had broken up.`) + ' Tap again to try elsewhere.' : `${set.length} lumps, ${y < 1 ? Math.round(y * 12) + ' months' : y.toFixed(1) + ' years'} at sea. ${ash.length} ashore${list ? ': ' + list : ''}`);
      },
      onOne(t, f) { const yy = f * (t.p.length / 2 - 1) * D.step / 365.25; say(f < 1 ? `${yy.toFixed(1)} years at sea` : site.one.end); }
    });
    const tint = () => g.tokens(), fit = new ResizeObserver(() => g.size()), eye = new IntersectionObserver(e => g.run(e[0].isIntersecting)); themed.push(tint); fit.observe(cv); eye.observe(cv);
    const later = setTimeout(top, 6000); cv.addEventListener('pointerdown', top, { passive: true });
    // the story: each step of the words sets what the globe shows
    const steps = $$('.steps li'), wide = matchMedia('(min-width:900px)'); let cur;
    const set = li => { if (!li) { g.mode('live'); g.look(-30, 34); g.spin(true); say(first); return; } const d = li.dataset; if (d.mode === 'one') { say(''); g.follow(0); return; } g.clear(); g.mode(d.mode); say(d.say || first); const [a, b] = d.look.split(',').map(Number); g.look(a, b); g.spin(d.mode !== 'quiet'); };
    const pick = () => { if (here !== 'globe') return; const y = innerHeight * (wide.matches ? .55 : .78); let li = null; for (const s of steps) if (s.getBoundingClientRect().top < y) li = s; if (li !== cur) { cur = li; set(li); } };
    addEventListener('scroll', () => requestAnimationFrame(pick), { passive: true, signal }); addEventListener('screen', pick, { signal }); set(null); pick();
    return () => { end.abort(); clearTimeout(later); fit.disconnect(); eye.disconnect(); g.run(false); themed.splice(themed.indexOf(tint), 1); };
  }

  function lazyMap(site, read) {
    const wrap = $('#mapwrap'); let ready; goMap = async (lo, la, z) => { go('map'); await open(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); atlas.fly(lo, la, z); atlas.choose(lo, la); };
    const open = () => ready ||= (async () => {
      const [land, dots] = await Promise.all([get('data/land50.json'), read('coasts')]);
      atlas = makeMap(wrap, { land, dots, has: new Set(site.tiles), tile: k => read('tiles/' + k), best: site.best, quiet: site.quiet, finds: site.finds.map(f => ({ lo: f[0], la: f[1], n: f[3] || 1 })) }, { onPick: spot, full: true }); themed.push(() => atlas.tokens());
    })();
    addEventListener('screen', e => { if (e.detail === 'map') open(); }); setTimeout(open, 1500);
    const box = $('#spot'), key = $('#mapkey > div').parentNode;
    function spot(r) {
      box.hidden = !r; key.hidden = !!r; if (!r) return; const top = 100 - r.p; box.replaceChildren(h('button', { class: 'x', 'aria-label': 'Close', on: () => { box.hidden = true; key.hidden = false; atlas.clear(); } }, '×'), h('h3', {}, r.n || 'Unnamed coast'), h('div', { class: 'c small' }, r.c || ''),
        h('div', { class: 'big' }, h('b', {}, num(r.x / 10)), h('span', {}, 'the world average, for each km of shore')),
        h('p', {}, (r.p >= 50 ? `Top ${top < 1 ? 1 : Math.round(top)}% of the world’s coast` : `Below ${Math.round(100 - r.p)}% of the world’s coast`) + (r.a !== r.z ? `. Other versions of the model put it anywhere from the top ${Math.max(1, 100 - r.z)}% to the top ${Math.max(1, 100 - r.a)}%.` : '.')),
        facts([['On a day’s walk', r.w ? num(r.w / 10) + ', on the best 10 km of beach within 40 km' : null], ['Best months', span(r.m)], ['Washes in from', side(r.f)], ['Time at sea', r.d ? 'Half land within ' + years(r.d / 10) : null], ['Beach here', r.s >= 1 ? `About ${Math.round(r.s)} km${r.b && r.b.length ? ': ' + r.b.slice(0, 4).map(b => b[0]).join(', ') : ''}` : 'Little or no mapped beach'], ['People about', r.e < 20 ? 'Hardly any' : r.e < 45 ? 'Few' : r.e < 75 ? 'Some' : 'Plenty'], ['Can you keep it?', keep(r.k)]]));
    }
    const chips = $$('#views button'); chips.forEach(b => b.addEventListener('click', async () => { await open(); chips.forEach(c => c.setAttribute('aria-pressed', c === b)); atlas.view(b.dataset.v); $$('#mapkey > div').forEach(k => k.hidden = k.dataset.v !== b.dataset.v); }));
    $('#zin').addEventListener('click', () => open().then(() => atlas.zoom(1))); $('#zout').addEventListener('click', () => open().then(() => atlas.zoom(-1)));
    // place search: one small file per first letter
    const inp = $('#q'), out = $('#hits'), books = {}, flat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bst\.? /g, 'saint ').replace(/\b([dl])['’]/g, '$1 ').replace(/[’'`‘ʻʼ]/g, '').trim(); let turn = 0;
    const GEN = new Set('playa praia praias plage plages spiaggia plaja pantai pulau isla islas islote ilha ilhas ile iles isle isles island islands nosy the beach bahia baie punta cala caleta strand strande de del della di da do das dos du des la el le les los las l d of nisi nisida insel teluk tanjung ko koh gili jazirat ras'.split(' ')), core = t => { const w = t.split(/\s+/); let i = 0; while (i < w.length - 1 && GEN.has(w[i])) i++; return w.slice(i).join(' '); };
    const close = () => { out.replaceChildren(); out.hidden = true; }; inp.addEventListener('input', async () => {
      const q = flat(inp.value), k = core(q), my = ++turn; if (q.length < 2) return close(); const f = /[a-z]/.test(k[0]) ? k[0] : '0'; const book = await (books[f] ||= read('places/' + f).catch(() => [])); if (my !== turn) return;
      const hits = []; for (const r of book) { const n = r[6] ||= flat(r[0]); if (n.startsWith(q) || (r[7] ||= core(n)).startsWith(k)) hits.push(r); if (hits.length > 600) break; } const rate = r => (r[6] === q ? 200 : (r[7] ||= core(r[6])) === k ? 100 : 0) + r[5] + (/^(United Kingdom|Ireland|Scotland|England|Wales)$/.test(r[2]) ? 9 : 0); hits.sort((a, b) => rate(b) - rate(a));
      out.hidden = false; out.replaceChildren(...(hits.length ? hits.slice(0, 8).map(r => h('li', {}, h('button', { type: 'button', on: () => { inp.value = r[0]; close(); inp.blur(); open().then(() => { atlas.fly(r[3], r[4], 8.4); atlas.choose(r[3], r[4]); }); } }, r[0] + ' ', h('small', {}, r[1] + (r[2] ? ', ' + r[2] : ''))))) : [h('li', { class: 'none' }, 'No seaside place by that name. Try a nearby town.')]));
    }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('button', out); b && b.click(); e.preventDefault(); } if (e.key === 'Escape') close(); }); document.addEventListener('click', e => { if (!e.target.closest('.find')) close(); });
    $$('[data-go]').forEach(b => b.addEventListener('click', () => goMap(...b.dataset.go.split(',').map(Number))));
  }

  // ---------- the lock ----------
  // Each sealed file is gzip inside AES-GCM under one random key. The password, stretched, opens only that key.
  // To change the password, set a new one on the private "Ambergris Finder password" page and put the record it saves in locked/key.json.
  const un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), bytes = t => new TextEncoder().encode(t), GCM = 'AES-GCM';
  async function keyFor(pw) {
    const L = await get('locked/key.json'), base = await crypto.subtle.importKey('raw', bytes(pw.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
    const outer = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: un64(L.salt), iterations: L.it, hash: 'SHA-256' }, base, { name: GCM, length: 256 }, false, ['decrypt']);
    const raw = await crypto.subtle.decrypt({ name: GCM, iv: un64(L.iv) }, outer, un64(L.key)).catch(() => { throw Error('password'); });
    return crypto.subtle.importKey('raw', raw, GCM, false, ['decrypt']);
  }
  async function unseal(key, name) {
    const r = await fetch(`locked/${name}.bin?v=${V}`); if (!r.ok) throw Error(name); const b = new Uint8Array(await r.arrayBuffer());
    const plain = await crypto.subtle.decrypt({ name: GCM, iv: b.subarray(0, 12), additionalData: bytes(name) }, key, b.subarray(12));
    return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }
  // "Keep it open on this device": the browser holds a key it will not show to anyone, this page included
  const pocket = fn => new Promise((ok, no) => { const r = indexedDB.open('ambergris-atlas', 1); r.onupgradeneeded = () => r.result.createObjectStore('key'); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, t = d.transaction('key', 'readwrite'), q = fn(t.objectStore('key')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onabort = t.onerror = () => { d.close(); no(t.error); }; }; });
  const flag = v => { try { v ? localStorage.setItem('atlas', 1) : localStorage.removeItem('atlas'); } catch {} }, shown = () => document.documentElement.classList.remove('opening');
  let stop = () => {};

  async function openAll(key) {
    const a = await unseal(key, 'atlas'), read = n => a.files[n] ? unseal(key, a.files[n]) : Promise.reject(Error(n)), [land, t0] = await Promise.all([get('data/land110.json'), read('tracks0')]);
    stop(); $('main').innerHTML = a.main; $('.top nav').innerHTML = a.nav;
    stop = globe(a.site, land, t0, () => read('tracks1')); start(a.site, a.maps, read);
    const shut = $('#shut'); pocket(d => d.get('atlas')).then(k => { shut.hidden = !k; }).catch(() => {}); shut.addEventListener('click', async () => { flag(); await pocket(d => d.delete('atlas')).catch(() => {}); location.replace(location.pathname); });
  }
  async function openStory() {
    shown(); const [d, land] = await Promise.all([get('data/globe.json'), get('data/land110.json')]);
    stop = globe({ ...d, hot: [], quiet: [] }, land, d.tracks, () => get('data/more.json'));
  }
  function door() {
    const form = $('#key'), pw = $('#pw'), see = $('#see'), btn = $('#go'), oops = $('#oops'), label = btn.textContent;
    see.addEventListener('click', () => { const v = pw.type === 'password'; pw.type = v ? 'text' : 'password'; see.textContent = v ? 'Hide' : 'Show'; see.setAttribute('aria-pressed', v); });
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (btn.disabled) return; oops.textContent = ''; if (!pw.value.trim()) return pw.focus();
      if (!window.DecompressionStream || !crypto.subtle) { oops.textContent = 'This browser is too old to open the coasts. Update it and try again.'; return; }
      btn.disabled = true; btn.textContent = 'Opening';
      try {
        const key = await keyFor(pw.value), stay = $('#stay').checked; if (stay) await pocket(d => d.put(key, 'atlas')).then(() => flag(1)).catch(x => console.error(x));
        await openAll(key); const n = asked() === 'coasts' || !known(asked()) ? 'best' : asked(); history.replaceState(null, '', '#' + n); here = n; go(n);
      } catch (x) { console.error(x); btn.disabled = false; btn.textContent = label; oops.textContent = { password: 'That password does not open it. Check it and try again.', 'locked/key.json': 'No password has been set yet. Try again later.' }[x.message] || 'The coasts did not load. Check your connection and try again.'; if (x.message === 'password') pw.select(); }
    });
  }
  (async () => {
    if (PLAIN) {
      const read = n => get((n.includes('/') ? '' : 'data/') + n + '.json'), [site, maps, land, t0, tiles] = await Promise.all(['site', 'maps', 'land110', 'tracks0', 'tiles'].map(read));
      stop = globe(site, land, t0, () => read('tracks1')); start({ ...site, tiles }, maps, read); show(asked()); return shown();
    }
    let key; try { key = localStorage.getItem('atlas') && await pocket(d => d.get('atlas')); } catch {}
    if (key) try { await openAll(key); show(asked()); shown(); return; } catch (x) { console.error(x); }
    door(); show(asked()); await openStory();
  })().catch(e => { console.error(e); shown(); $('#said').textContent = 'The globe did not load. Reload the page to try again.'; });
}
