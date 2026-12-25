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
function dayQuery(zones, days) {
  const parts = days.map((d, i) => `d${i}:httpRequestsAdaptiveGroups(limit:1000,orderBy:[count_DESC],filter:{datetime_geq:"${d}T00:00:00Z",datetime_leq:"${d}T23:59:59Z",edgeResponseContentTypeName:"html",edgeResponseStatus:200,clientCountryName:"GB"}){count sum{visits} avg{sampleInterval} dimensions{clientRequestPath userAgentBrowser clientDeviceType}}`);
  return `{viewer{zones(filter:{zoneTag_in:${JSON.stringify(zones)}}){zoneTag ${parts.join(' ')}}}}`;
}

function countDay(groups) {
  const out = { visits: 0, opens: 0, phone: 0, pages: {}, rough: false };
  for (const g of groups) {
    const d = g.dimensions;
    if (NOT_PEOPLE.test(d.userAgentBrowser || 'unknown') || NOT_PAGES.test(d.clientRequestPath)) continue;
    out.visits += g.sum.visits;
    out.opens += g.count;
    if (d.clientDeviceType === 'mobile') out.phone += g.sum.visits;
    const path = d.clientRequestPath.length > 1 ? d.clientRequestPath.replace(/\/$/, '') : '/';
    out.pages[path] = (out.pages[path] || 0) + g.count;
    if (g.avg.sampleInterval > 2.5) out.rough = true;
  }
  out.pages = Object.fromEntries(Object.entries(out.pages).sort((a, b) => b[1] - a[1]).slice(0, 15));
  return out;
}

async function fetchDays(env, token, days) {
  const sites = JSON.parse(env.SITES).filter((s) => s.zone);
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: dayQuery(sites.map((s) => s.zone), days) })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.data || j.errors?.length) throw new Error('Cloudflare said no: ' + (j.errors?.[0]?.message || r.status));
  const rows = [];
  for (const z of j.data.viewer.zones) {
    const site = sites.find((s) => s.zone === z.zoneTag);
    if (site) days.forEach((d, i) => rows.push({ site: site.domain, day: d, ...countDay(z['d' + i]) }));
  }
  if (!rows.length) throw new Error('That key can see no sites');
  return rows.filter((x) => !x.rough);
}

const saveDay = (env, x) => env.DB.prepare(
  'INSERT INTO days (site, day, visits, opens, phone, pages) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ' +
  'ON CONFLICT(site, day) DO UPDATE SET visits = excluded.visits, opens = excluded.opens, phone = excluded.phone, pages = excluded.pages'
).bind(x.site, x.day, x.visits, x.opens, x.phone, JSON.stringify(x.pages));

async function sync(env, token, back = 2) {
  for (let from = back; from >= 0; from -= 5) {
    const days = [];
    for (let i = from; i > from - 5 && i >= 0; i--) days.push(isoDay(Date.now() - i * DAY));
    const rows = await fetchDays(env, token, days);
    if (rows.length) await env.DB.batch(rows.map((x) => saveDay(env, x)));
  }
  await put(env, 'synced', new Date().toISOString());
}

async function connect(body, env) {
  const token = String(body.token || '').trim();
  if (!/^[A-Za-z0-9_-]{30,120}$/.test(token)) return json({ error: 'shape' }, 400);
  try { await sync(env, token, 2); } catch (e) { return json({ error: 'refused' }, 400); }
  await saveToken(env, token);
  return json({ ok: true });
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
  let connected = !!(await get(env, 'token')), stuck = false;
  if (fresh && connected && Date.now() - Date.parse(synced || 0) > 300000) {
    try { await sync(env, await readToken(env)); } catch (e) { stuck = true; }
  }
  const { results } = await env.DB.prepare("SELECT site, day, visits, opens, phone, pages FROM days WHERE day >= date('now', '-29 days') ORDER BY day").all();
  const sites = JSON.parse(env.SITES).map((s) => {
    const mine = results.filter((r) => r.site === s.domain), pages = {};
    mine.forEach((r) => Object.entries(JSON.parse(r.pages)).forEach(([p, n]) => { pages[p] = (pages[p] || 0) + n; }));
    return {
      name: s.name, domain: s.domain, counted: !!s.zone, shop: !!s.shop,
      days: mine.map((r) => [r.day, r.visits, r.phone]),
      pages: Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 6)
    };
  });
  let honey = null;
  try { honey = await shop(env); } catch (e) { honey = null; }
  return json({ today: isoDay(Date.now()), synced: fresh ? await get(env, 'synced') : synced, connected, stuck, sites, shop: honey });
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
    if (req.method === 'POST' && path === '/connect') return connect(body, env);
    if (req.method === 'POST' && path === '/logout') {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(session).run();
      return json({ ok: true });
    }
    return json({ error: 'missing' }, 404);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await readProducts(env).catch(() => {});
      const token = await readToken(env).catch(() => null);
      if (token) await sync(env, token);
    })());
  }
};
