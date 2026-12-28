// Turns the checked lessons into pages. make.js calls this.
// Every lesson is real text in plain HTML, so it can still be read with JavaScript off.
"use strict";
const { parseMarked, plain, gapOf, defaultSound } = require("./phonics-years.js");

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const curly = s => s.replace(/'/g, "’"); // straight apostrophes in the lesson files, curly ones on the page

const YEARS = {
  reception: { name: "Reception", chip: "Reception", heading: "Phonics practice", title: "Reception phonics practice", ages: "4 to 5",
    description: "Free phonics practice for Reception. Hear each sound, read each word, then build it from letter tiles. Five minutes a day." },
  "year-1": { name: "Year 1", chip: "1", heading: "Phonics practice", title: "Year 1 phonics practice", ages: "5 to 6",
    description: "Free Year 1 phonics practice: new spellings for every sound, made-up words, and practice for the phonics check in June." },
  "year-2": { name: "Year 2", chip: "2", heading: "Phonics and spelling", title: "Year 2 phonics and spelling practice", ages: "6 to 7",
    description: "Free Year 2 spelling practice: silent letters, word endings, apostrophes and words that sound the same." },
  "year-3": { name: "Year 3", chip: "3", heading: "Spelling practice", title: "Year 3 spelling practice", ages: "7 to 8",
    description: "Free Year 3 spelling practice: word beginnings and endings, what they mean, and words from the national list." },
  "year-4": { name: "Year 4", chip: "4", heading: "Spelling practice", title: "Year 4 spelling practice", ages: "8 to 9",
    description: "Free Year 4 spelling practice: tion, sion and cian, words from French and Greek, and words from the national list." },
  "year-5": { name: "Year 5", chip: "5", heading: "Spelling practice", title: "Year 5 spelling practice", ages: "9 to 10",
    description: "Free Year 5 spelling practice: cious and tious, silent letters, word roots, and words from the national list." },
  "year-6": { name: "Year 6", chip: "6", heading: "Spelling practice", title: "Year 6 spelling practice", ages: "10 to 11",
    description: "Free Year 6 spelling practice: practice spelling tests for May, word roots, and words for secondary school." },
};

// The same shuffle every time, so a page only changes when its words do.
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// ---------- Letter tiles for spelling ----------

const PAIRS = ["ture", "tch", "igh", "ear", "air", "ure", "sh", "ch", "th", "ng", "ck", "qu", "wr", "kn", "wh", "ph", "ee", "ea", "ai", "ay", "oa", "oo", "ou", "ow",
  "oi", "oy", "aw", "ew", "ue", "ar", "er", "or", "ir", "ur", "ll", "ss", "ff", "zz", "tt", "pp", "bb", "dd", "gg", "mm", "nn", "rr", "cc"];
// Split plain letters into tiles, keeping pairs like sh and ee together.
function chunks(text) {
  const out = [];
  for (let i = 0; i < text.length;) {
    const pair = PAIRS.find(p => text.startsWith(p, i) && !(/^[aeiou]r$/.test(p) && /[aeiour]/.test(text[i + 2] || "")));
    out.push(pair || text[i]);
    i += (pair || text[i]).length;
  }
  return out;
}
const markedTiles = w => w.beats || parseMarked(w.marked).flatMap(([t, hl]) => hl ? [t] : chunks(t));

function withDecoys(units, decoys, slug) {
  const random = seeded(slug + units.join("|"));
  const room = Math.max(1, Math.min(decoys.length, units.length > 7 ? 2 : units.length > 4 ? 3 : 4, 12 - units.length));
  let tiles = shuffle([...units, ...decoys.slice(0, room)], random);
  // Never lay the tiles out with the answer already in order.
  for (let i = 0; i < 6 && tiles.join("|").includes(units.join("|")); i++) tiles = shuffle(tiles, random);
  return tiles;
}
const VOWEL = /^[aeiou]|^y$|igh/;
function receptionDecoys(units, taught, slug) {
  const random = seeded("decoys" + slug + units.join(""));
  const sounds = new Set(units.map(defaultSound));
  const free = [...new Set(taught)].filter(t => !units.includes(t) && !sounds.has(defaultSound(t)));
  const recent = free.slice(-9);
  const vowels = shuffle(recent.filter(t => VOWEL.test(t)).concat(free.filter(t => VOWEL.test(t)).slice(-4)), random);
  const others = shuffle(recent.filter(t => !VOWEL.test(t)), random);
  return [...new Set([vowels[0], others[0], vowels[1], others[1], ...free])].filter(Boolean).slice(0, 4);
}
function year1Decoys(unit, taught, slug) {
  const random = seeded("decoys" + slug + unit.word);
  const letters = new Set(unit.units);
  const single = p => !p.split("/")[0].includes("-");
  const same = [];
  unit.sounds.forEach((s, i) => {
    if (/^[bcdfghjklmnpqrstvwxz]$/.test(unit.units[(unit.on || [])[i]?.[0] ?? i])) return;
    taught.filter(p => p.split("/")[1] === s && single(p) && !letters.has(p.split("/")[0])).forEach(p => same.push(p.split("/")[0]));
  });
  const other = taught.filter(p => single(p) && p.split("/")[0].length > 1 && !letters.has(p.split("/")[0])).map(p => p.split("/")[0]);
  return [...new Set([...shuffle([...new Set(same)], random).slice(0, 2), ...shuffle([...new Set(other)].slice(-14), random)])].slice(0, 4);
}

// ---------- Cards ----------

function makeCards(l, voice) {
  const cards = [];
  const track = l.track;
  const word = (text, more) => voice(track, "w:" + text, { text, ...more });
  const line = text => voice(track, "s:" + text, { text, line: true });
  const alien = u => voice(track, "a:" + u.word, { text: u.word, sounds: u.sounds });
  const add = (part, html, data, cls) => cards.push({ part, html, data, cls });
  const big = text => `<p class="word" style="--n:${text.length}">${esc(curly(text))}</p>`;
  const note = text => text ? `\n    <p class="note">${esc(curly(text))}</p>` : "";
  const blend = u => ({ units: u.units, sounds: u.sounds, ...(u.on ? { on: u.on } : {}) });
  const hl = marked => { const p = parseMarked(marked); return p.length > 1 ? { parts: p.map(([t, h]) => h ? [curly(t), 1] : [curly(t)]) } : {}; };

  // A word that sounds like another, such as write, is also heard in a sentence.
  const spellTiles = (u, tiles, stretch, sentence = l.hear?.get(u.word)) => add(stretch ? "Stretch" : "Spell it", big(u.word), {
    kind: "spell", units: u.units.map(curly), tiles: tiles.map(curly), ...(u.sounds ? { sounds: u.sounds } : {}), ...(u.on ? { on: u.on } : {}),
    ...(u.reception ? {} : { clip: word(u.word) }), ...(stretch ? { stretch: 1 } : {}), ...(sentence ? { line: line(sentence), said: curly(sentence) } : {}) });
  const typed = (w, stretch, keys) => {
    const gap = gapOf(w.sentence, w.word);
    add(stretch ? "Stretch" : "Spell it", big(w.word) + note(w.sentence), {
      kind: "spell", keys, answer: curly(gap[1]), gap: [curly(gap[0]), curly(gap[2])], clip: word(w.word), line: line(w.sentence),
      ...(w.meaning ? { hint: curly(w.meaning) } : {}), ...(stretch ? { stretch: 1 } : {}) });
  };
  const question = (q, stretch) => {
    const random = seeded(l.slug + q.question);
    const options = shuffle(q.options, random);
    const whole = q.gap ? q.question.replace("...", q.options[0]).replace(/([^.?!])$/, "$1.") : "";
    const asked = !q.gap ? q.question : q.meaning ? q.question.replace(/\s*\.\.\.$/, "") : whole;
    add(stretch ? "Stretch" : "Which one?", `<p class="sentence">${esc(curly(q.question))}</p>\n    <p class="note">${options.map(o => esc(curly(o))).join(" / ")}</p>`, {
      kind: "pick", options: options.map(curly), right: options.indexOf(q.options[0]), clip: line(asked), ...(whole && whole !== asked ? { full: line(whole) } : {}),
      ...(q.why ? { why: curly(q.why) } : {}), ...(stretch ? { stretch: 1 } : {}) });
  };

  if (l.year === "reception") {
    // The first cards stay exactly as they were, so a place saved before the new cards came still matches.
    // Their recordings are in words.js.
    l.sounds.forEach(s => add("Sounds", `<p class="mark">${esc(s.mark)}</p>\n    <p class="example">${esc(s.example.replace("-", ""))}</p>` + note(s.note), null, "start"));
    l.words.forEach(w => add("Words", twoPart(w)));
    const label = l.sentences.some(s => /^[A-Z]/.test(s)) ? "Sentences" : "Captions";
    l.sentences.forEach(s => add(label, `<p class="sentence">${esc(s)}</p>`));
    l.tricky.forEach(t => add("Tricky words", twoPart(t)));
    l.spell.forEach(u => spellTiles({ ...u, reception: true }, withDecoys(u.units, receptionDecoys(u.units, l.taught, l.slug), l.slug)));
    l.alien.forEach(u => add("Stretch", big(u.word), { kind: "word", made: 1, stretch: 1, ...blend(u), clip: alien(u) }));
    l.stretch.forEach(s => { const t = s.replace(/([a-z])-([a-z])/g, "$1$2"); add("Stretch", `<p class="sentence">${esc(t)}</p>`, { kind: "sentence", stretch: 1, clip: line(t) }); });
    return cards;
  }

  if (l.year === "year-1") {
    const sound = s => add("Sounds", `<p class="mark">${esc(s.mark)}</p>\n    <p class="example">${esc(s.example.word)}</p>` + note(s.note),
      { kind: "sound", mark: s.sound, ...blend(s.example), clip: word(s.example.word) }, "start");
    const read = u => add("Words", big(u.word), { kind: "word", ...blend(u), clip: word(u.word) });
    const made = u => add("Made-up words", big(u.word), { kind: "word", made: 1, ...blend(u), clip: alien(u) });
    l.check.forEach(c => c.words.forEach(c.kind === "alien" ? made : read));
    l.sounds.forEach(sound);
    if (l.first === "alien") { l.alien.forEach(made); l.words.forEach(read); } else { l.words.forEach(read); l.alien.forEach(made); }
    l.sentences.forEach(s => add("Sentences", `<p class="sentence">${esc(s)}</p>`, { kind: "sentence", clip: line(s) }));
    l.tricky.forEach(t => add("Tricky words", big(t), { kind: "word", clip: word(t) }));
    l.spell.forEach(u => spellTiles(u, withDecoys(u.units, year1Decoys(u, l.taught, l.slug), l.slug)));
    l.stretch.forEach(s => {
      if (s.spell) spellTiles(s.spell, withDecoys(s.spell.units, year1Decoys(s.spell, l.taught, l.slug), l.slug), true);
      if (s.read) add("Stretch", `<p class="sentence">${esc(s.read)}</p>`, { kind: "sentence", stretch: 1, clip: line(s.read) });
    });
    return cards;
  }

  const young = l.year === "year-2";
  const keys = [...new Set([...l.know, ...l.spell, ...l.stretch.map(s => s.spell).filter(Boolean)].flatMap(w => w.word.match(/['-]/g) || []))].join("").replace("'", "’");
  l.rules.forEach(r => add("The pattern", `<p class="mark" style="--n:${r.mark.length}">${esc(curly(r.mark))}</p>\n    <p class="example">${esc(curly(r.word.replace(/^fan-tas-tic$/, "fantastic")))}</p>` + note(r.note),
    { kind: "rule", ...hl(r.marked), ...(/\d/.test(r.word) ? {} : { clip: word(r.word.replace(/^fan-tas-tic$/, "fantastic")) }) }, "start"));
  l.words.forEach(w => add("Words", big(w.word) + note(w.meaning), { kind: "word", ...(w.beats ? { parts: w.beats.map((t, i) => i % 2 ? [t, 1] : [t]) } : hl(w.marked)), ...(w.meaning ? { meaning: 1 } : {}), clip: word(w.word) }));
  l.sentences.forEach(s => add("Sentences", `<p class="sentence">${esc(curly(s))}</p>`, { kind: "sentence", clip: line(s) }));
  l.tricky.forEach(t => add("Tricky words", big(t), { kind: "word", clip: word(t) }));
  if (l.week !== "Review") l.know.forEach(w => add("Words to know", big(w.word) + note(w.meaning), { kind: "word", know: 1, ...hl(w.marked), ...(w.meaning ? { meaning: 1 } : {}), clip: word(w.word) }));
  l.pick.forEach(q => question(q));
  if (young) {
    const tiles = w => { const units = markedTiles(w); return [units, withDecoys(units, (w.decoys || l.decoys).filter(d => !units.includes(d)), l.slug)]; };
    l.spell.forEach(w => { const [units, bank] = tiles(w); spellTiles({ word: w.word, units }, bank); });
    l.stretch.forEach(s => { if (s.spell) { const [units, bank] = tiles(s.spell); spellTiles({ word: s.spell.word, units }, bank, true); } else question(s, true); });
  } else {
    [...l.spell, ...l.know].forEach(w => typed(w, false, keys));
    l.stretch.forEach(s => s.spell ? typed(s.spell, true, keys) : question(s, true));
  }
  return cards;
}

function twoPart(w) {
  const [a, b] = w.split("-");
  const n = a.length + (b ? b.length : 0);
  return `<p class="word" style="--n:${n}">${b ? `${esc(a)}<span class="then">${esc(b)}</span>` : esc(a)}</p>`;
}

// ---------- Pages ----------

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;
const halfId = l => l.half.toLowerCase().replace(" ", "-");
const cardText = l => l.card || l.sounds.map(s => s.mark).join(" ");

function share(title, description, url) {
  return `<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://raafays.com${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Raafays">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="https://raafays.com${url}">
<meta property="og:image" content="https://raafays.com/phonics/preview.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;
}

function lessonPage(l, cards, { css, js }) {
  const year = YEARS[l.year];
  const home = `../../#${halfId(l)}`;
  const name = l.week === "Review" ? `${l.half}, Review` : `${l.name}: ${cardText(l)}`;
  const sections = cards.map((c, i) => {
    const back = i === 0 ? `\n    <a class="back" href="${home}">All weeks</a>` : "";
    const tricky = c.part === "Tricky words" || c.part === "Words to know";
    const data = c.data ? ` data-card='${JSON.stringify(c.data).replace(/&/g, "&amp;").replace(/'/g, "&#39;")}'` : "";
    return `  <section${c.cls ? ` class="${c.cls}"` : ""}${data}>${back}
    <p class="part${tricky ? " tricky" : ""}">${c.part}</p>
    ${c.html}
  </section>`;
  });
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(curly(name))} | ${year.title}</title>
${share(`${year.name}, ${curly(name)}`, year.description, `/phonics/${l.slug}/`)}
${css}
${js}
<script defer src="/count.js"></script>
</head>
<body data-lesson="${l.slug}" data-year="${l.year}" data-title="${year.name} · ${esc(l.half)} · ${esc(l.week)}"${cards.some(c => c.data) ? ` data-track="${l.track}"` : ""}>
<h1 class="hide">${esc(curly(`${year.name}, ${name}`))}</h1>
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

function yearPage(yearId, lessons, { css, js, arrival, entry }) {
  const year = YEARS[yearId];
  const up = yearId === "reception" ? "" : "../";
  const chips = Object.entries(YEARS).map(([id, y]) => {
    const href = id === "reception" ? (up || "./") + "#reception" : `${up}${id}/`;
    return `    <a href="${href}"${id === yearId ? ' aria-current="page"' : ""}${y.chip === y.name ? "" : ` aria-label="${y.name}"`}>${y.chip}</a>`;
  }).join("\n");
  const halves = [...new Set(lessons.map(l => l.half))];
  const blocks = halves.map(h => {
    const items = lessons.filter(l => l.half === h).map(l => {
      const review = l.week === "Review";
      const label = curly(review && !l.check?.length ? (l.reviewCard || "All five weeks") : l.slug === "spring-1/week-2" ? "oo (moon), oo (book), ar, or" : cardText(l));
      const phrase = label.length > 16 || label.includes(",") || review;
      return `    <li><a href="${l.short}/" data-slug="${l.slug}" data-count="${l.count}" data-letters="${esc(l.tiles.map(curly).join(" "))}" data-title="${h} · ${l.week}">
      <small>${l.week}</small><span class="preview${phrase ? " phrase" : ""}">${esc(label)}</span>
      <span class="status" aria-hidden="true"></span>
    </a></li>`;
    });
    return `  <h2 id="${h.toLowerCase().replace(" ", "-")}">${h}</h2>
  <ol class="lessons" role="list">
${items.join("\n")}
  </ol>`;
  });
  const url = yearId === "reception" ? "/phonics/" : `/phonics/${yearId}/`;
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
${entry}${arrival}</script>
<title>${year.title} | Raafays</title>
${share(year.title, year.description, url)}
${css}
${js}
<script defer src="/count.js"></script>
</head>
<body class="home" data-year="${yearId}" data-name="${year.name}">
<main>

  <header class="mast">
    <div><a class="brand" href="${up}../">raafays.com</a><span class="year">${year.name}</span>
      <h1>${year.heading}</h1></div>
    <button class="circle help" hidden aria-label="Parent guide"></button>
  </header>
  <nav class="years" aria-label="School year">
${chips}
  </nav>
  <noscript>Pick a week, read each card and swipe up for the next one. Turn on JavaScript for sound, spelling and saved progress.</noscript>
  <div id="quick"></div>
  <div id="terms"></div>
  <div id="weeks">
${blocks.join("\n\n")}
  </div>
  <footer><span id="storage"></span><span class="links"><a href="${up}../maths/${yearId === "reception" ? "#reception" : yearId + "/"}">Maths</a><a href="${up}audio-credits.txt">Audio credits</a></span></footer>

</main>
</body>
</html>
`;
}

function redirectPage(to, css) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=../${to.slug}/">
<title>This page has moved | Phonics practice</title>
${css}
</head>
<body class="home">
<main>
  <p>This page has moved to <a href="../${to.slug}/">${esc(to.name)}</a>.</p>
</main>
</body>
</html>
`;
}

module.exports = { YEARS, makeCards, lessonPage, yearPage, redirectPage, markedTiles, withDecoys };
