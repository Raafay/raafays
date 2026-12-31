// The words and buttons on top of the picture.
import { LIST, get, COATS } from './look.js'
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
export const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props.data || {})) e.dataset[k] = v; e.append(...kids); return e }
export const wait = ms => new Promise(r => setTimeout(r, ms))
export const touch = matchMedia('(pointer: coarse)').matches

// Which screen is up. The body carries it too, so the styling can follow.
const SHEETS = ['home', 'tack', 'over', 'pause', 'gather']
export function screen(name) { document.body.dataset.at = name; for (const s of SHEETS) $('#' + s).hidden = !(s === name || (s === 'home' && name === 'load')) }
// How far the middle of the uncovered part of the screen is from the middle of the whole of it, as parts of its width and height.
export function free() { const s = SHEETS.map(n => $('#' + n)).find(e => !e.hidden), W = innerWidth, H = innerHeight; if (!s) return [0, 0]; const r = s.getBoundingClientRect(); return r.width > W * .8 ? [0, -r.height / 2 / H * .94] : r.left < W / 2 - r.width / 2 ? [r.right / 2 / W, 0] : [-(W - r.left) / 2 / W, 0] }

let saying, tipping, toasting, gaiting
export function say(big, small = '', { bad = false, ms = 1150 } = {}) { const e = $('#said'); e.className = bad ? 'on bad' : 'on'; e.replaceChildren(big, ...(small ? [make('small', { textContent: small })] : [])); clearTimeout(saying); saying = setTimeout(() => e.classList.remove('on'), ms) }
export const hush = () => { clearTimeout(saying); $('#said').classList.remove('on'); tip('') }
export function tip(text, ms = 0) { const e = $('#tip'); clearTimeout(tipping); if (text) e.textContent = text; e.classList.toggle('on', !!text); if (text && ms) tipping = setTimeout(() => e.classList.remove('on'), ms) }
export function toast(text, ms = 2200) { const e = $('#toast'); e.textContent = text; e.classList.add('on'); clearTimeout(toasting); toasting = setTimeout(() => e.classList.remove('on'), ms) }
export function gait(text) { const e = $('#gait'); e.textContent = text; e.classList.add('on'); clearTimeout(gaiting); gaiting = setTimeout(() => e.classList.remove('on'), 1500) }
// A quick cut through dark, so the horse can be somewhere else without a jump. `fn` runs while it's dark.
export async function dip(fn, ms = 170) { const e = $('#dip'); e.classList.add('on'); await wait(ms); try { await fn() } finally { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); e.classList.remove('on') } }
let counted = ''
export function count(text) { if (text === counted) return; counted = text; const e = $('#count'); e.className = ''; if (!text) return; e.textContent = text; void e.offsetWidth; e.className = 'on beat' }

export const time = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's' }
export const place = n => { const t = n % 100, u = n % 10; return n.toLocaleString('en-GB') + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th') }
export const describe = l => l.kind === 'unicorn' ? `${get('coat', l.coat).name} unicorn` : `${get('coat', l.coat).name} ${get('build', l.build).name}`

/* ---------- the tack room ---------- */
const TABS = {
  horse: [['kind', 'Horse or unicorn'], ['coat', 'Coat'], ['build', 'Build'], ['face', 'Face'], ['socks', 'Legs'], ['mane', 'Mane'], ['hair', 'Mane and tail colour'], ['horn', 'Horn']],
  tack: [['saddle', 'Saddle'], ['leather', 'Saddle colour'], ['cloth', 'Saddle cloth'], ['trim', 'Edging'], ['bridle', 'Bridle'], ['bonnet', 'Ear bonnet'], ['boots', 'Boots']],
  rider: [['jacket', 'Jacket'], ['hat', 'Hat'], ['breeches', 'Breeches'], ['skin', 'Skin']]
}
const two = c => c.patches ? `linear-gradient(115deg, ${c.hex} 0 48%, ${c.patches} 52%)` : c.rainbow ? 'conic-gradient(#ff7a7a,#ffc46b,#f4ec7a,#8be08f,#7fc4ff,#c79bff,#ff7a7a)' : c.hair ? `linear-gradient(115deg, ${c.hex} 0 62%, ${c.hair} 66%)` : c.hex
export function tackRoom({ look, tab, onTab, onPick, onLook }) {
  for (const b of $$('#tack [data-tab]')) { b.setAttribute('aria-selected', b.dataset.tab === tab); b.onclick = () => onTab(b.dataset.tab) }
  const box = $('#parts'), top = box.dataset.tab === tab ? box.scrollTop : 0, lefts = Object.fromEntries($$('#parts .swatches').map(e => [e.dataset.part, e.scrollLeft])); box.dataset.tab = tab
  box.replaceChildren(...TABS[tab].filter(([p]) => p !== 'horn' || look.kind === 'unicorn').map(([part, name]) => {
    const list = LIST[part].filter(o => part !== 'coat' || (look.kind === 'unicorn' ? o.magic || ['white', 'grey', 'black', 'palomino', 'bay', 'chestnut'].includes(o.id) : !o.magic)), now = get(part, look[part]); if (part === 'coat' && look.kind === 'unicorn') list.sort((a, b) => (b.magic || 0) - (a.magic || 0))
    const row = make('div', { className: 'swatches', data: { part } }, ...list.map(o => { const dot = 'hex' in o && (o.hex || o.id === 'none' || o.id === 'own'), b = make('button', { type: 'button', className: dot ? 'dot' + (o.id === 'none' ? ' none' : '') : 'chip', textContent: dot ? '' : o.name, title: o.name }); if (dot && o.id !== 'none') b.style.background = o.id === 'own' ? two(COATS.find(c => c.id === look.coat)).replace(/^#.*/, get('coat', look.coat).hair || '#333') : two(o); if (o.id === 'own') b.style.background = get('coat', look.coat).hair; b.setAttribute('aria-label', o.name); b.setAttribute('aria-pressed', o.id === now.id); b.onclick = () => onPick(part, o.id); return b }))
    const sec = make('div', { className: 'part' }, make('h3', {}, name, part !== 'skin' && list.some(o => o.hex) ? make('span', { textContent: now.name }) : ''), row); sec.addEventListener('pointerdown', () => onLook(part)); requestAnimationFrame(() => { if (part in lefts) row.scrollLeft = lefts[part]; else { const b = row.querySelector('[aria-pressed=true]'); if (b) row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2 } }); return sec
  })); box.scrollTop = top
}

/* ---------- the ranking ---------- */
const ROSETTE = ['', '#b01e2a', '#1f4fb5', '#c99a06', '#1f7a43', '#d8628f', '#d9691f'] // first is red in Britain, then blue, yellow, green, pink, orange
export function rankRow(r) { const n = make('i', r.place <= 6 ? { className: 'place', textContent: r.place } : { textContent: r.place }); if (r.place <= 6) n.style.background = ROSETTE[r.place]; return make('li', { className: r.me ? 'me' : '' }, n, make('b', { textContent: r.name }), make('span', { textContent: r.points.toLocaleString('en-GB') })) }
export function rankTable(data) { const rows = []; let last = 0; for (const r of data.rows) { if (last && r.place > last + 1) rows.push(make('li', { className: 'gap' })); rows.push(rankRow(r)); last = r.place } $('#table').replaceChildren(...(rows.length ? rows : [make('li', { className: 'empty', textContent: 'Nobody has jumped this one yet.' })])) }

export function help() {
  const p = t => make('p', { textContent: t }), h = t => make('h3', { textContent: t }); $('#how').replaceChildren(
    ...(touch ? [p('Slide your thumb sideways to steer. Slide up for more pace, down for less.'), p('Tap to take off. Count the strides, three, two, one, and tap on the beat of the hooves.')] : [p('Steer with the left and right arrows, or drag with the mouse. Up for more pace, down for less.'), p('Press space to take off, or click. Count the strides, three, two, one, and jump on the beat of the hooves.')]),
    p('Come in straight, to the middle of the fence. Big wide fences need more pace.'),
    h('Scoring'), p('It\'s an Accumulator, a real showjumping competition. Fence 1 is worth 1 point, fence 2 is worth 2, and so on. A fence that comes down scores nothing.'),
    p('Beside the last of every ten fences is a joker. It\'s bigger and pays double, but costs you double if it falls. You choose.'),
    p('A refusal costs 4 points. A second refusal ends the ride. So does a fall, three fences down in a row, or 45 seconds between fences. Each second over the time allowed costs a point.'),
    p('After ten fences the course goes up and starts again.'),
    h('Just riding'), p(touch ? 'Slide up to go from walk to trot, canter and gallop, and down to slow and halt. Your horse jumps logs and walls by itself.' : 'Up and down change from walk to trot, canter and gallop. Your horse jumps logs and walls by itself.'))
}
