// Every drawing on the maths pages. Each one is a small function that gives back an SVG.
// The browser and make.js both use this file.
(() => {
  'use strict';
  const Maths = typeof module === 'object' ? require('./core.js') : window.Maths;
  const {show} = Maths;
  const INK = '#172445', SOFT = '#7c8aa8', PALE = '#d5deec', BLUE = '#4a74f0', YELLOW = '#ffcb3d', RED = '#f4664f', GREEN = '#2fb58b', LILAC = '#ab95f5', SKY = '#7cc4ff', WHITE = '#fff';
  const COLOURS = {blue:BLUE, yellow:YELLOW, red:RED, green:GREEN, purple:LILAC, sky:SKY};

  const f = v => Math.round(v * 10) / 10;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const svg = (w, h, body, label = '') => `<svg class="pic" viewBox="0 0 ${f(w)} ${f(h)}" style="--w:${f(w)};--h:${f(h)}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const line = (x1, y1, x2, y2, more = '') => `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" ${more}/>`;
  const rect = (x, y, w, h, fill, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${more}/>`;
  const circle = (x, y, r, fill, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${more}/>`;
  const poly = (points, fill, more = '') => `<path d="M${points.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}Z" fill="${fill}" ${more}/>`;
  const text = (x, y, t, size = 16, more = '') => `<text x="${f(x)}" y="${f(y)}" font-size="${f(size)}" ${more.includes('text-anchor') ? '' : 'text-anchor="middle" '}${more}>${esc(t)}</text>`;
  const ink = (body, width = 2.4) => `<g stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none">${body}</g>`;
  const polar = (x, y, r, degrees) => [x + r * Math.sin(degrees * Math.PI / 180), y - r * Math.cos(degrees * Math.PI / 180)]; // 0 is straight up
  // A number, or a fraction such as 3/4 one on top of the other.
  function label(x, y, t, size = 16, more = '') {
    const [, whole, top, bottom] = /^(?:(\S+) )?(\S+)\/(\S+)$/.exec(t) || [];
    if (!bottom) return text(x, y, t, size, more);
    const w = whole ? size * .62 * whole.length : 0, half = Math.max(String(top).length, String(bottom).length) * size * .27 + 2;
    return (whole ? text(x - half, y + size * .1, whole, size, more) : '') + text(x + w / 2, y - size * .28, top, size * .8, more) + text(x + w / 2, y + size * .62, bottom, size * .8, more) +
      line(x + w / 2 - half, y - size * .1, x + w / 2 + half, y - size * .1, `stroke="${INK}" stroke-width="1.6"`);
  }

  // ---------- Things to count ----------

  const star = (n, a, b) => Array.from({length:n * 2}, (_, i) => polar(0, 0, i % 2 ? b : a, i * 180 / n));
  const ICONS = {
    dot: c => circle(0, 0, 15, c || BLUE),
    apple: () => `<path fill="${RED}" d="M0-8C-5-13-17-11-17 2c0 10 8 16 13 15 3-1 5-1 8 0 5 1 13-5 13-15C17-11 5-13 0-8Z"/><path fill="none" d="M0-8q0-6 4-9"/><path fill="${GREEN}" d="M3-12q4-7 11-5-3 6-11 5Z"/>`,
    star: () => poly(star(5, 18, 8.5), YELLOW),
    fish: () => `<path fill="${SKY}" d="M-17 0C-10-13 5-13 11-1l8-8-1 9 1 9-8-8C5 13-10 13-17 0Z"/><circle cx="-9" cy="-2" r="1.8" fill="${INK}" stroke="none"/>`,
    leaf: () => `<path fill="${GREEN}" d="M0 17C-15 8-13-10 0-18 13-10 15 8 0 17Z"/><path fill="none" d="M0 16V-7M0 6l6-5M0 0l-5-5"/>`,
    ball: () => `${circle(0, 0, 16.5, WHITE)}<path fill="${RED}" d="M0-16.500A16.500 16.500 0 0 1 14.300 8.250L0 0Z"/><path fill="${YELLOW}" d="M14.300 8.250A16.500 16.500 0 0 1-14.300 8.250L0 0Z"/>`,
    flower: () => [0, 72, 144, 216, 288].map(a => circle(...polar(0, 0, 9.5, a), 7.5, LILAC)).join('') + circle(0, 0, 6, YELLOW),
    boat: () => `<path fill="${BLUE}" d="M-17 6h34l-6 10h-22Z"/><path fill="${WHITE}" d="M-1 3v-20L-14 3Z"/><path fill="${YELLOW}" d="M4 3v-14L14 3Z"/>`,
    cup: () => `<path fill="none" d="M9-7h4q5 0 5 6t-9 6"/><path fill="${YELLOW}" d="M-14-13h23V5q0 10-9 10h-5q-9 0-9-10Z"/>`,
    shell: () => `<path fill="#ffc2a8" d="M0 15C-22 11-20-15 0-16 20-15 22 11 0 15Z"/><path fill="none" d="M0 14v-29M-1 14l-11-23M1 14l11-23"/>`,
    pencil: () => `<path fill="${YELLOW}" d="M-5 11v-26q0-3 5-3t5 3v26Z"/><path fill="${WHITE}" d="M-5 11h10l-5 9Z"/><path fill="none" d="M-5-11h10"/>`,
    egg: () => `<path fill="#ffe9cf" d="M0-17C9-17 14-3 14 4A14 13 0 0 1-14 4C-14-3-9-17 0-17Z"/>`,
    book: () => `<path fill="${GREEN}" d="M-13-16h22q4 0 4 4v28h-22q-4 0-4-4Z"/><path fill="${WHITE}" d="M-9 9h22v7H-9q-4 0-4-3.500T-9 9Z"/>`,
    kite: () => `<path fill="${RED}" d="M0-18 13-3 0 12-13-3Z"/><path fill="none" d="M0-18v30M-13-3h26M0 12q6 3 1 7"/>`,
    car: () => `<path fill="${BLUE}" d="M-18 6v-6q0-3 4-3l5-8H7l6 8q5 0 5 4v5Z"/>${circle(-9, 7, 4.500, WHITE)}${circle(10, 7, 4.500, WHITE)}`,
    bird: () => `<path fill="${SKY}" d="M-17 1C-13-12 2-13 9-6l9 2-8 4C8 11-8 14-17 1Z"/><circle cx="7" cy="-4" r="1.700" fill="${INK}" stroke="none"/><path fill="none" d="M-9 2q6 4 10-3"/>`
  };
  const icon = (name, x, y, s = 1, colour) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * 100) / 100})">${ICONS[name](colour)}</g>`;

  const DICE = {1:[[1, 1]], 2:[[0, 0], [2, 2]], 3:[[0, 0], [1, 1], [2, 2]], 4:[[0, 0], [2, 0], [0, 2], [2, 2]], 5:[[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6:[[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]};
  // Where to put n things: in rows of five, like the dots on dice, in one line, or scattered.
  function spots(n, look, r) {
    if (look === 'dice') return n < 7 ? DICE[n] || [] : [...DICE[5], ...DICE[n - 5].map(([x, y]) => [x + 3.4, y])];
    if (look === 'line') return Array.from({length:n}, (_, i) => [i, 0]);
    if (look === 'scatter') {
      const cols = n < 5 ? 3 : n < 8 ? 4 : n < 11 ? 5 : 6, rows = Math.max(2, Math.ceil(n * 1.35 / cols));
      const cells = Array.from({length:cols * rows}, (_, i) => [i % cols, Math.floor(i / cols)]);
      return r.some(cells, n).map(([x, y]) => [x * 1.12 + (r.next() - .5) * .22, y * 1.12 + (r.next() - .5) * .22]);
    }
    return Array.from({length:n}, (_, i) => [i % 5, Math.floor(i / 5)]);
  }
  function things(n, {look = 'rows', of = 'dot', colour, cross = 0, r, named} = {}) {
    const at = spots(n, look, r), gap = 44;
    const right = Math.max(0, ...at.map(p => p[0])), low = Math.max(0, ...at.map(p => p[1]));
    const left = Math.min(0, ...at.map(p => p[0])), high = Math.min(0, ...at.map(p => p[1]));
    const X = x => (x - left) * gap + 24, Y = y => (y - high) * gap + 24;
    const gone = at.slice(n - cross).map(([x, y]) => line(X(x) - 15, Y(y) + 15, X(x) + 15, Y(y) - 15, `stroke="${INK}" stroke-width="4"`)).join('');
    return svg((right - left) * gap + 48, (low - high) * gap + 48, ink(at.map(([x, y], i) => `<g class="one"${i >= n - cross ? ' opacity=".4"' : ''}>${icon(of, X(x), Y(y), 1, colour)}</g>`).join('') + gone, 2), named ?? 'Some things to count');
  }
  // Two groups one above the other, lined up to compare or add.
  function twoRows(a, b, of = 'dot', other = of) {
    const most = Math.max(a, b), gap = most > 7 ? 36 : 44, s = gap / 44;
    const row = (n, y, name, colour) => Array.from({length:n}, (_, i) => `<g class="one">${icon(name, 24 * s + i * gap, y, s, colour)}</g>`).join('');
    return svg(most * gap + 4, 108 * s, ink(row(a, 24 * s, of, BLUE) + row(b, 82 * s, other, YELLOW), 2), 'Two rows to compare');
  }
  // Frames of ten: a in blue, then b in yellow.
  function frame(a, b = 0, {cells = Math.max(10, Math.ceil((a + b) / 10) * 10), empty = false, named} = {}) {
    const s = 44, frames = Math.ceil(cells / 10), per = cells < 10 ? cells : 5;
    let out = '';
    for (let i = 0; i < cells; i++) {
      const x = 4 + (i % per) * s, y = 4 + Math.floor(i / per) * s + Math.floor(i / 10) * 12;
      out += `<g class="cell" data-i="${i}">${rect(x, y, s, s, WHITE)}${i < a + b ? circle(x + s / 2, y + s / 2, 16, i < a ? BLUE : YELLOW, 'class="one"') : empty ? '' : ''}</g>`;
    }
    return svg(per * s + 8, (cells < 10 ? 1 : 2) * frames * s + (frames - 1) * 12 + 8, ink(out, 2), named ?? 'A frame with ' + cells + ' spaces, some filled');
  }
  function groups(k, n, of = 'dot') {
    const cols = k < 4 ? k : k === 4 ? 2 : k < 7 ? 3 : 4, w = 104, h = 92, look = n < 7 ? DICE[n] : spots(n, 'rows');
    const s = n < 7 ? 26 : 18;
    return svg(cols * w, Math.ceil(k / cols) * h, ink(Array.from({length:k}, (_, g) => {
      const x = (g % cols) * w + 4, y = Math.floor(g / cols) * h + 4, mx = Math.max(...look.map(p => p[0])), my = Math.max(...look.map(p => p[1]));
      return rect(x, y, w - 8, h - 8, WHITE, `rx="24" stroke="${SOFT}"`) + look.map(([a, b]) => `<g class="one">${icon(of, x + (w - 8) / 2 + (a - mx / 2) * s, y + (h - 8) / 2 + (b - my / 2) * s, n < 7 ? .56 : .46)}</g>`).join('');
    }).join(''), 2), k + ' groups with the same number in each');
  }
  function array(rows, cols, of = 'dot', colour) {
    const s = Math.min(40, 330 / cols), k = s / 44;
    let out = '';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out += `<g class="one">${icon(of, (x + .5) * s + 2, (y + .5) * s + 2, k, colour)}</g>`;
    return svg(cols * s + 4, rows * s + 4, ink(out, 2 / Math.max(.6, k)), rows + ' rows of ' + cols);
  }

  // ---------- Number lines, bars and blocks ----------

  function numberLine({from = 0, to = 10, step = 1, every = step, arrow, jumps = [], blank = [], dots = [], form = show, named, parts}) {
    const wide = Math.max(show(from).length, show(to).length) > 5, x0 = wide ? 34 : 22, x1 = 360 - x0, base = jumps.length ? 92 : arrow != null ? 62 : 26, X = v => x0 + (v - from) / (to - from) * (x1 - x0);
    const count = Math.round((to - from) / step), size = Math.min(17, Math.max(12, 340 / ((to - from) / every + 1) / 1.75));
    let out = line(x0 - 12, base, x1 + 12, base), names = '';
    for (let i = 0; i <= count; i++) {
      const v = Maths.tidy(from + i * step), big = Math.abs(((v - from) / every) - Math.round((v - from) / every)) < 1e-6;
      out += line(X(v), base - (big ? 9 : 5), X(v), base + (big ? 9 : 5), big ? '' : 'stroke-width="1.6"');
      if (big && !blank.includes(v)) names += label(X(v), base + 27, form(v), size);
    }
    for (const [a, b, name] of jumps) {
      const mid = (X(a) + X(b)) / 2, high = Math.min(46, 16 + Math.abs(X(b) - X(a)) * .4), way = b > a ? 1 : -1;
      out += `<path d="M${f(X(a))} ${base - 11}Q${f(mid)} ${f(base - 11 - high * 1.7)} ${f(X(b))} ${base - 11}" stroke="${BLUE}"/><path d="M${f(X(b) - way * 9)} ${base - 20}L${f(X(b))} ${base - 11}L${f(X(b) + way * 1)} ${base - 23}" stroke="${BLUE}"/>`;
      if (name) names += text(mid, base - 18 - high * .85, name, 17, `fill="#2446c4"`);
    }
    for (const v of dots) out += circle(X(v), base, 6, BLUE);
    if (arrow != null) out += `<path d="M${f(X(arrow))} ${base - 12}v-22m-7 14 7 9 7-9" stroke="${RED}" stroke-width="3.4"/>` + (parts ? '' : text(X(arrow), base - 41, '?', 20, 'stroke="none" fill="#c23a24"'));
    return svg(360, base + (/\//.test(form(from + step) + form(to)) ? 46 : 36), ink(out) + names, named ?? 'A number line from ' + form(from) + ' to ' + form(to)).replace('<svg', `<svg data-x0="${x0}" data-x1="${x1}"`);
  }
  // A whole, and the parts it is made of. A part can be a number or a question mark.
  function bar(whole, parts, sizes = parts.map(p => +String(p).replace(/[^\d.]/g, '') || 0)) {
    const known = sizes.reduce((a, b) => a + b, 0), w = 330;
    const share = sizes.map(s => Math.max(s || known * .4 / parts.length, known * .16)), sum = share.reduce((a, b) => a + b, 0);
    let x = 5, out = whole == null ? '' : rect(5, 5, w, 44, '#e2eaff', 'rx="8"') + text(5 + w / 2, 35, whole, 24, 'stroke="none"');
    parts.forEach((p, i) => { const pw = share[i] / sum * w; out += rect(x, whole == null ? 5 : 53, pw, 44, [YELLOW, '#a9ead9', '#ffc4b8', '#d9cffc'][i % 4], 'rx="8"') + text(x + pw / 2, whole == null ? 35 : 83, p, 24, 'stroke="none"'); x += pw; });
    return svg(340, whole == null ? 54 : 102, ink(out, 2).replace(/<text/g, `<text fill="${INK}"`), 'A bar split into parts');
  }
  function equalBar(parts, {shaded = 0, whole, each, top} = {}) {
    const w = 330, pw = w / parts;
    let out = '';
    for (let i = 0; i < parts; i++) out += rect(5 + i * pw, 34, pw, 48, i < shaded ? YELLOW : WHITE, `class="part" data-i="${i}"`) + (each != null ? label(5 + (i + .5) * pw, 65, each, Math.min(22, pw * .55, 2 * (pw - 5) / String(each).length), 'stroke="none" fill="' + INK + '"') : '');
    if (whole != null) out += `<path d="M5 26v-7h${w}v7" stroke-width="1.8"/>` + text(170, 13, whole, 17, `stroke="none" fill="${INK}"`);
    return svg(340, 88, ink(out, 2), 'A bar in ' + parts + ' equal parts');
  }
  // Hundreds, tens and ones as squares, sticks and small cubes.
  function blocks(n) {
    const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, o = n % 10, s = h ? 6.4 : 12, T = s * 10;
    let out = '', x = 3, high = T;
    const grid = (x, y, w, hh, fill, cls) => rect(x, y, w * s, hh * s, fill, `class="${cls}"`) + `<path stroke-width=".7" opacity=".6" d="${Array.from({length:w - 1}, (_, i) => `M${f(x + (i + 1) * s)} ${f(y)}v${f(hh * s)}`).join('')}${Array.from({length:hh - 1}, (_, i) => `M${f(x)} ${f(y + (i + 1) * s)}h${f(w * s)}`).join('')}"/>`;
    const across = h > 6 ? 5 : h > 4 ? 3 : h > 2 ? 2 : h;
    for (let i = 0; i < h; i++) { const y = 3 + Math.floor(i / across) * (T + 6); out += grid(3 + (i % across) * (T + 6), y, 10, 10, '#9db8ff', 'hundred'); high = Math.max(high, y + T - 3); }
    if (h) x += across * (T + 6) + 6;
    for (let i = 0; i < t; i++) out += grid(x + i * (s + 5), 3, 1, 10, '#7fdcc6', 'ten');
    if (t) x += t * (s + 5) + 8;
    for (let i = 0; i < o; i++) out += rect(x + Math.floor(i / 5) * (s + 5), 3 + T - (i % 5 + 1) * (s + 4) + 4, s, s, YELLOW, 'class="unit-cube"');
    if (o) x += Math.ceil(o / 5) * (s + 5);
    return svg(x + 3, high + 6, ink(out, 1.5), 'Blocks showing hundreds, tens and ones');
  }
  const PLACES = ['O', 'T', 'H', 'Th', 'TTh', 'HTh', 'M', 'TM'];
  // Digits in their columns. "after" is how many places follow the decimal point.
  function chart(number, {hide = [], light = -1} = {}) {
    const [whole, part = ''] = String(number).replace(/,/g, '').split('.'), digits = [...whole, ...part], w = 46;
    let out = '';
    digits.forEach((d, i) => {
      const place = whole.length - 1 - i, x = 4 + i * w + (part && i >= whole.length ? 12 : 0);
      out += rect(x, 28, w, 50, i === light ? '#fff0b8' : WHITE) + text(x + w / 2, 19, place >= 0 ? PLACES[place] : ['t', 'h', 'th'][-place - 1], 15, `stroke="none" fill="${SOFT}"`) + text(x + w / 2, 64, hide.includes(i) ? '' : d, 32, `stroke="none" fill="${INK}"`);
    });
    if (part) out += circle(4 + whole.length * w + 6, 66, 3.4, INK, 'stroke="none"');
    return svg(digits.length * w + 8 + (part ? 12 : 0), 82, ink(out, 2), 'A place value chart');
  }
  // Part of a hundred square, with a gap.
  function square(cells, gap) {
    const s = 46, xs = cells.map(n => (n - 1) % 10), ys = cells.map(n => Math.floor((n - 1) / 10)), left = Math.min(...xs), top = Math.min(...ys);
    return svg((Math.max(...xs) - left + 1) * s + 6, (Math.max(...ys) - top + 1) * s + 6, ink(cells.map((n, i) => {
      const x = 3 + (xs[i] - left) * s, y = 3 + (ys[i] - top) * s;
      return rect(x, y, s, s, n === gap ? '#fff0b8' : WHITE) + text(x + s / 2, y + 31, n === gap ? '?' : n, 22, `stroke="none" fill="${INK}"`);
    }).join(''), 2), 'A piece of a hundred square with one number missing');
  }

  // ---------- Fractions ----------

  function pie(parts, shaded, {r = 64, fill = YELLOW} = {}) {
    let out = '';
    for (let i = 0; i < parts; i++) {
      const [x1, y1] = polar(r + 4, r + 4, r, i * 360 / parts), [x2, y2] = polar(r + 4, r + 4, r, (i + 1) * 360 / parts);
      const d = parts === 1 ? `M4 ${r + 4}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0` : `M${r + 4} ${r + 4}L${f(x1)} ${f(y1)}A${r} ${r} 0 ${360 / parts > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}Z`;
      out += `<path class="part${i < shaded ? ' on' : ''}" data-i="${i}" d="${d}" fill="${i < shaded ? fill : WHITE}"/>`;
    }
    return svg(2 * r + 8, 2 * r + 8, ink(out, 2.2), 'A circle in ' + parts + ' equal parts, some shaded');
  }
  // Several circles in a row, for fractions greater than one.
  function pies(wholes, parts, extra) {
    const r = 42, n = wholes + (extra ? 1 : 0), one = Array.from({length:n}, (_, i) => pie(parts, i < wholes ? parts : extra, {r}).replace(/<\/?svg[^>]*>/g, ''));
    const cols = Math.min(4, n), step = 2 * r + 14;
    return svg(cols * step, Math.ceil(n / cols) * step, one.map((p, i) => `<g transform="translate(${(i % cols) * step} ${Math.floor(i / cols) * step})">${p}</g>`).join(''), n + ' circles, each in ' + parts + ' equal parts');
  }
  function strip(parts, shaded, {w = 320, h = 54, rows = 1} = {}) {
    const cols = parts / rows, pw = w / cols, ph = rows > 1 ? Math.min(44, pw) : h;
    let out = '';
    for (let i = 0; i < parts; i++) out += rect(4 + (i % cols) * pw, 4 + Math.floor(i / cols) * ph, pw, ph, i < shaded ? YELLOW : WHITE, `class="part${i < shaded ? ' on' : ''}" data-i="${i}"`);
    return svg(w + 8, ph * rows + 8, ink(out, 2.2), 'A shape in ' + parts + ' equal parts, some shaded');
  }
  // The same length cut into different parts, to compare fractions.
  function wall(rows) {
    const w = 320, h = 40;
    return svg(w + 8, rows.length * (h + 8) + 2, ink(rows.map(([parts, on], y) => Array.from({length:parts}, (_, i) =>
      rect(4 + i * w / parts, 3 + y * (h + 8), w / parts, h, i < on ? [YELLOW, '#8fe3d0', '#ffb9ab'][y % 3] : WHITE, i < on ? 'class="on"' : '') + (w / parts > 21 ? label(4 + (i + .5) * w / parts, 26 + y * (h + 8), '1/' + parts, 15, `stroke="none" fill="${INK}"`) : '')).join('')).join(''), 2), 'Bars of the same length cut into different parts');
  }
  // A 10 by 10 square for hundredths and percentages.
  function hundred(on) {
    const s = 15;
    let out = '';
    for (let i = 0; i < 100; i++) out += rect(3 + (i % 10) * s, 3 + Math.floor(i / 10) * s, s, s, i < on ? YELLOW : WHITE, i < on ? 'class="on"' : '');
    return svg(156, 156, ink(out, 1.1) + ink(rect(3, 3, 150, 150, 'none'), 2.2), 'A square cut into 100 small squares, some shaded');
  }
  function shapeParts(kind, r) { // equal and unequal halves and quarters
    const box = (cuts, w = 96, h = 96) => svg(w + 8, h + 8, ink(rect(4, 4, w, h, WHITE) + cuts, 2.4), 'A shape cut into parts');
    const V = x => line(x, 4, x, 100), H = y => line(4, y, 100, y);
    return {half:() => box(r.pick([V(52), H(52), line(4, 4, 100, 100)])), notHalf:() => box(r.pick([V(32), H(74), V(76), line(4, 30, 100, 90)])),
      quarter:() => box(r.pick([V(52) + H(52), V(28) + V(52) + V(76), H(28) + H(52) + H(76), line(4, 4, 100, 100) + line(100, 4, 4, 100)])),
      notQuarter:() => box(r.pick([V(30) + H(52), V(20) + V(40) + V(60), H(20) + H(60) + H(80), V(52) + line(52, 34, 100, 34) + line(4, 70, 52, 70)]))}[kind]();
  }

  // ---------- Time and money ----------

  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function clock(h, m, {roman = false, hands = true} = {}) {
    const c = 84;
    let out = circle(c, c, 78, WHITE, 'stroke-width="4"');
    for (let i = 0; i < 60; i++) { const [a, b] = polar(c, c, i % 5 ? 72 : 69, i * 6), [x, y] = polar(c, c, 75, i * 6); out += line(a, b, x, y, i % 5 ? `stroke-width="1" stroke="${SOFT}"` : 'stroke-width="2.4"'); }
    for (let i = 1; i <= 12; i++) { const [x, y] = polar(c, c, 57, i * 30); out += text(x, y + (roman ? 4.6 : 6.4), roman ? ROMAN[i] : i, roman ? 13 : 18.5, `stroke="none" fill="${INK}"`); }
    if (hands) out += `<g class="hand hour" transform="rotate(${f((h % 12) * 30 + m / 2)} ${c} ${c})"><path d="M${c} ${c + 8}V${c - 35}" stroke="#2446c4" stroke-width="6.5"/></g><g class="hand minute" transform="rotate(${f(m * 6)} ${c} ${c})"><path d="M${c} ${c + 10}V${c - 63}" stroke="#e04a31" stroke-width="4"/></g>` + circle(c, c, 5, INK);
    return svg(168, 168, ink(out, 2), 'A clock face');
  }
  const digital = t => svg(190, 78, rect(4, 4, 182, 70, '#22304f', 'rx="15"') + text(95, 56, t, 46, 'fill="#bdf6d6" letter-spacing="1"'), 'A digital clock');
  const COIN = {1:[14, '#d88b52'], 2:[17, '#d88b52'], 5:[13, '#cfd6e0'], 10:[17, '#cfd6e0'], 20:[16, '#cfd6e0', 7], 50:[19, '#cfd6e0', 7], 100:[17, '#ecc65a', 12], 200:[20, '#cfd6e0']};
  const NOTE = {500:'#a5dfe0', 1000:'#ffc08a', 2000:'#cdb7f2', 5000:'#f5a79d'};
  function coin(p, x, y, s = 1.25) {
    if (NOTE[p]) return `<g class="coin" data-p="${p}">${rect(x - 34 * s, y - 18 * s, 68 * s, 36 * s, NOTE[p], 'rx="5"')}${rect(x - 29 * s, y - 13 * s, 58 * s, 26 * s, 'none', 'rx="3" stroke-width="1" opacity=".5"')}${text(x, y + 6.5 * s, '£' + p / 100, 19 * s, `stroke="none" fill="${INK}"`)}</g>`;
    const [r, fill, sides] = COIN[p], R = r * s;
    const edge = sides ? poly(Array.from({length:sides}, (_, i) => polar(x, y, R * 1.05, i * 360 / sides)), fill, 'stroke-linejoin="round"') : circle(x, y, R, fill);
    const middle = p === 200 ? circle(x, y, R * .7, '#ecc65a', 'stroke-width="1.2"') : p === 100 ? circle(x, y, R * .7, '#dfe4ea', 'stroke-width="1.2"') : '';
    return `<g class="coin" data-p="${p}">${edge}${middle}${text(x, y + 5 * s, p < 100 ? p + 'p' : '£' + p / 100, (p < 100 && r < 15 ? 12 : 14) * s, `stroke="none" fill="${INK}"`)}</g>`;
  }
  function coins(list, across) {
    const wide = list.some(p => NOTE[p]), step = wide ? 98 : 58, cols = across || Math.min(list.length, wide ? 3 : list.length > 10 ? 6 : list.length > 4 && list.length < 7 ? 3 : 5), rows = Math.ceil(list.length / cols);
    return svg(cols * step + 4, rows * 58 + 2, ink(list.map((p, i) => coin(p, (i % cols + .5) * step + 2, Math.floor(i / cols) * 58 + 30)).join(''), 2), 'Some money');
  }

  // ---------- Measuring ----------

  function ruler(length, {start = 0, max = 10, mm = false, thing = 'pencil'} = {}) {
    const u = 320 / max, X = v => 14 + v * u, y = 52;
    let out = rect(6, y, 336, 44, '#ffe9a8', 'rx="6"');
    for (let i = 0; i <= max * (mm ? 10 : 2); i++) { const v = i / (mm ? 10 : 2), whole = Number.isInteger(v), half = Number.isInteger(v * 2); out += line(X(v), y, X(v), y + (whole ? 15 : half ? 10 : 6), whole ? 'stroke-width="2"' : 'stroke-width="1"'); if (whole) out += text(X(v), y + 34, v, 14, `stroke="none" fill="${INK}"`); }
    out += text(330, y + 12, 'cm', 10, `stroke="none" fill="${INK}"`);
    const a = X(start), b = X(start + length);
    if (thing === 'pencil' && b - a > 45) out += `<path fill="${RED}" d="M${f(a)} 20h${f(b - a - 20)}v18H${f(a)}Z"/><path fill="#ffe9cf" d="M${f(b - 20)} 20 ${f(b)} 29l${-20} 9Z"/><path fill="${INK}" d="M${f(b - 6)} 26.400 ${f(b)} 29l-6 2.700Z"/>`;
    else out += rect(a, 22, b - a, 16, BLUE);
    out += line(a, 42, a, y, `stroke-width="1.4" stroke-dasharray="1 4"`) + line(b, 32, b, y, `stroke-width="1.4" stroke-dasharray="1 4"`);
    return svg(348, 100, ink(out, 2), 'A ' + (thing === 'pencil' ? 'pencil' : 'line') + ' beside a ruler');
  }
  function dial(value, max, step, unit, every = step) {
    const c = 92, A = v => -130 + v / max * 260;
    let out = circle(c, c, 86, WHITE, 'stroke-width="4"');
    for (let v = 0; v <= max + 1e-9; v += step) { const big = Math.abs(v / every - Math.round(v / every)) < 1e-6, [a, b] = polar(c, c, big ? 66 : 71, A(v)), [x, y] = polar(c, c, 78, A(v)); out += line(a, b, x, y, big ? '' : 'stroke-width="1.3"'); if (big) { const [p, q] = polar(c, c, 52, A(v)); out += text(p, q + 5, show(Maths.tidy(v)), max >= 1000 ? 12.5 : 15, `stroke="none" fill="${INK}"`); } }
    const [x, y] = polar(c, c, 70, A(value));
    out += text(c, c + 56, unit, 17, `stroke="none" fill="${SOFT}"`) + `<path class="needle" data-v="${value}" d="M${c} ${c}L${f(x)} ${f(y)}" stroke="#e04a31" stroke-width="4"/>` + circle(c, c, 6, INK);
    return svg(184, 184, ink(out, 2), 'Weighing scales');
  }
  function jug(value, max, step, unit = 'ml', every = step) {
    const top = 22, low = 168, Y = v => low - v / max * (low - top - 8);
    let out = `<path fill="${WHITE}" d="M30 12h104l-6 158q-1 6-8 6H44q-7 0-8-6Z"/><path class="water" data-v="${value}" fill="#a8dbff" stroke="none" d="M${f(30 + (Y(value) - 12) * .038 + 1.2)} ${f(Y(value))}H${f(134 - (Y(value) - 12) * .038 - 1.2)}L127 169.500q-1 5-7 5H44q-6 0-7-5Z"/><path d="M134 40q30 4 26 44t-31 40"/>`;
    for (let v = step; v <= max + 1e-9; v += step) { const big = Math.abs(v / every - Math.round(v / every)) < 1e-6; out += line(50, Y(v), big ? 72 : 62, Y(v), big ? '' : 'stroke-width="1.4"'); if (big) out += text(77, Y(v) + 5, show(Maths.tidy(v)) + (v + step > max + 1e-9 ? ' ' + unit : ''), 14.5, `stroke="none" fill="${INK}" text-anchor="start"`); }
    return svg(168, 180, ink(out, 2.2), 'A jug of water');
  }
  function thermometer(value, {min = -10, max = 30, step = 1, every = 10} = {}) {
    const X = v => 40 + (v - min) / (max - min) * 280;
    let out = `<path fill="${WHITE}" d="M30 22h298q9 0 9 9t-9 9H30Z"/>` + circle(22, 31, 15, '#f4664f') + `<path class="mercury" data-v="${value}" d="M26 31H${f(X(value))}" stroke="#f4664f" stroke-width="8" stroke-linecap="butt"/>`;
    for (let v = min; v <= max; v += step) { const big = v % every === 0; out += line(X(v), 44, X(v), big ? 56 : 50, big ? '' : 'stroke-width="1.2"'); if (big) out += text(X(v), 73, show(v), 15, `stroke="none" fill="${INK}"`); }
    return svg(344, 80, ink(out, 2) + text(334, 14, '°C', 14), 'A thermometer');
  }
  // Two bars or pots to compare: longer, taller, heavier, fuller.
  function compare(kind, a, b, r) {
    if (kind === 'length') return svg(330, 96, ink([a, b].map((v, i) => rect(4, 8 + i * 46, v * 32, 30, i ? YELLOW : BLUE, 'rx="6"') + text(20, 30 + i * 46, i ? 'B' : 'A', 18, `stroke="none" fill="${i ? INK : WHITE}"`)).join(''), 2), 'Two strips, A and B');
    if (kind === 'height') return svg(210, 170, ink([a, b].map((v, i) => `${rect(30 + i * 90, 164 - v * 15, 56, v * 15, i ? YELLOW : BLUE, 'rx="6"')}${text(58 + i * 90, 154, i ? 'B' : 'A', 18, `stroke="none" fill="${i ? INK : WHITE}"`)}`).join('') + line(8, 165, 202, 165), 2), 'Two towers, A and B');
    if (kind === 'weight') { // a seesaw balance: the heavier side goes down
      const tilt = Math.sign(b - a) * 13, side = (x, y, t, fill, s) => line(x, y, x - 32, y + 40) + line(x, y, x + 32, y + 40) + `<path fill="${WHITE}" d="M${x - 40} ${y + 40}h80q-5 14-40 14t-40-14Z"/>` + rect(x - 15 * s, y + 40 - 28 * s, 30 * s, 28 * s, fill, 'rx="5"') + text(x, y + 40 - 8 * s, t, 17, `stroke="none" fill="${t === 'A' ? WHITE : INK}"`);
      return svg(300, 172, ink(line(150, 36, 150, 160) + line(110, 164, 190, 164) + line(56, 40 - tilt, 244, 40 + tilt, 'stroke-width="5"') + circle(150, 38, 6, INK) + side(56, 40 - tilt, 'A', BLUE, .8 + r.next() * .5) + side(244, 40 + tilt, 'B', YELLOW, .8 + r.next() * .5), 2.2), 'Balance scales with A and B');
    }
    return svg(240, 150, ink([a, b].map((v, i) => { const x = 14 + i * 116, h = v * 11; return `<path fill="#a8dbff" stroke="none" d="M${x + 4} ${138 - h}h${84}v${h - 6}q0 6-6 6h-72q-6 0-6-6Z"/><path d="M${x + 2} 14v118q0 8 8 8h72q8 0 8-8V14"/>` + text(x + 46, 128, i ? 'B' : 'A', 18, `stroke="none" fill="${INK}"`); }).join(''), 2.4), 'Two pots of water, A and B');
  }
  const cup = part => svg(96, 116, ink(`${part ? `<path class="water" fill="#a8dbff" stroke="none" d="M12 ${f(106 - part * 88)}h72v${f(part * 88 - 6)}q0 6-6 6H18q-6 0-6-6Z"/>` : ''}<path d="M10 10v90q0 8 8 8h60q8 0 8-8V10"/>`, 2.6), 'A pot');

  // ---------- Shapes ----------

  const regular = (n, r = 50, turn = 0) => Array.from({length:n}, (_, i) => polar(0, 0, r, turn + (n % 2 ? 0 : 180 / n) + i * 360 / n));
  const FLAT = {
    triangle:[[0, -46], [50, 40], [-50, 40]], square:[[-42, -42], [42, -42], [42, 42], [-42, 42]], rectangle:[[-56, -32], [56, -32], [56, 32], [-56, 32]],
    'right-angled triangle':[[-46, -42], [48, 42], [-46, 42]], 'long triangle':[[-20, -48], [54, 36], [-54, 44]], 'isosceles triangle':[[0, -54], [30, 42], [-30, 42]], 'equilateral triangle':regular(3, 54), 'scalene triangle':[[-34, -44], [56, 40], [-54, 30]],
    pentagon:regular(5), hexagon:regular(6), heptagon:regular(7), octagon:regular(8), decagon:regular(10), parallelogram:[[-30, -34], [62, -34], [30, 34], [-62, 34]], rhombus:[[0, -52], [36, 0], [0, 52], [-36, 0]],
    trapezium:[[-28, -34], [30, -34], [56, 34], [-56, 34]], kite:[[0, -52], [36, -14], [0, 54], [-36, -14]], 'irregular pentagon':[[-48, -30], [10, -48], [54, 0], [26, 44], [-50, 40]], 'irregular hexagon':[[-52, -6], [-22, -46], [40, -40], [54, 10], [10, 14], [-14, 48]],
    'irregular quadrilateral':[[-50, -36], [38, -46], [54, 30], [-22, 44]], 'L shape':[[-46, -46], [-6, -46], [-6, 6], [46, 6], [46, 46], [-46, 46]], arrow:[[-52, -16], [8, -16], [8, -42], [54, 0], [8, 42], [8, 16], [-52, 16]],
    cross:[[-16, -48], [16, -48], [16, -16], [48, -16], [48, 16], [16, 16], [16, 48], [-16, 48], [-16, 16], [-48, 16], [-48, -16], [-16, -16]]
  };
  const turned = (points, degrees) => points.map(([x, y]) => { const a = degrees * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; });
  function shape(name, {turn = 0, fill = '#bcd0ff', mirror, marks = '', named = 'A shape', size = 1} = {}) {
    let body;
    if (name === 'circle') body = circle(0, 0, 46, fill);
    else if (name === 'semicircle') body = `<path transform="rotate(${turn})" d="M-50 22a50 50 0 0 1 100 0Z" fill="${fill}"/>`;
    else if (name === 'oval') body = `<ellipse transform="rotate(${turn})" rx="54" ry="34" fill="${fill}"/>`;
    else if (name === 'heart') body = `<path transform="rotate(${turn})" d="M0 46C-70 0-46-46-14-40Q-3-38 0-26 3-38 14-40C46-46 70 0 0 46Z" fill="${fill}"/>`;
    else if (name === 'star') body = poly(turned(star(5, 54, 24), turn), fill);
    else body = poly(turned(FLAT[name], turn).map(([x, y]) => [x * size, y * size]), fill);
    if (mirror != null) body += line(...polar(0, 0, 62, mirror), ...polar(0, 0, 62, mirror + 180), `stroke="#e04a31" stroke-dasharray="7 7" stroke-width="3"`);
    return svg(136, 136, `<g transform="translate(68 68)">${ink(body + marks, 2.8)}</g>`, named);
  }
  // Solid shapes, with the edges at the back shown as dashes.
  function solid(name, fill = '#bcd0ff', named = 'A solid shape') {
    const back = d => `<path d="${d}" stroke-dasharray="4 6" stroke-width="1.8" stroke="${SOFT}"/>`, dark = '#9db8ff', light = '#dfe8ff';
    const box = (w, h, d) => { const x = 68 - (w + d) / 2, y = 68 - (h + d * .7) / 2 + d * .7, e = d * .7; return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill) + poly([[x, y], [x + d, y - e], [x + w + d, y - e], [x + w, y]], light) + poly([[x + w, y], [x + w + d, y - e], [x + w + d, y + h - e], [x + w, y + h]], dark) + back(`M${f(x)} ${f(y + h)}l${f(d)} ${f(-e)}v${f(-h)}m0 ${f(h)}h${f(w)}`); };
    const body = {
      cube:() => box(66, 66, 34), cuboid:() => box(86, 44, 32), 'tall cuboid':() => box(40, 80, 30),
      sphere:() => circle(68, 68, 48, fill) + `<path d="M20 68q48 24 96 0" stroke-width="1.8"/>` + back('M20 68q48-24 96 0') + `<path d="M42 38q8-9 18-11" stroke="#fff" stroke-width="5"/>`,
      cylinder:() => `<path fill="${fill}" d="M32 34v68q0 14 36 14t36-14V34Z"/><ellipse cx="68" cy="34" rx="36" ry="13" fill="${light}"/>` + back('M32 102q0-13 36-13t36 13'),
      cone:() => `<path fill="${fill}" d="M68 14 26 102q0 14 42 14t42-14Z"/>` + back('M26 102q0-13 42-13t42 13'),
      'square-based pyramid':() => poly([[64, 16], [92, 112], [20, 100]], fill) + poly([[64, 16], [92, 112], [120, 88]], dark) + back('M20 100 52 80l68 8M64 16l-12 64'),
      'triangular prism':() => poly([[34, 36], [62, 108], [12, 108]], fill) + poly([[34, 36], [92, 24], [122, 92], [62, 108]], dark) + back('M12 108l58-14 52-2M70 94l22-70'),
      'triangle-based pyramid':() => poly([[62, 16], [82, 114], [16, 96]], fill) + poly([[62, 16], [82, 114], [122, 88]], dark) + back('M16 96l106-8')
    }[name]();
    return svg(136, 132, ink(body, 2.4), named);
  }
  // Flat patterns that fold up into solid shapes.
  function net(name) {
    const s = 34, tile = ([x, y], w = 1, h = 1, fill = '#dfe8ff') => rect(x * s, y * s, w * s, h * s, fill);
    const sets = {
      cube:[[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], cube2:[[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]], cube3:[[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]], cube4:[[1, 0], [1, 1], [0, 2], [1, 2], [2, 2], [1, 3]],
      notCube:[[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [2, 2]], notCube2:[[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [1, 1]].slice(0, 6), notCube3:[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], notCube4:[[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]
    };
    let out, w = 4, h = 3;
    if (sets[name]) { out = sets[name].map(p => tile(p)).join(''); w = Math.max(...sets[name].map(p => p[0])) + 1; h = Math.max(...sets[name].map(p => p[1])) + 1; }
    else if (name === 'cuboid') { out = [[0, 1, 1, 1.6], [1, 1, 1.8, 1.6], [2.8, 1, 1, 1.6], [3.8, 1, 1.8, 1.6], [1, 0, 1.8, 1], [1, 2.6, 1.8, 1]].map(([x, y, a, b]) => tile([x, y], a, b)).join(''); w = 5.6; h = 3.6; }
    else if (name === 'square-based pyramid') { out = tile([1.2, 1.2], 1.4, 1.4) + [[[1.2, 1.2], [2.6, 1.2], [1.9, 0]], [[2.6, 1.2], [2.6, 2.6], [3.8, 1.9]], [[1.2, 2.6], [2.6, 2.6], [1.9, 3.8]], [[1.2, 1.2], [1.2, 2.6], [0, 1.9]]].map(p => poly(p.map(([x, y]) => [x * s, y * s]), '#dfe8ff')).join(''); w = 3.8; h = 3.8; }
    else if (name === 'triangular prism') { out = tile([0, 1], 1.2, 2) + tile([1.2, 1], 1.2, 2) + tile([2.4, 1], 1.2, 2) + [[[1.2, 1], [2.4, 1], [1.8, 0]], [[1.2, 3], [2.4, 3], [1.8, 4]]].map(p => poly(p.map(([x, y]) => [x * s, y * s]), '#dfe8ff')).join(''); w = 3.6; h = 4; }
    else { out = tile([0, 1], 3.14, 1.6) + `<circle cx="${1.57 * s}" cy="${.5 * s}" r="${.5 * s}" fill="#dfe8ff"/><circle cx="${1.57 * s}" cy="${3.1 * s}" r="${.5 * s}" fill="#dfe8ff"/>`; w = 3.14; h = 3.6; } // cylinder
    return svg(w * s + 6, h * s + 6, `<g transform="translate(3 3)">${ink(out, 2.2)}</g>`, 'A flat pattern that may fold into a solid shape');
  }
  // Repeating patterns, such as a red circle, then a blue square.
  function pattern(list, gap = true) {
    const s = 46, one = {circle:c => circle(0, 0, 17, c), square:c => rect(-16, -16, 32, 32, c), triangle:c => poly([[0, -18], [19, 15], [-19, 15]], c), star:c => poly(star(5, 20, 9.5), c), heart:c => `<path d="M0 17C-27 0-18-18-6-15.500Q-1-14.500 0-10 1-14.500 6-15.500C18-18 27 0 0 17Z" fill="${c}"/>`};
    const rows = list.length + (gap ? 1 : 0) > 7 ? 2 : 1, cols = Math.ceil((list.length + (gap ? 1 : 0)) / rows);
    const at = i => [(i % cols + .5) * s + 2, (Math.floor(i / cols) + .5) * s + 2];
    const out = list.map((t, i) => { const [c, k] = t.split(' '), [x, y] = at(i); return `<g transform="translate(${f(x)} ${f(y)})">${one[k](COLOURS[c])}</g>`; }).join('');
    const [x, y] = at(list.length);
    return svg(cols * s + 4, rows * s + 4, ink(out + (gap ? rect(x - 18, y - 18, 36, 36, 'none', `rx="7" stroke-dasharray="5 6" stroke="${SOFT}"`) + text(x, y + 9, '?', 25, `stroke="none" fill="${SOFT}"`) : ''), 2.2), gap ? 'A pattern with the next one missing' : list.join(', '));
  }

  // ---------- Angles and turns ----------

  function angle(size, {turn = 0, name = '', arc = true, r = 92} = {}) {
    // The first arm points along "turn", and the angle opens clockwise from it.
    const a = polar(0, 0, r, turn), b = polar(0, 0, r, turn + size), q = 26;
    const [ax, ay] = polar(0, 0, q, turn), [bx, by] = polar(0, 0, q, turn + size), [mx, my] = polar(0, 0, size < 40 ? 52 : 44, turn + size / 2);
    const mark = size === 90 ? `<path d="M${f(polar(0, 0, 18, turn)[0])} ${f(polar(0, 0, 18, turn)[1])}L${f(polar(0, 0, 25.5, turn + 45)[0])} ${f(polar(0, 0, 25.5, turn + 45)[1])}L${f(polar(0, 0, 18, turn + 90)[0])} ${f(polar(0, 0, 18, turn + 90)[1])}" stroke-width="2"/>` : `<path d="M${f(ax)} ${f(ay)}A${q} ${q} 0 ${size > 180 ? 1 : 0} 1 ${f(bx)} ${f(by)}" stroke="#e04a31"/>`;
    const xs = [0, a[0], b[0], mx + 14, mx - 14], ys = [0, a[1], b[1], my + 12, my - 12]; if (size > 180) { xs.push(-30, 30); ys.push(-30, 30); }
    const x0 = Math.min(...xs) - 8, y0 = Math.min(...ys) - 8, w = Math.max(...xs) - x0 + 8, h = Math.max(...ys) - y0 + 8;
    return svg(w, h, `<g transform="translate(${f(-x0)} ${f(-y0)})">${ink(line(0, 0, ...a) + line(0, 0, ...b) + (arc ? mark : ''), 3.2)}${name ? text(mx, my + 6, name, 18) : ''}</g>`, 'An angle');
  }
  // Rays from one point, with the angles between them named. The sizes add up to 180 or 360.
  function fan(sizes, names, {from = -90, rays = true} = {}) {
    const r = 108, whole = sizes.reduce((a, b) => a + b, 0) > 181;
    let at = from, out = '', marks = '';
    sizes.forEach((s, i) => {
      out += line(0, 0, ...polar(0, 0, r, at));
      const q = 24 + (i % 2) * 7, [ax, ay] = polar(0, 0, q, at), [bx, by] = polar(0, 0, q, at + s), [mx, my] = polar(0, 0, s < 45 ? 74 : 58, at + s / 2);
      out += s === 90 ? `<path d="M${polar(0, 0, 17, at).map(f).join(' ')}L${polar(0, 0, 24, at + 45).map(f).join(' ')}L${polar(0, 0, 17, at + 90).map(f).join(' ')}" stroke-width="2"/>` : `<path d="M${f(ax)} ${f(ay)}A${q} ${q} 0 ${s > 180 ? 1 : 0} 1 ${f(bx)} ${f(by)}" stroke="#e04a31" stroke-width="2.2"/>`;
      if (names[i]) marks += text(mx, my + 6, names[i], 17);
      at += s;
    });
    if (!whole) out += line(0, 0, ...polar(0, 0, r, at));
    return svg(2 * r + 12, whole ? 2 * r + 12 : r + 22, `<g transform="translate(${r + 6} ${r + 6})">${ink(out, 2.8)}${marks}</g>`, whole ? 'Angles around a point' : 'Angles on a straight line');
  }
  function crossing(size, names) { // two straight lines that cross, for opposite angles
    const r = 100, t = 90 - size / 2, arms = [t, t + size, t + 180, t + 180 + size];
    return svg(212, 168, `<g transform="translate(106 84)">${ink(arms.map(a => line(0, 0, ...polar(0, 0, Math.min(r, 80 / Math.max(.05, Math.abs(Math.cos(a * Math.PI / 180)))), a))).join(''), 2.8)}${[90, 180, 270, 0].map((a, i) => names[i] ? text(polar(0, 0, i % 2 ? 46 : 54, a)[0], polar(0, 0, i % 2 ? 46 : 54, a)[1] + 6, names[i], 17) : '').join('')}</g>`, 'Two straight lines crossing');
  }
  // A triangle or four-sided shape drawn from its angles, with each angle named.
  function corners(points, names, {ticks = [], right = []} = {}) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), k = Math.min(250 / (Math.max(...xs) - x0), 150 / (Math.max(...ys) - y0));
    const P = points.map(([x, y]) => [(x - x0) * k + 8, (y - y0) * k + 8]), cx = P.reduce((a, p) => a + p[0], 0) / P.length, cy = P.reduce((a, p) => a + p[1], 0) / P.length;
    const toward = ([x, y], [tx, ty], d) => { const L = Math.hypot(tx - x, ty - y); return [x + (tx - x) / L * d, y + (ty - y) / L * d]; };
    let out = poly(P, '#eaf0ff');
    P.forEach((p, i) => {
      const a = toward(p, P[(i + 1) % P.length], 15), b = toward(p, P[(i + P.length - 1) % P.length], 15);
      if (right.includes(i)) out += `<path d="M${a.map(f).join(' ')}L${f(a[0] + b[0] - p[0])} ${f(a[1] + b[1] - p[1])}L${b.map(f).join(' ')}" stroke-width="2"/>`;
      if (ticks.includes(i)) { const q = P[(i + 1) % P.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L * 7, ny = (q[0] - p[0]) / L * 7; out += line(m[0] - nx, m[1] - ny, m[0] + nx, m[1] + ny, 'stroke-width="2.200"'); }
    });
    const marks = P.map((p, i) => {
      if (!names[i]) return '';
      // Halfway between the two sides, far enough in to clear them.
      const a = toward(p, P[(i + 1) % P.length], 1), b = toward(p, P[(i + P.length - 1) % P.length], 1), dx = a[0] + b[0] - 2 * p[0], dy = a[1] + b[1] - 2 * p[1], L = Math.hypot(dx, dy) || 1;
      const half = Math.acos(Math.min(1, L / 2)), d = Math.min(70, Math.max(26, 15 / Math.max(.2, Math.sin(half)))) + (right.includes(i) ? 6 : 0);
      return text(p[0] + dx / L * d, p[1] + dy / L * d + 5.5, names[i], 16);
    }).join('');
    return svg((Math.max(...xs) - x0) * k + 16, (Math.max(...ys) - y0) * k + 16, ink(out, 2.6) + marks, 'A shape with its angles marked');
  }
  function protractor(size) {
    const c = 150, y = 142, R = 126;
    let out = `<path d="M${c - R} ${y}A${R} ${R} 0 0 1 ${c + R} ${y}Z" fill="#fff8df"/>`, names = '';
    const P = (r, a) => [c + r * Math.cos(a * Math.PI / 180), y - r * Math.sin(a * Math.PI / 180)];
    for (let a = 0; a <= 180; a += 5) { const big = a % 10 === 0; out += line(...P(R, a), ...P(R - (big ? 11 : 6), a), `stroke-width="${big ? 1.6 : 1}"`); if (a % 20 === 0) names += text(P(R - 23, a)[0], P(R - 23, a)[1] + (a % 180 ? 5 : -3), a, 13); }
    out += line(c, y, c + 140, y, `stroke="#2446c4" stroke-width="3.4"`) + `<path class="arm" data-a="${size}" d="M${c} ${y}L${P(138, size).map(f).join(' ')}" stroke="#2446c4" stroke-width="3.400"/>` + circle(c, y, 4, INK);
    return svg(300, 150, ink(out, 2) + names, 'A protractor measuring an angle');
  }
  const ARROWS = {up:0, right:90, down:180, left:270, north:0, east:90, south:180, west:270};
  function arrowTurn(way, spin) { // an arrow, and which way to turn it
    const [cw, body] = [spin === 'clockwise', `<path transform="rotate(${ARROWS[way]})" fill="${BLUE}" d="M0-44 24-12H9v44H-9v-44h-15Z"/>`];
    const curl = spin ? `<path d="M-50-30A58 58 0 0 1 50-30" stroke="#e04a31" stroke-width="3.400"/><path d="${cw ? 'M50-30l-16-3m16 3 1-16' : 'M-50-30l16-3m-16 3-1-16'}" stroke="#e04a31" stroke-width="3.400"/>` : '';
    return svg(150, 130, `<g transform="translate(75 78)">${ink(body + curl, 2.4)}</g>`, 'An arrow pointing ' + way);
  }
  function compass() {
    return svg(150, 150, `<g transform="translate(75 75)">${ink(line(0, -46, 0, 46) + line(-46, 0, 46, 0) + `<path fill="${BLUE}" d="M0-48 9-26H-9Z"/>`, 2.6)}${text(0, -54, 'N', 19) + text(62, 7, 'E', 19) + text(0, 69, 'S', 19) + text(-62, 7, 'W', 19)}</g>`, 'A compass');
  }
  function linesPair(kind, r) { // two lines: parallel, perpendicular or neither
    const t = r.pick([0, 15, 30, -20, 90, 60]), L = 60;
    const two = kind === 'parallel' ? line(-L, -18, L, -18) + line(-L, 18, L, 18) : kind === 'perpendicular' ? line(-L, 12, L, 12) + line(0, -48, 0, 52) : line(-L, -26, L, 4) + line(-L, 26, L, 14);
    return svg(136, 136, `<g transform="translate(68 68) rotate(${t})">${ink(two, 4)}</g>`, 'Two lines');
  }

  // ---------- Grids ----------

  function grid({x0 = 0, x1 = 6, y0 = 0, y1 = 6, points = [], shapes = [], names = true, tap = false, lines = [], step = 1}) {
    const s = Math.min(34, 300 / (x1 - x0), 240 / (y1 - y0)), X = x => 26 + (x - x0) * s, Y = y => 24 + (y1 - y) * s;
    let out = '', marks = '';
    for (let x = x0; x <= x1; x++) out += line(X(x), Y(y0), X(x), Y(y1), x === 0 ? '' : `stroke="${PALE}" stroke-width="1.5"`);
    for (let y = y0; y <= y1; y++) out += line(X(x0), Y(y), X(x1), Y(y), y === 0 ? '' : `stroke="${PALE}" stroke-width="1.5"`);
    if (names) {
      const size = Math.min(14, s * .56);
      for (let x = x0; x <= x1; x++) if (x || !y0) marks += text(X(x), Y(0) + size + 3, show(x), size);
      for (let y = y0; y <= y1; y++) if (y) marks += text(X(0) - 5, Y(y) + size * .35, show(y), size, 'text-anchor="end"');
    }
    for (const l of lines) out += line(X(l.x ?? x0), Y(l.y ?? y0), X(l.x ?? x1), Y(l.y ?? y1), 'stroke="#e04a31" stroke-width="3" stroke-dasharray="7 6"');
    for (const p of shapes) out += poly(p.points.map(([x, y]) => [X(x), Y(y)]), p.fill || '#4a74f055', p.dash ? 'stroke-dasharray="5 5"' : '') + (p.name ? text(X(p.points.reduce((a, q) => a + q[0], 0) / p.points.length), Y(p.points.reduce((a, q) => a + q[1], 0) / p.points.length) + 6, p.name, 17, `stroke="none" fill="${INK}"`) : '');
    for (const p of points) { out += circle(X(p[0]), Y(p[1]), 5.6, RED, `class="point" data-x="${p[0]}" data-y="${p[1]}"`); if (p[2]) marks += text(X(p[0]) + (x0 < 0 && p[0] === -1 ? -12 : 12), Y(p[1]) + (y0 < 0 && p[1] === -1 ? 20 : -8), p[2], 17); } // clear of the numbers on each axis
    if (tap) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out += circle(X(x), Y(y), s * .47, '#fff0', `stroke="none" class="spot" data-x="${x}" data-y="${y}"`);
    return svg((x1 - x0) * s + 44, (y1 - y0) * s + (y0 ? 34 : 46), ink(out, 2.2) + marks, 'A coordinate grid').replace('<svg', `<svg data-s="${f(s)}"`);
  }
  // Squares on squared paper. "cells" is a list of filled squares. Letters mark rows and columns.
  function squares(cells, {cols, rows, mirror, half = [], fill = YELLOW} = {}) {
    const w = cols ?? Math.max(...cells.map(c => c[0])) + 1, h = rows ?? Math.max(...cells.map(c => c[1])) + 1, s = Math.min(36, 320 / w);
    let out = '', top = '';
    const on = new Set(cells.map(c => c.join())), part = new Set(half.map(c => c.join()));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const lit = on.has(x + ',' + y), one = rect(4 + x * s, 4 + y * s, s, s, lit ? fill : WHITE, `class="square${lit ? ' on' : ''}" data-x="${x}" data-y="${y}" stroke="${lit ? INK : '#b9c6dc'}"`);
      if (lit) top += one; else out += one;
      if (part.has(x + ',' + y)) top += poly([[4 + x * s, 4 + (y + 1) * s], [4 + (x + 1) * s, 4 + (y + 1) * s], [4 + x * s, 4 + y * s]], fill);
    }
    out += top;
    if (mirror != null) out += line(4 + mirror * s, 0, 4 + mirror * s, h * s + 8, 'stroke="#e04a31" stroke-width="4" stroke-dasharray="8 6"');
    return svg(w * s + 8, h * s + 8, ink(out, 1.6), 'Squared paper');
  }
  // A straight-sided shape with its sides named: [x, y, name of the side to the next corner].
  function figure(points, {fill = '#dfe8ff', extra = ''} = {}) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0, k = Math.min(230 / W, 130 / H);
    const edge = Math.max(44, 14 + 9 * Math.max(...points.map(p => String(p[2] || '').length))); // room for the labels at the sides
    const P = points.map(([x, y]) => [(x - x0) * k + edge, (y - y0) * k + 26]);
    let area = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const way = Math.sign(area), names = points.map((p, i) => {
      if (!p[2]) return '';
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L * way, ny = -(b[0] - a[0]) / L * way, out = Math.abs(nx) > .5 ? 10 + String(p[2]).length * 4.2 : 14;
      const turn = p[3] === 'inside' ? -1 : 1; // for a side in a corner, where the outside is crowded
      return text((a[0] + b[0]) / 2 + nx * out * turn, (a[1] + b[1]) / 2 + ny * out * turn + 6, p[2], 17);
    }).join('');
    return svg(W * k + 2 * edge, H * k + 52, ink(poly(P, fill) + extra, 2.6) + names, 'A shape with its sides labelled');
  }
  function heightShape(kind, base, high, {names = true, slant} = {}) { // a triangle or parallelogram with its height dashed
    const k = Math.min(200 / (base + (kind === 'parallelogram' ? base * .3 : 0)), 120 / high), b = base * k, h = high * k, lean = kind === 'parallelogram' ? b * .3 : b * .35, x = 30, y = 14;
    const body = kind === 'parallelogram' ? poly([[x + lean, y], [x + lean + b, y], [x + b, y + h], [x, y + h]], '#dfe8ff') : poly([[x + lean, y], [x + b, y + h], [x, y + h]], '#dfe8ff');
    return svg(b + (kind === 'parallelogram' ? lean : 0) + 70, h + 46, ink(body + line(x + lean, y, x + lean, y + h, `stroke="#e04a31" stroke-dasharray="6 5"`) + `<path d="M${f(x + lean)} ${f(y + h - 11)}h11v11" stroke-width="1.8"/>`, 2.6) +
      (names ? text(x + b / 2, y + h + 23, base + ' cm', 17) + text(x + lean + 7, y + h * .6, high + ' cm', 17, 'text-anchor="start"') : '') + (slant ? text(x + b + lean * .5 + 10, y + h * .5 + 6, slant + ' cm', 16, 'text-anchor="start"') : ''), 'A ' + kind + ' with its height marked');
  }
  function cubes(l, w, h, {names} = {}) { // a cuboid built from small cubes, or with its sides named
    const s = names ? 1 : Math.min(30, 150 / (l + w * .5), 110 / (h + w * .35)), S = names ? Math.min(150 / (l + w * .5), 100 / (h + w * .4)) : s, dx = S * .5, dy = S * .36;
    const x = 34, y = 10 + w * dy, X = l * S, Y = h * S;
    const front = poly([[x, y], [x + X, y], [x + X, y + Y], [x, y + Y]], '#bcd0ff'), top = poly([[x, y], [x + w * dx, y - w * dy], [x + X + w * dx, y - w * dy], [x + X, y]], '#dfe8ff'), side = poly([[x + X, y], [x + X + w * dx, y - w * dy], [x + X + w * dx, y + Y - w * dy], [x + X, y + Y]], '#9db8ff');
    let cuts = '';
    if (!names) {
      for (let i = 1; i < l; i++) cuts += line(x + i * S, y + Y, x + i * S, y) + line(x + i * S, y, x + i * S + w * dx, y - w * dy);
      for (let i = 1; i < h; i++) cuts += line(x, y + i * S, x + X, y + i * S) + line(x + X, y + i * S, x + X + w * dx, y + i * S - w * dy);
      for (let i = 1; i < w; i++) cuts += line(x + i * dx, y - i * dy, x + X + i * dx, y - i * dy) + line(x + X + i * dx, y - i * dy, x + X + i * dx, y + Y - i * dy);
    }
    return svg(X + w * dx + 100, Y + w * dy + 44, ink(front + top + side + cuts, 2) + (names ? text(x + X / 2, y + Y + 21, names[0], 16) + text(x + X + w * dx / 2 + 12, y + Y - w * dy / 2 + 14, names[1], 16, 'text-anchor="start"') + text(x + X + w * dx + 7, y - w * dy + Y / 2 + 4, names[2], 16, 'text-anchor="start"') : ''), 'A cuboid');
  }
  function circleParts(part, name) {
    const mark = {radius:line(0, 0, 58, 0), diameter:line(-58, 0, 58, 0), circumference:''}[part];
    return svg(170, 140, `<g transform="translate(85 70)">${ink(circle(0, 0, 58, '#eaf0ff', part === 'circumference' ? 'stroke="#e04a31" stroke-width="5"' : '') + `<g stroke="#e04a31" stroke-width="4">${mark}</g>` + circle(0, 0, 4, INK), 2.6)}${name ? text(part === 'radius' ? 29 : 0, -9, name, 17) : ''}</g>`, 'A circle with one part in red');
  }

  // ---------- Charts ----------

  function bars(data, {step = 1, every = step, max, title = ''} = {}) {
    const top = max ?? Math.ceil(Math.max(...data.map(d => d[1])) / every) * every, h = 130, w = Math.min(56, 290 / data.length), Y = v => 14 + h - v / top * h;
    let out = '', names = '';
    for (let v = 0; v <= top + 1e-9; v += step) { const big = v % every === 0; out += line(40, Y(v), 44 + data.length * w + 6, Y(v), v ? `stroke="${PALE}" stroke-width="${big ? 1.8 : 1}"` : ''); if (big) names += text(34, Y(v) + 5, show(v), 13.5, 'text-anchor="end"'); }
    data.forEach(([name, v], i) => { out += rect(48 + i * w, Y(v), w - 10, h + 14 - Y(v), [BLUE, YELLOW, GREEN, RED, LILAC, SKY, '#ffb1a3'][i % 7], `class="bar" data-v="${v}"`); names += text(43 + i * w + w / 2, h + 32, name, Math.min(14, w / Math.max(3, name.length) * 1.75)); });
    out += line(44, 14, 44, h + 14);
    return svg(56 + data.length * w, h + 42, ink(out, 1.8) + names, title || 'A bar chart');
  }
  function pictogram(data, {of = 'star', key = 1, shown = true} = {}) {
    const most = Math.max(...data.map(d => Math.ceil(d[1] / key))), s = Math.min(34, 220 / most), row = 36;
    const out = data.map(([name, v], y) => {
      const full = Math.floor(v / key), rest = v / key - full;
      let line = '';
      for (let i = 0; i < full; i++) line += `<g class="one">${icon(of, 92 + (i + .5) * s, y * row + 20, s / 42, SKY)}</g>`;
      if (rest) line += `<g class="part-one" data-v="${rest}"><clipPath id="c${y}-${full}-${v}-${f(s)}"><rect x="${f(92 + full * s)}" y="${f(y * row)}" width="${f(s * rest)}" height="${row}"/></clipPath><g clip-path="url(#c${y}-${full}-${v}-${f(s)})">${icon(of, 92 + (full + .5) * s, y * row + 20, s / 42, SKY)}</g></g>`;
      return line;
    }).join('');
    const names = data.map(([name], y) => text(82, y * row + 26, name, 16, 'text-anchor="end"')).join(''), low = data.length * row;
    return svg(96 + most * s + 10, low + (shown ? 40 : 6), ink(line(88, 3, 88, low) + out + (shown ? icon(of, 100, low + 22, .62, SKY) : ''), 1.8) + names + (shown ? text(116, low + 27, '= ' + key, 16, 'text-anchor="start"') : ''), 'A pictogram');
  }
  function tally(data, title) {
    const marks = (n, x, y) => Array.from({length:n}, (_, i) => { const g = Math.floor(i / 5), k = i % 5, a = x + g * 44; return k < 4 ? line(a + k * 8, y - 11, a + k * 8, y + 11) : line(a - 5, y + 8, a + 30, y - 8); }).join('');
    const most = Math.max(...data.map(d => d[1])), w = 104 + Math.ceil(most / 5) * 44 + 8;
    return svg(w, data.length * 38 + 4, ink(data.map(([, n], y) => rect(2, 2 + y * 38, w - 4, 38, WHITE, `stroke="${PALE}"`) + `<g data-v="${n}">${marks(n, 108, 21 + y * 38)}</g>`).join('') + line(96, 2, 96, data.length * 38 + 2, `stroke="${PALE}"`), 2.6) + data.map(([name], y) => text(88, 27 + y * 38, name, 16, 'text-anchor="end"')).join(''), title || 'A tally chart');
  }
  function blockDiagram(data) {
    const s = 24, top = Math.max(...data.map(d => d[1])), w = Math.min(62, 300 / data.length);
    return svg(data.length * w + 8, top * s + 34, ink(data.map(([, n], i) => Array.from({length:n}, (_, k) => rect(4 + i * w + (w - 40) / 2, 4 + (top - k - 1) * s, 40, s, [BLUE, YELLOW, GREEN, RED, LILAC][i % 5], 'class="one"')).join('')).join('') + line(2, top * s + 4, data.length * w + 6, top * s + 4), 2) + data.map(([name], i) => text(4 + (i + .5) * w, top * s + 24, name, Math.min(15, w / name.length * 1.7))).join(''), 'A block diagram');
  }
  function graph(points, {step = 1, every = step, max, min = 0, x = '', y = '', from = 0} = {}) { // a line graph: [name, value]
    const top = max ?? Math.ceil(Math.max(...points.map(p => p[1])) / every) * every, h = 130, w = 280, X = i => 48 + i * w / (points.length - 1), Y = v => 22 + h - (v - min) / (top - min) * h;
    let out = '', names = '';
    for (let v = min; v <= top + 1e-9; v = Maths.tidy(v + step)) { const big = Math.abs((v - min) / every - Math.round((v - min) / every)) < 1e-6; out += line(48, Y(v), 48 + w, Y(v), v === min ? '' : `stroke="${PALE}" stroke-width="${big ? 1.8 : 1}"`); if (big) names += text(42, Y(v) + 5, show(v), 13, 'text-anchor="end"'); }
    points.forEach(([name], i) => { out += line(X(i), Y(min), X(i), Y(top), i ? `stroke="${PALE}" stroke-width="1.4"` : ''); names += text(X(i), h + 40, name, Math.min(13, w / points.length / Math.max(2, String(name).length) * 1.7)); });
    out += `<path d="M${points.map(([, v], i) => f(X(i)) + ' ' + f(Y(v))).join('L')}" stroke="#2446c4" stroke-width="3"/>` + points.map(([, v], i) => circle(X(i), Y(v), 4.4, BLUE, `class="dot" data-v="${v}"`)).join('');
    return svg(346, h + 62, ink(out, 1.8) + names + (y ? text(6, 13, y, 13.5, `text-anchor="start" fill="${SOFT}"`) : '') + (x ? text(188, h + 58, x, 13.5, `fill="${SOFT}"`) : ''), 'A line graph');
  }
  function pieChart(data, total) { // [name, share] where the shares add up to total
    const r = 74, c = 80;
    let at = 0, out = '', names = '';
    data.forEach(([name, v, extra], i) => {
      const a = at / total * 360, b = (at + v) / total * 360, p = polar(c, c, r, a), q = polar(c, c, r, b), m = polar(c, c, r * .6, (a + b) / 2);
      out += `<path class="slice" data-v="${v}" fill="${[YELLOW, SKY, '#8fe3d0', '#ffb1a3', '#d5caff'][i % 5]}" d="M${c} ${c}L${p.map(f).join(' ')}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${q.map(f).join(' ')}Z"/>`;
      if (extra) names += text(m[0], m[1] + 5, extra, 15);
      names += rect(176, 22 + i * 28, 17, 17, [YELLOW, SKY, '#8fe3d0', '#ffb1a3', '#d5caff'][i % 5], `stroke="${INK}" stroke-width="1.500" rx="3"`) + text(201, 36 + i * 28, name, 16, 'text-anchor="start"');
      at += v;
    });
    return svg(300, 164, ink(out, 2) + names, 'A pie chart');
  }
  // A table of real text, so it can be read by a screen reader.
  // It says how tall and wide it is in letters, so the page can choose a size that fits.
  const table = (rows, {head = true, left = true} = {}) => `<table class="grid" style="--rows:${rows.length};--wide:${f(rows[0].reduce((sum, _, x) => sum + 1.75 + .57 * Math.max(...rows.map(r => String(r[x]).length)), 0))}">${rows.map((row, y) => '<tr>' + row.map((cell, x) => { const tag = head && y === 0 || left && x === 0 ? 'th' : 'td'; return `<${tag}>${esc(cell)}</${tag}>`; }).join('') + '</tr>').join('')}</table>`;

  // ---------- Written methods ----------

  // Numbers lined up in columns. Each row is a sign and a number. "answer" can be left out.
  function column(sign, rows, {answer, carry, wrong} = {}) {
    const all = [...rows, ...(answer != null ? [answer] : [])].map(r => show(+r) === 'NaN' ? r : String(r)), n = Math.max(...all.map(r => r.length)) + 1, s = 36, high = 42;
    let out = '', y = 6;
    if (carry) { [...carry.padStart(n)].forEach((d, i) => { if (d !== ' ') out += text(4 + (i + .5) * s, 18, d, 17, 'fill="#c23a24"'); }); y = 22; }
    rows.forEach((row, i) => { [...String(row).padStart(n)].forEach((d, k) => { if (d !== ' ') out += text(4 + (k + .5) * s, y + i * high + 32, d, 34); }); });
    out += text(4 + .5 * s, y + (rows.length - 1) * high + 32, sign, 32);
    const low = y + rows.length * high + 4;
    out += line(4, low, 4 + n * s, low, `stroke="${INK}" stroke-width="2.600"`);
    if (answer != null) out += [...String(answer).padStart(n)].map((d, k) => d === ' ' ? '' : text(4 + (k + .5) * s, low + 35, d, 34, wrong ? 'fill="#c23a24"' : 'fill="#007561"')).join('') + line(4, low + 46, 4 + n * s, low + 46, `stroke="${INK}" stroke-width="2.600"`);
    return svg(n * s + 8, low + (answer != null ? 50 : 8), out, 'A sum set out in columns');
  }
  function shortDivision(by, number, {answer, small = []} = {}) {
    const d = [...String(number)], s = 40, x0 = 14 + String(by).length * 22;
    let out = text(x0 - 10, 72, by, 34, 'text-anchor="end"') + `<path d="M${x0 - 4} 80q8-22 0-44h${d.length * s + 14}" fill="none" stroke="${INK}" stroke-width="2.600" stroke-linecap="round"/>`;
    d.forEach((c, i) => { out += text(x0 + 10 + (i + .5) * s, 72, c, 34) + (small[i] ? text(x0 + 10 + i * s + (small[i].length > 1 ? 0 : 4), 55, small[i], small[i].length > 1 ? 15 : 17, 'fill="#c23a24"') : '') + (answer ? text(x0 + 10 + (i + .5) * s, 28, [...answer.padStart(d.length)][i], 32, 'fill="#007561"') : ''); });
    if (answer && answer.length > d.length) out += text(x0 + 14 + d.length * s, 28, answer.slice(d.length), 28, 'fill="#007561" text-anchor="start"');
    return svg(x0 + d.length * s + (answer && answer.length > d.length ? 60 : 24), 86, out, 'A division set out for the written method');
  }
  // Bricks where each one is the sum of the two below it.
  function pyramid(rows) {
    const w = 74, h = 44, n = rows[rows.length - 1].length;
    return svg(n * w + 6, rows.length * h + 6, ink(rows.map((row, y) => row.map((v, x) => { const X = 3 + (x + (n - row.length) / 2) * w, Y = 3 + y * h; return rect(X, Y, w, h, v === '?' ? '#fff0b8' : WHITE, 'rx="5"') + text(X + w / 2, Y + 30, v, 22, `stroke="none" fill="${INK}"`); }).join('')).join(''), 2.2), 'A pyramid of number bricks');
  }
  function magic(rows) {
    const s = 54;
    return svg(rows[0].length * s + 6, rows.length * s + 6, ink(rows.map((row, y) => row.map((v, x) => rect(3 + x * s, 3 + y * s, s, s, v === '?' ? '#fff0b8' : WHITE) + text(3 + (x + .5) * s, 38 + y * s, v, 24, `stroke="none" fill="${INK}"`)).join('')).join(''), 2.2), 'A square of numbers');
  }
  // A machine: a number goes in, something happens, and a number comes out.
  function machine(input, steps, output) {
    const w = 74, box = (x, t, fill, r) => rect(x, 14, t.length > 5 ? w + 22 : w, 50, fill, `rx="${r}"`) + text(x + (t.length > 5 ? w + 22 : w) / 2, 47, t, 23, `stroke="none" fill="${INK}"`);
    let x = 4, out = '';
    [String(input), ...steps, String(output)].forEach((t, i, all) => { const end = i === 0 || i === all.length - 1; out += box(x, t, end ? WHITE : YELLOW, end ? 25 : 10); x += t.length > 5 ? w + 22 : w; if (i < all.length - 1) { out += `<path d="M${x + 5} 39h15m-6-6 6 6-6 6"/>`; x += 26; } });
    return svg(x + 4, 78, ink(out, 2.4), 'A number machine');
  }
  // Hats and coats joined by lines, to count every pair.
  const inPairs = n => svg(Math.ceil(n / 2) * 42 + 6, 92, ink(Array.from({length:n}, (_, i) => `<g class="one">${icon('dot', 24 + Math.floor(i / 2) * 42, 24 + (i % 2) * 42)}</g>`).join('')), 'Dots in pairs');
  function pairs(a, b) {
    const at = (n, i) => 170 + (i - (n - 1) / 2) * 60;
    return svg(340, 128, ink(a.flatMap((_, i) => b.map((_, j) => line(at(a.length, i), 40, at(b.length, j), 88, `stroke="${SOFT}" stroke-width="1.600"`))).join('') + a.map((c, i) => circle(at(a.length, i), 24, 18, COLOURS[c])).join('') + b.map((c, i) => rect(at(b.length, i) - 17, 88, 34, 34, COLOURS[c], 'rx="5"')).join(''), 2.2), a.length + ' circles joined to ' + b.length + ' squares');
  }
  // Give several drawings the same canvas, so nothing looks bigger just because it is alone.
  function alike(list) {
    const sizes = list.map(p => /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(p).slice(1).map(Number)), W = Math.max(...sizes.map(s => s[0])), H = Math.max(...sizes.map(s => s[1]));
    return list.map((p, i) => p.replace(/viewBox="[^"]*" style="[^"]*"/, `viewBox="${f((sizes[i][0] - W) / 2)} ${f((sizes[i][1] - H) / 2)} ${f(W)} ${f(H)}" style="--w:${f(W)};--h:${f(H)}"`));
  }
  // Drawings side by side, all the same height, or one above the other.
  function beside(list, {gap = 18, high = 130, down = false} = {}) {
    const all = list.map(p => { const [, x, y, w, h] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(p).map(Number); return {p, box:[x, y, w, h], w:down ? w : w / h * high, h:down ? h : high}; });
    let at = 0;
    const body = all.map(({p, box, w, h}) => { const here = at; at += (down ? h : w) + gap; return `<svg x="${f(down ? 0 : here)}" y="${f(down ? here : 0)}" width="${f(w)}" height="${f(h)}" viewBox="${box.join(' ')}">${p.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`; }).join('');
    return svg(down ? Math.max(...all.map(a => a.w)) : at - gap, down ? at - gap : high, body, list.map(p => /aria-label="([^"]*)"/.exec(p)[1]).join(', '));
  }
  const big = (t, size = 64) => svg(Math.max(120, String(t).length * size * .56 + 20), size * 1.2, text(Math.max(120, String(t).length * size * .56 + 20) / 2, size * .92, t, size), String(t));

  Object.assign(Maths.pics, {f, things, twoRows, frame, groups, array, numberLine, bar, equalBar, blocks, chart, square, pie, pies, strip, wall, hundred, shapeParts, clock, digital, coins, coin, ruler, dial, jug, thermometer,
    compare, cup, shape, solid, net, pattern, angle, fan, crossing, corners, protractor, arrowTurn, compass, linesPair, grid, squares, figure, heightShape, cubes, circleParts, bars, pictogram, tally, blockDiagram, graph,
    pieChart, table, column, shortDivision, pyramid, magic, machine, pairs, inPairs, alike, beside, big, icon, ink, svg, FLAT, ROMAN, ICONS, DICE, COLOURS, turned, spots});
  if (typeof module === 'object') module.exports = Maths;
})();
