// The heart of the maths pages. The browser and make.js both use this file.
//
// A question is made from a short line such as "add max=10 show=frame" and a number.
// The same line and number always make the same question. That way make.js can check
// every question a child could be given, and a child still sees fresh ones each time.
(root => {
  'use strict';
  const kinds = {};
  const POOL = 40; // how many versions each question has

  // ---------- Chance that can be repeated ----------

  function random(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    function next() {
      h = (h + 0x6D2B79F5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const r = {
      next,
      int: (a, b) => a + Math.floor(next() * (b - a + 1)),
      pick: list => list[Math.floor(next() * list.length)],
      chance: p => next() < p,
      shuffle(list) {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
        return out;
      },
      some: (list, n) => r.shuffle(list).slice(0, n)
    };
    return r;
  }

  // ---------- Numbers ----------

  const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const PARTS = {2:'half', 3:'third', 4:'quarter', 5:'fifth', 6:'sixth', 7:'seventh', 8:'eighth', 9:'ninth', 10:'tenth', 11:'eleventh', 12:'twelfth',
    14:'fourteenth', 15:'fifteenth', 16:'sixteenth', 18:'eighteenth', 20:'twentieth', 24:'twenty-fourth', 25:'twenty-fifth', 30:'thirtieth',
    40:'fortieth', 50:'fiftieth', 100:'hundredth', 1000:'thousandth'};
  // Add up decimals without the tiny errors computers make: 0.1 + 0.2 is 0.3.
  const tidy = n => Math.round(n * 1e6) / 1e6;
  // 3482 is written 3,482, and −5 with a proper minus sign.
  function show(n) {
    const [whole, part] = String(tidy(Math.abs(n))).split('.');
    return (n < 0 ? '−' : '') + whole.replace(/\B(?=(\d{3})+$)/g, ',') + (part ? '.' + part : '');
  }
  function words(n) {
    if (n < 0) return 'minus ' + words(-n);
    if (!Number.isInteger(n)) {
      const [a, b] = String(tidy(n)).split('.');
      return words(+a) + ' point ' + [...b].map(d => ONES[d]).join(' ');
    }
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '');
    const big = n >= 1e6 ? 1e6 : 1000, rest = n % big;
    return words(Math.floor(n / big)) + (big === 1e6 ? ' million' : ' thousand') + (rest ? (rest < 100 ? ' and ' : ', ') + words(rest) : '');
  }
  const plural = part => part === 'half' ? 'halves' : part + 's';
  function fractionWords(top, bottom) {
    const part = PARTS[bottom];
    if (!part) return words(top) + ' over ' + words(bottom);
    return words(top) + ' ' + (top === 1 ? part : plural(part));
  }
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  const lcm = (a, b) => a / gcd(a, b) * b;
  const money = pence => pence < 100 ? pence + 'p' : '£' + show(Math.floor(pence / 100)) + (pence % 100 ? '.' + String(pence % 100).padStart(2, '0') : '');
  // Money written the same way all through one question: £3.40, not 340p.
  const pounds = pence => '£' + show(Math.floor(pence / 100)) + '.' + String(pence % 100).padStart(2, '0');

  // ---------- Reading a question aloud ----------
  // The words between the numbers are recorded, and so are the numbers. This splits a
  // line of text into those pieces.

  const UNITS = {cm:'centimetre', mm:'millimetre', m:'metre', km:'kilometre', g:'gram', kg:'kilogram', ml:'millilitre', l:'litre',
    '°C':'degree', '°':'degree', 'cm²':'square centimetre', 'm²':'square metre', 'cm³':'cubic centimetre', 'm³':'cubic metre'};
  const TOKEN = new RegExp([
    '\\{([^}]*)\\}',                                                         // 1 a fraction
    '£(\\d+(?:,\\d{3})*)(?:\\.(\\d\\d))?',                                   // 2, 3 pounds and pence
    '(\\d+)p\\b',                                                            // 4 pence
    '\\b(\\d{1,2}):(\\d\\d)\\b',                                             // 5, 6 a digital time
    '([−]?\\d+(?:,\\d{3})*(?:\\.\\d+)?)(?: ?(cm²|m²|cm³|m³|cm|mm|km|kg|ml|°C|°|m|g|l)(?![a-zA-Z²³])|(%|²|³))?', // 7, 8, 9 a number, and its unit
    '(£_|_ ?(?:cm²|m²|cm³|m³|cm|mm|km|kg|ml|°C|°|m|g|l|p|%|(?:second|minute|hour|day|week|month|year|litre|mile)s?)(?![a-zA-Z²³]))',  // 10 a gap with a unit, such as _ cm
    '([+−×÷=<>_²³])',                                                        // 11 a sign or a gap
    '\\[([^\\]]*)\\]'                                                        // 12 a name recorded by itself, such as [Tuesday]
  ].join('|'), 'g');
  const SIGNS = {'+':'add', '−':'subtract', '×':'times', '÷':'divided by', '=':'equals', '<':'is less than', '>':'is greater than', _:'what', '²':'squared', '³':'cubed'};
  const unitWords = (unit, one) => UNITS[unit] + (one ? '' : 's');
  // 5s are fives, 6s are sixes, and 20s are twenties.
  const manyOf = n => words(n).replace(/^one (hundred|thousand)$/, '$1').replace(/y$/, 'ie').replace(/x$/, 'xe') + 's';

  function speech(text, young) {
    const out = [];
    const say = words => { if (words) { if (typeof out[out.length - 1] === 'string') out[out.length - 1] += ' ' + words; else out.push(words); } };
    const number = n => out.push({n:String(n).replace(/,/g, '').replace('−', '-')});
    // 7 + 5 = _ is read as "What is 7 add 5?"
    const [, before, sum] = /^(.*[.?!:]\s)?(.*)$/s.exec(text.trim()), whole = /^([^=]*[^=<> ]) ?= _$/.exec(sum);
    if (whole && !whole[1].includes('_')) text = (before || '') + 'What is ' + whole[1] + '?';
    text = text.replace(/\n/g, ' ').replace(/\(([^(),]*[+−×÷][^(),]*)\)/g, ' open bracket $1 close bracket ') // but not the brackets round a point, (3, 4)
      .replace(/(\d) r (\d)/g, '$1 remainder $2').replace(/\b(\d[\d,]*)s\b/g, (_, n) => '[' + manyOf(+n.replace(/,/g, '')) + ']');
    let at = 0;
    for (const m of text.matchAll(TOKEN)) {
      const before = text.slice(at, m.index).trim();
      if (before) say(before);
      at = m.index + m[0].length;
      if (m[1] != null) {
        const [, mixed, top, bottom] = /^(?:(\S+) )?(\S+)\/(\S+)$/.exec(m[1]) || [];
        if (mixed) { if (mixed === '_') say('what'); else number(mixed); say('and'); }
        if (top === '_' && bottom === '_') say('what fraction');
        else if (top === '_') say('how many ' + (PARTS[bottom] ? plural(PARTS[bottom]) : 'over ' + words(+bottom)));
        else if (bottom === '_') { number(top); say('over what'); }
        else out.push({f:fractionWords(+top, +bottom)});
      } else if (m[2] != null) {
        const pounds = m[2].replace(/,/g, '');
        if (pounds !== '0' || !m[3]) { number(pounds); say(pounds === '1' ? 'pound' : 'pounds'); }
        if (m[3] && m[3] !== '00') { number(+m[3]); if (pounds === '0') say('pence'); }
      } else if (m[4] != null) { number(m[4]); say(m[4] === '1' ? 'penny' : 'pence'); }
      else if (m[5] != null) {
        number(+m[5]);
        if (m[6] === '00') say(+m[5] > 12 || m[5].startsWith('0') ? 'hundred' : 'o’clock');
        else { if (m[6].startsWith('0')) say('oh'); number(+m[6]); }
      } else if (m[7] != null) {
        number(m[7]);
        if (m[8]) say(unitWords(m[8], m[7] === '1'));
        if (m[9]) say({'%':'per cent', '²':'squared', '³':'cubed'}[m[9]]);
      } else if (m[10] != null) {
        const unit = m[10].replace(/[_ ]/g, '');
        say(unit === '%' ? 'what per cent' : 'how many ' + ({'£':'pounds', p:'pence'}[unit] || (UNITS[unit] ? unitWords(unit) : unit.replace(/s?$/, 's'))));
      } else if (m[12] != null) out.push({f:m[12]});
      else say(young && m[11] === '−' ? 'take away' : SIGNS[m[11]]);
    }
    say(text.slice(at).trim());
    // Full stops and commas belong to the piece before them.
    const list = [];
    for (const piece of out) {
      if (typeof piece !== 'string') { list.push(piece); continue; }
      const [, marks, rest] = /^([.,?!:;)]*)\s*(.*)$/s.exec(piece);
      const last = list[list.length - 1];
      if (last && typeof last !== 'string') { if (/[.?!]/.test(marks)) last.end = true; else if (/[,;:]/.test(marks)) last.comma = true; }
      const clean = rest.replace(/\s+/g, ' ').replace(/ ([.,?!])/g, '$1').replace(/[()]/g, '').replace(/^[.,?!:; -]+/, '').trim();
      if (clean) list.push(clean);
    }
    const last = list[list.length - 1];
    if (last && typeof last !== 'string') last.end = true;
    return list;
  }

  // The recordings a number is built from: 347 is "300 and" then "47". A dot at the
  // end marks a number that ends the sentence, because the voice falls there.
  function numberClips(text, end) {
    const out = [];
    let n = text;
    if (n[0] === '-') { out.push('minus'); n = n.slice(1); }
    const [whole, part] = n.split('.');
    const small = (v, last) => { // up to 999
      const h = Math.floor(v / 100), rest = v % 100;
      if (h && rest) out.push(h + '00 and');
      else if (h) return out.push(h + '00' + (last ? '.' : ''));
      out.push(rest + (last ? '.' : ''));
    };
    let v = +whole;
    for (const [size, name] of [[1e6, 'million'], [1000, 'thousand']]) {
      if (v < size) continue;
      small(Math.floor(v / size));
      v %= size;
      if (!v) { out.push(name + (end && !part ? '.' : '')); if (!part) return out; }
      else out.push(name + (v < 100 ? ' and' : ''));
    }
    if (v || +whole < 1000) small(v, end && !part);
    if (part) { out.push('point'); [...part].forEach((d, i) => out.push(d + (end && i === part.length - 1 ? '.' : ''))); }
    return out;
  }
  // The same thing as ordinary words, for the voice to read and for checking.
  const spoken = pieces => pieces.map(p => typeof p === 'string' ? p : (p.f || words(+p.n)) + (p.end ? '.' : p.comma ? ',' : '')).join(' ').replace(/\.\s*\?/g, '?');

  // ---------- Making a question ----------

  function read(line) {
    const [name, ...rest] = line.trim().split(/\s+/);
    const given = {};
    for (const item of rest) { const [k, ...v] = item.split('='); given[k] = v.length ? v.join('=') : 'yes'; }
    return {name, has: k => k in given, given,
      text: (k, other) => given[k] ?? other,
      num: (k, other) => k in given ? +given[k] : other,
      range: (k, a, b) => { if (!(k in given)) return [a, b]; const [x, y] = given[k].split('..').map(Number); if (Number.isNaN(x)) throw Error(`"${k}=${given[k]}" should be a range such as ${k}=2..9`); return [x, y ?? x]; },
      list: (k, other) => k in given ? given[k].split(',') : other,
      nums: (k, other) => k in given ? given[k].split(',').flatMap(t => { const [x, y] = t.split('..').map(Number); return y == null ? [x] : Array.from({length:y - x + 1}, (_, i) => x + i); }) : other};
  }

  // Every kind of question gives back some of these:
  //   ask     what to do, in words                 sum    a line of maths, where _ is a gap to fill
  //   pic     a drawing                            answer what goes in each gap, in order
  //   options and right, to choose from            how    another way to answer, such as "clock"
  //   help    a hint after a wrong try             why    shown once it is right
  function make(line, seed, young) {
    const a = read(line);
    Object.assign(a, {line, young, same:random(line)}); // "same" is chance that never changes between versions
    const kind = kinds[a.name];
    if (!kind) throw Error('There is no question called "' + a.name + '"');
    const r = random(line + '#' + seed);
    let q;
    for (let i = 0; i < 400 && !q; i++) q = kind(r, a, young);
    if (!q) throw Error('Could not make "' + line + '"');
    if (q.pictures) q.options = Maths.pics.alike(q.options);
    q.line = line;
    q.how ??= q.options ? 'pick' : 'type';
    // Any question with one number for an answer can be asked with numbers to choose from.
    if (a.has('pick') && q.how === 'type' && !Array.isArray(q.answer)) Object.assign(q, {how:'pick'}, numberOptions(r, +q.answer, [-1, 1, 2, -2].map(d => +q.answer + d), 3));
    if (q.how === 'type') {
      q.answer = [].concat(q.answer).map(String);
      if (!(q.ask + (q.sum || '')).includes('_')) q.sum = (q.sum ? q.sum + '\n' : '') + (q.unit === '£' ? '£_' : q.unit ? '_ ' + q.unit : '_');
    }
    // A line of nothing but empty boxes, such as _:_ or _ cm, is not worth reading out.
    const aloud = q.say ?? [q.ask, /[\d=]/.test((q.sum || '').replace(/\{[^}]*_[^}]*\}/g, '')) ? q.sum : ''].filter(Boolean).join(' ');
    q.speech = speech(aloud, young);
    if (q.help) q.helpSpeech = speech(q.helpSay ?? q.help, young);
    // The square brackets are only for the voice.
    for (const k of ['ask', 'help', 'why']) if (q[k]) q[k] = q[k].replace(/[[\]]/g, '');
    return q;
  }

  // Wrong answers worth thinking about, with the right one, lowest first. Extra near
  // misses fill any gaps.
  function numberOptions(r, right, wrong, count = 4, {min = 0, gap = 1, form = show, sorted = true} = {}) {
    const list = [right];
    for (const w of [...r.shuffle(wrong), ...r.shuffle([1, -1, 2, -2, 3, -3, 10, -10, 4, -4, 5, -5, 6, 7, 8, 9]).map(d => right + d * gap)]) {
      if (list.length === count) break;
      const v = tidy(w);
      if (v >= min && Number.isFinite(v) && !list.some(x => form(x) === form(v))) list.push(v);
    }
    const order = sorted ? list.sort((x, y) => x - y) : r.shuffle(list);
    return {options:order.map(form), right:order.indexOf(right)};
  }
  function textOptions(r, right, wrong, count = 4) {
    const list = r.shuffle([right, ...r.shuffle([...new Set(wrong)].filter(w => w !== right)).slice(0, count - 1)]);
    return {options:list, right:list.indexOf(right)};
  }

  // ---------- Showing a question ----------
  // Turns the text of a question into HTML: fractions one number on top of the other,
  // and a box for each gap.

  // Keep a sum such as 4 × 3, a length such as 7 cm, or a word such as y-axis together on one line.
  const glue = t => t.replace(/ ([+−×÷=<>]) /g, '\u00a0$1\u00a0').replace(/(\d) (cm²|m²|cm³|m³|cm|mm|km|kg|ml|m|g|litres?)(?![\w²³])/g, '$1\u00a0$2').replace(/(\w)-(?=\w)/g, '$1-\u2060');
  const escape = t => glue(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function html(text, box = i => `<span class="box" data-i="${i}"></span>`) {
    let n = 0;
    const gaps = t => t === '_' ? box(n++) : escape(t);
    return text.split(/(\{[^}]*\}|_|\n)/).map(t => {
      if (t === '_') return box(n++);
      if (t === '\n') return '<br>';
      const [, whole, top, bottom] = /^\{(?:(\S+) )?(\S+)\/(\S+)\}$/.exec(t) || [];
      if (!bottom) return escape(t);
      const plain = !(whole + top + bottom).includes('_'), w = whole ? gaps(whole) : '', a = gaps(top), b = gaps(bottom);
      return `<span class="mix"${plain ? ` role="img" aria-label="${whole ? whole + ' and ' : ''}${fractionWords(+top, +bottom)}"` : ''}>${w}<span class="frac"><span>${a}</span><span>${b}</span></span></span>`;
    }).join('');
  }
  // About how wide the longest line is, counted in digits, to choose a size that fits.
  const width = text => Math.max(...text.split('\n').map(line => {
    let n = 0;
    const part = t => t === '_' ? 1.9 : t.length * .72;
    const rest = line.replace(/\{(?:(\S+) )?(\S+)\/(\S+)\}/g, (_, w, a, b) => { n += .6 + Math.max(part(a), part(b)) + (w ? w === '_' ? 3 : w.length + .2 : 0); return ''; });
    for (const c of rest) n += c === '_' ? 3 : c === ' ' ? .5 : /[.,:il’]/.test(c) ? .6 : /[mw%]/i.test(c) ? 1.5 : 1;
    return Math.round(n * 10) / 10;
  }));

  const Maths = {kinds, html, width, POOL, random, tidy, show, words, plural, PARTS, fractionWords, gcd, lcm, money, pounds, UNITS,
    speech, numberClips, spoken, read, make, numberOptions, textOptions, pics:{}};
  if (typeof module === 'object') module.exports = Maths; else root.Maths = Maths;
})(typeof window === 'object' ? window : this);
