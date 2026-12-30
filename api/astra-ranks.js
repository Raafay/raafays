const { createHash, createHmac, randomBytes } = require('node:crypto');
const { getCache } = require('@vercel/functions');
const store = require('../lib/astra-store.js');

const prefix = 'raafays-astra-v1-';
const origins = new Set(['https://raafays.com', 'https://www.raafays.com', 'https://raafays.vercel.app']);
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' });
const callsigns = ['Swift', 'Rook', 'Hawk', 'Raven', 'Kite', 'Kestrel', 'Owl', 'Falcon'];
const distances = { endless: 0, m62: 172200, a406: 41360, m25: 188293 };
const speeds = { r7: 139, bmw: 188.3, golf: 168, rs3: 186.4, '812': 211.3, agera: 277.87 };
const bursts = new Map();
const ipKey = process.env.ASTRA_IP_SECRET || randomBytes(32);

function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { gameStatus: status });
}

// The private network tag is never an authentication credential. Tokens
// distinguish people on the same network and survive a change of address.
// ASTRA_IP_SECRET makes the HMAC stable across instances when configured.
function limit(req, now) {
  const ip = req.headers['x-real-ip'] || req.socket?.remoteAddress;
  if (!ip) return null;
  const tag = createHmac('sha256', ipKey).update(prefix + ip).digest('hex');
  const minute = Math.floor(now / 60000);
  const prev = bursts.get(tag);
  const hits = prev?.minute === minute ? prev.hits + 1 : 1;
  const claims = (prev?.minute === minute ? prev.claims : 0) + Number(req.body?.action === 'claim');
  check(hits <= 90 && claims <= 15, 429, 'Try again in a minute.');
  if (bursts.size >= 2048) bursts.delete(bursts.keys().next().value);
  bursts.set(tag, { minute, hits, claims });
  return tag;
}

function alias(id) {
  return callsigns[parseInt(id[0], 16) % callsigns.length] + ' ' + id.slice(1, 6).toUpperCase();
}

// Game names follow current-style GB letter positions and released age
// codes. No lookup of actual vehicles or registered keepers is performed.
function normalise(value, day) {
  const input = typeof value === 'string' ? value.trim() : '';
  const parts = /^([A-HJ-PR-Y]{2})([0-9]{2}) ?([A-HJ-PR-Z]{3})$/i.exec(input);
  check(parts, 400, 'Use a UK plate like AB12 CDE. No I or Q, or Z in the first two letters.');
  const year = Number(day.slice(2, 4)), month = Number(day.slice(5, 7)), age = Number(parts[2]);
  const spring = year - Number(month < 3), autumn = year + 50 - Number(month < 9);
  check((age >= 2 && age <= spring) || (age >= 51 && age <= autumn), 400,
    'Choose a UK age code from 02–' + spring + ' or 51–' + autumn + '.');
  return (parts[1] + parts[2] + ' ' + parts[3]).toUpperCase();
}

const riderKey = id => prefix + 'rider-' + id;
const plateKey = plate => prefix + 'plate-' + plate.replace(' ', '');
async function claim(db, id, plate, tag, now) {
  await db.change([plateKey(plate), riderKey(id)], [0, 0], ([owner, rider]) => {
    check(!owner || owner === id, 409, 'That plate is taken. Try another.');
    check(!rider || rider.plate === plate, 409, 'This rider already has a plate.');
    if (owner && rider) return;
    return [id, rider || { plate, tag, registered: now }];
  });
}

async function profile(db, id) {
  const [rider] = await db.read([riderKey(id)]);
  let plate = null;
  if (rider) {
    const [owner] = await db.read([plateKey(rider.plate)]);
    if (owner === id) plate = rider.plate;
  }
  return { plate, alias: plate || alias(id), durable: db.durable };
}

async function board(db, keys, day, id, meAlias, timed) {
  const parts = await db.read(keys);
  const rows = parts.flatMap(part => Object.entries(part || {})).map(([rider, raw]) => {
    // Keep existing pre-plate scores on today's original endless board.
    const score = typeof raw === 'number' ? { metres: raw, alias: alias(rider) } : raw;
    return { rider, score, value: timed ? score.ms : -score.metres };
  });
  rows.sort((a, b) => a.value - b.value || a.rider.localeCompare(b.rider));
  const top = [];
  let me = { rank: null, alias: meAlias, metres: 0, ...(timed && { ms: null }) };
  let rank = 0;
  for (let i = 0; i < rows.length; i++) {
    const { rider, value, score } = rows[i];
    if (i === 0 || value !== rows[i - 1].value) rank = i + 1;
    if (i < 10 || rider === id) {
      const entry = { rank, ...score };
      if (i < 10) top.push(entry);
      if (rider === id) me = entry;
    }
  }
  return { day, top, me, count: rows.length };
}

async function respond(db, data, now, tag) {
  const { action, token, run, metres, ms, route = 'endless', vehicle = null, crashes = 0 } = data;
  check(typeof token === 'string' && /^[a-f0-9]{32}$/.test(token), 400, 'Invalid rider.');
  const id = createHash('sha256').update(prefix + token).digest('hex').slice(0, 32);
  const day = calendar.format(now);
  if (action === 'claim') {
    const plate = normalise(data.plate, day);
    await claim(db, id, plate, tag, now);
    const result = await profile(db, id);
    check(result.plate === plate, 409, 'Plate not confirmed. Try again.');
    return result;
  }
  if (action === 'profile') return profile(db, id);

  check(typeof route === 'string' && Object.hasOwn(distances, route), 400, 'Unknown route.');
  check(vehicle === null || (typeof vehicle === 'string' && Object.hasOwn(speeds, vehicle)), 400, 'Unknown vehicle.');
  const timed = route !== 'endless';
  const sessionKey = prefix + 'ride-' + id;
  const keys = [0, 1, 2, 3].map(n => prefix + (timed ? route + '-' : '') + day + '-' + n);
  const key = keys[parseInt(id[0], 16) % keys.length];
  const rider = await profile(db, id);
  if (action === 'board') return board(db, keys, day, id, rider.alias, timed);
  if (action === 'start') {
    const ride = { run: randomBytes(16).toString('hex'), since: now, route, vehicle };
    await db.set(sessionKey, ride, 86400);
    return { run: ride.run, alias: rider.alias };
  }
  check(action === 'finish' && typeof run === 'string' && /^[a-f0-9]{32}$/.test(run), 400, 'Invalid ride.');
  check(Number.isSafeInteger(metres) && metres > 0, 400, 'Invalid distance.');
  if (timed) {
    check(metres === distances[route], 422, 'Finish the full route.');
    check(Number.isSafeInteger(ms) && ms > 0 && Number.isSafeInteger(crashes) && crashes >= 0 && crashes < 10000,
      422, 'Invalid finish time.');
  }
  await db.change([sessionKey, key], [600, 26 * 3600], ([ride, old]) => {
    check(ride && ride.run === run, 409, 'Ride expired. Start another run.');
    check((ride.route || 'endless') === route && (ride.vehicle ?? null) === vehicle, 409, 'Route or vehicle changed.');
    check(rider.plate || (!timed && !vehicle), 403, 'Claim a plate to post this ride.');
    check(!ride.day || (ride.day === day && ride.metres === metres &&
      (!timed || (ride.ms === ms && ride.crashes === crashes))), 409, 'Ride already posted.');
    const elapsed = now - ride.since;
    check(elapsed >= 0 && elapsed <= 86400000, 409, 'Ride expired.');
    const moving = timed ? ms - crashes * 10000 : elapsed + 3000;
    const mph = vehicle ? speeds[vehicle] : timed ? speeds.r7 : 185;
    check(moving <= elapsed + 3000 && metres <= (moving / 1000) * mph * 0.44704 + (timed ? 1 : 0),
      422, 'Distance exceeds elapsed time.');
    const prior = old?.[id];
    const better = !prior || (timed ? ms < prior.ms : metres > (prior.metres ?? prior));
    check(prior || Object.keys(old || {}).length < 8192, 503, 'Today’s board is full.');
    const score = { alias: rider.alias, metres, ...(timed && { ms }), ...(vehicle && { vehicle }) };
    const receipt = { ...ride, day, metres, ...(timed && { ms, crashes }) };
    return [receipt, { ...old, [id]: better ? score : prior }];
  });
  const result = await board(db, keys, day, id, rider.alias, timed);
  check(result.me.rank && (timed ? result.me.ms <= ms : result.me.metres >= metres),
    503, 'Score not confirmed. Try again.');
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
    const tag = limit(req, now);
    const db = store(getCache, process.env, fetch);
    return res.status(200).json(await respond(db, req.body || {}, now, tag));
  } catch (error) {
    return res.status(error.gameStatus || 503).json({
      error: error.gameStatus ? error.message : 'Rankings unavailable. Try again.'
    });
  }
};
