// The rankings behind Eastbound, at raafays.com/single-player.
// The first half is the endless ride: one best score per rider, for all time and for each week. It stores the name they
// typed, the score and a scrambled number for their phone, and nothing else about them.
// The second half is the three real roads: number plates, timed rides, high scores and both rankings. See further down.
// SECRET (signs the tickets) and RUDE (names it won't take) live in Cloudflare, not here.
import { check, MOST as PLATES } from '../plates.js'
import { ROADS, BIKES, SLICE } from '../stops.js'
import { timed } from '../places.js'
const enc = new TextEncoder(), HOUR = 3600000
const SITE = /^https:\/\/((www\.)?raafays\.(com|co\.uk)|raafays\.vercel\.app)$/ // raafays.vercel.app is the spare copy of the site
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('')
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
class Say extends Error { constructor(text, status = 400, about) { super(text); this.status = status; this.about = about } }
const Name = text => new Say(text, 400, 'name')

// Could a ride of this length really have scored this much?
const GAMES = {
  eastbound: r => r.secs >= 1 && r.top >= 0 && r.top <= 200 && r.metres >= 0 && r.metres <= r.secs * 86 + 60 && r.passes <= r.secs * 4 + 2 && r.points <= r.metres * r.top / 70 + r.passes * 750 + 20
}

/* ---------- tickets ---------- */
// Handed out when a ride starts, so the server knows how long it really took. Each one works once.
async function sign(env, text) { const k = await crypto.subtle.importKey('raw', enc.encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(text))).slice(0, 40) }
async function ticket(env, game, id) { const t = Date.now().toString(36), r = hex(crypto.getRandomValues(new Uint8Array(8))); return `${t}.${r}.${await sign(env, `${game}|${id}|${t}|${r}`)}` }
async function open(env, game, id, text) {
  const [t, r, s] = String(text || '').split('.'), good = await sign(env, `${game}|${id}|${t}|${r}`); let d = s && s.length === good.length ? 0 : 1; for (let i = 0; i < good.length; i++) d |= good.charCodeAt(i) ^ (s || '').charCodeAt(i)
  if (d) throw new Say('That ride could not be checked.', 403); return { began: parseInt(t, 36), key: r }
}

/* ---------- names ---------- */
const PLAIN = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' }
function clean(name, rude) {
  const n = String(name || '').normalize('NFC').replace(/\s+/g, ' ').trim(); if ([...n].length < 2) throw Name('Use at least 2 letters.')
  if ([...n].length > 14) throw Name('Use 14 letters or fewer.'); if (!/^[\p{L}\p{M}\p{N} .'_-]+$/u.test(n) || !/[\p{L}\p{N}]/u.test(n)) throw Name('Use letters and numbers.')
  const flat = n.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[0-9]/g, c => PLAIN[c] || c), joined = flat.replace(/[^a-z]/g, ''), once = joined.replace(/(.)\1+/g, '$1'), words = flat.split(/[^a-z]+/)
  for (const w of rude.split(' ').filter(Boolean)) if (w.startsWith('=') ? words.includes(w.slice(1)) || joined === w.slice(1) : joined.includes(w) || once.includes(w.replace(/(.)\1+/g, '$1'))) throw Name('Pick a different name.')
  return n
}

/* ---------- the table ---------- */
const monday = now => { const d = new Date(now); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10) }
const row = (q, rank, me) => ({ rank, name: q.name, points: q.points, ...(q.id === me ? { me: true } : {}) })
async function standing(env, game, week, me) {
  const mine = await env.DB.prepare('SELECT points, at FROM best WHERE game = ?1 AND week = ?2 AND id = ?3').bind(game, week, me).first(); if (!mine) return null
  const above = await env.DB.prepare('SELECT COUNT(*) AS n FROM best WHERE game = ?1 AND week = ?2 AND (points > ?3 OR (points = ?3 AND at < ?4))').bind(game, week, mine.points, mine.at).first(); return { points: mine.points, rank: above.n + 1 }
}
const slice = async (env, game, week, me, from, n) => (await env.DB.prepare('SELECT id, name, points FROM best WHERE game = ?1 AND week = ?2 ORDER BY points DESC, at LIMIT ?3 OFFSET ?4').bind(game, week, n, from).all()).results.map((q, i) => row(q, from + i + 1, me))
const riders = async (env, game, week) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM best WHERE game = ?1 AND week = ?2').bind(game, week).first()).n

async function top(env, game, when, me) {
  const week = when === 'week' ? monday(Date.now()) : 'all', rows = await slice(env, game, week, me, 0, 50), of = await riders(env, game, week)
  if (me && !rows.some(q => q.me)) { const s = await standing(env, game, week, me); if (s) rows.push(...(await slice(env, game, week, me, s.rank - 1, 1))) }
  return { of, rows }
}
async function finish(env, game, me, id, b) {
  const { began, key } = await open(env, game, id, b.ticket), now = Date.now(), r = { points: Math.floor(+b.points), secs: +b.secs, metres: +b.metres, top: +b.top, passes: +b.passes }
  const name = clean(b.name, env.RUDE || ''); if (Object.values(r).some(v => !Number.isFinite(v) || v < 0)) throw new Say('That ride could not be checked.')
  if (now - began > 12 * HOUR || r.secs > (now - began) / 1000 + 4 || !GAMES[game](r)) throw new Say('That ride could not be checked.', 403)
  const save = 'INSERT INTO best (game, week, id, name, points, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (game, week, id) DO UPDATE SET name = excluded.name, at = CASE WHEN excluded.points > best.points THEN excluded.at ELSE best.at END, points = MAX(best.points, excluded.points)'
  const had = await standing(env, game, 'all', me)
  try { await env.DB.batch([env.DB.prepare('INSERT INTO used (ticket, at) VALUES (?1, ?2)').bind(key, now), ...['all', monday(now)].map(w => env.DB.prepare(save).bind(game, w, me, name, r.points, now))]) }
  catch (e) { if (/UNIQUE|constraint/i.test(e.message)) throw new Say('That ride is already on the ranking.', 409); throw e }
  if (Math.random() < .02) await env.DB.prepare('DELETE FROM used WHERE at < ?1').bind(now - 25 * HOUR).run() // high scores on the real roads use this list too, and their tickets last a day
  const s = await standing(env, game, 'all', me), of = await riders(env, game, 'all'), rows = await slice(env, game, 'all', me, 0, s.rank <= 5 ? 6 : 3); if (s.rank > 5) rows.push(...(await slice(env, game, 'all', me, s.rank - 2, 3)))
  return { name, points: s.points, rank: s.rank, of, better: !had || r.points > had.points, rows }
}

/* ---------- the real roads: plates, timed rides and the fastest times ---------- */
// It stores each plate with a scrambled form of the secret key that owns it, how far each ride has got, and the times.
// A phone's address is never stored with any of that. It is only used to slow down someone who keeps trying.
const DAY = 24 * HOUR, KEEP = 45 * DAY // a ride can take up to 45 days
const SPARE = 40, NEAR = 10 // metres of leeway: in a speed trace, for a phone that stutters, and in the length of a leg
const count = (v, most) => Number.isInteger(v) && v >= 0 && v <= most
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d } // takes as long whether it is right or wrong
const wait = ms => Object.assign(new Say('Too soon.', 429), { more: { wait: Math.ceil(ms) } })

// A ride is a chain of steps. A step is either a leg ridden to the next save point, or time lost on a go that didn't get
// there. The ticket for the next step says which ride, road and bike it is for, how many steps and legs are done, the time so
// far, when the ride began and when the ticket was made. It is signed along with the rider's key, so it can't be changed, and
// nobody else can use it. `road` is a whole road, or a stretch of one between two places, like 'm62~j20~j24'. Each has a ranking of its own.
async function stamp(env, me, t) { const text = [t.ride, t.road, t.bike, t.step, t.leg, t.ms, t.began, Date.now()].join('.'); return `${text}.${await sign(env, `roads ticket|${me}|${text}`)}` }
async function unstamp(env, me, ticket) {
  const all = String(ticket || ''), cut = all.lastIndexOf('.'), text = all.slice(0, cut), [ride, road, bike, step, leg, ms, began, made] = text.split('.')
  if (!same(await sign(env, `roads ticket|${me}|${text}`), all.slice(cut + 1))) throw new Say('That ride could not be checked.', 403)
  return { ride, road, bike, step: +step, leg: +leg, ms: +ms, began: +began, made: +made }
}
async function depart(env, me, b) {
  if (!timed(b.road) || !Object.hasOwn(BIKES, String(b.bike))) throw new Say('Not understood.')
  return { ticket: await stamp(env, me, { ride: hex(crypto.getRandomValues(new Uint8Array(8))), road: b.road, bike: b.bike, step: 0, leg: 0, ms: 0, began: Date.now() }) }
}

// Adds up a leg. `run` is its speed trace: one byte for each slice of riding time, saying how many metres went by. `rest` is
// how long the last slice was. So the time comes from the trace, not from the phone's word for it.
// `worth` is what the distance and the speed come to in high score points.
const no = () => new Say('That ride could not be checked.', 403)
function ridden({ run, rest }, mph) {
  const top = mph * .44704 * 1.01; let bytes, far = 0, flat = 0, room = SPARE, worth = 0
  if (typeof run !== 'string' || !count(rest, SLICE) || !rest) throw no()
  try { bytes = atob(run) } catch { throw no() } if (!bytes.length) throw no()
  for (let i = 0; i < bytes.length; i++) {
    const secs = (i < bytes.length - 1 ? SLICE : rest) / 1000, went = bytes.charCodeAt(i); far += went; worth += went * went / secs / .44704 / 70; if (went > top * secs * .97) flat += secs
    room = Math.min(SPARE, room + top * secs - went); if (room < 0) throw no() // quicker than the bike can go
  }
  const ms = (bytes.length - 1) * SLICE + rest; return { ms, far, worth, flat: Math.round(flat / ms * 1e5) }
}

// The next step. Each one can be taken once. If the answer got lost on the way back, handing in exactly the same thing again
// gives the same answer, so losing signal never costs anyone a ride.
async function step(env, me, b) {
  const now = Date.now(), t = await unstamp(env, me, b.ticket), stops = timed(t.road)?.stops, leg = b.run !== undefined, last = leg && t.leg === stops?.length - 2
  if (now - t.began > KEEP) throw new Say('This ride began too long ago to count.', 403)
  if (!stops?.[t.leg + 1] || !BIKES[t.bike]) throw new Say('This road has changed since the ride began.', 403)
  if (!Number.isInteger(b.held) || (!leg && !(count(b.lost, DAY) && b.lost && count(b.fell, 9999)))) throw new Say('That ride could not be checked.', 403)
  const { ms, flat, far } = leg ? ridden(b, BIKES[t.bike].mph) : { ms: b.lost }, total = t.ms + ms, passed = now - t.began, gone = now - t.made
  if (leg && Math.abs(far - (stops[t.leg + 1].s - stops[t.leg].s)) > NEAR) throw no() // not the length of this leg
  if (total > passed + 2000) throw wait(total - passed - 2000) // nobody can have ridden for longer than it has been
  if (!(gone - b.held < 30000 + gone / 1000)) throw Object.assign(new Say('This phone\u2019s clock ran slow, so the ride can\u2019t count.', 429), { more: { wait: 1000, slow: true } }) // slowing the phone's clock slows the traffic too. The phone may ask again, in case it was only the message that was slow
  const p = b.plate ? check(b.plate, now, env.RUDE || '') : {}
  if (last) {
    const own = p.plate && await env.DB.prepare('SELECT owner FROM road_plates WHERE plate = ?1').bind(p.plate).first()
    if (own?.owner !== me) throw new Say('Choose a plate for this ride.', 403, 'plate')
  }
  // One row for each ride, moved on one step at a time and never back. `notes` is for a person to look at. A leg: its time, how much of it was flat out, seconds not riding. Time lost: x and the time for a fall, - for leaving.
  const seal = (await sha([t.ride, t.step, b.run, b.rest, b.lost, b.fell, last ? p.plate : ''].join('|'))).slice(0, 32), note = leg ? `${ms}/${flat}%/${Math.round((gone - ms) / 1000)}s ` : `${b.fell ? 'x' : '-'}${ms} `
  const [, { results: [r] }] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO road_rides (ride, owner, plate, road, bike, step, leg, ms, began, at, seal, notes) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
      ON CONFLICT (ride) DO UPDATE SET plate = excluded.plate, step = excluded.step, leg = excluded.leg, ms = excluded.ms, at = excluded.at, seal = excluded.seal, notes = road_rides.notes || excluded.notes
      WHERE road_rides.step = excluded.step - 1 AND road_rides.owner = excluded.owner`).bind(t.ride, me, p.plate || null, t.road, t.bike, t.step + 1, t.leg + leg, total, t.began, now, seal, note),
    env.DB.prepare('SELECT * FROM road_rides WHERE ride = ?1').bind(t.ride)
  ])
  if (r.step !== t.step + 1 || r.seal !== seal) { // this step has been taken already, some other way. Say where the ride has really got to, so it can go on from there
    const on = r.owner === me && r.leg < stops.length - 1; throw Object.assign(new Say('This ride has already gone on from there.', 409), { more: on ? { leg: r.leg, ms: r.ms, ticket: await stamp(env, me, r) } : {} })
  }
  if (!last) return { leg: r.leg, ms: total, ticket: await stamp(env, me, r) }

  // finished: keep it if it is the plate's best, for all time and for the week it was done in
  const best = week => env.DB.prepare(`INSERT INTO road_times (road, week, plate, bike, ms, at, ride) SELECT road, ?2, plate, bike, ms, at, ride FROM road_rides WHERE ride = ?1
    ON CONFLICT (road, week, plate) DO UPDATE SET bike = excluded.bike, ms = excluded.ms, at = excluded.at, ride = excluded.ride WHERE excluded.ms < road_times.ms`).bind(t.ride, week)
  await env.DB.batch([best('all'), best(monday(r.at))])
  if (Math.random() < .02) await env.DB.batch([ // now and then, throw out what is no longer needed
    env.DB.prepare("DELETE FROM road_times WHERE week <> 'all' AND week < ?1").bind(monday(now - 8 * DAY)), env.DB.prepare('DELETE FROM road_tries WHERE since < ?1').bind(now - 2 * DAY),
    env.DB.prepare('DELETE FROM road_rides WHERE at < ?1 AND ride NOT IN (SELECT ride FROM road_times)').bind(now - KEEP - DAY)
  ])
  const { rows, me: mine } = await fastest(env, t.road, 'all', p.plate); return { done: true, ms: total, best: mine.ms, place: mine.place, better: mine.ride === t.ride, rows }
}

// The ten best, then the riders either side of you: the fastest times, or the high scores. Whoever got there first stays ahead of anyone who matches it.
// `by` is what each table is put in order of, smallest first, so for points it is the points taken from nought.
const TABLES = { time: { name: 'road_times', by: 'ms', what: 'ms' }, high: { name: 'road_scores', by: '-points', what: 'points' } }
async function fastest(env, road, when, plate, kind = 'time') {
  if (!Object.hasOwn(TABLES, String(kind)) || !(kind === 'time' ? timed(road) : Object.hasOwn(ROADS, String(road)))) throw new Say('Not understood.')
  const { name, by, what } = TABLES[kind], week = when === 'week' ? monday(Date.now()) : 'all', from = `FROM ${name} WHERE road = ?1 AND week = ?2`, cols = `plate, bike, ${what}, at, ride, ${by} AS rank`, q = (sql, ...a) => env.DB.prepare(sql).bind(road, week, ...a)
  const list = (await q(`SELECT ${cols} ${from} ORDER BY ${by}, at, plate LIMIT 10`).all()).results.map((r, i) => ({ place: i + 1, ...r })); let me = list.find(r => r.plate === plate)
  if (plate && !me && (me = await q(`SELECT ${cols} ${from} AND plate = ?3`, plate).first())) me = { place: (await q(`SELECT COUNT(*) AS n ${from} AND (${by}, at, plate) < (?3, ?4, ?5)`, me.rank, me.at, plate).first()).n + 1, ...me }
  if (me?.place > 9) {
    const next = async (side, order, place) => { const r = await q(`SELECT ${cols} ${from} AND (${by}, at, plate) ${side} (?3, ?4, ?5) ORDER BY ${by} ${order}, at ${order}, plate ${order} LIMIT 1`, me.rank, me.at, plate).first(); if (r) list.push({ place, ...r }) }
    if (me.place > 11) await next('<', 'DESC', me.place - 1)
    if (me.place > 10) list.push(me)
    await next('>', 'ASC', me.place + 1)
  }
  return { me, rows: list.map(({ place, plate: p, bike, [what]: v }) => ({ place, plate: p, bike, [what]: v, ...(p === plate ? { me: true } : {}) })) }
}

/* ---------- high scores: one go, as far as you can get ---------- */
// The ticket says which road and bike it is for and when the ride began, and is signed along with the rider's key. It comes with the
// scores there are to beat, highest first, so the game can show who is next.
async function go(env, me, b) {
  if (!Object.hasOwn(ROADS, String(b.road)) || !Object.hasOwn(BIKES, String(b.bike))) throw new Say('Not understood.')
  const text = [hex(crypto.getRandomValues(new Uint8Array(8))), b.road, b.bike, Date.now()].join('.'), top = await env.DB.prepare("SELECT plate, points FROM road_scores WHERE road = ?1 AND week = 'all' ORDER BY -points, at, plate LIMIT 100").bind(b.road).all()
  return { ticket: `${text}.${await sign(env, `roads high|${me}|${text}`)}`, rows: top.results }
}
// Distance and speed are added up again here from the speed trace. Close passes can't be, but there is only so much traffic to pass.
async function scored(env, me, b) {
  const all = String(b.ticket || ''), cut = all.lastIndexOf('.'), text = all.slice(0, cut), [ride, road, bike, began] = text.split('.'), now = Date.now()
  if (!same(await sign(env, `roads high|${me}|${text}`), all.slice(cut + 1)) || !ROADS[road] || !BIKES[bike]) throw no(); if (now - began > DAY) throw new Say('That ride was too long ago to go on the ranking.', 403)
  const r = ridden(b, BIKES[bike].mph); if (r.ms > now - began + 2000 || r.far > ROADS[road].stops.at(-1).s + 200 || !count(b.points, 1e8) || !count(b.close, 1e5) || b.close > r.far / 30 + 5 || b.points > r.worth * 1.03 + 100 + b.close * 750) throw no()
  const p = check(b.plate, now, env.RUDE || ''), own = p.plate && await env.DB.prepare('SELECT owner FROM road_plates WHERE plate = ?1').bind(p.plate).first(); if (own?.owner !== me) throw new Say('Choose a plate for this ride.', 403, 'plate')
  const best = week => env.DB.prepare(`INSERT INTO road_scores (road, week, plate, bike, points, metres, at, ride) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
    ON CONFLICT (road, week, plate) DO UPDATE SET bike = excluded.bike, points = excluded.points, metres = excluded.metres, at = excluded.at, ride = excluded.ride WHERE excluded.points > road_scores.points`).bind(road, week, p.plate, bike, b.points, r.far, now, ride)
  try { await env.DB.batch([env.DB.prepare('INSERT INTO used (ticket, at) VALUES (?1, ?2)').bind(ride, now), best('all'), best(monday(now))]) } catch (e) { if (!/UNIQUE|constraint/i.test(e.message)) throw e } // handed in twice, because the first answer got lost. It only counts once
  if (Math.random() < .02) await env.DB.batch([env.DB.prepare("DELETE FROM road_scores WHERE week <> 'all' AND week < ?1").bind(monday(now - 8 * DAY)), env.DB.prepare('DELETE FROM used WHERE at < ?1').bind(now - DAY - HOUR)])
  const { rows, me: mine } = await fastest(env, road, 'all', p.plate, 'high'); return { points: b.points, best: mine.points, place: mine.place, better: mine.ride === ride, rows }
}

/* ---------- who owns which plate ---------- */
// Counts how often something has been tried in a day. `who` is a plate, or a phone's address scrambled afresh each day.
async function often(env, who, most) {
  const now = Date.now(), r = await env.DB.prepare(`INSERT INTO road_tries (who, n, since) VALUES (?1, 1, ?2)
    ON CONFLICT (who) DO UPDATE SET n = CASE WHEN since < ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN since < ?3 THEN ?2 ELSE since END RETURNING n`).bind(who, now, now - DAY).first()
  if (r.n > most) throw new Say('Too many tries. Leave it until tomorrow.', 429)
}
async function address(env, req) { // the part of the address that belongs to one home or phone mast, scrambled with the date
  const ip = req.headers.get('CF-Connecting-IP') || 'none', net = ip.includes(':') ? [...ip.split('::')[0].split(':'), 0, 0, 0, 0].slice(0, 4).join(':') : ip
  return (await sign(env, `roads address|${new Date(Date.now()).toISOString().slice(0, 10)}|${net}`)).slice(0, 24)
}
const proper = (env, plate) => { const p = check(plate, Date.now(), env.RUDE || ''); if (p.say) throw new Say(p.say, 400, 'plate'); return p.plate }
const owner = (env, plate) => env.DB.prepare('SELECT owner, code FROM road_plates WHERE plate = ?1').bind(plate).first()
async function lock(env, plate, code) { if (!/^[CDFGHJKMNPQRTVWXY34679]{8}$/.test(code)) throw new Say('That code isn\u2019t right.', 400, 'code'); return (await sign(env, `roads code|${plate}|${code}`)).slice(0, 32) }
const full = () => new Say(`One phone can hold ${PLATES} plates. Give one up first.`, 400, 'plate'), ROOM = `((SELECT COUNT(*) FROM road_plates WHERE owner = ?2) < ${PLATES} OR EXISTS (SELECT 1 FROM road_plates WHERE plate = ?1 AND owner = ?2))` // for plate ?1 on phone ?2
async function space(env, me, plate) { if (!(await env.DB.prepare(`SELECT ${ROOM} AS ok`).bind(plate, me).first()).ok) throw full() }

// The first to claim a plate has it, and nobody else can use it. Claiming your own again only changes its code.
// Whether there is room for another is looked at again as it is written down, so asking for a lot at once doesn't get round it.
async function claim(env, me, b, req) {
  const plate = proper(env, b.plate), code = await lock(env, plate, b.code), taken = () => new Say('That plate is taken.', 409, 'taken'), had = await owner(env, plate)
  if (had && had.owner !== me) throw taken(); if (!had) { await often(env, 'claim ' + await address(env, req), 60); await space(env, me, plate) }
  await env.DB.prepare(`INSERT INTO road_plates (plate, owner, code, at) SELECT ?1, ?2, ?3, ?4 WHERE ${ROOM} ON CONFLICT (plate) DO UPDATE SET code = excluded.code WHERE road_plates.owner = excluded.owner`).bind(plate, me, code, Date.now()).run()
  const got = await owner(env, plate); if (!got) throw full(); if (got.owner !== me) throw taken(); return { plate } // someone else got there in the same moment
}
// Moves a plate to this phone with the code from the old one, along with any ride it left part way. `next` is its new code.
async function bring(env, me, b, req) {
  const plate = proper(env, b.plate), next = await lock(env, plate, b.next)
  await often(env, 'code ' + await address(env, req), 40); await often(env, 'code ' + plate, 12)
  const had = await owner(env, plate), code = await lock(env, plate, b.code)
  if (had?.owner !== me) {
    if (!same(had?.code || '', code)) throw new Say('That code doesn\u2019t go with that plate.', 403, 'code'); await space(env, me, plate)
    await env.DB.batch([
      env.DB.prepare(`UPDATE road_plates SET owner = ?2, code = ?3 WHERE plate = ?1 AND code = ?4 AND ${ROOM}`).bind(plate, me, next, code),
      env.DB.prepare('UPDATE road_rides SET owner = ?2 WHERE owner = ?3 AND plate = ?1 AND EXISTS (SELECT 1 FROM road_plates WHERE plate = ?1 AND owner = ?2)').bind(plate, me, had.owner)
    ])
    if ((await owner(env, plate)).owner !== me) throw new Say('That code has been used.', 403, 'code')
  } else await env.DB.prepare('UPDATE road_plates SET code = ?1 WHERE plate = ?2 AND owner = ?3').bind(next, plate, me).run() // it is here already: the answer got lost last time
  const rides = [], left = await env.DB.prepare('SELECT ride, road, bike, step, leg, ms, began FROM road_rides WHERE owner = ?1 AND plate = ?2 AND began > ?3 ORDER BY at DESC').bind(me, plate, Date.now() - KEEP).all()
  for (const r of left.results) if (r.leg && r.leg < timed(r.road)?.stops.length - 1 && !rides.some(q => q.road === r.road)) rides.push({ road: r.road, bike: r.bike, leg: r.leg, ms: r.ms, ticket: await stamp(env, me, r) })
  return { plate, rides }
}
async function giveUp(env, me, b) { // the plate and all its times go. Its rides only forget the plate, or their tickets could be used again
  const plate = String(b.plate); if ((await owner(env, plate))?.owner !== me) throw new Say('That plate isn\u2019t on this phone.', 403, 'plate')
  await env.DB.batch(['DELETE FROM road_plates WHERE plate = ?1', 'DELETE FROM road_times WHERE plate = ?1', 'DELETE FROM road_scores WHERE plate = ?1', 'UPDATE road_rides SET plate = NULL WHERE plate = ?1'].map(q => env.DB.prepare(q).bind(plate))); return { plate }
}
const holding = async (env, me) => ({ plates: (await env.DB.prepare('SELECT plate FROM road_plates WHERE owner = ?1').bind(me).all()).results.map(r => r.plate) })

async function roads(req, env, what, ours, u) {
  const from = req.headers.get('CF-Connecting-IP') || 'none'; if (env.LIMIT && !(await env.LIMIT.limit({ key: 'roads ' + from })).success) throw new Say('Too many tries. Wait a minute.', 429)
  if (req.method === 'GET' && what === 'top') return { rows: (await fastest(env, u.searchParams.get('road'), u.searchParams.get('when'), '', u.searchParams.get('kind') || 'time')).rows }
  if (req.method !== 'POST' || !ours) throw new Say('Not found.', 404)
  const text = await req.text(); if (text.length > 24000) throw new Say('Too long.', 413); let b; try { b = JSON.parse(text) } catch { throw new Say('Not understood.') } if (!b || !/^[0-9a-f]{32}$/.test(b.key)) throw new Say('Not understood.')
  const me = (await sha('roads key ' + b.key)).slice(0, 32)
  if (what === 'top') return { rows: (await fastest(env, b.road, b.when, b.plate ? String(b.plate) : '', b.kind || 'time')).rows }
  if (what === 'start') return depart(env, me, b); if (what === 'step') return step(env, me, b); if (what === 'go') return go(env, me, b); if (what === 'score') return scored(env, me, b); if (what === 'claim') return claim(env, me, b, req)
  if (what === 'bring') return bring(env, me, b, req); if (what === 'giveup') return giveUp(env, me, b); if (what === 'plates') return holding(env, me); throw new Say('Not found.', 404)
}

export default {
  async fetch(req, env) {
    const from = req.headers.get('Origin'), ok = from && SITE.test(from), head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': from } : {}) }, send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...head, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } })
    const u = new URL(req.url), [, game, what] = u.pathname.split('/')
    if (game === 'roads') try { return send(await roads(req, env, what, ok, u)) } catch (e) { if (e instanceof Say) return send({ say: e.message, about: e.about, ...e.more }, e.status); console.error(e.message); return send({ error: 'The ranking had a problem.' }, 500) }
    if (!Object.hasOwn(GAMES, game)) return send({ say: 'Not found.' }, 404)
    try {
      const ip = req.headers.get('CF-Connecting-IP') || 'none'; if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) throw new Say('Too many tries. Wait a minute.', 429)
      if (req.method === 'GET' && what === 'top') return send(await top(env, game, u.searchParams.get('when'), ''))
      if (req.method !== 'POST' || !ok) throw new Say('Not found.', 404)
      const text = await req.text(); if (text.length > 1500) throw new Say('Too long.', 413); let b; try { b = JSON.parse(text) } catch { throw new Say('Not understood.') } if (!b || !/^[a-z0-9]{20}$/.test(b.id)) throw new Say('Not understood.')
      const me = (await sha('rider ' + b.id)).slice(0, 32)
      if (what === 'start') return send({ ticket: await ticket(env, game, b.id) }); if (what === 'top') return send(await top(env, game, b.when, me)); if (what === 'finish') return send(await finish(env, game, me, b.id, b)); throw new Say('Not found.', 404)
    } catch (e) { if (e instanceof Say) return send({ say: e.message, about: e.about }, e.status); console.error(e.message); return send({ error: 'The ranking had a problem.' }, 500) }
  }
}
