// Links that carry a score, so whoever opens one rides the same fences and tries to beat it. Everything is in the link itself.
//   ?beat=87&fence=14&course=2951&by=Midnight+Express&look=0100…     somebody's score
//   ?ride=BCDFG                                                       a ride with friends
import { pack, unpack } from './look.js'
export const HOME = 'https://raafays.com/single-player/clear-round/'
export const okName = t => { const n = String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim(); return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’-]{1,19}$/u.test(n) ? n : null }
export function scoreLink({ seed, points, fence, name, look }) { const q = new URLSearchParams({ beat: points, fence, course: seed }); if (name) q.set('by', name); q.set('look', pack(look)); return HOME + '?' + q }
export const rideLink = code => HOME + '?ride=' + code
// What a link says, or null. People can type anything into a link, so nothing that makes no sense gets through.
export function read(search) {
  const q = new URLSearchParams(search), n = (k, a, b) => { const v = q.has(k) ? +q.get(k) : NaN; return Number.isInteger(v) && v >= a && v <= b ? v : null }, code = String(q.get('ride') || '').toUpperCase()
  if (/^[A-Z0-9]{5}$/.test(code)) return { code }
  const points = n('beat', 1, 1e6), seed = n('course', 1, 2 ** 31); if (!points || !seed) return null; const look = q.get('look')
  return { points, seed, fence: n('fence', 1, 5000), name: okName(q.get('by')), look: /^[0-9a-zA-Z]{10,40}$/.test(look || '') ? unpack(look) : null }
}
// Opens the phone's own share sheet, or copies the link on a computer. Says how it went: 'sent', 'copied', or '' if they changed their mind.
export async function share(text, url, sheet = matchMedia('(pointer: coarse)').matches) {
  if (sheet && navigator.share) try { await navigator.share({ title: 'Clear Round', text, url }); return 'sent' } catch (e) { if (e.name === 'AbortError') return '' }
  const all = `${text} ${url}`; try { await navigator.clipboard.writeText(all); return 'copied' } catch { }
  const box = Object.assign(document.createElement('textarea'), { value: all, readOnly: true }); box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(box); box.select(); box.setSelectionRange(0, all.length); let ok = false; try { ok = document.execCommand('copy') } catch { } box.remove(); return ok ? 'copied' : ''
}
