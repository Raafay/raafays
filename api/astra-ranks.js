const { createHash, randomBytes } = require('node:crypto');
const { getCache } = require('@vercel/functions');

const prefix = 'raafays-astra-v1-';
const origins = new Set(['https://raafays.com', 'https://www.raafays.com', 'https://raafays.vercel.app']);
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' });
const callsigns = ['Swift', 'Rook', 'Hawk', 'Raven', 'Kite', 'Kestrel', 'Owl', 'Falcon'];
const queues = new Map();
const bursts = new Map();

function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { gameStatus: status });
}

// Best-effort per-instance burst control. Never write addresses to the cache.
function limit(req, now) {
  const ip = req.headers['x-real-ip'] || req.socket?.remoteAddress;
  if (!ip) return;
  const minute = Math.floor(now / 60000);
  const prev = bursts.get(ip);
  const hits = prev?.minute === minute ? prev.hits + 1 : 1;
  check(hits <= 90, 429, 'Try again in a minute.');
  if (bursts.size >= 2048) bursts.delete(bursts.keys().next().value);
  bursts.set(ip, { minute, hits });
}

function alias(id) {
  return callsigns[parseInt(id[0], 16) % callsigns.length] + ' ' + id.slice(1, 6).toUpperCase();
}

// Runtime Cache is temporary and regional. Use short-lived daily buckets
// to reduce concurrent writes, with one queue per bucket on each instance.
const buckets = [0, 1, 2, 3];
async function serial(key, task) {
  const prior = queues.get(key) || Promise.resolve();
  const next = prior.catch(() => {}).then(task);
  queues.set(key, next);
  try { return await next; }
  finally { if (queues.get(key) === next) queues.delete(key); }
}

async function publish(cache, key, id, metres) {
  const scores = await cache.get(key) || {};
  if (scores[id] >= metres) return;
  check(scores[id] || Object.keys(scores).length < 8192, 503, 'Today’s board is full.');
  scores[id] = metres;
  await cache.set(key, scores, { ttl: 26 * 3600 });
}

async function board(cache, keys, day, id) {
  const parts = await Promise.all(keys.map(key => cache.get(key)));
  const rows = parts.flatMap(part => Object.entries(part || {}));
  rows.sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const top = [];
  let me = { rank: null, alias: alias(id), metres: 0 };
  let rank = 0;
  for (let i = 0; i < rows.length; i++) {
    const [rider, metres] = rows[i];
    if (i === 0 || metres !== rows[i - 1][1]) rank = i + 1;
    if (i < 10 || rider === id) {
      const entry = { rank, alias: alias(rider), metres };
      if (i < 10) top.push(entry);
      if (rider === id) me = entry;
    }
  }
  return { day, top, me, count: rows.length };
}

async function respond(cache, { action, token, run, metres }, now) {
  check(typeof token === 'string' && /^[a-f0-9]{32}$/.test(token), 400, 'Invalid rider.');
  const id = createHash('sha256').update(prefix + token).digest('hex').slice(0, 32);
  const sessionKey = prefix + 'ride-' + id;
  const day = calendar.format(now);
  const keys = buckets.map(n => prefix + day + '-' + n);
  const key = keys[parseInt(id[0], 16) % keys.length];

  if (action === 'board') return board(cache, keys, day, id);
  if (action === 'start') {
    const ride = { run: randomBytes(16).toString('hex'), since: now };
    await cache.set(sessionKey, ride, { ttl: 86400 });
    return { run: ride.run, alias: alias(id) };
  }
  check(action === 'finish' && typeof run === 'string' && /^[a-f0-9]{32}$/.test(run), 400, 'Invalid ride.');
  check(Number.isSafeInteger(metres) && metres > 0, 400, 'Invalid distance.');
  await serial(key, async () => {
    const ride = await cache.get(sessionKey);
    check(ride && ride.run === run, 409, 'Ride expired. Start another run.');
    // Allow a retry of the same result if the first response was lost.
    check(!ride.day || (ride.day === day && ride.metres === metres), 409, 'Ride already posted.');
    const seconds = (now - ride.since) / 1000;
    check(seconds >= 0 && seconds <= 86400, 409, 'Ride expired.');
    // Maximum bike speed plus three seconds of network/startup allowance.
    check(metres <= (seconds + 3) * 185 * 0.44704, 422, 'Distance exceeds elapsed time.');
    if (!ride.day) await cache.set(sessionKey, { ...ride, day, metres }, { ttl: 600 });
    await publish(cache, key, id, metres);
  });
  const result = await board(cache, keys, day, id);
  check(result.me.metres >= metres, 503, 'Score not confirmed. Try again.');
  return result;
}

module.exports = async (req, res) => {
  const origin = req.headers.origin;
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Origin');
  if (origin && !origins.has(origin)) return res.status(403).json({ error: 'Origin not allowed.' });
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '3600');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    check(req.method === 'POST', 405, 'Use POST.');
    check(/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''), 415, 'Use JSON.');
    check(JSON.stringify(req.body || {}).length <= 512, 413, 'Request too large.');
    const now = Date.now();
    limit(req, now);
    return res.status(200).json(await respond(getCache(), req.body || {}, now));
  } catch (error) {
    return res.status(error.gameStatus || 503).json({
      error: error.gameStatus ? error.message : 'Rankings unavailable. Try again.'
    });
  }
};
