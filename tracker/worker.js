// The private service behind raafays.com/sites.
// The page itself is sites/index.html. This Worker keeps the password, the sign-ins and the daily
// numbers, and gives nothing away without a sign-in. Site names and keys live in Cloudflare, not here.
const enc = new TextEncoder();
const DAY = 86400000;
const SITE = 'https://raafays.com';
const NOT_PEOPLE = /unknown|curl|bot|headless|crawl|spider|wget|python|http/i;
const NOT_PAGES = /\.(ico|png|jpg|svg|php|xml|txt|env|json|js|css|map)$|^\/(wp-|\.|cdn-cgi)/i;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Only the page on raafays.com may read an answer.
const SHARE = {
  'Access-Control-Allow-Origin': SITE,
  'Access-Control-Allow-Methods': 'GET, POST',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Sites',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin'
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      ...SHARE
    }
  });
}

/* ---------- small key and value store ---------- */

const get = async (env, k) => (await env.DB.prepare('SELECT v FROM kv WHERE k = ?1').bind(k).first())?.v ?? null;
const put = (env, k, v) => env.DB.prepare('INSERT INTO kv (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();
const drop = (env, k) => env.DB.prepare('DELETE FROM kv WHERE k = ?1').bind(k).run();

/* ---------- signing in ---------- */

async function signedIn(req, env) {
  const m = (req.headers.get('Authorization') || '').match(/^Bearer ([0-9a-f]{64})$/);
  if (!m) return null;
  const id = await sha(m[1]);
  const row = await env.DB.prepare('SELECT expires FROM sessions WHERE id = ?1').bind(id).first();
  return row && row.expires > Date.now() ? id : null;
}

async function newSession(env) {
  const token = random(32), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?1').bind(now),
    env.DB.prepare('INSERT INTO sessions (id, expires) VALUES (?1, ?2)').bind(await sha(token), now + 90 * DAY)
  ]);
  return token;
}

// Ten wrong tries in ten minutes closes the door for the rest of those ten minutes.
async function tooMany(env) {
  const f = JSON.parse((await get(env, 'fails')) || '{"n":0,"at":0}');
  return Date.now() - f.at < 600000 && f.n >= 10;
}
async function failed(env) {
  const f = JSON.parse((await get(env, 'fails')) || '{"n":0,"at":0}');
  const fresh = Date.now() - f.at < 600000;
  await put(env, 'fails', JSON.stringify({ n: fresh ? f.n + 1 : 1, at: fresh ? f.at : Date.now() }));
}

async function setup(body, env) {
  if (await tooMany(env)) return json({ error: 'wait' }, 429);
  const saved = JSON.parse((await get(env, 'setup')) || 'null');
  const good = saved && saved.expires > Date.now() && same(await sha(String(body.code || '')), saved.hash);
  if (!good) { await failed(env); return json({ error: 'link' }, 403); }
  if (!/^[0-9a-f]{64}$/.test(body.key || '') || !/^[0-9a-f]{32}$/.test(body.salt || '')) return json({ error: 'bad' }, 400);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM kv WHERE k IN ('setup', 'fails')"),
    env.DB.prepare('DELETE FROM sessions')
  ]);
  await put(env, 'salt', body.salt);
  await put(env, 'pass', await sha(body.key));
  return json({ pass: await newSession(env) });
}

async function login(body, env) {
  if (await tooMany(env)) return json({ error: 'wait' }, 429);
  const pass = await get(env, 'pass');
  if (!pass || !same(await sha(String(body.key || '')), pass)) { await failed(env); return json({ error: 'password' }, 403); }
  await drop(env, 'fails');
  return json({ pass: await newSession(env) });
}

/* ---------- the Cloudflare key, stored sealed ---------- */

async function sealKey(env) {
  return crypto.subtle.importKey('raw', unhex(env.SEAL), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function saveToken(env, token) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(env), enc.encode(token));
  await put(env, 'token', hex(iv) + '.' + hex(data));
}
async function readToken(env) {
  const v = await get(env, 'token');
  if (!v) return null;
  const [iv, data] = v.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unhex(iv) }, await sealKey(env), unhex(data)));
}

/* ---------- counting visits ---------- */

// Asks for one day at a time, because Cloudflare rounds the counts when asked for a longer stretch.
// h is every page opened. a is who also loaded the pictures, styles and fonts that go with a page.
function dayQuery(zones, days) {
  const parts = days.map((d, i) => {
    const when = `datetime_geq:"${d}T00:00:00Z",datetime_leq:"${d}T23:59:59Z"`;
    return `h${i}:httpRequestsAdaptiveGroups(limit:3000,orderBy:[count_DESC],filter:{${when},edgeResponseContentTypeName:"html",edgeResponseStatus:200}){count avg{sampleInterval} dimensions{clientIP clientCountryName datetimeMinute clientRequestPath userAgentBrowser userAgentOS clientDeviceType verifiedBotCategory}}` +
      ` a${i}:httpRequestsAdaptiveGroups(limit:3000,orderBy:[count_DESC],filter:{${when},edgeResponseContentTypeName_in:["js","css","webp","png","jpeg","svg","avif","woff2","mp4"]}){count dimensions{clientIP userAgentBrowser userAgentOS}}`;
  });
  return `{viewer{zones(filter:{zoneTag_in:${JSON.stringify(zones)}}){zoneTag ${parts.join(' ')}}}}`;
}

// One home or phone connection. Newer addresses change their second half all the time, so only the first counts.
function network(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b = ''] = ip.toLowerCase().split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const all = ip.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
const label = (env, ip) => sha('network ' + env.SEAL + network(ip));

// A visit is one device on one connection, until it goes quiet for half an hour.
// Robots pretending to be people give themselves away: they take the page but not its pictures,
// open five pages inside a minute, or run on the kind of Linux machine that fills data centres.
const device = (d) => [network(d.clientIP), d.userAgentBrowser, d.userAgentOS].join(' ');
function visitsIn(groups, loaded) {
  const people = new Map();
  for (const g of groups) {
    const d = g.dimensions;
    if (NOT_PEOPLE.test(d.userAgentBrowser || 'unknown') || NOT_PAGES.test(d.clientRequestPath) || d.verifiedBotCategory) continue;
    if (d.userAgentOS === 'Linux' && d.clientDeviceType === 'desktop') continue;
    const who = device(d);
    if (!((loaded.get(who) || 0) >= 2)) continue;
    if (!people.has(who)) people.set(who, []);
    people.get(who).push({ t: Date.parse(d.datetimeMinute), n: g.count, seen: g.count / g.avg.sampleInterval, page: d.clientRequestPath.length > 1 ? d.clientRequestPath.replace(/\/$/, '') : '/', d });
  }
  const out = [];
  for (const opens of people.values()) {
    opens.sort((a, b) => a.t - b.t);
    let v = null;
    for (const o of opens) {
      if (!v || o.t - v.last > 1800000) out.push(v = { at: o.t, last: o.t, ip: o.d.clientIP, place: o.d.clientCountryName || 'XX', os: o.d.userAgentOS, kind: o.d.clientDeviceType, opens: 0, pages: {}, minutes: {} });
      v.last = o.t; v.opens += o.n;
      v.pages[o.page] = (v.pages[o.page] || 0) + o.n;
      v.minutes[o.t] = (v.minutes[o.t] || 0) + o.seen;
    }
  }
  return out.filter((v) => Math.max(...Object.values(v.minutes)) < 5);
}

// How finely Cloudflare measured the day as a whole: 1 is every request, 10 is one in ten.
function roughness(groups) {
  const all = groups.reduce((n, g) => n + g.count, 0), seen = groups.reduce((n, g) => n + g.count / g.avg.sampleInterval, 0);
  return seen ? all / seen : 1;
}

async function readVisits(env, token, days) {
  const sites = JSON.parse(env.SITES).filter((s) => s.zone);
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: dayQuery(sites.map((s) => s.zone), days) })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.data || j.errors?.length) throw new Error('Cloudflare said no: ' + (j.errors?.[0]?.message || r.status));
  const mine = new Set(await myNetworks(env)), labels = new Map(), loaded = new Map(), out = [];
  // Someone coming back has the pictures saved already, so any site on any of these days counts.
  for (const z of j.data.viewer.zones) for (const i of days.keys()) for (const g of z['a' + i]) {
    const who = device(g.dimensions);
    loaded.set(who, (loaded.get(who) || 0) + g.count);
  }
  for (const z of j.data.viewer.zones) {
    const site = sites.find((s) => s.zone === z.zoneTag);
    if (!site) continue;
    for (const [i, day] of days.entries()) {
      const groups = z['h' + i], visits = visitsIn(groups, loaded);
      for (const v of visits) {
        const n = network(v.ip);
        if (!labels.has(n)) labels.set(n, await label(env, v.ip));
        v.who = labels.get(n); v.mine = mine.has(v.who); delete v.ip;
      }
      out.push({ site, day, visits, rough: roughness(groups) > 2.5 });
    }
  }
  if (!out.length) throw new Error('That key can see no sites');
  return out;
}

// Only daily totals are kept. Addresses, times and single visits are read, added up and let go.
async function saveDays(env, read) {
  const { results } = await env.DB.prepare('SELECT site, MIN(day) AS first FROM days GROUP BY site').all();
  const first = Object.fromEntries(results.map((r) => [r.site, r.first]));
  const rows = read.filter((x) => !x.rough && !(x.day < first[x.site.domain])).map((x) => {
    const others = x.visits.filter((v) => !v.mine), pages = {}, places = {};
    others.forEach((v) => { places[v.place] = (places[v.place] || 0) + 1; });
    others.forEach((v) => Object.entries(v.pages).forEach(([p, n]) => { pages[p] = (pages[p] || 0) + n; }));
    const top = Object.fromEntries(Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 15));
    return env.DB.prepare(
      'INSERT INTO days (site, day, visits, opens, phone, pages, mine, places) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ' +
      'ON CONFLICT(site, day) DO UPDATE SET visits = excluded.visits, opens = excluded.opens, phone = excluded.phone, pages = excluded.pages, mine = excluded.mine, places = excluded.places'
    ).bind(x.site.domain, x.day, others.length, others.reduce((n, v) => n + v.opens, 0), others.filter((v) => v.kind === 'mobile').length, JSON.stringify(top), x.visits.length - others.length, JSON.stringify(places));
  });
  if (rows.length) await env.DB.batch(rows);
}

const daysBack = (from, count) => Array.from({ length: count }, (_, i) => from - i).filter((i) => i >= 0).map((i) => isoDay(Date.now() - i * DAY));

async function sync(env, token) {
  await saveDays(env, await readVisits(env, token, daysBack(2, 3)));
  await put(env, 'synced', new Date().toISOString());
}

async function connect(body, env) {
  const token = String(body.token || '').trim();
  if (!/^[A-Za-z0-9_-]{30,120}$/.test(token)) return json({ error: 'shape' }, 400);
  try { await sync(env, token); } catch (e) { return json({ error: 'refused' }, 400); }
  await saveToken(env, token);
  return json({ ok: true });
}

/* ---------- leaving Raafay's own visits out ---------- */

// The connections he signs in from, scrambled. Nobody else's are kept.
const myNetworks = async (env) => JSON.parse((await get(env, 'mine')) || '[]');
async function addMine(env, who) {
  const list = await myNetworks(env);
  if (list.includes(who)) return;
  await put(env, 'mine', JSON.stringify([...list, who].slice(-60)));
  await put(env, 'recount', '1');
}

// The page asks for the last 30 days a few at a time, so no single request does too much.
async function recount(body, env) {
  if (body.done) {
    await drop(env, 'recount');
    if (body.quiet) await put(env, 'ask', String(Date.now() + 7 * DAY));
    return json({ ok: true });
  }
  const from = Math.min(29, Math.max(0, Number(body.from) || 0));
  let read;
  try { read = await readVisits(env, await readToken(env), daysBack(from, 3)); } catch (e) { return json({ error: 'refused' }, 400); }
  await saveDays(env, read);
  const busy = {};
  for (const x of read) for (const v of x.visits) {
    if (v.mine) continue;
    const b = busy[v.who] = busy[v.who] || { n: 0, days: [], sites: [] };
    b.n++;
    if (!b.days.includes(x.day)) b.days.push(x.day);
    if (!b.sites.includes(x.site.name)) b.sites.push(x.site.name);
  }
  return json({ busy: Object.fromEntries(Object.entries(busy).sort((a, b) => b[1].n - a[1].n).slice(0, 12)) });
}

async function mine(body, env) {
  if (/^[0-9a-f]{64}$/.test(body.who || '')) await addMine(env, body.who);
  else await put(env, 'ask', String(Date.now() + 30 * DAY));
  return json({ ok: true });
}

// The sites behind Cloudflare are read live each time and never saved. The other two come from the counter below.
async function latest(env) {
  const token = await readToken(env).catch(() => null);
  if (!token) return json({ latest: [] });
  let read;
  try { read = (await Promise.all([6, 4, 2].map((from) => readVisits(env, token, daysBack(from, from === 2 ? 3 : 2))))).flat(); } catch (e) { return json({ error: 'refused' }, 400); }
  const own = (await env.DB.prepare('SELECT site, at, os, kind, place, pages FROM visits ORDER BY at DESC LIMIT 60').all()).results;
  const all = read.flatMap((x) => x.visits.filter((v) => !v.mine).map((v) => ({ site: x.site.domain, at: new Date(v.at).toISOString(), os: v.os, kind: v.kind, place: v.place, pages: Object.keys(v.pages) })))
    .concat(own.map((v) => ({ ...v, pages: JSON.parse(v.pages) })))
    .map((v) => ({ ...v, pages: v.pages.slice(0, 4), more: Math.max(0, v.pages.length - 4) }))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const seen = {};
  return json({ latest: all.filter((v, i) => (seen[v.site] = (seen[v.site] || 0) + 1) <= 8 || i < 8) });
}

/* ---------- the counter for sites that don't run through Cloudflare ---------- */

// raafays.com and layaans.com send one line when a page is opened: which page. The country and the kind
// of device come with the request. No cookie, no name and no address is kept. A scrambled marker says
// "same visit" for half an hour and is then wiped.
const DATA_CENTRE = /amazon|google (cloud|llc)|google-cloud|microsoft|digitalocean|ovh|hetzner|linode|alibaba|tencent|oracle|contabo|vultr|choopa|leaseweb|datacamp|m247|colocrossing|scaleway/i;

function deviceFrom(ua) {
  if (/iPhone|iPod/.test(ua)) return { os: 'iOS', kind: 'mobile' };
  if (/iPad/.test(ua)) return { os: 'iOS', kind: 'tablet' };
  if (/Android/.test(ua)) return { os: 'Android', kind: /Mobile/.test(ua) ? 'mobile' : 'tablet' };
  if (/CrOS/.test(ua)) return { os: 'ChromeOS', kind: 'desktop' };
  if (/Windows/.test(ua)) return { os: 'Windows', kind: 'desktop' };
  if (/Macintosh/.test(ua)) return { os: 'MacOSX', kind: 'desktop' };
  return null;
}

async function hit(req, env) {
  const origin = req.headers.get('Origin') || '';
  const site = JSON.parse(env.SITES).find((s) => s.hits && origin === 'https://' + s.domain);
  const done = new Response(null, { status: 204, headers: site ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {} });
  const ua = req.headers.get('User-Agent') || '', ip = req.headers.get('CF-Connecting-IP'), dev = deviceFrom(ua);
  if (!site || !ip || !dev || NOT_PEOPLE.test(ua.replace(/https?:/g, '')) || DATA_CENTRE.test(req.cf?.asOrganization || '')) return done;
  const said = (await req.text()).slice(0, 200).replace(/\/(index\.html)?$/, '') || '/';
  const page = /^\/[A-Za-z0-9/_-]{0,120}$/.test(said) ? said : '/';
  const now = Date.now(), day = isoDay(now), place = /^[A-Z][A-Z0-9]$/.test(req.cf?.country || '') ? req.cf.country : 'XX';
  const id = await sha(['seen', env.SEAL, day, site.domain, network(ip), ua].join(' '));
  await env.DB.prepare('DELETE FROM seen WHERE last < ?1').bind(now - 1800000).run();
  const seen = await env.DB.prepare('SELECT n, visit FROM seen WHERE id = ?1').bind(id).first();
  if (seen && seen.n >= 200) return done;
  const mine = (await myNetworks(env)).includes(await label(env, ip)), fresh = seen ? 0 : 1;
  let visit = seen ? seen.visit : null;
  if (!mine && !visit) {
    visit = (await env.DB.prepare('INSERT INTO visits (site, at, os, kind, place, pages) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING n').bind(site.domain, new Date(now).toISOString(), dev.os, dev.kind, place, JSON.stringify([page])).first()).n;
  } else if (!mine) {
    const v = await env.DB.prepare('SELECT pages FROM visits WHERE n = ?1').bind(visit).first(), pages = v ? JSON.parse(v.pages) : [];
    if (v && !pages.includes(page) && pages.length < 30) await env.DB.prepare('UPDATE visits SET pages = ?2 WHERE n = ?1').bind(visit, JSON.stringify([...pages, page])).run();
  }
  const add = mine ? 0 : 1, key = '$."' + page + '"', spot = '$."' + place + '"';
  await env.DB.batch([
    env.DB.prepare('INSERT INTO seen (id, last, n, visit) VALUES (?1, ?2, 1, ?3) ON CONFLICT(id) DO UPDATE SET last = excluded.last, n = n + 1, visit = excluded.visit').bind(id, now, visit),
    env.DB.prepare("INSERT INTO days (site, day, visits, opens, phone, pages, mine, places) VALUES (?1, ?2, 0, 0, 0, '{}', 0, '{}') ON CONFLICT(site, day) DO NOTHING").bind(site.domain, day),
    env.DB.prepare('UPDATE days SET visits = visits + ?3, opens = opens + ?4, phone = phone + ?5, mine = mine + ?6, ' +
      'pages = CASE WHEN ?4 = 1 THEN json_set(pages, ?7, COALESCE(json_extract(pages, ?7), 0) + 1) ELSE pages END, ' +
      'places = CASE WHEN ?3 = 1 THEN json_set(places, ?8, COALESCE(json_extract(places, ?8), 0) + 1) ELSE places END WHERE site = ?1 AND day = ?2')
      .bind(site.domain, day, add * fresh, add, add * fresh * (dev.kind === 'mobile' ? 1 : 0), mine ? fresh : 0, key, spot)
  ]);
  return done;
}

/* ---------- what the page shows ---------- */

async function shop(env) {
  const [sums, first] = await env.SHOP.batch([
    env.SHOP.prepare("SELECT metric, SUM(total) AS n FROM shop_totals WHERE day >= date('now', '-29 days') GROUP BY metric"),
    env.SHOP.prepare("SELECT MIN(day) AS day FROM shop_totals WHERE day >= date('now', '-29 days')")
  ]);
  const n = Object.fromEntries(sums.results.map((r) => [r.metric, r.n]));
  const products = JSON.parse((await get(env, 'products')) || '[]');
  return {
    from: first.results[0]?.day || null,
    baskets: n.cart_started || 0,
    orders: n.whatsapp_click || 0,
    honeys: products.map((p) => ({ ...p, looks: n['interest_' + p.id] || 0, seconds: n['seconds_' + p.id] || 0, orders: n['checkout_' + p.id] || 0 }))
  };
}

// Names and prices come from the live shop, so a rename there shows here too.
async function readProducts(env) {
  const html = await (await fetch('https://dnrhoney.com/', { headers: { 'User-Agent': 'RaafaysTracker/1.0' } })).text();
  const out = [], seen = new Set();
  for (const m of html.matchAll(/data-buy="([a-z0-9-]+)"[^>]*?data-name="([^"]+)"[^>]*?data-size="([^"]+)"[^>]*?data-price="([^"]+)"/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ id: m[1], name: m[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'"), size: m[3], price: Number(m[4]) });
  }
  if (out.length) await put(env, 'products', JSON.stringify(out));
}

async function data(req, env) {
  const fresh = new URL(req.url).searchParams.get('fresh') === '1';
  const synced = await get(env, 'synced');
  const connected = !!(await get(env, 'token'));
  let stuck = false;
  const ip = req.headers.get('CF-Connecting-IP');
  if (ip) await addMine(env, await label(env, ip));
  if (fresh && connected && Date.now() - Date.parse(synced || 0) > 300000) {
    try { await sync(env, await readToken(env)); } catch (e) { stuck = true; }
  }
  const { results } = await env.DB.prepare("SELECT site, day, visits, phone, pages, mine, places FROM days WHERE day >= date('now', '-29 days') ORDER BY day").all();
  const sites = JSON.parse(env.SITES).map((s) => {
    const own = results.filter((r) => r.site === s.domain), pages = {}, places = {};
    own.forEach((r) => Object.entries(JSON.parse(r.places)).forEach(([c, n]) => { places[c] = (places[c] || 0) + n; }));
    own.forEach((r) => Object.entries(JSON.parse(r.pages)).forEach(([p, n]) => { pages[p] = (pages[p] || 0) + n; }));
    return {
      name: s.name, domain: s.domain, counted: !!(s.zone || s.hits), since: s.hits || null, shop: !!s.shop, places,
      days: own.map((r) => [r.day, r.visits, r.phone, r.mine]),
      pages: Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 6)
    };
  });
  let honey = null;
  try { honey = await shop(env); } catch (e) { honey = null; }
  return json({ today: isoDay(Date.now()), synced: fresh ? await get(env, 'synced') : synced, connected, stuck, sites, shop: honey,
    recount: connected && !!(await get(env, 'recount')), ask: connected && Date.now() > Number((await get(env, 'ask')) || 0) });
}

async function loads(domain) {
  for (let go = 0; go < 2; go++) {
    try {
      const r = await fetch('https://' + domain + '/', { signal: AbortSignal.timeout(7000), headers: { 'User-Agent': 'RaafaysTracker/1.0' } });
      if (r.ok) return true;
    } catch (e) { /* one more go */ }
  }
  return false;
}

async function up(env) {
  const list = JSON.parse(env.SITES);
  const ok = await Promise.all(list.map((s) => loads(s.domain)));
  return json({ up: Object.fromEntries(list.map((s, i) => [s.domain, ok[i]])) });
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: SHARE });
    const path = new URL(req.url).pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'GET' && path === '/state') {
      return json({ in: !!(await signedIn(req, env)), ready: !!(await get(env, 'pass')), salt: await get(env, 'salt') });
    }
    if (req.method === 'POST' && path === '/hit') return hit(req, env);
    let body = {};
    if (req.method === 'POST') {
      // A form on another website can't send this header.
      if (req.headers.get('X-Sites') !== '1') return json({ error: 'bad' }, 400);
      const text = await req.text();
      try { body = text.length < 4000 ? JSON.parse(text || '{}') : {}; } catch (e) { /* treated as empty */ }
      if (path === '/setup') return setup(body, env);
      if (path === '/login') return login(body, env);
    }
    const session = await signedIn(req, env);
    if (!session) return json({ error: 'signin' }, 401);
    if (req.method === 'GET' && path === '/data') return data(req, env);
    if (req.method === 'GET' && path === '/up') return up(env);
    if (req.method === 'GET' && path === '/latest') return latest(env);
    if (req.method === 'POST' && path === '/connect') return connect(body, env);
    if (req.method === 'POST' && path === '/recount') return recount(body, env);
    if (req.method === 'POST' && path === '/mine') return mine(body, env);
    if (req.method === 'POST' && path === '/logout') {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(session).run();
      return json({ ok: true });
    }
    return json({ error: 'missing' }, 404);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM seen WHERE last < ?1').bind(Date.now() - 1800000),
        env.DB.prepare('DELETE FROM visits WHERE at < ?1').bind(new Date(Date.now() - 7 * DAY).toISOString())
      ]);
      await readProducts(env).catch(() => {});
      const token = await readToken(env).catch(() => null);
      if (token) await sync(env, token);
    })());
  }
};
