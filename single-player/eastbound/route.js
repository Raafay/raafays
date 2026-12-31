// Picking where to ride. One window for every kind of ride: the whole road as a line with every junction on it, in the order you pass them. Tap where
// you set off from, then where you are going, and the stretch in between lights up, on the line and on the little map.
import { ROADS } from './stops.js'
import { places, find, trip, away, size, ROUND, WAYS, LEAST, ends } from './places.js'
const MILE = 1609.344, el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e }
export const far = m => { const n = m / MILE; return n < 10 ? n.toFixed(1) : String(Math.round(n)) }

// Each road as it lies on the map, north at the top: points an equal distance apart along it, on a sheet 1000 across and h down.
const LIES = {
  a406: { h: 543, line: '31 543,32 526,29 510,18 497,10 482,6 466,5 449,7 433,7 416,4 399,4 382,0 370,12 358,24 347,39 338,49 325,59 312,73 302,85 291,96 279,110 272,110 256,112 240,119 224,132 215,147 206,163 200,177 192,193 187,204 174,217 163,225 149,230 132,241 120,257 116,273 115,287 105,300 94,312 83,323 70,336 59,351 51,367 46,383 44,399 38,414 30,430 24,442 12,457 8,471 15,488 16,505 17,520 10,535 2,552 0,569 0,584 7,601 8,617 6,634 9,651 13,666 19,681 20,697 14,712 19,718 35,731 46,743 57,757 68,773 69,790 69,806 75,820 85,835 91,852 90,869 87,884 90,898 100,905 116,909 132,909 149,916 165,923 180,932 194,941 208,949 223,957 238,968 251,980 263,984 279,986 296,986 312,981 329,987 344,994 360,997 376,1000 393' },
  m62: { h: 281, line: '0 275,10 273,19 278,30 281,39 281,49 279,60 280,70 277,80 275,90 272,101 271,111 270,121 267,132 264,142 264,153 262,162 258,173 256,183 255,193 252,203 249,212 243,219 235,224 226,231 218,232 210,236 201,240 191,249 188,259 185,268 179,278 175,287 170,294 163,302 155,311 150,320 145,330 143,340 139,349 135,358 129,365 121,372 114,382 113,392 110,402 108,412 105,422 102,432 97,442 98,452 98,460 92,469 86,478 80,487 75,497 71,507 69,514 62,520 54,519 43,525 34,530 25,539 24,549 25,560 23,570 22,576 30,585 35,595 32,606 32,616 31,626 35,637 36,647 35,658 37,664 45,673 50,683 51,693 53,703 51,714 49,724 48,729 57,739 61,749 61,760 60,770 60,781 60,791 60,802 61,811 66,821 69,832 70,842 71,853 70,863 68,872 63,881 56,890 52,898 46,905 38,912 29,920 23,930 20,940 18,951 15,960 10,969 6,980 3,990 0,1000 0' },
  m25: { h: 883, line: '948 501,938 523,940 551,926 573,908 594,892 616,880 641,862 661,843 681,841 708,843 735,844 762,842 789,831 811,808 824,781 831,757 843,731 852,704 853,677 862,650 861,624 865,601 881,574 880,547 883,520 879,494 870,467 864,441 865,417 879,390 883,365 873,343 856,329 832,307 817,280 811,263 790,245 771,218 775,192 781,166 789,140 779,118 763,93 753,70 738,66 712,54 687,40 663,28 639,9 619,0 593,1 566,4 539,17 515,28 491,43 467,51 442,55 415,48 389,52 362,47 335,25 319,12 296,7 268,10 241,15 214,20 187,29 162,47 141,57 115,62 89,88 80,110 64,115 38,130 15,153 2,180 0,207 0,232 10,259 7,286 9,311 0,335 7,356 25,370 49,393 59,420 58,446 55,472 58,499 51,525 46,552 50,576 63,603 63,631 66,658 67,685 71,709 59,735 51,763 49,785 64,811 73,834 88,855 106,879 118,900 136,917 157,937 176,959 193,973 216,977 243,991 267,1000 293,993 319,988 346,980 372,973 399,975 426,973 454,964 480,948 501' }
}
for (const q of Object.values(LIES)) q.line = q.line.split(',').map(p => p.split(' ').map(Number))
// How long a stretch takes at the speed limit, in minutes.
const MPH = { a406: 43, m62: 70, m25: 69 }, minutes = (road, m) => Math.max(1, Math.round(m / MILE / MPH[road] * 60)), spell = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`

// What the button that opens the window says: the ride in a few words, and a line under it.
export function wording(kind, road, way) {
  const label = ROADS[road].label; if (!way) { const s = ROADS[road].stops; return [`The whole ${label}`, `${ROUND[road] ? `One lap from ${s[0].name}` : `${s[0].name} to ${s.at(-1).name}`}, ${far(s.at(-1).s)} miles`] }
  if (kind === 'high') return [`From ${way.from.name}`, `${ROUND[road] ? 'Going' : 'Towards'} ${way.to.name}`]
  return [`${way.from.name} to ${way.to.name}`, `${far(way.far)} miles${kind === 'easy' ? `, about ${spell(minutes(road, way.far))}` : ''}`]
}

// Opens the window. kind: high, time, easy or race. way: the ride that is picked now, or null for a whole road. Gives back { from, to }, { from, back } for a
// high score ride, { whole: true }, or null if they close it.
export function pickRoute({ road, kind, way }) {
  const high = kind === 'high', least = LEAST[kind] || LEAST.easy, L = size(road), round = !!ROUND[road], all = places(road), first = () => trip(road, '', '', least); let whole = kind === 'time' && !way, w = way || (high ? away(road) : first()), turn = 'from', answer = null
  const box = el('dialog', { id: 'picker' }), say = el('h2'), list = el('ol', { className: `stops ${ROADS[road].label[0] === 'M' ? 'blue' : 'green'}` }), sum = el('p', { className: 'sum' }), rows = new Map(), heads = []
  const end = (k, name) => { const b = el('button', { className: 'end', type: 'button', onclick: () => { turn = k; whole = false; show(true) } }, el('small', { textContent: name }), el('b')); return b }, from = end('from', 'From'), to = end('to', 'To')
  const swap = el('button', { className: 'swap', type: 'button', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/></svg>', onclick: () => { w = trip(road, w.to.id, w.from.id, least); turn = 'to'; show(true) } }); swap.setAttribute('aria-label', 'Swap them round')
  // a high score ride has a way to go instead of a place to get to, and a timed one can be the whole road
  const two = high ? [0, 1].map(i => el('button', { type: 'button', textContent: round ? WAYS[road][i][0].toUpperCase() + WAYS[road][i].slice(1) : `Towards ${WAYS[road][i]}`, onclick: () => { w = away(road, w.from.id, !i); show() } })) : kind === 'time' ? [`The whole ${ROADS[road].label}`, 'Between junctions'].map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => { whole = !i; turn = 'from'; show(true) } })) : null
  const pick = p => { if (high) w = away(road, p.id, w.back); else if (whole || turn === 'from') { w = trip(road, p.id, whole ? '' : w.to.id, least); whole = false; turn = 'to' } else w = trip(road, w.from.id, p.id, least); show() }

  // the line: every place in the order it comes, under the part of the country it is in
  let part = ''; for (const p of all) {
    if (p.part !== part) { part = p.part; const h = el('li', { className: 'part' }, el('i', { className: 'rail' }), el('span', { textContent: part })); heads.push([h, p]); list.append(h) }
    const chip = p.ref ? p.ref : p.meets, b = el('button', { className: 'stop', type: 'button', onclick: () => pick(p) }, el('i', { className: 'rail' }), el('span', {}, el('b', { textContent: p.name }), p.also && el('small', { textContent: p.also })), el('em'), chip && el('i', { className: p.ref ? 'num' : chip[0] === 'M' ? 'num m' : 'num a', textContent: chip })); rows.set(p.id, b); list.append(el('li', {}, b))
  }
  const NS = 'http://www.w3.org/2000/svg', lie = LIES[road], svg = document.createElementNS(NS, 'svg'), draw = ['all', 'on', 'dot a', 'dot b'].map(c => { const q = document.createElementNS(NS, 'path'); q.setAttribute('class', c); svg.append(q); return q }); svg.setAttribute('viewBox', `-45 -45 1090 ${lie.h + 90}`); svg.setAttribute('aria-hidden', 'true')
  const spot = s => { const f = Math.max(0, Math.min(1, s / L)) * (lie.line.length - 1), i = Math.min(lie.line.length - 2, Math.floor(f)), t = f - i, [a, b] = [lie.line[i], lie.line[i + 1]]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(v => v.toFixed(0)).join(' ') }
  const line = (a, b) => { const n = Math.max(2, Math.ceil((b - a) / L * lie.line.length)); return 'M' + Array.from({ length: n + 1 }, (_, i) => spot(a + (b - a) * i / n)).join('L') }; draw[0].setAttribute('d', line(0, L))

  function show(jump) {
    const A = whole ? all[0].s : find(road, w.from.id).s, way_ = whole || !w.back ? 1 : -1, gone = s => { const d = (s - A) * way_; return round ? ((d % L) + L) % L : d }, B = whole || high ? null : find(road, w.to.id).s, long = whole ? L : B == null ? round ? L : way_ > 0 ? L - A : A : gone(B), inside = s => { const q = gone(s); return q >= 0 && q <= long + .5 }, reach = whole || high || turn === 'from' ? null : new Set(ends(road, find(road, w.from.id), least).map(p => p.id)), lit = (a, b) => inside((a + b) / 2) && gone((a + b) / 2) > 0
    all.forEach((p, i) => {
      const b = rows.get(p.id), up = i ? lit(all[i - 1].s, p.s) : round && lit(all.at(-1).s, L + p.s), down = i < all.length - 1 ? lit(p.s, all[i + 1].s) : round && lit(p.s, L + all[0].s), start = whole ? !i : p.id === w.from.id, stop = whole ? round ? !i : i === all.length - 1 : !high && p.id === w.to.id
      b.className = ['stop', up && 'up', down && 'down', inside(p.s) && 'in', start && 'start', stop && !start && 'finish', way_ < 0 && 'rev', round && (!i ? 'top' : i === all.length - 1 && 'bottom')].filter(Boolean).join(' '); b.disabled = !!reach && !reach.has(p.id) && !start; b.setAttribute('aria-pressed', start || stop)
      b.children[2].textContent = start ? whole && round ? 'Start and finish' : 'Start' : stop ? 'Finish' : reach && !b.disabled ? `${far(Math.min(...[1, -1].map(k => { const d = (p.s - A) * k; return round ? ((d % L) + L) % L : Math.abs(d) })))} mi` : ''
      const h = heads.find(h => h[1] === p); if (h) h[0].className = ['part', up && 'up', way_ < 0 && 'rev', !i && !round && 'first'].filter(Boolean).join(' ')
    })
    const S = ROADS[road].stops; from.lastChild.textContent = whole ? S[0].name : w.from.name; to.lastChild.textContent = whole ? S.at(-1).name : w.to.name; from.setAttribute('aria-pressed', !whole && !high && turn === 'from'); to.setAttribute('aria-pressed', !whole && turn === 'to'); swap.disabled = whole
    say.textContent = whole ? 'Where to ride' : turn === 'from' ? 'Where do you set off?' : 'Where are you going?'; if (two) two.forEach((b, i) => { b.setAttribute('aria-pressed', high ? w.back === !i : whole === !i); if (high) b.disabled = away(road, w.from.id, !i).back !== !i })
    sum.textContent = whole ? `${far(S.at(-1).s)} miles, with places to save on the way` : high ? `${far(w.far)} miles of road ahead of you` : `${far(w.far)} miles${kind === 'easy' ? `, about ${spell(minutes(road, w.far))}` : kind === 'race' ? '. The shortest race is 5 miles' : ' against the clock'}`
    const to_ = A + way_ * long, wrap = round && !whole && (to_ > L || to_ < 0); draw[1].setAttribute('d', whole || high && round ? line(0, L) : !wrap ? line(Math.min(A, to_), Math.max(A, to_)) : to_ > L ? line(A, L) + line(0, to_ - L) : line(0, A) + line(to_ + L, L)); draw[2].setAttribute('d', `M${spot(A)}h.1`); draw[3].setAttribute('d', whole ? round ? '' : `M${spot(L)}h.1` : B == null ? '' : `M${spot(B)}h.1`)
    if (jump) { const b = rows.get(whole ? all[0].id : turn === 'to' ? w.to.id : w.from.id), y = b.offsetTop - list.clientHeight * .38; list.scrollTo({ top: y, behavior: jump === true ? 'smooth' : 'auto' }) }
  }
  return new Promise(done => {
    const shut = el('button', { className: 'shut', type: 'button', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>', onclick: () => box.close() }), ok = el('button', { className: 'main', type: 'button', textContent: 'Done', onclick: () => { answer = whole ? { whole: true } : high ? { from: w.from.id, back: w.back } : { from: w.from.id, to: w.to.id }; box.close() } }); shut.setAttribute('aria-label', 'Close')
    const row = two && el('div', { className: 'row two' }, ...two); row?.setAttribute('role', 'group'); box.append(shut, say, ...[high ? null : el('div', { className: 'ends' }, from, swap, to), row].filter(Boolean), svg, sum, list, ok)
    box.addEventListener('close', () => { box.remove(); done(answer) }); box.addEventListener('click', e => { if (e.target === box) box.close() }); document.body.append(box); box.showModal(); show('now'); ok.focus({ preventScroll: true })
  })
}
