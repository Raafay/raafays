// Questions about counting, place value and the four operations.
// Each one is made from a line in a lesson file, such as "add max=20 cross=yes show=frame".
// The browser and make.js both use this file.
(() => {
  'use strict';
  const Maths = typeof module === 'object' ? require('./pictures.js') : window.Maths;
  const {kinds, show, words, tidy, gcd, lcm, numberOptions, textOptions, pics:P, random} = Maths;

  const NAMES = {dot:'dots', apple:'apples', star:'stars', fish:'fish', leaf:'leaves', ball:'balls', flower:'flowers', boat:'boats', cup:'cups',
    shell:'shells', pencil:'pencils', egg:'eggs', book:'books', kite:'kites', car:'cars', bird:'birds'};
  const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  const roman = n => { let out = ''; for (const [v, t] of ROMAN) while (n >= v) { out += t; n -= v; } return out; };
  const PLACE = ['one', 'ten', 'hundred', 'thousand', 'ten thousand', 'hundred thousand', 'million'];
  const list = (n, f) => Array.from({length:n}, (_, i) => f(i));
  const some = (n, one, many = one + 's') => show(n) + ' ' + (n === 1 ? one : many);
  const join = all => all.length < 2 ? all.join('') : all.slice(0, -1).join(', ') + ' and ' + all[all.length - 1];
  // A few things to draw, chosen by the line and not the version, so a lesson needs few recordings.
  const thing = (r, a, n = 3) => r.pick(a.has('of') ? a.text('of').split(',') : a.same.some(['apple', 'star', 'fish', 'ball', 'boat', 'shell', 'flower', 'cup', 'egg', 'bird', 'car', 'kite'], n));

  // ---------- Hints ----------

  function addHelp(a, b) {
    const x = Math.max(a, b), y = Math.min(a, b), o = x % 10;
    if (y === 0) return 'Adding 0 changes nothing.';
    if (x + y <= 10) return `Start at ${x} and count on ${y}.`;
    if (y < 10 && o + y <= 10) return o === 0 ? `${x} and ${y} more.` : o + y === 10 ? `What is the next ten after ${x}?` : `Keep the tens. Add the ones: ${o} + ${y}.`;
    if (y < 10) return `Go to the next ten: ${x} + ${10 - o} = ${x + 10 - o}. Then add ${y - 10 + o} more.`;
    if (x < 100 && y % 10 === 0) return `Add the tens: ${x - o} + ${y}. Keep the ones.`;
    if (x < 100) return `Tens: ${x - o} + ${y - y % 10} = ${x - o + y - y % 10}. Ones: ${o} + ${y % 10} = ${o + y % 10}. Now join them.`;
    const big = 10 ** (String(y).length - 1), lead = Math.floor(y / big) * big;
    return y === lead ? `Add ${show(lead)} to ${show(x)}. Only some digits change.` : `Add ${show(lead)} first. That makes ${show(x + lead)}. Then add ${show(y - lead)}.`;
  }
  function takeHelp(a, b) {
    const o = a % 10;
    if (b === 0) return 'Taking away 0 changes nothing.';
    if (a === b) return 'Take them all away. What is left?';
    if (a <= 10) return a - b < 3 && b > 3 ? `Count up from ${b} to ${a}.` : `Start at ${a} and count back ${b}.`;
    if (b < 10) return o >= b ? `Keep the tens. Take the ones: ${o} − ${b}.` : o === 0 ? `Take ${b} from one of the tens: 10 − ${b}.` : `Go back to ${a - o} first. Then take ${b - o} more.`;
    if (a <= 20 || a - b < 10) return `Count up from ${show(b)} to ${show(a)}.`;
    if (a < 100 && b % 10 === 0) return `Take the tens: ${a - o} − ${b}. Keep the ones.`;
    const big = 10 ** (String(b).length - 1), lead = Math.floor(b / big) * big;
    return b === lead ? `Take ${show(lead)} from ${show(a)}. Only some digits change.` : `Take ${show(lead)} first. That leaves ${show(a - lead)}. Then take ${show(b - lead)} more.`;
  }
  // A way to work out a times table fact you have forgotten.
  function timesHelp(t, n) {
    if (t === 0 || n === 0) return 'Anything times 0 is 0.';
    if (t === 1 || n === 1) return 'Times 1 changes nothing.';
    if (t === 2) return `Double ${n}.`;
    if (t === 10) return `${n} tens.`;
    if (t === 3) return `Double ${n} is ${2 * n}. Add one more ${n}.`;
    if (t === 4) return `Double ${n} is ${2 * n}. Double it again.`;
    if (t === 5) return `10 × ${n} is ${10 * n}. Halve it.`;
    if (t === 6) return `5 × ${n} is ${5 * n}. Add one more ${n}.`;
    if (t === 7) return `5 × ${n} is ${5 * n}. 2 × ${n} is ${2 * n}. Add them.`;
    if (t === 8) return `4 × ${n} is ${4 * n}. Double it.`;
    if (t === 9) return `10 × ${n} is ${10 * n}. Take away one ${n}.`;
    if (t === 11) return `10 × ${n} is ${10 * n}. Add one more ${n}.`;
    return `10 × ${n} is ${10 * n}. 2 × ${n} is ${2 * n}. Add them.`;
  }

  // ---------- Counting ----------

  kinds.count = (r, a) => {
    const n = r.int(...a.range('n', 1, 10)), of = thing(r, a), q = {ask:`How many ${NAMES[of]}?`, pic:P.things(n, {look:a.text('look', 'rows'), of, r}), help:'Touch each one as you count it.'};
    return a.has('type') ? {...q, answer:n} : {...q, ...numberOptions(r, n, [n - 1, n + 1, n + 2], a.num('from', 3))};
  };
  kinds.flash = (r, a) => {
    const n = r.int(...a.range('n', 1, 5)), look = r.pick(a.list('look', ['dice']));
    return {ask:'Look quickly. How many?', pic:look === 'frame' ? P.frame(n, 0, {cells:n > 5 ? 10 : 5}) : P.things(n, {look, r}), flash:true, help:'Look again. Can you see it without counting?',
      ...numberOptions(r, n, [n - 1, n + 1, n + 2], 3, {min:1})};
  };
  kinds.give = (r, a) => {
    const cells = a.num('cells', 10), n = r.int(...a.range('n', 1, cells)), have = a.has('have') ? r.int(1, n - 1) : 0;
    if (have >= n) return null;
    return {how:'fill', ask:have ? `Here are ${have}. Make it ${n}.` : `Put ${n} in the frame.`, pic:P.frame(have, 0, {cells}), have, answer:n, help:have ? `Start at ${have} and count on to ${n}.` : 'Tap a space to fill it. Count as you go.'};
  };
  kinds.which = (r, a) => { // which picture shows this number?
    const n = r.int(...a.range('n', 1, 10)), look = a.text('look', 'scatter'), of = thing(r, a, 4);
    const {options, right} = numberOptions(r, n, [n - 1, n + 1, n + 2], 3, {min:1, sorted:false});
    return {ask:`Which one shows ${n}?`, options:options.map(v => look === 'frame' ? P.frame(+v, 0, {cells:n > 9 ? 20 : 10}) : P.things(+v, {look, of, r})), names:options, right, pictures:true, help:'Count each group. Which one matches?'};
  };
  kinds.next = (r, a) => {
    const step = r.pick(a.nums('step', [1])), size = a.num('show', 4), [low, high] = a.range('in', 0, 10), back = a.has('back') ? a.text('back') === 'mix' ? r.chance(.5) : true : false;
    const grid = a.has('any') ? Math.min(1, step) : step, lowest = Math.ceil(low / grid), highest = Math.floor((high - step * (size - 1)) / grid);
    if (highest < lowest) return null;
    const start = r.int(lowest, highest) * grid, run = list(size, i => tidy(start + i * step));
    if (back) run.reverse();
    const at = a.has('gap') ? r.int(1, size - 2) : size - 1, by = show(step);
    const said = run.map((v, i) => i === at ? 'what' : show(v)).join(', ');
    return {ask:at === size - 1 ? 'What comes next?' : 'What is missing?', negative:low < 0, point:!Number.isInteger(step), sum:run.map((v, i) => i === at ? '_' : show(v)).join(', '), answer:run[at],
      say:at === size - 1 ? `What comes next? ${run.slice(0, -1).map(show).join(', ')}.` : `What is missing? ${said}.`,
      help:step === 1 ? back ? `Count back one from ${show(run[at - 1])}.` : `Count on one from ${show(run[at - 1])}.` : `The numbers go ${back ? 'down' : 'up'} in ${by}s.`, helpSay:step === 1 ? null : `The numbers go ${back ? 'down' : 'up'} by ${by} each time.`};
  };
  kinds.more = (r, a) => { // one more, one less, 10 more, 100 less
    const by = r.pick(a.nums('by', [1])), [low, high] = a.range('in', 0, 10), less = a.text('dir', 'mix') === 'mix' ? r.chance(.5) : a.text('dir') === 'less';
    const n = r.int(low, high), answer = less ? n - by : n + by;
    if (answer < low || answer > high) return null;
    if (a.has('cross') && Math.floor(n / (by * 10)) === Math.floor(answer / (by * 10))) return null;
    const name = by === 1 ? 'one' : show(by);
    return {ask:`What is ${name} ${less ? 'less' : 'more'} than ${show(n)}?`, answer, ...(a.has('pick') ? {...numberOptions(r, answer, [n, less ? n + 1 : n - 1, answer + (less ? -1 : 1)], 3), how:'pick'} : {}),
      ...(a.has('line') ? {pic:P.numberLine({from:low, to:high, step:1, every:high - low > 12 ? 5 : 1, dots:[n]})} : {}),
      help:by === 1 ? `Say ${n}. Then count ${less ? 'back' : 'on'} one.` : by === 10 ? 'Only the tens change.' : by === 100 ? 'Only the hundreds change.' : by === 1000 ? 'Only the thousands change.' : `Count ${less ? 'back' : 'on'} ${show(by)}.`};
  };
  kinds.moreset = (r, a) => { // which group has more?
    const [low, high] = a.range('n', 1, 10), x = r.int(low, high), y = r.int(low, high), fewer = a.text('ask', 'more') === 'mix' ? r.chance(.5) : a.text('ask') === 'fewer', of = thing(r, a, 6);
    if (x === y || Math.abs(x - y) > a.num('apart', 5)) return null;
    return {ask:fewer ? 'Which one has fewer?' : 'Which one has more?', options:[x, y].map(n => P.things(n, {look:a.text('look', 'scatter'), of, r})), names:[x + '', y + ''], right:(fewer ? x < y : x > y) ? 0 : 1, pictures:true,
      help:'Count both. Then match them up one by one.'};
  };
  kinds.same = (r, a) => { // which two groups match?
    const n = r.int(...a.range('n', 2, 8)), [of, other] = r.some(['apple', 'star', 'fish', 'ball', 'boat', 'shell', 'cup'], 2), {options, right} = numberOptions(r, n, [n - 1, n + 1, n + 2], 3, {min:1, sorted:false});
    return {ask:'Which one has the same number as this?', pic:P.things(n, {look:'line', of, r}), options:options.map(v => P.things(+v, {look:'scatter', of:other, r})), names:options, right, pictures:true, help:'Count the top ones first.'};
  };
  kinds.biggest = (r, a) => {
    const [low, high] = a.range('in', 0, 10), count = a.num('from', 3), least = a.text('ask', 'mix') === 'mix' ? r.chance(.5) : a.text('ask') === 'smallest';
    let set = r.some(list(high - low + 1 > 4000 ? 0 : high - low + 1, i => low + i), count);
    if (!set.length) set = list(count, () => r.int(low, high));
    if (a.has('close')) { const base = r.int(low, high - 30); set = [base, ...list(count - 1, () => swap(base, r))]; }
    if (new Set(set).size !== count || set.some(v => v < low || v > high)) return null;
    const best = least ? Math.min(...set) : Math.max(...set);
    return {ask:`Which number is the ${least ? 'smallest' : 'biggest'}?`, options:set.map(show), right:set.indexOf(best), help:high > 20 ? 'Look at the digit on the left first.' : `Which one do you say ${least ? 'first' : 'last'} when you count?`};
  };
  const swap = (n, r) => +r.shuffle([...String(n)]).join('');
  kinds.sign = (r, a) => { // <, > or =
    const [low, high] = a.range('in', 0, 100);
    const side = () => a.has('sums') ? (() => { const x = r.int(low, high), y = r.int(1, 9); return r.chance(.5) ? [x + y, `${x} + ${y}`] : x > y ? [x - y, `${x} − ${y}`] : [x + y, `${x} + ${y}`]; })() : (n => [n, show(n)])(r.int(low, high));
    let [x, xs] = side(), [y, ys] = side();
    if (!a.has('sums') && r.chance(.6)) { y = swap(x, r); ys = show(y); }
    if (r.chance(.18)) { if (a.has('sums')) { y = x; const k = r.int(1, 5); ys = `${x - k < 0 ? x : x - k} + ${x - k < 0 ? 0 : k}`; } else { y = x; ys = xs; } }
    if (String(y).length < String(low).length || y > high * 2 || Math.abs(x - y) > (a.has('sums') ? 6 : high)) return null;
    return {ask:'Which sign goes in the middle?', sum:`${xs} _ ${ys}`, say:'Which sign goes in the middle?', options:['<', '=', '>'], names:['is less than', 'equals', 'is greater than'], right:x < y ? 0 : x === y ? 1 : 2, row:true,
      help:a.has('sums') ? 'Work out both sides first.' : 'The open side of the sign faces the bigger number.'};
  };
  kinds.order = (r, a) => {
    const [low, high] = a.range('in', 0, 20), n = a.num('from', 4), down = a.text('dir', 'up') === 'mix' ? r.chance(.5) : a.text('dir') === 'down';
    let set = a.has('close') ? (b => [b, ...list(n - 1, () => swap(b, r))])(r.int(low, high)) : list(n, () => r.int(low, high));
    if (new Set(set).size !== n || set.some(v => v < low || v > high)) return null;
    const right = [...set].sort((x, y) => down ? y - x : x - y);
    if (right.join() === set.join()) return null;
    return {how:'order', ask:`Put these in order, ${down ? 'biggest' : 'smallest'} first.`, tiles:set.map(show), answer:right.map(show), help:high > 20 ? 'Compare the digits on the left first.' : `Which is the ${down ? 'biggest' : 'smallest'}? Start with that.`};
  };
  kinds.line = (r, a) => {
    const [from, to] = a.range('in', 0, 10), step = a.num('step', 1), every = a.num('every', step), ticks = Math.round((to - from) / step), k = r.int(1, ticks - 1), v = tidy(from + k * step);
    if (a.has('tap')) return {how:'line', ask:`Tap where ${show(v)} goes.`, along:{from, to, step, every}, pic:P.numberLine({from, to, step, every, blank:list(ticks - 1, i => tidy(from + (i + 1) * step)).filter(x => x % every || Math.abs(x - v) < every)}), answer:v, help:`Each mark is ${show(step)} more. Count along from ${show(tidy(Math.floor((v - 1e-9 - from) / every) * every + from))}.`};
    return {ask:'What number is the arrow pointing to?', pic:P.numberLine({from, to, step, every, arrow:v, blank:[v]}), answer:v, negative:from < 0, point:!Number.isInteger(step),
      help:step === 1 && every === 1 ? 'Look at the numbers on each side of the arrow.' : `Each small step is ${show(step)}. Count on from ${show(tidy(Math.floor((v - 1e-9 - from) / every) * every + from))}.`};
  };
  kinds.words = (r, a) => {
    const [low, high] = a.range('in', 0, 20), n = r.int(low, high);
    if (a.text('dir', 'read') === 'read') return {ask:'Write this number in digits.', sum:words(n) + '\n_', say:'Read the number. Then write it in digits.', answer:n, prose:true, help:n < 21 ? 'Say the word slowly. Where is it when you count?' : n < 100 ? 'How many tens can you hear? How many ones?' : 'Write each part in its own column. Use a 0 for an empty one.'};
    const wrong = n < 20 ? [n + 1, n - 1, n > 12 ? (n - 10) * 10 : n + 10, n + 2] : n < 100 ? [swap(n, r), n + 10, n - 10, n + 1, n % 10 ? n % 10 * 10 + Math.floor(n / 10) : n + 1] : [n + 10, n - 10, n + 100, n + 1, swap(n, r)];
    return {ask:`Which one says ${show(n)}?`, ...textOptions(r, words(n), wrong.filter(w => w >= 0 && w !== n).map(words), 3), help:n < 100 ? 'Look at the start of each word.' : 'Look at the biggest part first.'};
  };
  kinds.figures = (r, a) => { // a longer number read out, to write in digits
    const [low, high] = a.range('in', 100, 1000), n = r.int(low, high), zero = String(n).includes('0');
    if (a.has('zeros') && !zero) return null;
    return {ask:'Write this number in digits.', sum:words(n) + '\n_', say:'Read the number. Then write it in digits.', answer:n, prose:true, help:'Write each part in its own column. Use a 0 for an empty one.'};
  };

  // ---------- Place value ----------

  kinds.blocks = (r, a) => {
    const n = r.int(...a.range('n', 11, 99));
    if (n % 10 === 0 && r.chance(.7)) return null;
    return {ask:'What number is this?', pic:P.blocks(n), answer:n, help:n < 100 ? 'Count the sticks in tens. Then count the ones.' : 'Count the hundreds, then the tens, then the ones.'};
  };
  kinds.parts = (r, a) => {
    const n = r.int(...a.range('n', 11, 99)), digits = [...String(n)].map((d, i, all) => +d * 10 ** (all.length - 1 - i)).filter(Boolean);
    if (digits.length < 2) return null;
    if (a.has('flex')) { // 47 = 30 + 17
      const unit = 10 ** (String(n).length - 1), first = Math.floor(n / unit) * unit - unit * r.int(1, Math.max(1, Math.min(2, Math.floor(n / unit) - 1)));
      if (first <= 0) return null;
      return {sum:`${show(n)} = ${show(first)} + _`, ask:'', answer:n - first, help:`How much more than ${show(first)} is ${show(n)}?`};
    }
    const at = r.int(0, digits.length - 1);
    return {ask:'', sum:`${show(n)} = ${digits.map((d, i) => i === at ? '_' : show(d)).join(' + ')}`, answer:digits[at], help:`${show(n)} is ${join(digits.map(d => { const p = String(d).length - 1, k = d / 10 ** p; return p > 3 ? show(d) : some(k, PLACE[p]); }))}.`};
  };
  kinds.worth = (r, a) => {
    const n = r.int(...a.range('n', 100, 999)), s = String(n), i = r.int(0, s.length - (a.has('high') ? 2 : 1)), d = +s[i];
    if (!d || s.split(s[i]).length > 2) return null;
    const p = s.length - 1 - i, right = d * 10 ** p;
    return {ask:`In ${show(n)}, what is the ${d} worth?`, ...numberOptions(r, right, [d, d * 10, d * 100, d * 1000, d * 10000, d * 100000].filter(v => v !== right && String(v).length <= s.length + (s.length < 3 ? 1 : 0)), Math.min(4, s.length + (s.length < 3 ? 1 : 0))), help:`The ${d} is in the ${PLACE[p]}s place.`, helpSay:`Which column is the ${d} in?`};
  };
  kinds.chart = (r, a) => { // what number is on the place value chart?
    const n = r.int(...a.range('n', 100, 999)), s = String(n), i = r.int(0, s.length - 1), up = r.chance(.5), p = s.length - 1 - i, d = +s[i] + (up ? 1 : -1);
    if (d > 9 || d < (i ? 0 : 1)) return null;
    return {ask:`Make this number ${show(10 ** p)} ${up ? 'bigger' : 'smaller'}.`, pic:P.chart(n), answer:n + (up ? 1 : -1) * 10 ** p, help:`Only the ${PLACE[p]}s digit changes.`};
  };
  kinds.make = (r, a) => { // make the biggest number from some digits
    const n = a.num('digits', 3), set = r.some([1, 2, 3, 4, 5, 6, 7, 8, 9], n), want = r.pick(a.list('ask', ['biggest', 'smallest']));
    const all = (function go(rest) { return rest.length ? rest.flatMap((d, i) => go(rest.filter((_, j) => j !== i)).map(t => d + t)) : ['']; })(set.map(String)).map(Number);
    const fits = want === 'even' ? all.filter(v => v % 2 === 0) : want === 'odd' ? all.filter(v => v % 2) : all;
    if (!fits.length) return null;
    const answer = want === 'smallest' ? Math.min(...fits) : Math.max(...fits), name = want === 'even' || want === 'odd' ? 'biggest ' + want : want;
    return {ask:`Use each digit once. What is the ${name} number you can make?`, sum:set.join('   ') + '\n_', say:`Use each digit once. What is the ${name} number you can make?`, answer, help:want === 'smallest' ? 'Put the smallest digit first.' : want === 'biggest' ? 'Put the biggest digit first.' : `The last digit must be ${want}. Choose that one first.`};
  };
  kinds.round = (r, a) => {
    const to = r.pick(a.nums('to', [10])), n = r.int(...a.range('n', 1, 99)), low = Math.floor(n / to) * to, answer = n - low >= to / 2 ? low + to : low;
    if (n % to === 0) return null;
    const half = n - low === to / 2;
    return {ask:`Round ${show(n)} to the nearest ${show(to)}.`, answer, ...(a.has('line') ? {pic:P.numberLine({from:low, to:low + to, step:to / 10, every:to / 2, dots:[n]})} : {}), help:half ? `${show(n)} is halfway, so round up.` : `Is ${show(n)} nearer to ${show(low)} or ${show(low + to)}?`};
  };
  kinds.roman = (r, a) => {
    const n = r.pick(a.nums('n', list(100, i => i + 1))), t = roman(n);
    if (a.text('dir', 'read') === 'read') return {ask:a.has('year') ? 'Which year is this?' : 'What number is this?', sum:t + '\n' + '_', say:a.has('year') ? 'Which year is this?' : 'What number is this?', answer:n, plain:a.has('year'),
      help:n < 12 ? 'I is 1, V is 5 and X is 10.' : n < 101 ? 'X is 10, L is 50 and C is 100. A smaller one in front is taken away.' : 'C is 100, D is 500 and M is 1,000. A smaller one in front is taken away.', helpSay:'Work out each letter. A smaller one in front is taken away.'};
    const near = [n + 1, n - 1, n + 10, n - 10, n + 2, n + 5, n - 5].filter(v => v > 0 && v < 4000 && v !== n).map(roman);
    return {ask:`Which one shows ${a.has('year') ? n : show(n)}?`, ...textOptions(r, t, near, 4), help:'Build it from the biggest letter down.'};
  };

  // ---------- Below zero ----------

  kinds.colder = (r, a) => {
    const [low, high] = a.range('in', -10, 10), x = r.int(low, high), y = r.int(low, high), d = Math.abs(x - y);
    if (d < 2 || x > 0 === y > 0 && !a.has('any') || !x || !y) return null;
    const pic = P.thermometer(x, {min:Math.min(-10, Math.floor(low / 5) * 5), max:Math.max(10, Math.ceil(high / 5) * 5), every:5});
    if (a.text('ask', 'new') === 'new') return {ask:`It is ${show(x)}°C. It gets ${d} degrees ${y < x ? 'colder' : 'warmer'}. What is the temperature now?`, pic, sum:'_ °C', answer:y, negative:true, help:`Go to 0 first. That is ${some(Math.abs(x), 'degree')}. Then go ${some(Math.abs(y), 'more degree')}.`};
    return {ask:`How many degrees are there between ${show(Math.min(x, y))}°C and ${show(Math.max(x, y))}°C?`, pic:P.numberLine({from:Math.min(-10, Math.floor(low / 5) * 5), to:Math.max(10, Math.ceil(high / 5) * 5), step:1, every:5, dots:[x, y]}), answer:d, help:`Count from ${show(Math.min(x, y))} to 0. Then count on to ${show(Math.max(x, y))}.`};
  };
  kinds.across = (r, a) => { // difference across zero without a picture
    const x = -r.int(...a.range('low', 5, 50)), y = r.int(...a.range('high', 5, 50));
    const about = a.same.pick(['height', 'cold', 'line']);
    const ask = about === 'height' ? `A diver is at ${show(x)} m. A bird is at ${show(y)} m. How far apart are they?` : about === 'cold' ? `One town is at ${show(x)}°C and another is at ${show(y)}°C. How many degrees apart are they?` : `How far is it from ${show(x)} to ${show(y)} on a number line?`;
    return {ask, answer:y - x, sum:about === 'height' ? '_ m' : null, help:`${show(x)} to 0 is ${-x}. 0 to ${show(y)} is ${y}. Add them.`};
  };

  // ---------- Adding and taking away ----------

  const picture = (how, a, b, op) => how === 'frame' ? op === '+' ? P.frame(a, b) : P.things(a, {look:'rows', cross:b}) : how === 'line' ? P.numberLine({from:0, to:a + b > 10 || a > 10 ? 20 : 10, every:a + b > 10 || a > 10 ? 5 : 1, jumps:[op === '+' ? [a, a + b, '+ ' + b] : [a, a - b, '− ' + b]]}).replace(/<text[^>]*>[^<]*<\/text>/g, t => t.includes('#2446c4') ? t : t) : how === 'rows' ? P.twoRows(a, b) : how === 'bar' ? P.bar(op === '+' ? '?' : a, op === '+' ? [a, b] : [b, '?'], op === '+' ? [a, b] : [b, a - b]) : '';
  const carries = (a, b) => { let n = 0, c = 0; while (a || b) { c = a % 10 + b % 10 + c > 9 ? 1 : 0; n += c; a = Math.floor(a / 10); b = Math.floor(b / 10); } return n; };
  const swaps = (a, b) => { let n = 0, c = 0; while (b || c) { c = a % 10 - b % 10 - c < 0 ? 1 : 0; n += c; a = Math.floor(a / 10); b = Math.floor(b / 10); } return n; };
  const wantCross = (a, n) => !a.has('cross') || (a.text('cross') === 'no' ? n === 0 : a.text('cross') === 'yes' ? n > 0 : n === a.num('cross'));
  const gapSum = (r, a, x, sign, y, z) => { // where the gap goes, and which way round it is written
    const at = r.pick(a.list('gap', ['end'])), flip = a.has('flip') && r.chance(.5);
    const t = [show(x), show(y), show(z)], hide = at === 'start' ? 0 : at === 'part' ? 1 : 2;
    const [p, q, s] = t.map((v, i) => i === hide ? '_' : v);
    return {sum:flip ? `${s} = ${p} ${sign} ${q}` : `${p} ${sign} ${q} = ${s}`, answer:[x, y, z][hide], hide};
  };
  kinds.add = (r, a) => {
    const grain = a.num('by', 1), top = a.num('max', 10), pick = (k, lo, hi) => { const [x, y] = a.range(k, lo, hi); return r.int(Math.ceil(x / grain), Math.floor(y / grain)) * grain; };
    const x = pick('a', 1, top - 1), y = a.has('ones') ? r.int(1, 9) : a.has('tens') ? r.int(1, 9) * 10 : pick('b', 1, top - 1), z = x + y;
    if (z > top || z < a.num('min', 0) || !wantCross(a, carries(x, y))) return null;
    const {hide, ...q} = gapSum(r, a, x, '+', y, z), how = a.text('show', '');
    return {ask:'', ...q, pic:how && (hide === 2 || how === 'bar') ? how === 'bar' ? P.bar(hide === 2 ? '?' : show(z), [hide === 0 ? '?' : show(x), hide === 1 ? '?' : show(y)], [x, y]) : picture(how, x, y, '+') : '',
      help:hide === 2 ? addHelp(x, y) : `What do you add to ${show(hide ? x : y)} to make ${show(z)}? Count up.`};
  };
  kinds.take = (r, a) => {
    const grain = a.num('by', 1), top = a.num('max', 10), pick = (k, lo, hi) => { const [x, y] = a.range(k, lo, hi); return r.int(Math.ceil(x / grain), Math.floor(y / grain)) * grain; };
    const x = pick('a', 2, top), y = a.has('ones') ? r.int(1, 9) : a.has('tens') ? r.int(1, 9) * 10 : pick('b', 1, top), z = x - y;
    if (z < a.num('min', 0) || !wantCross(a, swaps(x, y)) || z > a.num('left', Infinity)) return null;
    const {hide, ...q} = gapSum(r, a, x, '−', y, z), how = a.text('show', '');
    return {ask:'', ...q, pic:how && hide === 2 ? picture(how, x, y, '−') : '', help:hide === 2 ? takeHelp(x, y) : hide === 0 ? `Put them back together: ${show(z)} + ${show(y)}.` : `How many go from ${show(x)} to leave ${show(z)}?`};
  };
  kinds.bond = (r, a) => {
    const to = r.pick(a.nums('to', [10])), grain = a.num('by', 1), x = r.int(a.has('zero') ? 0 : 1, to / grain - (a.has('zero') ? 0 : 1)) * grain, y = to - x, how = a.text('show', '');
    const q = {pic:how === 'frame' ? P.frame(x, 0, {cells:to > 5 ? Math.ceil(to / 10) * 10 : 5}) : how === 'bar' ? P.bar(to, [x, '?'], [x, y]) : ''};
    const help = to <= 20 && grain === 1 ? how === 'frame' ? 'Count the empty spaces.' : `How many more to get from ${x} to ${to}?` : x % 10 ? `Go to the next ten first, then on to ${show(to)}.` : `How many more tens to get to ${show(to)}?`;
    if (a.has('take')) return {ask:'', sum:`${show(to)} − ${show(x)} = _`, answer:y, ...q, help:to <= 20 ? `What goes with ${x} to make ${to}?` : help};
    return {ask:'', sum:r.chance(.7) ? `${show(x)} + _ = ${show(to)}` : `_ + ${show(x)} = ${show(to)}`, answer:y, ...q, help};
  };
  kinds.family = (r, a) => { // 7 + 5 = 12, so 12 − 5 = ?
    const top = a.num('max', 10), z = r.int(Math.max(3, a.num('min', 3)), top), x = r.int(1, z - 1), y = z - x;
    if (x === y) return null;
    const back = r.chance(.6);
    return {ask:back ? `${show(x)} + ${show(y)} = ${show(z)}. So what is ${show(z)} − ${show(y)}?` : `${show(z)} − ${show(y)} = ${show(x)}. So what is ${show(y)} + ${show(x)}?`, answer:back ? x : z, pic:P.bar(show(z), [show(x), show(y)], [x, y]), help:back ? 'Cover one part. The other part is left.' : 'Put the two parts back together.'};
  };
  kinds.notfamily = (r, a) => { // which sum does not belong?
    const top = a.num('max', 20), z = r.int(5, top), x = r.int(1, z - 1), y = z - x;
    if (x === y) return null;
    const good = r.some([`${x} + ${y} = ${z}`, `${y} + ${x} = ${z}`, `${z} − ${x} = ${y}`, `${z} − ${y} = ${x}`], 3), bad = r.pick([`${x} + ${z} = ${y}`, `${y} − ${x} = ${z}`, `${x} − ${z} = ${y}`]);
    return {ask:'Which one is wrong?', pic:P.bar(z, [x, y], [x, y]), ...textOptions(r, bad, good, 4), help:'The biggest number is the whole. It cannot be a part.'};
  };
  kinds.addthree = (r, a) => {
    const n = list(3, () => r.int(...a.range('n', 1, 9))), z = n[0] + n[1] + n[2], tens = [[0, 1], [0, 2], [1, 2]].find(([i, j]) => n[i] + n[j] === 10);
    if (z > a.num('max', 27) || a.has('ten') && !tens) return null;
    return {ask:'', sum:`${n.join(' + ')} = _`, answer:z, help:tens ? `Look for two that make 10: ${n[tens[0]]} and ${n[tens[1]]}.` : `Add two of them first: ${n[0]} + ${n[1]} = ${n[0] + n[1]}.`};
  };
  kinds.related = (r, a) => { // 3 + 4 = 7, so 30 + 40 = ?
    const by = r.pick(a.nums('by', [10])), z = r.int(3, a.num('max', 10)), x = r.int(1, z - 1), y = z - x, plus = r.chance(.5), name = PLACE[String(by).length - 1];
    return plus ? {ask:`${x} + ${y} = ${z}. So what is ${show(x * by)} + ${show(y * by)}?`, answer:z * by, help:`Think of it as ${some(x, name)} and ${some(y, name)}.`}
      : {ask:`${z} − ${x} = ${y}. So what is ${show(z * by)} − ${show(x * by)}?`, answer:y * by, help:`Think of it as ${some(z, name)} take away ${some(x, name)}.`};
  };
  kinds.equal = (r, a) => { // 7 + 5 = ? + 4
    const top = a.num('max', 20), z = r.int(Math.max(6, a.num('min', 6)), top), x = r.int(1, z - 1), p = r.int(1, z - 1), y = z - x;
    if (p === x || p === y || x === y) return null;
    if (a.has('take') && r.chance(.5)) { const big = z + r.int(1, 9); return {ask:'Make both sides equal.', sum:`${show(x)} + ${show(y)} = ${show(big)} − _`, answer:big - z, help:`${show(x)} + ${show(y)} is ${show(z)}. Make the other side ${show(z)} too.`}; }
    return {ask:'Make both sides equal.', sum:r.chance(.5) ? `${show(x)} + ${show(y)} = _ + ${show(p)}` : `${show(p)} + _ = ${show(x)} + ${show(y)}`, answer:z - p, help:`${show(x)} + ${show(y)} is ${show(z)}. Make the other side ${show(z)} too.`};
  };
  kinds.about = (r, a) => { // a sensible estimate
    const to = a.num('to', 100), op = r.pick(a.list('op', ['+', '-'])), [low, high] = a.range('n', 101, 899), near = () => { const n = r.int(Math.ceil(low / to), Math.floor(high / to)) * to; return n + r.pick([-3, -2, -1, 1, 2, 3, 4]) * Math.max(1, to / 100); };
    let x = near(), y = near();
    const R = v => Math.round(v / to) * to;
    if (op === 'x') { x = r.int(2, 9) * 10 + r.pick([-2, -1, 1, 2]); y = r.int(3, 9); return {ask:`About how much is ${x} × ${y}?`, ...numberOptions(r, Math.round(x / 10) * 10 * y, [Math.round(x / 10) * y, (Math.round(x / 10) + 2) * 10 * y, Math.round(x / 10) * 100 * y], 4, {gap:10 * y, min:1}), help:`Round first: ${Math.round(x / 10) * 10} × ${y}.`}; }
    if (op === '-' && R(x) - R(y) < to || x < 1 || y < 1) return null;
    const right = op === '+' ? R(x) + R(y) : R(x) - R(y);
    return {ask:`About how much is ${show(x)} ${op === '+' ? '+' : '−'} ${show(y)}?`, ...numberOptions(r, right, [right + to, right - to, right + 2 * to, right - 2 * to], 4, {gap:to, min:to}), help:`Round first: ${show(R(x))} ${op === '+' ? '+' : '−'} ${show(R(y))}.`};
  };
  kinds.inverse = (r, a) => { // which sum checks this one?
    const x = r.int(...a.range('n', 30, 99)), y = r.int(Math.ceil(x * .2), Math.floor(x * .8)), z = x - y;
    if (y === z || y % 10 === 0) return null;
    return a.has('times') ? (() => { const p = r.int(3, 9), q = r.int(3, 12), t = p * q; if (p === q) return null; return {ask:`Which one checks that ${t} ÷ ${p} = ${q}?`, ...textOptions(r, `${q} × ${p} = ${t}`, [`${t} × ${p} = ${t * p}`, `${t} − ${p} = ${t - p}`, `${q} + ${p} = ${q + p}`]), help:'Times undoes divide.'}; })()
      : {ask:`Which one checks that ${show(x)} − ${show(y)} = ${show(z)}?`, ...textOptions(r, `${show(z)} + ${show(y)} = ${show(x)}`, [`${show(x)} + ${show(y)} = ${show(x + y)}`, z > y ? `${show(z)} − ${show(y)} = ${show(z - y)}` : `${show(y)} − ${show(z)} = ${show(y - z)}`, `${show(x)} + ${show(z)} = ${show(x + z)}`]), help:'Adding undoes taking away.'};
  };
  kinds.true = (r, a) => { // only one of these is right
    const top = a.num('max', 20), ops = a.list('op', ['+', '-']), n = a.num('from', 3);
    const one = good => {
      const op = r.pick(ops), off = good ? 0 : r.pick(top > 30 ? [10, -10, 1, -1] : [1, -1, 2]);
      if (op === 'x') { const x = r.pick(a.nums('t', [2, 5, 10])), y = r.int(2, 12); return [`${y} × ${x} = ${y * x + (good ? 0 : r.pick([x, -x, 1, -1, 2]))}`, y * x]; }
      if (op === '÷') { const x = r.pick(a.nums('t', [2, 5, 10])), y = r.int(2, 12); return [`${y * x} ÷ ${x} = ${y + (good ? 0 : r.pick([1, -1]))}`, y]; }
      const z = r.int(Math.max(5, Math.floor(top / 3)), top), x = r.int(1, z - 1);
      return op === '+' ? [`${show(x)} + ${show(z - x)} = ${show(z + off)}`, z] : [`${show(z)} − ${show(x)} = ${show(z - x + off)}`, z - x];
    };
    const right = one(true), wrong = list(n - 1, () => one(false));
    if (new Set([right, ...wrong].map(w => w[0])).size < n || wrong.some(w => /= −|= 0$/.test(w[0]))) return null;
    return {ask:'Which one is right?', ...textOptions(r, right[0], wrong.map(w => w[0]), n), help:'Work each one out. Start with the easiest.'};
  };

  // ---------- Times and divide ----------

  kinds.groups = (r, a) => {
    const k = r.int(...a.range('groups', 2, 5)), n = r.pick(a.nums('of', [2, 5])), form = r.pick(a.list('form', ['count'])), pic = P.groups(k, n, a.same.pick(['dot', 'star', 'shell', 'apple']));
    if (form === 'adds') return {ask:'', sum:`${list(k, () => n).join(' + ')} = _`, pic, answer:k * n, help:`Count in ${n}s.`, helpSay:'Count one group at a time.'};
    if (form === 'times') return {ask:'', sum:`${k} × ${n} = _`, pic, answer:k * n, help:`${k} groups of ${n}. Count in ${n}s.`, helpSay:`That is ${k} groups with ${n} in each.`};
    if (form === 'say') return {ask:'Fill the gap.', sum:`${k} groups of _`, pic, answer:n, help:'How many are in one group?', prose:true};
    return {ask:'How many altogether?', pic, answer:k * n, help:`There are ${n} in each group.`};
  };
  kinds.array = (r, a) => {
    const k = r.int(...a.range('rows', 2, 5)), n = r.pick(a.nums('of', [2, 5, 10])), form = r.pick(a.list('form', ['times'])), pic = P.array(k, n, a.same.pick(['dot', 'star', 'flower']));
    if (k === n && form !== 'times') return null;
    if (form === 'count') return {ask:'How many altogether?', pic, answer:k * n, help:`There are ${k} rows with ${n} in each.`};
    if (form === 'both') return {ask:'Turn it round. It is still the same number.', sum:`${k} × ${n} = ${n} × _`, say:`${k} times ${n} is the same as ${n} times what?`, pic, answer:k, help:'Count the rows. Then count how many are in one row.'};
    return {ask:'', sum:`${k} × ${n} = _`, pic, answer:k * n, help:`${k} rows of ${n}.`};
  };
  kinds.share = (r, a) => {
    const by = r.pick(a.nums('by', [2])), n = r.int(...a.range('each', 1, 5)), t = by * n, of = thing(r, a), look = t > 20 ? null : P.things(t, {of, look:'rows'});
    if (a.has('group')) return {ask:`Put ${t} ${NAMES[of]} into groups of ${by}. How many groups?`, pic:look, answer:n, help:`Take ${by} at a time until none are left.`, ...(a.has('sign') ? {sum:`${t} ÷ ${by} = _`} : {})};
    return {ask:`Share ${t} ${NAMES[of]} between ${by}. How many each?`, pic:look, answer:n, help:'Give one to each. Then give another, until none are left.', ...(a.has('sign') ? {sum:`${t} ÷ ${by} = _`} : {}), ...(a.has('pick') ? {how:'pick', ...numberOptions(r, n, [n + 1, n - 1, t], 3, {min:1})} : {}),
      say:`Share ${t} ${NAMES[of]} between ${by}. How many each?`};
  };
  kinds.table = (r, a) => {
    const t = r.pick(a.nums('t', [2, 5, 10])), n = r.int(...a.range('n', a.has('easy') ? 1 : 2, 12)), form = r.pick(a.list('form', ['mul'])), p = t * n;
    if (form === 'mul') { const flip = !a.has('same') && r.chance(.4); return {ask:'', sum:flip ? `${n} × ${t} = _` : `${t} × ${n} = _`, answer:p, help:timesHelp(t, n)}; }
    if (form === 'div') return {ask:'', sum:`${p} ÷ ${t} = _`, answer:n, help:`How many ${t}s make ${p}?`, helpSay:`What times ${t} makes ${p}?`};
    if (form === 'other') return {ask:'', sum:`${p} ÷ ${n} = _`, answer:t, help:`What times ${n} makes ${p}?`};
    return {ask:'', sum:r.pick([`_ × ${t} = ${p}`, `${t} × _ = ${p}`, `${p} = ${t} × _`]), answer:n, help:`Count up in ${t}s until you get to ${p}.`, helpSay:`Keep adding ${t} until you get to ${p}.`};
  };
  kinds.times3 = (r, a) => { // three numbers, in the easiest order
    const [x, y, z] = [r.int(2, 9), r.int(2, 9), r.int(2, a.num('max', 10))], n = [x, y, z], ten = [[0, 1], [0, 2], [1, 2]].find(([i, j]) => n[i] * n[j] === 10);
    if (x * y * z > 400 || new Set(n).size < 2) return null;
    const [i, j] = ten || (x * y <= y * z ? [0, 1] : [1, 2]);
    return {ask:'', sum:`${x} × ${y} × ${z} = _`, answer:x * y * z, help:`${ten ? 'Look for an easy pair' : 'Do two of them first'}: ${n[i]} × ${n[j]} = ${n[i] * n[j]}.`};
  };
  kinds.double = (r, a) => {
    const n = r.int(...a.range('n', 1, 10)) * a.num('by', 1), half = a.has('half') && (a.text('half') !== 'mix' || r.chance(.5));
    const pic = a.has('show') && n <= 10 ? P.twoRows(n, n) : '';
    if (half) return {ask:`What is half of ${show(2 * n)}?`, answer:n, pic, help:2 * n <= 20 ? `Share ${2 * n} between two.` : `Halve the tens, then halve the ones.`};
    return {ask:`What is double ${show(n)}?`, answer:2 * n, pic, help:n <= 10 ? `${n} and another ${n}.` : `Double the tens, then double the ones.`, ...(a.has('pick') ? {how:'pick', ...numberOptions(r, 2 * n, [2 * n - 1, 2 * n + 1, n + 1, n], 3)} : {})};
  };
  kinds.odd = (r, a) => {
    const [low, high] = a.range('in', 1, 20), even = r.chance(.5), pick = e => { let n; do n = r.int(low, high); while (n % 2 === (e ? 1 : 0)); return n; };
    if (a.has('show')) { const n = r.int(low, high); return {ask:`Is ${n} odd or even?`, pic:P.inPairs(n), options:['odd', 'even'], right:n % 2 ? 0 : 1, row:true, help:'Can each one have a partner?'}; }
    const right = pick(even), wrong = list(3, () => pick(!even));
    if (new Set(wrong).size < 3) return null;
    return {ask:`Which number is ${even ? 'even' : 'odd'}?`, ...textOptions(r, show(right), wrong.map(show)), help:high > 10 ? 'Look at the last digit. Even numbers end in 0, 2, 4, 6 or 8.' : 'Try to make pairs. An odd number has one left over.'};
  };
  kinds.derive = (r, a) => { // 6 × 4 = 24, so 6 × 40 = ?
    const x = r.int(2, 9), y = r.int(3, 9), z = x * y, by = r.pick(a.nums('by', [10])), form = r.pick(a.list('form', ['mul']));
    if (form === 'given') return {ask:`${x} × ${y} = ${z}. So what is ${x} × ${show(y * by)}?`, answer:z * by, help:`${show(y * by)} is ${by} times as big as ${y}.`, helpSay:`Make the answer ${by} times bigger too.`};
    if (form === 'both') return {ask:'', sum:`${x * 10} × ${y * 10} = _`, answer:z * 100, help:`${x} × ${y} = ${z}. Then × 10, and × 10 again.`};
    if (form === 'div') return {ask:'', sum:`${show(z * by)} ÷ ${x} = _`, answer:y * by, help:`${z} ÷ ${x} = ${y}. Make that ${by} times bigger.`};
    return {ask:'', sum:r.chance(.5) ? `${x} × ${show(y * by)} = _` : `${show(y * by)} × ${x} = _`, answer:z * by, help:`Start with ${x} × ${y}. Then make it ${by} times bigger.`};
  };
  kinds.split = (r, a) => { // 7 × 13 = 7 × 10 + 7 × ?
    const x = r.int(3, 9), y = r.int(...a.range('n', 12, 19)), t = Math.floor(y / 10) * 10, o = y - t;
    if (!o) return null;
    return r.chance(.5) ? {ask:'Split it into two easier parts.', sum:`${x} × ${y} = ${x} × ${t} + ${x} × _`, answer:o, help:`${y} is ${t} and what?`} : {ask:'Split it into two easier parts.', sum:`${x} × ${y} = ${x * t} + _`, answer:x * o, help:`${x} × ${t} = ${x * t}. What is ${x} × ${o}?`};
  };
  kinds.multiply = (r, a) => { // done in the head, or on paper
    const x = r.int(...a.range('a', 12, 49)), y = r.int(...a.range('b', 2, 9)), z = x * y;
    if (x % 10 === 0 || z > a.num('max', 1e9)) return null;
    if (y < 10) { const parts = [...String(x)].map((d, i, all) => +d * 10 ** (all.length - 1 - i)).filter(Boolean); return {ask:a.has('paper') ? 'Work it out on paper.' : '', sum:`${show(x)} × ${y} = _`, answer:z, help:parts.map(p => `${show(p)} × ${y} = ${show(p * y)}`).join('. ') + '. Add them.', helpSay:'Split the big number into parts. Times each part, then add.'}; }
    return {ask:'Work it out on paper.', sum:`${show(x)} × ${y} = _`, answer:z, help:`${show(x)} × ${y - y % 10} = ${show(x * (y - y % 10))}. Then add ${show(x)} × ${y % 10}.`, helpSay:'Times by the ones, then by the tens. Then add.'};
  };
  kinds.divide = (r, a) => {
    const by = r.pick(a.nums('by', [2, 3, 4, 5])), q = r.int(...a.range('q', 11, 30)), left = a.has('left') ? r.int(1, by - 1) : 0, n = by * q + left;
    if (n > a.num('max', 1e9)) return null;
    const lead = Math.floor(q / 10) * 10, help = lead && q % 10 ? `${show(by * lead)} ÷ ${by} = ${show(lead)}. That leaves ${show(n - by * lead)}.` : `How many ${by}s are in ${show(n)}?`;
    return left ? {ask:a.has('paper') ? 'Work it out on paper. What is left over?' : 'What is left over?', sum:`${show(n)} ÷ ${by} = _ r _`, say:`What is ${show(n)} ÷ ${by}, and what is left over?`, answer:[q, left], help, helpSay:'Split the big number into easier parts.'} : {ask:a.has('paper') ? 'Work it out on paper.' : '', sum:`${show(n)} ÷ ${by} = _`, answer:q, help, helpSay:'Split the big number into easier parts.'};
  };
  kinds.shift = (r, a) => { // times and divide by 10, 100 and 1,000
    const by = r.pick(a.nums('by', [10, 100])), places = a.num('places', 0), n = r.int(...a.range('n', 2, 99)) / 10 ** r.int(a.num('least', 0), places), down = r.pick(a.list('op', ['x', '÷'])) === '÷', z = tidy(down ? n / by : n * by);
    if (n === 0 || String(z).split('.')[1]?.length > a.num('deep', places) || down && !places && z % 1 && !a.has('deep')) return null;
    const move = String(by).length - 1;
    return {ask:'', sum:r.chance(a.has('gap') ? .4 : 0) ? `${show(n)} ${down ? '÷' : '×'} _ = ${show(z)}` : `${show(n)} ${down ? '÷' : '×'} ${show(by)} = _`, answer:null, z, by, point:places > 0 || a.has('deep'),
      help:`Each digit moves ${move === 1 ? 'one place' : words(move) + ' places'} to the ${down ? 'right' : 'left'}.`};
  };
  { const base = kinds.shift; kinds.shift = (r, a) => { const q = base(r, a); if (!q) return null; q.answer = /[×÷] _/.test(q.sum) ? q.by : q.z; delete q.z; delete q.by; return q; }; }
  const factorsOf = n => list(n, i => i + 1).filter(d => n % d === 0);
  kinds.factor = (r, a) => {
    const form = r.pick(a.list('ask', ['pick', 'pair'])), n = r.int(...a.range('n', 12, 60)), f = factorsOf(n);
    if (f.length < 4) return null;
    if (form === 'count') return {ask:`How many factors does ${n} have?`, answer:f.length, help:`Find them in pairs. Start with 1 × ${n}.`, why:`They are ${f.slice(0, -1).join(', ')} and ${n}.`};
    if (form === 'common') { const m = r.int(...a.range('n', 12, 60)), g = gcd(n, m); if (m === n || g < 3 || g === Math.min(n, m) && r.chance(.8)) return null; return {ask:`What is the biggest number that divides exactly into both ${n} and ${m}?`, answer:g, help:`Start with the factors of ${Math.min(n, m)}.`, why:`${g} is the highest common factor of ${n} and ${m}.`}; }
    const d = r.pick(f.slice(1, -1));
    if (form === 'pair') return {ask:'', sum:`${n} = ${d} × _`, answer:n / d, help:`What times ${d} makes ${n}?`};
    return {ask:`Which one is a factor of ${n}?`, ...numberOptions(r, d, r.shuffle(list(30, i => i + 2).filter(x => n % x && Math.abs(x - d) < 9)).slice(0, 3), 4, {min:2}), help:`A factor divides exactly into ${n}, with nothing left over.`};
  };
  kinds.multiple = (r, a) => {
    const t = r.pick(a.nums('t', [3, 4, 6, 7, 8, 9]));
    if (a.has('common')) { const s = r.pick(a.nums('t', [3, 4, 6, 7, 8, 9])), m = lcm(s, t); if (s === t || m === s || m === t || m > a.num('max', 60)) return null; const [x, y] = [Math.min(s, t), Math.max(s, t)]; return {ask:`What is the smallest number that is in both the ${x} and ${y} times tables?`, answer:m, help:`Say the ${y} times table. Stop at the first one that is in the ${x} times table too.`, why:`${m} is the lowest common multiple of ${x} and ${y}.`}; }
    const right = t * r.int(3, 12);
    return {ask:`Which one is a multiple of ${t}?`, ...numberOptions(r, right, list(8, () => r.int(t * 2, t * 12)).filter(x => x % t), 4), help:`Multiples of ${t} are the numbers in the ${t} times table.`, check:o => o.filter(x => +x.replace(/,/g, '') % t === 0).length === 1};
  };
  const prime = n => n > 1 && factorsOf(n).length === 2;
  kinds.prime = (r, a) => {
    const [low, high] = a.range('n', 2, 50), all = list(high - low + 1, i => low + i), p = all.filter(prime), c = all.filter(n => n > 3 && !prime(n) && n % 2);
    if (r.pick(a.list('ask', ['prime', 'not'])) === 'prime') { const right = r.pick(p); const wrong = r.some([...c, ...all.filter(n => n > 3 && n % 2 === 0)], 3); return {ask:'Which one is a prime number?', ...numberOptions(r, right, wrong, 4, {gap:1000}), help:'A prime number has just two factors: 1 and itself.', why:`Nothing divides into ${right} except 1 and ${right}.`, check:o => o.filter(x => prime(+x)).length === 1}; }
    const right = r.pick(c.length ? c : all.filter(n => n > 3 && !prime(n))), d = factorsOf(right)[1];
    return {ask:'Which one is not a prime number?', ...numberOptions(r, right, r.some(p, 3), 4, {gap:1000}), help:'Try dividing each one by 2, 3, 5 and 7.', why:`${right} = ${d} × ${right / d}.`, check:o => o.filter(x => !prime(+x)).length === 1};
  };
  kinds.primefactors = (r, a) => {
    const n = r.int(...a.range('n', 12, 60)), f = []; let m = n;
    for (let d = 2; m > 1; d++) while (m % d === 0) { f.push(d); m /= d; }
    if (f.length !== 3) return null;
    const at = r.int(0, 2);
    return {ask:'Finish it with a prime number.', sum:`${n} = ${f.map((p, i) => i === at ? '_' : p).join(' × ')}`, answer:f[at], help:`Times the two you can see: ${f.filter((_, i) => i !== at).join(' × ')}. Then divide ${n} by that.`};
  };
  kinds.power = (r, a) => {
    const form = r.pick(a.list('ask', ['square'])), n = r.int(...a.range('n', 2, 12));
    if (form === 'cube') { const c = r.int(2, 5); return {ask:'', sum:`${c}³ = _`, answer:c ** 3, help:`${c} × ${c} × ${c}.`}; }
    if (form === 'root') return {ask:'', sum:`_² = ${n * n}`, say:`What number squared makes ${n * n}?`, answer:n, help:`What times itself makes ${n * n}?`};
    if (form === 'pick') { const wrong = list(5, () => r.int(5, 140)).filter(x => !Number.isInteger(Math.sqrt(x))); return {ask:'Which one is a square number?', ...numberOptions(r, n * n, [n * 2, ...wrong].filter(x => !Number.isInteger(Math.sqrt(x))), 4, {gap:1000}), help:'A square number is a number times itself.', why:`${n} × ${n} = ${n * n}.`, check:o => o.filter(x => Number.isInteger(Math.sqrt(+x))).length === 1}; }
    if (form === 'sum') { const m = r.int(2, 9); return {ask:'', sum:r.chance(.5) || m === n ? `${n}² + ${m} = _` : `${Math.max(n, m)}² − ${Math.min(n, m)}² = _`, answer:0, power:[n, m], help:'Work out the square numbers first.'}; }
    return {ask:'', sum:`${n}² = _`, answer:n * n, help:`${n} × ${n}.`};
  };
  { const base = kinds.power; kinds.power = (r, a) => { const q = base(r, a); if (q?.power) { const [n, m] = q.power; q.answer = q.sum.includes('+') ? n * n + m : Math.max(n, m) ** 2 - Math.min(n, m) ** 2; delete q.power; } return q; }; }
  kinds.bidmas = (r, a) => { // which part to do first
    const x = r.int(2, 9), y = r.int(2, 9), z = r.int(2, 9), t = r.int(2, 9), hard = a.has('hard');
    const all = [[`${x} + ${y} × ${z}`, x + y * z, `Times first: ${y} × ${z}.`], [`${x * 10} − ${y} × ${z}`, x * 10 - y * z, `Times first: ${y} × ${z}.`], [`(${x} + ${y}) × ${z}`, (x + y) * z, `Brackets first: ${x} + ${y}.`], [`${x} + ${y * z} ÷ ${z}`, x + y, `Divide first: ${y * z} ÷ ${z}.`], [`${x} × ${y} + ${z} × ${t}`, x * y + z * t, 'Do both times first. Then add.'],
      ...(hard ? [[`${x * 10} ÷ (${y} + ${10 - y})`, x, `Brackets first: ${y} + ${10 - y}.`], [`${x} + ${y}² − ${z}`, x + y * y - z, `The square first: ${y} × ${y}.`], [`(${x + y} − ${y})² + ${z}`, x * x + z, `Brackets first: ${x + y} − ${y}.`], [`${t} × (${x + 5} − ${x}) + ${z}`, t * 5 + z, `Brackets first, then times.`]] : [])];
    const [sum, answer, help] = r.pick(all);
    return answer < 0 ? null : {ask:'', sum:sum + ' = _', answer, help};
  };
  kinds.brackets = (r) => { // where do the brackets go?
    const x = r.int(2, 9), y = r.int(2, 9), z = r.int(2, 6), one = x + y * z, two = (x + y) * z;
    if (one === two) return null;
    const wantTwo = r.chance(.6), want = wantTwo ? two : one, p = `(${x} + ${y}) × ${z}`, q = `${x} + (${y} × ${z})`;
    return {ask:`Which one makes ${want}?`, options:[p, q], right:wantTwo ? 0 : 1, help:'Do the part in brackets first.'};
  };
  kinds.pairs = (r, a) => {
    const x = r.int(2, 4), y = r.int(...a.range('n', 2, 5)), c = ['red', 'blue', 'green', 'yellow', 'purple', 'sky'], [p, q] = a.same.pick([['hats', 'coats'], ['fillings', 'kinds of bread'], ['T-shirts', 'pairs of shorts'], ['bowls', 'spoons']]);
    return {ask:`There are ${x} ${p} and ${y} ${q}. How many different ways can you pick one of each?`, pic:y < 6 ? P.pairs(c.slice(0, x), c.slice(0, y)) : '', answer:x * y, help:`Each of the ${x} can go with any of the ${y}.`};
  };
  kinds.scale = (r, a) => { // so many times as many
    const k = r.pick(a.nums('by', [2, 3, 4, 5])), n = r.int(...a.range('n', 3, 12)), [t, u] = a.same.pick([['A tree is {n} m tall. A tower is {k} times as tall. How tall is the tower?', 'm'], ['A small jug holds {n} cups. A big jug holds {k} times as much. How many cups does the big jug hold?', ''], ['A puppy weighs {n} kg. Its mother weighs {k} times as much. How heavy is its mother?', 'kg'], ['Sam runs {n} km. Zara runs {k} times as far. How far does Zara run?', 'km']]);
    return {ask:t.replace('{n}', n).replace('{k}', k), sum:u ? '_ ' + u : null, answer:n * k, help:`${k} times as much means ${n} × ${k}.`, helpSay:'Times as much means multiply.'};
  };
  kinds.machine = (r, a) => {
    const top = a.num('max', 50), two = a.has('two'), ops = a.list('op', ['+', '-', 'x']), n = r.int(2, a.num('in', 12)), steps = [];
    let v = n;
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const op = r.pick(ops), k = op === 'x' || op === '÷' ? r.pick(a.nums('t', [2, 3, 4, 5, 10])) : r.int(1, Math.min(20, top / 3));
      if (op === '÷' && v % k) return null;
      v = op === '+' ? v + k : op === '-' ? v - k : op === 'x' ? v * k : v / k;
      if (v < 0 || v > top) return null;
      steps.push([op, k]);
    }
    if (two && 'x÷'.includes(steps[0][0]) === 'x÷'.includes(steps[1][0])) return null;
    const names = steps.map(([o, k]) => ({'+':'+', '-':'−', x:'×', '÷':'÷'}[o]) + ' ' + k);
    if (a.has('back')) return {ask:'A number went in. What was it?', pic:P.machine('?', names, v), answer:n, help:'Work backwards, and undo each step.'};
    return {ask:'What comes out of the machine?', pic:P.machine(n, names, '?'), answer:v, help:`First do ${n} ${names[0]}.`, helpSay:two ? 'Do one step at a time.' : 'Do what the machine says.'};
  };

  // ---------- Written methods, one digit at a time ----------
  // Each gives a grid of digits and the steps to fill it in. cards.js shows them.

  const digitsOf = n => [...String(n)].map(Number);
  function layout(w) {
    const cells = [], lines = [], steps = [];
    return {w, cells, lines, steps, put:(x, y, t, cls) => cells.push({x, y, t:String(t), cls}), line:(y, from = 0, to = w) => lines.push({y, from, to}),
      number(n, y, right = w - 1) { [...String(n)].reverse().forEach((d, i) => this.put(right - i, y, d)); }};
  }
  const COLUMN = ['Ones', 'Tens', 'Hundreds', 'Thousands', 'Ten thousands', 'Hundred thousands', 'Millions'];
  function writtenAdd(nums) {
    const total = nums.reduce((x, y) => x + y, 0), w = String(total).length + 1, g = layout(w), low = nums.length + 1;
    nums.forEach((n, i) => g.number(n, i + 1));
    g.put(0, nums.length, '+', 'sign'); g.line(low); g.line(low + 1);
    let carry = 0;
    const size = Math.max(...nums.map(n => String(n).length));
    for (let i = 0; i < size; i++) {
      const parts = nums.map(n => String(n).length > i ? digitsOf(n).reverse()[i] : null).filter(d => d != null), sum = parts.reduce((x, y) => x + y, 0) + carry, d = sum % 10, was = carry;
      carry = Math.floor(sum / 10);
      const line = parts.join(' + ') + (was ? ` + ${was}` : '');
      const then = carry ? i === size - 1 ? [{x:w - 2 - i, y:low, t:carry, cls:'done'}] : [{x:w - 2 - i, y:0, t:carry, cls:'small'}] : [];
      g.steps.push({x:w - 1 - i, y:low, d, tip:`${COLUMN[i]}: ${line}`, help:sum > 9 ? `${line} = ${sum}. Write ${d}${i === size - 1 ? ' here' : ` and carry ${carry}`}.` : parts.length === 1 && !was ? `Bring the ${d} down.` : `${line} = ${sum}.`, then});
    }
    return {...pack(g, low + 1), sum:nums.map(show).join(' + ') + ' = _', answer:total};
  }
  function writtenTake(a, b) {
    const w = String(a).length + 1, g = layout(w), top = digitsOf(a).reverse(), bottom = digitsOf(b).reverse();
    g.number(a, 1); g.number(b, 2); g.put(0, 2, '−', 'sign'); g.line(3); g.line(4);
    for (let i = 0; i < top.length; i++) {
      const before = [], under = bottom[i] ?? 0;
      let lead = '';
      if (top[i] < under) {
        let j = i + 1; while (top[j] === 0) j++;
        const small = top[i];
        for (let k = j; k > i; k--) { top[k] -= 1; before.push({x:w - 1 - k, y:0, t:top[k], cls:'small', cross:[w - 1 - k, 1]}); if (k - 1 > i) { top[k - 1] += 10; } }
        for (let k = i + 1; k < j; k++) { const c = before.find(z => z.x === w - 1 - k); c.t = top[k]; }
        top[i] += 10;
        before.push({x:w - 1 - i, y:0, t:top[i], cls:'small', cross:[w - 1 - i, 1]});
        lead = `${small} is less than ${under}, so swap a ${PLACE[i + 1]} for ten ${PLACE[i]}s. `;
      }
      const d = top[i] - under;
      if (i === top.length - 1 && d === 0) break;
      if (d === 0 && i > String(a - b).length - 1) continue;
      g.steps.push({x:w - 1 - i, y:3, d, tip:`${COLUMN[i]}: ${lead}${top[i]}${bottom[i] == null ? '. Nothing to take' : ` − ${under}`}`, help:bottom[i] == null ? `Bring the ${d} down.` : `${top[i]} − ${under} = ${d}.`, before, then:[]});
    }
    return {...pack(g, 4), sum:`${show(a)} − ${show(b)} = _`, answer:a - b};
  }
  function timesRow(g, x, by, y, shift, w, name) { // one row of a multiplication
    let carry = 0;
    const d = digitsOf(x).reverse();
    d.forEach((v, i) => {
      const was = carry, p = v * by + carry, last = i === d.length - 1;
      carry = Math.floor(p / 10);
      const line = `${by} × ${v}` + (was ? ` + ${was}` : '');
      g.steps.push({x:w - 1 - i - shift, y, d:p % 10, tip:`${name}${line}`, help:p > 9 ? `${line} = ${p}. Write ${p % 10}${last ? '' : ` and carry ${carry}`}.` : `${line} = ${p}.`, clear:i === 0,
        then:carry ? [last ? {x:w - 2 - i - shift, y, t:carry, cls:'done'} : {x:w - 2 - i, y:0, t:carry, cls:'small carry'}] : [], wipe:!!was});
    });
  }
  function writtenTimes(x, by) {
    const z = x * by;
    if (by < 10) {
      const w = Math.max(String(z).length, String(x).length) + 1, g = layout(w);
      g.number(x, 1); g.number(by, 2); g.put(0, 2, '×', 'sign'); g.line(3); g.line(4);
      timesRow(g, x, by, 3, 0, w, '');
      return {...pack(g, 4), sum:`${show(x)} × ${by} = _`, answer:z};
    }
    const w = String(z).length + 1, g = layout(w), ones = by % 10, tens = Math.floor(by / 10), p = x * ones, q = x * tens * 10;
    g.number(x, 1); g.number(by, 2); g.put(0, 2, '×', 'sign'); g.line(3); g.line(5); g.line(6);
    timesRow(g, x, ones, 3, 0, w, `First × ${ones}. `);
    g.steps.push({x:w - 1, y:4, d:0, tip:`Now × ${tens * 10}. What goes in the ones place first?`, help:'We are multiplying by tens, so put a 0 in the ones place.', then:[], clear:true});
    timesRow(g, x, tens, 4, 1, w, `Now × ${tens} tens. `);
    let carry = 0;
    for (let i = 0; i < String(z).length; i++) {
      const u = digitsOf(p).reverse()[i], v = digitsOf(q).reverse()[i], parts = [u, v].filter(t => t != null), sum = parts.reduce((m, n) => m + n, 0) + carry, was = carry;
      carry = Math.floor(sum / 10);
      const line = parts.join(' + ') + (was ? (parts.length ? ' + ' : '') + was : '');
      g.steps.push({x:w - 1 - i, y:5, d:sum % 10, tip:(i ? '' : 'Add the two rows. ') + `${COLUMN[i]}: ${line}`, help:sum > 9 ? `${line} = ${sum}. Write ${sum % 10} and carry ${carry}.` : parts.length + !!was < 2 ? `Bring the ${sum} down.` : `${line} = ${sum}.`, then:carry ? [{x:w - 2 - i, y:0, t:carry, cls:'small carry'}] : [], wipe:!!was, clear:i === 0});
    }
    return {...pack(g, 6), sum:`${show(x)} × ${by} = _`, answer:z};
  }
  function writtenDivide(n, by) { // short division
    const d = digitsOf(n), start = String(by).length, w = d.length + start + (n % by ? 2 : 0), g = layout(w), at = i => start + i;
    g.cells.push({x:0, y:1, t:String(by), cls:'by', wide:start}); g.number(n, 1, at(d.length - 1));
    let rest = 0, begun = false;
    d.forEach((v, i) => {
      const now = rest * 10 + v, q = Math.floor(now / by);
      if (!begun && !q && i < d.length - 1) { rest = now; return; }
      begun = true; rest = now % by;
      const last = i === d.length - 1;
      g.steps.push({x:at(i), y:0, d:q, tip:`How many ${by}s are in ${now}?`, help:q ? `${q} × ${by} = ${q * by}${rest ? `, with ${rest} left over` : ''}.` : `${now} is less than ${by}, so write 0.`, then:rest && !last ? [{x:at(i + 1), y:1, t:rest, cls:'small before'}] : rest && last ? [{x:at(i + 1), y:0, t:'r', cls:'done'}] : []});
    });
    if (rest) [...String(rest)].forEach((c, i) => g.steps.push({x:at(d.length + 1 + i), y:0, d:+c, tip:'What is left over at the end?', help:`${rest} is left over.`, then:[]}));
    if (rest > 9) g.w += 1;
    return {...pack(g, 2), bus:{x:start, y:1, to:start + d.length}, sum:`${show(n)} ÷ ${by} = _${rest ? ' r _' : ''}`, answer:rest ? [Math.floor(n / by), rest] : Math.floor(n / by)};
  }
  function writtenLong(n, by) { // long division
    const d = digitsOf(n), start = String(by).length, g = layout(d.length + start + (n % by ? 2 : 0)), at = i => start + i;
    g.cells.push({x:0, y:1, t:String(by), cls:'by', wide:start}); g.number(n, 1, at(d.length - 1));
    let rest = 0, begun = false, y = 2;
    d.forEach((v, i) => {
      const now = rest * 10 + v, q = Math.floor(now / by), last = i === d.length - 1;
      if (!begun && !q && !last) { rest = now; return; }
      const then = [];
      if (begun) { /* the digit brought down is already showing */ }
      begun = true; rest = now - q * by;
      if (q) {
        [...String(q * by)].reverse().forEach((c, k) => then.push({x:at(i - k), y, t:c, cls:'done'}));
        then.push({x:at(i) - String(q * by).length, y, t:'−', cls:'sign'}, {line:y + 1, from:at(i) - String(q * by).length + 1, to:at(i) + 1});
        y += 1;
        [...String(rest)].reverse().forEach((c, k) => then.push({x:at(i - k), y, t:c, cls:'done'}));
        if (!last) { if (rest === 0) then.pop(); then.push({x:at(i + 1), y, t:d[i + 1], cls:'done'}); }
        y += 1;
      } else if (!last) then.push({x:at(i + 1), y:y - 1, t:d[i + 1], cls:'done'});
      if (last && rest) then.push({x:at(i + 1), y:0, t:'r', cls:'done'});
      g.steps.push({x:at(i), y:0, d:q, tip:`How many ${by}s are in ${now}?`, help:q ? `${q} × ${by} = ${q * by}, and ${q + 1} × ${by} = ${(q + 1) * by} is too big.` : `${now} is less than ${by}, so write 0.`, then});
    });
    if (rest) [...String(rest)].forEach((c, i) => g.steps.push({x:at(d.length + 1 + i), y:0, d:+c, tip:'What is left over at the end?', help:`${rest} is left over.`, then:[]}));
    if (rest > 9) g.w += 1;
    return {...pack(g, y), bus:{x:start, y:1, to:start + d.length}, table:list(9, i => (i + 1) * by), sum:`${show(n)} ÷ ${by} = _${rest ? ' r _' : ''}`, answer:rest ? [Math.floor(n / by), rest] : Math.floor(n / by)};
  }
  const pack = (g, h) => ({how:'column', grid:{w:g.w, h, cells:g.cells, lines:g.lines, steps:g.steps}});
  // Numbers that suit each method. "cross" is how many times something is carried or swapped.
  function writtenNumbers(r, a) {
    const op = r.pick(a.list('op', ['+'])), n = a.num('digits', 3), big = d => r.int(10 ** (d - 1), 10 ** d - 1);
    if (op === '+') { const x = big(n), y = big(a.num('second', n)), z = a.has('three') ? big(a.num('second', n)) : 0; return wantCross(a, carries(x, y)) && x + y + z < a.num('max', Infinity) ? {op, x, y, z} : null; }
    if (op === '-') { const x = big(n), y = big(a.num('second', n)); return x > y && x - y > 9 && wantCross(a, swaps(x, y)) && (!a.has('zeros') || String(x).slice(1).includes('0')) ? {op, x, y} : null; }
    if (op === 'x') { const x = big(n), y = a.has('by') ? r.pick(a.nums('by')) : a.has('two') ? r.int(12, 98) : r.int(3, 9); const c = digitsOf(x).filter(d => d * (y % 10) > 9).length; return y % 10 && x % 10 && (!a.has('cross') || (a.text('cross') === 'no' ? c === 0 : c > 0)) && x * y < a.num('max', Infinity) ? {op, x, y} : null; }
    const y = a.has('by') ? r.pick(a.nums('by')) : r.int(3, 9), x = big(n), left = x % y;
    return (a.has('left') ? left > 0 : left === 0) && x / y >= 10 && (a.has('left') || !a.has('cross') || (a.text('cross') === 'no' ? digitsOf(x).every(d => d % y === 0) : digitsOf(x).some(d => d % y))) ? {op, x, y} : null;
  }
  kinds.written = (r, a) => { // step by step, in columns
    const s = writtenNumbers(r, a);
    if (!s) return null;
    const {op, x, y, z} = s, q = op === '+' ? writtenAdd(z ? [x, y, z] : [x, y]) : op === '-' ? writtenTake(x, y) : op === 'x' ? writtenTimes(x, y) : a.has('long') ? writtenLong(x, y) : writtenDivide(x, y);
    const pic = op === '÷' ? P.shortDivision(y, x) : P.column({'+':'+', '-':'−', x:'×'}[op], z ? [x, y, z] : [x, y]);
    return {...q, ask:'', pic, say:q.sum.replace(/ = _( r _)?$/, ' = _'), help:q.grid.steps[0].help, helpSay:'Work in one column at a time.'};
  };
  kinds.paper = (r, a) => { // the same sums, worked out on paper
    const s = writtenNumbers(r, a);
    if (!s) return null;
    const {op, x, y, z} = s, sign = {'+':'+', '-':'−', x:'×', '÷':'÷'}[op], left = x % y;
    const sum = op === '÷' ? `${show(x)} ÷ ${show(y)} = _${left ? ' r _' : ''}` : z ? `${show(x)} + ${show(y)} + ${show(z)} = _` : `${show(x)} ${sign} ${show(y)} = _`;
    const answer = op === '+' ? x + y + z || x + y : op === '-' ? x - y : op === 'x' ? x * y : left ? [Math.floor(x / y), left] : x / y;
    const h = op === '+' ? writtenAdd(z ? [x, y, z] : [x, y]) : op === '-' ? writtenTake(x, y) : op === 'x' ? writtenTimes(x, y) : writtenDivide(x, y);
    return {ask:'Work it out on paper.', sum, say:sum.replace(/ = _ r _$/, ' = _'), answer:op === '+' ? x + y + (z || 0) : answer, help:`Start with this: ${h.grid.steps[0].tip}.`.replace('?.', '?'), helpSay:'Set it out in columns. Work in one column at a time.'};
  };
  kinds.mistake = (r, a) => { // something has gone wrong: what?
    const about = r.pick(a.list('about', ['carry'])), name = a.same.pick(['Sam', 'Mia', 'Leo', 'Priya', 'Omar', 'Ella']);
    const say = {carry:'forgot the carried ten', swap:'took the smaller digit from the bigger one', line:'did not line up the columns', plus:'added instead of taking away', zero:'forgot the 0 when multiplying by tens', times:'forgot to add the carried number', fact:'got a times table fact wrong'};
    const done = (sign, rows, wrong, why, options) => { const right = say[why]; return {ask:`What did ${name} do wrong?`, pic:P.column(sign, rows, {answer:wrong, wrong:true}), ...textOptions(r, right[0].toUpperCase() + right.slice(1), options.map(k => say[k][0].toUpperCase() + say[k].slice(1)), 3), help:'Work it out yourself first. Then compare each column.', mistake:[sign, rows, wrong]}; };
    const d = a.num('digits', 2), big = n => r.int(10 ** (n - 1), 10 ** n - 1);
    if (about === 'carry') { const x = big(d), y = big(d); if (x % 10 + y % 10 < 10 || Math.floor(x / 10) % 10 + Math.floor(y / 10) % 10 > 8) return null; return done('+', [x, y], x + y - 10, 'carry', ['line', 'plus']); }
    if (about === 'swap') { const x = big(d), y = big(d); if (x <= y || x % 10 >= y % 10) return null; const wrong = +digitsOf(x).map((v, i) => Math.abs(v - digitsOf(y)[i])).join(''); return wrong === x - y ? null : done('−', [x, y], wrong, 'swap', ['plus', 'line']); }
    if (about === 'line') { const x = big(d), y = r.int(2, 9); return Math.floor(x / 10) % 10 + y > 9 ? null : done('+', [x, y], x + y * 10, 'line', ['carry', 'plus']); }
    if (about === 'zero') { const x = r.int(12, 49), y = r.int(12, 39); if (y % 10 < 2 || x % 10 === 0) return null; return done('×', [x, y], x * (y % 10) + x * Math.floor(y / 10), 'zero', ['line', 'fact']); }
    const x = big(d), y = r.int(3, 9), wrong = +digitsOf(x).map(v => v * y).map((v, i) => i ? v % 10 : v).join('');
    return wrong === x * y || digitsOf(x).slice(1).every(v => v * y < 10) || digitsOf(x).includes(0) ? null : done('×', [x, y], wrong, 'times', ['zero', 'line']);
  };

  // ---------- Puzzles ----------

  kinds.pyramid = (r, a) => {
    const [low, high] = a.range('n', 1, 9), n = a.num('base', 3), rows = [list(n, () => r.int(low, high))];
    while (rows[0].length > 1) rows.unshift(rows[0].slice(1).map((v, i) => v + rows[0][i]));
    if (rows[0][0] > a.num('max', 1e9)) return null;
    if (a.has('back')) { const shown = rows.map(row => [...row]); shown[n - 1][1] = '?'; if (n === 3) shown[1][1] = ''; return {ask:'Each brick is the two below it added together. What is the missing number?', pic:P.pyramid(shown), answer:rows[n - 1][1], help:`${rows[n - 1][0]} and what make ${rows[n - 2][0]}?`}; }
    const shown = rows.map((row, y) => y === n - 1 ? row : row.map(() => '')); shown[0][0] = '?';
    return {ask:'Each brick is the two below it added together. What goes at the top?', pic:P.pyramid(shown), answer:rows[0][0], help:`Start at the bottom: ${rows[n - 1][0]} + ${rows[n - 1][1]} = ${rows[n - 2][0]}.`};
  };
  kinds.magic = (r, a) => {
    const base = r.pick([[2, 7, 6, 9, 5, 1, 4, 3, 8], [8, 1, 6, 3, 5, 7, 4, 9, 2], [6, 1, 8, 7, 5, 3, 2, 9, 4]]), k = r.pick(a.nums('by', [1])), add = r.int(...a.range('plus', 0, 5)), m = base.map(v => v * k + add), rows = [m.slice(0, 3), m.slice(3, 6), m.slice(6)], y = r.int(0, 2), x = r.int(0, 2), whole = m[0] + m[1] + m[2];
    const shown = rows.map((row, i) => row.map((v, j) => i === y && j === x ? '?' : i !== y && j !== x && (i + j + y) % 2 && r.chance(.5) ? '' : v)), full = shown.findIndex(row => row.every(v => typeof v === 'number'));
    if (full < 0) return null;
    return {ask:'Every row, column and diagonal adds up to the same number. What is missing?', pic:P.magic(shown), answer:rows[y][x], help:`One row is full: ${shown[full].join(' + ')} = ${whole}.`};
  };
  kinds.sumdiff = (r, a) => {
    const x = r.int(...a.range('n', 1, 9)), d = r.int(1, a.num('apart', 5)), y = x + d, small = r.chance(.5);
    return {ask:`Two numbers add up to ${show(x + y)}. One is ${show(d)} more than the other. What is the ${small ? 'smaller' : 'bigger'} number?`, answer:small ? x : y, help:`Take the extra ${show(d)} away first. That leaves ${show(2 * x)} to share between them.`};
  };
  kinds.two = (r, a) => { // tap two numbers that make the target
    const [low, high] = a.range('n', 1, 9), x = r.int(low, high), y = r.int(low, high), op = a.text('op', '+'), z = op === 'x' ? x * y : x + y;
    if (x === y || a.has('to') && z !== a.num('to')) return null;
    const rest = r.some(list(high - low + 1, i => low + i).filter(v => v !== x && v !== y), a.num('from', 5) - 2), tiles = r.shuffle([x, y, ...rest]);
    let ways = 0;
    tiles.forEach((p, i) => tiles.slice(i + 1).forEach(q => { if ((op === 'x' ? p * q : p + q) === z) ways++; }));
    if (ways !== 1) return null;
    return {how:'two', ask:`Tap two numbers that ${op === 'x' ? 'multiply to make' : 'add up to'} ${show(z)}.`, tiles:tiles.map(show), answer:[x, y].map(show), make:[op, z], help:`Try the biggest one. What does it need to make ${show(z)}?`};
  };
  kinds.clues = (r, a) => { // I am thinking of a number
    const [low, high] = a.range('in', 1, 50), n = r.int(low, high), all = list(high - low + 1, i => low + i), t = Math.floor(n / 10) * 10;
    const sumOf = v => digitsOf(v).reduce((x, y) => x + y, 0);
    const pool = r.shuffle([[n % 2 ? 'It is odd.' : 'It is even.', v => v % 2 === n % 2], ...(high > 12 ? [[`Its digits add up to ${sumOf(n)}.`, v => sumOf(v) === sumOf(n)]] : []), ...[3, 4, 5, 10].filter(d => n % d === 0 && a.nums('t', [5, 10]).includes(d)).map(d => [`It is in the ${d} times table.`, v => v % d === 0]),
      [`It is less than ${n + r.int(1, 4)}.`, null], [`It is more than ${Math.max(0, n - r.int(1, 4))}.`, null]].map(([t, f]) => [t, f || (v => t.includes('less') ? v < +t.match(/\d+/)[0] : v > +t.match(/\d+/)[0])]));
    const clues = high > 20 ? [[`It is between ${t || 1} and ${t + 10}.`, v => v > (t || 1) && v < t + 10]] : [];
    let left = all.filter(v => clues.every(c => c[1](v)));
    if (!left.includes(n)) return null;
    for (const c of pool) { if (left.length === 1) break; const next = left.filter(c[1]); if (next.length < left.length) { clues.push(c); left = next; } }
    if (left.length !== 1 || clues.length > 4 || clues.length < 2) return null;
    return {ask:`I am thinking of a number. ${clues.map(c => c[0]).join(' ')} What is it?`, answer:n, help:'Write down the numbers that fit the first clue. Then cross some out.'};
  };

  // ---------- Story sums ----------

  // {a}, {b} and {c} are the numbers. The sum is on the right, and the unit after that.
  const STORIES = {
    add:['Mia has {a} shells. She finds {b} more. How many has she got now?', 'There are {a} children on a bus. {b} more get on. How many are on the bus now?', 'There are {a} red books and {b} blue books. How many books are there altogether?', 'There are {a} ducks on a pond. {b} more fly in. How many ducks are there now?',
      'Leo has {a} stickers. His friend gives him {b} more. How many has he got now?', 'Priya plants {a} seeds in one pot and {b} in another. How many seeds is that?', 'A shop sells {a} apples and {b} pears. How many pieces of fruit is that?', 'Omar runs {a} laps. Then he runs {b} more. How many laps is that altogether?'],
    take:['There are {a} birds on a wall. {b} fly away. How many are left?', 'Sam has {a} grapes. He eats {b} of them. How many are left?', 'There are {a} balloons. {b} of them pop. How many are left?', 'There are {a} pencils in a pot. Children take {b} of them. How many are still in the pot?',
      'A baker makes {a} buns. She sells {b} of them. How many are left?', 'Ruby has {a} marbles. She gives {b} to Tom. How many has she got left?', 'There are {a} cars in a car park. {b} drive off. How many are still there?'],
    more:['Zara is on page {a} of her book. Theo is on page {b}. How many pages ahead is Zara?', 'Ella has {a} cards. Noah has {b} cards. How many more has Ella got?', 'There are {a} apples and {b} pears. How many fewer pears are there?', 'A red ribbon is {a} cm long. A blue one is {b} cm long. How much longer is the red one? | cm', 'Grace scores {a} points. Kofi scores {b} points. How many more does Grace score?', 'It took Finn {a} minutes and Maya {b} minutes. How much longer did Finn take? | minutes'],
    part:['There are {a} eggs in a tray. {b} of them are brown. The rest are white. How many are white?', 'There are {a} children in a club. {b} of them are girls. How many are boys?', 'A puzzle has {a} pieces. Amy has put in {b}. How many pieces are left?', 'Ravi needs {a} stamps. He has {b}. How many more does he need?', 'There are {a} seats on a coach. {b} are taken. How many are empty?'],
    start:['Some birds were in a tree. {b} flew away and {c} were left. How many were there at first?', 'Nina had some beads. She used {b} and had {c} left. How many did she have at first?', 'Jack had some seeds. He planted {b} and had {c} left. How many did he start with?'],
    mul:['There are {a} tables. {b} children sit at each table. How many children is that?', 'There are {b} eggs in a box. How many eggs are in {a} boxes?', 'Nina reads {b} pages every day. How many pages does she read in {a} days?', 'There are {b} stickers in a pack. Jack buys {a} packs. How many stickers is that?', 'There are {a} rows of chairs. Each row has {b} chairs. How many chairs is that?', 'A ticket costs £{b}. How much do {a} tickets cost? | £', 'A plant grows {b} cm every week. How much does it grow in {a} weeks? | cm'],
    share:['{t} pencils are shared equally between {a} pots. How many go in each pot?', '{t} children get into {a} equal teams. How many are in each team?', 'Amy shares {t} grapes between {a} bowls. How many go in each bowl?', '{a} tickets cost £{t} altogether. How much is one ticket? | £', '{t} flowers are put into {a} vases, with the same number in each. How many go in each vase?'],
    group:['{t} eggs are packed into boxes of {b}. How many boxes is that?', '{t} chairs are put in rows of {b}. How many rows is that?', 'Grace needs £{t}. She saves £{b} every week. How many weeks will it take?', 'A rope is {t} m long. It is cut into pieces {b} m long. How many pieces is that?', '{t} children work in groups of {b}. How many groups is that?'],
    addtake:['Tom has {a} stickers. He gets {b} more. Then he gives away {c}. How many has he got now? | | a+b-c', 'There are {a} people on a train. {b} get on and {c} get off. How many are on the train now? | | a+b-c', 'A library has {a} books in a room. It adds {b} and lends out {c}. How many are in the room now? | | a+b-c'],
    taketwo:['A shop has {a} loaves. It sells {b} in the morning and {c} in the afternoon. How many are left? | | a-b-c', 'Idris has {a} beads. He uses {b} for one string and {c} for another. How many are left? | | a-b-c', 'A theatre has {a} seats. {b} are taken upstairs and {c} downstairs. How many are empty? | | a-b-c'],
    multake:['There are {a} boxes with {b} pens in each. {c} of the pens do not work. How many do work? | | a*b-c', 'Maya fills {a} trays with {b} buns each. She drops {c} of the buns. How many are left? | | a*b-c', 'A class has {a} packs of {b} cards. {c} cards are lost. How many cards are there now? | | a*b-c'],
    muladd:['Ravi buys {a} packs of {b} stickers. He already has {c}. How many has he got now? | | a*b+c', 'There are {a} rows of {b} chairs, and {c} more chairs at the back. How many chairs is that? | | a*b+c', 'Tickets cost £{b} each. Sana buys {a} tickets and a map for £{c}. How much does she pay? | £ | a*b+c'],
    twomul:['Pens come in packs of {a}. Pencils come in packs of {b}. Lily buys {c} packs of each. How many pens and pencils is that? | | (a+b)*c', 'A child’s ticket is £{a}. An adult’s ticket is £{b}. How much do {c} of each cost? | £ | (a+b)*c', 'Noah runs {a} km in the morning and {b} km at night. He does this for {c} days. How far does he run? | km | (a+b)*c'],
    bags:['A farmer picks {a} apples. She keeps {c} and packs the rest in bags of {b}. How many bags is that? | | (a-c)/b', 'There are {a} children. {c} are away. The rest get into teams of {b}. How many teams is that? | | (a-c)/b', 'Kofi has {a} photos. He puts {c} on a wall and the rest in a book, {b} on each page. How many pages is that? | | (a-c)/b']
  };
  const nice = v => v.replace(/£(\d+)/g, (_, n) => '£' + show(+n));
  const SUMS = {'a+b':v => v.a + v.b, 'a-b':v => v.a - v.b, 'b+c':v => v.b + v.c, 'a*b':v => v.a * v.b, 't/a':v => v.t / v.a, 't/b':v => v.t / v.b, 'a+b-c':v => v.a + v.b - v.c, 'a-b-c':v => v.a - v.b - v.c,
    'a*b-c':v => v.a * v.b - v.c, 'a*b+c':v => v.a * v.b + v.c, '(a+b)*c':v => (v.a + v.b) * v.c, '(a-c)/b':v => (v.a - v.c) / v.b};
  function storyFrom(r, a, type, v, calc) {
    const set = a.same.some(STORIES[type], a.num('from', 3)), [text, unit = '', own] = r.pick(set).split('|').map(s => s.trim());
    const ask = nice(text.replace(/\{(\w)\}/g, (_, k) => show(v[k]))), sum = own || calc, answer = SUMS[sum](v);
    if (/\b1 [a-z]+s\b/.test(ask)) return null; // "1 points"
    return Number.isInteger(answer) && answer >= 0 ? {ask, sum:unit === '£' ? '£_' : unit ? '_ ' + unit : null, answer, calc:sum.replace(/[abct]/g, k => v[k])} : null;
  }
  const line = calc => calc.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').replace(/([+−×÷])/g, ' $1 ').replace(/\d+/g, n => show(+n)).trim();
  kinds.story = (r, a) => {
    const type = r.pick(a.list('type', ['add'])), top = a.num('max', 20), hint = a.text('hint', '');
    const [lo, hi] = a.range('a', 2, top), [lo2, hi2] = a.range('b', 2, top), [lo3, hi3] = a.range('c', 2, Math.max(2, Math.floor(top / 2)));
    const v = {a:r.int(lo, hi), b:a.has('t') ? r.pick(a.nums('t')) : r.int(lo2, hi2), c:r.int(lo3, hi3)};
    if (type === 'mul' || type === 'share' || type === 'group') {
      v.a = a.has('n') ? r.int(...a.range('n', 2, 12)) : r.int(2, 12); if (!a.has('t')) v.b = r.int(lo2, Math.min(hi2, 12));
      if (type === 'share') [v.a, v.b] = [v.b, v.a];
      v.t = v.a * v.b;
      if (v.a < 2 || v.b < 2 || v.t > top) return null;
      const q = storyFrom(r, a, type, v, type === 'mul' ? 'a*b' : type === 'share' ? 't/a' : 't/b');
      return q && {...q, help:type === 'mul' ? `${v.a} lots of ${v.b}. That is ${v.a} × ${v.b}.` : type === 'share' ? `Share ${v.t} into ${v.a} equal parts: ${v.t} ÷ ${v.a}.` : `How many ${v.b}s are in ${v.t}?`, helpSay:type === 'mul' ? 'There are lots of the same number. So multiply.' : 'Make equal groups. So divide.'};
    }
    if (type === 'start') { v.b = r.int(2, Math.floor(top / 2)); v.c = r.int(1, top - v.b); const q = storyFrom(r, a, type, v, 'b+c'); return q && {...q, help:`Put them back: ${v.c} + ${v.b}.`}; }
    if (/^(multake|muladd|twomul|bags)$/.test(type)) {
      v.b = a.has('t') ? r.pick(a.nums('t')) : r.int(3, 10); v.a = r.int(...a.range('n', 3, 9)); v.c = r.int(2, type === 'twomul' ? 5 : 9);
      if (type === 'bags') v.a = v.b * r.int(...a.range('n', 3, 9)) + v.c;
      const q = storyFrom(r, a, type, v);
      if (!q || q.answer > top || type === 'bags' && q.answer < 2) return null;
      return {...q, help:type === 'multake' || type === 'muladd' ? `First work out ${v.a} × ${v.b}.` : type === 'bags' ? `First take away the ${v.c}. That leaves ${show(v.a - v.c)}.` : `First add them: ${v.a} + ${v.b} = ${v.a + v.b}.`, helpSay:'There are two steps. What do you need to find first?'};
    }
    if (type === 'addtake' || type === 'taketwo') { const q = storyFrom(r, a, type, v); if (!q || q.answer < 2 || v.a + v.b > top || v.a < v.b + v.c && type === 'taketwo') return null; return {...q, help:type === 'addtake' ? `Do it in two steps. First add: ${show(v.a)} + ${show(v.b)}.` : `Do it in two steps. First take away ${show(v.b)}.`, helpSay:'There are two steps. Do one at a time.'}; }
    if (type === 'add') { const q = storyFrom(r, a, type, v, 'a+b'); if (!q || q.answer > top || !wantCross(a, carries(v.a, v.b))) return null; return {...q, help:`Put them together: ${line(q.calc)}.`}; }
    if (v.a <= v.b + (type === 'more' ? 0 : 1) || !wantCross(a, swaps(v.a, v.b))) return null;
    const q = storyFrom(r, a, type, v, 'a-b');
    return q && {...q, help:type === 'take' ? `Start with ${show(v.a)} and take away ${show(v.b)}.` : type === 'more' ? `Find the difference: ${line(q.calc)}.` : `How many more to get from ${show(v.b)} to ${show(v.a)}?`};
  };
  kinds.leftover = (r, a) => { // when the remainder matters
    const by = r.pick(a.nums('by', [4, 6, 8])), q = r.int(...a.range('q', 3, 12)), left = r.int(1, by - 1), n = by * q + left, up = r.pick(a.list('ask', ['up', 'down'])) === 'up';
    const [t, why] = a.same.pick(up ? [[`{n} children are going on a trip. Each minibus holds {by}. How many minibuses do they need?`, 'The last few still need one.'], [`{n} eggs need to be packed. A box holds {by}. How many boxes are needed for all of them?`, 'The last few still need a box.'], [`{n} people want to sit down. A bench seats {by}. How many benches do they need?`, 'The last few still need a bench.']]
      : [[`A ribbon is {n} cm long. How many pieces of {by} cm can you cut from it?`, 'The bit left over is too short.'], [`Stickers cost {by}p each. How many can you buy with {n}p?`, 'You cannot buy part of a sticker.'], [`It takes {by} wheels to make a model. You have {n} wheels. How many models can you finish?`, 'The wheels left over are not enough.']]);
    return {ask:t.replace('{n}', n).replace('{by}', by), answer:up ? q + 1 : q, help:`${n} ÷ ${by} = ${q}, with ${left} left over. ${why}`, helpSay:'Divide first. Then think about what is left over.'};
  };

  // A few quick facts one after another. The rest of the line says which facts.
  kinds.drill = (r, a) => {
    const line = a.line.replace(/^drill\s+/, ''), [count, ...rest] = line.split(/\s+/), n = +count, items = [], seen = new Set();
    const lines = rest.join(' ').split(' / ');
    for (let i = 0; items.length < n && i < 200; i++) {
      const one = lines[items.length % lines.length], q = Maths.make(one, r.int(0, 1e6), a.young);
      if (seen.has(q.ask + q.sum) || q.how !== 'type') continue;
      seen.add(q.ask + q.sum);
      items.push({ask:q.ask, sum:q.sum, answer:q.answer, speech:q.speech, help:q.help, line:q.line});
    }
    return items.length === n ? {how:'drill', ask:'', items, answer:items.map(i => i.answer.join(' ')), point:items.some(i => /\./.test(i.answer.join())), negative:items.some(i => /-/.test(i.answer.join()))} : null;
  };
  // Practice for the Year 4 tables check: 25 questions, six seconds each. How many come from
  // each table follows the published rules, and 3 × 8 never comes with 8 × 3.
  const LIMITS = {2:[0, 2], 3:[1, 3], 4:[1, 3], 5:[1, 3], 6:[2, 4], 7:[2, 4], 8:[2, 4], 9:[2, 4], 10:[0, 2], 11:[1, 3], 12:[2, 4]};
  kinds.tablescheck = (r) => {
    const tables = Object.keys(LIMITS).map(Number), count = Object.fromEntries(tables.map(t => [t, LIMITS[t][0]]));
    let left = 25 - tables.reduce((n, t) => n + count[t], 0);
    while (left) { const t = r.pick([...tables, 6, 7, 8, 9, 12]); if (count[t] < LIMITS[t][1]) { count[t]++; left--; } }
    const seen = new Set(), items = [];
    for (const t of tables) for (let k = 0, tries = 0; k < count[t]; tries++) {
      if (tries > 60) return null;
      const n = r.int(2, 12), key = Math.min(t, n) + '×' + Math.max(t, n);
      if (seen.has(key)) continue;
      seen.add(key); k++;
      items.push({sum:`${t} × ${n} = _`, answer:[String(t * n)], ask:'', speech:Maths.speech(`${t} × ${n} = _`), line:`table t=${t} n=${n} same`});
    }
    return {how:'check', ask:'', items:r.shuffle(items), answer:items.map(i => i.answer[0]), say:'Twenty-five questions, with six seconds for each one. Are you ready?'};
  };

  Object.assign(Maths, {roman, join, some, addHelp, takeHelp, timesHelp, STORIES, NAMES, factorsOf, isPrime:prime});
  if (typeof module === 'object') module.exports = Maths;
})();
