// node --test tests/astra-ranks.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../api/astra-ranks.js'), 'utf8');
const origin = 'https://raafays.com';
const token = '0123456789abcdef0123456789abcdef';

function fixture() {
  let now = Date.parse('2026-06-01T22:59:00Z');
  const db = new Map();
  const cache = {
    async get(key) {
      const record = db.get(key);
      if (record?.expires > now) return structuredClone(record.value);
    },
    async set(key, value, { ttl }) {
      db.set(key, { expires: now + ttl * 1000, value: structuredClone(value) });
    }
  };
  const module = {};
  runInNewContext(source, {
    module, require: name => name === '@vercel/functions' ? { getCache: () => cache } : require(name),
    Date: { now: () => now }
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
  cache.get = async () => { throw new Error('private details'); };
  const failed = await call('board');
  assert.equal(failed.code, 503);
  assert(!failed.body.error.includes('private details'));
  const headers = { 'x-real-ip': '192.0.2.7' };
  for (let i = 0; i < 90; i++) await call('start', {}, headers);
  assert.equal((await call('start', {}, headers)).code, 429);
  advance(60);
  assert.equal((await call('start', {}, headers)).code, 200);
});
