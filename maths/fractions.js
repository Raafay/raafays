// Questions about fractions, decimals, percentages, ratio and algebra.
// The browser and make.js both use this file.
(() => {
  'use strict';
  const Maths = typeof module === 'object' ? require('./numbers.js') : window.Maths;
  const {kinds, show, tidy, gcd, lcm, numberOptions, textOptions, pics:P, plural, PARTS, pounds, some, join} = Maths;
  const list = (n, f) => Array.from({length:n}, (_, i) => f(i));
  const fr = (t, b) => `{${t}/${b}}`;
  // 11/4 written as 2 3/4, or 8/4 as 2.
  const mixed = (t, b) => t % b === 0 ? show(t / b) : t > b ? `{${Math.floor(t / b)} ${t % b}/${b}}` : fr(t, b);
  const simple = (t, b) => { const g = gcd(t, b); return [t / g, b / g]; };
  const draw = (how, b, t) => how === 'strip' ? P.strip(b, t) : how === 'grid' ? P.strip(b, t, {rows:b % 3 === 0 && b > 5 ? 3 : 2, w:b > 8 ? 220 : 180}) : P.pie(b, t);
  const nameOf = b => plural(PARTS[b]);

  // ---------- Parts of a whole ----------

  kinds.equalparts = (r, a) => { // which one is cut in half?
    const part = r.pick(a.list('part', ['half'])), good = part === 'half' ? 'half' : 'quarter', bad = part === 'half' ? 'notHalf' : 'notQuarter', right = r.int(0, 2);
    const seen = [], pic = kind => { for (let i = 0; i < 30; i++) { const p = P.shapeParts(kind, r); if (!seen.includes(p)) { seen.push(p); return p; } } return P.shapeParts(kind, r); };
    return {ask:part === 'half' ? 'Which one is cut in half?' : 'Which one is cut into quarters?', options:list(3, i => pic(i === right ? good : bad)), names:list(3, i => i === right ? 'equal parts' : 'parts that are not equal'), right, pictures:true,
      help:part === 'half' ? 'A half is one of two equal parts.' : 'A quarter is one of four equal parts.'};
  };
  kinds.shaded = (r, a) => {
    const b = r.pick(a.nums('parts', [2, 3, 4])), t = a.has('one') ? 1 : r.int(1, b - 1), how = r.pick(a.list('show', b < 7 ? ['pie', 'strip'] : ['strip'])), q = {ask:'What fraction is shaded?', pic:draw(how, b, t)};
    if (a.has('words')) return {...q, ask:'How much is shaded?', ...textOptions(r, {'1/2':'one half', '1/4':'one quarter', '3/4':'three quarters', '2/4':'two quarters'}[t + '/' + b], ['one half', 'one quarter', 'three quarters', 'the whole'].filter(w => t * 2 !== b || !/half|two/.test(w)), 3), help:`How many equal parts are there? There are ${b}.`};
    if (a.has('pick')) return {...q, ...textOptions(r, fr(t, b), [fr(b - t, b), fr(1, b), fr(t, b + 1), fr(1, b + 1), fr(t, b - t), fr(b - 1, b)].filter(o => { const [, x, y] = o.match(/(\d+)\/(\d+)/); return x * b !== t * y && +x < +y; }), 3), help:`There are ${b} equal parts. How many are shaded?`};
    return {...q, sum:'{_/_}', answer:[t, b], accept:'equal', help:'Count all the parts for the bottom number. Count the shaded ones for the top.'};
  };
  kinds.shade = (r, a) => {
    const b = r.pick(a.nums('parts', [2, 3, 4])), t = a.has('one') ? 1 : r.int(1, b - 1), k = a.has('equal') ? r.pick([2, 3, 4].filter(k => b * k <= 12)) : 1, how = r.pick(a.list('show', b * k < 7 ? ['pie', 'strip'] : ['strip']));
    const name = b === 2 ? 'half' : a.has('words') ? Maths.fractionWords(t, b) : fr(t, b);
    return {how:'shade', ask:`Shade ${name} of the shape.`, pic:draw(how, b * k, 0), answer:t * k, parts:b * k, help:k > 1 ? `There are ${b * k} parts. Each ${PARTS[b]} is ${k} of them.` : `There are ${b} equal parts. Shade ${t}.`};
  };
  kinds.setpart = (r, a) => { // what fraction of the counters are yellow?
    const b = r.pick(a.nums('parts', [3, 4, 5])), t = r.int(1, b - 1);
    return {ask:'What fraction of the counters are yellow?', pic:P.frame(b - t, t, {cells:b}).replace(/<rect[^>]*>/g, ''), ...(a.has('pick') ? textOptions(r, fr(t, b), [fr(b - t, b), fr(1, b), fr(t, b + 1)].filter(o => o !== fr(t, b)), 3) : {sum:'{_/_}', answer:[t, b], accept:'equal'}), help:`There are ${b} counters altogether.`};
  };
  kinds.fractionof = (r, a) => {
    const b = r.pick(a.nums('parts', [2, 4])), t = a.has('one') ? 1 : r.int(1, b - 1), each = r.int(...a.range('each', 2, 10)) * a.num('by', 1), whole = b * each, unit = a.has('unit') ? a.same.pick(a.text('unit').split(',')) : '';
    if (whole > a.num('max', 1e9) || t > 1 && gcd(t, b) > 1 && !a.has('any')) return null;
    const amount = unit === '£' ? '£' + show(whole) : show(whole) + (unit ? ' ' + unit : ''), sum = unit === '£' ? '£_' : unit ? '_ ' + unit : '_', name = b === 2 ? 'half' : a.has('words') ? Maths.fractionWords(t, b) : fr(t, b);
    const pic = a.text('show') === 'bar' ? P.equalBar(b, {whole:amount, shaded:t}) : a.text('show') === 'things' ? P.things(whole, {of:a.same.pick(['star', 'shell', 'apple', 'flower']), look:'rows'}) : '';
    return {ask:`What is ${name} of ${amount}?`, sum, pic, answer:t * each, help:t === 1 ? `Share ${show(whole)} into ${b} equal parts.` : `One ${PARTS[b]} is ${show(whole)} ÷ ${b} = ${show(each)}. You need ${t} of them.`, helpSay:t === 1 ? `Share it into ${b} equal parts.` : `Find one part first. Then find ${t} of them.`};
  };
  kinds.wholefrom = (r, a) => { // 1/4 of a number is 5
    const b = r.pick(a.nums('parts', [2, 3, 4, 5])), t = a.has('one') ? 1 : r.int(1, b - 1), each = r.int(...a.range('each', 2, 10));
    if (gcd(t, b) > 1) return null;
    return {ask:`${fr(t, b)} of a number is ${t * each}. What is the number?`, answer:b * each, pic:a.has('show') ? P.equalBar(b, {shaded:t, whole:'?'}) : '', help:t === 1 ? `There are ${b} of those parts in the whole.` : `${t} parts are ${t * each}, so one part is ${each}.`};
  };
  kinds.fracline = (r, a) => {
    const b = r.pick(a.nums('parts', [4, 5, 10])), t = r.int(1, b * a.num('to', 1) - 1);
    if (t % b === 0) return null;
    return {ask:'What fraction is the arrow pointing to?', pic:P.numberLine({from:0, to:a.num('to', 1), step:tidy(1 / b), every:1, arrow:t / b}), sum:t > b ? `{_ _/${b}}` : `{_/${b}}`, answer:t > b ? [Math.floor(t / b), t % b] : t, help:`Each step is one ${PARTS[b]}. Count the steps from ${Math.floor(t / b)}.`};
  };
  kinds.countfrac = (r, a) => { // count in tenths, or quarters
    const b = r.pick(a.nums('parts', [10])), back = a.has('back') && r.chance(.5), start = r.int(1, b * a.num('to', 1) - 3), run = list(4, i => start + i);
    if (back) run.reverse();
    if (!a.has('over') && Math.max(...run) >= b) return null;
    const last = run[3], form = v => a.has('mixed') ? mixed(v, b) : fr(v, b);
    if (a.has('mixed') && (last < b || last % b === 0)) return null;
    return {ask:'What comes next?', sum:run.slice(0, 3).map(form).join(', ') + ', ' + (a.has('mixed') ? `{_ _/${b}}` : `{_/${b}}`), answer:a.has('mixed') ? [Math.floor(last / b), last % b] : last, say:`Count in ${nameOf(b)}. What comes next?`, help:`It goes ${back ? 'down' : 'up'} by one ${PARTS[b]} each time.`};
  };
  kinds.towhole = (r, a) => {
    const b = r.pick(a.nums('parts', [3, 4, 5, 6, 8, 10])), t = r.int(1, b - 1);
    return {ask:'', sum:`${fr(t, b)} + {_/${b}} = 1`, answer:b - t, pic:a.has('show') ? P.strip(b, t) : '', help:`One whole is ${b} ${nameOf(b)}.`};
  };

  // ---------- Equal fractions ----------

  kinds.equal2 = (r, a) => { // 1/2 = ?/8
    const base = r.pick(a.nums('parts', [2, 3, 4, 5])), t = a.has('one') ? 1 : r.int(1, base - 1), k = r.pick(a.nums('times', [2, 3, 4])), b = base * k;
    if (gcd(t, base) > 1 || b > a.num('max', 12)) return null;
    const back = a.has('back') && r.chance(.5), at = a.has('bottom') && r.chance(.4) ? 'bottom' : 'top';
    const [p, q] = back ? [[t * k, b], [t, base]] : [[t, base], [t * k, b]];
    return {ask:'', sum:`${fr(...p)} = ${at === 'top' ? `{_/${q[1]}}` : `{${q[0]}/_}`}`, answer:at === 'top' ? q[0] : q[1], pic:a.has('show') ? P.wall([[base, t], [b, a.has('blank') ? 0 : t * k]]) : '',
      help:back ? `${b} ÷ ${base} = ${k}. Divide the top and the bottom by the same number.` : `${base} × ${k} = ${b}. Do the same to the top and the bottom.`, helpSay:'Do the same to the top and the bottom.'};
  };
  kinds.same2 = (r, a) => { // which one is equal to 1/2?
    const base = r.pick(a.nums('parts', [2, 3, 4])), t = r.int(1, base - 1), k = r.pick([2, 3, 4, 5]), right = [t * k, base * k];
    if (gcd(t, base) > 1 || base * k > a.num('max', 20)) return null;
    const wrong = [[t + k, base + k], [t * k + 1, base * k], [t * k - 1, base * k], [t, base * k], [t * 2, base * 3], [t * k, base * k + 1]].filter(([x, y]) => x > 0 && x < y && x * base !== t * y).map(f => fr(...f));
    return {ask:`Which one is equal to ${fr(t, base)}?`, ...textOptions(r, fr(...right), wrong, a.num('from', 4)), help:'Times the top and the bottom by the same number.', check:o => o.filter(f => { const [, x, y] = f.match(/(\d+)\/(\d+)/); return x * base === t * y; }).length === 1};
  };
  kinds.simplify = (r, a) => {
    const base = r.int(2, a.num('parts', 10)), t = r.int(1, base - 1), k = r.int(2, a.num('times', 6));
    if (gcd(t, base) > 1 || base * k > a.num('max', 60)) return null;
    return {ask:'Write it in its simplest form.', sum:`${fr(t * k, base * k)} = {_/_}`, answer:[t, base], help:`What number divides into both ${t * k} and ${base * k}?`, why:`Both divide by ${k}.`};
  };
  function twoFractions(r, a) {
    const like = r.pick(a.list('like', ['bottom'])), bs = a.nums('parts', [3, 4, 5, 6, 8, 10]);
    let p, q;
    if (like === 'bottom') { const b = r.pick(bs); p = [r.int(1, b - 1), b]; q = [r.int(1, b - 1), b]; }
    else if (like === 'one') { p = [1, r.pick(bs)]; q = [1, r.pick(bs)]; }
    else if (like === 'family') { const b = r.pick([2, 3, 4, 5, 6]), k = r.pick([2, 3, 4]); if (b * k > 24) return null; p = [r.int(1, b - 1), b]; q = [r.int(1, b * k - 1), b * k]; if (r.chance(.5)) [p, q] = [q, p]; }
    else { const [b, c] = r.some([2, 3, 4, 5, 6, 8, 10], 2); p = [r.int(1, b - 1), b]; q = [r.int(1, c - 1), c]; }
    if (a.has('over')) { p[0] += p[1] * r.int(0, 2); q[0] += q[1] * r.int(0, 2); }
    return [p, q];
  }
  kinds.fraccompare = (r, a) => {
    const two = twoFractions(r, a);
    if (!two) return null;
    const [[t, b], [u, c]] = two, x = t * c, y = u * b, like = b === c ? 'bottom' : t === u ? 'top' : '';
    if (x === y && (!a.has('sign') || b === c || r.chance(.6))) return null;
    const form = a.has('over') ? mixed : fr, help = like === 'bottom' ? `Both are ${nameOf(b)}. Which has more of them?` : like === 'top' ? 'Cut into more parts, each part is smaller.' : `Make the bottoms the same: ${fr(t * lcm(b, c) / b, lcm(b, c))} and ${fr(u * lcm(b, c) / c, lcm(b, c))}.`, helpSay = like ? null : 'Make the bottom numbers the same first.';
    if (a.has('sign')) return {ask:'Which sign goes in the middle?', sum:`${form(t, b)} _ ${form(u, c)}`, say:'Which sign goes in the middle?', options:['<', '=', '>'], names:['is less than', 'equals', 'is greater than'], right:x < y ? 0 : x === y ? 1 : 2, row:true, help, helpSay};
    const small = a.has('small') && r.chance(.5);
    return {ask:`Which is ${small ? 'smaller' : 'bigger'}?`, options:[form(t, b), form(u, c)], right:(small ? x < y : x > y) ? 0 : 1, row:true, pic:a.has('show') ? P.wall([[b, t], [c, u]]) : '', help, helpSay};
  };
  kinds.fracorder = (r, a) => {
    const n = a.num('from', 3), like = a.text('like', 'bottom'), down = r.chance(a.has('down') ? .5 : 0);
    let set;
    if (like === 'bottom') { const b = r.pick(a.nums('parts', [6, 8, 10, 12])); set = r.some(list(b - 1, i => i + 1), n).map(t => [t, b]); }
    else if (like === 'one') set = r.some(a.nums('parts', [2, 3, 4, 5, 6, 8, 10]), n).map(b => [1, b]);
    else { const base = r.pick([[2, 4, 8], [3, 6, 12], [2, 5, 10], [2, 3, 6], [4, 3, 12], [4, 5, 20]]); set = base.map(b => [r.int(1, b - 1), b]); if (n > 3) set.push([r.int(1, base[2] - 1), base[2]]); }
    const v = ([t, b]) => t / b, right = [...set].sort((x, y) => (v(x) - v(y)) * (down ? -1 : 1));
    if (new Set(set.map(f => v(f).toFixed(6))).size !== set.length || right.map(String).join() === set.map(String).join()) return null;
    return {how:'order', ask:`Put these in order, ${down ? 'biggest' : 'smallest'} first.`, tiles:set.map(f => fr(...f)), answer:right.map(f => fr(...f)), help:like === 'bottom' ? 'The parts are all the same size. Look at the top numbers.' : like === 'one' ? 'Cut into more parts, each part is smaller.' : `Change them all to ${nameOf(Math.max(...set.map(f => f[1])))}.`};
  };

  // ---------- Adding, taking away and times ----------

  kinds.fracadd = (r, a) => {
    const op = r.pick(a.list('op', ['+', '-'])), like = a.text('like', 'bottom');
    let b, c;
    if (like === 'bottom') b = c = r.pick(a.nums('parts', [5, 6, 7, 8, 9, 10]));
    else if (like === 'family') { b = r.pick([2, 3, 4, 5]); c = b * r.pick([2, 3, 4]); if (c > 20) return null; if (r.chance(.5)) [b, c] = [c, b]; }
    else { [b, c] = r.some([2, 3, 4, 5, 6, 8, 10], 2); if (b % c === 0 || c % b === 0 || lcm(b, c) > 40) return null; }
    let t = r.int(1, b - 1), u = r.int(1, c - 1);
    if (a.has('mixed')) { t += b * r.int(1, 3); u += c * r.int(op === '-' ? 0 : 1, op === '-' ? 1 : 2); }
    const m = lcm(b, c), x = t * m / b, y = u * m / c, z = op === '+' ? x + y : x - y;
    if (z <= 0 || gcd(t, b) > 1 && like !== 'bottom' || gcd(u, c) > 1 && like !== 'bottom') return null;
    if (!a.has('mixed') && (a.has('over') ? z <= m : z >= m)) return null;
    if (a.has('mixed') && (z % m === 0 || z < m)) return null;
    const form = a.has('mixed') ? mixed : fr, sum = `${form(t, b)} ${op === '+' ? '+' : '−'} ${form(u, c)} = `;
    const help = b === c ? `The parts are all ${nameOf(b)}. ${op === '+' ? 'Add' : 'Take away'} the top numbers.` : `Change them to ${nameOf(m)}: ${fr(x % m || x, m)} and ${fr(y % m || y, m)}.`, helpSay = b === c ? null : 'Make the bottom numbers the same first.';
    if (z > m) return {ask:'', sum:sum + '{_ _/_}', answer:[Math.floor(z / m), ...(a.has('raw') ? [z % m, m] : simple(z % m, m))], accept:'equal', help:a.has('mixed') ? help : `${help} Then make whole ones.`, helpSay};
    return like === 'bottom' && !a.has('both') ? {ask:'', sum:sum + `{_/${b}}`, answer:z, help, helpSay, ...(a.has('show') ? {pic:op === '+' ? P.strip(b, t) + '' : P.strip(b, t)} : {})} : {ask:'', sum:sum + '{_/_}', answer:simple(z, m), accept:'equal', help, helpSay};
  };
  kinds.improper = (r, a) => { // 11/4 = 2 3/4, and back
    const b = r.pick(a.nums('parts', [2, 3, 4, 5, 6, 8])), w = r.int(1, a.num('to', 4)), t = r.int(1, b - 1), whole = w * b + t, back = r.pick(a.list('dir', ['mixed', 'top'])) === 'top', pic = a.has('show') && w < 4 ? P.pies(w, b, t) : '';
    return back ? {ask:'Write it with one top number.', sum:`{${w} ${t}/${b}} = {_/${b}}`, answer:whole, pic, help:`Each whole one is ${b} ${nameOf(b)}. ${w} × ${b} = ${w * b}. Then add ${t}.`, helpSay:'How many parts are in the whole ones? Then add the rest.'}
      : {ask:'Write it with whole ones.', sum:`${fr(whole, b)} = {_ _/${b}}`, answer:[w, t], pic, help:`How many ${b}s are in ${whole}? What is left over?`};
  };
  kinds.fractimes = (r, a) => {
    const form = r.pick(a.list('form', ['whole'])), b = r.pick(a.nums('parts', [3, 4, 5, 6, 8, 10])), t = r.int(1, b - 1);
    if (gcd(t, b) > 1) return null;
    if (form === 'whole') { const n = r.int(2, a.num('by', 5)), z = t * n; if (z % b === 0 || (a.has('over') ? z < b : z > b)) return null; return z > b ? {ask:'', sum:`${fr(t, b)} × ${n} = {_ _/_}`, answer:[Math.floor(z / b), ...simple(z % b, b)], accept:'equal', help:`${n} lots of ${t} ${t > 1 ? nameOf(b) : PARTS[b]} is ${z} ${nameOf(b)}. Now make whole ones.`} : {ask:'', sum:`${fr(t, b)} × ${n} = {_/_}`, answer:simple(z, b), accept:'equal', pic:a.has('show') ? P.pie(b, t) : '', help:`${n} lots of ${t} ${t > 1 ? nameOf(b) : PARTS[b]}.`}; }
    if (form === 'mixed') { const w = r.int(1, 3), n = r.int(2, 4), z = (w * b + t) * n; if (z % b === 0) return null; return {ask:'', sum:`{${w} ${t}/${b}} × ${n} = {_ _/_}`, answer:[Math.floor(z / b), ...simple(z % b, b)], accept:'equal', help:`${w} × ${n} = ${w * n}. Then ${fr(t, b)} × ${n}. Add them.`}; }
    if (form === 'divide') { const n = r.int(2, 5); return {ask:'', sum:`${fr(t, b)} ÷ ${n} = {_/_}`, answer:simple(t, b * n), accept:'equal', help:t % n === 0 ? `Share the ${t} parts between ${n}.` : `Cut each part into ${n}. ${b} × ${n} = ${b * n}.`}; }
    const c = r.pick([2, 3, 4, 5, 6]), u = r.int(1, c - 1), z = simple(t * u, b * c);
    if (gcd(u, c) > 1) return null;
    return {ask:'Give the simplest form.', sum:`${fr(t, b)} × ${fr(u, c)} = {_/_}`, answer:z, help:`Tops: ${t} × ${u}. Bottoms: ${b} × ${c}. Then simplify.`};
  };
  kinds.fracmistake = (r, a) => {
    const b = r.pick([5, 7, 8, 9]), t = r.int(1, 3), u = r.int(1, 3), name = a.same.pick(['Sam', 'Mia', 'Leo', 'Priya', 'Omar', 'Ella']);
    if (t + u >= b || t === u) return null;
    return {ask:`${name} wrote ${fr(t, b)} + ${fr(u, b)} = ${fr(t + u, b * 2)}. What went wrong?`, options:['Added the bottom numbers too', 'Added the top numbers', 'Did not add enough'], right:0, help:`${some(t, PARTS[b])} and ${some(u, PARTS[b])}. What size are the parts?`, why:`They are still ${nameOf(b)}: ${fr(t + u, b)}.`};
  };

  // ---------- Decimals ----------

  const places = v => (String(tidy(v)).split('.')[1] || '').length;
  kinds.asdecimal = (r, a) => { // 7/10 = 0.7
    const b = r.pick(a.nums('parts', [10, 100])), t = r.int(1, b * a.num('to', 1) - 1), dir = r.pick(a.list('dir', ['decimal', 'fraction'])), v = t / b;
    if (t % 10 === 0) return null;
    const pic = a.has('show') && b <= 100 && t < b ? b === 100 ? P.hundred(t) : P.strip(10, t) : '', part = show(t % b), help = b === 10 ? 'The first place after the point is tenths.' : b === 100 ? 'The first two places after the point are hundredths.' : 'The first three places after the point are thousandths.';
    if (dir === 'decimal') return {ask:'Write it as a decimal.', sum:`${mixed(t, b)} = _`, answer:tidy(v), point:true, pic, help};
    if (t > b) return null;
    return {ask:'Write it as a fraction.', sum:`${show(v)} = {_/${b}}`, answer:t, pic, help};
  };
  kinds.known = (r, a) => { // quarters, fifths and so on as decimals
    const f = r.pick(a.list('of', ['1/2', '1/4', '3/4'])), [t, b] = f.split('/').map(Number), v = tidy(t / b), dir = r.pick(a.list('dir', ['decimal']));
    const hint = b === 2 ? 'Half of 1, or half of 100.' : b === 4 ? 'A quarter of 100 is 25.' : b === 5 ? 'A fifth of 100 is 20.' : b === 8 ? 'An eighth is half of a quarter, or 0.125.' : b === 3 ? 'A third of 100 is about 33.' : `Change it to hundredths, or work out ${t} ÷ ${b}.`;
    if (dir === 'percent') return {ask:'', sum:`${fr(t, b)} = _%`, answer:tidy(v * 100), point:a.list('of', []).some(x => /\/8$/.test(x)), help:hint};
    if (dir === 'back') { const s = simple(t, b); return {ask:'Give the simplest form.', sum:`${show(v)} = {_/_}`, answer:s, help:places(v) === 1 ? `That is ${v * 10} tenths. Now simplify.` : `That is ${tidy(v * 100)} hundredths. Now simplify.`}; }
    if (dir === 'percentback') { const s = simple(t, b); return {ask:'Give the simplest form.', sum:`${show(tidy(v * 100))}% = {_/_}`, answer:s, help:`Write it out of 100. Then simplify.`}; }
    if (dir === 'todecimal') return {ask:'', sum:`${show(tidy(v * 100))}% = _`, answer:v, point:true, help:'Per cent means out of 100. So divide by 100.'};
    if (dir === 'topercent') return {ask:'', sum:`${show(v)} = _%`, answer:tidy(v * 100), point:a.list('of', []).some(x => /\/8$/.test(x)), help:'Per cent means out of 100. So times by 100.'};
    return {ask:'', sum:`${fr(t, b)} = _`, answer:v, point:true, help:hint};
  };
  kinds.divide2 = (r, a) => { // a fraction is a division: 3/8 = 3 ÷ 8
    const b = r.pick(a.nums('parts', [2, 4, 5, 8])), t = r.int(1, b * 3), v = tidy(t / b);
    if (t % b === 0 || places(v) > a.num('places', 3)) return null;
    return {ask:'Give the answer as a decimal.', sum:`${t} ÷ ${b} = _`, answer:v, point:true, help:`${t} ÷ ${b} is ${mixed(t, b)}.`, helpSay:'Write it as a fraction first.'};
  };
  kinds.decworth = (r, a) => {
    const p = a.num('places', 2), w = r.int(1, 99), part = list(p, () => r.int(1, 9)), i = r.int(0, p - 1), text = w + '.' + part.join(''), names = ['tenths', 'hundredths', 'thousandths'];
    if (text.split(String(part[i])).length > 2) return null;
    const right = `${part[i]} ${part[i] === 1 ? names[i].slice(0, -1) : names[i]}`, d = part[i];
    return {ask:`In ${text}, what is the ${d} worth?`, ...textOptions(r, right, [...names, 'ones', 'tens', 'hundreds'].filter(n => n !== names[i]).map(n => `${d} ${d === 1 ? n.slice(0, -1) : n}`), 4), help:'After the point come tenths, then hundredths, then thousandths.'};
  };
  kinds.decparts = (r, a) => {
    const p = a.num('places', 2), w = r.int(1, 9), part = list(p, () => r.int(1, 9)), all = [w, ...part.map((d, i) => tidy(d / 10 ** (i + 1)))], at = r.int(0, p);
    return {ask:'', sum:`${w}.${part.join('')} = ${all.map((v, i) => i === at ? '_' : show(v)).join(' + ')}`, answer:all[at], point:true, help:'Tenths come first after the point, then hundredths.'};
  };
  const decimal = (r, a) => { const p = r.pick(a.nums('places', [1, 2])), [x, y] = a.range('in', 0, 10); return tidy(r.int(x * 10 ** p, y * 10 ** p) / 10 ** p); };
  kinds.deccompare = (r, a) => {
    let x = decimal(r, a), y = decimal(r, a);
    if (a.has('close')) { const p = Math.max(...a.nums('places', [1, 2])); y = tidy(Math.floor(x) + r.int(1, 10 ** p - 1) / 10 ** p); }
    if (places(x) === 0 || places(y) === 0 || !a.has('mixed') && places(x) !== places(y)) return null;
    if (x === y) return null;
    return a.has('sign') ? {ask:'Which sign goes in the middle?', sum:`${show(x)} _ ${show(y)}`, say:'Which sign goes in the middle?', options:['<', '=', '>'], names:['is less than', 'equals', 'is greater than'], right:x < y ? 0 : 2, row:true, help:'Line up the points. Compare the ones first, then the tenths.'}
      : {ask:'Which number is bigger?', options:[show(x), show(y)], right:x > y ? 0 : 1, row:true, help:'Line up the points. Compare the ones first, then the tenths.'};
  };
  kinds.decorder = (r, a) => {
    const n = a.num('from', 4), base = a.has('close') ? r.int(0, 9) : null, set = list(n, () => { const v = decimal(r, a); return base == null ? v : tidy(base + v % 1); }), right = [...set].sort((x, y) => x - y);
    if (new Set(set).size !== n || set.some(v => Number.isInteger(v)) || right.join() === set.join()) return null;
    return {how:'order', ask:'Put these in order, smallest first.', tiles:set.map(show), answer:right.map(show), help:'Give them the same number of places first. 0.5 is the same as 0.50.'};
  };
  kinds.decround = (r, a) => {
    const to = r.pick(a.nums('to', [0])), p = Math.max(to + 1, a.num('places', to + 1)), v = tidy(r.int(11, 99 * 10 ** (p - 1)) / 10 ** p), k = 10 ** to;
    if (places(v) !== p) return null;
    const low = tidy(Math.floor(tidy(v * k)) / k), up = tidy(low + 1 / k), rest = tidy(v * k - Math.floor(tidy(v * k))), answer = rest >= .5 ? up : low;
    const f = n => to ? n.toFixed(to) : show(n);
    if (to && places(answer) !== to) return null;
    return {ask:to ? `Round ${show(v)} to ${to === 1 ? 'one decimal place' : 'two decimal places'}.` : `Round ${show(v)} to the nearest whole number.`, answer, point:to > 0, help:rest === .5 ? `${show(v)} is halfway, so round up.` : `Is ${show(v)} nearer to ${f(low)} or ${f(up)}?`};
  };
  kinds.decadd = (r, a) => {
    const x = decimal(r, a), y = decimal(r, a), op = r.pick(a.list('op', ['+', '-'])), z = tidy(op === '+' ? x + y : x - y);
    if (z <= 0 || Number.isInteger(x) || Number.isInteger(y)) return null;
    return {ask:a.has('paper') ? 'Work it out on paper.' : '', sum:`${show(x)} ${op === '+' ? '+' : '−'} ${show(y)} = _`, answer:z, point:true, help:'Line up the points, so tenths are under tenths.'};
  };
  kinds.dectimes = (r, a) => {
    const p = r.pick(a.nums('places', [1])), x = tidy(r.int(...a.range('n', 1, 99)) / 10 ** p), n = r.int(2, a.num('by', 9)), z = tidy(x * n);
    if (places(x) !== p) return null;
    const whole = tidy(x * 10 ** p);
    return {ask:'', sum:r.chance(.7) ? `${show(x)} × ${n} = _` : `${n} × ${show(x)} = _`, answer:z, point:true, help:`${show(whole)} × ${n} = ${show(whole * n)}. Now divide by ${show(10 ** p)}.`, helpSay:'Do it without the point first. Then put the digits back in place.'};
  };
  kinds.decdivide = (r, a) => {
    const n = r.pick(a.nums('by', [2, 4, 5, 8])), p = a.num('places', 2), z = tidy(r.int(...a.range('q', 11, 999)) / 10 ** p), x = tidy(z * n);
    if (places(z) < 1 || places(x) > a.num('from', 2) || a.has('whole') && x % 1) return null;
    return {ask:a.has('paper') ? 'Work it out on paper.' : '', sum:`${show(x)} ÷ ${n} = _`, answer:z, point:true, help:`${n} × ${Math.floor(z)} = ${n * Math.floor(z)}. Then share what is left.`, helpSay:'Divide the whole number first. Then carry what is left into the tenths.'};
  };
  kinds.decmistake = (r, a) => {
    const w = r.int(0, 9), t = r.int(2, 9), h = r.int(11, t * 10 - 1), x = `${w}.${t}`, y = `${w}.${h}`, name = a.same.pick(['Sam', 'Mia', 'Leo', 'Priya', 'Omar', 'Ella']);
    if (h % 10 === 0) return null;
    return {ask:`${name} says ${y} is bigger than ${x}, because ${h} is bigger than ${t}. Is that right?`, options:[`No. ${x} is ${w}.${t}0, so it is bigger.`, `Yes. ${y} has more digits.`, 'No. They are the same.'], right:0, help:'Give them the same number of places first.'};
  };

  // ---------- Percentages ----------

  kinds.percentgrid = (r) => { const n = r.pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 5, 15, 35, 45, 65, 85]); return {ask:'What percentage is shaded?', pic:P.hundred(n), sum:'_%', answer:n, say:'What percentage is shaded?', help:'There are 100 small squares. How many are shaded?'}; };
  kinds.percentof = (r, a) => {
    const p = r.pick(a.nums('p', [50, 25, 10])), n = r.int(...a.range('n', 1, 40)) * a.num('by', 4), z = tidy(p * n / 100), unit = a.has('unit') ? a.same.pick(a.text('unit').split(',')) : '';
    if (!Number.isInteger(z) || n < 8) return null;
    const amount = unit === '£' ? '£' + show(n) : show(n) + (unit ? ' ' + unit : ''), help = p === 50 ? 'Half of it.' : p === 25 ? 'Halve it, then halve it again.' : p === 10 ? 'Divide by 10.' : p === 75 ? 'Find a half and a quarter. Add them.' : p === 1 ? 'Divide by 100.' : p === 20 ? 'Find 10%, then double it.' : p === 5 ? 'Find 10%, then halve it.' : p % 10 === 0 ? `Find 10%. Then times by ${p / 10}.` : p % 5 === 0 ? `Find 10% and 5%. Use them to build ${p}%.` : `Find 1% first. Then times by ${p}.`;
    return {ask:`What is ${p}% of ${amount}?`, sum:unit === '£' ? '£_' : unit ? '_ ' + unit : null, answer:z, help};
  };
  kinds.sale = (r, a) => {
    const p = r.pick(a.nums('p', [10, 20, 25, 50])), n = r.int(2, 20) * 5, off = n * p / 100, up = a.has('up') && r.chance(.4), thing = a.same.pick(['coat', 'bike', 'game', 'pair of trainers', 'lamp']);
    if (!Number.isInteger(off)) return null;
    return {ask:up ? `A ${thing} costs £${n}. The price goes up by ${p}%. What is the new price?` : `A ${thing} costs £${n}. In a sale it has ${p}% off. What is the sale price?`, sum:'£_', answer:up ? n + off : n - off, help:`${p}% of £${n} is £${off}.`, helpSay:'Work out the percentage first. Then change the price.'};
  };
  kinds.morepercent = (r) => {
    const one = () => { const p = r.pick([10, 20, 25, 30, 40, 50, 75]), n = r.int(1, 10) * 20; return [`${p}% of ${n}`, p * n / 100]; }, x = one(), y = one();
    if (x[1] === y[1] || Math.abs(x[1] - y[1]) > 25) return null;
    return {ask:'Which is more?', options:[x[0], y[0]], right:x[1] > y[1] ? 0 : 1, help:'Work out both. Start by finding 10%.', why:`${x[0]} is ${x[1]}. ${y[0]} is ${y[1]}.`};
  };
  kinds.order3 = (r) => { // fractions, decimals and percentages together
    const all = [['{1/4}', .25], ['{1/2}', .5], ['{3/4}', .75], ['{1/5}', .2], ['{2/5}', .4], ['{3/5}', .6], ['{4/5}', .8], ['{1/10}', .1], ['{7/10}', .7], ['{9/10}', .9]], one = r.pick(all), two = r.int(1, 19) * 5, three = r.int(1, 99) / 100, set = r.shuffle([one, [two + '%', two / 100], [show(three), three]]), right = [...set].sort((x, y) => x[1] - y[1]);
    if (set.some((x, i) => set.some((y, j) => i !== j && Math.abs(x[1] - y[1]) < .04)) || right.map(String).join() === set.map(String).join()) return null;
    return {how:'order', ask:'Put these in order, smallest first.', tiles:set.map(x => x[0]), answer:right.map(x => x[0]), help:'Change them all to percentages.'};
  };

  // ---------- Ratio ----------

  kinds.forevery = (r, a) => {
    const [x, y] = r.some([1, 2, 3, 4, 5], 2), k = r.int(2, 8), [p, q] = a.same.pick([['red beads', 'blue beads'], ['cups of flour', 'eggs'], ['tulips', 'roses'], ['adults', 'children']]);
    if (gcd(x, y) > 1) return null;
    const other = r.chance(.5), one = n => n === 1;
    if (one(x) || one(y)) return null;
    return {ask:`For every ${x} ${p} there are ${y} ${q}. There are ${(other ? y : x) * k} ${other ? q : p}. How many ${other ? p : q} are there?`, answer:(other ? x : y) * k, help:`How many lots of ${other ? y : x} are in ${(other ? y : x) * k}?`};
  };
  kinds.recipe = (r, a) => {
    const p = r.pick([2, 3, 4, 5, 6]), each = r.pick([20, 25, 30, 40, 50, 75, 100]), q = r.int(2, 12), [what, unit] = a.same.pick([['rice', 'g'], ['flour', 'g'], ['milk', 'ml'], ['pasta', 'g'], ['sugar', 'g']]);
    if (q === p) return null;
    return {ask:`A recipe for ${p} people needs ${p * each} ${unit} of ${what}. How much is needed for ${q} people?`, sum:'_ ' + unit, answer:q * each, help:`One person needs ${p * each} ÷ ${p} = ${each} ${unit}.`, helpSay:'Work out how much one person needs first.'};
  };
  kinds.shareratio = (r, a) => {
    const [x, y] = [r.int(1, 5), r.int(1, 5)], k = r.int(2, 9), [n, m] = a.same.pick([['Ruby', 'Jack'], ['Amy', 'Ravi'], ['Zara', 'Theo']]), first = r.chance(.5), thing = a.same.pick(['stickers', 'cards', 'marbles']);
    if (x === y || gcd(x, y) > 1) return null;
    return {ask:`${n} and ${m} share ${(x + y) * k} ${thing}. For every ${x} that ${n} gets, ${m} gets ${y}. How many does ${first ? n : m} get?`, answer:(first ? x : y) * k, help:`Each time, ${x + y} are given out. How many ${x + y}s are in ${(x + y) * k}?`};
  };
  kinds.similar = (r, a) => {
    const w = r.int(2, 6), h = r.int(2, 6), k = r.pick([2, 3, 4, 5]), find = r.pick(a.list('ask', ['side', 'factor']));
    if (w === h) return null;
    // The big one is the same shape as the small one, with room between them for two labels.
    const u = Math.min((172 - 9 * w) / w, 104 / h), W = w * u, H = h * u, left = 296 - W, name = (x, y, t, where = 'middle') => `<text x="${P.f(x)}" y="${P.f(y)}" font-size="16" text-anchor="${where}">${t}</text>`;
    const pic = P.svg(330, 150, P.ink(`<rect x="24" y="${118 - h * 9}" width="${w * 9}" height="${h * 9}" fill="#bcd0ff"/><rect x="${P.f(left)}" y="${P.f(118 - H)}" width="${P.f(W)}" height="${P.f(H)}" fill="#bcd0ff"/>`, 2.4) +
      name(24 + w * 4.5, 140, w + ' cm') + name(29 + w * 9, 122 - h * 4.5, h + ' cm', 'start') + name(left + W / 2, 140, w * k + ' cm') + name(left - 6, 124 - H / 2, find === 'side' ? '?' : h * k + ' cm', 'end'), 'Two rectangles, one a bigger copy of the other');
    return find === 'side' ? {ask:'The big one is a scaled-up copy. How tall is it?', pic, sum:'_ cm', answer:h * k, help:`${w} × ${k} = ${w * k}. Do the same to the height.`, helpSay:'How many times wider is it? Do the same to the height.'}
      : {ask:'The big one is a scaled-up copy. How many times bigger are its sides?', pic, answer:k, help:`What times ${w} makes ${w * k}?`};
  };
  kinds.map = (r, a) => {
    const k = r.pick([2, 3, 4, 5, 10, 20]), n = r.int(2, 9), back = r.chance(.4), [what, unit] = a.same.pick([['road', 'km'], ['wall', 'm'], ['path', 'm']]);
    return back ? {ask:`On a plan, 1 cm stands for ${k} ${unit}. A ${what} is ${n * k} ${unit} long. How long is it on the plan?`, sum:'_ cm', answer:n, help:`How many ${k}s are in ${n * k}?`} : {ask:`On a plan, 1 cm stands for ${k} ${unit}. A ${what} is ${n} cm long on the plan. How long is it really?`, sum:'_ ' + unit, answer:n * k, help:`${n} lots of ${k} ${unit}.`};
  };
  kinds.rate = (r, a) => {
    const t = r.int(2, 5), each = r.int(3, 12), u = r.int(2, 10), [text, unit] = a.same.pick([['A tap fills {x} litres in {t} minutes. How many litres does it fill in {u} minutes?', 'litres'], ['A printer prints {x} pages in {t} minutes. How many pages does it print in {u} minutes?', ''], ['A train goes {x} km in {t} minutes. How far does it go in {u} minutes?', 'km'], ['{t} notebooks cost £{x}. How much do {u} notebooks cost?', '£']]);
    if (t === u || unit === 'km' && each > 4) return null;
    return {ask:text.replace('{x}', t * each).replace('{t}', t).replace('{u}', u), sum:unit === '£' ? '£_' : unit ? '_ ' + unit : null, answer:u * each, help:`Find one first: ${t * each} ÷ ${t} = ${each}.`, helpSay:'Find how much for one first.'};
  };

  // ---------- Algebra ----------

  const term = (k, n) => (k === 1 ? '' : k) + n;
  kinds.formula = (r, a) => {
    const k = r.int(2, 9), c = r.int(1, 12), n = r.int(2, 12), form = r.pick(a.list('form', ['story', 'letter']));
    if (form === 'letter') { const minus = r.chance(.4) && k * n > c, x = a.same.pick(['n', 'y', 't']); return {ask:`${x} = ${n}. What is this worth?`, sum:`${term(k, x)} ${minus ? '−' : '+'} ${c} = _`, say:`${x} equals ${n}. What is this worth?`, answer:minus ? k * n - c : k * n + c, help:`${term(k, x)} means ${k} × ${x}. So start with ${k} × ${n}.`, helpSay:'A number next to a letter means multiply.'}; }
    const [text, unit] = a.same.pick([['A taxi costs £{c}, plus £{k} for every mile. How much is a trip of {n} miles?', '£'], ['Hiring a boat costs £{c}, plus £{k} for every hour. How much is it for {n} hours?', '£'], ['A plant is {c} cm tall. It grows {k} cm every week. How tall is it after {n} weeks?', 'cm']]);
    return {ask:text.replace('{c}', c).replace('{k}', k).replace('{n}', n), sum:unit === '£' ? '£_' : '_ cm', answer:k * n + c, help:`${k} × ${n}, then add ${c}.`};
  };
  kinds.expression = (r, a) => {
    const k = r.int(2, 9), who = a.same.pick(['Sam', 'Zara', 'Leo']);
    const [ask, right, wrong, help] = r.pick([[`${who} has n cards. Theo has ${k} more. How many has Theo got?`, `n + ${k}`, [`${k}n`, `n − ${k}`, `${k} − n`], 'More means add.'], [`${who} has n cards. Theo has ${k} fewer. How many has Theo got?`, `n − ${k}`, [`${k}n`, `n + ${k}`, `${k} − n`], 'Fewer means take away.'], [`There are ${k} boxes with n pens in each. How many pens is that?`, `${k}n`, [`n + ${k}`, `n − ${k}`, `n ÷ ${k}`], `${k} lots of n.`], [`n sweets are shared between ${k} children. How many each?`, `n ÷ ${k}`, [`${k}n`, `n − ${k}`, `${k} ÷ n`], 'Shared means divide.']]);
    return {ask, ...textOptions(r, right, wrong), help};
  };
  kinds.equation = (r, a) => {
    const n = r.int(2, a.num('max', 12)), k = r.int(2, 9), c = r.int(1, 12), x = a.same.pick(['n', 'x', 'y', 'a']), form = r.pick(a.list('form', a.has('two') ? ['two'] : ['one', 'two']));
    if (form === 'one') { const [t, v, help] = r.pick([[`${x} + ${c} = ${n + c}`, n, `What do you add to ${c} to make ${n + c}?`], [`${x} − ${c} = ${n}`, n + c, `Put the ${c} back: ${n} + ${c}.`], [`${term(k, x)} = ${k * n}`, n, `${term(k, x)} means ${k} × ${x}. So divide ${k * n} by ${k}.`]]); return {ask:`What is ${x}?`, sum:`${t}\n${x} = _`, say:`${t}. What is ${x}?`, answer:v, help, helpSay:'Undo what has been done to the letter.'}; }
    const minus = r.chance(.4) && k * n > c, t = `${term(k, x)} ${minus ? '−' : '+'} ${c} = ${minus ? k * n - c : k * n + c}`;
    return {ask:`What is ${x}?`, sum:`${t}\n${x} = _`, say:`${t}. What is ${x}?`, answer:n, help:`First ${minus ? 'add' : 'take away'} ${c}. That leaves ${term(k, x)} = ${k * n}.`, helpSay:'Undo the adding or taking away first. Then divide.'};
  };
  kinds.unknowns = (r, a) => { // two letters
    const x = r.int(2, 12), y = r.int(2, 12), form = r.pick(a.list('form', ['given', 'double', 'both']));
    if (x === y) return null;
    if (form === 'given') { const k = r.int(2, 5); return {ask:`a = ${x}. What is b?`, sum:`${k}a + b = ${k * x + y}\nb = _`, say:`${k}a plus b equals ${k * x + y}, and a equals ${x}. What is b?`, answer:y, help:`${k}a is ${k} × ${x} = ${k * x}.`}; }
    if (form === 'double') return {ask:'What is b?', sum:`a + a = ${2 * x}\na + b = ${x + y}\nb = _`, say:`a plus a equals ${2 * x}. a plus b equals ${x + y}. What is b?`, answer:y, help:'Find a first. It is half of the first total.'};
    return x > y ? {ask:'What is a?', sum:`a + b = ${x + y}\na − b = ${x - y}\na = _`, say:`a plus b equals ${x + y}. a subtract b equals ${x - y}. What is a?`, answer:x, help:`a is ${x - y} more than b. Try some pairs that add up to ${x + y}.`} : null;
  };
  kinds.howmany = (r) => { // list every pair
    const form = r.chance(.5), n = r.int(4, 9), m = r.pick([12, 16, 18, 20, 24, 30, 36]), ways = Maths.factorsOf(m).length;
    return form ? {ask:'a and b are whole numbers bigger than 0. How many pairs are there?', sum:`a + b = ${n}\n_`, say:`a plus b equals ${n}. a and b are whole numbers bigger than zero. How many pairs are there?`, answer:n - 1, help:'Start with a = 1. Then a = 2. Keep a list. a = 1, b = 2 is not the same as a = 2, b = 1.', helpSay:'Start with a as one, then two, and keep a list.'} : {ask:'a and b are whole numbers. How many pairs are there?', sum:`a × b = ${m}\n_`, say:`a times b equals ${m}. a and b are whole numbers. How many pairs are there?`, answer:ways, help:`List the factors of ${m}. a can be any of them.`};
  };
  kinds.sequence = (r, a) => { // number patterns with a rule
    const k = r.int(...a.range('step', 2, 9)), c = r.int(a.has('low') ? -9 : 0, 9), form = r.pick(a.list('ask', ['next', 'nth'])), t = n => k * n + c, x = a.has('down') && r.chance(.4) ? -1 : 1, first = x < 0 ? t(9) : 0, at = n => x < 0 ? first - k * n : t(n);
    if (form === 'rule') { const n = v => (v === 1 ? '' : v) + 'n', right = `${k}n${c ? (c < 0 ? ' − ' : ' + ') + Math.abs(c) : ''}`, wrong = [`n + ${k}`, `${k}n + ${Math.abs(c) + k}`, `${k + 1}n${c ? (c < 0 ? ' − ' : ' + ') + Math.abs(c) : ''}`, `${n(Math.abs(c) || 1)} + ${k}`].filter(w => w !== right); return {ask:'Which rule gives these numbers?', sum:[1, 2, 3, 4].map(n => show(t(n))).join(', '), ...textOptions(r, right, wrong), help:`It goes up in ${k}s. So the rule has ${k}n in it.`, say:'Which rule gives these numbers?'}; }
    if (form === 'nth') { const n = r.pick([10, 20, 50, 100, 12, 15]); return {negative:a.has('low'), ask:`The rule is ${k}n${c ? (c < 0 ? ' − ' : ' + ') + Math.abs(c) : ''}. What is number ${n} in the pattern?`, answer:t(n), help:`Put ${n} in place of n: ${k} × ${n}${c ? (c < 0 ? ' − ' : ' + ') + Math.abs(c) : ''}.`}; }
    return {ask:'What comes next?', sum:[1, 2, 3, 4].map(n => show(at(n))).join(', ') + ', _', negative:a.has('low') || a.has('down'), say:`What comes next? ${[1, 2, 3, 4].map(n => show(at(n))).join(', ')}.`, answer:at(5), help:`It goes ${x < 0 ? 'down' : 'up'} by ${k} each time.`};
  };

  Object.assign(Maths, {mixed, simple});
  if (typeof module === 'object') module.exports = Maths;
})();
