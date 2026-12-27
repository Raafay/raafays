// Reads and checks the lessons for Year 1 to Year 6.
// make.js calls this. The way each file is written is explained at the top of it.
"use strict";

// ---------- Sounds ----------

// Letters whose sound clip has a different name. Anything not here uses its own name.
const SOUND_OF = {
  c: "k", ck: "k", bb: "b", dd: "d", ff: "f", gg: "g", ll: "l", mm: "m", nn: "n", pp: "p", rr: "r", ss: "s", tt: "t", zz: "z",
  ay: "ai", eigh: "ai", aigh: "ai", "a-e": "ai",
  ea: "ee", ey: "ee", "e-e": "ee",
  ie: "igh", "i-e": "igh",
  oe: "oa", "o-e": "oa",
  ue: "oo", ew: "oo", ui: "oo", "u-e": "oo", oul: "oo-short",
  ou: "ow", oy: "oi", ir: "ur",
  aw: "or", au: "or", aur: "or", oor: "or", oar: "or", ore: "or", our: "or", augh: "or",
  are: "air", ere: "ear", eer: "ear",
  wh: "w", ph: "f", ve: "v", wr: "r", kn: "n", gn: "n", mb: "m", tch: "ch", dge: "j", dg: "j", ge: "j",
  le: "l", al: "l", ce: "s", sc: "s", se: "z", ze: "z", ture: "cher",
  ti: "sh", ssi: "sh", ci: "sh",
};
const defaultSound = letters => SOUND_OF[letters] || letters;

// "sh a-e k" becomes the letters to show, the sounds to play, and which letters each sound lights up.
function parseUnits(text) {
  const units = [], sounds = [], on = [], pairs = [];
  let waiting = null;
  for (const token of text.trim().split(/\s+/)) {
    const [letters, given] = token.split("/");
    const sound = given || defaultSound(letters);
    pairs.push(letters + "/" + sound);
    const split = letters.match(/^([a-z])-e$/);
    if (split) {
      units.push(split[1]);
      on.push([units.length - 1]);
      sounds.push(sound);
      waiting = on.length - 1;
      continue;
    }
    if (!/^[a-z]+$/.test(letters)) throw new Error(`"${token}" in "${text}" is not a sound`);
    units.push(letters);
    on.push([units.length - 1]);
    sounds.push(sound);
    if (waiting !== null) {
      units.push("e");
      on[waiting].push(units.length - 1);
      waiting = null;
    }
  }
  if (waiting !== null) throw new Error(`"${text}" needs a letter after the split e`);
  return { word: units.join(""), units, sounds, on: on.every((a, i) => a.length === 1 && a[0] === i) ? null : on, pairs };
}

// "[un]happy" becomes the parts to show, with the marked part in blue.
function parseMarked(text) {
  const parts = [];
  if (/^[a-z]+(-[a-z]+)+$/.test(text) && !text.includes("[")) return parts; // a real hyphen or beats, handled by the caller
  text.split(/(\[[^\]]*\])/).filter(Boolean).forEach(p => {
    const hl = p.startsWith("[");
    parts.push([hl ? p.slice(1, -1) : p, hl]);
  });
  return parts;
}
const plain = text => text.replace(/[\[\]]/g, "");

// ---------- Read a file ----------

const KEYS = ["card", "tiles", "first", "sound", "words", "alien", "sentences", "tricky", "spell", "rule", "decoys", "know", "pick", "stretch", "check", "extra", "hear"];

function readYear(year, text) {
  const file = `lessons-${year}.txt`;
  const lessons = [];
  const extra = [];
  const hear = new Map();
  let lesson = null, block = null;
  text.split("\n").forEach((raw, n) => {
    const line = raw.replace(/\s+$/, "");
    const where = `${file} line ${n + 1}`;
    if (!line.trim() || line.trim().startsWith("#")) return;
    const head = line.match(/^==\s*(.+)$/);
    if (head) {
      const m = head[1].match(/^(Autumn|Spring|Summer) ([12]), (Week [1-5]|Review)$/);
      if (!m) throw new Error(`${where}: heading should look like "== Autumn 1, Week 1"`);
      const half = `${m[1]} ${m[2]}`;
      lesson = { year, name: head[1], half, week: m[3], short: `${half}/${m[3]}`.toLowerCase().replace(/ /g, "-"),
        card: "", tiles: [], first: "", sounds: [], rules: [], words: [], alien: [], sentences: [], tricky: [],
        spell: [], decoys: [], know: [], pick: [], stretch: [], check: [] };
      lesson.slug = `${year}/${lesson.short}`;
      lessons.push(lesson);
      block = null;
      return;
    }
    if (/^\s/.test(line)) {
      if (!block) throw new Error(`${where}: indented line with nothing above it to belong to`);
      block(line.trim(), where);
      return;
    }
    const field = line.match(/^([a-z]+)( spell| read)?:\s*(.*)$/);
    if (!field || !KEYS.includes(field[1])) throw new Error(`${where}: "${line.slice(0, 40)}" is not something make.js knows`);
    const key = field[1] + (field[2] || ""), value = field[3];
    block = null;
    const list = v => v.split(",").map(s => s.trim()).filter(Boolean);
    const entry = v => {
      const [word, meaning = "", sentence = ""] = v.split("|").map(s => s.trim());
      const beats = year === "year-2" && word.includes("-") ? word.split("-") : null;
      return { marked: word, word: beats ? beats.join("") : plain(word), beats, meaning, sentence };
    };
    if (key === "extra") { extra.push(...list(value).map(parseUnits)); block = v => extra.push(...list(v).map(parseUnits)); return; }
    if (key === "hear") {
      block = (v, w) => {
        const [word, sentence] = v.split("|").map(s => s.trim());
        if (!sentence || !gapOf(sentence, word) || !/^[A-Z].*[.?!]$/.test(sentence)) throw new Error(`${w}: hear needs "word | a whole sentence with the word in it once"`);
        hear.set(word, sentence);
      };
      return;
    }
    if (!lesson) throw new Error(`${where}: start with a "== ..." heading`);
    if (key === "card") lesson.card = value;
    else if (key === "tiles") lesson.tiles = value.split(/\s+/);
    else if (key === "first") lesson.first = value;
    else if (key === "decoys") lesson.decoys = value.split(/\s+/);
    else if (key === "tricky") lesson.tricky = value.split(/\s+/).filter(Boolean);
    else if (key === "sound") {
      const [mark, example, note = ""] = value.split("|").map(s => s.trim());
      if (!example) throw new Error(`${where}: sound needs "letters | example | note"`);
      const marks = mark.split(/\s+/).map(t => { const [l, s] = t.split("/"); return { letters: l, sound: s || defaultSound(l) }; });
      lesson.sounds.push({ marks, mark: marks.map(m => m.letters).join(" "), sound: marks[0].sound, example: parseUnits(example), note });
    }
    else if (key === "rule") {
      const [mark, example, note = ""] = value.split("|").map(s => s.trim());
      if (!note) throw new Error(`${where}: rule needs "pattern | example | line"`);
      lesson.rules.push({ mark, marked: example, word: plain(example), note });
    }
    else if (key === "alien") lesson.alien = list(value).map(parseUnits);
    else if (key === "words" && year === "year-1") lesson.words = list(value).map(parseUnits);
    else if (key === "words") {
      if (value) lesson.words = value.split(/\s+/).map(t => {
        const star = t.endsWith("*"), marked = t.replace(/\*$/, "").replace(/_/g, " ");
        const beats = !marked.includes("[") && marked.includes("-") ? marked.split("-") : null;
        return { marked, word: beats ? beats.join("") : plain(marked), beats, star, meaning: "", sentence: "" };
      });
      block = v => lesson.words.push(entry(v));
    }
    else if (key === "know") block = v => lesson.know.push(entry(v));
    else if (key === "spell") {
      if (value) lesson.spell = value.includes(",") || year === "year-1" ? list(value) : value.split(/\s+/);
      block = v => lesson.spell.push(entry(v));
    }
    else if (key === "stretch spell") lesson.stretch.push({ spell: parseUnits(value) });
    else if (key === "stretch read") lesson.stretch.push({ read: value });
    else if (key === "sentences") { if (value) lesson.sentences.push(value); block = v => lesson.sentences.push(v); }
    else if (key === "check") block = (v, w) => {
      const m = v.match(/^(alien|words):\s*(.*)$/);
      if (!m) throw new Error(`${w}: check lines start with alien: or words:`);
      lesson.check.push({ kind: m[1], words: list(m[2]).map(parseUnits) });
    };
    else if (key === "pick" || key === "stretch") block = (v, w) => {
      const sp = v.match(/^spell:\s*(.*)$/);
      if (sp) { lesson[key].push({ spell: entry(sp[1]) }); return; }
      const [main, why = ""] = v.split("=>").map(s => s.trim());
      const [asked, ...options] = main.split("|").map(s => s.trim());
      if (options.length < 2) throw new Error(`${w}: a question needs a right answer and at least one wrong one`);
      const meaning = asked.startsWith("?"); // about meaning, so the voice must not read the answer out
      const question = asked.replace(/^\?\s*/, "");
      lesson[key].push({ question, options, why, meaning, gap: question.includes("...") });
    };
  });
  lessons.forEach(l => { l.hear = hear; });
  return { year, lessons, extra, hear };
}

module.exports = { readYear, parseUnits, parseMarked, plain, defaultSound };

// A sentence is only worth recording if its word is spelled somewhere.
function checkHear(year, errors) {
  const spelled = new Set(year.lessons.flatMap(l => [...l.spell, ...l.words.filter(w => w.star), ...l.stretch.map(s => s.spell)]).filter(Boolean).map(w => w.word || plain(w)));
  for (const word of year.hear.keys()) if (!spelled.has(word)) errors.push(`${year.year}: "${word}" is in the hear: list but is never spelled`);
}

// ---------- Year 1: every word must be readable with the sounds taught so far ----------

// What a child already knows from Reception: every pairing used in blends.js, plus the single letters.
function receptionPairs() {
  const { blends, sounds } = require("../phonics/blends.js");
  const known = new Set();
  for (const w of Object.keys(blends)) blends[w].forEach((u, i) => known.add(u + "/" + sounds[w][i]));
  "a b c d e f g h i j k l m n o p r s t u v w x y z ck ff ll ss zz qu ch sh th ng nk ai ee igh oa oo ar or ur ow oi ear air er ure bb dd gg mm nn pp rr tt"
    .split(" ").forEach(l => known.add(l + "/" + defaultSound(l)));
  ["oo/oo-short", "th/th-voiced", "s/z", "ed/d", "ed/t", "n/ng"].forEach(p => known.add(p));
  // The soft vowel in the quiet beat of a longer word (rabbit, garden, about).
  ["a/er", "e/er", "i/er", "o/er", "u/er", "ou/er", "ar/er", "re/er", "e/i", "a/i", "ss/z"].forEach(p => known.add(p));
  return known;
}

function checkYear1(year, receptionTricky) {
  const { blends, sounds } = require("../phonics/blends.js");
  const errors = [], report = [];
  const known = receptionPairs();
  const tricky = new Set([...receptionTricky, "a"]);
  // Every word whose sounds are written down somewhere, for checking the sentences.
  const lexicon = new Map();
  for (const w of Object.keys(blends)) lexicon.set(w, blends[w].map((u, i) => u + "/" + sounds[w][i]));
  const note = u => { if (!lexicon.has(u.word)) lexicon.set(u.word, u.pairs); };
  year.extra.forEach(note);
  year.lessons.forEach(l => {
    l.sounds.forEach(s => note(s.example));
    l.words.forEach(note);
    l.stretch.forEach(s => s.spell && note(s.spell));
    l.check.filter(c => c.kind === "words").forEach(c => c.words.forEach(note));
  });
  const all = new Set();
  checkHear(year, errors);
  year.lessons.forEach(l => {
    const fail = m => errors.push(`Year 1, ${l.name}: ${m}`);
    const added = new Set();
    l.sounds.forEach(s => s.marks.forEach(m => { const p = m.letters + "/" + m.sound; if (!known.has(p)) added.add(p); known.add(p); if (p === "dge/j") known.add("dg/j"); }));
    const marks = new Set(l.sounds.flatMap(s => s.marks.map(m => m.letters + "/" + m.sound)));
    const ok = (u, what) => u.pairs.forEach(p => { if (!known.has(p)) fail(`${what} "${u.word}" uses ${p}, which is not taught yet`); });
    l.sounds.forEach(s => {
      ok(s.example, "example");
      if (!s.example.pairs.some(p => s.marks.some(m => p === m.letters + "/" + m.sound))) fail(`example "${s.example.word}" does not use ${s.mark}`);
    });
    const names = new Set(l.sounds.map(s => s.example.word));
    let uses = 0;
    l.words.forEach(u => {
      ok(u, "word");
      if (names.has(u.word)) fail(`"${u.word}" is in the lesson twice`);
      names.add(u.word);
      if (u.pairs.some(p => marks.has(p))) uses++;
    });
    l.alien.forEach(u => ok(u, "made-up word"));
    l.check.forEach(c => c.words.forEach(u => ok(u, c.kind)));
    l.tricky.forEach(t => tricky.add(t.toLowerCase()));
    const text = s => s.split(/\s+/).forEach(raw => {
      const w = raw.replace(/[.,?!]/g, "").toLowerCase();
      if (!w || tricky.has(w) || (w === "i")) return;
      if (w.endsWith("s") && tricky.has(w.slice(0, -1))) return;
      if (w.endsWith("ed") && tricky.has(w.slice(0, -2))) return;
      const pairs = lexicon.get(w);
      if (!pairs) { fail(`"${w}" in "${s}" needs its sounds adding to the extra: list`); return; }
      pairs.forEach(p => { if (!known.has(p)) fail(`"${w}" in "${s}" uses ${p}, which is not taught yet`); });
    });
    l.sentences.forEach(text);
    l.stretch.forEach(s => { if (s.read) text(s.read); if (s.spell) ok(s.spell, "stretch word"); });
    l.spell = l.spell.map(w => {
      const u = l.words.find(x => x.word === w) || l.sounds.map(s => s.example).find(x => x.word === w);
      if (!u) fail(`spell word "${w}" is not in this lesson`);
      return u;
    }).filter(Boolean);
    if (l.week !== "Review") {
      const n = l.words.length;
      report.push(`Year 1, ${l.name}: ${l.sounds.length} sounds, ${n} words (${uses} use this week's), ${l.alien.length} made up, ${l.sentences.length} sentences`);
      if (added.size && uses < Math.min(6, n / 2)) fail(`only ${uses} of ${n} words use this week's sounds`);
      if (!l.alien.length && !/^Summer 2/.test(l.half)) fail("no made-up words");
    }
    l.words.forEach(u => { if (all.has(u.word) && !/Summer/.test(l.half)) fail(`"${u.word}" was used in an earlier lesson`); all.add(u.word); });
  });
  return { errors, report };
}

// ---------- Years 2 to 6 ----------

function checkSpellingYear(year) {
  const errors = [], report = [];
  const label = year.year.replace("year-", "Year ");
  const seenQuestions = new Set();
  if (year.year === "year-2") checkHear(year, errors);
  year.lessons.forEach(l => {
    if (l.week === "Review") return;
    const fail = m => errors.push(`${label}, ${l.name}: ${m}`);
    const young = year.year === "year-2";
    if (!l.card) fail("no card: line");
    if (!l.tiles.length || l.tiles.length > 6) fail("needs 2 to 6 tiles");
    if (!l.rules.length) fail("no rule");
    const dup = new Set();
    l.words.forEach(w => {
      if (dup.has(w.word)) fail(`"${w.word}" is listed twice`);
      dup.add(w.word);
      if (!young && !w.meaning && l.words.length) fail(`"${w.word}" has no meaning`);
      if (w.meaning && w.meaning.length > 75) fail(`the meaning of "${w.word}" is too long`);
      if (w.meaning && !/pig|scarf/.test(w.word) && new RegExp(`\\b${w.word.replace(/[^a-z' ]/gi, "")}\\b`, "i").test(w.meaning)) fail(`the meaning of "${w.word}" uses the word itself`);
    });
    if (young) {
      const starred = l.words.filter(w => w.star).map(w => ({ ...w }));
      if (l.spell.length) l.spell = l.spell.map(t => ({ marked: t, word: plain(t), meaning: "", sentence: "", star: true }));
      else l.spell = starred;
      if (!l.spell.length && !l.pick.length) fail("nothing to spell");
    } else {
      l.spell = [...l.words.filter(w => w.sentence), ...l.spell];
    }
    const typed = [...l.know, ...l.spell, ...l.stretch.filter(s => s.spell).map(s => s.spell)];
    typed.forEach(w => {
      if (!/^[A-Za-z'-]+$/.test(w.word)) fail(`"${w.word}" can't be typed`);
      if (young && !w.sentence) return;
      const hits = gapOf(w.sentence, w.word);
      if (!hits) fail(`the sentence for "${w.word}" should have the word in it exactly once: "${w.sentence}"`);
      if (!/^[A-Z].*[.?!]$/.test(w.sentence)) fail(`"${w.sentence}" should be a whole sentence`);
    });
    [...l.pick, ...l.stretch.filter(s => s.question)].forEach(q => {
      if (new Set(q.options).size !== q.options.length) fail(`"${q.question}" has the same answer twice`);
      if (q.options.length > 3) fail(`"${q.question}" has more than three answers`);
      if ((q.question.match(/\.\.\./g) || []).length > 1) fail(`"${q.question}" has two gaps`);
      if (seenQuestions.has(q.question + q.options[0])) fail(`"${q.question}" is asked twice this year`);
      seenQuestions.add(q.question + q.options[0]);
    });
    l.sentences.forEach(s => { if (!/^[A-Z].*[.?!]$/.test(s)) fail(`"${s}" should be a whole sentence`); });
    report.push(`${label}, ${l.name}: ${l.words.length} words, ${l.spell.length + l.know.length} to spell, ${l.pick.length + l.stretch.length} more`);
  });
  return { errors, report };
}

// Where a word sits in its sentence: [before, the word as written, after].
function gapOf(sentence, word) {
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^A-Za-z'-])(${safe})(?![A-Za-z-]|'[A-Za-z])`, "gi");
  const hits = [...sentence.matchAll(re)];
  if (hits.length !== 1) return null;
  const at = hits[0].index + hits[0][1].length;
  return [sentence.slice(0, at), sentence.slice(at, at + word.length), sentence.slice(at + word.length)];
}

Object.assign(module.exports, { checkYear1, checkSpellingYear, gapOf });
