const { randomInt, randomBytes } = require('node:crypto');
const words = require('../lib/words.js');

const queues = new Map();
const ttl = 10800;
const id = () => randomBytes(8).toString('hex');
const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const roomCode = () => Array.from({length:5}, () => letters[randomInt(letters.length)]).join('');
function requireThat(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), {gameStatus:status});
}

function lobby(room) {
  room.phase = 'lobby';
  room.first = room.imposter = room.ballot = room.card = null;
  room.votes = {};
}

function view(room, me) {
  const {code, phase, players, round, first, imposter, votes, card} = room;
  const result = phase === 'result';
  const tally = pid => Object.values(votes).filter(v => v === pid).length;
  return {
    code, phase, round, first, host:players[0].id, me:me.id,
    players:players.map(({id,name}) => ({id,name,voted:!!votes[id],votes:result ? tally(id) : undefined})),
    votedFor:votes[me.id] || null,
    word:card && (result || imposter !== me.id) ? card[0] : undefined,
    hint:card && !result && imposter === me.id ? card[1] : undefined,
    imposter:result ? imposter : undefined,
    caught:result ? players.every(p => p.id === imposter || tally(p.id) < tally(imposter)) : undefined
  };
}

async function game(cache, code, data) {
  const {action, token, target, round} = data;
  const key = 'raafays-imposter-v1-' + code;
  const name = typeof data.name === 'string' ? data.name.replace(/\s+/g,' ').trim() : '';
  const joining = action === 'create' || action === 'join';
  const memberKey = key + '-' + token;
  let room = await cache.get(key);
  let changed = false;
  if (action === 'create') {
    requireThat(!room, 'Please try creating a room again.', 409);
    room = {code, players:[], round:0, used:[], removed:[]};
    lobby(room);
  }
  requireThat(room && room.players && (room.players.length || action === 'create'), 'Room not found. Check the code.', 404);
  let me = room.players.find(p => p.token === token);
  // Concurrent joins can land on separate instances. A short-lived receipt
  // lets the next lobby sync restore a seat lost to a competing room write.
  const retry = !me && action === 'sync' && room.phase === 'lobby' &&
    !room.removed.includes(token) && await cache.get(memberKey);
  if (!me && (joining || retry)) {
    const nickname = joining ? name : retry.name;
    requireThat(nickname && nickname.length <= 24 && !/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(nickname), 'Enter a name of up to 24 characters.');
    requireThat(room.phase === 'lobby', 'Round in progress. Ask the host to return to the lobby.', 409);
    requireThat(room.players.length < 10, 'This room is full.', 409);
    requireThat(!room.players.some(p => p.name.toLowerCase() === nickname.toLowerCase()), 'That name is taken. Try another.', 409);
    me = {id:retry ? retry.id : id(), name:nickname, token};
    room.removed = room.removed.filter(t => t !== token);
    room.players.push(me);
    changed = true;
  }
  requireThat(me, 'You are no longer in this room.', 403);
  const host = room.players[0].id === me.id;
  const player = room.players.find(p => p.id === target);
  if (['start','open','finish','lobby','kick'].includes(action)) requireThat(host, 'Only the host can do that.', 403);
  if (['start','open','vote','finish','lobby','kick'].includes(action) && round != null)
    requireThat(room.round === round, 'The round has changed.', 409);

  if (action === 'leave' || action === 'kick') {
    const out = action === 'leave' ? me : player;
    if (action === 'kick') requireThat(room.phase === 'lobby' && out && out !== me, 'Choose another player in the lobby.');
    room.removed = [...room.removed.slice(-19),out.token];
    room.players = room.players.filter(p => p !== out);
    lobby(room);
    changed = true;
  } else if (action === 'start') {
    requireThat(['lobby','result'].includes(room.phase), 'The round has already started.');
    requireThat(room.players.length >= 3, 'You need at least 3 players.');
    if (room.used.length >= words.length) room.used = [];
    const choices = words.map((_,i) => i).filter(i => !room.used.includes(i));
    const pick = choices[randomInt(choices.length)];
    room.used.push(pick);
    room.card = words[pick];
    room.imposter = room.players[randomInt(room.players.length)].id;
    room.first = room.players[randomInt(room.players.length)].id;
    room.round++;
    room.ballot = id();
    room.votes = {};
    room.phase = 'play';
    changed = true;
  } else if (action === 'lobby') {
    lobby(room);
    changed = true;
  } else if (action === 'open') {
    requireThat(room.phase === 'play', 'Start a round first.');
    room.phase = 'vote';
    changed = true;
  } else if (action === 'finish' || action === 'vote') {
    requireThat(room.phase === 'vote', 'Voting is closed.', 409);
    if (action === 'vote') requireThat(player && player !== me, 'Choose another player.');
  } else requireThat(joining || action === 'sync', 'Unknown action.');

  // Each phone writes only its own ballot, even across separate function instances.
  if (room.phase === 'vote' && action !== 'open') {
    const ballotKey = pid => key + '-' + room.ballot + '-' + pid;
    await Promise.all(room.players.map(async p => {
      const vote = await cache.get(ballotKey(p.id));
      if (vote) room.votes[p.id] = vote;
      else if (action === 'vote' && p.id === me.id) {
        await cache.set(ballotKey(p.id), target, {ttl});
        room.votes[p.id] = target;
      }
    }));
    if (action === 'finish' || room.players.every(p => room.votes[p.id])) {
      room.phase = 'result';
      changed = true;
    }
  }
  if (changed) {
    await Promise.all([
      cache.set(key, room, {ttl}),
      action === 'join' && cache.set(memberKey, {name:me.name,id:me.id}, {ttl:30})
    ]);
  }
  return action === 'leave' ? {left:true} : view(room,me);
}

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  // The public game is served by GitHub Pages. Only its own origins need CORS.
  const origin = req.headers?.origin;
  const allowed = origin === 'https://raafays.com' || origin === 'https://www.raafays.com';
  res.setHeader('Vary', 'Origin');
  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '3600');
  }
  if (req.method === 'OPTIONS') return res.status(allowed ? 204 : 403).end();
  try {
    requireThat(req.method === 'POST', 'Use POST.', 405);
    const data = req.body || {};
    requireThat(typeof data.token === 'string' && /^[a-f0-9]{32}$/i.test(data.token), 'Invalid player session.');
    const code = data.action === 'create' ? roomCode() : data.code;
    requireThat(typeof code === 'string' && /^[A-Z]{5}$/.test(code), 'Enter the five-letter code.');
    const { getCache } = require('@vercel/functions');
    const cache = getCache();
    const prior = queues.get(code) || Promise.resolve();
    const run = prior.catch(() => {}).then(() => game(cache,code,data));
    queues.set(code,run);
    try {
      return res.status(200).json(await run);
    } finally {
      if (queues.get(code) === run) queues.delete(code);
    }
  } catch (err) {
    return res.status(err.gameStatus || 503).json({error:err.gameStatus ? err.message : 'Room unavailable. Try again.'});
  }
};
