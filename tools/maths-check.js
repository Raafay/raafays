// Checks the maths questions. make.js runs this on every version of every question.
//
// It works each answer out again in its own way: from the words of the question, from the
// sum with the answer put in, or by measuring the drawing. It never trusts the working
// inside the question itself. If it cannot check a question it says so.
"use strict";

const num = t => Number(String(t).replace(/,/g, "").replace("−", "-"));
const near = (a, b, by = 1e-9) => Math.abs(a - b) <= by;
const sum = l => l.reduce((a, b) => a + b, 0);
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);

// ---------- Working out a line of maths ----------

const UNIT = { mm: .001, cm: .01, m: 1, km: 1000, g: .001, kg: 1, ml: .001, litre: 1, litres: 1, seconds: 1, minutes: 60, minute: 60, hours: 3600, hour: 3600, days: 86400, day: 86400, weeks: 604800, week: 604800, months: 1, month: 1, years: 12, year: 12 };
// Reads a side of a sum, such as "3 + {1/2} × 4" or "2 m 40 cm", with letters given in "let".
function value(text, letters = {}) {
  const t = [...text.matchAll(/\{(?:(\S+) )?(\S+)\/(\S+)\}|£?−?\d[\d,]*(?:\.\d+)?|[a-zA-Z]+|[+−×÷()²³%]/g)].map(m => m[3] ? { v: (m[1] ? num(m[1]) : 0) + num(m[2]) / num(m[3]) } : /\d/.test(m[0]) ? { v: num(m[0].replace("£", "")), minus: m[0].includes("−") } : { op: m[0] });
  let i = 0;
  const peek = () => t[i]?.op;
  function atom() {
    let x = t[i++];
    if (!x) throw Error("nothing to read in " + text);
    let v;
    if (x.op === "(") { v = add(); if (t[i++]?.op !== ")") throw Error("bracket"); }
    else if (x.op === "−") return -atom();
    else if (x.op) { if (!(x.op in letters)) throw Error("letter " + x.op + " in " + text); v = letters[x.op]; }
    else v = x.v;
    for (;;) {
      if (peek() === "²") { v = v * v; i++; } else if (peek() === "³") { v = v ** 3; i++; } else if (peek() === "%") { v /= 100; i++; }
      else if (peek() in letters && t[i].op.length === 1) { v *= letters[t[i++].op]; } // 3n
      else if (peek() in UNIT) { v *= UNIT[t[i++].op]; if (t[i] && !t[i].op) v += atom(); } // 2 m 40 cm
      else if (peek() === "p") { v /= 100; i++; } else break;
    }
    return v;
  }
  function times() { let v = atom(); while (peek() === "×" || peek() === "÷") { const o = t[i++].op, w = atom(); v = o === "×" ? v * w : v / w; } return v; }
  function add() { let v = times(); for (;;) { if (peek() === "+") { i++; v += times(); } else if (peek() === "−") { i++; v -= times(); } else if (t[i] && !t[i].op && t[i].minus) { v += times(); } else break; } return v; }
  const v = add();
  if (i < t.length) throw Error("could not read all of " + text);
  return v;
}
const filled = q => { let i = 0; return (q.sum || "").replace(/_/g, () => String([].concat(q.answer)[i++]).replace("-", "−")); };

// The sum with the answer put in has to be true.
function sumHolds(q) {
  const line = filled(q).split("\n")[0];
  const rest = /^([\d,]+) ÷ ([\d,]+) = ([\d,]+) r (\d+)$/.exec(line);
  if (rest) { const [, n, by, a, b] = rest.map(num); return n === by * a + b && b < by; }
  const miles = /^([\d.,]+) (miles|km) = ([\d.,]+) (miles|km)$/.exec(line);
  if (miles) return near(num(miles[1]) * (miles[2] === "km" ? 5 / 8 : 1), num(miles[3]) * (miles[4] === "km" ? 5 / 8 : 1));
  const sides = line.split(" = ");
  if (sides.length < 2) return null;
  const v = sides.map(s => value(s));
  return v.every(x => near(x, v[0], 1e-7 * Math.max(1, Math.abs(v[0]))));
}
function steady(q) { // numbers that go up or down by the same amount
  const list = filled(q).split(", ").map(t => value(t));
  return list.length > 2 && list.every((v, i) => i < 2 || near(v - list[i - 1], list[1] - list[0], 1e-7));
}

// ---------- Reading a drawing ----------

const attr = (tag, name) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag); return m && m[1]; };
const all = (svg, re) => [...svg.matchAll(re)].map(m => m[0]);
const count = (svg, cls) => all(svg, new RegExp(`class="${cls}"`, "g")).length;
const texts = svg => [...svg.matchAll(/<text(?: fill="[^"]*")? x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map(m => ({ x: +m[1], y: +m[2], size: +m[3], t: m[4] }));
const isNumber = t => /^−?\d[\d,]*(\.\d+)?$/.test(t);
// From a few labels at known places, find the value at any place in between.
function scale(points) {
  if (points.length < 2) throw Error("not enough labels to read the scale");
  const n = points.length, mx = sum(points.map(p => p[0])) / n, my = sum(points.map(p => p[1])) / n, k = sum(points.map(p => (p[0] - mx) * (p[1] - my))) / sum(points.map(p => (p[0] - mx) ** 2));
  if (points.some(([x, y]) => !near(my + k * (x - mx), y, Math.abs(k) * 1.2 + 1e-6))) throw Error("the labels are not evenly spaced");
  return x => my + k * (x - mx);
}
const path = d => [...d.matchAll(/([ML])?\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(m => [+m[2], +m[3]]);
const polygonOf = svg => path(/<path d="(M[^"]*Z)" fill="#/.exec(svg)[1]);
const angleAt = (p, a, b) => { const u = Math.atan2(a[1] - p[1], a[0] - p[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]), d = Math.abs(u - v) * 180 / Math.PI; return d > 180 ? 360 - d : d; };

// How many ways a shape folds onto itself.
function mirrorLines(points) {
  // Points along the edge, compared with their reflections.
  const cx = sum(points.map(p => p[0])) / points.length, cy = sum(points.map(p => p[1])) / points.length;
  let area = 0, gx = 0, gy = 0;
  points.forEach((p, i) => { const q = points[(i + 1) % points.length], c = p[0] * q[1] - q[0] * p[1]; area += c; gx += (p[0] + q[0]) * c; gy += (p[1] + q[1]) * c; });
  gx /= 3 * area; gy /= 3 * area;
  const found = [];
  for (let a = 0; a < 180; a += .5) {
    const c = Math.cos(2 * a * Math.PI / 180), s = Math.sin(2 * a * Math.PI / 180);
    if (points.every(([x, y]) => { const X = gx + (x - gx) * c + (y - gy) * s, Y = gy + (x - gx) * s - (y - gy) * c; return points.some(([p, q]) => Math.hypot(p - X, q - Y) < 1.6); })) { found.push(a); a += 6; }
  }
  // 0° and 180° are the same line.
  return found.length > 1 && found[0] + 180 - found.at(-1) < 6 ? found.length - 1 : found.length;
}
// Fold six squares round a cube and see whether every face is covered once.
function foldsToCube(cells) {
  if (cells.length !== 6) return false;
  const has = new Set(cells.map(String)), seen = new Set(), faces = new Set();
  // The cube rolls over the flat pattern. State: which face is down, and which faces are north and east.
  const go = ([x, y], down, north, east) => {
    if (seen.has(x + "," + y)) return;
    seen.add(x + "," + y); faces.add(down);
    const up = 5 - down, south = 5 - north, west = 5 - east;
    if (has.has(x + 1 + "," + y)) go([x + 1, y], east, north, up);
    if (has.has(x - 1 + "," + y)) go([x - 1, y], west, north, down);
    if (has.has(x + "," + (y - 1))) go([x, y - 1], north, up, east);
    if (has.has(x + "," + (y + 1))) go([x, y + 1], south, down, east);
  };
  go(cells[0], 0, 1, 2);
  return seen.size === 6 && faces.size === 6;
}

// ---------- Reading words ----------

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function fromWords(t) {
  let total = 0, part = 0;
  for (const w of t.toLowerCase().replace(/,/g, "").split(/[ -]/)) {
    if (w === "and") continue;
    if (ONES.includes(w)) part += ONES.indexOf(w); else if (TENS.includes(w)) part += (TENS.indexOf(w) + 2) * 10; else if (w === "hundred") part *= 100;
    else if (w === "thousand") { total += part * 1000; part = 0; } else if (w === "million") { total += part * 1e6; part = 0; } else return NaN;
  }
  return total + part;
}
function fromRoman(t) { const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; return [...t].reduce((n, c, i) => n + (v[c] < (v[t[i + 1]] || 0) ? -v[c] : v[c]), 0); }
const NAMED = { "one half": 1 / 2, half: 1 / 2, "one quarter": 1 / 4, "two quarters": 1 / 2, "three quarters": 3 / 4, "one third": 1 / 3, "two thirds": 2 / 3, "the whole": 1 };
const amount = t => t in NAMED ? NAMED[t] : value(t.replace("half", "{1/2}"));
const minutesOf = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
function clockWords(t) { // "quarter to 9" in minutes past 12
  let m = /^(\d+) o’clock$/.exec(t); if (m) return m[1] % 12 * 60;
  m = /^(half|quarter|\d+(?: minutes?)?) (past|to) (\d+)$/.exec(t); if (!m) return NaN;
  const n = m[1] === "half" ? 30 : m[1] === "quarter" ? 15 : parseInt(m[1]);
  return (m[3] % 12 * 60 + (m[2] === "past" ? n : -n) + 720) % 720;
}
const DAYS = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" "), MONTHS = "January February March April May June July August September October November December".split(" ");
const SIDES = { triangle: 3, "right-angled triangle": 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, heptagon: 7, octagon: 8, decagon: 10, parallelogram: 4, rhombus: 4, trapezium: 4, kite: 4 };

// ---------- One checker for each kind of question ----------
// Each gives back true when the answer is right. Kinds that are plain sums need none.

const A = q => num([].concat(q.answer)[0]);
const only = (q, test) => q.options.filter(test).length === 1 && test(q.options[q.right]); // one right choice and no more
const chosen = q => q.options[q.right];
const picks = (q, v) => q.how === "pick" && !q.pictures ? num(chosen(q)) === v && new Set(q.options).size === q.options.length : A(q) === v;

const handNumber = svg => { // the time a drawn clock shows
  const [h, m] = [/hand hour" transform="rotate\(([\d.]+)/, /hand minute" transform="rotate\(([\d.]+)/].map(re => +re.exec(svg)[1]);
  const minute = m / 6, hour = (h - minute / 2) / 30;
  if (!near(hour, Math.round(hour), .02)) throw Error("the two hands do not agree");
  return Math.round(hour) % 12 * 60 + Math.round(minute);
};
const lineReader = svg => { const base = +/M[\d.]+ ([\d.]+)L[\d.]+ \1/.exec(svg)[1], ends = /from (\S+) to (\S+)"/.exec(svg), labels = texts(svg).filter(t => near(t.y, base + 27, 1) && isNumber(t.t)).map(t => [t.x, num(t.t)]); return { at: scale(labels.length > 1 ? labels : [[22, num(ends[1])], [338, num(ends[2])]]), base }; };
const arrowX = svg => +/M([\d.]+) [\d.]+v-22m-7 14 7 9 7-9/.exec(svg)[1];
const gridReader = svg => { const t = texts(svg).filter(x => isNumber(x.t)), low = Math.max(...t.map(x => x.y)); const xs = t.filter(x => t.filter(o => near(o.y, x.y, .2)).length > 3 && !near(x.x, t.filter(o => o !== x && near(o.x, x.x, .2))[0]?.x ?? -1, .2)).map(x => [x.x, num(x.t)]), ys = t.filter(x => t.filter(o => near(o.x, x.x, .2)).length > 3 && !xs.some(p => near(p[0], x.x, .2) && num(x.t) === p[1] && near(x.y, low, .2))).map(x => [x.y - x.size * .35, num(x.t)]); return { x: scale(xs), y: scale(ys) }; };
const pointsOf = svg => { const g = gridReader(svg); return all(svg, /<circle[^>]*class="point"[^>]*>/g).map(c => [Math.round(g.x(+attr(c, "cx")) * 100) / 100, Math.round(g.y(+attr(c, "cy")) * 100) / 100]); };
const squaresOf = svg => all(svg, /<rect[^>]*class="square on"[^>]*>/g).map(s => [+attr(s, "data-x"), +attr(s, "data-y")]);
const figureOf = svg => { // lengths and area of a labelled shape, from its drawing and one label
  const p = polygonOf(svg), side = i => Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
  const labels = texts(svg).map(t => { const m = /^([\d.]+) (cm|m)$/.exec(t.t); return m && { v: +m[1], x: t.x, y: t.y }; }).filter(Boolean);
  const away = (l, i) => { const a = p[i], b = p[(i + 1) % p.length], x = l.x, y = l.y - 6, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / side(i) ** 2)); return Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y) + Math.abs(t - .5) * side(i); };
  const ks = labels.map(l => l.v / side(p.map((_, i) => [away(l, i), i]).sort((a, b) => a[0] - b[0])[0][1]));
  if (ks.some(k => !near(k, ks[0], ks[0] * .03))) throw Error("the sides are not drawn to the same scale as their labels");
  const k = sum(ks) / ks.length, round = v => Math.round(v * k * 2) / 2;
  let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; });
  return { sides: p.map((_, i) => round(side(i))), area: Math.abs(area) / 2 * k * k };
};
const tableOf = html => all(html, /<tr>.*?<\/tr>/g).map(r => [...r.matchAll(/<t[hd]>(.*?)<\/t[hd]>/g)].map(m => m[1]));

// The amounts a chart shows, measured from the drawing: {name: amount}.
function chartData(q, kind) {
  const svg = q.pic, t = texts(svg);
  if (kind === "tabledata") return Object.fromEntries(tableOf(svg).slice(1).map(r => [r[0], num(r[1])]));
  if (kind === "barchart") {
    const names = t.filter(x => !isNumber(x.t)), y = scale(t.filter(x => isNumber(x.t)).map(x => [x.y - 5, num(x.t)]));
    return Object.fromEntries(all(svg, /<rect[^>]*class="bar"[^>]*>/g).map(b => { const mid = +attr(b, "x") + +attr(b, "width") / 2; return [names.sort((m, n) => Math.abs(m.x - mid) - Math.abs(n.x - mid))[0].t, Math.round(y(+attr(b, "y")) * 10) / 10]; }));
  }
  if (kind === "blockchart") { const names = t, xs = all(svg, /<rect[^>]*class="one"[^>]*>/g).map(b => +attr(b, "x") + 20); return Object.fromEntries(names.map(n => [n.t, xs.filter(x => near(x, n.x, 2)).length])); }
  if (kind === "tally") return Object.fromEntries(t.map(n => { const row = Math.round((n.y - 27) / 38), marks = [...svg.matchAll(/<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)" \/>/g)].filter(m => +m[1] > 97 && Math.floor((+m[2] - 2) / 38) === row); return [n.t, marks.length]; }));
  const key = num(/= (\d+)/.exec(t.find(x => x.t.startsWith("= ")).t)[1]), low = t.find(x => x.t.startsWith("= ")).y - 8;
  return Object.fromEntries(t.filter(x => !x.t.startsWith("= ")).map(n => {
    const at = m => near(+m[1], n.y - 6, 2), whole = [...svg.matchAll(/<g class="one"><g transform="translate\([\d.]+ ([\d.]+)\)/g)].filter(at).length;
    const part = [...svg.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="([\d.]+)" height="36"\/><\/clipPath><g clip-path="[^"]*"><g transform="translate\([\d.]+ ([\d.]+)\) scale\(([\d.]+)\)/g)].filter(m => near(+m[3], n.y - 6, 2)).map(m => +m[2] / (+m[4] * 42));
    return [n.t, whole * key + Math.round(sum(part) * key * 10) / 10];
  }));
}
function chartAnswer(q, kind) {
  const d = chartData(q, kind), full = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday" }, names = Object.keys(d), said = names.filter(n => new RegExp(`\\b${full[n] || n}\\b`, "i").test(q.ask)), v = said.map(n => d[n]), all4 = Object.values(d);
  if (/^(Which|How do|On which)/.test(q.ask)) { const best = /fewest|least/.test(q.ask) ? Math.min(...all4) : Math.max(...all4); return d[chosen(q)] === best && all4.filter(x => x === best).length === 1; }
  if (/more|fewer/.test(q.ask)) { // "more X than Y" means X − Y, "fewer X than Y" means Y − X
    const place = n => q.ask.search(new RegExp(`\\b${full[n] || n}\\b`, "i")), [x, y] = said.sort((a, b) => place(a) - place(b));
    return A(q) === (/fewer/.test(q.ask) ? d[y] - d[x] : d[x] - d[y]) && A(q) > 0;
  }
  if (said.length === 2) return A(q) === v[0] + v[1];
  if (said.length === 1) return A(q) === v[0];
  return A(q) === sum(all4);
}

const CHECK = {
  // counting
  count: q => count(q.pic, "one") === (q.how === "pick" ? num(chosen(q)) : A(q)) && (q.how !== "pick" || new Set(q.options).size === q.options.length),
  flash: q => count(q.pic, "one") === num(chosen(q)),
  give: q => { const n = /Put (\d+)|Make it (\d+)/.exec(q.ask), have = /Here are (\d+)/.exec(q.ask); return q.answer === num(n[1] || n[2]) && count(q.pic, "one") === (have ? num(have[1]) : 0) && count(q.pic, "cell") >= q.answer && (!have || q.answer > num(have[1])); },
  which: q => { const n = num(/shows (\d+)/.exec(q.ask)[1]); return only({ ...q, options: q.options.map(o => count(o, "one")) }, v => v === n); },
  same: q => { const n = count(q.pic, "one"); return only({ ...q, options: q.options.map(o => count(o, "one")) }, v => v === n); },
  moreset: q => { const v = q.options.map(o => count(o, "one")), best = /more/.test(q.ask) ? Math.max(...v) : Math.min(...v); return v[q.right] === best && v.filter(x => x === best).length === 1; },
  next: q => q.how === "pick" ? steady({ ...q, answer: chosen(q) }) : steady(q),
  countfrac: steady,
  more: q => { const [, by, way, n] = /^What is (one|[\d,]+) (more|less) than ([\d,]+)\?$/.exec(q.ask); return picks(q, num(n) + (way === "more" ? 1 : -1) * (by === "one" ? 1 : num(by))); },
  biggest: q => { const v = q.options.map(num), best = /smallest/.test(q.ask) ? Math.min(...v) : Math.max(...v); return v[q.right] === best && new Set(v).size === v.length; },
  order: q => sorted(q),
  line: q => { if (q.how === "line") { const { at } = lineReader(q.pic); return q.answer === num(/Tap where (\S+) goes/.exec(q.ask)[1]) && q.answer > q.along.from && q.answer < q.along.to && near((q.answer - q.along.from) / q.along.step, Math.round((q.answer - q.along.from) / q.along.step), 1e-6) && !!at; } const { at } = lineReader(q.pic), step = Math.abs(at(23) - at(22)); return near(at(arrowX(q.pic)), q.how === "pick" ? num(chosen(q)) : A(q), step * 1.2) && !texts(q.pic).some(t => num(t.t) === A(q) && t.size < 19); },
  words: q => q.how === "type" ? fromWords(q.sum.split("\n")[0]) === A(q) : only(q, o => fromWords(o) === num(/says ([\d,]+)/.exec(q.ask)[1])),
  figures: q => fromWords(q.sum.split("\n")[0]) === A(q),
  // place value
  blocks: q => count(q.pic, "hundred") * 100 + count(q.pic, "ten") * 10 + count(q.pic, "unit-cube") === A(q),
  worth: q => { const [, n, d] = /^In ([\d,]+), what is the (\d) worth\?$/.exec(q.ask), s = n.replace(/,/g, ""); return s.split(d).length === 2 && only(q, o => num(o) === d * 10 ** (s.length - 1 - s.indexOf(d))); },
  chart: q => { const n = num(texts(q.pic).filter(t => t.size === 32).map(t => t.t).join("")), [, by, way] = /number ([\d,]+) (bigger|smaller)/.exec(q.ask); return A(q) === n + (way === "bigger" ? 1 : -1) * num(by); },
  make: q => { const d = q.sum.split("\n")[0].trim().split(/\s+/), alls = permutations(d).map(p => +p.join("")), fits = /even/.test(q.ask) ? alls.filter(n => n % 2 === 0) : /odd/.test(q.ask) ? alls.filter(n => n % 2) : alls; return A(q) === (/smallest/.test(q.ask) ? Math.min(...fits) : Math.max(...fits)); },
  round: q => { const [, n, to] = /^Round ([\d,]+) to the nearest ([\d,]+)\.$/.exec(q.ask).map(num); return A(q) === Math.floor(n / to + .5) * to; },
  roman: q => q.how === "type" ? fromRoman(q.sum.split("\n")[0]) === A(q) && canonical(A(q)) === q.sum.split("\n")[0] : only(q, o => fromRoman(o) === num(/shows ([\d,]+)/.exec(q.ask)[1])),
  colder: q => { const m = /^It is (\S+)°C. It gets (\d+) degrees (colder|warmer)/.exec(q.ask); if (m) return A(q) === num(m[1]) + (m[3] === "colder" ? -1 : 1) * num(m[2]) && thermometer(q.pic) === num(m[1]); const [, x, y] = /between (\S+)°C and (\S+)°C/.exec(q.ask).map(num); return A(q) === y - x && y > x; },
  across: q => { const [x, y] = q.ask.match(/−?\d+/g).map(num); return A(q) === Math.abs(x - y); },
  // adding and taking away
  add: q => framed(q, "+"), take: q => framed(q, "−"), bond: q => framed(q, "+"),
  family: q => { const [, given, asked] = /^(.*)\. So what is (.*)\?$/.exec(q.ask); const [l, r] = given.split(" = "); return near(value(l), value(r)) && A(q) === value(asked); },
  related: q => CHECK.family(q), derive: q => q.ask ? CHECK.family(q) : sumHolds(q),
  notfamily: q => only(q, o => { const [l, r] = o.split(" = "); return value(l) !== value(r); }),
  true: q => only(q, o => { const [l, r] = o.split(" = "); return near(value(l), value(r)); }),
  sign: q => { const [l, r] = q.sum.split(" _ ").map(s => value(s)); return "<=>"[q.right] === (near(l, r, 1e-9) ? "=" : l < r ? "<" : ">"); },
  about: q => { const [, l] = /much is (.*)\?/.exec(q.ask), v = value(l), o = q.options.map(num), gaps = o.map(x => Math.abs(x - v)); return gaps[q.right] === Math.min(...gaps) && gaps.filter(g => g === gaps[q.right]).length === 1; },
  inverse: q => { const [, x, op, y, z] = /checks that ([\d,]+) (−|÷) ([\d,]+) = ([\d,]+)/.exec(q.ask), back = op === "−" ? "+" : "×"; return only(q, o => { const m = /^([\d,]+) (\S) ([\d,]+) = ([\d,]+)$/.exec(o); return m[2] === back && m[4] === x && [m[1], m[3]].sort().join() === [y, z].sort().join(); }) && q.options.every(o => { const [l, r] = o.split(" = "); return value(l) === value(r); }); },
  // times and divide
  groups: q => dots(q, () => { const v = all(q.pic, /<rect /g).length, n = count(q.pic, "one") / v; return /groups of/.test(q.sum || "") ? A(q) === n : (q.how === "pick" ? num(chosen(q)) : A(q)) === n * v; }),
  array: q => dots(q, () => /altogether/.test(q.ask) ? A(q) === count(q.pic, "one") : sumHolds(q) && (/both|round/.test(q.ask) || A(q) === count(q.pic, "one"))),
  share: q => { const m = /^(?:Share|Put) (\d+) (?:\S+ )?(?:between|into groups of) (\d+)/.exec(q.ask).map(num); return picks(q, m[1] / m[2]) && (!q.pic || count(q.pic, "one") === m[1]) && (!q.sum || q.sum === "_" || q.how === "pick" || sumHolds(q)); },
  double: q => { const m = /(half of|double) ([\d,]+)/.exec(q.ask), v = m[1] === "double" ? num(m[2]) * 2 : num(m[2]) / 2; return picks(q, v); },
  odd: q => { const m = /^Is (\d+) odd/.exec(q.ask); if (m) return (chosen(q) === "even") === (m[1] % 2 === 0) && count(q.pic, "one") === +m[1]; return only(q, o => num(o) % 2 === (/even/.test(q.ask) ? 0 : 1)); },
  factor: q => { let m = /How many factors does (\d+)/.exec(q.ask); const f = n => Array.from({ length: n }, (_, i) => i + 1).filter(d => n % d === 0); if (m) return A(q) === f(+m[1]).length; m = /both (\d+) and (\d+)/.exec(q.ask); if (m) return A(q) === Math.max(...f(+m[1]).filter(d => m[2] % d === 0)); m = /factor of (\d+)/.exec(q.ask); return m ? only(q, o => m[1] % num(o) === 0) : sumHolds(q); },
  multiple: q => { const m = /both the (\d+) and (\d+) times/.exec(q.ask); if (m) { let n = +m[2]; while (n % m[1]) n += +m[2]; return A(q) === n; } const t = /multiple of (\d+)/.exec(q.ask)[1]; return only(q, o => num(o) % t === 0); },
  prime: q => only(q, o => isPrime(num(o)) === !/not/.test(q.ask)),
  primefactors: q => sumHolds(q) && isPrime(A(q)) && filled(q).split(" = ")[1].split(" × ").every(p => isPrime(num(p))),
  power: q => q.options ? only(q, o => Number.isInteger(Math.sqrt(num(o)))) : sumHolds(q),
  brackets: q => { const want = num(/makes ([\d,]+)/.exec(q.ask)[1]); return only(q, o => value(o) === want); },
  pairs: q => { const [x, y] = q.ask.match(/\d+/g).map(Number); return A(q) === x * y; },
  machine: q => { const t = texts(q.pic).map(x => x.t); let run = t.slice(1, -1); if (t[0] === "?") { return near(run.reduce((v, s) => apply(v, s), A(q)), num(t[t.length - 1])); } return near(run.reduce((v, s) => apply(v, s), num(t[0])), A(q)); },
  written: q => columnHolds(q), paper: sumHolds,
  mistake: q => { const [sign, rows, wrong] = q.mistake, right = sign === "+" ? rows[0] + rows[1] : sign === "−" ? rows[0] - rows[1] : rows[0] * rows[1]; const t = chosen(q); if (wrong === right) return false; const d = n => [...String(n)].map(Number); const made = /carried ten/.test(t) ? right - 10 : /smaller digit/.test(t) ? +d(rows[0]).map((v, i) => Math.abs(v - d(rows[1])[i])).join("") : /line up/.test(t) ? rows[0] + rows[1] * 10 : /Forgot the 0/.test(t) ? rows[0] * (rows[1] % 10) + rows[0] * Math.floor(rows[1] / 10) : /add the carried/.test(t) ? +d(rows[0]).map((v, i) => i ? v * rows[1] % 10 : v * rows[1]).join("") : NaN; return made === wrong; },
  leftover: q => { const m = q.ask.match(/\d+/g).map(Number); const [big, small] = /How many minibuses|How many boxes|How many benches/.test(q.ask) ? [m[0], m[1]] : /ribbon/.test(q.ask) ? [m[0], m[1]] : /Stickers/.test(q.ask) ? [m[1], m[0]] : [m[1], m[0]]; return A(q) === (/minibuses|boxes are|benches/.test(q.ask) ? Math.ceil(big / small) : Math.floor(big / small)) && big % small > 0; },
  scale: q => { const [n, k] = q.ask.match(/\d+/g).map(Number); return A(q) === n * k; },
  // puzzles
  pyramid: q => { const t = texts(q.pic), rows = [...new Set(t.map(x => x.y))].sort((a, b) => a - b).map(y => t.filter(x => x.y === y).sort((a, b) => a.x - b.x).map(x => x.t)); return bricks(rows, q); },
  magic: q => { const t = texts(q.pic), g = [0, 1, 2].map(y => t.slice(y * 3, y * 3 + 3).map(x => x.t === "?" ? A(q) : x.t === "" ? null : num(x.t))), lines = [...g, ...[0, 1, 2].map(i => g.map(r => r[i])), [0, 1, 2].map(i => g[i][i]), [0, 1, 2].map(i => g[i][2 - i])].filter(l => l.every(v => v != null)).map(sum); return lines.length > 1 && lines.every(v => v === lines[0]); },
  sumdiff: q => { const [s, d] = q.ask.replace("One is", "").match(/[\d,]+/g).map(num); return A(q) === (/smaller/.test(q.ask) ? (s - d) / 2 : (s + d) / 2); },
  two: q => { const v = q.tiles.map(num), to = num(/([\d,]+)\.$/.exec(q.ask)[1]), times = /multiply/.test(q.ask); let n = 0; v.forEach((a, i) => v.slice(i + 1).forEach(b => { if ((times ? a * b : a + b) === to) n++; })); const [a, b] = q.answer.map(num); return n === 1 && (times ? a * b : a + b) === to && q.tiles.includes(q.answer[0]) && q.tiles.includes(q.answer[1]); },
  clues: q => { const fits = n => q.ask.split(". ").slice(1).every(c => { let m; if (/even/.test(c)) return n % 2 === 0; if (/odd/.test(c)) return n % 2 === 1; if ((m = /between (\d+) and (\d+)/.exec(c))) return n > +m[1] && n < +m[2]; if ((m = /less than (\d+)/.exec(c))) return n < +m[1]; if ((m = /more than (\d+)/.exec(c))) return n > +m[1]; if ((m = /add up to (\d+)/.exec(c))) return sum([...String(n)].map(Number)) === +m[1]; if ((m = /the (\d+) times/.exec(c))) return n % m[1] === 0; if (/What is it/.test(c)) return true; throw Error("clue: " + c); }); const range = /in=(\d+)\.\.(\d+)/.exec(q.line) || [0, 1, 50], [, lo, hi] = range.map(Number), list = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(fits); return list.length === 1 && list[0] === A(q); },
  story: q => storyHolds(q),
  // fractions
  equalparts: q => q.options.map(evenlyCut).filter(Boolean).length === 1 && evenlyCut(q.options[q.right]),
  shaded: q => { const on = count(q.pic, "part on"), n = on + count(q.pic, "part"), v = on / n; return q.how === "pick" ? only(q, o => near(amount(o), v)) : near(num(q.answer[0]) / num(q.answer[1]), v) && num(q.answer[1]) === n; },
  shade: q => { const n = count(q.pic, "part"), want = /half/.test(q.ask) ? 1 / 2 : amount(/Shade (.*?) of/.exec(q.ask)[1]); return n === q.parts && near(q.answer / n, want); },
  setpart: q => { const yellow = all(q.pic, /fill="#ffcb3d"/g).length, n = count(q.pic, "one"); return q.how === "pick" ? only(q, o => near(amount(o), yellow / n)) : num(q.answer[0]) === yellow && num(q.answer[1]) === n; },
  fractionof: q => { const [, f, n] = /^What is (.*?) of £?([\d,]+)/.exec(q.ask); return near(amount(f) * num(n), A(q)) && Number.isInteger(A(q)); },
  wholefrom: q => { const [, f, n] = /^(\{.*?\}) of a number is ([\d,]+)/.exec(q.ask); return near(num(n) / amount(f), A(q)); },
  fracline: q => { const { at } = lineReader(q.pic), b = num(/\/(\d+)\}/.exec(q.sum)[1]), v = q.answer.length > 1 ? num(q.answer[0]) + num(q.answer[1]) / b : A(q) / b; return near(at(arrowX(q.pic)), v, .008); },
  simplify: q => sumHolds(q) && gcd(num(q.answer[0]), num(q.answer[1])) === 1,
  same2: q => { const v = amount(/equal to (\{.*?\})/.exec(q.ask)[1]); return only(q, o => near(amount(o), v)); },
  fraccompare: q => { if (/sign/.test(q.ask)) return CHECK.sign(q); const v = q.options.map(o => value(o)), best = /smaller/.test(q.ask) ? Math.min(...v) : Math.max(...v); return near(v[q.right], best) && !near(v[0], v[1]); },
  fracorder: q => sorted(q), decorder: q => sorted(q), order3: q => sorted(q),
  fractimes: q => sumHolds(q) && (q.answer.length < 2 || gcd(num(q.answer.at(-2)), num(q.answer.at(-1))) === 1),
  fracmistake: q => { const [, a, b, c] = /wrote (\{.*?\}) \+ (\{.*?\}) = (\{.*?\})/.exec(q.ask), d = t => t.match(/\d+/g).map(Number); const [x, y, z] = [a, b, c].map(d); return x[1] === y[1] && z[1] === x[1] + y[1] && z[0] === x[0] + y[0] && chosen(q) === "Added the bottom numbers too" && near(value(/(\{.*\})/.exec(q.why)[1]), value(a) + value(b)); },
  // decimals and percentages
  known: q => sumHolds(q) && (q.answer.length < 2 || gcd(num(q.answer[0]), num(q.answer[1])) === 1),
  decworth: q => { const [, n, d] = /^In (\S+), what is the (\d) worth/.exec(q.ask), place = n.split(".")[1].indexOf(d), size = { tenth: .1, hundredth: .01, thousandth: .001, one: 1, ten: 10, hundred: 100 }; return n.split(d).length === 2 && only(q, o => { const [k, name] = o.split(" "); return near(k * size[name.replace(/s$/, "")], d / 10 ** (place + 1)); }); },
  deccompare: q => /sign/.test(q.ask) ? CHECK.sign(q) : num(chosen(q)) === Math.max(...q.options.map(num)) && new Set(q.options.map(num)).size === 2,
  decround: q => { const [, n, to] = /^Round (\S+) to (.*)\.$/.exec(q.ask), p = /one/.test(to) ? 1 : /two/.test(to) ? 2 : 0; return near(A(q), Number(Math.round(Number(n + "e" + p)) + "e-" + p)); },
  decmistake: q => { const [y, x] = q.ask.match(/\d\.\d+/g).map(Number); return x > y && chosen(q).startsWith(`No. ${x} is`); },
  percentgrid: q => all(q.pic, /class="on"/g).length === A(q) && all(q.pic, /<rect [^>]*width="15"/g).length === 100,
  percentof: q => { const [, p, n] = /^What is (\d+)% of £?([\d,]+)/.exec(q.ask).map(num); return near(p * n / 100, A(q)); },
  sale: q => { const [n, p] = q.ask.match(/\d+/g).map(Number); return near(A(q), n * (100 + (/goes up/.test(q.ask) ? p : -p)) / 100); },
  morepercent: q => { const v = q.options.map(o => { const [p, n] = o.match(/\d+/g).map(Number); return p * n; }); return v[q.right] === Math.max(...v) && v[0] !== v[1]; },
  // ratio
  forevery: q => { const [x, y, n] = q.ask.match(/\d+/g).map(Number), m = /^For every \d+ (.*?) there are \d+ (.*?)\. There are \d+ (.*?)\. How many (.*?) are there/.exec(q.ask); return m[3] !== m[4] && A(q) === (m[3] === m[1] ? n / x * y : n / y * x); },
  recipe: q => { const [p, g, n] = q.ask.match(/\d+/g).map(Number); return A(q) === g / p * n; },
  shareratio: q => { const [n, x, y] = q.ask.match(/\d+/g).map(Number), m = /^(\w+) and (\w+) share.*does (\w+) get/.exec(q.ask); return A(q) === n / (x + y) * (m[3] === m[1] ? x : y); },
  similar: q => { const t = texts(q.pic).map(x => x.t), v = t.map(x => parseInt(x)); const [w, h, W, H] = v; return t[3] === "?" ? A(q) === h * W / w : W / w === H / h && A(q) === W / w; },
  map: q => { const [, k, n] = q.ask.match(/\d+/g).map(Number); return A(q) === (/on the plan\?/.test(q.ask) ? n / k : n * k); },
  rate: q => { const v = q.ask.match(/\d+/g).map(Number), [x, t, u] = /notebooks/.test(q.ask) ? [v[1], v[0], v[2]] : v; return near(A(q), x / t * u); },
  // algebra
  formula: q => { if (/worth/.test(q.ask)) { const [, l, n] = /^(\w) = (\d+)/.exec(q.ask); return A(q) === value(q.sum.replace(" = _", ""), { [l]: +n }); } const [c, k, n] = q.ask.match(/\d+/g).map(Number); return A(q) === c + k * n; },
  expression: q => { const k = num(/\d+/.exec(q.ask)[0]), n = 60, want = /more/.test(q.ask) ? n + k : /fewer/.test(q.ask) ? n - k : /boxes/.test(q.ask) ? n * k : n / k; return only(q, o => near(value(o, { n }), want)); },
  equation: q => { const [t, last] = q.sum.split("\n"), l = last[0], [a, b] = t.split(" = "); return near(value(a, { [l]: A(q) }), value(b)); },
  unknowns: q => { const lines = q.sum.split("\n"), want = lines.pop()[0], given = /^a = (\d+)/.exec(q.ask); let found = []; for (let a = 0; a <= 40; a++) for (let b = 0; b <= 40; b++) if ((!given || a === +given[1]) && lines.every(l => { const [x, y] = l.split(" = "); return value(x, { a, b }) === value(y); })) found.push({ a, b }[want]); return new Set(found).size === 1 && found[0] === A(q); },
  howmany: q => { const [, op, n] = /a (\S) b = (\d+)/.exec(q.sum); let c = 0; for (let a = 1; a <= n; a++) for (let b = 1; b <= n; b++) if ((op === "+" ? a + b : a * b) === +n) c++; return c === A(q); },
  sequence: q => { if (q.options) { const v = q.sum.split(", ").map(num); return only(q, o => v.every((x, i) => near(value(o, { n: i + 1 }), x))); } const m = /rule is (.*?)\. What is number (\d+)/.exec(q.ask); return m ? A(q) === value(m[1], { n: +m[2] }) : steady(q); },
  // measuring
  compare: q => { const p = q.pic, small = /shorter|lighter|less/.test(q.ask); let v; if (/strip/.test(q.ask)) v = all(p, /<rect [^>]*>/g).map(r => +attr(r, "width")); else if (/tower/.test(q.ask)) v = all(p, /<rect [^>]*>/g).map(r => +attr(r, "height")); else if (/pot/.test(q.ask)) v = [...p.matchAll(/fill="#a8dbff" stroke="none" d="M[\d.]+ ([\d.]+)h/g)].map(m => 138 - m[1]); else { const [, y1, y2] = /M56 ([\d.]+)L244 ([\d.]+)/.exec(p).map(Number); v = [y1, y2]; } return v.length === 2 && v[0] !== v[1] && (v[q.right] === (small ? Math.min(...v) : Math.max(...v))); },
  howfull: q => { const w = /class="water"[^>]*d="M12 ([\d.]+)h72/.exec(q.pic), v = w ? (106 - w[1]) / 88 : 0, name = chosen(q); const to = { empty: 0, "nearly empty": .25, "a quarter full": .25, "half full": .5, "nearly full": .75, "three quarters full": .75, full: 1 }; return near(v, to[name], .07); },
  ruler: q => { const tick = scale(texts(q.pic).filter(t => isNumber(t.t) && t.size === 14).map(t => [t.x, num(t.t)])), ends = [...q.pic.matchAll(/M([\d.]+) [\d.]+L\1 52" stroke-width="1.4"/g)].map(m => tick(+m[1])), length = ends[1] - ends[0]; return near(length * (/mm/.test(q.sum) ? 10 : 1), A(q), /mm/.test(q.sum) ? .35 : .04); },
  scales: q => { const c = 92, angle = (x, y) => (Math.atan2(x - c, c - y) * 180 / Math.PI), t = texts(q.pic).filter(x => isNumber(x.t)), f = scale(t.map(x => [angle(x.x, x.y - 5), num(x.t)])), [, x, y] = /class="needle"[^>]*d="M92 92L([\d.]+) ([\d.]+)"/.exec(q.pic).map(Number); return near(f(angle(x, y)), A(q), Math.abs(f(1) - f(0)) * 1.5); },
  jug: q => { const t = texts(q.pic).map(x => [x.y - 5, num(x.t.replace(/ .*/, ""))]).filter(p => !Number.isNaN(p[1])), f = scale(t), y = +/class="water"[^>]*d="M[\d.]+ ([\d.]+)H/.exec(q.pic)[1]; return near(f(y), A(q), Math.abs(f(1) - f(0)) * 1.1); },
  thermometer: q => thermometer(q.pic) === A(q),
  units: q => { const w = chosen(q), s = q.ask; const kind = /weight/.test(s) ? ["grams", "kilograms"] : /hot/.test(s) ? ["degrees"] : /much/.test(s) ? ["litres", "millilitres"] : ["centimetres", "metres", "kilometres", "millimetres"]; const small = /pencil|egg|letter|spoon|thick/.test(s), little = ["centimetres", "millimetres", "grams", "millilitres"]; return kind.includes(w) && (w === "degrees" || little.includes(w) === small) && q.options.filter(o => kind.includes(o) && (o === "degrees" || little.includes(o) === small)).length === 1; },
  sense: q => { const range = { door: [1.8, 2.3], pencil: [.1, .2], sugar: [.5, 2], mug: [.2, .4], apple: [.08, .25], car: [3, 6], bucket: [5, 15], thumb: [.04, .07] }, k = Object.keys(range).find(w => q.ask.includes(w)); return only(q, o => { const v = value(o); return v >= range[k][0] && v <= range[k][1]; }); },
  lengths: q => { const [l, r] = q.sum.split(" _ ").map(s => value(s)); return "<=>"[q.right] === (near(l, r, 1e-9) ? "=" : l < r ? "<" : ">"); },
  imperial: q => { if (q.sum && q.sum.includes("=")) return sumHolds(q); const [x, y, n] = q.ask.match(/[\d,.]*\d/g).map(num), back = !new RegExp(`is ${n} (inches|feet|pounds|pints|gallons|miles)`).test(q.ask.replace(/,/g, "")); const facts = { inch: 2.54, foot: 30.48, pound: 454, pint: 568, gallon: 4.546, mile: 1.609 }, k = Object.keys(facts).find(w => q.ask.includes(w)); return near(A(q), back ? n / y * x : n / x * y, 1e-6) && Math.abs(y / x / facts[k] - 1) < .05; },
  convert: sumHolds, asmoney: sumHolds,
  // money
  coins: q => { const p = sum(all(q.pic, /data-p="(\d+)"/g).map(m => +/\d+/.exec(m)[0])), shown = sum(texts(q.pic).map(t => t.t.startsWith("£") ? num(t.t.slice(1)) * 100 : parseInt(t.t))); return p === shown && near(A(q) * (q.sum.includes("p") ? 1 : 100), p, 1e-6); },
  whichcoin: q => { const v = q.options.map(o => +/data-p="(\d+)"/.exec(o)[1]), m = /worth (£?)(\d+)(p?)\?/.exec(q.ask); return m ? v[q.right] === (m[1] ? m[2] * 100 : +m[2]) && v.filter(x => x === v[q.right]).length === 1 : v[q.right] === Math.max(...v); },
  swapcoin: q => { const p = t => t[0] === "£" ? t.slice(1) * 100 : parseInt(t), [, small, big] = /How many (\S+) coins make (\S+)\?/.exec(q.ask); return A(q) === p(big) / p(small); },
  makemoney: q => { const m = /Make (£?)([\d.]+)(p?)/.exec(q.ask); return q.answer === (m[1] ? Math.round(m[2] * 100) : +m[2]); },
  fewest: q => { const v = parseInt(/makes (\d+)p/.exec(q.ask)[1]), best = [0]; for (let i = 1; i <= v; i++) best[i] = 1 + Math.min(...[1, 2, 5, 10, 20, 50].filter(c => c <= i).map(c => best[i - c])); return A(q) === best[v] && sum(q.why.match(/\d+/g).map(Number)) === v; },
  change: q => { const p = t => t[0] === "£" ? Math.round(num(t.slice(1)) * 100) : parseInt(t), [, cost, paid] = /costs (£?[\d.]+p?)\. You pay with a (£?[\d.]+p?) /.exec(q.ask); return near(A(q) * (q.sum.includes("p") ? 1 : 100), p(paid) - p(cost), 1e-6); },
  buy: q => { const p = q.ask.match(/£[\d.]*\d|\d+p/g).map(t => t[0] === "£" ? Math.round(t.slice(1) * 100) : parseInt(t)); return near(A(q) * (q.sum.includes("p") ? 1 : 100), /How much more/.test(q.ask) ? p[0] - p[1] : p[0] + p[1], 1e-6); },
  // time
  clock: q => { const t = handNumber(q.pic); return q.how === "type" ? num(q.answer[0]) % 12 * 60 + num(q.answer[1]) === t && q.answer[1].length === 2 : only(q, o => clockWords(o) === t); },
  setclock: q => { const t = /show (.*)\.$/.exec(q.ask)[1]; return (/:/.test(t) ? minutesOf(t) % 720 : clockWords(t)) === q.answer && q.answer % q.step === 0; },
  sametime: q => { if (q.options) { const H = minutesOf(texts(q.pic)[0].t); return only(q, o => { const [t, half] = o.split(" "), m = minutesOf(t); return m % 720 + (half === "pm" ? 720 : 0) === H; }); } const t = q.sum.split("\n")[0], m = /^(\d+:\d\d) (am|pm)$/.exec(t); if (m) return q.answer.join(":") === (v => String(Math.floor(v / 60)).padStart(2, "0") + ":" + String(v % 60).padStart(2, "0"))(minutesOf(m[1]) % 720 + (m[2] === "pm" ? 720 : 0)); return minutesOf(q.answer.join(":")) % 720 === clockWords(t); },
  later: q => { const m = /^It is (\d+:\d\d)\. What time (will it be in|was it) (.*?)( ago)?\?$/.exec(q.ask), h = /(\d+) hour/.exec(m[3]), n = /(\d+) minute/.exec(m[3]), d = (h ? h[1] * 60 : 0) + (n ? +n[1] : 0); return minutesOf(q.answer.join(":")) === minutesOf(m[1]) + (m[4] ? -d : d); },
  duration: q => { const [a, b] = q.ask.match(/\d+:\d\d/g).map(minutesOf), d = q.answer.length > 1 ? num(q.answer[0]) * 60 + num(q.answer[1]) : A(q); return d === b - a; },
  timefact: q => { const f = { "minutes are in one hour": 60, "hours are in one day": 24, "days are in one week": 7, "months are in one year": 12, "seconds are in one minute": 60, "not a leap year": 365, "in a leap year": 366, "weeks are in one year": 52, "years are in a century": 100 }, k = Object.keys(f).find(x => q.ask.includes(x)); return f[k] === A(q); },
  timeconvert: sumHolds,
  days: q => { let m = /How many days are in (\w+)/.exec(q.ask); if (m) return num(chosen(q)) === new Date(2027, MONTHS.indexOf(m[1]) + 1, 0).getDate(); m = /^Today is (\w+)\. .*(tomorrow|yesterday)/.exec(q.ask); const list = /month/.test(q.ask) ? MONTHS : DAYS, n = list.length; if (!m) m = /comes just (after|before) (\w+)/.exec(q.ask).toSpliced(0, 1).reverse(), m.unshift(""); const i = list.indexOf(m[1]), j = (i + (/tomorrow|after/.test(m[2]) ? 1 : n - 1)) % n; return i >= 0 && chosen(q) === list[j]; },
  timetable: q => { const rows = tableOf(q.pic), row = n => rows.find(r => r[0] === n).slice(1).map(minutesOf); let m = /does the (\S+) bus take from (.*) to (.*)\?/.exec(q.ask); if (m) { const c = rows[0].indexOf(m[1]) - 1; return A(q) === row(m[3])[c] - row(m[2])[c]; } m = /catch the (\S+) bus from .*get to (.*)\?/.exec(q.ask); if (m) return minutesOf(q.answer.join(":")) === row(m[2])[rows[0].indexOf(m[1]) - 1]; m = /at (\d\d:\d\d)\./.exec(q.ask); return minutesOf(q.answer.join(":")) === Math.min(...row(rows[0][0]).filter(t => t > minutesOf(m[1]))); },
  // shapes
  shape: q => q.pictures ? shapeIs(q.options[q.right], q.names[q.right]) && q.ask.includes(q.names[q.right]) && q.options.every((o, i) => i === q.right || !sameKind(o, q.names[q.right])) : shapeIs(q.pic, chosen(q)) && q.options.filter(o => sameKind(q.pic, o)).length === 1,
  sides: q => corners(polygonOf(q.pic)) === (q.how === "pick" ? num(chosen(q)) : A(q)),
  howsides: q => { const m = /does an? (\w+) have/.exec(q.ask); return m ? SIDES[m[1]] === A(q) : only(q, o => SIDES[o] === num(/has (\d+)/.exec(q.ask)[1])); },
  solidparts: q => { const [name, i] = q.solidPart, base = { cube: 4, cuboid: 4, "square-based pyramid": -4, "triangular prism": 3, "triangle-based pyramid": -3 }[name], n = Math.abs(base), v = base > 0 ? [n + 2, 3 * n, 2 * n] : [n + 1, 2 * n, n + 1]; return v[0] - v[1] + v[2] === 2 && A(q) === v[i] && ["faces", "edges", "vertices"][i] === /many (\w+)/.exec(q.ask)[1]; },
  net: q => { const cells = o => all(o, /<rect x="([\d.]+)" y="([\d.]+)" width="34" height="34"/g).map(r => [Math.round(attr(r, "x") / 34), Math.round(attr(r, "y") / 34)]); return q.pictures ? q.options.filter(o => foldsToCube(cells(o))).length === 1 && foldsToCube(cells(q.options[q.right])) : chosen(q) === (() => { const rects = count(q.pic.replace(/<rect /g, '<rect class="r" '), "r"), corners3 = all(q.pic, /<path d="M[^"]*Z"/g).filter(p => path(p).length === 3).length; return /<circle/.test(q.pic) ? "cylinder" : corners3 === 2 && rects === 3 ? "triangular prism" : corners3 === 4 && rects === 1 ? "square-based pyramid" : rects === 6 ? foldsToCube(cells(q.pic)) ? "cube" : "cuboid" : ""; })(); },
  pattern: q => { const n = q.unit, run = [...q.run, q.names[q.right]]; return run.every((v, i) => i < n || v === run[i - n]) && q.names.filter(x => x === q.names[q.right]).length === 1 && q.run.length > n; },
  patternfar: q => { const [run, n, at] = q.far; let v = run.slice(0, n); return run.every((t, i) => t === v[i % n]) && v[(at - 1) % n].split(" ")[1] === chosen(q) && q.ask.includes(`number ${at}?`); },
  symmetry: q => { if (q.how === "type") return mirrorLines(polygonOf(q.pic)) === A(q); const n = q.options.map((o, i) => /heart|semicircle/.test(q.names[i]) ? 1 : mirrorLines(polygonOf(o))); return n.filter(Boolean).length === 1 && n[q.right] > 0; },
  mirrorline: q => { const p = q.pic.includes("fill=\"#bcd0ff\"") && /<path d="M[^"]*Z"/.test(q.pic) ? polygonOf(q.pic) : null, [name, at] = q.foldAt; if (name === "heart") return (at === 0) === (chosen(q) === "yes"); const a = (at - 90) * Math.PI / 180, c = Math.cos(2 * a), s = Math.sin(2 * a); const cx = 0, cy = 0; const fold = p.every(([x, y]) => p.some(([u, v]) => Math.hypot(u - (x * c + y * s), v - (x * s - y * c)) < 1.6)); return fold === (chosen(q) === "yes"); },
  reflectsquares: q => { const on = squaresOf(q.pic), cols = Math.max(...all(q.pic, /data-x="(\d+)"/g).map(t => +/\d+/.exec(t)[0])) + 1; return on.length === q.answer.length && on.every(([x, y]) => q.answer.includes(`${cols - 1 - x},${y}`)) && on.every(([x]) => x < cols / 2); },
  triangle: q => { if (!q.pic) return /isosceles/.test(q.ask) ? /Two sides/.test(chosen(q)) : /equilateral/.test(q.ask) ? /All three/.test(chosen(q)) : /different/.test(chosen(q)); const p = polygonOf(q.pic), d = [0, 1, 2].map(i => Math.hypot(p[i][0] - p[(i + 1) % 3][0], p[i][1] - p[(i + 1) % 3][1])), pairs = [[0, 1], [1, 2], [0, 2]].filter(([i, j]) => near(d[i], d[j], 1)).length; return chosen(q) === (pairs === 3 ? "equilateral" : pairs === 1 ? "isosceles" : "scalene"); },
  regular: q => q.options.filter(isRegular).length === 1 && isRegular(q.options[q.right]),
  where: q => { const c = [...q.pic.matchAll(/translate\(([\d.]+) ([\d.]+)\)/g)].map(m => [+m[1], +m[2]]), [dx, dy] = [c[1][0] - c[0][0], c[1][1] - c[0][1]], way = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? "to the right of" : "to the left of" : dy > 0 ? "below" : "above"; return chosen(q).startsWith(way); },
  turn: q => { const w = ["up", "right", "down", "left"], from = w.indexOf(/pointing (\w+)"/.exec(q.pic)[1]), n = { quarter: 1, half: 2, "three-quarter": 3, whole: 4 }[/makes a (\S+) turn/.exec(q.ask)[1]], d = /anticlockwise/.test(q.ask) ? -n : n; return near(+/transform="rotate\((\d+)\)"/.exec(q.pic)[1], from * 90) && chosen(q) === w[((from + d) % 4 + 4) % 4] && (n % 2 === 0 || /clockwise/.test(q.ask)); },
  rightturn: q => A(q) === { quarter: 1, half: 2, "three-quarter": 3, whole: 4 }[/in a (\S+) turn/.exec(q.ask)[1]],
  compass: q => { const w = ["north", "east", "south", "west"], from = w.indexOf(/face (\w+)\./.exec(q.ask)[1]), n = /halfway/.test(q.ask) ? 2 : /three/.test(q.ask) ? 3 : 1; return chosen(q) === w[((from + (/anticlockwise/.test(q.ask) ? -n : n)) % 4 + 4) % 4]; },
  lines: q => { const kind = svg => { const [a, b] = [...svg.matchAll(/M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)/g)].map(m => Math.atan2(m[4] - m[2], m[3] - m[1]) * 180 / Math.PI), d = Math.abs(((a - b) % 180 + 180) % 180); return near(d, 0, .5) || near(d, 180, .5) ? "parallel" : near(d, 90, .5) ? "perpendicular" : "neither"; }; return q.pictures ? kind(q.options[q.right]) === /is (\w+)\?/.exec(q.ask)[1] && q.options.filter(o => kind(o) === kind(q.options[q.right])).length === 1 : kind(q.pic) === chosen(q); },
  flat: q => (/H140/.test(q.pic) ? "horizontal" : "vertical") === chosen(q),
  // angles
  angletype: q => { const d = opening(q.pic); if (/bigger or smaller/.test(q.ask)) return chosen(q) === (d > 90 ? "bigger" : "smaller"); return chosen(q) === (near(d, 90, .6) ? "right angle" : d < 90 ? "acute" : d < 180 ? "obtuse" : "reflex"); },
  angleorder: q => { const v = q.options.map(opening), best = /smallest/.test(q.ask) ? Math.min(...v) : Math.max(...v); return v[q.right] === best && v.every((x, i) => i === q.right || Math.abs(x - best) > 10); },
  angleguess: q => { const d = opening(q.pic), v = q.options.map(o => Math.abs(parseInt(o) - d)); return v[q.right] === Math.min(...v) && v[q.right] < 2; },
  protractor: q => { const [, x, y] = /class="arm"[^>]*d="M150 142L([\d.]+) ([\d.]+)"/.exec(q.pic).map(Number); return near(Math.atan2(142 - y, x - 150) * 180 / Math.PI, A(q), .5); },
  missingangle: q => angleHolds(q),
  polygonangle: q => { let m = /in a (\d+)-sided shape add up to ([\d,]+)/.exec(q.ask); if (m) return num(m[2]) === (m[1] - 2) * 180 && near(A(q), (m[1] - 2) * 180 / m[1]) && { triangle: 3, square: 4, pentagon: 5, hexagon: 6, octagon: 8 }[/(\w+)\?$/.exec(q.ask)[1]] === +m[1]; m = /^This shape has (\d+) sides. It can be cut into (\d+) /.exec(q.ask); return m ? m[1] - 2 === +m[2] && A(q) === m[2] * 180 : /in a triangle/.test(q.ask) && A(q) === 180; },
  // grids
  coords: q => { if (q.how === "plot") return q.answer.join() === q.ask.match(/−?\d+/g).map(num).join(); return pointsOf(q.pic)[0].join() === q.answer.map(num).join(); },
  translate: q => { const p = pointsOf(q.pic), move = t => { const [, x, h, y, v] = /(\d+) (right|left) and (\d+) (up|down)/.exec(t); return [h === "right" ? +x : -x, v === "up" ? +y : -y]; }; if (q.options) { const d = [p[1][0] - p[0][0], p[1][1] - p[0][1]]; return only(q, o => move(o).join() === d.join()); } const [dx, dy] = move(q.ask); return q.answer.map(num).join() === [p[0][0] + dx, p[0][1] + dy].join(); },
  reflect: q => { const [x, y] = pointsOf(q.pic)[0], m = /in the (x|y)-axis/.exec(q.ask), a = q.answer.map(num); if (m) return a.join() === (m[1] === "x" ? [x, -y || 0] : [-x || 0, y]).join(); const g = gridReader(q.pic), [, x1, y1, x2, y2] = /M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)" stroke="#e04a31" stroke-width="3"/.exec(q.pic).map(Number); return near(x1, x2, .1) ? near(a[0], 2 * g.x(x1) - x, .05) && a[1] === y : near(a[1], 2 * g.y(y1) - y, .05) && a[0] === x; },
  corner: q => { const p = [...pointsOf(q.pic), q.answer.map(num)], names = /parallelogram/.test(q.ask) ? "p" : "r"; const ok = o => { const [a, b, c, d] = o.map(i => p[i]), u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - a[0], d[1] - a[1]]; return c[0] - b[0] === v[0] && c[1] - b[1] === v[1] && (names === "p" || u[0] * v[0] + u[1] * v[1] === 0) && (!/square/.test(q.ask) || Math.hypot(...u) === Math.hypot(...v)); }; return [[0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3]].some(ok); },
  // perimeter, area and volume
  countarea: q => { const on = squaresOf(q.pic), has = new Set(on.map(String)), halves = all(q.pic, /<path d="M[^"]*Z" fill="#ffcb3d"/g).length; return /far is it/.test(q.ask) ? A(q) === sum(on.map(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([p, r]) => !has.has([x + p, y + r].join())).length)) : A(q) === on.length + halves / 2; },
  rectangle: q => { const f = figureOf(q.pic), given = /(perimeter|area) is ([\d,]+)/.exec(q.ask), P = sum(f.sides), a = A(q); if (given) return texts(q.pic).some(t => t.t === "?") && near(given[1] === "perimeter" ? P : f.area, num(given[2]), num(given[2]) * .03) && near(a, f.sides[0], .5); return /perimeter/.test(q.ask) ? near(P, a, .6) : near(f.area, a, a * .02); },
  compound: q => { const f = figureOf(q.pic); return /perimeter/.test(q.ask) ? near(sum(f.sides), A(q), .6) : near(f.area, A(q), A(q) * .02); },
  regularperimeter: q => { const n = { square: 4, triangle: 3, pentagon: 5, hexagon: 6, octagon: 8 }[/(square|triangle|pentagon|hexagon|octagon)/.exec(q.ask)[1]], v = num(/(\d+) cm/.exec(q.ask)[1]); return corners(polygonOf(q.pic)) === n && A(q) === (/^Each side/.test(q.ask) ? n * v : v / n); },
  slantarea: q => { const t = texts(q.pic).map(x => parseInt(x.t)); return A(q) === t[0] * t[1] / (/triangle/.test(q.pic) ? 2 : 1); },
  samearea: q => { const m = /area of (\d+)/.exec(q.ask); if (/Do they/.test(q.ask)) { const w = q.why.match(/\d+/g).map(Number); return chosen(q) === "no" && w[0] * w[1] === +m[1] && w[3] * w[4] === +m[1] && w[2] === 2 * (w[0] + w[1]) && w[5] === 2 * (w[3] + w[4]) && w[2] !== w[5]; } return only(q, o => { const [a, b] = o.match(/\d+/g).map(Number); return a * b === +m[1]; }); },
  volume: q => { const t = texts(q.pic).map(x => parseInt(x.t)); if (t.length) return A(q) === t[0] * t[1] * t[2]; return A(q) === cubesIn(q.pic); },
  circle: q => { const m = /The (radius|diameter) is (\d+)/.exec(q.ask); if (m) return A(q) === (m[1] === "radius" ? m[2] * 2 : m[2] / 2) && texts(q.pic)[0].t === m[2] + " cm"; const p = q.pic; return chosen(q) === (/stroke="#e04a31" stroke-width="5"/.test(p) ? "circumference" : /M-58 0L58 0/.test(p) ? "diameter" : /M0 0L58 0/.test(p) ? "radius" : ""); },
  // charts
  tally: q => chartAnswer(q, "tally"), blockchart: q => chartAnswer(q, "blockchart"), pictogram: q => chartAnswer(q, "pictogram"), barchart: q => chartAnswer(q, "barchart"), tabledata: q => chartAnswer(q, "tabledata"),
  twoway: q => tableOf(q.pic).slice(1).every(r => { const v = r.slice(1).map(c => c === "?" ? A(q) : num(c)); return v[0] + v[1] === v[2]; }),
  linegraph: q => { const t = texts(q.pic), y = scale(t.filter(x => isNumber(x.t) && x.size === 13 && x.x < 44).map(x => [x.y - 5, num(x.t)])), dots = all(q.pic, /<circle[^>]*class="dot"[^>]*>/g).map(c => [+attr(c, "cx"), Math.round(y(+attr(c, "cy")) * 100) / 100]), low = Math.max(...t.filter(x => x.x < 44).map(x => x.y)), names = t.filter(x => x.y > low + 5 && x.x > 44 && x.y < low + 25).map(x => [x.t, dots.sort((a, b) => Math.abs(a[0] - x.x) - Math.abs(b[0] - x.x))[0][1]]), at = Object.fromEntries(names); const full = d => names.map(n => n[0]).filter(n => new RegExp(`\\b${{ Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday" }[n] || n}\\b`).test(d)); const when = /^When is the .* (\d+) \S+\?$/.exec(q.ask); if (when) return only(q, o => at[o.replace(/ hours?$/, "")] === +when[1]); const said = full(q.ask); if (/from/.test(q.ask)) return said.length === 2 && A(q) === Math.abs(at[said[0]] - at[said[1]]) && (/go up/.test(q.ask) === (at[said[1]] > at[said[0]])); return said.length === 1 && at[said[0]] === A(q); },
  piechart: q => { const t = texts(q.pic), names = t.filter(x => x.size === 16), slices = [...q.pic.matchAll(/class="slice"[^>]*fill="(#\w+)" d="M80 80L([\d.]+) ([\d.]+)A74 74 0 (\d) 1 ([\d.]+) ([\d.]+)Z"/g)].map(m => { const a = (x, y) => (Math.atan2(x - 80, 80 - y) * 180 / Math.PI + 360) % 360; let d = (a(+m[5], +m[6]) - a(+m[2], +m[3]) + 360) % 360; return [m[1], d / 360]; }), keys = all(q.pic, /<rect [^>]*width="17"[^>]*>/g).map(r => [attr(r, "fill"), names.find(n => near(n.y, +attr(r, "y") + 14, 1)).t]), share = Object.fromEntries(keys.map(([c, n]) => [n, slices.find(s => s[0] === c)[1]])), name = Object.keys(share).find(n => new RegExp(`\\b${n}\\b`, "i").test(q.ask)), n = /^(\d+) people/.exec(q.ask); if (!near(sum(Object.values(share)), 1, .01)) return false; if (q.options) return only(q, o => near(value(o), share[name], .01)); return /altogether/.test(q.ask) ? near(n[1] / share[name], A(q), .5) : near(n[1] * share[name], A(q), .3); },
  mean: q => { const m = /mean of (\d+) numbers is (\d+)\. \w+ of them are (.*)\. What/.exec(q.ask); if (m) { const v = m[3].match(/\d+/g).map(Number); return v.length === m[1] - 1 && near((sum(v) + A(q)) / m[1], +m[2]); } const v = q.sum.split("\n")[0].split(", ").map(num); return near(sum(v) / v.length, A(q)); },
  // sets of facts
  tablescheck: q => { const seen = new Set(), first = {}; const good = q.items.every(i => { const [, a, b] = /^(\d+) × (\d+) = _$/.exec(i.sum).map(Number), key = [a, b].sort((x, y) => x - y).join(); if (seen.has(key)) return false; seen.add(key); first[a] = (first[a] || 0) + 1; return a * b === num(i.answer[0]) && a > 1 && a < 13 && b > 1 && b < 13; }); const min = { 3: 1, 4: 1, 5: 1, 6: 2, 7: 2, 8: 2, 9: 2, 11: 1, 12: 2 }, max = { 2: 2, 3: 3, 4: 3, 5: 3, 6: 4, 7: 4, 8: 4, 9: 4, 10: 2, 11: 3, 12: 4 }; return good && q.items.length === 25 && Object.entries(max).every(([t, m]) => (first[t] || 0) <= m && (first[t] || 0) >= (min[t] || 0)); },
};

// ---------- Helpers for the checkers ----------

const permutations = l => l.length < 2 ? [l] : l.flatMap((x, i) => permutations([...l.slice(0, i), ...l.slice(i + 1)]).map(p => [x, ...p]));
const isPrime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
function canonical(n) { const v = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; let o = ""; for (const [k, t] of v) while (n >= k) { o += t; n -= k; } return o; }
const apply = (v, s) => { const [op, k] = s.split(" "); return op === "+" ? v + +k : op === "−" ? v - k : op === "×" ? v * k : v / k; };
function sorted(q) {
  if (q.events) return [["Wake up", "Eat lunch", "Go to bed"], ["Plant a seed", "See a shoot", "Pick a flower"], ["Put on socks", "Put on shoes", "Go outside"], ["Mix a cake", "Bake it", "Eat a slice"], ["Get in the bath", "Wash", "Get dry"], ["Morning", "Afternoon", "Evening"], ["Yesterday", "Today", "Tomorrow"], ["Egg", "Chick", "Hen"]].some(e => e.join() === q.answer.join()) && [...q.tiles].sort().join() === [...q.answer].sort().join();
  const v = q.answer.map(t => value(t)), down = /biggest first/.test(q.ask);
  return v.every((x, i) => !i || (down ? x < v[i - 1] - 1e-9 : x > v[i - 1] + 1e-9)) && [...q.tiles].sort().join() === [...q.answer].sort().join() && q.tiles.join() !== q.answer.join();
}
// A sum with a frame, a row or a bar beside it: the drawing has to show the same numbers.
function framed(q, op) {
  const said = q.how === "pick" ? { ...q, answer: chosen(q) } : q;
  if (!sumHolds(said)) return false;
  if (!q.pic) return true;
  const m = /^([\d,]+|_) (\S) ([\d,]+|_) = /.exec(q.sum), blue = all(q.pic, /class="one"/g).length;
  if (/number line/.test(q.pic)) { const { at } = lineReader(q.pic), [, x1, x2] = /M([\d.]+) [\d.]+Q[^"]* ([\d.]+) [\d.]+" stroke="#4a74f0"/.exec(q.pic).map(Number); return near(at(x1), num(m[1]), .2) && near(at(x2), num(said.answer), .2); }
  if (/bar split/.test(q.pic)) { const t = texts(q.pic).map(x => x.t === "?" ? num(said.answer) : num(x.t)); return t[0] === t[1] + t[2]; }
  if (op === "−") return blue === num(m[1]) && all(q.pic, /opacity="\.4"/g).length === num(m[3]);
  if (/Two rows/.test(q.pic) || !/_ \+|\+ _/.test(q.sum)) return blue === num(m[1]) + num(m[3]);
  return blue === num(m[1] === "_" ? m[3] : m[1]);
}
const dots = (q, test) => count(q.pic, "one") > 0 && (q.sum && q.sum.includes("=") ? sumHolds(q.how === "pick" ? { ...q, answer: chosen(q) } : q) : true) && test();
function columnHolds(q) { // the digits a child fills in have to give the right answer
  if (!sumHolds(q)) return false;
  const g = q.grid, cells = {};
  for (const s of g.steps) { cells[s.x + "," + s.y] = s.d; for (const c of s.then) if (c.cls === "done" && /^\d$/.test(c.t)) cells[c.x + "," + c.y] ??= +c.t; if (/undefined|NaN/.test(s.tip + s.help)) return false; }
  const divide = q.bus, row = divide ? 0 : Math.max(...g.steps.map(s => s.y));
  const read = Object.entries(cells).filter(([k]) => +k.split(",")[1] === row).sort((a, b) => a[0].split(",")[0] - b[0].split(",")[0]).map(c => c[1]).join("");
  return +read === +[].concat(q.answer).join("") && g.steps.every(s => s.x >= 0 && s.x < g.w && s.y < g.h && s.d >= 0 && s.d < 10);
}
function bricks(rows, q) {
  const n = rows.length, v = rows.map(r => r.map(t => t === "?" ? A(q) : t === "" ? null : num(t)));
  // Fill in every brick that can be worked out, and see that nothing disagrees.
  for (let turn = 0; turn < 9; turn++) for (let y = 0; y < n - 1; y++) for (let x = 0; x < v[y].length; x++) {
    const [t, a, b] = [v[y][x], v[y + 1][x], v[y + 1][x + 1]];
    if (a != null && b != null) { if (t == null) v[y][x] = a + b; else if (!near(t, a + b)) return false; } else if (t != null && a != null) v[y + 1][x + 1] = t - a; else if (t != null && b != null) v[y + 1][x] = t - b;
  }
  return v.flat().every(x => x != null && x >= 0);
}
// A story sum: find the numbers in the words, and the sum that this kind of story needs.
function storyHolds(q) {
  const n = q.ask.match(/\d[\d,]*/g).map(num), t = q.ask, a = A(q.how === "pick" ? { answer: chosen(q) } : q), [x, y, z] = n;
  const is = v => v.some(w => near(w, a));
  if (n.length === 2) {
    if (/at first|start with/.test(t)) return is([x + y]);
    if (/more get on|finds \d+ more|gives him|blue books|in another|\d+ more fly|pieces of fruit|altogether\?$/.test(t) && !/cost £|tickets cost/.test(t)) return is([x + y]);
    if (/How many pages ahead|How many more|fewer|much longer|are left\?|How many are (left|still|white|boys|empty)|still in the pot|got left|still there|pieces are left/.test(t)) return is([x - y]) && x > y;
    if (/equally between|equal teams|between \d+ bowls|vases/.test(t)) return is([x / y]);
    if (/tickets cost £\d+ altogether|How much is one ticket/.test(t)) return is([y / x]);
    if (/boxes of|rows of \d+\. How many rows|saves £|pieces \d+ m|groups of/.test(t)) return is([x / y]);
    if (/children sit at each|eggs in a box|pages every day|stickers in a pack|rows of chairs|ticket costs £|every week/.test(t)) return is([x * y]);
  }
  if (n.length === 3) {
    if (/get off|gives away|lends out/.test(t)) return is([x + y - z]);
    if (/in the morning and [\d,]+ in the afternoon|for one string|upstairs/.test(t)) return is([x - y - z]);
    if (/do not work|She drops|are lost/.test(t)) return is([x * y - z]);
    if (/already has|at the back|and a map/.test(t)) return /cost £/.test(t) ? is([x * y + z]) : is([x * y + z]);
    if (/buys \d+ packs of each|do \d+ of each|for \d+ days/.test(t)) return is([(x + y) * z]);
    if (/keeps|are away|puts \d+ on a wall/.test(t)) return is([(x - y) / z]);
  }
  throw Error("no way to check this story: " + t);
}
function evenlyCut(svg) { // are all the pieces of a cut square the same size?
  const lines = [...svg.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)].map(m => m.slice(1).map(Number)), n = 60, id = new Map();
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { // colour a grid of points by which side of each cut they are on
    const x = 4 + (i + .5) * 96 / n, y = 4 + (j + .5) * 96 / n, key = lines.map(([a, b, c, d]) => { const side = (c - a) * (y - b) - (d - b) * (x - a) > 0 ? 1 : 0, whole = Math.abs(c - a) > 90 || Math.abs(d - b) > 90; return whole ? side : (Math.min(a, c) - .1 <= x && x <= Math.max(a, c) + .1) || Math.abs(c - a) < 1 && Math.min(b, d) <= y && y <= Math.max(b, d) ? side : 2; }).join("");
    id.set(key, (id.get(key) || 0) + 1);
  }
  const v = [...id.values()].filter(c => c > 20);
  return (v.length === 2 || v.length === 4) && Math.max(...v) - Math.min(...v) < n * n * .035;
}
const corners = p => p.filter((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], d = angleAt(b, a, c); return d < 178; }).length;
const lengths = p => p.map((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]); });
const isRegular = svg => { const p = polygonOf(svg), l = lengths(p), g = p.map((b, i) => angleAt(b, p[(i + p.length - 1) % p.length], p[(i + 1) % p.length])); return Math.max(...l) - Math.min(...l) < 1.2 && Math.max(...g) - Math.min(...g) < 1.5; };
const round = svg => /<circle/.test(svg) || /<ellipse/.test(svg);
function sameKind(svg, name) { // could this drawing also be called by this name?
  if (name === "circle") return /<circle/.test(svg);
  if (round(svg)) return false;
  const p = polygonOf(svg), n = corners(p), l = lengths(p), right = n === 4 && p.every((b, i) => near(angleAt(b, p[(i + 3) % 4], p[(i + 1) % 4]), 90, 1)), equal = Math.max(...l) - Math.min(...l) < 1.2;
  if (name === "square") return right && equal; if (name === "rectangle") return right && !equal; return n === SIDES[name];
}
const shapeIs = sameKind;
function opening(svg) { // how far an angle opens, clockwise from its first arm
  const [a, b] = [...svg.matchAll(/M0 0L(-?[\d.]+) (-?[\d.]+)/g)].map(m => Math.atan2(+m[1], -m[2]) * 180 / Math.PI);
  return Math.round(((b - a) % 360 + 360) % 360 * 10) / 10;
}
function angleHolds(q) {
  const p = q.pic, a = A(q), names = texts(p);
  if (/straight line"|around a point"/.test(p)) {
    const rays = [...p.matchAll(/M0 0L(-?[\d.]+) (-?[\d.]+)/g)].map(m => Math.atan2(+m[1], -m[2]) * 180 / Math.PI), whole = /around/.test(p) ? 360 : 180, gaps = rays.map((r, i) => i === rays.length - 1 ? whole === 360 ? ((rays[0] - r) % 360 + 360) % 360 : null : ((rays[i + 1] - r) % 360 + 360) % 360).filter(g => g != null);
    const known = names.filter(t => t.t !== "?").map(t => parseInt(t.t));
    // A right angle can be marked with a square and no number.
    return near(sum(gaps), whole, .5) && near(sum(known) + a, whole, .01) && known.every(k => gaps.some(g => near(g, k, .6))) && gaps.some(g => near(g, a, .6)) && gaps.length === known.length + 1;
  }
  if (/lines crossing/.test(p)) { const k = parseInt(names.find(t => t.t !== "?").t), o = names.find(t => t.t === "?"), g = names.find(t => t.t !== "?"); const opposite = near(o.y, g.y, 1); const rays = [...p.matchAll(/M0 0L(-?[\d.]+) (-?[\d.]+)/g)].map(m => Math.atan2(+m[1], -m[2]) * 180 / Math.PI); return a === (opposite ? k : 180 - k) && rays.some(r => rays.some(s => near(((r - s) % 360 + 360) % 360, k, .6))); }
  const pts = polygonOf(p), real = pts.map((b, i) => angleAt(b, pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]));
  // Match each written angle to the nearest corner.
  const near2 = t => pts.map((c, i) => [Math.hypot(c[0] - t.x, c[1] - (t.y - 5)), i]).sort((m, n) => m[0] - n[0])[0][1];
  const total = (pts.length - 2) * 180, known = names.filter(t => t.t !== "?");
  if (!known.every(t => near(real[near2(t)], parseInt(t.t), 2.2)) || !near(real[near2(names.find(t => t.t === "?"))], a, 3)) return false;
  if (/two marked sides/.test(q.ask)) { const k = parseInt(known[0].t); return near(real[0], real[2], .5) && (near2(known[0]) === 1 ? a === (180 - k) / 2 : a === 180 - 2 * k); }
  return known.length === pts.length - 1 && sum(known.map(t => parseInt(t.t))) + a === total;
}
const thermometer = svg => Math.round(scale(texts(svg).filter(t => isNumber(t.t)).map(t => [t.x, num(t.t)]))(+/class="mercury"[^>]*d="M26 31H([\d.]+)"/.exec(svg)[1]) * 10) / 10;
function cubesIn(svg) { // count the cuts along each edge of a drawn cuboid
  const [front, top] = [...svg.matchAll(/<path d="(M[^"]*Z)"/g)].map(m => path(m[1])), cuts = [...svg.matchAll(/<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)" \/>/g)].map(m => m.slice(1).map(Number));
  const W = front[1][0] - front[0][0], up = cuts.filter(c => near(c[0], c[2], .1) && c[0] < front[1][0] - 1).length, across = cuts.filter(c => near(c[1], c[3], .1) && near(c[0], front[0][0], .2) && c[1] > front[0][1] + 1).length, deep = cuts.filter(c => near(c[1], c[3], .1) && c[1] < front[0][1] - 1 && near(Math.abs(c[2] - c[0]), W, .5)).length;
  return (up + 1) * (across + 1) * (deep + 1);
}

// ---------- Checking one question ----------

const PLAIN = new Set(["parts", "addthree", "equal", "table", "split", "multiply", "divide", "shift", "bidmas", "times3", "towhole", "equal2", "fracadd", "improper", "asdecimal", "divide2", "decparts", "decadd", "dectimes", "decdivide"]); // the sum says it all
// These have no working out to check, so read them all again after changing them.
const READ = new Set(["quicker", "timeunit", "solid", "solidface", "quad"]);
const PLURAL = /(?<![\d.,£])1 (?!is\b|goes\b|changes\b|less\b)[a-z]+s\b(?!’)/;

function check(q) {
  const kind = q.line.split(" ")[0], found = [], say = t => found.push(t);
  const words = [q.ask, q.sum, q.help, q.why, ...(q.pictures ? [] : q.options || [])].filter(Boolean).join(" | ");
  if (/undefined|NaN|null|Infinity|\[object/.test(words + (q.pic || ""))) say("something is missing in the words");
  if (/[–—]/.test(words)) say("long dash");
  if (PLURAL.test(words)) say(`"${PLURAL.exec(words)[0]}" should be singular`);
  if (q.options && (q.options.length < 2 || !(q.right >= 0 && q.right < q.options.length) || !q.pictures && new Set(q.options).size !== q.options.length)) say("the choices are wrong");
  if (q.how === "type") {
    const gaps = ((q.ask || "") + q.sum).split("_").length - 1;
    if (gaps !== q.answer.length) say(`${gaps} boxes for ${q.answer.length} answers`);
    for (const a of q.answer) { if (!/^-?\d+(\.\d+)?$/.test(a)) say(`"${a}" cannot be typed`); if (/-/.test(a) && !q.negative) say("needs a minus key"); if (/\./.test(a) && !q.point) say("needs a decimal point key"); }
  }
  if (q.how === "drill") { q.items.forEach(i => check({ ...i, how: "type", point: q.point, negative: q.negative }).forEach(t => say(`${i.ask || ""} ${i.sum}: ${t}`))); if (new Set(q.items.map(i => i.ask + i.sum)).size !== q.items.length) say("the same fact twice"); return found; }
  try {
    const test = CHECK[kind] || (PLAIN.has(kind) ? x => sumHolds(x.how === "pick" ? { ...x, answer: chosen(x) } : x) : null);
    if (kind === "events") { if (!sorted(q)) say("out of order"); }
    else if (test) { const ok = test(q); if (ok !== true) say(ok === null ? "could not be checked" : "the answer does not check out"); }
    else if (!READ.has(kind)) say("there is no check for this kind of question");
  } catch (e) { say("could not be checked: " + e.message.slice(0, 140)); }
  return found;
}
module.exports = { check, READ };
