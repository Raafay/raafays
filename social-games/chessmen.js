// The chess pieces, drawn to match everything else in the games.

import { html } from './vendor/preact.js'
import { INK } from './ui.js'

const BASE = '<rect x="21" y="79" width="58" height="14" rx="5"/>'
const MEN = {
  p: '<path d="M35 80Q42 66 43 48H57Q58 66 65 80Z"/><circle cx="50" cy="36" r="17"/>',
  r: '<path d="M26 17H39V26H44V17H56V26H61V17H74V40L66 47V69L72 80H28L34 69V47L26 40Z"/>',
  n: '<path d="M32 80C31 63 46 58 47 47C40 54 32 60 25 57C17 53 16 46 21 40L34 24L33 9L46 18C68 18 78 42 71 80Z"/>',
  b: '<path d="M50 19C67 30 71 44 67 55C65 61 59 64 59 64L65 80H35L41 64C41 64 35 61 33 55C29 44 33 30 50 19Z"/><circle cx="50" cy="14" r="6.500"/>',
  q: '<path d="M18 31L33 50L37 22L50 46L63 22L67 50L82 31L71 67L73 80H27L29 67Z"/><circle cx="18" cy="28" r="6"/><circle cx="37" cy="18" r="6"/><circle cx="63" cy="18" r="6"/><circle cx="82" cy="28" r="6"/>',
  k: '<path d="M46 5h8v7h7v8h-7v9h-8v-9h-7v-8h7Z"/><path d="M50 28C58 28 60 33 60 37C74 28 88 40 79 56C75 63 69 65 69 70L71 80H29L31 70C31 65 25 63 21 56C12 40 26 28 40 37C40 33 42 28 50 28Z"/>'
}
// The few lines drawn on top.
const MARKS = {b: 'M52 33L60 46', r: 'M36 47H64', q: 'M31 68H69', k: 'M32 69H68'}
const EYES = {p: [36, 14], r: [57, 17], b: [54, 13], q: [60, 16], k: [53, 19]}

export function manSVG(p, {eyes, look = 0, down = 0} = {}) {
  const kind = p.toLowerCase(), light = p !== kind, line = light ? INK : '#fff'
  const mark = MARKS[kind] && !(eyes && kind !== 'q') ? `<path d="${MARKS[kind]}" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/>` : ''
  const eye = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"${light ? ` stroke="${INK}" stroke-width="3"` : ''}/><circle cx="${x + look * 3}" cy="${y + down * 3}" r="${r * .5}" fill="${INK}"/>`
  const face = kind === 'n' ? eyes ? eye(43, 34, 8) : `<circle cx="42" cy="34" r="4" fill="${line}"/>` : eyes ? eye(50 - EYES[kind][1] * .62, EYES[kind][0]) + eye(50 + EYES[kind][1] * .62, EYES[kind][0]) : ''
  return `<g fill="${light ? '#fff' : INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${MEN[kind]}${BASE}</g>${mark}${face}`
}
export const Man = ({p, eyes, cls = '', style}) => html`<svg class=${'man ' + cls} style=${style} viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML=${{__html: manSVG(p, {eyes})}}></svg>`
