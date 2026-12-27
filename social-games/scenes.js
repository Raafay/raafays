// The pictures in the library, built from the same pieces people play with.

import { html } from './vendor/preact.js'
import { pieceSVG, INK } from './ui.js'

const put = (i, x, y, size, opts, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn} ${size / 2} ${size * .98}) scale(${size / 100})">${pieceSVG(i, opts)}</g>`
const line = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`
const tile = (l, x, y) => `<g transform="translate(${x} ${y})"><rect width="50" height="50" rx="7" fill="#ffe9bd" ${line}/><text x="25" y="37" text-anchor="middle" font-family="Gabarito" font-weight="800" font-size="34" fill="${INK}">${l}</text></g>`

const paddle = (l, x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 28V104" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M0 28V104" stroke="#e3b485" stroke-width="5" stroke-linecap="round"/><rect x="-31" y="-34" width="62" height="62" rx="12" fill="#fff" ${line}/><text y="13" text-anchor="middle" font-family="Gabarito" font-weight="900" font-size="45" fill="${INK}">${l}</text></g>`

const SCENES = {
  // Three of them agree. The fourth is having second thoughts.
  quiz: paddle('B', 40, 72, -9) + put(7, 28, 134, 88, {look: -1, down: -.6}) + paddle('B', 136, 48, 3) + put(1, 124, 116, 106, {look: 1, down: -.2}) +
    paddle('B', 240, 74, -4) + put(5, 226, 130, 92, {look: 1}) + paddle('D', 344, 90, 11) + put(10, 316, 142, 80, {look: -1, down: .1}),
  // Everybody eyes the one in the hat.
  spy: put(1, 14, 128, 92, {look: 1}) + put(4, 108, 118, 98, {look: 1, down: .2}) +
    put(3, 210, 96, 122, {look: 1, down: -.2}) +
    `<g ${line} fill="${INK}"><path d="M206 128q66 -22 130 0q-4 13 -65 12t-65 -12Z"/><path d="M231 122q2 -44 18 -46q10 8 22 8t22 -8q16 2 18 46q-40 -10 -80 0Z" /></g><path d="M233 110q38 -9 76 0" fill="none" stroke="#ffcf33" stroke-width="8"/>` +
    put(0, 324, 138, 84, {look: -1}),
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
  imposter: `<g transform="translate(62 54) scale(.86) rotate(-3)"><path fill="#ff502e" d="M18 20L71 6 70 12 129 4 176 13 247 4 243 10 295 8 310 33 302 36 319 61 308 72 311 92 240 106 238 101 194 114 136 104 89 115 25 98 29 92 5 86 12 68 1 49 19 38Z"/>
      <path fill="#161612" d="M10 34L76 21 115 26 167 20 207 25 288 17 300 36 296 37 313 67 293 86 217 96 158 86 77 100 18 81 25 74 7 51 15 50Z"/>
      <g fill="#fffdf7"><path d="M51 36Q85 48 144 50C138 97 52 99 51 36Z"/><path d="M171 50Q232 47 267 34C269 96 179 98 171 50Z"/></g><path fill="#161612" d="M75 42a18 20 0 1 0 33 5Z M195 47a18 20 0 1 0 34-5Z"/></g>`
}
export const Scene = ({game}) => html`<svg class="scene" viewBox="0 0 410 230" aria-hidden="true" dangerouslySetInnerHTML=${{__html: SCENES[game]}}></svg>`
