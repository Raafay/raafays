// Reads the maths lesson files and turns them into pages. make.js calls this.
// Every page shows one version of each question as real text and drawings, so it can still
// be used with JavaScript off. With JavaScript on, the numbers are new each time.
"use strict";
const vm = require("vm");
const Maths = require("../maths/core.js");
const FILES = ["numbers.js", "fractions.js", "measures.js"];
const home = {}; // which file each kind of question lives in
for (const file of FILES) {
  const before = new Set(Object.keys(Maths.kinds));
  require("../maths/" + file);
  for (const kind of Object.keys(Maths.kinds)) if (!before.has(kind)) home[kind] = file;
}
const { html, width, pics } = Maths;

const YEARS = {
  reception: { name: "Reception", chip: "Reception", ages: "4 to 5", description: "Free maths practice for Reception. Count, compare, share and find numbers inside numbers. Five minutes a day, read aloud." },
  "year-1": { name: "Year 1", chip: "1", ages: "5 to 6", description: "Free Year 1 maths practice: numbers to 100, adding and taking away to 20, halves and quarters, time and money." },
  "year-2": { name: "Year 2", chip: "2", ages: "6 to 7", description: "Free Year 2 maths practice: tens and ones, the 2, 5 and 10 times tables, fractions, money, shapes and charts." },
  "year-3": { name: "Year 3", chip: "3", ages: "7 to 8", description: "Free Year 3 maths practice: numbers to 1,000, written methods, the 3, 4 and 8 times tables, fractions and time." },
  "year-4": { name: "Year 4", chip: "4", ages: "8 to 9", description: "Free Year 4 maths practice: every times table to 12 × 12, a practice tables check, decimals, area and angles." },
  "year-5": { name: "Year 5", chip: "5", ages: "9 to 10", description: "Free Year 5 maths practice: numbers to a million, long multiplication, primes, percentages, angles and volume." },
  "year-6": { name: "Year 6", chip: "6", ages: "10 to 11", description: "Free Year 6 maths practice: long division, fractions, ratio, algebra, and practice for the tests in May." },
};
const YOUNG = /^(reception|year-[12])$/;
const HALVES = ["Autumn 1", "Autumn 2", "Spring 1", "Spring 2", "Summer 1", "Summer 2"];

// ---------- Reading a lesson file ----------

// "add max=10 x2" is two cards.
const cards = text => { const [, line, times] = /^(.*?)(?:\s+x(\d+))?$/.exec(text.trim()); return Array.from({ length: +(times || 1) }, () => line); };

function readYear(id, text) {
  const errors = [], lessons = [];
  let l = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim(), where = `${id} line ${i + 1}`;
    if (!line || line.startsWith("#")) return;
    const head = /^== (\w+ \d), (Week \d|Review)$/.exec(line);
    if (head) {
      const [, half, week] = head;
      l = { year: id, half, week, name: `${half}, ${week}`, half_id: half.toLowerCase().replace(" ", "-"), ask: [], facts: [], stretch: [], learn: [], covers: [] };
      l.short = `${l.half_id}/${week.toLowerCase().replace(" ", "-")}`;
      l.slug = (id === "reception" ? "" : id + "/") + l.short;
      lessons.push(l);
      return;
    }
    const [, key, value] = /^(\w+): (.+)$/.exec(line) || [];
    if (!l || !key) return errors.push(`${where}: "${line}" is not a lesson line`);
    if (key === "ask" || key === "stretch") l[key].push(...cards(value));
    else if (key === "facts") l.facts.push(...cards(value).map(f => /^\d/.test(f) ? "drill " + f : f)); // "5 bond to=10" is a set of five
    else if (key === "learn") l.learn.push(value);
    else if (key === "covers") l.covers.push(...value.split(/[ ,]+/));
    else if (["card", "tiles", "together"].includes(key)) l[key] = value;
    else errors.push(`${where}: there is no "${key}" line`);
  });
  const expected = HALVES.flatMap(h => ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Review"].map(w => `${h}, ${w}`));
  const got = lessons.map(x => x.name);
  if (got.join("|") !== expected.join("|")) errors.push(`${id}: the lessons should run from Autumn 1, Week 1 to Summer 2, Review. Missing or out of order: ${expected.filter((e, i) => got[i] !== e).slice(0, 4).join("; ")}`);
  for (const x of lessons) {
    if (!x.card || !x.tiles || !x.together) errors.push(`${id}, ${x.name}: needs a card, tiles and together line`);
    if (x.week !== "Review" && (x.ask.length < 5 || !x.learn.length || !x.facts.length || x.stretch.length < 2)) errors.push(`${id}, ${x.name}: needs a learn card, five questions, some facts and two stretch questions`);
  }
  return { lessons, errors };
}

// Bring back questions from two weeks and about six weeks before. The first weeks use the year before.
function addLookBack(years) {
  const all = Object.values(years).flat();
  all.forEach((l, i) => {
    l.back = [];
    if (l.week === "Review") {
      const weeks = all.filter(x => x.year === l.year && x.half === l.half && x !== l);
      l.ask = [...weeks.flatMap(w => [w.ask[1], w.ask[w.ask.length - 1]]), ...l.ask];
      if (!l.facts.length) l.facts = [weeks[4].facts[0]];
      if (!l.stretch.length) l.stretch = [weeks[1].stretch[0], weeks[3].stretch[0]];
      return;
    }
    for (const [ago, which] of [[2, 2], [7, 3]]) {
      let j = i - ago;
      if (j >= 0 && all[j].week === "Review") j--;
      if (j < 0) continue;
      const from = all[j].ask;
      l.back.push(from[Math.min(which, from.length - 1)]);
    }
    l.back = [...new Set(l.back)].filter(q => !l.ask.includes(q));
  });
}

// ---------- Cards ----------

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const curly = s => s.replace(/'/g, "’");

// A teaching card: "a drawing | a line of maths | what to say". The first two can be left empty.
function readLearn(l, text) {
  const parts = text.split("|").map(t => t.trim());
  if (parts.length !== 3) throw Error(`${l.year}, ${l.name}: a learn line needs a drawing, a line of maths and some words, with | between them`);
  const [picture, sum, note] = parts;
  const pic = picture ? vm.runInNewContext(picture, { ...pics, r: Maths.random(l.slug) }) : "";
  if (picture && typeof pic !== "string") throw Error(`${l.year}, ${l.name}: "${picture}" did not make a drawing`);
  const say = Maths.spoken(Maths.speech([sum && !/^[^a-zA-Z0-9]*$/.test(sum) ? sum.replace(/_/g, "").replace(/ {2,}/g, ". ").replace(/([^.?!])$/, "$1.") : "", note].filter(Boolean).join(" "), YOUNG.test(l.year)));
  // Two sums on one line, with a wide gap between them, go under each other if they are long.
  return { pic, sum: sum && curly(sum.replace(/ {2,}/g, width(sum) > 14 ? "\n" : "\u2003")), note: curly(note), say };
}

const shown = q => { let i = 0; const answers = [].concat(q.answer).map(a => Maths.show(+a) === "NaN" ? a : String(a).replace("-", "−")); return (q.sum || "_").replace(/_/g, () => answers[i++] ?? ""); };
function answerText(q) {
  if (q.how === "pick") return q.pictures ? `Number ${q.right + 1}` : html(q.options[q.right]);
  if (q.how === "drill" || q.how === "check") return q.items.map(i => html((i.ask ? i.ask + " " : "") + i.sum.replace(/_/g, () => i.answer[0]))).join(", ");
  if (q.how === "order") return q.answer.map(t => html(t)).join(", ");
  if (q.how === "two") return q.answer.join(" and ");
  if (q.how === "line") return "";
  if (q.how === "clock" || q.how === "squares") return "Look at it together.";
  if (q.how === "plot") return `${q.answer[0]} along and ${q.answer[1]} up`;
  if (q.how === "coins") return "There are many ways. Add your coins up to check.";
  if (q.how === "column") return html(shown(q));
  return q.how === "type" ? html(shown(q).replace(/\n/g, ", ")) : esc(q.answer);
}
const line = text => `<p class="sum" style="--n:${width(text)}">${html(text)}</p>`;

function questionHtml(q) {
  const out = [];
  if (q.title) out.push(`<p class="caption">${esc(q.title)}</p>`);
  if (q.ask) out.push(`<p class="ask">${html(q.ask)}</p>`);
  if (q.pic && q.how !== "column") out.push(`<div class="pic-box">${q.pic}</div>`);
  if (q.how === "drill" || q.how === "check") out.push(`<p class="ask">${q.items.slice(0, 25).map(i => html((i.ask ? i.ask + " " : "") + i.sum)).join("<br>")}</p>`);
  else if (q.how === "column") out.push(`<div class="pic-box">${q.pic}</div>`);
  else if (q.sum) out.push(line(q.sum));
  if (q.options) out.push(`<ul class="choices">${q.options.map(o => `<li>${q.pictures ? o : html(o)}</li>`).join("")}</ul>`);
  if (q.tiles) out.push(`<ul class="choices">${q.tiles.map(o => `<li>${html(o)}</li>`).join("")}</ul>`);
  const answer = answerText(q);
  if (answer) out.push(`<details class="answer"><summary>Answer</summary>${answer}</details>`);
  return out.join("\n    ");
}

function makeCards(l) {
  const young = YOUNG.test(l.year), list = [];
  l.looks = l.learn.map(text => readLearn(l, text));
  l.looks.forEach(k => list.push({ part: "Look", cls: "start", data: { look: 1, say: k.say }, html: `<div class="look">${k.pic}${k.sum ? line(k.sum) : ""}</div>\n    <p class="note">${html(k.note)}</p>` }));
  const add = (part, q, more) => list.push({ part, data: { q, ...more }, html: questionHtml(Maths.make(q, 0, young)) });
  l.ask.forEach(q => add("Practise", q));
  l.facts.forEach(q => add("Quick facts", q));
  l.back.forEach(q => add("Look back", q));
  l.stretch.forEach(q => add("Stretch", q, { stretch: 1 }));
  return list;
}
const questionsOf = l => [...l.ask, ...l.facts, ...l.back, ...l.stretch];
// The files a lesson needs: only those with its kinds of question in them.
function filesFor(l) {
  const kinds = new Set(questionsOf(l).flatMap(q => q.startsWith("drill ") ? ["drill", ...q.replace(/^drill \d+ /, "").split(" / ").map(t => t.split(" ")[0])] : [q.split(" ")[0]]));
  return FILES.filter(f => f === "numbers.js" || [...kinds].some(k => home[k] === f));
}

// ---------- Pages ----------

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;
function share(title, description, url) {
  return `<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://raafays.com${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Raafays">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://raafays.com${url}">
<meta property="og:image" content="https://raafays.com/maths/preview.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;
}
const title = id => `${YEARS[id].name} maths practice`;

function lessonPage(l, list, { css, js, voice }) {
  const year = YEARS[l.year], back = `../../#${l.half_id}`, name = `${l.name}: ${curly(l.card)}`;
  const sections = list.map((c, i) => `  <section${c.cls ? ` class="${c.cls}"` : ""} data-card='${JSON.stringify(c.data).replace(/&/g, "&amp;").replace(/'/g, "&#39;")}'>${i ? "" : `\n    <a class="back" href="${back}">All weeks</a>`}
    <p class="part">${c.part}</p>
    ${c.html}
  </section>`);
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} | ${title(l.year)}</title>
${share(`${year.name} maths, ${name}`, year.description, `/maths/${l.slug}/`)}
${css}
${js}
<script defer src="/count.js"></script>
</head>
<body data-subject="maths" data-lesson="${l.slug}" data-year="${l.year}" data-title="${year.name} · ${l.half} · ${l.week}" data-track="${l.track}">
<h1 class="hide">${esc(`${year.name} maths, ${name}`)}</h1>
<main tabindex="0">

${sections.join("\n\n")}

  <section class="end">
    ${STAR}
    <p class="cheer">Well done!</p>
    <p class="together"><b>Try this together</b>${esc(curly(l.together))}</p>
    <a class="button" href="${back}">Back to all weeks</a>
  </section>

</main>
<script type="application/json" id="voice">${JSON.stringify(voice).replace(/</g, "\\u003c")}</script>
</body>
</html>
`;
}

function yearPage(id, lessons, { css, js, arrival, entry }) {
  const year = YEARS[id], up = id === "reception" ? "" : "../";
  const chips = Object.entries(YEARS).map(([k, y]) => `    <a href="${k === "reception" ? (up || "./") + "#reception" : `${up}${k}/`}"${k === id ? ' aria-current="page"' : ""}${y.chip === y.name ? "" : ` aria-label="${y.name}"`}>${y.chip}</a>`).join("\n");
  const blocks = HALVES.map(h => `  <h2 id="${h.toLowerCase().replace(" ", "-")}">${h}</h2>
  <ol class="lessons" role="list">
${lessons.filter(l => l.half === h).map(l => `    <li><a href="${l.short}/" data-slug="${l.slug}" data-count="${l.count}" data-letters="${esc(l.tiles)}" data-title="${h} · ${l.week}">
      <small>${l.week}</small><span class="preview phrase">${esc(curly(l.card)).replace(/(\w)-(?=\w)/g, "$1-\u2060")}</span>
      <span class="status" aria-hidden="true"></span>
    </a></li>`).join("\n")}
  </ol>`);
  const url = id === "reception" ? "/maths/" : `/maths/${id}/`;
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
${entry}${arrival}</script>
<title>${title(id)} | Raafays</title>
${share(title(id), year.description, url)}
${css}
${js}
<script defer src="/count.js"></script>
</head>
<body class="home" data-subject="maths" data-year="${id}" data-name="${year.name}">
<main>

  <header class="mast">
    <div><a class="brand" href="${up}../">raafays.com</a><span class="year">${year.name}</span>
      <h1>Maths practice</h1></div>
    <button class="circle help" hidden aria-label="Parent guide"></button>
  </header>
  <nav class="years" aria-label="School year">
${chips}
  </nav>
  <noscript>Pick a week, read each card and swipe up for the next one. Turn on JavaScript for new questions each time, sound and saved progress.</noscript>
  <div id="quick"></div>
  <div id="terms"></div>
  <div id="weeks">
${blocks.join("\n\n")}
  </div>
  <footer><span id="storage"></span><span class="links"><a href="${up}../phonics/${id === "reception" ? "#reception" : id + "/"}">Phonics and spelling</a><a href="${up}audio-credits.txt">Audio credits</a></span></footer>

</main>
</body>
</html>
`;
}

module.exports = { Maths, YEARS, YOUNG, readYear, addLookBack, makeCards, questionsOf, filesFor, lessonPage, yearPage };
