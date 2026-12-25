// make.js turns lessons.txt into the lesson pages and the phonics index.
//
// After editing lessons.txt, run:   node make.js
//
// It checks every word and sentence against the reading rules first.
// If anything breaks a rule it lists the problems and changes nothing.
// The pages it writes are plain HTML, so the site needs no build step.

"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
// Keep cached lessons in sync with the phonics styles after an update.
const STYLE_VERSION = require("crypto").createHash("sha256")
  .update(fs.readFileSync(path.join(ROOT, "style.css")))
  .digest("hex").slice(0, 10);

// Keep the homepage arrival animation when regenerating all 36 lessons.
const phonicsFile = name => fs.readFileSync(path.join(ROOT, 'phonics', name), 'utf8');
const arrival = phonicsFile('arrival.js');
const { blends } = require('./phonics/blends.js');
function assets(home) {
  const prefix = home ? '' : '../../';
  const files = home ? ['practice.css', 'practice.js'] :
    ['practice.css', 'practice.js', 'blends.js', 'sounds.js', 'words.js', 'player.js', 'lesson.js'];
  return files.map(file => {
    const version = require('crypto').createHash('sha256').update(phonicsFile(file)).digest('hex').slice(0, 10);
    const url = prefix + file + '?v=' + version;
    return file.endsWith('.css') ? `<link rel="stylesheet" href="${url}">` : `<script defer src="${url}"></script>`;
  }).join('\n');
}

// ---------- Rules that switch on at a point in the year ----------

const RULES_FROM = {
  finalS: "Autumn 2, Week 3",        // s added to the end: cats, chips
  twoParts: "Spring 1, Week 4",      // words in two parts: rab-bit, rock-et
  ing: "Spring 2, Week 4",           // words ending -ing: cook-ing
  sSaysZInside: "Spring 2, Week 5",  // s saying z in the middle: visit
  es: "Spring 2, Week 5",            // words ending -es: box-es
  clusters: "Summer 1, Week 1",      // consonants side by side: tent, frog
  edEst: "Summer 1, Week 5",         // words ending -ed and -est
};

// Sounds that count as vowels. Everything else taught is a consonant.
const VOWELS = new Set([
  "a", "e", "i", "o", "u",
  "ai", "ee", "igh", "oa", "oo", "ar", "or", "ur", "ow", "oi", "ear", "air", "er",
]);
const SHORT_VOWELS = new Set(["a", "e", "i", "o", "u"]);

// Words whose letters are taught but which do not say what a child would
// sound out. They are only allowed as tricky words.
const WRONG_SOUND = new Set(`
  snow show low grow blow slow row tow mow throw own bowl glow flow know crow
  bear pear wear tear swear learn earth early heard search
  war warm ward swarm word work world worm worse
  was want what wash watch wasp swan squash
  son won ton front month mother brother other
  put push pull full bull school chef
  find kind mind wild child most post both cold gold old hold told
  baby lady
`.split(/\s+/).filter(Boolean));

// Old addresses from before the lessons were sorted into terms.
const OLD_ADDRESSES = {
  "s-a-t-p": "Autumn 1, Week 1",
  "i-n-m-d": "Autumn 1, Week 2",
  "g-o-c-k": "Autumn 1, Week 3",
  "ck-e-u-r": "Autumn 1, Week 4",
  "h-b-f-l": "Autumn 1, Week 5",
  "ff-ll-ss-j": "Autumn 2, Week 1",
  "v-w-x-y": "Autumn 2, Week 2",
  "z-zz-qu-ch": "Autumn 2, Week 3",
  "sh-th-ng-nk": "Autumn 2, Week 4",
  "s-says-z": "Autumn 2, Week 5",
};

// ---------- Read lessons.txt ----------

function readLessons(text) {
  const lessons = [];
  let lesson = null;
  let list = null; // the field that indented lines belong to
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/\s+$/, "");
    const where = `lessons.txt line ${i + 1}`;
    if (!line.trim() || line.trim().startsWith("#")) return;
    const head = line.match(/^==\s*(.+?)\s*$/);
    if (head) {
      const m = head[1].match(/^(Autumn|Spring|Summer) ([12]), (Week [1-5]|Review)$/);
      if (!m) throw new Error(`${where}: heading should look like "== Autumn 1, Week 1" or "== Autumn 1, Review"`);
      lesson = {
        name: head[1], half: `${m[1]} ${m[2]}`, week: m[3],
        slug: `${m[1]}-${m[2]}/${m[3]}`.toLowerCase().replace(" ", "-"),
        card: "", sounds: [], words: [], sentences: [], tricky: [],
      };
      lessons.push(lesson);
      list = null;
      return;
    }
    if (!lesson) throw new Error(`${where}: start with a "== ..." heading`);
    if (/^\s/.test(line)) {
      if (!list) throw new Error(`${where}: indented line with nothing above it to belong to`);
      list(line.trim(), where);
      return;
    }
    const field = line.match(/^(card|sound|words|sentences|tricky):\s*(.*)$/);
    if (!field) throw new Error(`${where}: expected card:, sound:, words:, sentences: or tricky:`);
    const [, key, value] = field;
    if (key === "card") { lesson.card = value; list = null; }
    if (key === "sound") {
      const [mark, example, note] = value.split("|").map((s) => (s || "").trim());
      if (!mark || !example) throw new Error(`${where}: sound needs "letters | example word | line for the adult"`);
      lesson.sounds.push({ mark, example, note: note || "" });
      list = null;
    }
    if (key === "words" || key === "tricky") {
      const add = (v) => lesson[key].push(...v.split(/\s+/).filter(Boolean));
      add(value);
      list = add;
    }
    if (key === "sentences") {
      const add = (v) => lesson.sentences.push(v);
      if (value) add(value);
      list = add;
    }
  });
  return lessons;
}

// ---------- Check a word sound by sound ----------

// Every way of splitting a part into taught sounds.
function splits(part, taught) {
  if (part === "") return [[]];
  const out = [];
  for (let len = 3; len >= 1; len--) {
    const g = part.slice(0, len);
    if (g.length === len && taught.has(g)) {
      for (const rest of splits(part.slice(len), taught)) out.push([g, ...rest]);
    }
  }
  return out;
}

function problemsInSplit(segs, at, isLastPart) {
  const p = [];
  const cons = (g) => g !== undefined && !VOWELS.has(g);
  for (let i = 0; i < segs.length; i++) {
    const g = segs[i], next = segs[i + 1], after = segs[i + 2];
    if (cons(g) && cons(next)) {
      const finalS = next === "s" && i + 1 === segs.length - 1 && isLastPart && at.finalS;
      if (!at.clusters && !finalS) p.push(`two consonant sounds side by side (${g} ${next})`);
    }
    if (VOWELS.has(g) && next !== undefined && VOWELS.has(next)) p.push(`two vowel sounds side by side (${g} ${next})`);
    if (SHORT_VOWELS.has(g) && ["r", "w", "y"].includes(next) && (after === undefined || cons(after))) {
      p.push(`"${g}${next}" needs a sound that is not taught yet`);
    }
    if (g === "y" && !VOWELS.has(next)) p.push(`y used as a vowel`);
  }
  return p;
}

function checkWord(word, taught, at) {
  const problems = [];
  if (!/^[a-z]+(-[a-z]+)?$/.test(word)) return { problems: [`only lower-case letters, with one - for a word in two parts`], segs: [] };
  const parts = word.split("-");
  const whole = parts.join("");
  if (parts.length > 1 && !at.twoParts) problems.push(`two-part word before ${RULES_FROM.twoParts}`);
  if (WRONG_SOUND.has(whole)) problems.push(`does not sound the way it is spelt`);
  if (/c[eiy]/.test(whole)) problems.push(`soft c (as in city) is not taught`);
  if (!at.sSaysZInside && /[aeiou]s[aeiou]/.test(whole)) problems.push(`s between vowels may say z, not taught until ${RULES_FROM.sSaysZInside}`);
  if (!at.es && /(x|ch|sh|ss|zz)es$/.test(whole)) problems.push(`-es ending before ${RULES_FROM.es}`);
  if (!at.ing && /ing$/.test(whole) && whole.length >= 6) problems.push(`-ing ending before ${RULES_FROM.ing}`);
  if (!at.edEst && ((/ed$/.test(whole) && whole.length >= 5) || (/est$/.test(whole) && whole.length >= 6))) {
    problems.push(`-ed or -est ending before ${RULES_FROM.edEst}`);
  }
  const segs = [];
  parts.forEach((part, n) => {
    if (part.length >= 3 && /[aeiou][^aeiou]e$/.test(part)) problems.push(`silent e at the end of "${part}" is not taught`);
    const options = splits(part, taught);
    if (!options.length) { problems.push(`"${part}" uses a letter or sound not taught yet`); return; }
    let best = null;
    for (const o of options) {
      const p = problemsInSplit(o, at, n === parts.length - 1);
      if (!best || p.length < best.p.length) best = { o, p };
    }
    segs.push(...best.o);
    problems.push(...best.p);
  });
  return { problems, segs };
}

// ---------- Check every lesson ----------

function checkAll(lessons, text) {
  const errors = [];
  const report = [];
  const index = (name) => {
    const i = lessons.findIndex((l) => l.name === name);
    if (i < 0) throw new Error(`make.js refers to "${name}" but lessons.txt has no such lesson`);
    return i;
  };
  const from = Object.fromEntries(Object.entries(RULES_FROM).map(([k, v]) => [k, index(v)]));

  if (/[–—]/.test(text)) errors.push(`lessons.txt has a long dash (– or —). Use a comma or full stop instead.`);
  const seen = new Set();
  lessons.forEach((l) => { if (seen.has(l.slug)) errors.push(`${l.name} appears twice`); seen.add(l.slug); });

  const taught = new Set();
  const trickyTaught = new Set();
  const twoPartForms = new Map(); // "rocket" -> "rock-et"

  lessons.forEach((l, i) => {
    const at = Object.fromEntries(Object.entries(from).map(([k, v]) => [k, i >= v]));
    const fail = (what) => errors.push(`${l.name}: ${what}`);
    const before = new Set(taught);
    l.sounds.forEach((s) => taught.add(s.mark));
    const newSounds = [...taught].filter((g) => !before.has(g));
    l.words.forEach((w) => { if (w.includes("-")) twoPartForms.set(w.replace("-", ""), w); });

    const check = (w, kind) => {
      const r = checkWord(w, taught, at);
      r.problems.forEach((p) => fail(`${kind} "${w}": ${p}`));
      return r;
    };
    l.sounds.forEach((s) => {
      const r = check(s.example, `example for ${s.mark}`);
      if (!r.problems.length && !r.segs.includes(s.mark) && s.mark !== "s") fail(`example "${s.example}" does not use ${s.mark}`);
    });
    let usesNew = 0;
    const dup = new Set();
    l.words.forEach((w) => {
      if (dup.has(w)) fail(`"${w}" is listed twice`);
      dup.add(w);
      const r = check(w, "word");
      if (r.segs.some((g) => newSounds.includes(g))) usesNew++;
    });
    l.sentences.forEach((s) => {
      const sentence = /^[A-Z].*[.?!]$/.test(s);
      const caption = /^[a-z][a-z ]*$/.test(s);
      if (!sentence && !caption) fail(`"${s}" should start with a capital letter and end with . ? or !, or be a short caption in lower case`);
      for (const raw of s.split(/\s+/)) {
        const w = raw.replace(/[.,?!]/g, "").toLowerCase();
        if (/[^a-z]/.test(w)) { fail(`"${raw}" in "${s}": only letters, full stops, commas, ? and !`); continue; }
        if (w === "a" || trickyTaught.has(w)) continue;
        const r = checkWord(twoPartForms.get(w) || w, taught, at);
        r.problems.forEach((p) => fail(`"${w}" in "${s}": ${p}`));
      }
    });
    const newTricky = l.tricky.filter((t) => !trickyTaught.has(t));
    if (l.week === "Review" || !newTricky.length) {
      newTricky.forEach((t) => fail(`tricky word "${t}" has not been taught yet`));
    }
    l.tricky.forEach((t) => trickyTaught.add(t));

    report.push(`${l.name}: ${l.sounds.length} sounds, ${l.words.length} words` +
      (newSounds.length ? ` (${usesNew} use this week's sounds)` : "") +
      `, ${l.sentences.length} sentences, ${l.tricky.length} tricky`);
  });
  return { errors, report };
}

// ---------- Write the pages ----------

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cardText = (l) => l.card || l.sounds.map((s) => s.mark).join(" ");
const halfId = (l) => l.half.toLowerCase().replace(" ", "-");

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;

function wordHtml(w) {
  const [a, b] = w.split("-");
  const n = a.length + (b ? b.length : 0);
  const inner = b ? `${esc(a)}<span class="then">${esc(b)}</span>` : esc(a);
  return `<p class="word" style="--n:${n}">${inner}</p>`;
}

function lessonPage(l) {
  const home = `../../#${halfId(l)}`;
  const title = l.week === "Review" ? `${l.half}, Review` : `${l.name}: ${cardText(l)}`;
  const cards = [];
  l.sounds.forEach((s) => cards.push({ cls: "start", part: "Sounds", body:
    `<p class="mark">${esc(s.mark)}</p>\n    <p class="example">${esc(s.example.replace("-", ""))}</p>` +
    (s.note ? `\n    <p class="note">${esc(s.note)}</p>` : "") }));
  l.words.forEach((w) => cards.push({ part: "Words", body: wordHtml(w) }));
  const label = l.sentences.some((s) => /^[A-Z]/.test(s)) ? "Sentences" : "Captions";
  l.sentences.forEach((s) => cards.push({ part: label, body: `<p class="sentence">${esc(s)}</p>` }));
  l.tricky.forEach((t) => cards.push({ part: "Tricky words", tricky: true, body: wordHtml(t) }));

  const sections = cards.map((c, i) => {
    const back = i === 0 ? `\n    <a class="back" href="${home}">All weeks</a>` : "";
    return `  <section${c.cls ? ` class="${c.cls}"` : ""}>${back}
    <p class="part${c.tricky ? " tricky" : ""}">${c.part}</p>
    ${c.body}
  </section>`;
  });
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Phonics practice</title>
<link rel="stylesheet" href="../../../style.css?v=${STYLE_VERSION}">
${assets(false)}
<script defer src="/count.js"></script>
</head>
<body data-lesson="${l.slug}" data-title="${esc(l.half)} · ${esc(l.week)}">
<h1 class="hide">${esc(title)}</h1>
<main tabindex="0">

${sections.join("\n\n")}

  <section class="end">
    ${STAR}
    <p class="cheer">Well done!</p>
    <a class="button" href="${home}">Back to all weeks</a>
  </section>

</main>
</body>
</html>
`;
}

function phonicsIndex(lessons) {
  const halves = [...new Set(lessons.map((l) => l.half))];
  const blocks = halves.map((h) => {
    const items = lessons.filter((l) => l.half === h).map((l) => {
      const review = l.week === 'Review';
      const title = review ? 'Review' : l.week;
      const label = review ? 'All five weeks' : l.slug === 'spring-1/week-2'
        ? 'oo (moon), oo (book), ar, or' : cardText(l);
      const count = l.sounds.length + l.words.length + l.sentences.length + l.tricky.length;
      const illustration = [...l.sounds.map(s => s.example), ...l.words]
        .map(word => blends[word.replace('-', '')]).find(parts => parts?.length === 3) || blends.sat;
      return `    <li><a href="${l.slug}/" data-slug="${l.slug}" data-count="${count}" data-letters="${esc(illustration.join(' '))}" data-title="${h} · ${title}">
      <small>${title}</small><span class="preview${label.length > 16 || label.includes(',') || review ? ' phrase' : ''}">${esc(label)}</span>
      <span class="status" aria-hidden="true"></span>
    </a></li>`;
    });
    return `  <h2 id="${h.toLowerCase().replace(" ", "-")}">${h}</h2>
  <ol class="lessons" role="list">
${items.join("\n")}
  </ol>`;
  });
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
${arrival}</script>
<title>Phonics practice: Reception</title>
<meta name="description" content="Phonics practice for the Reception year. One big word on each screen.">
<link rel="stylesheet" href="../style.css?v=${STYLE_VERSION}">
${assets(true)}
<script defer src="/count.js"></script>
</head>
<body class="home">
<main>

  <header class="mast">
    <div><a class="brand" href="../">raafays.com</a><span class="year">Reception</span>
      <h1>Phonics practice</h1></div>
    <button class="circle help" hidden aria-label="Parent guide"></button>
  </header>
  <noscript>Pick a week, read each card and swipe up for the next one. Turn on JavaScript for sound and saved progress.</noscript>
  <div id="quick"></div>
  <div id="terms"></div>
  <div id="weeks">
${blocks.join("\n\n")}
  </div>
  <footer><span id="storage"></span><a href="audio-credits.txt">Audio credits</a></footer>

</main>
</body>
</html>
`;
}

function redirectPage(to) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=../${to.slug}/">
<title>This page has moved | Phonics practice</title>
<link rel="stylesheet" href="../../style.css?v=${STYLE_VERSION}">
</head>
<body class="home">
<main>
  <p>This page has moved to <a href="../${to.slug}/">${esc(to.name)}</a>.</p>
</main>
</body>
</html>
`;
}

// ---------- Run ----------

const text = fs.readFileSync(path.join(ROOT, "lessons.txt"), "utf8");
const lessons = readLessons(text);
const { errors, report } = checkAll(lessons, text);
report.forEach((r) => console.log(r));
if (errors.length) {
  console.error(`\n${errors.length} problem(s). Nothing was changed.\n`);
  errors.forEach((e) => console.error("  " + e));
  process.exit(1);
}

const write = (file, html) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};
lessons.forEach((l) => write(path.join(ROOT, "phonics", l.slug, "index.html"), lessonPage(l)));
write(path.join(ROOT, "phonics", "index.html"), phonicsIndex(lessons));
for (const [old, name] of Object.entries(OLD_ADDRESSES)) {
  const to = lessons.find((l) => l.name === name);
  if (to) write(path.join(ROOT, "phonics", old, "index.html"), redirectPage(to));
}
console.log(`\nAll checks passed. Wrote ${lessons.length} lessons, the phonics index and ${Object.keys(OLD_ADDRESSES).length} redirects.`);
