/* Wedding Planner: find wedding suppliers near any place, for any culture. Plain JavaScript, no build step.
   To add a country, make another folder like data/gb and point LAND at it. */
{
const LAND = { dir: 'data/gb/', short: 'uk', name: 'the UK', phone: p => p.replace(/^(02\d)(\d{4})(\d{4})$|^(01\d1|011\d|03\d\d|08\d\d)(\d{3})(\d{3,4})$|^(0\d{4})(\d{3})(\d{2,3})$/, (m, ...g) => g.slice(0, 9).filter(Boolean).join(' ')), postcode(q) { const m = q.toUpperCase().replace(/\s+/g, '').match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d)?([A-Z]{0,2})$/); if (!m) return null; const tries = []; const s = m[0]; for (const cut of [3, 2, 1]) if (s.length > cut + 1 && /\d/.test(s[s.length - cut])) tries.push(s.slice(0, -cut) + ' ' + s[s.length - cut], s.slice(0, -cut)); tries.push(s); return tries; } };
const HELP = 'https://karimsingleorigin.com/';                    /* where a supplier can ask for a change */
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wedding.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wedding.' + k, JSON.stringify(v)); } catch {} } };
const figure = new Intl.NumberFormat('en-GB'), num = n => figure.format(n), and = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), wide = matchMedia('(min-width:900px)');
const icon = (d, box = 20) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true"><path d="${d}"/></svg>`;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"><path d="M12 20.5S3.500 15.600 3.500 9.400A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.400C20.500 15.600 12 20.500 12 20.500Z"/></svg>';
const CROSS = `<button type="button" class="shut" aria-label="Close">${icon('m5 5 10 10m0-10L5 15')}</button>`, TICK = icon('m4 10.500 4 4 8-9');
/* how each trade is spoken of: one, many, and whether they come to you */
const SAY = { venues: ['venue', 'venues'], food: ['caterer', 'food and drink suppliers', 1], photo: ['photographer', 'photographers and filmmakers', 1], decor: ['decor supplier', 'florists and decorators', 1], outfits: ['outfit shop', 'outfit shops and tailors'], jewellery: ['jeweller', 'jewellers'], beauty: ['hair, makeup or henna artist', 'hair, makeup and henna artists', 1], music: ['act', 'musicians, DJs and entertainers', 1], cakes: ['cake or sweet maker', 'cake and sweet makers'], cars: ['car or carriage hire', 'car and carriage hires', 1], planners: ['planner', 'planners', 1], ceremony: ['celebrant or place of worship', 'celebrants and places of worship', 1], invites: ['stationer', 'stationers', 1], extras: ['hire company', 'hire companies', 1] };
const FACTS = { halal: 'Halal food', kosher: 'Kosher food', veg: 'Vegetarian or vegan', jain: 'Jain food', outside: 'Outside caterers welcome', dry: 'Alcohol free', separate: 'Separate areas for men and women', female: 'Female team', prayer: 'Prayer space', fire: 'Fire ceremony allowed', parking: 'Parking', civil: 'Civil ceremonies', travels: 'Travels across the UK', live: 'Live cooking', rooms: 'Rooms to stay in', exclusive: 'Exclusive use', outdoor: 'Outdoor ceremonies', dogs: 'Dogs welcome', access: 'Step-free or accessible', film: 'Drone filming', lic: 'Approved for civil weddings', reg: 'Registered for marriages' };
const ASK = { venues: ['lic', 'outside', 'halal', 'kosher', 'rooms', 'exclusive', 'outdoor', 'separate', 'prayer', 'fire', 'dry', 'dogs', 'access', 'parking'], food: ['halal', 'kosher', 'veg', 'jain', 'live', 'travels'], cakes: ['halal', 'veg'], photo: ['female', 'film', 'travels'], beauty: ['female', 'travels'], music: ['female', 'travels'], outfits: ['female'], ceremony: ['reg', 'travels'] };

let X, la, lo, off, n = 0, D = {}, map, byRank, mercs, places, codes, names, cult, cultWait, strength = null, wordSet = null, lit, nearBy = null;
const S = { place: null, cat: '', kind: -1, cul: '', word: '', facts: new Set(), guests: 0, priced: false, cheap: false, most: null, shown: 24, fold: false };
const plain = () => { S.kind = -1; S.facts.clear(); S.guests = 0; S.priced = S.cheap = false; S.most = null; };                  /* no filters */
let mine = store.get('plan', []);                                 /* [{id, i, c}] */
const CAT = {}, bit = {};

/* ---------- loading ---------- */
const V = document.documentElement.dataset.v, pull = async p => { const r = await fetch(LAND.dir + p + (V ? '?v=' + V : '')); if (!r.ok) throw Error(p); return r.json(); };
const undo = a => { let s = 0; return a.map(v => s += v); };
const parts = new Map(); let best;                                /* details come in files by area; the few hundred suppliers seen first have one of their own */
const detail = async i => { const b = await (best ??= pull('best.json').catch(() => ({}))); if (b[i]) return b[i]; const j = Math.floor(i / X.per); if (!parts.has(j)) parts.set(j, pull(`s/${j}.json`).catch(e => { parts.delete(j); throw e; })); return (await parts.get(j))[i % X.per]; };
const needPlaces = () => needPlaces.w ??= Promise.all([pull('places.json'), pull('postcodes.json')]).then(([a, b]) => { places = a.map(p => [...p, slug(p[0])]); codes = new Map(b.map(c => [c[0], c])); });
const needNames = () => needNames.w ??= pull('names.json').then(o => { names = o.n; needNames.id = i => o.i[i] ?? slug(names[i]); });
const needWorship = () => needWorship.w ??= Promise.all([pull('worship.json'), needCultures()]).then(([w]) => {      /* places of worship join the end of the list */
  const N = w.at + w.n, long = (T, a) => { const b = new T(N); b.set(a); return b; }, put = (k, v, gap) => { const a = X[k]; while (a.length < w.at) a.push(gap); for (const x of v) a.push(x); };
  la = long(Float64Array, la); lo = long(Float64Array, lo); off = long(Uint8Array, off); undo(w.la).forEach((v, i) => la[w.at + i] = v / 1e4); undo(w.lo).forEach((v, i) => lo[w.at + i] = v / 1e4); for (let i = n; i < w.at; i++) off[i] = 1;
  put('m', w.k.map(() => 1 << CAT.ceremony), 0); put('k', w.k, 0); put('s', w.s, 0); put('fa', w.fa, 0); put('g', w.k.map(() => 0), 0); put('pr', w.k.map(() => 0), 0); put('pu', w.k.map(() => 0), 0); put('f', w.k.map(() => 8 | 32), 4);
  for (const [k, [i, s]] of Object.entries(w.cu)) { const c = cult.get(k); if (c) { c.i.push(...undo(i).map(v => v + w.at)); c.s += s; } } n = N; Object.assign(D, { la, lo, off }); rank(); map?.grow(); worshipIds = w;
});
let worshipIds; const rank = () => { byRank = Array.from({ length: n }, (_, i) => i).filter(i => !(X.f[i] & 4) || X.m[i]).sort((a, b) => worth(b) - worth(a)); }, worth = i => X.s[i] + (X.f[i] & 1) * 6 + (X.f[i] >> 4 & 1) * 6;
const needCultures = () => cultWait ??= pull('cultures.json').then(a => { cult = new Map(a.map(c => { c.i = undo(c.i); return [c.id, c]; })); });
/* photos: on the website many are packed in one file and each is fetched by its place in it. In the private preview they are a hundred to a picture */
const cut = new Map(), asked = new Map(), board = document.createElement('canvas'); let busy = 0;
async function photo(i) {
  if (!(X.f[i] & 1)) return ''; const o = await detail(i); if (!o.p) return ''; if (cut.has(o.p)) return cut.get(o.p); if (X.photos === 'packs') { const u = slice(...o.p.split('.').map(Number)); cut.set(o.p, u); u.catch(() => cut.delete(o.p)); return u; }
  const [b, k] = o.p.split('.').map(Number), u = new Promise((ok, no) => { asked.set(b, [...(asked.get(b) || []), [k, ok, no]]); }); cut.set(o.p, u); u.catch(() => cut.delete(o.p)); setTimeout(cutter, 30); return u;
}
async function slice(pack, at, size, again) {
  const r = await fetch(`${LAND.dir}p/${pack}.bin`, { headers: { Range: `bytes=${at}-${at + size - 1}` }, ...(again && { cache: 'reload' }) }); if (!r.ok) throw Error('photo'); let b = await r.blob(); if (r.status === 200 && b.size > size) b = b.slice(at, at + size);
  if (b.size !== size) { if (again) throw Error('photo'); return slice(pack, at, size, true); } return URL.createObjectURL(new Blob([b], { type: 'image/' + X.ext }));
}
function cutter() {                                              /* two big pictures at a time, and let go of each one as soon as its photos are out: phones are short of memory */
  while (busy < 2 && asked.size) {
    const [b, list] = asked.entries().next().value, [w, h] = X.size, im = new Image(), done = () => { im.onload = im.onerror = null; im.src = ''; busy--; cutter(); }; asked.delete(b); busy++;
    im.onload = async () => { for (const [k, ok] of list) await new Promise(r => { board.width = w; board.height = h; board.getContext('2d').drawImage(im, k % 10 * w, Math.floor(k / 10) * h, w, h, 0, 0, w, h); board.toBlob(z => { ok(URL.createObjectURL(z)); r(); }, 'image/jpeg', .88); }); done(); };
    im.onerror = () => { list.forEach(([, , no]) => no(Error('photo'))); done(); }; im.src = `${LAND.dir}p/${b}.${X.ext}`;
  }
}
const fill = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { fill.unobserve(e.target); show(e.target); } }, { rootMargin: '500px' });
const gone = im => (im.closest('.pic') || im).remove(), show = im => { im.onerror = () => gone(im); photo(+im.dataset.i).then(u => { if (u) { here.set(im.dataset.i, u); im.src = u; } else gone(im); }).catch(() => gone(im)); }, here = new Map();
const lazy = el => $$('img[data-i]:not([src])', el).forEach(im => { const u = here.get(im.dataset.i); if (!u) return fill.observe(im); im.style.animation = 'none'; im.decoding = 'sync'; im.src = u; });
const put = (box, h) => { if (box.now === h) return false; box.now = h; box.innerHTML = h; lazy(box); return true; };      /* a list that comes out the same is left alone, and photos already here do not fade in again */

/* ---------- places ---------- */
const asPlace = p => ({ n: p[0], a: p[1], la: p[2], lo: p[3], k: p[4], w: p[5], slug: p[6] });
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371; };
const miles = d => { const m = d / 1.609; return m < 1 ? 'under a mile' : m < 1.5 ? '1 mile' : `${Math.round(m)} miles`; };
function lookup(q) {
  q = q.trim(); if (!q || !places) return [];
  const pc = LAND.postcode(q); if (pc) for (const k of pc) { const c = codes.get(k); if (c) return [{ n: k, a: '', la: c[1], lo: c[2], k: 4, w: 9000, slug: slug(k) }]; }
  const s = slug(q), out = []; if (!s) return [];
  for (const p of places) if (p[6].startsWith(s) || (s.length > 3 && p[6].includes('-' + s))) { out.push(p); if (out.length > 60) break; }
  return out.sort((a, b) => (b[6] === s) * 1e7 + b[5] - (a[6] === s) * 1e7 - a[5]).slice(0, 5).map(asPlace);
}
function byName(q) {
  const s = slug(q); if (s.length < 3 || !names) return []; const w = s.split('-'), out = [];
  for (const i of byRank) { const k = names[i].toLowerCase(); if (k.includes(w[0]) || slug(k).includes(w[0])) { const t = slug(names[i]); if (w.every(x => t.includes(x))) { out.push([t === s ? 0 : t.startsWith(s) ? 1 : 2, i]); if (out.length > 40) break; } } }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]);
}
const zoomFor = p => (p.k >= 5 ? (p.w > 900000 ? 9.6 : p.w > 200000 ? 10.2 : 10.5) : p.a ? 10.7 : 11) + (wide.matches ? .5 : 0);

/* ---------- prices, as each supplier's own website gives them ---------- */
const UNIT = ['', ' a head', ' an hour', ' a day', ' each', ' a night'], pounds = v => '£' + (v >= 100 || v % 1 === 0 ? num(Math.round(v)) : v.toFixed(2));
const cost = ([a, b, u, f]) => (f & 4 ? 'Under ' : f & 1 || (!b && f & 8) ? 'From ' : '') + pounds(a) + (b && !(f & 5) ? ' to ' + pounds(b) : '') + UNIT[u] + (f & 2 ? ' + VAT' : '');
const priced = i => X.pr?.[i] > 0, shows = i => X.f[i] >> 7 & 1, usual = (o, i) => { const [a, b, u, m] = o.ty, many = kindOf(i); return `Similar suppliers ${m ? `within ${m} miles` : 'around the UK'} that show their prices mostly start at ${pounds(a)}${a === b ? '' : ' to ' + pounds(b)}${UNIT[u]}.`; };

/* ---------- what matches ---------- */
function culture() {                                             /* how strongly each supplier serves the chosen culture, 0 to 3 */
  strength = wordSet = nearBy = null; if (!S.cul || !cult) return;
  const c = cult.get(S.cul); if (!c) return; strength = new Uint8Array(n); c.i.forEach((i, j) => strength[i] = +c.s[j]);
  if (S.word && c.w?.[S.word]) { wordSet = new Uint8Array(n); undo(c.w[S.word]).forEach(i => wordSet[i] = 1); }
  if (c.near && !S.word) { nearBy = new Uint8Array(n); for (const k of c.near) cult.get(k)?.i.forEach(i => { if (!strength[i]) nearBy[i] = 1; }); }
}
function trade(i) {                                              /* fits the trade, the kind and the filters, whatever the culture */
  if (X.f[i] & 32 && S.cat !== 'ceremony') return false;
  if (S.cat && !(X.m[i] >> CAT[S.cat] & 1)) return false; if (S.kind >= 0 && X.k[i] !== S.kind) return false;
  if (S.guests && X.g[i] < S.guests) return false; if (S.priced && !shows(i)) return false; if (S.most && !(priced(i) && X.pu[i] === S.most[0] && X.pr[i] <= S.most[1])) return false; if (S.mask && (X.fa[i] & S.mask) !== S.mask) return false; return true;
}
function light() {
  S.mask = [...S.facts].reduce((m, f) => m | 1 << bit[f], 0); culture(); lit = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (trade(i)) lit[i] = strength ? (wordSet ? wordSet[i] && 255 : strength[i] ? 255 : nearBy?.[i] ? 70 : 0) : 90 + X.s[i] * 1.65;
  map?.light(lit);
}

/* ---------- the list ---------- */
const inside = (i, r) => r.all || !off[i] && la[i] > r.s && la[i] < r.n && lo[i] > r.w && lo[i] < r.e;      /* with the whole country in view everyone counts, also those hidden behind the title and those with no town listed */
const rect = () => map ? { ...map.rect(), all: !S.place && !zoomed() } : S.place ? { s: S.place.la - .12, n: S.place.la + .12, w: S.place.lo - .2, e: S.place.lo + .2 } : { s: -90, n: 90, w: -180, e: 180, all: true };
const people = () => S.cul && cult?.get(S.cul)?.n || '';
function pool() {                                                /* three rings: names this culture, serves a near one, everyone else */
  const r = rect(), own = [], near = [], rest = []; for (const i of byRank) if (trade(i) && inside(i, r)) (!strength || (wordSet ? wordSet[i] : strength[i]) ? own : nearBy?.[i] ? near : rest).push(i);
  if (S.cheap) { const u = X.steps?.[S.cat]?.[0]?.[0] ?? 0, at = i => priced(i) ? (X.pu[i] === u ? 0 : 1e7) + X.pr[i] : 1e9; own.sort((a, b) => at(a) - at(b)); } else own.sort((a, b) => (strength ? strength[b] - strength[a] : 0) || (X.f[b] & 1) - (X.f[a] & 1)); near.sort((a, b) => (X.f[b] & 1) - (X.f[a] & 1)); return { own, near, rest, r };
}
const kindOf = i => X.kinds[X.k[i]][1];
const card = (i, o) => { const on = mine.some(m => m.id === o.id); return `<article class="card" data-i="${i}"><a href="#s-${esc(o.id)}">${X.f[i] & 1 ? `<div class="pic"><img alt="" data-i="${i}"></div>` : ''}<h3>${esc(o.n)}</h3><p>${esc(kindOf(i))}${o.t ? ', ' + esc(o.t) : ''}</p>${o.pm ? `<p class="cost">${cost(o.pm)}${o.pn ? `<small>${esc(o.pn)}</small>` : ''}</p>` : X.f[i] & 32 ? '' : '<p>Ask for a price</p>'}${why(i, o)}</a><button type="button" class="heart" data-id="${esc(o.id)}" aria-pressed="${on}" aria-label="Keep ${esc(o.n)} in your plan">${HEART}</button></article>`; };
function why(i, o) {                                             /* one short reason to look closer */
  if (S.cul) { const w = o.wd?.[S.cul]; if (w?.length) return `<p class="say">${esc(w.slice(0, 2).join(', '))}</p>`; if (o.cu?.includes(S.cul)) return o.cap ? `<p>Up to ${num(o.cap)} guests</p>` : ''; const k = cult?.get(S.cul)?.near?.find(k => o.cu?.includes(k)); return k ? `<p>${esc(cult.get(k).n)}</p>` : ''; }
  return o.cap ? `<p>Up to ${num(o.cap)} guests</p>` : '';
}
async function cards(ids) {
  const a = (await Promise.all(ids.map(i => detail(i).then(o => [i, o]).catch(() => null)))).filter(Boolean), pic = a.filter(([i]) => X.f[i] & 1), bare = a.filter(([i]) => !(X.f[i] & 1));
  return (pic.length ? `<div class="cards">${pic.map(x => card(...x)).join('')}</div>` : '') + (bare.length ? `<div class="lines">${bare.map(x => card(...x)).join('')}</div>` : '');
}
const chip = (t, on, data, c) => `<button type="button" class="chip" aria-pressed="${!!on}" ${data}>${t}${c ? ` <i>${num(c)}</i>` : ''}</button>`;
const spot = () => S.place ? `around ${S.place.n}` : zoomed() ? 'on this part of the map' : `in ${LAND.name}`;
const zoomed = () => map && map.level() > 6.6;
const view = v => {                                               /* start or near: on a phone the search box glides between its two places */
  const b = document.body, f = $('#find'), at = () => { const { paddingLeft, paddingRight } = getComputedStyle(f); return [f.getBoundingClientRect().top, { paddingLeft, paddingRight }]; }; if (b.dataset.view === v) return;
  const [y0, p0] = at(); b.dataset.view = v; if (wide.matches) return; bar(); const [y1, p1] = at(); if (Math.abs(y0 - y1) < 4 || b.classList.contains('loading') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  f.animate([{ transform: `translateY(${y0 - y1}px)`, ...p0 }, { transform: 'none', ...p1 }], { duration: 380, easing: 'cubic-bezier(.3,.8,.3,1)' }); if (v === 'start') for (const e of [$('h1'), $('.lead')]) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420 });
};
const home = () => { view(S.cat || S.cul ? 'near' : 'start'); map?.all(); };                          /* back to the whole country. The view changes first, so that the map flies to where it will stay */
let turn = 0;
async function draw(keep) {
  const me = ++turn, box = $('#out'), { own, near, rest } = pool(), C = S.cul && cult?.get(S.cul); let h = '';
  const at = S.place || S.cat || S.cul || zoomed() ? 'near' : 'start'; if (at !== document.body.dataset.view) { view(at); if (!S.place && !zoomed()) map?.all(); }
  if (!S.cat) {
    const only = C && !own.length && near.length, shown = own.reduce((k, i) => k + shows(i), 0), kin = C?.near ? and(C.near.filter(k => cult.get(k)?.i.length).slice(0, 3).map(k => cult.get(k).n)) : '';      /* nobody names this culture here: show who serves its neighbours */
    const count = {}, first = {}; for (const i of only ? near : own) for (const [k] of X.cats) if (X.m[i] >> CAT[k] & 1) { count[k] = (count[k] || 0) + 1; if (X.f[i] & 1 && X.kinds[X.k[i]][0] === CAT[k] && (first[k] === undefined || !(X.f[first[k]] & 16) && X.f[i] & 16)) first[k] = i; }
    if (at === 'start' && X.hero) Object.assign(first, X.hero);
    h = `<h2>${C ? esc(/welcome/.test(C.n) ? C.n : C.n + ' weddings') : 'What do you need?'}</h2><p class="sub">${only ? `No supplier ${esc(spot())} names them yet. ${num(near.length)} serve${near.length === 1 ? 's' : ''} ${esc(kin)} weddings, so start there.` : `${own.length ? num(own.length) : 'No'} supplier${own.length === 1 ? '' : 's'} ${esc(spot())}${C ? own.length === 1 ? ' names them on its own website' : ' name them on their own websites' : shown ? `, ${num(shown)} with prices` : ''}.`}</p>${words(C)}<div class="trades">${X.cats.map(([k, t]) => `<button type="button" data-cat="${k}"${count[k] || near.length || !C ? '' : ' disabled'}>${first[k] !== undefined ? `<img alt="" data-i="${first[k]}">` : ''}<span>${esc(t)}<i>${num(count[k] || 0)}</i></span></button>`).join('')}</div>`;
    if (C && near.length && !only) h += `<p class="note">${near.length === 1 ? 'One more serves' : num(near.length) + ' more serve'} ${esc(kin)} weddings. Pick a trade to see them too.</p>`;
    if (!C && cult) { const F = new Map(); for (const c of cult.values()) F.set(c.f, [...(F.get(c.f) || []), c]); h += `<h2 class="part">Whose wedding is it?</h2><div class="group">${[...F.values()].flatMap(a => a.slice(0, a.length > 12 ? 3 : 2)).filter(c => c.i.length).map(c => chip(esc(c.n), false, `data-cul="${c.id}"`)).join('')}<button type="button" class="chip rest" data-all>All ${cult.size}</button></div>`; }
    if (me !== turn) return; put(box, h); bubbles(only ? near : own, me); return;
  }
  const t = X.cats[CAT[S.cat]][1], [one, many] = SAY[S.cat], kinds = {}; { const k = S.kind; S.kind = -1; const r = rect(); for (const i of byRank) if (X.kinds[X.k[i]][0] === CAT[S.cat] && trade(i) && (!strength || strength[i] || nearBy?.[i]) && inside(i, r)) kinds[X.k[i]] = (kinds[X.k[i]] || 0) + 1; S.kind = k; }
  const ks = Object.entries(kinds).sort((a, b) => b[1] - a[1]), asks = (ASK[S.cat] || []).filter(f => bit[f] !== undefined), steps = X.steps?.[S.cat] || [], used = S.facts.size + !!S.guests + S.priced + S.cheap + !!S.most;
  h = `<div class="row sticky">${chip(icon('M12 4 6 10l6 6') + 'All', false, 'data-cat=""')}${X.cats.map(([k, t]) => chip(esc(t), k === S.cat, `data-cat="${k}"`)).join('')}</div>`;
  if (ks.length > 1 || asks.length || steps.length) h += `<div class="row small">${asks.length || steps.length ? `<button type="button" class="chip" id="fold" aria-expanded="${S.fold}" aria-pressed="${!!used}">${icon('M3 6h14M6 10h8m-5 4h2')}Filters${used ? ` <i>${used}</i>` : ''}</button>` : ''}${ks.length > 1 ? ks.map(([k, c]) => chip(esc(X.kinds[k][1]), +k === S.kind, `data-kind="${k}"`, c)).join('') : ''}</div>`;
  if (S.fold) h += `<div class="fold small">${steps.length ? `<p>Price</p>${chip('Shows a price', S.priced, 'data-flag="priced"')}${chip('Lowest first', S.cheap, 'data-flag="cheap"')}${steps.flatMap(([u, a]) => a.map(v => chip(`Up to ${pounds(v)}${UNIT[u]}`, S.most && S.most[0] === u && S.most[1] === v, `data-most="${u}:${v}"`))).join('')}` : ''}${S.cat === 'venues' ? '<p>Guests</p>' + [50, 100, 200, 300, 500, 800].map(g => chip(`${g} or more`, S.guests === g, `data-guests="${g}"`)).join('') : ''}${asks.length ? `<p>Their website mentions</p>${asks.map(f => chip(FACTS[f], S.facts.has(f), `data-fact="${f}"`)).join('')}` : ''}</div>`;
  const kind = S.kind >= 0 ? X.kinds[S.kind][1] : '', what = c => c === 1 ? one : many;
  const kin = C?.near ? and(C.near.filter(k => cult.get(k)?.i.length).slice(0, 3).map(k => cult.get(k).n)) + ' weddings' : '', lead = c => kind ? `${esc(kind)}: ${num(c)}` : `${num(c)} ${esc(what(c))}`, whom = S.word || (C ? /welcome/.test(C.n) ? 'all cultures' : C.n + ' weddings' : '');
  const only = !own.length && near.length && !S.word; h += words(C) + `<h2 class="count">${only ? `${lead(near.length)} for ${esc(kin)}` : own.length ? lead(own.length) + (whom ? ` for ${esc(whom)}` : '') : `No ${esc(kind ? kind.toLowerCase() : many)}${whom ? ` naming ${esc(whom)}` : ''}`} ${esc(spot())}${only ? `<small>${near.length === 1 ? 'Its website does' : 'Their websites do'} not name ${esc(whom)}, so ask first.</small>` : ''}</h2>`;
  let body = ''; for (let a = 0; a < Math.min(S.shown, own.length); a += 24) body += await cards(own.slice(a, a + 24)); if (me !== turn) return;
  if (own.length > S.shown) body += '<button type="button" class="more">Show more</button>';
  else {
    if (near.length && !S.word) { const c = near.slice(0, Math.max(12, S.shown - own.length)); body += (only ? '' : `<h2 class="part">Also for ${esc(kin)}</h2>`) + await cards(c) + (near.length > c.length ? '<button type="button" class="more">Show more</button>' : ''); }
    if (own.length + near.length < 12) body += await further(own, near, C, many);
    if (C && rest.length) body += `<h2 class="part">More ${esc(many)} ${esc(spot())}</h2><p class="sub">Their websites do not mention ${esc(C.n)} weddings, so ask first.</p>` + await cards(rest.slice(0, 12));
  }
  if (me !== turn) return; const y = scrollY; bubbles(own.concat(near), me); if (!put(box, h + body)) return; if (keep) scrollTo(0, y); $('.row.sticky [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
const words = C => {                                              /* the culture's own words, counted among the suppliers on screen */
  if (!C?.w) return ''; const r = rect(), w = Object.entries(C.w).map(([t, a]) => [t, undo(a).filter(i => trade(i) && inside(i, r)).length]).filter(x => x[1] || x[0] === S.word).sort((a, b) => b[1] - a[1]).slice(0, 14);
  return w.length > 1 || S.word ? `<div class="row small words">${w.map(([t, c]) => chip(esc(t), t === S.word, `data-word="${esc(t)}"`, c)).join('')}</div>` : '';
};
async function further(own, near, C, many) {                     /* few or none in view: the nearest ones outside it */
  if (!map) return ''; const c = map.centre(), have = new Set([...own, ...near]), a = [];
  for (let i = 0; i < n; i++) if (!off[i] && !have.has(i) && trade(i) && (!strength || (wordSet ? wordSet[i] : strength[i]))) a.push([km(c.lat, c.lng, la[i], lo[i]), i]);
  if (!a.length) return own.length ? '' : `<p class="empty">Nobody ${C ? `naming ${esc(S.word || C.n + ' weddings')}` : 'like that'} is listed yet. Try another trade${S.facts.size || S.guests || S.priced || S.most ? ' or fewer filters' : ''}.</p>`;
  a.sort((x, y) => x[0] - y[0]); const ids = a.slice(0, 12).map(x => x[1]); further.ids = ids;
  return `<h2 class="part">${own.length ? 'A little further away' : `The nearest ${esc(many)}`}</h2><p class="sub">From ${miles(a[0][0])} to ${miles(a[Math.min(11, a.length - 1)][0])} away. <button type="button" id="far" style="text-decoration:underline;text-underline-offset:3px">Show them on the map</button></p>` + await cards(ids);
}
async function bubbles(ids, me) {
  if (!map) return; const out = map.level() < 7.4; if (map.flying() || out && !S.cul) return map.photos([]);
  const pick = map.spread(ids.filter(i => X.f[i] & 1 && !(X.f[i] & 64) && !off[i]).slice(0, 260), out ? 92 : wide.matches ? 66 : 60, S.place).slice(0, out ? 7 : 26), got = (await Promise.all(pick.map(async i => { try { const [src, o] = await Promise.all([photo(i), detail(i)]); return src ? { i, src, name: o.n } : null; } catch { return null; } }))).filter(Boolean);
  if (me === turn) map.photos(got);
}

/* ---------- moving around: the address says what is on screen, so it can be shared ---------- */
const hashFor = () => { const a = [S.place?.slug || LAND.short, S.cat || 'all', S.cul].filter(Boolean); return a.length === 2 && a[0] === LAND.short && a[1] === 'all' ? '' : a.join('--'); };
let expect = null;
async function go(top) { S.shown = 24; if (S.cat === 'ceremony') await needWorship().catch(() => {}); const h = hashFor(); if (location.hash.slice(1) !== h) { if (h) { expect = h; location.hash = h; } else history.replaceState(null, '', location.pathname + location.search); from = h ? '#' + h : ''; } light(); draw(); if (top) raise(); }
const raise = () => { const l = $('#list'); l.style.transition = 'none'; if (wide.matches) scrollTo({ top: 0 }); else if (scrollY > innerHeight * .5) scrollTo({ top: listTop(), behavior: 'instant' }); requestAnimationFrame(() => l.style.transition = ''); };      /* the list may be on its way to a new height: measure where it will end up */
const listTop = () => $('#list').offsetTop - (wide.matches ? $('#top').offsetHeight - 8 : strip() - 8);
const strip = () => parseFloat(getComputedStyle($('#find')).top) + 54, rest = () => { const l = $('.lead'); return l.offsetTop + l.offsetHeight + 16; };      /* phones: the height of the strip the search box ends up in, and where the box sits before anything is scrolled */
async function route() {
  const h = decodeURIComponent(location.hash.slice(1)); if (h === expect) { expect = null; if (!/^(s-|plan$)/.test(h)) { from = location.hash; shutAll(); } return; }
  if (h.startsWith('s-at-')) { await needWorship(); const i = worshipIds.id.indexOf(h.slice(5)); if (i >= 0) openSheet(worshipIds.at + i); return; }
  if (h.startsWith('s-')) { await needNames(); const i = names.findIndex((x, i) => needNames.id(i) === h.slice(2)); if (i >= 0) openSheet(i); return; }
  shutAll(); if (h === 'plan') return openPlan(); from = location.hash;
  const [p, c, k] = h.split('--'); if (k) await needCultures(); if (c === 'ceremony') await needWorship().catch(() => {}); S.cat = CAT[c] !== undefined ? c : ''; S.cul = k && cult.has(k) ? k : ''; plain(); S.word = ''; names_();
  if (p && p !== LAND.short) { if (S.place?.slug !== p) { await needPlaces(); const f = lookup(p.replace(/-/g, ' ')), q = f.find(x => x.slug === p) || f[0]; if (q) { S.place = q; view('near'); map?.go(q, zoomFor(q)); } } } else if (S.place) { S.place = null; home(); }
  names_(); S.shown = 24; light(); draw();
}
function names_() { $('#where').value = S.place?.n || ''; $('#clear').hidden = !S.place; const w = $('#who'); $('span', w).textContent = people() || 'Any culture'; w.classList.toggle('on', !!S.cul); }
function shutAll() { $$('dialog[open]').forEach(d => d.close()); }
function choose(p) { S.place = p; names_(); view('near'); map?.go(p, zoomFor(p)); go(); if (!wide.matches) scrollTo({ top: 0, behavior: 'smooth' }); }

/* ---------- one supplier ---------- */
let from = '';
const open = (d, html) => { d.innerHTML = html; if (!d.open) d.showModal(); d.scrollTop = 0; $('.shut', d)?.addEventListener('click', () => d.close()); lazy(d); };
async function openSheet(i) {
  let o; try { o = await detail(i); } catch { return; }
  const tel = o.ph ? LAND.phone(o.ph) : '', url = o.wp || o.w, site = o.w ? o.w.replace(/^www\./, '').split('/')[0] : '', on = mine.some(m => m.id === o.id), hid = o.x || off[i];
  const act = (href, ic, t, go) => `<a class="act${go ? ' go' : ''}" href="${esc(href)}" target="_blank" rel="noopener">${ic}${t}</a>`, A = [];
  if (o.ph) A.push(act('tel:' + o.ph, icon('M4 3.500h3l1.500 4-2 1.500a10 10 0 0 0 4.500 4.500l1.500-2 4 1.500v3c0 .6-.5 1-1 1C8.500 17 3 11.500 3 4.500c0-.6.4-1 1-1Z'), 'Call', 1));
  if (o.w) A.push(act('https://' + url, icon('M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm-7 7h14M10 3c2 2 3 4.500 3 7s-1 5-3 7c-2-2-3-4.500-3-7s1-5 3-7Z'), 'Website', !o.ph));
  if (o.wa) A.push(act('https://wa.me/' + o.wa, icon('M3.500 16.500l1-3.200A6.600 6.600 0 1 1 7 15.700l-3.500.8Zm4.200-9c0 3 2 5 5 5'), 'WhatsApp'));
  if (o.ig) A.push(act('https://www.instagram.com/' + o.ig + '/', icon('M6.500 3.500h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Zm3.500 3.700a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600Zm4-1h.01'), 'Instagram'));
  if (o.fb) A.push(act('https://www.facebook.com/' + o.fb, icon('M11 17v-6h2.500l.4-2.700H11V7c0-.8.4-1.300 1.400-1.300H14V3.300C13.600 3.200 13 3 12 3 9.700 3 8.300 4.400 8.300 6.600v1.700H6V11h2.300v6'), 'Facebook'));
  if (!hid) A.push(act('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${o.n}, ${o.ad || o.t}${o.pc ? ', ' + o.pc : ''}`), icon('M10 17.500s5.500-4.700 5.500-9a5.500 5.500 0 0 0-11 0c0 4.300 5.500 9 5.500 9Zm0-7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z'), 'Directions'));
  const F = X.facts.filter((f, b) => X.fa[i] >> b & 1).map(f => FACTS[f]), cu = (o.cu || []).filter(k => cult?.has(k)), say = [];
  if (o.cap) say.push(`Up to ${num(o.cap)} guests`); say.push(...F);
  if (o.hy) say.push(/^\d$/.test(o.hy[0]) ? `Food hygiene rating ${o.hy[0]} out of 5` : /pass/i.test(o.hy[0]) ? 'Passed its food hygiene inspection' : '');
  const w = Object.values(o.wd || {}).flat(), more = [...new Set(w)].slice(0, 10), far = S.place && !off[i] ? km(S.place.la, S.place.lo, la[i], lo[i]) : 0;
  const day = new Date(X.made).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), h = 's-' + o.id; if (location.hash.slice(1) !== h) { expect = h; location.hash = h; }
  open($('#sheet'), `${CROSS}${X.f[i] & 1 ? `<figure><img alt="${esc(o.n)}" data-i="${i}">${site ? `<figcaption><a href="https://${esc(o.w)}" target="_blank" rel="noopener">Photo from ${esc(site)}</a></figcaption>` : ''}</figure>` : ''}<div class="in"><h2>${esc(o.n)}</h2><p class="what">${esc(kindOf(i))}${o.t ? `, ${esc(o.t)}` : ''}${far > 2 ? `. ${miles(far)} from ${esc(S.place.n)}` : ''}</p>
    <div class="acts">${A.join('')}<button type="button" class="act keep" data-id="${esc(o.id)}" data-i="${i}" aria-pressed="${on}">${HEART}<span>${on ? 'In your plan' : 'Add to plan'}</span></button></div>${tel ? `<p class="what">${esc(tel)}</p>` : ''}
    ${worth_(o, i, site, day)}
    ${cu.length || more.length ? `<h3>Named on their website</h3>${cu.length ? `<div class="tags">${cu.map(k => `<button type="button" data-cul="${k}">${esc(cult.get(k).n)}</button>`).join('')}${more.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}${o.say ? `<blockquote>“${esc(clip(o.say[1]))}”</blockquote>` : ''}` : ''}
    ${say.filter(Boolean).length ? `<h3>Good to know</h3><ul class="facts">${say.filter(Boolean).map(t => `<li>${TICK}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
    <p class="note">${o.x ? (off[i] ? '' : 'The map shows their area, not their address. ') : o.ad ? `${esc(o.ad)}${o.pc ? ', ' + esc(o.pc) : ''}. ` : ''}${X.f[i] & 8 && !o.w ? 'On the government’s list of approved marriage venues. Check details with them.' : X.f[i] & 8 ? `Read from ${esc(site)} on ${day}. Check details with them.` : 'We found this one on the map of UK businesses but have not been able to check it, so ring before you rely on it.'} <a href="${HELP}" target="_blank" rel="noopener">Is this yours? Change it or take it off</a></p></div>`);
  map?.choose(i);
  if (o.pu && X.photos !== 'sheets') { const big = new Image(); big.referrerPolicy = 'no-referrer'; big.onload = () => { const im = $('#sheet figure img'); if (im && +im.dataset.i === i && big.naturalWidth > 600) { im.style.objectPosition = big.naturalHeight > big.naturalWidth ? '50% 22%' : ''; im.src = big.src; } }; big.src = o.pu; }
}
const worth_ = (o, i, site, day) => {                                /* what they charge, in their own words, or what others like them charge */
  if (X.f[i] & 32 || !X.steps) return ''; const page = o.pv ? `<a href="https://${esc(o.pv)}" target="_blank" rel="noopener">` : '';
  if (o.pm) { const L = o.pl?.length ? o.pl : [[o.pn || kindOf(i), cost(o.pm)]]; return `<h3>Prices</h3><table class="prices"><tbody>${L.map(([t, p]) => `<tr><th scope="row">${esc(t)}</th><td>${esc(p)}</td></tr>`).join('')}</tbody></table><p class="small-note">${o.pm[3] & 16 ? `Everyday prices from ${page ? `${page}their website</a>` : 'their website'} on ${day}. It gives none for weddings, so ask for a quote.${o.ty ? ' ' + usual(o, i) : ''}` : `Taken from ${page ? `${page}their website</a>` : 'their website'} on ${day}. Ask for a quote for your date and numbers.`}</p>`; }
  return `<h3>Prices</h3><p>${!o.w ? 'We have no website for them, so ask them.' : X.f[i] & 8 && !o.nr ? 'Their website does not show a price we could read, so ask them.' : 'We could not read prices on their website, so ask them.'}${o.ty ? ' ' + usual(o, i) : ''}</p>`;
};
const clip = t => {                                               /* the best whole sentence of a snippet, with an ellipsis where it was cut */
  const p = t.split(/(?<=[.!?])\s+/), k = p.reduce((b, s, i) => s.length > p[b].length ? i : b, 0); let s = p[k];
  if (k === 0 && !/^[A-Z“"]/.test(s)) s = '…' + s.replace(/^\S*\s/, ''); if (k === p.length - 1 && !/[.!?]$/.test(s)) s = s.replace(/\s\S*$/, '').replace(/[,;:–-]+$/, '') + '…'; return s;
};

/* ---------- cultures ---------- */
async function openPeople() {                                     /* eight of each family to start with, the rest one tap or a few letters away */
  await needCultures(); const F = new Map(), FEW = 8; for (const c of cult.values()) F.set(c.f, [...(F.get(c.f) || []), c]);
  const pick = c => chip(esc(c.n), c.id === S.cul, `data-cul="${c.id}"`, c.i.length);
  open($('#people'), `${CROSS}<div class="in"><h2 id="peopleh">Whose wedding is it?</h2><div class="stick"><input type="text" id="seek" placeholder="Search ${cult.size} cultures and faiths" aria-label="Search cultures and faiths" autocomplete="off" spellcheck="false"></div><div id="kin">${chip('Any culture', !S.cul, 'data-cul=""')}${[...F].map(([f, a]) => { const cut = a.length > FEW + 1 ? Math.max(FEW, a.findIndex(c => c.id === S.cul) + 1) : a.length; return `<section><h3>${esc(f)}</h3><div class="group">${a.slice(0, cut).map(pick).join('')}${cut < a.length ? `<button type="button" class="chip rest" aria-expanded="false">${a.length - cut} more</button><span hidden>${a.slice(cut).map(pick).join('')}</span>` : ''}</div></section>`; }).join('')}<p class="empty" hidden>Not on the list yet. Try a neighbouring culture, or “All cultures welcome”.</p></div></div>`);
  for (const b of $$('#kin .rest')) b.addEventListener('click', () => { b.nextElementSibling.hidden = false; b.nextElementSibling.firstChild.focus(); b.remove(); });
  $('#seek').addEventListener('input', e => {
    const q = slug(e.target.value); let any = 0;
    for (const s of $$('#kin section')) { const r = $('.rest', s), x = $('span[hidden],span[data-was]', s); let k = 0; if (r) { r.hidden = !!q; if (q) { x.hidden = false; x.dataset.was = 1; } else { x.hidden = true; } } for (const b of $$('.chip[data-cul]', s)) { const c = cult.get(b.dataset.cul), hit = !q || `-${slug(c.n + ' ' + (c.also || '') + ' ' + c.f + ' ' + Object.keys(c.w || {}).join(' '))}`.includes((q.length < 4 ? '-' : '') + q); b.hidden = !hit; k += hit; } s.hidden = !k; any += k; }
    $('#kin .empty').hidden = !!any;
  });
}

/* ---------- the plan ---------- */
function keep(id, i) { const at = mine.findIndex(m => m.id === id); at < 0 ? mine.push({ id, i, c: X.cats[X.kinds[X.k[i]][0]][0] }) : mine.splice(at, 1); store.set('plan', mine); badge(); $$(`[data-id="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', at < 0); const s = $('span', b); if (s) s.textContent = at < 0 ? 'In your plan' : 'Add to plan'; }); }
function badge() { $('#plan b').textContent = mine.length || ''; $('#plan').classList.toggle('has', !!mine.length); }
async function openPlan() {
  await needNames(); if (mine.some(m => m.id.startsWith('at-'))) await needWorship(); for (const m of mine) if (m.id.startsWith('at-')) m.i = worshipIds.at + worshipIds.id.indexOf(m.id.slice(3)); else if (needNames.id(m.i) !== m.id) m.i = names.findIndex((x, i) => needNames.id(i) === m.id); mine = mine.filter(m => m.i >= 0); store.set('plan', mine); badge();
  const got = await Promise.all(mine.map(async m => ({ ...m, o: await detail(m.i) }))), by = k => got.filter(m => m.c === k);
  open($('#mine'), `${CROSS}<div class="in"><h2 id="mineh">Your plan</h2><p class="sub">${got.length ? 'Kept on this device only.' : 'Tap the heart on anyone you like and they land here, sorted by what they do.'}</p><ul class="plan">${X.cats.map(([k, t]) => { const a = by(k); return `<li><b>${esc(t)}</b><button type="button" class="chip" data-find="${k}">${a.length ? 'Find more' : 'Find'}</button>${a.length ? `<ul>${a.map(m => `<li><a href="#s-${esc(m.id)}">${X.f[m.i] & 1 ? `<img alt="" data-i="${m.i}">` : '<u></u>'}<span>${esc(m.o.n)}<small>${esc([kindOf(m.i), m.o.t].filter(Boolean).join(', '))}${m.o.pm ? `<br>${cost(m.o.pm)}` : ''}</small></span></a></li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ul>${got.length ? '<button type="button" class="act go" id="copy" style="width:100%">Copy the list to share</button>' : ''}</div>`);
  $('#copy')?.addEventListener('click', async e => { const t = 'Our wedding plan\n\n' + X.cats.filter(([k]) => by(k).length).map(([k, t]) => t + '\n' + by(k).map(m => `${m.o.n}${m.o.pm ? ', ' + cost(m.o.pm).replace(/^F/, 'f') : ''}${m.o.ph ? ', ' + m.o.ph : ''}${m.o.w ? ', https://' + m.o.w : ''}`).join('\n')).join('\n\n'); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied. Paste it into WhatsApp'; } catch { e.target.outerHTML = `<textarea readonly rows="8" style="width:100%;font:inherit;border:1px solid var(--line);border-radius:14px;padding:12px">${esc(t)}</textarea>`; } });
}

/* ---------- taps and typing ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (d.id) { e.preventDefault(); return keep(d.id, +(d.i ?? b.closest('[data-i]').dataset.i)); }
  if (d.cat !== undefined) { S.cat = d.cat; plain(); S.fold = false; return go(true); }
  if (d.find) { S.cat = d.find; plain(); back(); return go(true); }
  if (d.cul !== undefined) { S.cul = d.cul; S.word = ''; names_(); if (b.closest('#sheet')) S.cat = ''; back(); return go(true); }
  if (d.word) { S.word = S.word === d.word ? '' : d.word; return go(); }
  if (d.kind) { S.kind = S.kind === +d.kind ? -1 : +d.kind; return go(); }
  if (d.fact) { S.facts.has(d.fact) ? S.facts.delete(d.fact) : S.facts.add(d.fact); return go(); }
  if (d.flag) { S[d.flag] = !S[d.flag]; return go(); }
  if (d.most) { const m = d.most.split(':').map(Number); S.most = S.most && S.most[0] === m[0] && S.most[1] === m[1] ? null : m; return go(); }
  if (d.guests) { S.guests = S.guests === +d.guests ? 0 : +d.guests; return go(); }
  if (b.id === 'fold') { S.fold = !S.fold; return draw(true); }
  if (b.id === 'far') { map.fit(further.ids); if (!wide.matches) scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (b.id === 'who' || d.all !== undefined) return openPeople(); if (b.id === 'plan') { expect = 'plan'; location.hash = 'plan'; return openPlan(); }
  if (b.id === 'clear') { S.place = null; names_(); home(); go(); return $('#where').focus(); } if (b.id === 'tomap') return scrollTo({ top: 0, behavior: 'smooth' });
  if (b.classList.contains('more')) { S.shown += 24; return draw(true); }
  if (b.classList.contains('back') && document.body.dataset.view === 'near') { e.preventDefault(); S.place = null; S.cat = S.cul = S.word = ''; plain(); names_(); scrollTo(0, 0); home(); go(); }
});
/* closing a sheet puts back the address you came from */
function back() { shutAll(); }
for (const d of $$('dialog')) {
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { map?.choose(null); if (/^#(s-|plan$)/.test(location.hash)) { const h = from.slice(1); if (h) { expect = h; location.hash = h; } else history.replaceState(null, '', location.pathname + location.search); } });
  let y0 = null; d.addEventListener('touchstart', e => { y0 = d.scrollTop <= 0 && !wide.matches && !e.target.closest('.row,input') ? e.touches[0].clientY : null; }, { passive: true });      /* pull down to close */
  d.addEventListener('touchmove', e => { if (y0 === null) return; const m = e.touches[0].clientY - y0; if (m < 0) { y0 = null; d.style.transform = ''; return; } d.style.transform = `translateY(${m}px)`; }, { passive: true });
  d.addEventListener('touchend', e => { if (y0 === null) return; const m = e.changedTouches[0].clientY - y0; d.style.transition = 'transform .2s'; d.style.transform = m > 110 ? 'translateY(100%)' : ''; setTimeout(() => { d.style.transition = ''; if (m > 110) d.close(); d.style.transform = ''; }, 200); y0 = null; }, { passive: true });
}
{ /* the place box */
  const box = $('#where'), list = $('#hits'); let at = -1, items = [];
  const close = () => { list.hidden = true; box.setAttribute('aria-expanded', false); at = -1; };
  const here = () => { if (!X || X.photos === 'sheets' || !navigator.geolocation) return; items = [{ me: 1 }]; paint(''); };      /* only on the website: the private preview may not ask where you are */
  const near = () => { list.innerHTML = '<li class="none">Finding you</li>'; list.hidden = false; navigator.geolocation.getCurrentPosition(async g => { await needPlaces(); const { latitude: a, longitude: b } = g.coords, p = places.reduce((m, p) => { const d = km(a, b, p[2], p[3]); return d < m[0] ? [d, p] : m; }, [30, null])[1]; close(); if (p) choose({ ...asPlace(p), la: a, lo: b }); else map?.all(); }, () => { list.innerHTML = '<li class="none">Your device did not share its location. Type a town instead.</li>'; }, { maximumAge: 6e5, timeout: 9000 }); };
  const show = async () => { const q = box.value; if (q.trim().length < 2) return q ? close() : (close(), here()); await needPlaces(); if (q !== box.value) return; items = lookup(q).map(p => ({ p })); paint(q); needNames().then(() => { if (q !== box.value || list.hidden) return; items = [...lookup(q).map(p => ({ p })), ...byName(q).map(i => ({ i }))]; paint(q); }); };
  const paint = q => { list.innerHTML = items.length ? items.map((x, j) => `<li role="option" id="hit-${j}" data-j="${j}" aria-selected="${j === at}">${x.me ? '<b>Near me</b>' : x.p ? `<b>${esc(x.p.n)}</b>${x.p.a ? ` <span>${esc(x.p.a)}</span>` : ''}` : `<b>${esc(names[x.i])}</b> <span>${esc(kindOf(x.i))}</span>`}</li>`).join('') : `<li class="none">No place called “${esc(q)}”</li>`; list.hidden = false; box.setAttribute('aria-expanded', true); };
  const take = x => { if (x.me) return near(); close(); box.blur(); if (x.p) choose(x.p); else { names_(); openSheet(x.i); if (!off[x.i]) map?.go({ la: la[x.i], lo: lo[x.i] }, 12); } };
  const move = d => { if (list.hidden || !items.length) return; at = (at + d + items.length) % items.length; $$('li', list).forEach((l, j) => l.setAttribute('aria-selected', j === at)); box.setAttribute('aria-activedescendant', 'hit-' + at); $('#hit-' + at).scrollIntoView({ block: 'nearest' }); };
  box.addEventListener('focus', () => { needPlaces(); box.select(); if (!box.value) here(); }); box.addEventListener('input', () => { $('#clear').hidden = !box.value; show(); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); } else if (e.key === 'Escape') close(); });
  box.addEventListener('blur', () => setTimeout(() => { close(); if (!box.value.trim() && S.place) { S.place = null; go(); } names_(); }, 180));
  list.addEventListener('pointerdown', e => { const l = e.target.closest('li[data-j]'); if (l) { e.preventDefault(); take(items[l.dataset.j]); } });
  $('#find').addEventListener('submit', async e => { e.preventDefault(); if (!box.value.trim()) return; await needPlaces(); const x = at >= 0 ? items[at] : lookup(box.value).map(p => ({ p }))[0] || (await needNames(), byName(box.value).map(i => ({ i }))[0]); if (x) take(x); else show(); });
}
$$('#zoom button').forEach((b, k) => b.addEventListener('click', () => k === 2 ? map?.all() : map?.zoom(k ? -1 : 1)));
document.addEventListener('mouseover', e => { const c = e.target.closest?.('.card'); if (map && wide.matches) map.choose(c ? +c.dataset.i : null); });
/* phones: as the page moves, make room for the heart beside the search box and fill the strip behind it once the list is there. Nothing here may change the height of anything, or the page would start chasing its own tail */
let last = ''; const bar = () => {
  if (wide.matches) { if (last) { last = ''; $('#top').removeAttribute('style'); document.body.classList.remove('up'); } return; }
  const h = strip(), y = $('#list').getBoundingClientRect().top, s = Math.min(1, Math.max(0, (h + 62 - $('#find').getBoundingClientRect().top) / 70)).toFixed(3), to = Math.min(h, Math.max(0, y + 24)).toFixed(1); $('#tomap').hidden = scrollY < $('#map').clientHeight * .28;
  if (last === (last = s + ' ' + to)) return; const t = $('#top').style; t.setProperty('--s', s); t.setProperty('--y', to + 'px'); document.body.classList.toggle('up', y < h - 30);
};
addEventListener('scroll', bar, { passive: true }); addEventListener('hashchange', route); wide.addEventListener('change', () => { bar(); map?.resize(); });

/* ---------- start ---------- */
const pad = () => { if (wide.matches) return { top: 26, bottom: 26, left: 26, right: 26 }; const near = document.body.dataset.view === 'near'; return { top: near ? 70 : Math.min(rest() + 62, 268), bottom: near ? Math.max(330, $('#map').clientHeight * .46) : 190, left: 14, right: 14 }; };
(async () => {
  const load = window.loader, step = x => load?.step(x);
  badge(); best = pull('best.json').catch(() => ({})); needCultures().then(() => { step(.45); if (X && !S.cat && !S.cul) draw(true); }).catch(() => {});
  try { X = await pull('index.json'); } catch { load?.done(); $('#wait').textContent = 'The list did not load. Check your connection and open the page again.'; return; }
  n = X.n; la = Float64Array.from(undo(X.la), v => v / 1e4); lo = Float64Array.from(undo(X.lo), v => v / 1e4); off = Uint8Array.from(X.f, f => f & 4 ? 1 : 0); step(.6);
  X.cats.forEach(([k], i) => CAT[k] = i); X.facts.forEach((f, i) => bit[f] = i); rank(); D = { la, lo, off };
  if (location.hash && location.hash !== '#plan' && !location.hash.startsWith('#s-')) document.body.dataset.view = 'near';
  await route(); if (location.hash.startsWith('#s-') || location.hash === '#plan') { light(); draw(); } step(.75);
  try {
    if (!globalThis.maplibregl) throw Error('no map'); const t = document.createElement('canvas'); if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw Error('no webgl');
    let wait; map = await makeMap($('#map'), { data: D, pad, hold: !!load?.on, onPick: openSheet, onMove(byHand) { if (byHand && S.place) { const r = map.rect(); if (S.place.la < r.s || S.place.la > r.n || S.place.lo < r.w || S.place.lo > r.e) { S.place = null; names_(); const h = hashFor(); from = h ? '#' + h : ''; if (!$('dialog[open]')) history.replaceState(null, '', from || location.pathname + location.search); } } clearTimeout(wait); wait = setTimeout(() => { S.shown = 24; draw(true); }, 90); } });
    globalThis.weddingMap = map; await map.ready; if (S.place) map.go(S.place, zoomFor(S.place), true); light(); draw(true); step(.9);
    if (load?.on) { await map.drawn(); await load.done(k => map.landing(k)); map.begin(); }                  /* the lights of the two rings fly to their places on the map */
  } catch (e) { console.warn(e); $('#map').classList.add('still'); load?.done(); }
})();
}
