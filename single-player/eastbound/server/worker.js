// The ranking behind Eastbound, at raafays.com/single-player/eastbound.
// It keeps one best score per rider, for all time and for each week. It stores the name they typed, the
// score and a scrambled number for their phone, and nothing else about them.
// SECRET (signs the tickets) and RUDE (names it won't take) live in Cloudflare, not here.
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
  if (Math.random() < .02) await env.DB.prepare('DELETE FROM used WHERE at < ?1').bind(now - 13 * HOUR).run()
  const s = await standing(env, game, 'all', me), of = await riders(env, game, 'all'), rows = await slice(env, game, 'all', me, 0, s.rank <= 5 ? 6 : 3); if (s.rank > 5) rows.push(...(await slice(env, game, 'all', me, s.rank - 2, 3)))
  return { name, points: s.points, rank: s.rank, of, better: !had || r.points > had.points, rows }
}

export default {
  async fetch(req, env) {
    const from = req.headers.get('Origin'), ok = from && SITE.test(from), head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': from } : {}) }, send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...head, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } })
    const u = new URL(req.url), [, game, what] = u.pathname.split('/'); if (!Object.hasOwn(GAMES, game)) return send({ say: 'Not found.' }, 404)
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
