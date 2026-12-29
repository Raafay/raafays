// The house in Alibi: eighteen small rooms, lit or in the dark, and the person who used to own it.

import { html } from './vendor/preact.js'
import { INK } from './ui.js'

export const FLOOR = {down: 'Downstairs', up: 'Upstairs', out: 'Outside'}

// Everything stands on a floor 118 down, in a box 240 across and 150 high.
const box = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`
const line = (d, colour = INK, w = 3) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}"/>`
const W = '#fffdf6', RED = '#e0483a', GOLD = '#ffcf33', WOOD = '#a86f3f', DARK = '#7a4a28', GREEN = '#37a866', BLUE = '#5aa9ff', TEAL = '#2fc0b5', PINK = '#ff8fb3', GREY = '#c9cfda'

const books = (x, y, list) => list.map(([w, h, c]) => { const b = box(x, y - h, w, h, c, 1); x += w; return b }).join('')
const jar = (x, y, c, h = 20) => box(x, y - h, 16, h, c, 4) + box(x + 1.5, y - h - 5, 13, 5, W, 1.5)
const pot = (x, y, w = 26) => shape(`M${x} ${y - 22}h${w}l-4 22h-${w - 8}Z`, '#d9723f')
const moon = (x, y, r = 15) => dot(x, y, r, '#243a7a') + shape(`M${x + r * .35} ${y - r * .55}a${r * .6} ${r * .6} 0 1 0 ${r * .25} ${r * .95}a${r * .5} ${r * .5} 0 0 1 ${-r * .25} ${-r * .95}Z`, GOLD)

// name, wall, floor, and what's in it
const ROOMS = {
  // One of the knives is missing.
  kitchen: ['Kitchen', '#ffd79a', '#d98f4e', box(30, 64, 66, 56, W, 5) + box(41, 84, 44, 25, '#ff9a2e', 3) + [43, 56, 69, 82].map(x => dot(x, 74, 2, INK)).join('') +
    box(44, 45, 38, 19, RED, 3) + line('M39 45h48') + dot(63, 40, 3.500, INK) + line('M55 31q-5-6 0-12M71 31q-5-6 0-12', W, 4) +
    box(116, 27, 102, 8, WOOD, 2) + [126, 147, 189, 208].map(x => shape(`M${x - 5} 35h10v26l-10-5Z`, '#e8edf5') + box(x - 4, 14, 8, 15, INK, 2)).join('') + `<path d="M163 35h10v26l-10-5Z" fill="none" stroke-dasharray="3 4" stroke-width="2.200"/>` +
    box(126, 92, 92, 8, WOOD, 2) + line('M136 100v20M208 100v20') + dot(150, 85, 7, '#7ccf5c') + dot(164, 85, 7, RED)],
  library: ['Library', '#2f7f5e', '#7c5232', box(22, 16, 138, 104, WOOD, 3) + box(29, 23, 124, 28, DARK) + box(29, 56, 124, 28, DARK) + box(29, 89, 124, 27, DARK) +
    books(31, 51, [[9, 22, RED], [7, 25, GOLD], [11, 20, BLUE], [8, 24, W], [9, 18, TEAL], [12, 23, PINK]]) + books(110, 51, [[8, 24, GOLD], [10, 20, RED], [8, 25, BLUE], [9, 22, W]]) +
    books(31, 84, [[12, 24, BLUE], [8, 20, W], [9, 25, RED]]) + books(76, 84, [[9, 22, TEAL], [7, 25, GOLD], [12, 19, PINK], [8, 24, W], [9, 22, RED], [10, 25, BLUE]]) +
    books(31, 116, [[9, 20, GOLD], [10, 24, W], [8, 22, PINK], [11, 19, BLUE], [9, 24, RED]]) + books(98, 116, [[12, 22, TEAL], [8, 24, RED], [9, 19, W], [9, 23, GOLD]]) +
    line('M180 122 190 14M206 122 212 14M182 104h25M184 82h24M186 60h23M188 38h23', INK, 7) + line('M180 122 190 14M206 122 212 14M182 104h25M184 82h24M186 60h23M188 38h23', '#e3b485', 2.600)],
  dining: ['Dining room', '#b8463a', '#6d3226', box(82, 14, 76, 40, GOLD, 2) + box(88, 20, 64, 28, '#4b7fae') + shape('M96 48q8-14 16-8t14-8 14 16Z', GREEN) +
    shape('M22 84h196v13q-8 8-16.300 0t-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.300 0-16.700 0Z', W) + line('M38 102v18M202 102v18') +
    shape('M40 82a22 20 0 0 1 44 0Z', GREY) + line('M36 83h52') + dot(62, 59, 3, GREY) + line('M120 83V58M106 66v-8M134 66v-8M106 66q14 10 28 0') + [106, 120, 134].map(x => box(x - 3, 46, 6, 12, W, 1) + shape(`M${x} 34q6 8 0 12q-6-4 0-12Z`, GOLD)).join('') +
    shape('M160 82q0-12 16-12h12q8 0 8 12Z', '#ffb35c') + line('M155 83h46')],
  pantry: ['Pantry', '#f1dfae', '#b4854b', box(20, 48, 128, 7, WOOD, 1) + box(20, 84, 128, 7, WOOD, 1) + jar(28, 48, RED) + jar(48, 48, '#ff9a2e', 24) + jar(68, 48, GREEN) + jar(94, 48, PINK, 26) + jar(116, 48, GOLD) +
    jar(28, 84, GOLD, 24) + box(50, 66, 30, 18, BLUE, 2) + jar(88, 84, '#8a5ac0') + jar(110, 84, RED, 25) + shape('M28 120q-6-22 6-24q-4-6 6-6t6 6q12 2 6 24Z', '#d8b98a') + shape('M62 120q-5-18 5-20q-3-6 5-6t5 6q10 2 5 20Z', W) +
    line('M184 12v26') + [[176, 44], [192, 48], [177, 60], [193, 64], [184, 77]].map(([x, y]) => dot(x, y, 10, '#e9a8c4')).join('') + box(160, 94, 56, 26, WOOD, 2) + line('M160 107h56')],
  music: ['Music room', '#7a6bd0', '#41367f', shape('M44 60Q36 22 92 24q44 2 66 36Z', INK) + shape('M50 57Q46 30 92 31q36 1 54 26Z', '#d8a657') + shape('M30 62h146q14 0 14 12v12H30Z', '#2a2050') + box(24, 76, 44, 12, W, 2) + [32, 40, 52, 60].map(x => box(x, 76, 4, 7, INK)).join('') +
    line('M44 88v32M178 88v32M112 88v32', INK, 5) + line('M198 24v18M214 20v18M198 24l16-4', W, 3.500) + dot(194, 43, 5, W) + dot(210, 39, 5, W) + shape('M50 50 58 30h22l-8 20Z', W)],
  cloakroom: ['Cloakroom', '#8cc0ae', '#4c7d6d', box(18, 26, 150, 8, WOOD, 2) + shape('M34 40q12-9 24 0l6 62H28Z', RED) + line('M46 44v56') + shape('M76 40q12-9 24 0l8 50H68Z', '#3f6fc4') + line('M88 44v44') + shape('M118 40q12-9 24 0l5 66h-34Z', GOLD) + line('M130 44v60') +
    shape('M42 25q0-13 13-13t13 13Z', '#4b3a86') + line('M36 25h38') + shape('M112 25v-11h24v11Z', INK) + line('M106 25h36') +
    line('M186 92 178 40M202 92l6-54M194 92V44') + shape('M178 40l-3-14 12 0ZM194 44l-6-16h12ZM208 38l-8-13 14-1Z', PINK) + shape('M176 84h36l-4 36h-28Z', '#4a9bd0')],
  attic: ['Attic', '#b98c66', '#76512f', shape('M-60 -60h140L-10 70h-50Z', '#7c5637') + shape('M300 -60H160l90 130h50Z', '#7c5637') + line('M84-30-10 84M156-30l94 114', INK, 7) + moon(120, 34, 17) + line('M120 17v34M103 34h34') +
    shape('M46 92q0-20 34-20t34 20Z', WOOD) + box(46, 92, 68, 28, WOOD, 2) + line('M46 97h68M62 74v46M98 74v46') + box(73, 91, 14, 12, GOLD, 2) +
    line('M150 120V88') + shape('M130 90l10-28h20l10 28Z', '#ffd98a') + line('M138 120h24') + box(180, 92, 40, 28, '#e3b485', 1) + line('M180 101h40M200 92v9') + box(186, 70, 28, 22, '#e3b485', 1) + line('M200 70v8')],
  study: ['Study', '#4675ae', '#274b72', box(24, 14, 62, 48, W, 2) + shape('M27 17h56v42H27Z', '#26396f') + dot(70, 28, 6, GOLD) + line('M55 14v48M24 38h62') + box(18, 86, 152, 8, WOOD, 2) + box(26, 94, 42, 26, WOOD, 1) + box(122, 94, 42, 26, WOOD, 1) + line('M42 106h10M138 106h10') +
    line('M44 86V74l14-14') + shape('M50 52l18 12-6 10-20-12Z', GREEN) + line('M36 86h16') + books(92, 86, [[26, 7, RED]]) + books(95, 79, [[22, 6, GOLD]]) + books(90, 73, [[26, 7, W]]) +
    dot(196, 72, 21, BLUE) + shape('M184 58q8-6 12 2t10 2 4 14-12 4-8 8-10-10 4-20Z', GREEN) + line('M212 54a26 26 0 0 1-30 42M196 98v22M184 120h24')],
  bathroom: ['Bathroom', '#a9e0e6', '#5fa9b5', line('M-20 40h280M-20 74h280M30-20v138M80-20v138M130-20v138M180-20v138', '#8ecfd7', 2.500) + shape('M44 78h140q0 34-26 34H70q-26 0-26-34Z', W) + box(36, 72, 156, 8, W, 4) + line('M74 112l-6 10M154 112l6 10', INK, 5) +
    line('M178 72V26q0-12-14-12t-14 12') + shape('M140 26h20l5 9h-30Z', GREY) + line('M142 42v8M150 42v12M158 42v8', BLUE, 2.500) + [[62, 66, 9], [78, 60, 12], [96, 67, 8], [110, 62, 10]].map(([x, y, r]) => dot(x, y, r, '#eafcff')).join('') +
    shape('M124 71q-8-12 4-14 0-9 9-9t9 8l7 3-7 3q0 9-8 9Z', GOLD) + dot(138, 55, 1.500, INK)],
  nursery: ['Nursery', '#ffc3d4', '#dd87a3', line('M-10 16q60 26 126 6t130 0') + ['M10 23l16 5-12 13Z', 'M42 30l17 1-9 15Z', 'M76 30l17-2-7 16Z', 'M110 22l16-4-5 16Z', 'M146 15l17 0-8 15Z', 'M182 16l16 4-10 13Z'].map((d, i) => shape(d, [RED, GOLD, BLUE, GREEN, W, '#a784ff'][i])).join('') +
    line('M50 118q46 16 96 0', INK, 6) + line('M74 114l8-24M122 114l-8-24', INK, 6) + shape('M66 92q-4-22 16-22h28q2-22 20-28l2-8 7 7q14 8 14 20l-10 6-8-5q-2 30-20 32Z', WOOD) + shape('M112 68q2-20 17-26l-2 14q-8 4-6 16Z', GOLD) + dot(138, 52, 2, INK) + shape('M66 90q-14 0-12 18q8-2 14-10Z', GOLD) + shape('M84 70h22v11H86Z', RED) +
    box(170, 96, 24, 24, BLUE, 3) + box(196, 96, 24, 24, GOLD, 3) + box(183, 72, 24, 24, RED, 3)],
  guest: ['Guest room', '#cdd98c', '#8d9a4d', box(28, 48, 14, 72, WOOD, 3) + box(196, 74, 12, 46, WOOD, 3) + shape('M42 88q0-12 14-12h26q12 0 12 12v6H42Z', W) + shape('M42 94h154v18H42Z', '#4a9bd0') + shape('M84 94q0-22 34-22h54q24 0 24 22Z', '#4a9bd0') + shape('M96 94q0-9 14-9h62q16 0 16 9Z', '#78bdea') +
    box(94, 12, 52, 38, GOLD, 2) + box(100, 18, 40, 26, W) + shape('M107 44q6-14 13-14t13 14Z', '#a784ff') + dot(120, 27, 5, '#e3b485')],
  dressing: ['Dressing room', '#bb8bcd', '#7c4e90', shape('M38 84V46a34 34 0 0 1 68 0v38Z', GOLD) + shape('M46 84V47a26 26 0 0 1 52 0v37Z', '#dff4fb') + line('M56 70l22-32M68 74l16-23', W, 4) + [[34, 74], [34, 54], [42, 32], [60, 16], [84, 16], [102, 32], [110, 54], [110, 74]].map(([x, y]) => dot(x, y, 5, W)).join('') +
    box(24, 84, 98, 9, W, 3) + line('M34 93v27M112 93v27') + box(52, 93, 40, 12, W, 2) + dot(72, 99, 2, INK) + box(148, 18, 68, 102, WOOD, 3) + line('M182 18v102M176 66v12M188 66v12') + shape('M160 34q0-8 9-8t9 8Z', RED) + line('M156 34h26')],
  greenhouse: ['Greenhouse', '#c9ecd0', '#7aa866', line('M-20 48h280M30-20v138M90-20v138M150-20v138M210-20v138M-20-10 30-40M90-40l60 0', W, 5) + shape('M52 98q-34-14-28-46q26 6 30 36q-6-46 16-62q16 26-6 62q10-24 34-22q0 28-34 34Z', GREEN) + line('M60 98V70M60 90 40 68M62 90l24-14', '#1f7a48', 2.500) + pot(46, 120, 30) +
    shape('M152 100q-22-6-20-28q18 2 22 20q2-24 20-26q4 20-14 34Z', '#6cc25a') + pot(142, 120) + line('M196 98V44') + line('M196 60q-14-2-16-14M196 74q14-2 16-14M196 88q-12 0-16-12', GREEN, 3.500) + [[182, 50], [209, 62], [183, 80], [198, 42]].map(([x, y]) => dot(x, y, 7, RED)).join('') + pot(183, 120)],
  shed: ['Shed', '#c69c69', '#855f37', line('M20-20v138M62-20v138M104-20v138M146-20v138M188-20v138M230-20v138', '#a87d4c', 2.500) + line('M46 14v62', DARK, 7) + shape('M34 74h24v16q0 14-12 18-12-4-12-18Z', GREY) + line('M38 14h16', INK, 5) + line('M84 20v64', DARK, 7) + line('M70 106V88h28v18M79 88v18M89 88v18', INK, 3.500) +
    line('M122 14v80', DARK, 7) + line('M104 94h36M106 94v10M115 94v10M124 94v10M133 94v10M138 94v10', INK, 3.500) + line('M212 54 188 96', INK, 5) + shape('M154 96h36q8 0 8 10v6h-50v-6q0-10 6-10Z', RED) + dot(158, 114, 8, INK) + dot(190, 114, 8, INK) + dot(158, 114, 2.500, W) + dot(190, 114, 2.500, W)],
  stables: ['Stables', '#dfb26f', '#a5743c', box(20, 6, 132, 114, DARK, 2) + shape('M66 120V66q-8-6-6-16l-14 6q-10-2-8-10l24-26q2-8 8-8l2 8q30 4 34 42v58Z', '#c98a55') + shape('M74 14q30 2 36 48l-10-10q-4-22-26-30Z', INK) + dot(64, 32, 2.600, INK) + dot(42, 47, 1.800, INK) + shape('M76 12l4-10 5 11Z', '#c98a55') +
    box(14, 74, 144, 46, WOOD, 2) + line('M20 80l132 34M152 80 20 114M14 97h144') + line('M180 24q-8 26 10 26t10-26', INK, 8) + line('M180 24q-8 26 10 26t10-26', GREY, 3.500) + box(170, 92, 54, 28, GOLD, 5) + line('M184 92v28M208 92v28')],
  boathouse: ['Boathouse', '#93cbe8', '#3b7fae', line('M28 96 84 6M84 96 28 6', INK, 8) + line('M28 96 84 6M84 96 28 6', '#e3b485', 3.500) + shape('M20 8q6-10 14-4l4 18-10 4ZM92 8q-6-10-14-4l-4 18 10 4Z', '#e3b485') + dot(176, 42, 24, RED) + dot(176, 42, 11, '#93cbe8') + line('M176 18v13M176 53v13M152 42h13M187 42h13', W, 6) +
    shape('M36 84h168q-4 34-38 36H78q-34 0-42-36Z', WOOD) + line('M42 96h156M52 108h134') + box(92, 78, 14, 8, DARK, 1) + box(140, 78, 14, 8, DARK, 1) + shape('M-60 116q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0v60H-60Z', '#3b7fae')],
  garage: ['Garage', '#bcc4d1', '#717b8e', dot(198, 36, 20, INK) + dot(198, 36, 9, GREY) + line('M20 14h84M20 28h84M20 42h84M20 0v56M104 0v56', '#97a1b3', 2.500) + shape('M66 78l14-26q4-6 12-6h38q8 0 12 6l16 26Z', '#ffe9b0') + line('M112 47v31') + shape('M30 104V90q0-12 14-12h130q24 2 28 18v8Z', TEAL) + box(24, 100, 184, 8, GREY, 4) +
    dot(68, 108, 14, INK) + dot(164, 108, 14, INK) + dot(68, 108, 5, W) + dot(164, 108, 5, W) + dot(198, 92, 5, GOLD) + line('M96 86h12')],
  treehouse: ['Treehouse', '#8ed3a0', '#7c5232', shape('M-20 40q-6-40 34-44 10-30 50-20 30-22 60 0 44-12 52 22 38 6 26 44Z', GREEN) + shape('M96 122q12-60 4-100h44q-10 46 6 100Z', DARK) + box(22, 58, 150, 9, WOOD, 2) + shape('M40 58V26l44-20 44 20v32Z', '#e3b485') + shape('M30 30 84 2l54 28-6 8-48-24-48 24Z', RED) + box(72, 32, 24, 26, INK, 2) +
    line('M160 67v53M184 67v53M160 78h24M160 92h24M160 106h24M172 66h20', INK, 4)]
}
export const roomName = id => ROOMS[id]?.[0] || 'Room'
export const inThe = id => 'the ' + roomName(id).toLowerCase()

export const RoomArt = ({id}) => {
  const [, wall, floor, stuff] = ROOMS[id]
  return html`<svg class="room-art" viewBox="0 0 240 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML=${{__html:
    `<rect class="wall" x="-200" y="-200" width="640" height="322" fill="${wall}"/><rect class="floor" x="-200" y="118" width="640" height="200" fill="${floor}"/><g class="stuff" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${stuff}</g>`}}></svg>`
}

// All you can see of anybody in the dark.
export const Eyes = ({n = 0}) => Array.from({length: n}, (_, i) => html`<svg key=${i} class=${'eyes e' + i % 5} viewBox="0 0 60 30" aria-hidden="true"><g><circle cx="16" cy="15" r="11.500" fill="#fff"/><circle cx="44" cy="15" r="11.500" fill="#fff"/><g class="look"><circle cx="16" cy="15" r="5.600" fill="${INK}"/><circle cx="44" cy="15" r="5.600" fill="${INK}"/></g></g></svg>`)

// ---------- The deceased, in a frame ----------

const HATS = {
  lord: '<path d="M27 32h46M33 31V7h34v24" fill="#1c1242"/><path d="M33 25h34" stroke="#e0483a" stroke-width="5"/>',
  aunt: '<path d="M10 31q40 12 80 0-12-6-20-7Q66 4 50 4T30 24q-8 1-20 7Z" fill="#ffd98a"/><path d="M31 24q19 6 38 0" fill="none" stroke="#ff5d8f" stroke-width="6"/><circle cx="67" cy="21" r="7" fill="#ff8fb3"/>',
  colonel: '<path d="M22 24q0-15 28-15t28 15l-4 9H26Z" fill="#2f7f5e"/><path d="M24 33q26 10 52 0l2 6q-28 9-56 0Z" fill="#1c1242"/><circle cx="50" cy="21" r="5" fill="#ffcf33"/>',
  duchess: '<path d="M26 34 22 12l14 10L50 4l14 18 14-10-4 22Z" fill="#ffcf33"/><circle cx="50" cy="23" r="4" fill="#e0483a"/>',
  butler: '<path d="M22 36Q18 12 50 12t28 24q-8-14-24-13-20 1-32 13Z" fill="#1c1242"/>',
  professor: '<path d="M50 6 88 21 50 36 12 21Z" fill="#1c1242"/><path d="M50 21l30 4v14" fill="none" stroke="#ffcf33" stroke-width="3.500"/><circle cx="80" cy="41" r="4" fill="#ffcf33"/>',
  singer: '<path d="M16 66Q0 20 38 14 50 0 64 14q36 8 20 52 2-30-18-36-18 8-34 0Q14 38 16 66Z" fill="#e0483a"/><path d="M68 20q18-16 20-6t-18 12Z" fill="#a784ff"/>',
  grimble: '<path d="M22 33q0-20 28-20t28 20Z" fill="#a86f3f"/><path d="M20 33h42q22 0 24 6-34 5-66 0Z" fill="#7a4a28"/>',
  chef: '<path d="M32 36V26Q16 22 24 10t20-2q8-8 16-1 14-5 18 6 2 11-12 13v10Z" fill="#fff"/>',
  baroness: '<path d="M12 33q38 10 76 0l-6-7H18Z" fill="#8a2b6b"/><path d="M30 26q0-16 20-16t20 16Z" fill="#8a2b6b"/><path d="M64 20q8-20 22-16-6 14-20 20Z" fill="#2fc0b5"/>',
  mayor: '<path d="M14 26Q32 6 50 10t36 16l-6 10Q50 24 20 36Z" fill="#1c1242"/><path d="M50 10l4 10-8 0Z" fill="#ffcf33"/>'
}
const TASH = '<path d="M50 72q-6-8-16-4-6 3-12-1 4 13 16 11 8-1 12-6 4 5 12 6 12 2 16-11-6 4-12 1-10-4-16 4Z" fill="#1c1242" stroke="none"/>'
const PEARLS = '<g fill="#fff">' + [[22, 95], [31, 100], [41, 103], [51, 104], [61, 103], [71, 100], [79, 95]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('') + '</g>'
const TIE = '<path d="M50 99 32 90v19ZM50 99l18-9v19Z" fill="#1c1242"/>'
const EXTRA = {lord: TASH, colonel: TASH, mayor: '<path d="M20 90q30 26 60 0" fill="none" stroke="#ffcf33" stroke-width="7"/><circle cx="50" cy="106" r="7" fill="#ffcf33"/>', aunt: PEARLS, duchess: PEARLS, singer: PEARLS, baroness: PEARLS, butler: TIE, chef: TASH, professor: '<g fill="none" stroke-width="3.500"><circle cx="37" cy="54" r="12"/><circle cx="63" cy="54" r="12"/><path d="M49 54h2"/></g>', grimble: '<path d="M26 66q4 30 24 30t24-30q-10 12-24 6-14 6-24-6Z" fill="#fff"/>'}
export const Portrait = ({look, cls = ''}) => html`<svg class=${'portrait ' + cls} viewBox="0 0 140 164" aria-hidden="true" dangerouslySetInnerHTML=${{__html: `<g stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round">
  <rect x="4" y="4" width="132" height="156" rx="6" fill="#ffcf33"/><rect x="17" y="17" width="106" height="130" rx="2" fill="#3b2a6b"/>
  <svg x="17" y="17" width="106" height="130" viewBox="0 0 106 130"><path d="M-6 150V122q8-22 34-24h50q26 2 34 24v28Z" fill="#6b5aa8" transform="translate(0 0)"/><g transform="translate(3 13)"><ellipse cx="50" cy="58" rx="31" ry="35" fill="#d9cdf0"/>${HATS[look] || ''}
    <path d="M28 55q9 7 18 0M54 55q9 7 18 0" fill="none" stroke-width="4"/>${EXTRA[look] || ''}</g></svg>
  <path d="M96 4h40v40Z" fill="${INK}"/></g>`}}></svg>`

// ---------- The house itself ----------

// Rooms are laid out like a doll's house, with the shorter row on top.
// "inside" draws whatever belongs in each room.
export const House = ({rooms, dark, inside}) => html`<div class=${`house n${rooms.length}${dark ? ' dark' : ''}`}>${rooms.map((r, i) => inside(r, i))}</div>`
