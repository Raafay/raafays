// A balloon for every rider, so that nobody gets lost. Each has its own colour, the same on everybody's phone. It floats over its rider, and
// when they're out of sight it waits at the side of the screen you'd have to turn to. Close by, there is a name instead. With a lot of people
// about, only the nearest few have balloons, small ones, and everybody else is a dot.
// The further away somebody is, the smaller their balloon. However small it looks, there's always room round it for a finger.
// Tap a balloon to go to them. Hold it, while the ring fills, to go along with them (follow.js).
import { Vector3 } from 'three'
import { wrap } from './track.js'
const NS = 'http://www.w3.org/2000/svg', clamp = (v, a, b) => v < a ? a : v > b ? b : v
//               what it's called, the light on it, its colour, its shady side
const COLOURS = [['blue', '#86b9ff', '#2f7dff', '#134fc2'], ['pink', '#ffb5d5', '#ff5c9e', '#c42a69'], ['yellow', '#ffe994', '#ffc21f', '#d18a00'], ['green', '#8ee8a8', '#25ad56', '#0d7434'], ['orange', '#ffcb99', '#ff8420', '#c25200'], ['purple', '#cbaeff', '#8a4fff', '#5720bf'], ['turquoise', '#90f1ec', '#12b8b0', '#067570'], ['white', '#ffffff', '#eef1f3', '#aab5ba']]
const RED = ['red', '#ff9a94', '#e8262f', '#a50d18'], N = COLOURS.length, BODY = 'M50 121C31 112 0 87 0 51 0 21 22 0 50 0s50 21 50 51c0 36-31 61-50 70z'
// More than eight people: the colours come round again with stripes, then spots, stars and zigzags
const PATTERN = ['', '<path d="M-4 34h108v17H-4zM-4 68h108v17H-4z"/>', '<circle cx="28" cy="62" r="9"/><circle cx="56" cy="38" r="9"/><circle cx="78" cy="66" r="9"/><circle cx="50" cy="86" r="9"/><circle cx="32" cy="24" r="7"/><circle cx="82" cy="30" r="7"/>', '<path d="m50 26 8 18 19 2-14 13 4 19-17-10-17 10 4-19-14-13 19-2z"/>', '<path d="m-4 56 18-20 18 20 18-20 18 20 18-20 18 20 8-9v16L94 83 76 63 58 83 40 63 22 83 4 63z"/>'], KINDS = ['', 'stripy ', 'spotty ', 'starry ', 'zigzag ']
export const HAND = '<g><rect x="29" y="33" width="10" height="38" rx="5"/><rect x="41" y="25" width="10" height="44" rx="5"/><rect x="53" y="27" width="10" height="42" rx="5"/><rect x="65" y="35" width="9.500" height="34" rx="4.700"/><path d="M29 60h45.500v10c0 14-9 23-22 23-10 0-16-4-21-12L18 62c-3-5 4-10 8-5l3 4z"/></g>'
export const EYE = '<path fill-rule="evenodd" d="M10 56c13-19 27-27 40-27s27 8 40 27C77 75 63 83 50 83S23 75 10 56zm40 16a16 16 0 1 0 0-32 16 16 0 0 0 0 32z"/><circle cx="50" cy="56" r="8"/>'
export const colourName = c => (KINDS[Math.floor(c / N) % KINDS.length] + COLOURS[c % N][0])
// What to call somebody. A horse that hasn't been named is "Rider 3" to the server, but the colour of its balloon is what everybody will say.
export const called = r => /^Rider \d+$/.test(r.name) ? colourName(r.c).replace(/^./, k => k.toUpperCase()) : r.name
// The balloon itself. `mark` is what is drawn on a red one: whoever is chasing, or looking.
export function picture(c, mark = '') { const e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', '0 0 100 132'); e.setAttribute('class', 'balloon'); e.setAttribute('aria-hidden', 'true'); paint(e, c, mark); return e }
function paint(e, c, mark) {
  const red = !!mark, i = red ? 'r' : c % N, dark = red ? RED[3] : COLOURS[c % N][3], pattern = red ? mark : PATTERN[Math.floor(c / N) % PATTERN.length], ink = red || c % N < 7 ? '#fff' : '#8b99a0'; defs()
  e.innerHTML = `<path d="M42 132l8-14 8 14z" fill="${dark}"/><path d="${BODY}" fill="url(#balloon-${i})"/>${pattern ? `<g fill="${ink}" ${red ? '' : 'opacity=".82" '}clip-path="url(#balloon-in)">${pattern}</g>` : ''}<ellipse cx="29" cy="29" rx="7.500" ry="15" transform="rotate(27 29 29)" fill="#fff" opacity=".62"/>`
}
let made = false
function defs() { if (made) return; made = true; const e = document.createElementNS(NS, 'svg'); e.setAttribute('style', 'position:absolute;width:0;height:0'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = `<defs><clipPath id="balloon-in"><path d="${BODY}"/></clipPath>${[...COLOURS.map((c, i) => [i, c]), ['r', RED]].map(([i, c]) => `<radialGradient id="balloon-${i}" cx=".33" cy=".27" r=".85"><stop offset="0" stop-color="${c[1]}"/><stop offset=".48" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></radialGradient>`).join('')}</defs>`; document.body.append(e) }

// How big a balloon looks from so far away: half as big again as usual close by, usual at about fifty metres, half at three hundred, and a third at a kilometre
export const shrink = far => clamp(1.95 - .56 * Math.log10(Math.max(6, far)), .33, 1.28)
const RING = '<circle cx="50" cy="52" r="64" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="15"/><circle class="fill" cx="50" cy="52" r="64" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" pathLength="1" transform="rotate(-90 50 52)"/>'
const v = new Vector3(), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e }
export class Balloons {
  constructor(box) { this.box = box; this.all = new Map(); this.more = [el('b', 'more left'), el('b', 'more')]; for (const m of this.more) { m.hidden = true; box.append(m) } this.on = false }
  // What there is to show for one rider: { id, c, name, x, y, z: the top of their hat, far: metres, mark: a red balloon with this on it, said, hide, quiet: nothing at the side of the screen }
  get(o) {
    let b = this.all.get(o.id); if (!b) { b = { id: o.id, el: el('div', 'tag'), line: el('i'), name: el('span'), said: el('em'), pic: picture(o.c), state: '', x: 0, y: 0, lift: 0, size: 0, since: 0 }; b.arrow = document.createElementNS(NS, 'svg'); b.arrow.setAttribute('viewBox', '0 0 12 20'); b.arrow.setAttribute('class', 'arrow'); b.arrow.innerHTML = '<path d="m2.500 2.500 7 7.500-7 7.500" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'; b.el.append(b.line, b.pic, b.arrow, b.name, b.said); this.box.append(b.el); this.all.set(o.id, b); b.c = o.c; b.mark = '' }
    if (b.c !== o.c || b.mark !== (o.mark || '')) { b.c = o.c; b.mark = o.mark || ''; paint(b.pic, b.c, b.mark); b.el.classList.toggle('red', !!b.mark); b.el.style.setProperty('--c', b.mark ? RED[2] : COLOURS[b.c % N][2]) } if (!b.set) { b.set = true; b.el.style.setProperty('--c', COLOURS[b.c % N][2]) }
    if (b.pal !== !!o.pal) { b.pal = !!o.pal; b.el.classList.toggle('pal', b.pal) }
    if (b.called !== o.name) b.name.textContent = b.called = o.name; const said = o.said || ''; if (b.says !== said) { b.says = said; b.said.textContent = said; b.said.hidden = !said } return b
  }
  drop(id) { const b = this.all.get(id); if (b) { b.el.remove(); this.all.delete(id) } }
  clear() { for (const id of [...this.all.keys()]) this.drop(id); for (const m of this.more) m.hidden = true; this.on = false }
  state(b, s) { if (b.state === s) return; b.was = b.state; b.state = s; b.since = 0; b.el.className = 'tag ' + s + (b.mark ? ' red' : '') + (b.pal ? ' pal' : '') }
  // A finger is on this one: a ring fills up round it until it has hold
  press(id, on) { const b = this.all.get(id); if (!b) return; if (on && !b.ring) { b.ring = document.createElementNS(NS, 'svg'); b.ring.setAttribute('viewBox', '-25 -25 150 154'); b.ring.setAttribute('class', 'ring'); b.ring.innerHTML = RING; b.el.append(b.ring) } else if (!on && b.ring) { b.ring.remove(); b.ring = null } }
  // Puts every balloon where it belongs. `list` is in order, nearest first. Up to eight others, everybody has a balloon. In a crowd only the nearest
  // few do, and the rest are dots, so that you can still see where you're going.
  frame(list, camera, W, H, dt) {
    const n = list.length, crowd = n > 8, big = clamp(Math.min(W, H) / 390, .92, 1.45), base = (n <= 4 ? 50 : crowd ? 34 : 42) * big, most = crowd ? 6 : 99, many = crowd ? 2 : n > 4 ? 3 : 4, taken = [], sides = [[], []], seen = []; camera.getWorldDirection(v); const facing = Math.atan2(v.x, v.z), p = camera.position; let names = 0, up = 0; this.on = true
    list.sort((a, b) => !!b.mark - !!a.mark || a.far - b.far); for (const b of this.all.values()) b.seen = false
    for (const o of list) {
      if (o.hide) continue; const b = this.get(o); b.since += dt; v.set(o.x, o.y, o.z).project(camera); const x = (v.x * .5 + .5) * W, y = (-v.y * .5 + .5) * H, edge = base * .5
      if (v.z < 1 && x >= edge && x <= W - edge && !(y > H * 1.1 && o.far < 9)) { b.px = x; b.py = y; seen.push([o, b]) } else if (!o.quiet) sides[wrap(Math.atan2(o.x - p.x, o.z - p.z) - facing) > 0 ? 0 : 1].push([o, b])
    }
    // At each side: whoever is chasing, then the nearest. Once somebody is there they keep their place, so that it doesn't keep changing
    const at = clamp(H * .27, 84, 300), size = Math.max(30, base * .86)
    sides.forEach((side, i) => {
      const mine = i ? 'edge' : 'edge left', far = ([o, b]) => (o.mark ? -1e6 : 0) + o.far * (b.state === mine ? .7 : 1), here = side.sort((a, b) => far(a) - far(b)).slice(0, many).sort((a, b) => !!b[0].mark - !!a[0].mark || a[0].id - b[0].id); let y = at
      for (const [o, b] of here) { const s = Math.max(22 * big, size * (o.mark ? 1.2 : 1) * Math.min(1, shrink(o.far))); y += s * 1.32; b.seen = true; this.state(b, mine); this.put(b, i ? W - 21 - s / 2 : 21 + s / 2, y, s, dt, 1); taken.push([i ? W - 11 - s / 2 : 11 + s / 2, y, s + 22, s * 1.32]); y += 9 }
      const m = this.more[i], over = side.length - many; m.hidden = over < 1; if (over > 0) { const t = '+' + over; if (m.textContent !== t) m.textContent = t; m.style.transform = `translate3d(${i ? W - 12 : 12}px,${(y + 4).toFixed(0)}px,0) translateX(${i ? -100 : 0}%)` }
    })
    for (const [o, b] of seen) {
      const x = b.px, y = b.py, close = o.far < (b.state === 'near' ? 15.5 : 13.5), size = Math.max(20 * big, base * (o.mark ? 1.3 : 1) * shrink(o.far)); let s = 'far', lift = 0
      if (o.far < 2.6 && !o.mark) continue; b.seen = true; const w = size, h = size * 1.32, over = (x, y, w, h) => { let most = 0; for (const t of taken) { const a = Math.min(x + w / 2, t[0] + t[2] / 2) - Math.max(x - w / 2, t[0] - t[2] / 2), c = Math.min(y, t[1]) - Math.max(y - h, t[1] - t[3]); if (a > 0 && c > 0) most = Math.max(most, a * c / (w * h)) } return most }
      if (close && !o.mark) { const wide = 34 + o.name.length * 7.5; if (o.said || (names < (crowd ? 4 : 6) && over(x, y, wide, 24) < .2)) { s = 'near'; names++; taken.push([x, y, wide, 24]) } else s = 'speck' }
      else if (!o.mark && !o.said && ++up > most + (b.state === 'far' ? 2 : 0)) s = 'speck'
      else { // it keeps out of the way of the ones already up, by going a little higher, or by being only a dot
        const bear = b.state === 'speck' ? .08 : .2, top = h * (crowd && !o.mark ? 1.2 : 2.3); for (; lift < top && over(x, y - 18 - lift, w, h) > bear; lift += h * .55); if (lift >= top && !o.mark) s = 'speck'; else taken.push([x, y - 18 - lift, w, h])
      }
      if (s !== b.state && b.state && b.state !== 'gone' && !b.state.startsWith('edge') && b.since < .35 && s !== 'near') s = b.state; this.state(b, s); b.lift += (lift - b.lift) * Math.min(1, dt * 9); this.put(b, x, clamp(y, size * 1.5 + 74, H * .86), size, dt, 0)
    }
    for (const b of this.all.values()) if (!b.seen) this.state(b, 'gone')
  }
  put(b, x, y, size, dt, edge) { // it glides between the side of the screen and its rider, and once there it stays exactly over them
    const k = b.was === 'gone' || !b.was || b.since === 0 && b.was === undefined ? 1 : edge ? 1 - Math.exp(-dt / .07) : b.since < .3 ? 1 - Math.exp(-dt / .045) : 1; b.x += (x - b.x) * k; b.y += (y - b.y) * k; const z = Math.round(size / 2) * 2; if (z !== b.size) { b.size = z; b.el.style.setProperty('--s', z + 'px') }
    const l = Math.round(b.lift); if (l !== b.up) { b.up = l; b.el.style.setProperty('--l', 18 + l + 'px') } b.el.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0)`; b.mid = b.y - (edge ? 0 : 18 + b.lift) - z * .75
  }
  // Which rider's balloon is under a finger? 0 if none is. A small finger needs plenty of room, even when the balloon is tiny
  at(x, y) { let best = 0, near = 1e9; if (this.on) for (const b of this.all.values()) { if (!/^(far|edge)/.test(b.state)) continue; const d = Math.hypot(x - b.x, y - b.mid); if (d < Math.max(38, b.size * .8) && d < near) { near = d; best = b.id } } return best }
}
