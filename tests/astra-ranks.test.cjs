// node --test tests/astra-ranks.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../api/astra-ranks.js'), 'utf8');
const origin = 'https://raafays.com';
const token = '0123456789abcdef0123456789abcdef';

function fixture(env = {}, fetch = undefined) {
  let now = Date.parse('2026-06-01T22:59:00Z');
  const db = new Map();
  const cache = {
    async get(key) {
      const record = db.get(key);
      if (record?.expires > now) return structuredClone(record.value);
    },
    async set(key, value, { ttl }) {
      db.set(key, { expires: now + (ttl ?? Infinity) * 1000, value: structuredClone(value) });
    }
  };
  const module = {};
  runInNewContext(source, {
    module, require: name => name === '@vercel/functions' ? { getCache: () => cache } : require(name),
    Date: { now: () => now }, process: { env }, fetch
  });
  async function call(action, data = {}, headers = {}, method = 'POST') {
    const req = { method, body: { token, action, ...data }, headers: { origin, 'content-type': 'application/json', ...headers } };
    const res = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      status(code) { this.code = code; return this; },
      json(body) { this.body = structuredClone(body); return this; },
      end() { return this; }
    };
    return module.exports(req, res);
  }
  return { call, advance: seconds => { now += seconds * 1000; }, db, cache };
}

test('CORS, JSON and method guards', async () => {
  const { call } = fixture();
  const preflight = await call('', {}, {}, 'OPTIONS');
  assert.equal(preflight.code, 204);
  assert.equal(preflight.headers['Access-Control-Allow-Origin'], origin);
  assert.equal(preflight.headers['Cache-Control'], 'private, no-store');
  assert.equal((await call('board', {}, { origin: 'https://outside.invalid' })).code, 403);
  assert.equal((await call('board', {}, {}, 'GET')).code, 405);
  assert.equal((await call('start', {}, { 'content-type': 'text/plain' })).code, 415);
  assert.equal((await call('board', { extra: 'x'.repeat(513) })).code, 413);
  assert.equal((await call('board', { token: 'short' })).code, 400);
  assert.equal((await call('other')).code, 400);
});

test('no leaderboard entry before opt-in, no token or free text displayed, best only', async () => {
  const { call, db, advance } = fixture();
  const guest = (await call('start')).body;
  assert.equal((await call('finish', { run: guest.run, metres: 75 })).code, 403);
  await call('claim', { plate: 'WY24 BGP' });
  const { run, alias } = (await call('start')).body;
  const initial = (await call('board')).body;
  assert.deepEqual(initial, { day: '2026-06-01', top: [], me: { rank: null, alias, metres: 0 }, count: 0 });
  advance(10);
  const score = (await call('finish', { run, metres: 620, alias: '<script>' })).body;
  assert.deepEqual(score.top, [{ rank: 1, alias, metres: 620 }]);
  assert.deepEqual(score.me, score.top[0]);
  assert(!JSON.stringify(score).includes(token));
  assert(!JSON.stringify([...db]).includes(token));
  assert.deepEqual((await call('finish', { run, metres: 620 })).body, score);
  assert.equal((await call('finish', { run, metres: 621 })).code, 409);
  const next = (await call('start')).body;
  assert.equal(next.alias, alias);
  assert.notEqual(next.run, run);
  assert.deepEqual((await call('finish', { run: next.run, metres: 160 })).body, score);
  const third = (await call('start')).body;
  advance(10);
  assert.equal((await call('finish', { run: third.run, metres: 850 })).body.me.metres, 850);
});

test('reject swapped runs, expired sessions, malformed or implausible distances', async () => {
  const { call, advance } = fixture();
  await call('claim', { plate: 'WY24 BGP' });
  const { run } = (await call('start')).body;
  for (const metres of [0, -1, 7.5, '7', null, 1e20]) {
    assert.equal((await call('finish', { run, metres })).code, 400);
  }
  assert.equal((await call('finish', { run, metres: 249 })).code, 422);
  assert.equal((await call('finish', { run, metres: 100, token: 'f'.repeat(32) })).code, 409);
  advance(5);
  assert.equal((await call('finish', { run, metres: 662 })).code, 422);
  assert.equal((await call('finish', { run, metres: 661 })).code, 200);
  const next = (await call('start')).body;
  assert.equal((await call('finish', { run, metres: 661 })).code, 409);
  advance(86401);
  assert.equal((await call('finish', { run: next.run, metres: 50 })).code, 409);
});

test('concurrent runs, tied ranks and own position beyond top ten', async () => {
  const { call, advance } = fixture();
  const tokens = Array.from({ length: 25 }, (_, i) => i.toString(16).padStart(32, '0'));
  await Promise.all(tokens.map((token, i) => call('claim', { token, plate: 'YK' + (51 + i) + ' AAA' })));
  const runs = await Promise.all(tokens.map(token => call('start', { token })));
  advance(20);
  const results = await Promise.all(runs.map(({ body }, i) => call('finish', {
    token: tokens[i], run: body.run, metres: 1500 - Math.floor(i / 2) * 50
  })));
  assert(results.every(({ code }) => code === 200));
  const { top, me, count } = (await call('board', { token: tokens.at(-1) })).body;
  assert.equal(count, 25);
  assert.deepEqual(top.map(row => row.rank), [1, 1, 3, 3, 5, 5, 7, 7, 9, 9]);
  assert.equal(me.rank, 25);
});

test('London midnight resets even during BST, without accepting an old receipt', async () => {
  const { call, advance } = fixture();
  await call('claim', { plate: 'WY24 BGP' });
  const { run } = (await call('start')).body;
  const score = { run, metres: 125 };
  assert.equal((await call('finish', score)).body.count, 1);
  advance(60);
  const { count, day } = (await call('board')).body;
  assert.equal(count, 0);
  assert.equal(day, '2026-06-02');
  assert.equal((await call('finish', score)).code, 409);
});

test('service failure returns a generic error, burst cap recovers', async () => {
  const { call, advance, cache } = fixture();
  const normalGet = cache.get;
  cache.get = async () => { throw new Error('private details'); };
  const failed = await call('board');
  assert.equal(failed.code, 503);
  assert(!failed.body.error.includes('private details'));
  cache.get = normalGet;
  const headers = { 'x-real-ip': '192.0.2.7' };
  for (let i = 0; i < 90; i++) await call('start', {}, headers);
  assert.equal((await call('start', {}, headers)).code, 429);
  advance(60);
  assert.equal((await call('start', {}, headers)).code, 200);
});

const ip = { 'x-real-ip': '192.0.2.7' };
const other = 'f'.repeat(32);

test('normalised current-style plates, HMAC-only private metadata, no automatic publication', async () => {
  const { call, db } = fixture();
  assert.equal((await call('profile')).body.plate, null);
  for (const plate of ['ZZ26 ABC', 'AJ27 ABC', 'AJ76 ABC', 'KC01 ABC', 'AB50 AAA', 'AB12 IQQ', 'AB12 XYZ+', 'AB 99', 1, 'AB12 Aß']) {
    assert.equal((await call('claim', { plate }, ip)).code, 400, String(plate));
  }
  const claimed = await call('claim', { plate: '  yk26xyz ' }, ip);
  assert.equal(claimed.code, 200);
  assert.deepEqual(claimed.body, { plate: 'YK26 XYZ', alias: 'YK26 XYZ', durable: false });
  assert.equal((await call('claim', { plate: 'YK26 XYZ' }, ip)).code, 200);
  assert.equal((await call('claim', { plate: 'AB12 CDE' }, ip)).code, 409);
  assert.equal((await call('claim', { plate: 'yk26 xyz', token: other }, ip)).code, 409);
  assert.equal((await call('claim', { plate: 'yk26 xyz', token: other }, { 'x-real-ip': '192.0.2.9' })).code, 409);
  assert.equal((await call('claim', { plate: 'AB51 CDE', token: other }, { 'x-real-ip': '192.0.2.9' })).code, 200);
  assert.equal((await call('profile', {}, { 'x-real-ip': '192.0.2.4' })).body.plate, 'YK26 XYZ');
  assert.equal((await call('board')).body.count, 0);
  assert(!JSON.stringify([...db]).includes(ip['x-real-ip']));
  assert(!JSON.stringify([...db]).includes(token));
  const profile = [...db.values()].find(row => row.value.plate === 'YK26 XYZ');
  assert.match(profile.value.tag, /^[a-f0-9]{64}$/);
  const { run } = (await call('start', { vehicle: 'r7' })).body;
  const board = (await call('finish', { run, vehicle: 'r7', metres: 100 })).body;
  assert.deepEqual(board.top[0], { rank: 1, alias: 'YK26 XYZ', vehicle: 'r7', metres: 100 });
  assert(!JSON.stringify(board).includes(profile.value.tag));
});

test('parallel claims enforce uniqueness in both directions', async () => {
  const { call } = fixture();
  const requests = Array.from({ length: 12 }, (_, i) => ({ token: i.toString(16).padStart(32, '0'), plate: 'YK12 AAA' }));
  const answers = await Promise.all(requests.map(data => call('claim', data, ip)));
  assert.equal(answers.filter(r => r.code === 200).length, 1);
  assert.equal(answers.filter(r => r.code === 409).length, 11);
  const profiles = await Promise.all(requests.map(({ token }) => call('profile', { token })));
  assert.equal(profiles.filter(r => r.body.plate).length, 1);
  const twoNames = await Promise.all(['LA15 ALZ', 'YK16 BBX'].map(plate => call('claim', { plate })));
  assert.deepEqual(twoNames.map(r => r.code).sort(), [200, 409]);
});

test('routes, elapsed limits, crash penalties, expired and re-used runs', async () => {
  const { call, advance } = fixture();
  const race = { route: 'a406', vehicle: 'bmw' };
  const { run } = (await call('start', race)).body;
  const finish = data => call('finish', { ...race, run, ms: 620000, crashes: 2, metres: 41360, ...data });
  assert.equal((await finish()).code, 403);
  await call('claim', { plate: 'LK75 AAZ' });
  assert.equal((await finish()).code, 422); // Race clock ahead of wall time
  advance(600);
  assert.equal((await finish({ vehicle: 'golf' })).code, 409);
  assert.equal((await finish({ route: 'endless' })).code, 409);
  assert.equal((await finish({ route: 'm25', metres: 188293 })).code, 409);
  assert.equal((await finish({ crashes: -1 })).code, 422);
  assert.equal((await finish({ crashes: 20 })).code, 422); // Too little travelling time
  assert.equal((await finish({ ms: 1000 })).code, 422);
  assert.equal((await finish({ metres: 40000 })).code, 422);
  assert.equal((await finish({ ms: 620000.1 })).code, 422);
  assert.equal((await finish({})).code, 200);
  assert.equal((await finish({})).code, 200);
  assert.equal((await finish({ ms: 600000 })).code, 409);
  assert.equal((await call('board')).body.count, 0);
  assert.equal((await call('board', { route: 'm62' })).body.count, 0);
  assert.equal((await call('board', race)).body.me.ms, 620000);
  assert.equal((await call('board', { route: 'constructor' })).code, 400);
  assert.equal((await call('start', { vehicle: 'driver' })).code, 400);
  await call('start', race);
  assert.equal((await finish({})).code, 409);
});

test('each timed route ranks fastest first, preserving personal best and tied places', async () => {
  for (const [route, metres] of Object.entries({ m62: 172200, a406: 41360, m25: 188293 })) {
    const { call, advance } = fixture();
    const riders = ['AB02 CDE', 'YK12 AAZ', 'YT26 CDR'].map((plate, i) => ({
      token: String(i).repeat(32), plate, route, vehicle: 'agera'
    }));
    await Promise.all(riders.map(r => call('claim', r)));
    const rides = await Promise.all(riders.map(r => call('start', r)));
    advance(2000);
    const submits = await Promise.all(riders.map((r, i) => call('finish', {
      ...r, run: rides[i].body.run, metres, ms: [1888000, 1830000, 1830000][i]
    })));
    assert(submits.every(res => res.code === 200));
    const { run } = (await call('start', riders[0])).body;
    advance(2100);
    const { body } = await call('finish', { ...riders[0], run, metres, ms: 2100000 });
    assert.equal(body.me.ms, 1888000);
    assert.deepEqual(body.top.map(r => r.rank), [1, 1, 3]);
    assert.deepEqual(body.top.map(r => r.ms), [1830000, 1830000, 1888000]);
  }
});

test('Redis conflict retries across two independent handlers, no cache fallback during an outage', async () => {
  const env = { UPSTASH_REDIS_REST_URL: 'https://example.invalid', UPSTASH_REDIS_REST_TOKEN: 'fixture' };
  const rows = new Map();
  let conflicts = 0;
  // Mock the REST transaction so simultaneous MGET reads race the same EVAL.
  async function redis(url, options) {
    const [op, ...args] = JSON.parse(options.body);
    let result;
    if (op === 'MGET') result = args.map(key => rows.get(key) ?? null);
    if (op === 'SET') { rows.set(args[0], args[1]); result = 'OK'; }
    if (op === 'EVAL') {
      const [, n, ...kv] = args;
      const keys = kv.slice(0, n);
      if (keys.every((key, i) => (rows.get(key) || '') === kv[n + i])) {
        keys.forEach((key, i) => rows.set(key, kv[2 * n + i]));
        result = 1;
      } else { conflicts++; result = 0; }
    }
    return { ok: true, json: async () => ({ result }) };
  }
  const a = fixture(env, redis), b = fixture(env, redis);
  const results = await Promise.all([
    a.call('claim', { plate: 'AB12 CDE' }), b.call('claim', { token: other, plate: 'AB12 CDE' })
  ]);
  assert.deepEqual(results.map(r => r.code).sort(), [200, 409]);
  assert(conflicts > 0);
  assert.equal(results.find(r => r.code === 200).body.durable, true);
  assert.equal((await b.call('profile')).body.plate, 'AB12 CDE');
  const { run } = (await a.call('start', { vehicle: 'rs3' })).body;
  assert.equal((await b.call('finish', { run, vehicle: 'rs3', metres: 100 })).body.me.metres, 100);
  const down = fixture(env, async () => ({ ok: false }));
  assert.equal((await down.call('claim', { plate: 'AB12 CDE' })).code, 503);
  assert.equal(down.db.size, 0);
});
