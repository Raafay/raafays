// The ranking: one best score for each horse, for all time and for each week. It keeps the horse's show name and how it looks, the ride, and
// scrambled forms of the secret key and the code. Nothing about the person. A phone's address is only used to slow down somebody who keeps
// trying, and then only scrambled with the date, so it means nothing the next day.
import { ANY, LETTERS, checkName, judge, weekOf, weekStarts, words } from '../both.js'
import { readLog, write } from '../../../game/src/rules.js'
import { pack, unpack } from '../../../game/src/look.js'
import { rude } from './words.js'
const enc = new TextEncoder(), HOUR = 3600e3, DAY = 24 * HOUR
const TICKET = 9 * DAY      // a ticket still counts this long after it was given out, so a ride that ended with no signal isn't lost
const SLOW = 20000          // how far a ticket can lag behind the ride, for one that was slow to arrive
const HORSES = 12           // that one phone can own
const LONGEST = 50          // rounds in one ride. The game ends it there, and it stops the server being given endless sums
const LIST = 10             // the best so many are shown, and then the ones either side of you

export class Say extends Error { constructor(text, status = 400, about, more) { super(text); this.status = status; this.about = about; this.more = more } } // something to tell the player
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''), random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
let signer = null
export async function sign(env, text) { if (!(env.SECRET?.length > 15)) throw new Error('SECRET has not been set in Cloudflare'); signer ||= crypto.subtle.importKey('raw', enc.encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', await signer, enc.encode(text))).slice(0, 40) }
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d } // takes as long whether it is right or wrong

/* ---------- slowing people down ---------- */
// Counts how often something has been tried in a day. `who` is a horse, or a phone's address scrambled afresh each day.
export async function often(env, who, most) {
  const now = Date.now(), r = await env.DB.prepare('INSERT INTO tries (who, n, since) VALUES (?1, 1, ?2) ON CONFLICT (who) DO UPDATE SET n = CASE WHEN since < ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN since < ?3 THEN ?2 ELSE since END RETURNING n').bind(who, now, now - DAY).first()
  if (r.n > most) throw new Say('Too many tries. Leave it until tomorrow.', 429)
}
export async function address(env, req) { // the part of the address that belongs to one home or phone mast, scrambled with the date
  const ip = req.headers.get('CF-Connecting-IP') || 'none', net = ip.includes(':') ? [...ip.split('::')[0].split(':'), 0, 0, 0, 0].slice(0, 4).join(':') : ip
  return (await sign(env, `address|${new Date(Date.now()).toISOString().slice(0, 10)}|${net}`)).slice(0, 24)
}

/* ---------- horses ---------- */
const proper = (env, text) => { const c = checkName(text); if (c.say) throw new Say(c.say, 400, 'name'); if (rude(c.name, env.RUDE) || /^rider\d*$/i.test(c.name.replace(/\s/g, ''))) throw new Say('Pick a different name.', 400, 'name'); return c }
const find = (env, key) => env.DB.prepare('SELECT * FROM horses WHERE key = ?1').bind(key).first()
async function lock(env, id, code) { if (!new RegExp(`^[${LETTERS}]{8}$`).test(code)) throw new Say('That code isn\u2019t right.', 400, 'code'); return (await sign(env, `code|${id}|${code}`)).slice(0, 32) }
async function mineBy(env, me, name) { const c = checkName(name), h = c.key && await find(env, c.key); if (h?.owner !== me) throw new Say('Give your horse a show name first.', 403, 'name'); return h }
async function room(env, me) { if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM horses WHERE owner = ?1').bind(me).first()).n >= HORSES) throw new Say(`One phone can hold ${HORSES} named horses. Give one up first.`, 400, 'name') }
const taken = () => new Say('That name is taken.', 409, 'taken')

// The first to claim a name has it. Claiming your own again changes its look, its code, or how the name is written.
async function claim(env, me, b, req) {
  const { name, key } = proper(env, b.name), had = await find(env, key), look = pack(unpack(b.look)); if (had && had.owner !== me) throw taken()
  if (had) { await env.DB.prepare('UPDATE horses SET name = ?1, look = ?2, code = ?3 WHERE id = ?4 AND owner = ?5').bind(name, look, await lock(env, had.id, b.code), had.id, me).run(); return { name } }
  await often(env, 'claim ' + await address(env, req), 300); await room(env, me); const id = random(8)
  try { await env.DB.prepare('INSERT INTO horses (id, key, name, owner, code, look, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)').bind(id, key, name, me, await lock(env, id, b.code), look, Date.now()).run() } catch (e) { if (/UNIQUE|constraint/i.test(e.message)) throw taken(); throw e } // someone else got there in the same moment
  return { name }
}
async function look(env, me, b) { const h = await mineBy(env, me, b.name), l = pack(unpack(b.look)); if (l !== h.look) await env.DB.prepare('UPDATE horses SET look = ?1 WHERE id = ?2').bind(l, h.id).run(); return {} }
async function rename(env, me, b, req) {
  const h = await mineBy(env, me, b.name), { name, key } = proper(env, b.to), had = await find(env, key); if (had && had.id !== h.id) throw taken(); await often(env, 'claim ' + await address(env, req), 300)
  try { await env.DB.prepare('UPDATE horses SET name = ?1, key = ?2 WHERE id = ?3 AND owner = ?4').bind(name, key, h.id, me).run() } catch (e) { if (/UNIQUE|constraint/i.test(e.message)) throw taken(); throw e } return { name }
}
// Moves a horse to this phone, scores and all, with the code from the old one. `next` is its new code.
async function bring(env, me, b, req) {
  const c = checkName(b.name); if (c.say) throw new Say(c.say, 400, 'name'); await often(env, 'code ' + await address(env, req), 100); await often(env, 'code ' + c.key, 15) // whole mobile networks can share one address, so that one is generous
  const h = await find(env, c.key), code = await lock(env, h?.id || 'none', b.code), next = await lock(env, h?.id || 'none', b.next)
  if (h?.owner !== me) {
    if (!same(h?.code || '', code)) throw new Say('That code doesn\u2019t go with that name.', 403, 'code'); await room(env, me)
    await env.DB.prepare('UPDATE horses SET owner = ?1, code = ?2 WHERE id = ?3 AND code = ?4').bind(me, next, h.id, code).run(); if ((await find(env, c.key))?.owner !== me) throw new Say('That code has been used.', 403, 'code')
  } else await env.DB.prepare('UPDATE horses SET code = ?1 WHERE id = ?2 AND owner = ?3').bind(next, h.id, me).run() // it is here already: the answer got lost last time
  const best = await env.DB.prepare('SELECT board, points FROM scores WHERE horse = ?1 AND board IN (0, ?2)').bind(h.id, weekOf(Date.now())).all(); return { name: h.name, look: h.look, best: { all: best.results.find(r => !r.board)?.points ?? null, week: best.results.find(r => r.board)?.points ?? null } }
}
async function giveUp(env, me, b) { // the name and all its scores go, and anyone can claim it
  const h = await mineBy(env, me, b.name); await env.DB.batch(['UPDATE boards SET n = n - 1 WHERE board IN (SELECT board FROM scores WHERE horse = ?1)', 'DELETE FROM scores WHERE horse = ?1', 'DELETE FROM horses WHERE id = ?1'].map(q => env.DB.prepare(q).bind(h.id))); return {}
}
const horses = async (env, me) => ({ horses: (await env.DB.prepare('SELECT name, look FROM horses WHERE owner = ?1').bind(me).all()).results })

/* ---------- riding ---------- */
// Handed out before a ride, so the server knows it can't have been made up in a moment. It says which week's course it is for, and works once,
// and only for the phone it was given to. It comes with this week's scores to beat, highest first.
async function begin(env, me) {
  const now = Date.now(), seed = weekOf(now), text = [random(8), seed, now].join('.'), top = await env.DB.prepare('SELECT h.name, s.points FROM scores s JOIN horses h ON h.id = s.horse WHERE s.board = ?1 ORDER BY -s.points, s.ms, s.at, s.horse LIMIT 50').bind(seed).all()
  return { ticket: `${text}.${await sign(env, `ride|${me}|${text}`)}`, seed, ends: weekStarts(seed + 1), rows: top.results }
}
const no = () => new Say('That ride could not be checked.', 403)
// The par for each round, from memory, then the database, then the Durable Object, which has time to lay out the course.
const known = new Map(), made = env => env.VERSION?.id || 'here'
async function parsFor(env, seed, rounds) {
  const missing = () => { const m = []; for (let n = 1; n <= rounds; n++) if (!known.has(seed + ':' + n)) m.push(n); return m }; if (known.size > 400) known.clear(); let m = missing()
  if (m.length) { for (const r of (await env.DB.prepare('SELECT round, par FROM pars WHERE made = ?1 AND seed = ?2 AND round <= ?3').bind(made(env), seed, rounds).all()).results) known.set(seed + ':' + r.round, JSON.parse(r.par)); m = missing() }
  while (m.length) { const some = m.slice(0, 5), got = await env.RIDE.getByName('judge').parsOf(seed, some); await env.DB.batch(some.map((n, i) => env.DB.prepare('INSERT OR IGNORE INTO pars (made, seed, round, par) VALUES (?1, ?2, ?3, ?4)').bind(made(env), seed, n, JSON.stringify(got[i])))); some.forEach((n, i) => known.set(seed + ':' + n, got[i])); m = missing() }
  return n => known.get(seed + ':' + n)
}
// The ride is over. The phone sends what happened at each fence and when, and the points are added up again here.
async function finish(env, me, b) {
  const all = String(b.ticket || ''), cut = all.lastIndexOf('.'), text = all.slice(0, cut), [ride, week, began] = text.split('.'), seed = +week, now = Date.now()
  if (!same(await sign(env, `ride|${me}|${text}`), all.slice(cut + 1))) throw no(); if (now - began > TICKET) throw new Say('That ride was too long ago to go on the ranking.', 403)
  const log = readLog(b.log), ends = log ? log.filter(e => e[0] === 'e').length : 0, rounds = ends + 1, took = log ? log.reduce((n, e) => n + e[1], 0) : 0; if (!log?.length || ends > LONGEST) throw no()
  const early = took - SLOW - (now - began); if (early > 0) throw new Say('That ride can\u2019t go on the ranking just yet.', 429, 'soon', { wait: early }) // nobody can have ridden for longer than it has been. A phone that only got its ticket afterwards waits, and asks again
  // Against this very course first. Browsers do sums very slightly differently, so if one ever laid out another course for the same week, its ride is still
  // taken if it could have been done on any course at all. It is marked in the log with a star, for a person to look at.
  const pars = await parsFor(env, seed, rounds), j = judge(log, pars) || judge(log, () => ANY, true), star = j && j.any ? '*' : ''; if (!j || !j.card.out) throw no()
  const h = await mineBy(env, me, b.name), { points, ms, fence } = j.card, look = b.look ? pack(unpack(b.look)) : h.look
  if (points > 0) {
    const onto = board => [ // one more on the board if this horse is new to it, and then its best
      env.DB.prepare('INSERT INTO boards (board, n) SELECT ?1, 1 WHERE NOT EXISTS (SELECT 1 FROM scores WHERE board = ?1 AND horse = ?2) ON CONFLICT (board) DO UPDATE SET n = n + 1').bind(board, h.id),
      env.DB.prepare(`INSERT INTO scores (board, horse, points, ms, fence, at, ride, log) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (board, horse) DO UPDATE SET points = excluded.points, ms = excluded.ms, fence = excluded.fence, at = excluded.at, ride = excluded.ride, log = excluded.log
        WHERE excluded.points > scores.points OR (excluded.points = scores.points AND excluded.ms < scores.ms)`).bind(board, h.id, points, ms, fence, now, ride, star + write(j.card.log))]
    try { await env.DB.batch([env.DB.prepare('INSERT INTO used (ticket, at) VALUES (?1, ?2)').bind(ride, now), ...onto(0), ...onto(seed), ...(look !== h.look ? [env.DB.prepare('UPDATE horses SET look = ?1 WHERE id = ?2').bind(look, h.id)] : [])]) }
    catch (e) { if (!/UNIQUE|constraint/i.test(e.message)) throw e } // handed in twice, because the first answer got lost. It only counts once
    if (Math.random() < .02) await env.DB.batch([ // now and then, throw out what is no longer needed
      env.DB.prepare('DELETE FROM scores WHERE board > 0 AND board < ?1').bind(weekOf(now) - 4), env.DB.prepare('DELETE FROM boards WHERE board > 0 AND board < ?1').bind(weekOf(now) - 4), env.DB.prepare('DELETE FROM pars WHERE made <> ?1 OR seed < ?2').bind(made(env), weekOf(now) - 4),
      env.DB.prepare('DELETE FROM used WHERE at < ?1').bind(now - TICKET - DAY), env.DB.prepare('DELETE FROM tries WHERE since < ?1').bind(now - 2 * DAY), env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(new Date(now - 60 * DAY).toISOString().slice(0, 10))
    ])
  }
  const s = await standing(env, 0, h.id), w = await standing(env, seed, h.id); return { points, ms, fence, place: s.me?.place ?? null, of: s.of, best: s.me?.points ?? 0, better: s.me?.ride === ride, rows: s.rows, week: { seed, place: w.me?.place ?? null, of: w.of, best: w.me?.points ?? 0, better: w.me?.ride === ride, rows: w.rows } }
}

/* ---------- the tables ---------- */
// The ten best, then the ones either side of you. Ties go to the quicker time, and then to whoever got there first.
async function standing(env, board, horse) {
  const from = 'FROM scores s JOIN horses h ON h.id = s.horse WHERE s.board = ?1', cols = 's.horse, h.name, h.look, s.points, s.ms, s.fence, s.at, s.ride', q = (sql, ...a) => env.DB.prepare(sql).bind(board, ...a), key = r => [-r.points, r.ms, r.at, r.horse]
  const [{ results: top }, { results: [count] }] = await env.DB.batch([q(`SELECT ${cols} ${from} ORDER BY -s.points, s.ms, s.at, s.horse LIMIT ${LIST}`), q('SELECT n FROM boards WHERE board = ?1')]), list = top.map((r, i) => ({ place: i + 1, ...r })); let me = horse && list.find(r => r.horse === horse)
  if (horse && !me && (me = await q(`SELECT ${cols} ${from} AND s.horse = ?2`, horse).first())) me = { place: (await q('SELECT COUNT(*) AS n FROM scores WHERE board = ?1 AND (-points, ms, at, horse) < (?2, ?3, ?4, ?5)', ...key(me)).first()).n + 1, ...me }
  if (me && me.place >= LIST) {
    const next = async (side, way, place) => { const r = await q(`SELECT ${cols} ${from} AND (-s.points, s.ms, s.at, s.horse) ${side} (?2, ?3, ?4, ?5) ORDER BY -s.points ${way}, s.ms ${way}, s.at ${way}, s.horse ${way} LIMIT 1`, ...key(me)).first(); if (r) list.push({ place, ...r }) }
    if (me.place > LIST + 1) await next('<', 'DESC', me.place - 1); if (me.place > LIST) list.push(me); await next('>', 'ASC', me.place + 1)
  }
  return { me, of: count?.n || 0, rows: list.map(({ place, horse: id, name, look, points, ms, fence }) => ({ place, name, points, ms, fence, look, ...(id === horse && { me: true }) })) }
}
async function table(env, me, b) {
  const week = weekOf(Date.now()), c = b.name ? checkName(b.name) : {}, h = c.key && await find(env, c.key), { rows, of } = await standing(env, b.when === 'week' ? week : 0, h?.owner === me ? h.id : ''); return { rows, of, seed: week, ends: weekStarts(week + 1) }
}

const DOES = { begin: (env, me) => begin(env, me), finish: (env, me, b) => finish(env, me, b), table: (env, me, b) => table(env, me, b), claim, rename, look, bring, giveup: (env, me, b) => giveUp(env, me, b), horses: (env, me) => horses(env, me) }
export async function rank(req, env, what, b) {
  if (!Object.hasOwn(DOES, String(what))) throw new Say('Not found.', 404); if (!/^[0-9a-f]{32}$/.test(words(b.key)) || ['name', 'to', 'look', 'code', 'next', 'ticket', 'log', 'when'].some(k => b[k] != null && typeof b[k] !== 'string')) throw new Say('Not understood.')
  return DOES[what](env, (await sha('clear round key ' + b.key)).slice(0, 32), b, req)
}
export { rude }
