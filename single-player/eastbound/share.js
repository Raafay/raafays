// Links that carry a score, so that whoever opens one can try to beat it. Everything is in the link itself, so it works without asking the server.
//   ?road=m62&score=48210&from=j26&back=1&by=AB12CDE    a high score, where it set off from, and that it went the way back
//   ?road=a406&time=1122.3&by=AB12CDE                   a whole road against the clock, in seconds
//   ?road=m62&time=412.7&from=j20&to=j24&by=AB12CDE     the same, between two places
//   ?road=m25&miles=14.2&by=AB12CDE                     how far somebody got along a whole road before they crashed
//   ?road=m62&clock=1&from=j20&to=j24&by=...            two places to ride between against the clock
//   ?road=m62&from=j26&to=j27&by=...                    a chilled ride
import { check } from './plates.js'
import { ROADS } from './stops.js'
import { find, trip, LEAST } from './places.js'
export const HOME = 'https://raafays.com/single-player/eastbound/'
export const door = code => `${HOME}?lobby=${code}` // the way into a lobby

export function link({ road, points, ms, metres, from, to, back, clock, plate }) {
  const q = new URLSearchParams({ road }); if (points != null) q.set('score', points); else if (ms != null) q.set('time', (ms / 1000).toFixed(1)); else if (metres != null) q.set('miles', (metres / 1609.344).toFixed(1)); else if (clock) q.set('clock', 1)
  if (from) q.set('from', from); if (to) q.set('to', to); if (back) q.set('back', 1)
  if (plate) q.set('by', plate); return `${HOME}?${q}`
}
// What a link says, or null. People can type anything into a link, so nothing that makes no sense gets through.
export function read(search) {
  const q = new URLSearchParams(search), road = String(q.get('road')).toLowerCase(), n = (k, a, b) => { const v = q.has(k) ? +q.get(k) : NaN; return v >= a && v <= b ? v : null }; if (!Object.hasOwn(ROADS, road)) return null
  const by = check(q.get('by') || ''), o = { road, plate: by.say ? null : by.plate }, points = n('score', 1, 1e8), secs = n('time', 60, 1e6), miles = n('miles', .1, 200)
  const at = find(road, q.get('from')), ends = least => { const { from, to } = trip(road, at.id, q.get('to'), least); return { from: from.id, to: to.id } }
  if (points) return { ...o, mode: 'high', points: Math.floor(points), ...at && { from: at.id, back: q.has('back') } }; if (secs) return { ...o, mode: 'time', ms: Math.round(secs * 1000), ...at && ends(LEAST.time) }; if (miles) return { ...o, mode: 'time', metres: miles * 1609.344 }
  return at ? { ...o, mode: q.has('clock') ? 'time' : 'easy', ...ends(q.has('clock') ? LEAST.time : LEAST.easy) } : null
}
// Opens the phone's own share sheet, or copies the link on a computer. Says how it went: 'sent', 'copied', or '' if they changed their mind.
export async function share(text, url, sheet = matchMedia('(pointer: coarse)').matches) {
  if (sheet && navigator.share) try { await navigator.share({ title: 'Eastbound', text, url }); return 'sent' } catch (e) { if (e.name === 'AbortError') return '' }
  const all = `${text} ${url}`; try { await navigator.clipboard.writeText(all); return 'copied' } catch { }
  const box = Object.assign(document.createElement('textarea'), { value: all, readOnly: true }); box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(box); box.select(); box.setSelectionRange(0, all.length); let ok = false; try { ok = document.execCommand('copy') } catch { } box.remove(); return ok ? 'copied' : ''
}
