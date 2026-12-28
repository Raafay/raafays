// Questions about measuring, time, money, shapes, angles, grids and charts.
// The browser and make.js both use this file.
(() => {
  'use strict';
  const Maths = typeof module === 'object' ? require('./fractions.js') : window.Maths;
  const {kinds, show, tidy, numberOptions, textOptions, pics:P, money, pounds, some, join, lcm} = Maths;
  const list = (n, f) => Array.from({length:n}, (_, i) => f(i));
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const AN = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
  const sum = l => l.reduce((x, y) => x + y, 0);

  // ---------- Comparing and measuring ----------

  const COMPARE = {length:['longer', 'shorter', 'Which strip is'], height:['taller', 'shorter', 'Which tower is'], weight:['heavier', 'lighter', 'Which one is'], capacity:['more', 'less', 'Which pot has']};
  kinds.compare = (r, a) => {
    const what = r.pick(a.list('what', ['length'])), x = r.int(3, 9), y = r.int(3, 9), little = r.chance(.5), [big, small, ask] = COMPARE[what];
    if (Math.abs(x - y) < 1 || what === 'capacity' && Math.abs(x - y) < 2) return null;
    return {ask:`${ask} ${little ? small : big}${what === 'capacity' ? ' water' : ''}?`, pic:P.compare(what, x, y, r), options:['A', 'B'], right:(little ? x < y : x > y) ? 0 : 1, row:true,
      help:what === 'length' ? 'They start in line. Which one goes further?' : what === 'height' ? 'They both stand on the floor. Look at the tops.' : what === 'weight' ? 'The heavier side goes down.' : 'Look at how high the water comes.'};
  };
  kinds.howfull = (r, a) => {
    const names = {0:'empty', .5:'half full', 1:'full', .25:'nearly empty', .75:'nearly full'}, v = r.pick(a.has('quarters') ? [.25, .5, .75] : a.has('five') ? [0, .25, .5, .75, 1] : [0, .5, 1]);
    if (a.has('quarters')) names[.25] = 'a quarter full', names[.75] = 'three quarters full';
    return {ask:'How full is this pot?', pic:P.cup(v * .94), ...textOptions(r, names[v], Object.values(names), 3), full:v, help:'Look at how high the water comes.'};
  };
  kinds.ruler = (r, a) => {
    const mm = a.has('mm'), max = a.num('max', 10), start = a.has('start') ? r.int(1, 4) : 0, v = mm ? tidy(r.int(11, (max - start) * 10 - 2) / 10) : r.int(2, max - start);
    if (mm && Number.isInteger(v)) return null;
    const unit = a.text('unit', 'cm'), q = {ask:start ? 'It does not start at 0. How long is it?' : `How long is the ${mm || start ? 'line' : 'pencil'}?`, pic:P.ruler(v, {start, max, mm, thing:mm || start ? 'line' : 'pencil'}), length:v};
    if (unit === 'mm') return {...q, sum:'_ mm', answer:tidy(v * 10), help:'There are 10 mm in each cm. Count the small marks.'};
    return {...q, sum:'_ cm', answer:v, point:mm, help:start ? `Count the steps from ${start} to ${show(start + v)}.` : mm ? 'Read the whole number first. Then count the small marks.' : 'Read the number at the tip.'};
  };
  const SCALES = {kg:[[10, 1, 1], [5, .5, 1], [20, 1, 5], [10, .5, 1]], g:[[1000, 50, 100], [500, 50, 100], [200, 10, 50], [1000, 100, 200]], ml:[[500, 50, 100], [1000, 100, 200], [200, 20, 100], [1000, 50, 250]], l:[[5, .5, 1], [10, 1, 2], [3, .25, 1]]};
  const reading = (r, a, unit) => { const all = SCALES[unit], [max, step, every] = r.pick(a.has('easy') ? all.slice(0, 1) : all), n = Math.round(max / step), k = r.int(1, n - 1); return [tidy(k * step), max, step, every]; };
  kinds.scales = (r, a) => {
    const unit = r.pick(a.list('unit', ['kg'])), [v, max, step, every] = reading(r, a, unit);
    if (!a.has('point') && !Number.isInteger(v) || a.has('between') && v % every === 0) return null;
    return {ask:'What do the scales say?', pic:P.dial(v, max, step, unit, every), sum:'_ ' + unit, answer:v, point:!Number.isInteger(step), help:step === every ? 'Read the number the needle points to.' : `Each small mark is ${show(step)} ${unit}.`};
  };
  kinds.jug = (r, a) => {
    const unit = r.pick(a.list('unit', ['ml'])), [v, max, step, every] = reading(r, a, unit);
    if (!a.has('point') && !Number.isInteger(v) || a.has('between') && v % every === 0) return null;
    return {ask:'How much water is in the jug?', pic:P.jug(v, max, step, unit === 'l' ? 'litres' : unit, every), sum:'_ ' + (unit === 'l' ? 'litres' : unit), answer:v, point:!Number.isInteger(step), help:step === every ? 'Look across from the top of the water.' : `Each small mark is ${show(step)} ${unit === 'l' ? step === 1 ? 'litre' : 'litres' : unit}.`};
  };
  kinds.thermometer = (r, a) => {
    const [low, high] = a.range('in', 0, 30), step = a.num('step', 1), v = r.int(Math.ceil(low / step), Math.floor(high / step)) * step, min = Math.min(-10, low);
    if (v === 0 && low < 0 && r.chance(.7)) return null;
    return {ask:'What is the temperature?', pic:P.thermometer(v, {min:low < 0 ? min : 0, max:Math.max(30, high), step:1, every:low < 0 ? 10 : 5}), sum:'_ °C', answer:v, negative:low < 0, help:v < 0 ? 'Count back from 0. Each mark is one degree.' : 'Each mark is one degree.'};
  };
  const UNITS = [['the length of a pencil', 'cm', ['m', 'kg', 'l']], ['the length of a playground', 'm', ['cm', 'kg', 'ml']], ['the weight of a dog', 'kg', ['cm', 'l', 'm']], ['the weight of an egg', 'g', ['kg', 'cm', 'l']], ['how much water is in a bath', 'l', ['ml', 'm', 'kg']], ['how much is in a spoon', 'ml', ['l', 'cm', 'kg']], ['how tall a door is', 'm', ['cm', 'g', 'l']].slice(0, 0), ['the height of a tree', 'm', ['cm', 'g', 'ml']], ['how hot it is outside', '°C', ['cm', 'kg', 'ml']], ['the weight of a letter', 'g', ['kg', 'l', 'm']], ['how far it is to the next town', 'km', ['cm', 'kg', 'l']], ['how thick a coin is', 'mm', ['m', 'kg', 'l']]].filter(u => u.length);
  const LONG = {cm:'centimetres', m:'metres', kg:'kilograms', g:'grams', l:'litres', ml:'millilitres', '°C':'degrees', km:'kilometres', mm:'millimetres'};
  kinds.units = (r, a) => {
    const [what, right, wrong] = r.pick(a.same.some(UNITS.filter(u => a.has('all') || !['km', 'mm'].includes(u[1])), 5));
    return {ask:`What would you use to measure [${what}]?`, ...textOptions(r, LONG[right], wrong.map(w => LONG[w]), 4), help:'Length, weight or how much it holds? Then think: big or small?'};
  };
  const SENSE = [['How tall is a door?', '2 m', ['20 cm', '20 m', '2 km']], ['How long is a pencil?', '15 cm', ['15 m', '15 mm', '1 m']], ['How heavy is a bag of sugar?', '1 kg', ['1 g', '100 kg', '10 g']], ['How much does a mug hold?', '250 ml', ['250 litres', '2 ml', '25 litres']], ['How heavy is an apple?', '100 g', ['100 kg', '1 g', '10 kg']], ['How long is a car?', '4 m', ['4 cm', '40 m', '4 km']], ['How much does a bucket hold?', '10 litres', ['10 ml', '1,000 litres', '100 ml']], ['How long is your thumb?', '5 cm', ['5 m', '5 km', '50 cm']]];
  kinds.sense = (r, a) => { const [ask, right, wrong] = r.pick(a.same.some(SENSE, 5)); return {ask:ask.replace('How', 'About how'), say:ask.replace('How', 'About how'), ...textOptions(r, right, wrong, 4), help:'Picture it. Which one could be true?'}; };
  const sign = (u, n) => u === 'l' ? n === 1 ? 'litre' : 'litres' : u; // cm, kg and so on, but litres in full
  const PAIRS = {'cm:mm':10, 'm:cm':100, 'km:m':1000, 'kg:g':1000, 'l:ml':1000, 'm:mm':1000};
  kinds.convert = (r, a) => {
    const pair = r.pick(a.list('pair', ['m:cm'])), [big, small] = pair.split(':'), k = PAIRS[pair], p = r.pick(a.nums('places', [0])), v = tidy(r.int(1, a.num('to', 9) * 10 ** p) / 10 ** p), form = r.pick(a.list('form', ['down', 'up']));
    if (p && (String(v).split('.')[1] || '').length !== p) return null;
    const S = tidy(v * k), many = small => LONG[small];
    if (!Number.isInteger(S) && form !== 'up') return null;
    if (form === 'mixed') { const rest = r.int(1, k / 10 - 1) * (k === 10 ? 1 : 10); const w = r.int(1, 5); if (rest >= k) return null; return {ask:'', sum:`${w} ${sign(big, w)} ${rest} ${small} = _ ${small}`, answer:w * k + rest, help:`1 ${sign(big, 1)} is ${show(k)} ${small}. So ${w} ${sign(big, w)} is ${show(w * k)} ${small}.`}; }
    return form === 'down' ? {ask:'', sum:`${show(v)} ${sign(big, v)} = _ ${small}`, answer:S, help:`1 ${sign(big, 1)} is ${show(k)} ${small}. So times by ${show(k)}.`} : {ask:'', sum:`${show(S)} ${small} = _ ${sign(big, 2)}`, answer:v, point:p > 0, help:`${show(k)} ${small} is 1 ${sign(big, 1)}. So divide by ${show(k)}.`};
  };
  kinds.lengths = (r, a) => { // compare measures in different units
    const pair = r.pick(a.list('pair', ['m:cm', 'kg:g', 'l:ml'])), [big, small] = pair.split(':'), k = PAIRS[pair], v = r.int(1, 5), s = r.pick([v * k, v * k + k / 10 * r.pick([-3, -1, 1, 2, 5]), r.int(1, 9) * k / 10]);
    if (s <= 0) return null;
    const flip = r.chance(.5), x = flip ? s : v * k, y = flip ? v * k : s, t = [`${v} ${sign(big, v)}`, `${show(s)} ${small}`], [p, q] = flip ? [t[1], t[0]] : t;
    return {ask:'Which sign goes in the middle?', sum:`${p} _ ${q}`, say:'Which sign goes in the middle?', options:['<', '=', '>'], names:['is less than', 'equals', 'is greater than'], right:x < y ? 0 : x === y ? 1 : 2, row:true, help:`1 ${sign(big, 1)} is ${show(k)} ${small}. Change them both to ${LONG[small]}.`};
  };
  kinds.imperial = (r, a) => {
    const [x, u, y, w] = r.pick(a.same.some([[1, 'inch', 2.5, 'cm'], [1, 'foot', 30, 'cm'], [1, 'pound', 450, 'g'], [1, 'pint', 570, 'ml'], [1, 'gallon', 4.5, 'l'], [5, 'mile', 8, 'km']], 3)), k = r.int(2, a.has('miles') ? 9 : 6), back = r.chance(.35);
    const names = {inch:'inches', foot:'feet'}, name = n => n === 1 ? u : names[u] || u + 's';
    if (a.has('miles') && u !== 'mile') { const m = r.int(1, 9), b = r.chance(.5); return b ? {ask:'5 miles is about 8 km. About how many miles is this?', sum:`${8 * m} km = _ miles`, say:`5 miles is about 8 km. About how many miles is ${8 * m} km?`, answer:5 * m, help:`How many 8s are in ${8 * m}? Then times by 5.`} : {ask:'5 miles is about 8 km. About how many kilometres is this?', sum:`${5 * m} miles = _ km`, say:`5 miles is about 8 km. About how many kilometres is ${5 * m} miles?`, answer:8 * m, help:`How many 5s are in ${5 * m}? Then times by 8.`}; }
    return back ? {ask:`${x} ${name(x)} is about ${y} ${sign(w, y)}. About how many ${name(2)} is ${show(tidy(y * k))} ${sign(w, 2)}?`, answer:x * k, help:`How many lots of ${y} make ${show(tidy(y * k))}?`} : {ask:`${x} ${name(x)} is about ${y} ${sign(w, y)}. About how many ${LONG[w]} is ${x * k} ${name(x * k)}?`, sum:`_ ${sign(w, 2)}`, answer:tidy(y * k), point:y % 1 > 0, help:`${k} lots of ${y}.`};
  };

  // ---------- Money ----------

  const add = (l, p) => sum(l) === p;
  kinds.coins = (r, a) => {
    const set = a.nums('coins', [1, 2, 5, 10]), n = r.int(...a.range('n', 2, 4)), got = list(n, () => r.pick(set)).sort((x, y) => y - x), t = sum(got);
    if (new Set(got).size < Math.min(2, n) || t > a.num('max', 1e9)) return null;
    const big = Math.min(...got) >= 100;
    return {ask:'How much money is this?', pic:P.coins(got), sum:big ? '£_' : t < 100 ? '_p' : '£_', say:'How much money is this?', answer:t < 100 ? t : big ? t / 100 : (t / 100).toFixed(2), point:!big && t >= 100, help:'Start with the biggest. Then count on.'};
  };
  kinds.whichcoin = (r, a) => {
    const set = a.nums('coins', [1, 2, 5, 10, 20, 50, 100, 200]), three = r.some(set, 3), f = r.pick(a.list('ask', ['value', 'most']));
    if (f === 'most') { const best = Math.max(...three); return {ask:'Which one is worth the most?', options:three.map(p => P.coins([p])), names:three.map(money), right:three.indexOf(best), pictures:true, help:'Read the number on each one. £1 is 100p.'}; }
    const p = three[0], [v, u] = p < 100 ? [p, 'p'] : [p / 100, '£'], others = r.shuffle(three);
    return {ask:`Which one is worth ${money(p)}?`, options:others.map(c => P.coins([c])), names:others.map(money), right:others.indexOf(p), pictures:true, help:u === 'p' ? 'Look for the number and the p.' : 'Look for the pound sign.', v};
  };
  kinds.swapcoin = (r) => { // how many 2p coins make 10p?
    const [big, small] = r.pick([[10, 5], [10, 2], [10, 1], [20, 10], [20, 5], [50, 10], [5, 1], [20, 2], [100, 50], [100, 20], [100, 10], [200, 100]]);
    return {ask:`How many ${money(small)} coins make ${money(big)}?`, pic:P.coins([big]), answer:big / small, help:small < 100 && big < 100 ? `Count in ${small}s until you get to ${big}.` : 'Remember, £1 is 100p.'};
  };
  kinds.makemoney = (r, a) => {
    const bank = a.nums('coins', [1, 2, 5, 10, 20]), [low, high] = a.range('in', 5, 50), v = r.int(low, high);
    return {how:'coins', ask:`Make ${money(v)}.`, bank, answer:v, pic:P.coins([...bank].reverse(), bank.length), help:'Start with the biggest coin that fits.'};
  };
  kinds.fewest = (r, a) => {
    const v = r.int(...a.range('in', 6, 60)); let left = v, n = 0; const used = [];
    for (const c of [200, 100, 50, 20, 10, 5, 2, 1]) while (left >= c) { left -= c; n++; used.push(c); }
    if (n < 2 || n > 5) return null;
    return {ask:`What is the smallest number of coins that makes ${money(v)}?`, answer:n, help:`Start with the biggest coin that fits: ${money(used[0])}.`, why:`${join(used.map(money))}.`};
  };
  const GOODS = ['pen', 'ball', 'book', 'toy car', 'kite', 'drink', 'sandwich', 'comic', 'puzzle', 'card'];
  kinds.change = (r, a) => {
    const paid = r.pick(a.nums('from', [20, 50])), grain = a.num('by', 1), cost = r.int(1, Math.floor((paid - 1) / grain)) * grain, thing = r.pick(a.same.some(GOODS, 3)), left = paid - cost, big = paid > 100;
    if (left < 1 || a.has('hard') && cost % 10 === 0) return null;
    return {ask:`${cap(AN(thing))} costs ${money(cost)}. You pay with ${paid < 100 ? 'a ' + money(paid) + ' coin' : paid === 100 ? 'a £1 coin' : paid < 500 ? 'a £2 coin' : `a ${money(paid)} note`}. How much change do you get?`, sum:left < 100 ? '_p' : '£_', answer:left < 100 ? left : left % 100 ? (left / 100).toFixed(2) : left / 100, point:left > 99 && grain < 100,
      help:paid <= 100 ? `Count up from ${cost} to ${paid}.` : cost % 100 ? `Go up to the next pound first: ${money(cost)} + ${100 - cost % 100}p.` : `Count up from ${money(cost)} to ${money(paid)}.`};
  };
  kinds.buy = (r, a) => {
    const [x, y] = r.some(a.same.some(GOODS, 4), 2), grain = a.num('by', 1), [low, high] = a.range('in', 5, 40), p = r.int(Math.ceil(low / grain), Math.floor(high / grain)) * grain, q = r.int(Math.ceil(low / grain), Math.floor(high / grain)) * grain, t = p + q, more = a.has('more') && r.chance(.5) && p > q, f = v => high > 99 ? pounds(v) : money(v);
    if (p === q || t > a.num('max', 1e9) || high < 100 && t > 99) return null;
    const v = more ? p - q : t, sums = high > 99 ? '£_' : '_p';
    return {ask:more ? `${cap(AN(x))} costs ${f(p)} and ${AN(y)} costs ${f(q)}. How much more is the ${x}?` : `${cap(AN(x))} costs ${f(p)} and ${AN(y)} costs ${f(q)}. How much is that altogether?`, sum:sums, answer:high > 99 ? (v / 100).toFixed(2) : v, point:high > 99, help:high > 99 ? 'Do the pounds first. Then the pence. 100p makes £1.' : more ? `Count up from ${q} to ${p}.` : 'Add the tens, then the ones.'};
  };
  kinds.asmoney = (r) => { const v = r.int(101, 999), back = r.chance(.5); return back ? {ask:'How many pence is this?', sum:`${pounds(v)} = _p`, answer:v, help:'Each pound is 100p.'} : {ask:'Write it in pounds.', sum:`${v}p = £_`, answer:(v / 100).toFixed(2), point:true, help:'Every 100p is £1. The rest goes after the point.'}; };

  // ---------- Time ----------

  const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
  const spokenTime = (h, m) => {
    const now = h % 12 || 12, next = (h + 1) % 12 || 12;
    if (m === 0) return `${now} o’clock`;
    if (m === 30) return `half past ${now}`;
    if (m === 15) return `quarter past ${now}`;
    if (m === 45) return `quarter to ${next}`;
    const n = m < 30 ? m : 60 - m, unit = n % 5 ? n === 1 ? ' minute' : ' minutes' : '';
    return `${n}${unit} ${m < 30 ? `past ${now}` : `to ${next}`}`;
  };
  const two = n => String(n).padStart(2, '0');
  const minutes = (r, a) => { const to = r.pick(a.nums('to', [60])); return to === 60 ? 0 : r.int(0, 60 / to - 1) * to; };
  kinds.clock = (r, a) => {
    const h = r.int(1, 12), m = minutes(r, a), pic = P.clock(h, m, {roman:a.has('roman')}), as = r.pick(a.list('as', ['pick']));
    const help = m === 0 ? 'The long hand is on 12. Where is the short hand?' : m === 30 ? 'The long hand is on 6, so it is half past.' : m % 5 ? 'Count in fives round to the last big mark. Then count on in ones.' : 'Start at 12 and count in fives to the long hand.';
    if (as === 'type') return {ask:'What time is it?', pic, sum:`_:_`, answer:[h, two(m)], digital:true, clock:[h, m], help};
    const wrong = [spokenTime(h % 12 + 1, m), spokenTime((h + 10) % 12 + 1, m), spokenTime(h, m === 30 ? 0 : m === 0 ? 30 : 60 - m), spokenTime(m ? Math.round(m / 5) || 12 : 12, h % 12 * 5)];
    return {ask:'What time is it?', pic, ...textOptions(r, spokenTime(h, m), wrong, a.num('from', 3)), clock:[h, m], help};
  };
  kinds.setclock = (r, a) => {
    const h = r.int(1, 12), m = minutes(r, a), step = Math.min(...a.nums('to', [60])), digital = a.has('digital');
    if (m === 0 && step < 30 && r.chance(.7)) return null;
    return {how:'clock', ask:digital ? `Make the clock show ${h}:${two(m)}.` : `Make the clock show ${spokenTime(h, m)}.`, pic:P.clock(12, 0), answer:h * 60 % 720 + m, step:step === 60 ? 30 : step, help:m === 0 ? `The long hand points to 12. The short hand points to ${h}.` : m === 30 ? `The long hand points to 6. The short hand is halfway past ${h}.` : 'Set the long hand first. Count round in fives.'};
  };
  kinds.sametime = (r, a) => { // words, digital and the 24-hour clock
    const h = r.int(1, 12), m = minutes(r, a), pm = r.chance(.6), H = h % 12 + (pm ? 12 : 0), form = r.pick(a.list('form', ['words']));
    const part = H < 12 ? 'in the morning' : H < 18 ? 'in the afternoon' : 'at night';
    if (form === 'words') return {ask:'Write this time in digits.', sum:`${spokenTime(h, m)}\n_:_`, say:`Write this time in digits. ${cap(spokenTime(h, m))}.`, answer:[h, two(m)], digital:true, prose:true, time:[h, m], help:m > 30 ? `It is not ${(h + 1) % 12 || 12} yet. How many minutes past ${h}?` : 'The hour comes first, then the minutes.'};
    if (form === 'to24') return {ask:'Write this time for a 24-hour clock.', sum:`${h}:${two(m)} ${pm ? 'pm' : 'am'}\n_:_`, say:'Write this time for a 24-hour clock.', answer:[two(H), two(m)], digital:true, prose:true, help:pm ? h === 12 ? '12 noon stays as 12.' : 'After noon, add 12 to the hour.' : h === 12 ? 'Midnight is 00.' : 'Before noon the hour stays the same. Use two digits.'};
    return {ask:'What time is this?', pic:P.digital(`${two(H)}:${two(m)}`), say:'What time is this?', ...textOptions(r, `${h}:${two(m)} ${pm ? 'pm' : 'am'}`, [`${h}:${two(m)} ${pm ? 'am' : 'pm'}`, `${(H + 2) % 12 || 12}:${two(m)} pm`, `${(H + 10) % 12 || 12}:${two(m)} ${pm ? 'pm' : 'am'}`], 3), part, help:H > 12 ? 'Take 12 away from the hour. It is after noon.' : H === 12 ? '12 is noon.' : 'It is before noon, so it is am.'};
  };
  kinds.later = (r, a) => {
    const h = r.int(1, 11), m = minutes(r, a), d = r.pick(a.nums('by', [30])), back = a.has('back') && r.chance(.4), t = h * 60 + m + (back ? -d : d), H = Math.floor(t / 60), M = t % 60;
    if (t < 60 || H > 12) return null;
    const amount = d % 60 === 0 ? some(d / 60, 'hour') : d > 60 && a.has('hours') ? `${some(Math.floor(d / 60), 'hour')} ${d % 60} minutes` : `${d} minutes`;
    return {ask:`It is ${h}:${two(m)}. What time ${back ? `was it ${amount} ago` : `will it be in ${amount}`}?`, sum:'_:_', answer:[H, two(M)], digital:true, help:d % 60 === 0 ? 'Only the hour changes.' : back ? 'Go back to the hour first, if you need to.' : m + d > 60 ? `It is ${60 - m} minutes to ${h + 1} o’clock. Then add the rest.` : `Add ${d} to the minutes.`};
  };
  kinds.duration = (r, a) => {
    const h = r.int(1, 10), m = minutes(r, a), d = r.int(...a.range('d', 1, 12)) * a.num('grain', 5), t = h * 60 + m + d, thing = r.pick(a.same.some(['film', 'match', 'lesson', 'journey', 'party', 'swim'], 3));
    if (t > 12 * 60 + 59 || d < 5 || d > 60 && d % 60 === 0 || a.has('cross') && Math.floor(t / 60) === h) return null;
    const both = d > 60, ask = `${cap(AN(thing))} starts at ${h}:${two(m)} and ends at ${Math.floor(t / 60)}:${two(t % 60)}. How long is it?`;
    return {ask, sum:both ? '_ hours _ minutes'.replace('hours', Math.floor(d / 60) === 1 ? 'hour' : 'hours') : '_ minutes', answer:both ? [Math.floor(d / 60), d % 60] : d, help:Math.floor(t / 60) === h ? `Count from ${m} to ${t % 60}.` : `It is ${60 - m} minutes to ${h + 1} o’clock. Then count on.`};
  };
  const FACTS = [['How many minutes are in one hour?', 60], ['How many hours are in one day?', 24], ['How many days are in one week?', 7], ['How many months are in one year?', 12], ['How many seconds are in one minute?', 60], ['How many days are in a year that is not a leap year?', 365], ['How many days are in a leap year?', 366], ['How many weeks are in one year?', 52], ['How many years are in a century?', 100]];
  kinds.timefact = (r, a) => { const n = a.num('of', 4), [ask, answer] = r.pick(a.has('later') ? FACTS.slice(n - 5, n) : FACTS.slice(0, n)); return {ask, answer, help:{60:'It is more than 50.', 24:'Two lots of 12.', 7:'Say the names, starting with Monday.', 12:'Say the names, starting with January.', 365:'It is more than 300.', 366:'One more than an ordinary year.', 52:'It is a bit more than 50.', 100:'Ten lots of ten.'}[answer]}; };
  const TIMES = {'minutes:hours':60, 'seconds:minutes':60, 'days:weeks':7, 'months:years':12, 'hours:days':24};
  kinds.timeconvert = (r, a) => {
    const pair = r.pick(a.list('pair', ['minutes:hours', 'days:weeks'])), [small, big] = pair.split(':'), k = TIMES[pair], n = r.int(2, a.num('to', 6)), form = r.pick(a.list('form', ['down', 'up'])), one = big.slice(0, -1);
    if (form === 'mixed') { const x = r.int(1, k - 1), s = n * k + x; return {ask:'', sum:`${s} ${small} = _ ${big} _ ${x === 1 ? small.slice(0, -1) : small}`, say:`${s} ${small} is how many ${big}, and how many ${small}?`, answer:[n, x], help:`How many ${k}s are in ${s}? What is left over?`}; }
    return form === 'down' ? {ask:'', sum:`${n} ${big} = _ ${small}`, answer:n * k, help:`One ${one} is ${k} ${small}. So ${n} × ${k}.`} : {ask:'', sum:`${n * k} ${small} = _ ${big}`, answer:n, help:`One ${one} is ${k} ${small}. How many ${k}s are in ${n * k}?`};
  };
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], LENGTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  kinds.days = (r, a) => {
    const months = r.pick(a.list('of', ['days'])) === 'months', all = months ? MONTHS : DAYS, i = r.int(0, all.length - 1), n = all.length, form = r.pick(a.list('ask', ['after', 'before']));
    if (form === 'today') { const v = r.pick(['yesterday', 'tomorrow']), j = (i + (v === 'tomorrow' ? 1 : n - 1)) % n; return {ask:`Today is [${DAYS[i]}]. What day ${v === 'tomorrow' ? 'is it tomorrow' : 'was it yesterday'}?`, ...textOptions(r, DAYS[j], [DAYS[(i + (v === 'tomorrow' ? n - 1 : 1)) % n], DAYS[(i + 2) % n], DAYS[i]], 3), help:'Say the days in order.', day:[i, j, v]}; }
    if (form === 'length') { const j = r.int(0, 11); return {ask:`How many days are in [${MONTHS[j]}]${j === 1 ? ' in an ordinary year' : ''}?`, options:['28', '30', '31'], right:['28', '30', '31'].indexOf(String(LENGTH[j])), row:true, help:'April, June, September and November have 30. February is the short one.'}; }
    const j = (i + (form === 'after' ? 1 : n - 1)) % n;
    return {ask:`Which ${months ? 'month' : 'day'} comes just ${form} [${all[i]}]?`, ...textOptions(r, all[j], [all[(i + (form === 'after' ? n - 1 : 1)) % n], all[(i + 2) % n], all[(i + 3) % n]], 3), help:`Say the ${months ? 'months' : 'days'} in order.`, day:[i, j, form]};
  };
  const EVENTS = [['Wake up', 'Eat lunch', 'Go to bed'], ['Plant a seed', 'See a shoot', 'Pick a flower'], ['Put on socks', 'Put on shoes', 'Go outside'], ['Mix a cake', 'Bake it', 'Eat a slice'], ['Get in the bath', 'Wash', 'Get dry'], ['Morning', 'Afternoon', 'Evening'], ['Yesterday', 'Today', 'Tomorrow'], ['Egg', 'Chick', 'Hen']];
  kinds.events = (r, a) => { const right = r.pick(a.same.some(EVENTS, 5)), tiles = r.shuffle(right); return tiles.join() === right.join() ? null : {how:'order', ask:'Put these in order. What comes first?', tiles, answer:right, wide:true, events:true, help:'Think about a real day. What happens first?'}; };
  const QUICK = [['Blink', 'Eat dinner'], ['Clap once', 'Read a book'], ['Sneeze', 'Sleep all night'], ['Jump once', 'Walk to school'], ['Say your name', 'Watch a film'], ['Ring a bell', 'Bake a cake']];
  kinds.quicker = (r, a) => { const [q, s] = r.pick(a.same.some(QUICK, 4)), slow = r.chance(.4), o = r.shuffle([q, s]); return {ask:slow ? 'Which one takes longer?' : 'Which one is quicker?', options:o, right:o.indexOf(slow ? s : q), help:'Think how long each one takes.'}; };
  kinds.timeunit = (r, a) => { const [ask, right] = r.pick(a.same.some([['How long does it take to clap once?', 'seconds'], ['How long do you sleep at night?', 'hours'], ['How long does it take to eat lunch?', 'minutes'], ['How long is a school day?', 'hours'], ['How long does it take to clean your teeth?', 'minutes'], ['How long does it take to sneeze?', 'seconds'], ['How long is the summer holiday?', 'weeks'], ['How long does it take to boil an egg?', 'minutes']], 5)); return {ask:ask + ' Think of the best unit.', say:ask, ...textOptions(r, right, ['seconds', 'minutes', 'hours', 'weeks'], 3), help:'A second is very short. A minute is 60 seconds.'}; };
  kinds.timetable = (r, a) => {
    const stops = r.pick(a.same.some([['Mill Lane', 'High Street', 'The Park', 'Station'], ['Oak Road', 'Library', 'Market', 'Hill Top'], ['School', 'Bridge', 'Shops', 'Church']], 2)), gaps = list(3, () => r.int(2, 6) * a.num('grain', 5) - (a.has('hard') ? r.int(0, 4) : 0)), start = r.int(8, 15) * 60 + r.int(0, 11) * 5, buses = list(3, i => start + i * r.pick([30, 45, 60]));
    if (new Set(buses).size < 3 || buses[1] >= buses[2]) return null;
    const at = (b, s) => buses[b] + sum(gaps.slice(0, s)), t = v => `${two(Math.floor(v / 60))}:${two(v % 60)}`, pic = P.table(stops.map((s, i) => [s, ...buses.map((_, b) => t(at(b, i)))]), {head:false}), b = r.int(0, 2), form = r.pick(['long', 'when', 'next']);
    if (form === 'long') { const i = r.int(0, 1), j = r.int(i + 1, 3), n = at(b, j) - at(b, i); return {ask:`How many minutes does the ${t(at(b, 0))} bus take from [${stops[i]}] to [${stops[j]}]?`, pic, sum:'_ minutes', answer:n, bus:[at(b, i), at(b, j)], help:`Find the column that starts ${t(at(b, 0))}. Then count from ${t(at(b, i))} to ${t(at(b, j))}.`, helpSay:'Find the right column first. Then count on from one time to the other.'}; }
    if (form === 'when') { const j = r.int(1, 3); return {ask:`You catch the ${t(at(b, 0))} bus from [${stops[0]}]. What time do you get to [${stops[j]}]?`, pic, sum:'_:_', answer:t(at(b, j)).split(':'), digital:true, bus:[at(b, j)], help:'Find the right column. Then go down to the right row.'}; }
    const now = at(b, 0) - r.int(3, 20);
    if (b && now <= at(b - 1, 0)) return null;
    return {ask:`You get to [${stops[0]}] at ${t(now)}. When is the next bus?`, pic, sum:'_:_', answer:t(at(b, 0)).split(':'), digital:true, help:`Look along the ${stops[0]} row for the first time after ${t(now)}.`, helpSay:'Look along the top row for the first time after that.'};
  };

  // ---------- Shapes ----------

  const SIDES = {triangle:3, square:4, rectangle:4, pentagon:5, hexagon:6, heptagon:7, octagon:8, decagon:10, parallelogram:4, rhombus:4, trapezium:4, kite:4};
  const fills = ['#bcd0ff', '#ffe08a', '#a9ead9', '#ffc4b8', '#d9cffc'];
  const draw = (r, name, turn = r.pick([0, 0, 12, -14, 25])) => P.shape(name === 'triangle' ? r.pick(['triangle', 'right-angled triangle', 'long triangle']) : name === 'irregular' ? r.pick(['irregular pentagon', 'irregular hexagon']) : name, {turn, fill:r.pick(fills)});
  kinds.shape = (r, a) => {
    const all = a.list('of', ['circle', 'triangle', 'square', 'rectangle']), name = r.pick(all), kind = a.has('many') ? 1 : 0;
    const wrong = r.shuffle(all.filter(n => n !== name && !(name === 'square' && n === 'rectangle') && !(name === 'square' && /rhombus|parallelogram|kite/.test(n)) && !(/^(rhombus|rectangle)$/.test(name) && n === 'parallelogram') && !(name === 'rhombus' && n === 'kite')));
    if (wrong.length < 2) return null;
    if (a.has('find')) { const o = r.shuffle([name, ...wrong.slice(0, 2)]).filter(n => !(n === 'square' && name === 'rectangle')); if (o.length < 3) return null; return {ask:`Which one is [${AN(name)}]?`, options:o.map(n => draw(r, n)), names:o, right:o.indexOf(name), pictures:true, help:SIDES[name] ? `${cap(AN(name))} has ${SIDES[name]} straight sides.` : 'It is round, with no corners.', kind}; }
    return {ask:'What shape is this?', pic:draw(r, name), ...textOptions(r, name, wrong, a.num('from', 3)), help:SIDES[name] ? 'Count the straight sides.' : 'It is round, with no corners.'};
  };
  kinds.sides = (r, a) => {
    const name = r.pick(a.list('of', ['triangle', 'square', 'pentagon', 'hexagon'])), corners = r.pick(a.list('ask', ['sides', 'corners'])) === 'corners', real = {'irregular pentagon':5, 'irregular hexagon':6, 'irregular quadrilateral':4, 'L shape':6, arrow:7, cross:12}[name.replace(/_/g, ' ')] || SIDES[name];
    return {ask:`How many ${corners ? 'corners' : 'sides'} does this shape have?`, pic:P.shape(name.replace(/_/g, ' '), {turn:r.pick([0, 10, -15]), fill:r.pick(fills)}), answer:real, help:`Touch each ${corners ? 'corner' : 'side'} as you count. Remember where you started.`};
  };
  kinds.howsides = (r, a) => { const name = r.pick(a.list('of', ['pentagon', 'hexagon', 'octagon', 'triangle', 'heptagon', 'decagon'])); return r.chance(.5) ? {ask:`How many sides does [${AN(name)}] have?`, answer:SIDES[name], help:{pentagon:'It has one more than a square.', hexagon:'Think of a cell in a honeycomb.', octagon:'Think of an octopus.', triangle:'Think of a tricycle.', heptagon:'It is one more than a hexagon.', decagon:'Think of ten years in a decade.'}[name]} : {ask:`Which shape has ${SIDES[name]} sides?`, ...textOptions(r, name, Object.keys(SIDES).filter(k => SIDES[k] !== SIDES[name] && !/square|rect|rhom|kite|para|trap/.test(k))), help:'Tri is 3, penta is 5, hexa is 6, octa is 8.'}; };
  const SOLID = {cube:[6, 12, 8], cuboid:[6, 12, 8], 'square-based pyramid':[5, 8, 5], 'triangular prism':[5, 9, 6], 'triangle-based pyramid':[4, 6, 4], cylinder:[3, 2, 0], cone:[2, 1, 1], sphere:[1, 0, 0]};
  const nice = n => n.replace(/_/g, ' ');
  kinds.solid = (r, a) => {
    const all = a.list('of', ['cube', 'cuboid', 'sphere', 'cylinder', 'cone']).map(nice), name = r.pick(all), say = n => n === 'square-based pyramid' && a.has('easy') ? 'pyramid' : n, wrong = all.filter(n => n !== name && !(name === 'cube' && n === 'cuboid')).map(say);
    if (a.has('find')) { const o = r.shuffle([name, ...r.some(all.filter(n => n !== name && !(name === 'cuboid' && n === 'cube')), 2)]); if (o.length < 3) return null; return {ask:`Which one is [${AN(say(name))}]?`, options:o.map((n, i) => P.solid(n, fills[i])), names:o.map(say), right:o.indexOf(name), pictures:true, help:{cube:'All its faces are squares.', cuboid:'It is the shape of a box.', sphere:'It is the shape of a ball.', cylinder:'It is the shape of a tin.', cone:'It has a circle at one end and a point at the other.', 'square-based pyramid':'It has a square at the bottom and a point at the top.', 'triangular prism':'It is the shape of a tent.', 'triangle-based pyramid':'Every face is a triangle.'}[name]}; }
    return {ask:'What is this solid shape called?', pic:P.solid(name, r.pick(fills)), ...textOptions(r, say(name), wrong, 3), help:'Look at the shape of its faces.'};
  };
  kinds.solidparts = (r, a) => {
    const name = r.pick(a.list('of', ['cube', 'cuboid', 'square-based_pyramid', 'triangular_prism']).map(nice)), i = r.pick(a.list('ask', ['faces', 'edges', 'corners']).map(k => ['faces', 'edges', 'corners'].indexOf(k)));
    return {ask:`How many ${['faces', 'edges', 'vertices'][i]} does it have?`, pic:P.solid(name), answer:SOLID[name][i], solidPart:[name, i], help:['A face is a flat side. Count the ones you cannot see too.', 'An edge is where two faces meet. Count the dashed ones too.', 'A vertex is a corner. Count the ones at the back too.'][i]};
  };
  kinds.solidface = (r, a) => {
    const [name, right, wrong] = r.pick([['cube', 'square', ['triangle', 'circle']], ['cylinder', 'circle', ['square', 'triangle']], ['cone', 'circle', ['square', 'rectangle']], ['cuboid', 'rectangle', ['triangle', 'circle']], ['square-based pyramid', 'triangle', ['circle', 'hexagon']], ['triangular prism', 'triangle', ['circle', 'pentagon']]]);
    return {ask:'Which flat shape is one of its faces?', pic:P.solid(name), ...textOptions(r, right, wrong, 3), help:'Look at each flat side. What shape is it?'};
  };
  kinds.net = (r, a) => {
    const form = r.pick(a.list('ask', ['cube', 'name']));
    if (form === 'cube') { const o = r.shuffle([[r.pick(['cube', 'cube2', 'cube3', 'cube4']), 1], ...r.some(['notCube', 'notCube2', 'notCube3', 'notCube4'], 2).map(n => [n, 0])]); return {ask:'Which one folds up to make a cube?', options:o.map(n => P.net(n[0])), names:o.map((_, i) => 'pattern ' + (i + 1)), right:o.findIndex(n => n[1]), pictures:true, help:'A cube has 6 faces. None of them can overlap when it folds.'}; }
    const all = ['cuboid', 'square-based pyramid', 'triangular prism', 'cylinder', 'cube'], name = r.pick(all);
    return {ask:'Which solid shape does this fold into?', pic:P.net(name), ...textOptions(r, name, all.filter(n => !(name === 'cube' && n === 'cuboid')), 3), help:'Count the faces and look at their shapes.'};
  };
  kinds.pattern = (r, a) => {
    const unit = r.pick(a.list('unit', ['AB'])), kinds2 = r.some(['circle', 'square', 'triangle', 'star', 'heart'], 3), colours = r.some(['red', 'blue', 'yellow', 'green', 'purple'], 3), look = a.has('colour') ? i => `${colours[i]} ${kinds2[0]}` : i => `${colours[i]} ${kinds2[i]}`;
    const letters = [...unit].map(c => look('ABC'.indexOf(c))), n = r.int(unit.length + 2, unit.length * 2 + 1), run = list(n, i => letters[i % unit.length]), right = letters[n % unit.length], used = [...new Set(letters)], o = r.shuffle(used.length > 2 ? used : [...used, look(2)]);
    return {ask:'What comes next?', pic:P.pattern(run), options:o.map(t => P.pattern([t], false)), names:o, right:o.indexOf(right), pictures:true, run, unit:unit.length, help:'Say the pattern out loud. Listen for the part that repeats.'};
  };
  kinds.patternfar = (r, a) => { // the 20th shape in a pattern
    const unit = r.pick(['ABC', 'AAB', 'ABBC', 'AB', 'ABCC']), names = r.some(['circle', 'square', 'triangle', 'star', 'heart'], 3), colours = r.some(['red', 'blue', 'yellow', 'green', 'purple'], 3), letters = [...unit].map(c => 'ABC'.indexOf(c)), run = list(unit.length * 2, i => `${colours[letters[i % unit.length]]} ${names[letters[i % unit.length]]}`), n = r.pick([10, 11, 12, 15, 20, 21]);
    const right = names[letters[(n - 1) % unit.length]], used = [...new Set(letters.map(i => names[i]))];
    return {ask:`The pattern keeps going. What shape is number ${n}?`, pic:P.pattern(run, false), ...textOptions(r, right, used.length > 2 ? used : [...used, names[2]], 3), far:[run, unit.length, n], help:`${unit.length} shapes repeat. Count in ${unit.length}s.`};
  };

  // Which ones have a line of symmetry, and how many.
  const LINES = {square:4, rectangle:2, 'equilateral triangle':3, 'isosceles triangle':1, kite:1, rhombus:2, hexagon:6, pentagon:5, heart:1, arrow:1, octagon:8, parallelogram:0, 'scalene triangle':0, 'L shape':1, 'right-angled triangle':0, 'irregular quadrilateral':0, trapezium:0};
  kinds.symmetry = (r, a) => {
    if (a.has('count')) { const name = r.pick(a.list('count') .length > 1 ? a.list('count') : ['square', 'rectangle', 'equilateral triangle', 'isosceles triangle', 'kite', 'rhombus', 'hexagon', 'pentagon', 'parallelogram']); return {ask:'How many lines of symmetry does it have?', pic:P.shape(name, {turn:r.pick([0, 20, 45])}), answer:LINES[name], help:'Where could you fold it so both halves match?'}; }
    const yes = ['heart', 'kite', 'isosceles triangle', 'square', 'hexagon', 'pentagon', 'star', 'semicircle'], no = ['parallelogram', 'scalene triangle', 'irregular pentagon', 'irregular hexagon', 'irregular quadrilateral', 'right-angled triangle'], o = r.shuffle([r.pick(yes), ...r.some(no, 2)]);
    return {ask:'Which one could you fold in half so both sides match?', options:o.map((n, i) => P.shape(n, {fill:fills[i]})), names:o, right:o.findIndex(n => yes.includes(n)), pictures:true, help:'Picture folding it down the middle.'};
  };
  kinds.mirrorline = (r, a) => { // is the dashed line a line of symmetry?
    const [name, good, bad] = r.pick([['rectangle', [0, 90], [45, 60]], ['kite', [0], [90, 45]], ['heart', [0], [90, 45]], ['isosceles triangle', [0], [90, 60]], ['square', [0, 45, 90, 135], [20, 70]], ['parallelogram', [], [0, 90, 60]], ['hexagon', [0, 30, 60, 90], [15, 75]]]), yes = good.length && r.chance(.5), at = r.pick(yes ? good : bad);
    return {ask:'Is the dashed line a line of symmetry?', pic:P.shape(name, {mirror:at}), options:['yes', 'no'], right:yes ? 0 : 1, row:true, foldAt:[name, at], help:'Fold along the line in your head. Do the two sides match?'};
  };
  kinds.reflectsquares = (r, a) => { // fill in the other half
    const half = a.num('half', 3), rows = a.num('rows', 4), n = r.int(...a.range('n', 3, 5)), cells = new Set([`${half - 1},${r.int(0, rows - 1)}`]);
    for (let i = 0; cells.size < n && i < 60; i++) { const [x, y] = r.pick([...cells]).split(',').map(Number), [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); if (x + dx >= 0 && x + dx < half && y + dy >= 0 && y + dy < rows) cells.add(`${x + dx},${y + dy}`); }
    const left = [...cells].map(c => c.split(',').map(Number)), right = left.map(([x, y]) => `${2 * half - 1 - x},${y}`);
    return {how:'squares', ask:'Finish the picture so both sides match.', pic:P.squares(left, {cols:half * 2, rows, mirror:half}), answer:right, half, help:'Count how far each square is from the red line. Go the same distance on the other side.'};
  };
  const TRI = {'equilateral triangle':['equilateral', 'All three sides are the same.'], 'isosceles triangle':['isosceles', 'Two sides are the same.'], 'scalene triangle':['scalene', 'All the sides are different.']};
  kinds.triangle = (r, a) => { const name = r.pick(Object.keys(TRI)), right = TRI[name][0]; return r.chance(.6) ? {ask:'What kind of triangle is this?', pic:P.shape(name, {turn:r.pick([0, 25, -30, 60])}), ...textOptions(r, right, ['equilateral', 'isosceles', 'scalene'], 3), help:'Compare the lengths of the three sides.', why:TRI[name][1]} : {ask:`What is special about ${/^[aeiou]/.test(right) ? 'an' : 'a'} ${right} triangle?`, ...textOptions(r, TRI[name][1], Object.values(TRI).map(t => t[1]), 3), help:{equilateral:'Equi means equal.', isosceles:'Think of a tent seen from the front.', scalene:'Nothing on it matches.'}[right]}; };
  const QUAD = [['It has four equal sides and four right angles.', 'square', ['rhombus', 'rectangle', 'kite']], ['It has four right angles, but not all its sides are equal.', 'rectangle', ['square', 'rhombus', 'trapezium']], ['It has four equal sides and no right angles.', 'rhombus', ['square', 'rectangle', 'trapezium']], ['It has only one pair of parallel sides.', 'trapezium', ['parallelogram', 'rectangle', 'rhombus']], ['It has two pairs of parallel sides and no right angles. Its sides are not all equal.', 'parallelogram', ['rectangle', 'trapezium', 'square']], ['It has two pairs of equal sides that are next to each other, and no parallel sides.', 'kite', ['rectangle', 'parallelogram', 'trapezium']]];
  kinds.quad = (r, a) => { const [ask, right, wrong] = r.pick(QUAD); return {ask:ask + ' What is it?', ...textOptions(r, right, wrong), help:'Draw one that fits. Check every part of the clue.'}; };
  kinds.regular = (r, a) => { const yes = r.pick(['square', 'pentagon', 'hexagon', 'octagon', 'equilateral triangle']), o = r.shuffle([yes, ...r.some(['rectangle', 'rhombus', 'irregular pentagon', 'irregular hexagon', 'isosceles triangle', 'parallelogram'], 2)]); return {ask:'Which one is a regular shape?', options:o.map((n, i) => P.shape(n, {fill:fills[i], turn:r.pick([0, 15])})), names:o, right:o.indexOf(yes), pictures:true, help:'In a regular shape all the sides are equal, and so are all the angles.'}; };

  // ---------- Position, turns and lines ----------

  kinds.where = (r, a) => {
    const way = r.pick(['above', 'below', 'to the left of', 'to the right of']), [x, y] = {above:[75, 26], below:[75, 124], 'to the left of':[24, 75], 'to the right of':[126, 75]}[way], [p, q] = a.same.some(['star', 'ball', 'apple', 'boat', 'fish'], 2);
    return {ask:`Where is the ${p}?`, pic:P.svg(150, 150, P.ink(P.icon(q, 75, 75, 1.1) + P.icon(p, x, y, 1.05), 2), `A ${p} and a ${q}`), ...textOptions(r, `${way} the ${q}`, ['above', 'below', 'to the left of', 'to the right of'].map(w => `${w} the ${q}`), 3), help:'Point to it. Is it up, down or to the side?'};
  };
  const WAYS = ['up', 'right', 'down', 'left'], TURN = {'quarter turn':1, 'half turn':2, 'three-quarter turn':3, 'whole turn':4};
  kinds.turn = (r, a) => {
    const from = r.int(0, 3), size = r.pick(a.list('by', ['quarter', 'half']).map(b => (b === 'three' ? 'three-quarter' : b) + ' turn')), cw = !a.has('both') || r.chance(.6), spin = TURN[size] % 2 ? cw ? 'clockwise' : 'anticlockwise' : '', to = (from + (cw ? 1 : 3) * TURN[size]) % 4;
    return {ask:`The arrow makes a ${size}${spin ? ' ' + spin : ''}. Which way does it point now?`, pic:P.arrowTurn(WAYS[from], spin), ...textOptions(r, WAYS[to], WAYS, 4), help:size === 'half turn' ? 'A half turn faces the other way.' : size === 'whole turn' ? 'A whole turn comes back to the start.' : cw ? 'Clockwise goes the way clock hands go.' : 'Anticlockwise goes the other way to clock hands.'};
  };
  kinds.rightturn = (r) => { const [size, n] = r.pick([['a quarter turn', 1], ['a half turn', 2], ['a three-quarter turn', 3], ['a whole turn', 4]]); return {ask:`How many right angles are in ${size}?`, answer:n, help:'A quarter turn is one right angle.'}; };
  kinds.compass = (r) => { const names = ['north', 'east', 'south', 'west'], i = r.int(0, 3), n = r.int(1, 3), cw = r.chance(.6), j = (i + (cw ? n : 4 - n)) % 4; return {ask:`You face [${names[i]}]. You turn ${n === 2 ? 'halfway round' : `${cw ? 'clockwise' : 'anticlockwise'} through ${n === 1 ? 'one right angle' : 'three right angles'}`}. Which way do you face?`, pic:P.compass(), ...textOptions(r, names[j], names, 4), help:'Go round the compass one right angle at a time.'}; };
  kinds.lines = (r, a) => { const kind = r.pick(['parallel', 'perpendicular', 'neither']), o = r.shuffle(['parallel', 'perpendicular', 'neither']); return r.chance(.5) ? {ask:'What are these two lines?', pic:P.linesPair(kind, r), options:['parallel', 'perpendicular', 'neither'], right:['parallel', 'perpendicular', 'neither'].indexOf(kind), help:'Parallel lines never meet. Perpendicular lines meet at a right angle.'} : kind === 'neither' ? null : {ask:`Which pair of lines is ${kind}?`, options:o.map(k => P.linesPair(k, r)), names:o, right:o.indexOf(kind), pictures:true, help:kind === 'parallel' ? 'Parallel lines stay the same distance apart.' : 'Perpendicular lines meet at a right angle.'}; };
  kinds.flat = (r) => { const h = r.chance(.5), o = ['horizontal', 'vertical'], t = h ? 'M20 60H140' : 'M80 10V110'; return {ask:'Is this line horizontal or vertical?', pic:P.svg(160, 120, P.ink(`<path d="${t}"/>`, 5), 'A line'), options:o, right:h ? 0 : 1, help:'Horizontal is like the horizon: flat, from side to side.'}; };

  // ---------- Angles ----------

  const angleKind = d => d < 90 ? 'acute' : d === 90 ? 'right angle' : d < 180 ? 'obtuse' : 'reflex';
  kinds.angletype = (r, a) => {
    const all = a.has('reflex') ? ['acute', 'right angle', 'obtuse', 'reflex'] : ['acute', 'right angle', 'obtuse'], kind = r.pick(all), d = kind === 'acute' ? r.int(3, 15) * 5 : kind === 'right angle' ? 90 : kind === 'obtuse' ? r.int(21, 33) * 5 : r.int(40, 66) * 5, pic = P.angle(d, {turn:r.pick([0, 30, -40, 90, 150])});
    if (a.has('simple')) return {ask:'Is this angle bigger or smaller than a right angle?', pic:P.angle(d === 90 ? 55 : d, {turn:r.pick([0, 30, -40, 90])}), options:['bigger', 'smaller'], right:d > 90 ? 0 : 1, row:true, help:'Hold the corner of a piece of paper against it.'};
    return {ask:'What kind of angle is this?', pic, options:all, right:all.indexOf(kind), help:a.has('reflex') ? 'Acute is less than 90°. Obtuse is between 90° and 180°. Reflex is more than 180°.' : 'Acute is smaller than a right angle. Obtuse is bigger.'};
  };
  kinds.angleorder = (r) => { const ds = r.some([25, 45, 70, 90, 120, 150], 3), least = r.chance(.5), best = least ? Math.min(...ds) : Math.max(...ds); return {ask:`Which angle is the ${least ? 'smallest' : 'biggest'}?`, options:ds.map(d => P.angle(d, {turn:r.pick([0, 45, -30, 80]), r:r.pick([60, 92])})), names:ds.map((_, i) => 'angle ' + (i + 1)), right:ds.indexOf(best), pictures:true, help:'Look at how far it opens. The length of the lines does not matter.'}; };
  kinds.angleguess = (r, a) => { const d = r.pick(a.has('reflex') ? [30, 60, 90, 120, 150, 210, 270, 320] : [30, 60, 90, 120, 150]), near = [d - 60, d + 60, d + 120, d - 90, d + 90, 360 - d].filter(v => v > 10 && v < 350 && Math.abs(v - d) > 45); return {ask:'About how big is this angle?', pic:P.angle(d, {turn:r.pick([0, 20, -35])}), ...numberOptions(r, d, near, 4, {gap:60, min:10, form:v => v + '°'}), help:'A right angle is 90°. A straight line is 180°.'}; };
  kinds.protractor = (r, a) => { const d = r.int(3, 33) * 5; return d % 90 ? {ask:'How big is this angle?', pic:P.protractor(d), sum:'_°', answer:d, help:'Start from 0 on the flat line. Read round to the other line.'} : null; };
  kinds.missingangle = (r, a) => {
    const form = r.pick(a.list('on', ['line', 'point'])), v = () => r.int(4, 28) * 5 + (a.has('hard') ? r.int(1, 4) : 0);
    if (form === 'line') { const three = r.chance(.35), x = v(), y = three ? v() : 0, z = 180 - x - y; if (z < 20 || x < 20) return null; const parts = three ? [x, y, z] : [x, z]; return {ask:'What is the missing angle?', pic:P.fan(parts, [...parts.slice(0, -1).map(p => p + '°'), '?']), sum:'_°', answer:z, help:`Angles on a straight line add up to 180°. 180 − ${x}${three ? ' − ' + y : ''}.`}; }
    if (form === 'point') { const three = r.chance(.6), x = r.int(8, 32) * 5, y = three ? r.int(8, 28) * 5 : 0, z = 360 - x - y; if (z < 40 || z > 250) return null; const parts = three ? [x, y, z] : [x, z]; return {ask:'What is the missing angle?', pic:P.fan(parts, [...parts.slice(0, -1).map(p => p + '°'), '?'], {from:-30}), sum:'_°', answer:z, help:`Angles round a point add up to 360°. 360 − ${x}${three ? ' − ' + y : ''}.`}; }
    if (form === 'cross') { const x = r.int(7, 16) * 5, side = r.chance(.5); return {ask:'Two straight lines cross. What is the missing angle?', pic:P.crossing(x, side ? [x + '°', '', '?', ''] : [x + '°', '?', '', '']), sum:'_°', answer:side ? x : 180 - x, help:side ? 'Opposite angles are equal.' : `The two angles make a straight line. 180 − ${x}.`}; }
    if (form === 'triangle') { const x = r.int(6, 20) * 5, y = r.int(6, 18) * 5, z = 180 - x - y; if (z < 25 || x > 110) return null; const t = d => Math.tan(d * Math.PI / 180), w = 200, h = w / (1 / t(x) + 1 / t(y)), px = h / t(x); if (px < -40 || px > 240 || h > 260 || h < 40) return null; const right = x === 90 ? [0] : y === 90 ? [2] : z === 90 ? [1] : []; return {ask:'What is the missing angle?', pic:P.corners([[0, h], [px, 0], [w, h]], [x + '°', '?', y + '°'], {right}), sum:'_°', answer:z, help:`Angles in a triangle add up to 180°. 180 − ${x} − ${y}.`}; }
    if (form === 'isosceles') { const base = r.int(7, 16) * 5, top = 180 - 2 * base, ask = r.chance(.5), h = 100 * Math.tan(base * Math.PI / 180); if (top < 20) return null; return {ask:'The two marked sides are equal. What is the missing angle?', pic:P.corners([[0, h], [100, 0], [200, h]], ask ? [base + '°', '?', ''] : ['', top + '°', '?'], {ticks:[0, 1]}), sum:'_°', answer:ask ? top : base, help:ask ? `The bottom two angles are equal. 180 − ${base} − ${base}.` : `The bottom two angles are equal. 180 − ${top}, then halve it.`}; }
    const q = [[0, 100], [r.int(10, 40), 0], [r.int(150, 200), r.int(0, 20)], [r.int(180, 230), 100]], A = q.map((p, i) => { const m = q[(i + 3) % 4], n = q[(i + 1) % 4], ang = Math.atan2(m[1] - p[1], m[0] - p[0]) - Math.atan2(n[1] - p[1], n[0] - p[0]); return Math.round(((ang * 180 / Math.PI) + 720) % 360); }), fix = A.map(v => v > 180 ? 360 - v : v), last = 360 - fix[0] - fix[1] - fix[2];
    if (Math.abs(last - fix[3]) > 2 || last < 30) return null;
    return {ask:'What is the missing angle?', pic:P.corners(q, [fix[0] + '°', fix[1] + '°', fix[2] + '°', '?']), sum:'_°', answer:last, help:`Angles in a four-sided shape add up to 360°. Add the three you know: ${fix[0] + fix[1] + fix[2]}.`};
  };
  kinds.polygonangle = (r) => { const [name, n] = r.pick([['equilateral triangle', 3], ['square', 4], ['regular pentagon', 5], ['regular hexagon', 6], ['regular octagon', 8]]), t = (n - 2) * 180; return r.chance(.5) ? {ask:`The angles in a ${n}-sided shape add up to ${show(t)}°. How big is each angle in ${AN(name)}?`, sum:'_°', answer:t / n, help:`They are all equal. ${show(t)} ÷ ${n}.`} : {ask:n === 3 ? 'What do the angles in a triangle add up to?' : `This shape has ${n} sides. It can be cut into ${n - 2} triangles. What do its angles add up to?`, sum:'_°', answer:t, help:n === 3 ? 'Tear the corners off a paper triangle. Side by side, they make a straight line.' : `Each triangle is 180°. ${n - 2} × 180.`}; };

  // ---------- Grids ----------

  const pt = (r, x0, x1, y0, y1) => [r.int(x0, x1), r.int(y0, y1)];
  const size = a => a.has('four') ? {x0:-5, x1:5, y0:-5, y1:5} : {x0:0, x1:a.num('size', 6), y0:0, y1:a.num('size', 6)};
  const pair = ([x, y]) => `(${show(x)}, ${show(y)})`;
  kinds.coords = (r, a) => {
    const g = size(a), [x, y] = pt(r, g.x0, g.x1, g.y0, g.y1);
    if (x === y || a.has('four') && x > 0 && y > 0 && r.chance(.7) || !x && r.chance(.7)) return null;
    if (a.has('tap')) return {how:'plot', ask:`Tap the point ${pair([x, y])}.`, pic:P.grid({...g, tap:true}), answer:[x, y], help:'Go along first. Then go up or down.'};
    return {ask:'Where is point A?', pic:P.grid({...g, points:[[x, y, 'A']]}), sum:'(_, _)', answer:[x, y], at:[x, y], help:'Go along first. Then go up or down.', negative:a.has('four')};
  };
  kinds.translate = (r, a) => {
    const g = size(a), [x, y] = pt(r, g.x0, g.x1, g.y0, g.y1), dx = r.int(-4, 4), dy = r.int(-4, 4), p = [x + dx, y + dy];
    if (!dx || !dy || p[0] < g.x0 || p[0] > g.x1 || p[1] < g.y0 || p[1] > g.y1) return null;
    const move = `${Math.abs(dx)} ${dx > 0 ? 'right' : 'left'} and ${Math.abs(dy)} ${dy > 0 ? 'up' : 'down'}`;
    if (a.has('say')) { const o = [move, `${Math.abs(dx)} ${dx > 0 ? 'left' : 'right'} and ${Math.abs(dy)} ${dy > 0 ? 'up' : 'down'}`, `${Math.abs(dy)} ${dx > 0 ? 'right' : 'left'} and ${Math.abs(dx)} ${dy > 0 ? 'up' : 'down'}`]; if (Math.abs(dx) === Math.abs(dy)) return null; return {ask:'A moves to B. How did it move?', pic:P.grid({...g, points:[[x, y, 'A'], [...p, 'B']]}), ...textOptions(r, o[0], o.slice(1), 3), help:'Count the squares across first. Then count up or down.'}; }
    return {ask:`A moves ${move}. Where is it now?`, pic:P.grid({...g, points:[[x, y, 'A']]}), sum:'(_, _)', answer:p, negative:a.has('four'), help:'Left and right change the first number. Up and down change the second.'};
  };
  kinds.reflect = (r, a) => {
    if (a.has('four')) { const [x, y] = pt(r, -5, 5, -5, 5), over = r.pick(['x', 'y']); if (!x || !y || Math.abs(x) === Math.abs(y) && r.chance(.6)) return null; return {ask:`A is reflected in the ${over}-axis. Where does it land?`, pic:P.grid({x0:-5, x1:5, y0:-5, y1:5, points:[[x, y, 'A']]}), sum:'(_, _)', answer:over === 'x' ? [x, -y] : [-x, y], negative:true, help:over === 'x' ? 'The x-axis goes across. A flips over it, so up becomes down.' : 'The y-axis goes up. A flips over it, so left becomes right.'}; }
    const n = a.num('size', 8), up = r.chance(.5), m = r.int(3, n - 3), [x, y] = pt(r, 0, n, 0, n), p = up ? [2 * m - x, y] : [x, 2 * m - y];
    if (p.some(v => v < 0 || v > n) || (up ? x === m : y === m)) return null;
    return {ask:'A is reflected in the red line. Where does it land?', pic:P.grid({x1:n, y1:n, points:[[x, y, 'A']], lines:[up ? {x:m} : {y:m}]}), sum:'(_, _)', answer:p, help:'Count the squares from A to the line. Go the same distance past it.'};
  };
  kinds.corner = (r, a) => { // the missing corner of a rectangle or parallelogram
    const g = size(a), [x, y] = pt(r, g.x0, g.x1 - 2, g.y0, g.y1 - 2), w = r.int(2, g.x1 - x), h = r.int(2, g.y1 - y), lean = a.has('lean') ? r.int(1, 2) : 0;
    if (x + w + lean > g.x1 || w === h && lean) return null;
    const p = [[x, y], [x + w, y], [x + w + lean, y + h], [x + lean, y + h]], i = r.int(0, 3), names = ['A', 'B', 'C'];
    return {ask:`A, B and C are three corners of a ${lean ? 'parallelogram' : w === h ? 'square' : 'rectangle'}. Where is the fourth corner?`, pic:P.grid({...g, points:p.filter((_, j) => j !== i).map((q, j) => [...q, names[j]])}), sum:'(_, _)', answer:p[i], negative:a.has('four'), help:lean ? 'Opposite sides are parallel and the same length.' : 'It lines up with one corner across and one corner up or down.'};
  };

  // ---------- Perimeter, area and volume ----------

  kinds.countarea = (r, a) => {
    const w = r.int(3, 5), h = r.int(2, 4), n = r.int(...a.range('n', 5, 14)), cells = new Set(['0,0']);
    for (let i = 0; cells.size < n && i < 200; i++) { const [x, y] = r.pick([...cells]).split(',').map(Number), [dx, dy] = r.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]); if (x + dx >= 0 && x + dx <= w && y + dy >= 0 && y + dy <= h) cells.add(`${x + dx},${y + dy}`); }
    const on = [...cells].map(c => c.split(',').map(Number)), minX = Math.min(...on.map(c => c[0])), minY = Math.min(...on.map(c => c[1])), at = on.map(([x, y]) => [x - minX, y - minY]);
    if (cells.size !== n) return null;
    const cols = Math.max(...at.map(c => c[0])) + 1, rows = Math.max(...at.map(c => c[1])) + 1;
    if (a.has('halves')) { // a few squares are only half covered
      const top = at.filter(([x, y]) => !at.some(([p, q]) => p === x && q === y - 1)), some = r.some(top, 2 * r.int(1, Math.floor(top.length / 2) || 1)), half = some.map(([x, y]) => [x, y]);
      if (half.length < 2 || half.length % 2 || half.length > at.length - 2) return null;
      return {ask:'About how many squares does the shape cover?', pic:P.squares(at.filter(c => !half.includes(half.find(h => h[0] === c[0] && h[1] === c[1]))), {cols, rows, half}), answer:n - half.length / 2, help:'Count the whole squares. Two halves make one more.'};
    }
    if (a.text('ask') === 'perimeter') { const on2 = new Set(at.map(String)), edge = sum(at.map(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([p, q]) => !on2.has([x + p, y + q].join())).length)); return {ask:'Each square is 1 cm wide. How far is it all the way round the shape?', pic:P.squares(at, {cols, rows}), sum:'_ cm', answer:edge, help:'Go round the outside. Count each side of a square.'}; }
    return {ask:'How many squares does the shape cover?', pic:P.squares(at, {cols, rows}), answer:n, help:'Count the squares row by row.'};
  };
  kinds.rectangle = (r, a) => {
    const w = r.int(...a.range('w', 3, 12)), h = r.int(...a.range('h', 2, 9)), unit = r.pick(a.list('unit', ['cm'])), form = r.pick(a.list('ask', ['perimeter', 'area']));
    if (w <= h && !a.has('square')) return null;
    const box = (p, q) => P.figure([[0, 0, p], [w, 0, q], [w, h, ''], [0, h, '']]);
    if (form === 'perimeter') return {ask:'What is the perimeter?', pic:box(`${w} ${unit}`, `${h} ${unit}`), sum:`_ ${unit}`, answer:2 * (w + h), help:`Add all four sides: ${w} + ${h} + ${w} + ${h}.`};
    if (form === 'area') return {ask:'What is the area?', pic:box(`${w} ${unit}`, `${h} ${unit}`), sum:`_ ${unit}²`, answer:w * h, help:`Area is length times width: ${w} × ${h}.`};
    if (form === 'side') return {ask:`The perimeter is ${2 * (w + h)} ${unit}. How long is the missing side?`, pic:box('?', `${h} ${unit}`), sum:`_ ${unit}`, answer:w, help:`Two sides are ${h}. Take them away, then halve what is left.`};
    return {ask:`The area is ${w * h} ${unit}². How long is the missing side?`, pic:box('?', `${h} ${unit}`), sum:`_ ${unit}`, answer:w, help:`What times ${h} makes ${w * h}?`};
  };
  kinds.compound = (r, a) => { // an L shape
    const W = r.int(5, 12), H = r.int(5, 10), w = r.int(2, W - 2), h = r.int(2, H - 2), form = r.pick(a.list('ask', ['perimeter', 'area'])), unit = r.pick(a.list('unit', ['cm'])), n = v => `${v} ${unit}`;
    const pic = P.figure([[0, 0, n(W)], [W, 0, n(h)], [W, h, a.has('all') ? n(W - w) : '', 'inside'], [w, h, a.has('all') ? n(H - h) : ''], [w, H, n(w)], [0, H, n(H)]]);
    if (Math.abs(W - w - w) > 7 || W - w < 2 || a.has('all') && Math.min(W - w, H - h) < 3) return null; // room for every label
    return form === 'perimeter' ? {ask:'What is the perimeter?', pic, sum:`_ ${unit}`, answer:2 * (W + H), help:`Work out any missing sides first: ${W} − ${w} = ${W - w} and ${H} − ${h} = ${H - h}.`} : {ask:'What is the area?', pic, sum:`_ ${unit}²`, answer:W * h + w * (H - h), help:`Cut it into two rectangles: ${W} × ${h} and ${w} × ${H - h}.`};
  };
  kinds.regularperimeter = (r) => { const [name, n] = r.pick([['square', 4], ['equilateral triangle', 3], ['pentagon', 5], ['hexagon', 6], ['octagon', 8]]), s = r.int(2, 12), back = r.chance(.4); return back ? {ask:`${cap(AN(/square|tri/.test(name) ? name : 'regular ' + name))} has a perimeter of ${n * s} cm. How long is each side?`, pic:P.shape(name), sum:'_ cm', answer:s, around:[n, s, 1], help:`All ${n} sides are equal. ${n * s} ÷ ${n}.`} : {ask:`Each side of this ${/square|tri/.test(name) ? name : 'regular ' + name} is ${s} cm. What is its perimeter?`, pic:P.shape(name), sum:'_ cm', answer:n * s, around:[n, s, 0], help:`${n} sides of ${s} cm.`}; };
  kinds.slantarea = (r, a) => { const kind = r.pick(a.list('of', ['triangle', 'parallelogram'])), b = r.int(4, 12), h = r.int(3, 9); if (kind === 'triangle' && b * h % 2) return null; return {ask:'What is the area?', pic:P.heightShape(kind, b, h, kind === 'parallelogram' && r.chance(.5) ? {slant:Math.max(h + 1, Math.round(Math.hypot(b * .3, h)))} : {}), sum:'_ cm²', answer:kind === 'triangle' ? b * h / 2 : b * h, help:kind === 'triangle' ? `Half of base times height. Half of ${b} × ${h}.` : `Base times height: ${b} × ${h}. Use the dashed line, not the sloping side.`}; };
  kinds.samearea = (r, a) => { // same area, different perimeter
    const n = r.pick([12, 16, 18, 20, 24, 30, 36]), f = Maths.factorsOf(n).filter(d => d * d <= n), x = r.pick(f), y = n / x, wrong = r.shuffle([[x + 1, y], [x, y + 1], [x + 1, y + 1], [x + 2, y - 1], [x, y - 1]].filter(([p, q]) => q > 0 && p * q !== n)), o = r.shuffle([[x, y], ...wrong.slice(0, 2)]);
    return r.chance(.5) ? {ask:`Which rectangle has an area of ${n} cm²?`, options:o.map(([p, q]) => `${q} cm by ${p} cm`), right:o.findIndex(([p, q]) => p * q === n), help:'Times the two sides together.'} : {ask:`Two rectangles both have an area of ${n} cm². Do they have to have the same perimeter?`, options:['yes', 'no'], right:1, row:true, help:`Try ${n} by 1. Then try ${n / f[f.length - 1]} by ${f[f.length - 1]}.`, why:`${n} by 1 is ${2 * (n + 1)} cm round. ${n / f[f.length - 1]} by ${f[f.length - 1]} is ${2 * (n / f[f.length - 1] + f[f.length - 1])} cm.`};
  };
  kinds.volume = (r, a) => { const l = r.int(2, 5), w = r.int(2, 4), h = r.int(2, 4); if (a.has('count')) return {ask:'How many small cubes make this shape?', pic:P.cubes(l, w, h), answer:l * w * h, help:`One layer is ${l} × ${w} = ${l * w}. There are ${h} layers.`}; const k = r.int(2, 10); return {ask:'What is the volume?', pic:P.cubes(l + k, w + 1, h + 1, {names:[`${l + k} cm`, `${w + 1} cm`, `${h + 1} cm`]}), sum:'_ cm³', answer:(l + k) * (w + 1) * (h + 1), help:`Length × width × height: ${l + k} × ${w + 1} × ${h + 1}.`}; };
  kinds.circle = (r, a) => {
    const part = r.pick(['radius', 'diameter', 'circumference']), n = r.int(2, 15), form = r.pick(a.list('ask', ['name', 'length']));
    if (form === 'name') return {ask:'What is the red part called?', pic:P.circleParts(part), ...textOptions(r, part, ['radius', 'diameter', 'circumference'], 3), help:'The radius goes from the middle to the edge. The diameter goes all the way across.'};
    return r.chance(.5) ? {ask:`The radius is ${n} cm. What is the diameter?`, pic:P.circleParts('radius', n + ' cm'), sum:'_ cm', answer:2 * n, help:'The diameter is twice the radius.'} : {ask:`The diameter is ${2 * n} cm. What is the radius?`, pic:P.circleParts('diameter', 2 * n + ' cm'), sum:'_ cm', answer:n, help:'The radius is half the diameter.'};
  };

  // ---------- Charts and averages ----------

  // What a chart is about, and how to ask about it. [x] and [y] are two of the groups.
  const chose = (title, of, thing) => ({title, of, read:'How many children chose [x]?', more:'How many more children chose [x] than [y]?', fewer:'How many fewer children chose [y] than [x]?', both:'How many children chose [x] or [y]?', total:'How many children is that altogether?', most:`Which ${thing} did the most children choose?`, least:`Which ${thing} did the fewest children choose?`});
  const TOPICS = [chose('Favourite fruit', ['Apple', 'Pear', 'Plum', 'Grape'], 'fruit'), chose('Favourite colour', ['Red', 'Blue', 'Green', 'Pink'], 'colour'),
    {title:'How we get to school', of:['Car', 'Bus', 'Bike', 'Train'], read:'How many children come by [x]?', more:'How many more children come by [x] than by [y]?', fewer:'How many fewer children come by [y] than by [x]?', both:'How many children come by [x] or [y]?', total:'How many children is that altogether?', most:'How do the most children get to school?', least:'How do the fewest children get to school?'},
    {title:'Birds in the garden', of:['Robins', 'Crows', 'Doves', 'Wrens'], read:'How many [x] were there?', more:'How many more [x] than [y] were there?', fewer:'How many fewer [y] than [x] were there?', both:'How many [x] and [y] were there altogether?', total:'How many birds were there altogether?', most:'Which bird was seen the most?', least:'Which bird was seen the least?'},
    {title:'Books we read', of:['Mon', 'Tue', 'Wed', 'Thu'], named:['Monday', 'Tuesday', 'Wednesday', 'Thursday'], read:'How many books were read on [x]?', more:'How many more books were read on [x] than on [y]?', fewer:'How many fewer books were read on [y] than on [x]?', both:'How many books were read on [x] and [y] together?', total:'How many books were read altogether?', most:'On which day were the most books read?', least:'On which day were the fewest books read?'}];
  function data(r, a, top, grain) {
    const t = r.pick(a.same.some(TOPICS, 2)), n = a.num('groups', 4), v = list(n, () => r.int(1, Math.floor(top / grain)) * grain);
    return new Set(v).size < n ? null : [t, t.of.slice(0, n).map((name, i) => [name, v[i], t.named ? t.named[i] : name.toLowerCase()])];
  }
  function askData(r, a, t, d) { // one question about a set of named amounts
    const form = r.pick(a.list('ask', ['read', 'most', 'more', 'total'])), [x, y] = r.some(d, 2), best = [...d].sort((p, q) => q[1] - p[1]), put = (text, p, q) => text.replace('[x]', `[${p[2]}]`).replace('[y]', q ? `[${q[2]}]` : '');
    if (form === 'read') return {ask:put(t.read, x), answer:x[1], stat:['read', x[0]], help:`Find ${x[2]} first.`};
    if (form === 'most') { const least = r.chance(.5); return {ask:least ? t.least : t.most, options:d.map(p => p[0]), right:d.indexOf(least ? best[best.length - 1] : best[0]), stat:[least ? 'least' : 'most'], help:`Look for the ${least ? 'smallest' : 'biggest'} amount.`}; }
    if (form === 'more') { const [p, q] = x[1] > y[1] ? [x, y] : [y, x]; return {ask:put(r.chance(.3) ? t.fewer : t.more, p, q), answer:p[1] - q[1], stat:['more', p[0], q[0]], help:`${p[1]} take away ${q[1]}.`, helpSay:'Read both numbers. Then take away.'}; }
    if (form === 'both') return {ask:put(t.both, x, y), answer:x[1] + y[1], stat:['both', x[0], y[0]], help:`${x[1]} add ${y[1]}.`, helpSay:'Read both numbers. Then add.'};
    return {ask:t.total, answer:sum(d.map(p => p[1])), stat:['total'], help:`Add them all: ${d.map(p => p[1]).join(' + ')}.`, helpSay:'Read every number. Then add them all.'};
  }
  const chart = (max, grain, pic, tip) => (r, a) => {
    const g = a.num('grain', grain), top = a.num('max', max), got = data(r, a, top, g);
    if (!got) return null;
    const [t, d] = got, q = askData(r, a, t, d), p = pic(d, a, g, top, r);
    return p && {...q, pic:p, data:d, title:t.title, help:tip && q.stat[0] === 'read' ? tip(a, g) : q.help};
  };
  kinds.tally = chart(14, 1, d => P.tally(d), () => 'Each bundle is 5. Count the bundles, then the ones left over.');
  kinds.blockchart = chart(8, 1, d => P.blockDiagram(d), () => 'Count the blocks in that column.');
  kinds.pictogram = chart(8, 1, (d, a, g, top, r) => { const key = a.num('key', 1); return d.some(p => p[1] / key > 7 || p[1] % key && p[1] % key !== key / 2) ? null : P.pictogram(d, {of:a.same.pick(['star', 'ball', 'flower', 'leaf']), key}); }, a => a.has('key') ? `Each picture stands for ${a.num('key')}. Half a picture is ${a.num('key') / 2}.` : 'Count the pictures in that row.');
  kinds.barchart = chart(20, 1, (d, a, g, top) => P.bars(d, {step:a.num('step', g), every:a.num('every', 2), max:top}), a => 'Look across from the top of the bar to the numbers.');
  kinds.tabledata = chart(20, 1, d => P.table([['', 'How many'], ...d.map(p => p.slice(0, 2))]), () => 'Find the right row and read across.');
  kinds.twoway = (r, a) => { // a table with rows and columns
    const rows = a.same.pick([['Year 3', 'Year 4', 'Year 5'], ['Mon', 'Tue', 'Wed'], ['Red team', 'Blue team', 'Gold team']]), cols = a.same.pick([['Boys', 'Girls'], ['Morning', 'Evening'], ['Home', 'Away']]), v = rows.map(() => cols.map(() => r.int(4, a.num('max', 30)))), y = r.int(0, 2), x = r.int(0, 1), low = t => /^(Mon|Tue|Wed)$|Year/.test(t) ? t : t.toLowerCase();
    const pic = hide => P.table([['', ...cols, 'Total'], ...rows.map((n, i) => [n, ...v[i].map((c, j) => i === y && j === hide ? '?' : c), hide != null && i === y || hide == null && i !== y ? sum(v[i]) : hide == null ? '?' : sum(v[i])])]);
    return r.chance(.5) ? {ask:'What is the missing number?', pic:pic(x), answer:v[y][x], cells:[v[y][1 - x], sum(v[y])], help:`Take ${v[y][1 - x]} away from the total.`} : {ask:'What is the missing total?', pic:pic(null), answer:sum(v[y]), cells:[...v[y], '+'], help:`Add along the row: ${v[y].join(' + ')}.`};
  };
  kinds.linegraph = (r, a) => {
    const [names, unit, word, step, every, max, title] = a.same.pick([[['6am', '9am', 'noon', '3pm', '6pm'], '°C', 'temperature', 1, 5, 20, 'One day in spring'], [['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 'cm', 'height', 1, 5, 20, 'A bean plant growing'], [['1', '2', '3', '4', '5'], 'km', 'distance', 1, 5, 20, 'A long walk']]), grow = word !== 'temperature';
    let at = r.int(2, 6); const v = names.map((_, i) => { if (i) at = grow ? at + r.int(1, 4) : Math.max(1, Math.min(19, at + (i < 4 ? r.int(1, 5) : -r.int(2, 6)))); return at; });
    if (Math.max(...v) > max) return null;
    const d = names.map((n, i) => [n, v[i]]), pic = P.graph(d, {step, every, max, y:unit, x:word === 'distance' ? 'hours' : ''}), i = r.int(0, 4), j = r.int(0, 4), full = n => DAYS.find(d => d.startsWith(n)) || n, when = n => word === 'distance' ? `after ${n} ${n === '1' ? 'hour' : 'hours'}` : /noon|am|pm/.test(n) ? `at [${n}]` : `on [${full(n)}]`, form = r.pick(a.list('ask', ['read', 'change', 'when']));
    if (form === 'read') return {ask:`What is the ${word} ${when(names[i])}?`, pic, title, sum:`_ ${unit}`, answer:v[i], data:d, stat:['read', names[i]], help:'Go up from the bottom to the line. Then look across.'};
    if (form === 'when') { const three = [i, ...r.some([0, 1, 2, 3, 4].filter(k => k !== i), 2)].sort((x, y) => x - y); return new Set(v).size < 5 ? null : {ask:`When is the ${word} ${v[i]} ${unit}?`, pic, title, options:three.map(k => word === 'distance' ? names[k] + (names[k] === '1' ? ' hour' : ' hours') : names[k]), right:three.indexOf(i), data:d, stat:['when', v[i]], help:'Go across from the side to the line. Then look down.'}; }
    if (i >= j || v[i] === v[j]) return null;
    return {ask:`How much does the ${word} ${v[j] > v[i] ? 'go up' : 'go down'} from ${word === 'distance' ? when(names[i]).replace('after ', '') + ' to ' + when(names[j]).replace('after ', '') : `[${full(names[i])}] to [${full(names[j])}]`}?`, pic, title, sum:`_ ${unit}`, answer:Math.abs(v[j] - v[i]), data:d, stat:['gap', names[i], names[j]], help:'Read both points. Then find the difference.'};
  };
  kinds.piechart = (r, a) => {
    const total = r.pick([20, 24, 40, 60, 80, 100, 120, 200]), sets = [[1/2, 1/4, 1/4], [1/4, 1/4, 1/2], [1/2, 1/4, 1/8, 1/8], [1/4, 1/4, 1/4, 1/4].slice(0, 0), [3/4, 1/4], [1/3, 1/3, 1/3].slice(0, 0), [1/2, 1/3, 1/6]].filter(s => s.length), s = r.shuffle(r.pick(sets)), about = a.same.pick(TOPICS.slice(0, 2)), topic = about.of, title = about.title, v = s.map(p => p * total);
    if (v.some(x => Math.abs(x - Math.round(x)) > 1e-9)) return null;
    const d = s.map((p, i) => [topic[i], Math.round(p * total)]), pic = P.pieChart(d, total), i = r.int(0, s.length - 1), name = {2:'half', 4:'a quarter', 8:'an eighth', 3:'a third', 6:'a sixth'}[Math.round(1 / s[i])] || 'three quarters', low = topic[i].toLowerCase();
    if (r.chance(.3)) return {ask:`What fraction of the chart is [${low}]?`, pic, title, ...textOptions(r, `{${s[i] === .75 ? '3/4' : '1/' + Math.round(1 / s[i])}}`, ['{1/2}', '{1/4}', '{1/3}', '{1/8}', '{3/4}'], 3), help:'A half turn is half. A quarter turn is a quarter.'};
    return r.chance(.7) ? {ask:`${total} people were asked. How many chose [${low}]?`, pic, title, answer:v[i], help:`The ${low} part is ${name}. What is ${name} of ${total}?`} : {ask:`${v[i]} people chose [${low}]. How many people were asked altogether?`, pic, title, answer:total, help:`The ${low} part is ${name} of everyone.`};
  };
  kinds.mean = (r, a) => {
    const n = r.int(3, 5), v = list(n, () => r.int(1, a.num('max', 20))), t = sum(v), m = t / n;
    if (!Number.isInteger(m) || new Set(v).size < 2) return null;
    if (a.has('back')) { const x = v[n - 1]; return {ask:`The mean of ${n} numbers is ${m}. ${n - 1 === 2 ? 'Two' : n - 1 === 3 ? 'Three' : 'Four'} of them are ${join(v.slice(0, -1))}. What is the other one?`, answer:x, help:`They must add up to ${n} × ${m} = ${t}.`}; }
    return {ask:'What is the mean?', sum:v.join(', ') + '\n_', say:`What is the mean of ${join(v.map(String))}?`, answer:m, help:`Add them up: ${t}. There are ${n} numbers, so divide by ${n}.`, helpSay:'Add them all up. Then divide by how many there are.'};
  };

  Object.assign(Maths, {spokenTime, SOLID, SIDES, LINES, DAYS, MONTHS, LENGTH, angleKind});
  if (typeof module === 'object') module.exports = Maths;
})();
