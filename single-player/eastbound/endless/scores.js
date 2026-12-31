// The ranking. Scores are kept on a small Cloudflare server; the name and best score are also kept on this device.
const SERVER = 'https://raafays-scores.hasamzcars.workers.dev', KEY = 'eastbound'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
export const mine = read()
export function keep(o) { Object.assign(mine, o); try { localStorage.setItem(KEY, JSON.stringify(mine)) } catch { } }
const number = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), v => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('')
if (!/^[a-z0-9]{20}$/.test(mine.id || '')) keep({ id: number() })
// Several people can share a phone. Each name has its own place on the ranking.
export function rider(name) {
  const all = { ...mine.riders }; if (mine.name) all[mine.name] = { id: mine.id, best: mine.best || 0 }
  if (all[name]) keep({ name, riders: all, ...all[name] }); else if (mine.name) keep({ name, riders: all, id: number(), best: 0 }); else keep({ name, riders: all })
}

// A name the server turned down never got a place, so drop it but keep the score.
export function forget() { const all = { ...mine.riders }; delete all[mine.name]; keep({ name: '', riders: all }) }

async function ask(path, body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 9000)
  try {
    const r = await fetch(SERVER + '/eastbound/' + path, { method: 'POST', body: JSON.stringify({ ...body, id: mine.id }), signal: stop.signal, credentials: 'omit' })
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.say || 'Could not reach the ranking.'), { say: j.say, about: j.about }); return j
  } finally { clearTimeout(t) }
}
let ticket = null
// The server hands out a ticket when a ride starts, so it knows how long the ride really took.
export function begin() { ticket = ask('start').then(r => r.ticket).catch(() => null) }
export async function finish(run) { const t = await ticket; if (!t) throw new Error('offline'); return ask('finish', { ...run, ticket: t, name: mine.name }) }
export const table = when => ask('top', { when })
