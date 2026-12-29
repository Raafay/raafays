// The pictures in the library, built from the same pieces people play with.

import { html } from './vendor/preact.js'
import { pieceSVG, INK } from './ui.js'
import { manSVG } from './chessmen.js'

const put = (i, x, y, size, opts, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn} ${size / 2} ${size * .98}) scale(${size / 100})">${pieceSVG(i, opts)}</g>`
const line = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`
const tile = (l, x, y) => `<g transform="translate(${x} ${y})"><rect width="50" height="50" rx="7" fill="#ffe9bd" ${line}/><text x="25" y="37" text-anchor="middle" font-family="Gabarito" font-weight="800" font-size="34" fill="${INK}">${l}</text></g>`

const paddle = (l, x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 28V104" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M0 28V104" stroke="#e3b485" stroke-width="5" stroke-linecap="round"/><rect x="-31" y="-34" width="62" height="62" rx="12" fill="#fff" ${line}/><text y="13" text-anchor="middle" font-family="Gabarito" font-weight="900" font-size="45" fill="${INK}">${l}</text></g>`

// A dark window with somebody in it.
const pane = (x, y, eyes = [], lit) => `<rect x="${x}" y="${y}" width="62" height="50" rx="5" fill="${lit ? '#ffcf33' : INK}" ${line}/>` + eyes.map(([a, b, look = 0]) => `<circle cx="${x + a}" cy="${y + b}" r="6.500" fill="#fff"/><circle cx="${x + a + 17}" cy="${y + b}" r="6.500" fill="#fff"/><circle cx="${x + a + look * 2.600}" cy="${y + b}" r="3.200" fill="${INK}"/><circle cx="${x + a + 17 + look * 2.600}" cy="${y + b}" r="3.200" fill="${INK}"/>`).join('')

const man = (p, x, y, size, opts, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn} ${size / 2} ${size}) scale(${size / 100})">${manSVG(p, opts)}</g>`

const SCENES = {
  // The king has just noticed the knight.
  chess: `<g ${line}><path d="M52 150H358L400 224H10Z" fill="#fff3d6"/><g fill="#3fa98d" stroke="none">` +
    [0, 1, 2].flatMap(r => [0, 1, 2, 3, 4, 5].filter(c => (c + r) % 2).map(c => {
      const at = (c, r) => `${(52 - 14 * r + c * (306 + 28 * r) / 6).toFixed(1)} ${(150 + 24.7 * r).toFixed(1)}`
      return `<path d="M${at(c, r)}L${at(c + 1, r)}L${at(c + 1, r + 1)}L${at(c, r + 1)}Z"/>`
    })).join('') + `</g><path d="M52 150H358L400 224H10Z" fill="none"/></g>` +
    man('p', 34, 92, 82, {eyes: true, look: 1, down: -.4}) + man('N', 252, 26, 166, {eyes: true, look: -1, down: .2}) + man('k', 104, 8, 182, {eyes: true, look: 1, down: .1}, -4),
  // Somebody has just been caught with the light on.
  alibi: `<circle cx="352" cy="42" r="26" fill="#ffe57d"/><circle cx="363" cy="35" r="22" fill="#86285f"/>
    <g ${line}><path d="M96 72V26h26v28" fill="#a784ff"/><path d="M50 92 200 22 350 92Z" fill="#5a3fa8"/><rect x="66" y="92" width="268" height="132" fill="#7f62cf"/></g>` +
    `<circle cx="200" cy="65" r="13" fill="${INK}"/><circle cx="195" cy="65" r="4" fill="#fff"/><circle cx="206" cy="65" r="4" fill="#fff"/>` +
    pane(84, 102, [[14, 29, 1]]) + pane(169, 102, [], true) + pane(254, 102, [[12, 22, -1], [30, 38, -1]]) + pane(84, 164, [[31, 32, 1]]) + pane(254, 164, [[16, 27, -1]]) +
    `<svg x="171" y="104" width="58" height="46" viewBox="0 0 58 46">${put(0, 4, 5, 50, {look: 0, down: -.2})}</svg>` + `<rect x="169" y="102" width="62" height="50" rx="5" fill="none" ${line}/>` +
    `<path d="M178 224v-46q0-14 22-14t22 14v46Z" fill="#ff6b4a" ${line}/><circle cx="213" cy="197" r="3" fill="${INK}"/>` +
    `<g transform="translate(300 172) rotate(-42)"><rect x="-9" y="42" width="18" height="52" rx="8" fill="#ff9a2e" ${line}/><circle r="40" fill="#cfefff" ${line} stroke-width="7"/><circle cx="-15" cy="-2" r="13" fill="#fff" stroke="none"/><circle cx="17" cy="-2" r="13" fill="#fff" stroke="none"/><circle cx="-19" cy="0" r="6.500" fill="${INK}"/><circle cx="13" cy="0" r="6.500" fill="${INK}"/></g>`,
  // Three of them agree. The fourth is having second thoughts.
  quiz: paddle('B', 40, 72, -9) + put(7, 28, 134, 88, {look: -1, down: -.6}) + paddle('B', 136, 48, 3) + put(1, 124, 116, 106, {look: 1, down: -.2}) +
    paddle('B', 240, 74, -4) + put(5, 226, 130, 92, {look: 1}) + paddle('D', 344, 90, 11) + put(10, 316, 142, 80, {look: -1, down: .1}),
  // A straight face and a growing nose.
  bluff: put(0, 52, 62, 168, {look: 1, down: -.3}) +
    `<g ${line}><path d="M132 176 L292 154 a11 11 0 0 1 3 22 L136 200Z" fill="#ff6b4a"/><path d="M262 157q4 -30 32 -34q2 26 -18 32" fill="#37c871"/></g>` +
    `<g><path d="M212 26h148a14 14 0 0 1 14 14v40a14 14 0 0 1 -14 14H246l-26 22 4 -22h-12a14 14 0 0 1 -14 -14V40a14 14 0 0 1 14 -14Z" fill="#fff" ${line}/><path d="M222 48h122M222 68h84" stroke="${INK}" stroke-width="7" stroke-linecap="round"/></g>` +
    put(2, 318, 154, 72, {look: -1}),
  forehead: put(8, 18, 142, 82, {look: 1, down: -.4}) + put(1, 116, 72, 156, {down: -1}) +
    `<g transform="rotate(-5 194 80)"><rect x="122" y="44" width="146" height="66" rx="11" fill="${INK}" ${line}/><rect x="133" y="52" width="124" height="50" rx="4" fill="#fff"/><text x="195" y="88" text-anchor="middle" font-family="Gabarito" font-weight="900" font-size="33" fill="${INK}">Samosa</text></g>` +
    put(6, 296, 130, 96, {look: -1, down: -.4}),
  tiles: tile('P', 176, 8) + tile('T', 72, 62) + tile('I', 124, 62) + tile('L', 176, 62) + tile('E', 228, 62) + tile('S', 280, 62) + tile('A', 176, 116) + tile('Y', 176, 170) +
    put(5, 24, 132, 100, {look: 1, down: -.3}) + put(7, 272, 134, 98, {look: -1, down: -.3}),
  sketch: `<g transform="rotate(-4 200 110)"><rect x="126" y="14" width="196" height="168" rx="6" fill="#fff" ${line}/>
      <g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M152 146c30 4 96 6 128 0c14 -4 14 -30 4 -44m-4 2l-8 -18m14 16l8 -18" stroke="#2f55e0"/><path d="M248 142c10 -44 -20 -76 -54 -70c-32 6 -38 46 -16 60c20 12 46 0 44 -20c-2 -16 -26 -18 -28 -4" stroke="#e5352b"/></g></g>` +
    put(9, 30, 108, 118, {look: 1, down: .1}) +
    `<g transform="translate(112 204) rotate(-34)" ${line}><path d="M0 -9h64l20 9l-20 9H0Z" fill="#ffcf33"/><path d="M64 -9l20 9l-20 9Z" fill="#fff"/><path d="M0 -9h-12v18H0Z" fill="#ff9ccb"/></g>` + put(6, 318, 152, 74, {look: -1, down: -.3}),
  imposter: `<g transform="translate(16 59) scale(1.16) rotate(-3)"><path fill="#ff502e" d="M18 20L71 6 70 12 129 4 176 13 247 4 243 10 295 8 310 33 302 36 319 61 308 72 311 92 240 106 238 101 194 114 136 104 89 115 25 98 29 92 5 86 12 68 1 49 19 38Z"/>
      <path fill="#161612" d="M10 34L76 21 115 26 167 20 207 25 288 17 300 36 296 37 313 67 293 86 217 96 158 86 77 100 18 81 25 74 7 51 15 50Z"/>
      <g fill="#fffdf7"><path d="M51 36Q85 48 144 50C138 97 52 99 51 36Z"/><path d="M171 50Q232 47 267 34C269 96 179 98 171 50Z"/></g><path fill="#161612" d="M75 42a18 20 0 1 0 33 5Z M195 47a18 20 0 1 0 34-5Z"/></g>`
}
export const Scene = ({game}) => html`<svg class="scene" viewBox="0 0 410 230" aria-hidden="true" dangerouslySetInnerHTML=${{__html: SCENES[game]}}></svg>`
