// The server behind How Much?!, at raafays.com/single-player/how-much.
//
// It is the referee, so that nobody can cheat by poking around in the page:
//   - A price is never sent until that guess is locked in. The page only ever gets a photo and a clue.
//   - A guess can't be changed. The first one counts, and sending another gets the same answer back.
//   - The clock runs here, from the moment something is shown. Closing the page or starting again doesn't stop it.
//   - The day is the day in the UK, whatever a phone's clock says, and nothing from tomorrow can be seen early, photos included.
//   - A shared score is read back from here, so the link can't be edited to say something better.
// The one thing it can't stop is a second go on another phone or in a private window. That would need people to sign in.
const SECONDS = 20, SPARE = 12 // seconds on the page's clock, and leeway on top for a slow photo or a slow phone signal
const FIRST = '2027-01-02', DAY = 86400000 // the two days before this had one-off things in, so they don't come round again
const SITE = /^https:\/\/((www\.)?raafays\.(com|co\.uk)|raafays\.vercel\.app)$/ // raafays.vercel.app is the spare copy of the site
class Say extends Error { constructor(text, status = 400) { super(text); this.status = status } }

/* ---------- days ---------- */
const london = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }), dayOf = t => london.format(t) // Swedish dates are written 2026-12-31
const after = day => new Date(Date.parse(day) + DAY).toISOString().slice(0, 10)
const midnight = day => { const t = Date.parse(after(day)); return dayOf(t - 3600000) === after(day) ? t - 3600000 : t } // when the UK moves on to the next day
// The five things for a day. If nobody has added any, the old ones come round again from the start.
async function setFor(env, day) {
  const five = async d => (await env.DB.prepare('SELECT * FROM items WHERE day = ?1 ORDER BY i').bind(d).all()).results, list = await five(day); if (list.length) return list
  const past = (await env.DB.prepare('SELECT DISTINCT day FROM items WHERE day >= ?1 AND day < ?2 ORDER BY day').bind(FIRST, day).all()).results
  console.error(JSON.stringify({ problem: 'nothing new to price', day })); if (!past.length) throw new Say('There are no prices today. Try again tomorrow.', 503)
  return five(past[Math.round((Date.parse(day) - Date.parse(FIRST)) / DAY) % past.length].day)
}

/* ---------- scoring ---------- */
// How close you were, out of 100. Half the price and double the price both score 50.
export const score = (guess, pence) => { if (!guess) return 0; const p = Math.min(guess, pence) / Math.max(guess, pence) * 100; return p > 99.5 ? 100 : Math.min(99, Math.round(p)) }

/* ---------- playing ---------- */
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('')
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
const code = () => [...crypto.getRandomValues(new Uint8Array(8))].map(v => 'BCDFGHJKMNPQRTVWXY346789'[v % 24]).join('')
const mine = (env, day, who) => env.DB.prepare('SELECT * FROM plays WHERE day = ?1 AND who = ?2').bind(day, who).first()
const before = q => ({ i: q.i, clue: q.clue, about: q.about, photo: q.photo, crop: q.crop }) // all that anyone sees before they guess
const reveal = (q, guess, points) => ({ ...before(q), guess, points, pence: q.pence, name: q.name, fact: q.fact, source: q.source, link: q.link, credit: q.credit, page: q.page, standin: !!q.standin })

// Locks in a guess for the one on show. It only works once for each: if it has been done already, nothing changes.
async function lock(env, day, who, i, guess, pence, last, now) {
  await env.DB.prepare(`UPDATE plays SET step = step + 1, shown = 0, guesses = json_insert(guesses, '$[#]', ?4), points = json_insert(points, '$[#]', ?5), total = total + ?5, done = ?6
    WHERE day = ?1 AND who = ?2 AND step = ?3 AND shown > 0`).bind(day, who, i, guess, score(guess, pence), last ? now : 0).run()
}
// Anything left open for too long is closed with no guess.
async function settle(env, p, list, now) {
  if (!p?.shown || now - p.shown <= (SECONDS + SPARE) * 1000) return p
  await lock(env, p.day, p.who, p.step, null, list[p.step].pence, p.step === list.length - 1, now); return mine(env, p.day, p.who)
}
// Where someone has got to: what they have finished, what is in front of them, and how everybody did once they are through.
async function where(env, day, who, now) {
  const list = await setFor(env, day), p = await settle(env, await mine(env, day, who), list, now), out = { day, of: list.length, seconds: SECONDS, next: midnight(day) - now, step: p?.step || 0, seen: [] }
  if (!p) return out
  const guesses = JSON.parse(p.guesses), points = JSON.parse(p.points); out.seen = guesses.map((g, i) => reveal(list[i], g, points[i])); out.total = p.total
  if (p.shown) out.open = { ...before(list[p.step]), left: Math.max(0, SECONDS * 1000 - (now - p.shown)) }
  if (p.done) { const s = await env.DB.prepare('SELECT COUNT(*) AS n, AVG(total) AS average, SUM(total < ?2) AS under FROM plays WHERE day = ?1 AND done > 0').bind(day, p.total).first(); Object.assign(out, { done: true, code: p.code, players: s.n, average: Math.round(s.average), under: s.under }) }
  return out
}
// Puts the next one in front of somebody and starts its clock. Asking again shows the same one, with the clock still running.
async function show(env, day, who, now) {
  const list = await setFor(env, day)
  await env.DB.prepare('INSERT INTO plays (day, who, code) VALUES (?1, ?2, ?3) ON CONFLICT (day, who) DO NOTHING').bind(day, who, code()).run()
  await settle(env, await mine(env, day, who), list, now)
  await env.DB.prepare('UPDATE plays SET shown = ?3 WHERE day = ?1 AND who = ?2 AND shown = 0 AND step < ?4').bind(day, who, now, list.length).run()
  return where(env, day, who, now)
}
async function guess(env, day, who, b, now) {
  const list = await setFor(env, day), p = await mine(env, day, who), i = b.i
  if (!p || !Number.isInteger(i) || i < 0 || i >= list.length || i > p.step || (i === p.step && !p.shown)) throw new Say('That one isn\u2019t open.', 409)
  const said = Number.isSafeInteger(b.pence) && b.pence > 0 && b.pence < 1e14 ? b.pence : null, late = now - p.shown > (SECONDS + SPARE) * 1000
  if (i === p.step) await lock(env, day, who, i, late ? null : said, list[i].pence, i === list.length - 1, now)
  return where(env, day, who, now)
}
// What a shared link shows: the scores and nothing about the things themselves, because whoever opens it may not have played yet.
async function result(env, text) {
  const p = /^[A-Z0-9]{8}$/.test(text) && await env.DB.prepare('SELECT day, points, total FROM plays WHERE code = ?1 AND done > 0').bind(text).first(); if (!p) throw new Say('That result can\u2019t be found.', 404)
  return { day: p.day, points: JSON.parse(p.points), total: p.total }
}

/* ---------- photos ---------- */
// The server keeps its own copy of each photo under a random name, so the address gives nothing away.
async function photo(env, id, now) {
  const { value, metadata } = /^[a-z0-9]{16}$/.test(id) ? await env.PHOTOS.getWithMetadata(id, { type: 'stream', cacheTtl: 3600 }) : {}
  if (!value || !(metadata.day <= dayOf(now))) return new Response('Not found.', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  return new Response(value, { headers: { 'Content-Type': metadata.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' } })
}
// Runs every so often: fetches the photo for anything new that has been added.
async function collect(env) {
  const { results } = await env.DB.prepare('SELECT day, i, photo, src FROM items WHERE kept = 0 ORDER BY day, i LIMIT 12').all()
  for (const q of results) {
    try {
      const r = await fetch(q.src, { headers: { 'User-Agent': 'RaafaysHowMuch/1.0 (https://raafays.com/single-player/how-much/)' } }), type = r.headers.get('Content-Type') || ''
      if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(type)) throw new Error(`${r.status} ${type}`)
      const body = await r.arrayBuffer(); if (body.byteLength > 1500000) throw new Error('too big')
      await env.PHOTOS.put(q.photo, body, { metadata: { day: q.day, type } })
      await env.DB.prepare('UPDATE items SET kept = 1 WHERE day = ?1 AND i = ?2').bind(q.day, q.i).run()
    } catch (e) { console.error(JSON.stringify({ problem: 'photo', day: q.day, i: q.i, why: e.message })) }
  }
}

export default {
  async fetch(req, env) {
    const now = Date.now(), u = new URL(req.url), [, what, id] = u.pathname.split('/')
    if (req.method === 'GET' && what === 'photo') return photo(env, id, now)
    const from = req.headers.get('Origin'), ok = from && (SITE.test(from) || from === env.TEST_SITE), head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin', ...(ok ? { 'Access-Control-Allow-Origin': from } : {}) }, send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: head })
    try {
      if (!(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'none' })).success) throw new Say('Too many tries. Wait a minute.', 429)
      if (req.method === 'GET' && what === 'result') return send(await result(env, id || ''))
      if (req.method !== 'POST' || !ok || !['now', 'show', 'guess'].includes(what)) throw new Say('Not found.', 404)
      if (!(+req.headers.get('Content-Length') <= 500)) throw new Say('Too long.', 413)
      let b; try { b = await req.json() } catch { throw new Say('Not understood.') } if (!b || !/^[0-9a-f]{32}$/.test(b.id)) throw new Say('Not understood.')
      const who = (await sha('how much ' + b.id)).slice(0, 32), today = dayOf(now)
      if (what === 'now') return send(await where(env, today, who, now))
      // Somebody who starts just before midnight can finish the five they are on.
      const yesterday = new Date(Date.parse(today) - DAY).toISOString().slice(0, 10), day = b.day === yesterday && await mine(env, yesterday, who) ? yesterday : today
      if (what === 'guess' && day !== b.day) throw new Say('It\u2019s a new day. There are five new ones.', 409)
      return send(await (what === 'show' ? show(env, day, who, now) : guess(env, day, who, b, now)))
    } catch (e) { if (e instanceof Say) return send({ say: e.message }, e.status); console.error(e.stack || e.message); return send({ say: 'Something went wrong. Try again.' }, 500) }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(collect(env)) }
}
