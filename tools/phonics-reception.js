// Reads and checks lessons.txt, the lessons for the Reception year.
// make.js calls this. Every word may only use sounds taught in that week or before.
"use strict";
const { parseUnits, defaultSound } = require("./phonics-years.js");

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
      const slug = `${m[1]}-${m[2]}/${m[3]}`.toLowerCase().replace(" ", "-");
      lesson = {
        year: "reception", name: head[1], half: `${m[1]} ${m[2]}`, week: m[3], slug, short: slug,
        card: "", sounds: [], words: [], sentences: [], tricky: [], spell: [], alien: [], stretch: [],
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
    const field = line.match(/^(card|sound|words|sentences|tricky|spell|alien|stretch):\s*(.*)$/);
    if (!field) throw new Error(`${where}: expected card:, sound:, words:, sentences:, tricky:, spell:, alien: or stretch:`);
    const [, key, value] = field;
    list = null;
    if (key === "card") lesson.card = value;
    if (key === "stretch") lesson.stretch.push(value);
    if (key === "alien") lesson.alien.push(...value.split(",").map((v) => parseUnits(v)));
    if (key === "sound") {
      const [mark, example, note] = value.split("|").map((s) => (s || "").trim());
      if (!mark || !example) throw new Error(`${where}: sound needs "letters | example word | line for the adult"`);
      lesson.sounds.push({ mark, example, note: note || "" });
    }
    if (key === "words" || key === "tricky" || key === "spell") {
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

function checkReception(lessons) {
  const { blends, sounds: blendSounds } = require("../phonics/blends.js");
  const errors = [];
  const report = [];
  const index = (name) => {
    const i = lessons.findIndex((l) => l.name === name);
    if (i < 0) throw new Error(`the rules refer to "${name}" but lessons.txt has no such lesson`);
    return i;
  };
  const from = Object.fromEntries(Object.entries(RULES_FROM).map(([k, v]) => [k, index(v)]));
  const seen = new Set();
  lessons.forEach((l) => { if (seen.has(l.slug)) errors.push(`${l.name} appears twice`); seen.add(l.slug); });

  const taught = new Set();
  const trickyTaught = new Set();
  const twoPartForms = new Map(); // "rocket" -> "rock-et"

  lessons.forEach((l, i) => {
    const at = Object.fromEntries(Object.entries(from).map(([k, v]) => [k, i >= v]));
    const fail = (what) => errors.push(`Reception, ${l.name}: ${what}`);
    const before = new Set(taught);
    l.sounds.forEach((s) => taught.add(s.mark));
    const newSounds = [...taught].filter((g) => !before.has(g));
    l.taught = [...taught];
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
    const readable = (s) => {
      for (const raw of s.split(/\s+/)) {
        const w = raw.replace(/[.,?!]/g, "").toLowerCase();
        if (/[^a-z-]/.test(w)) { fail(`"${raw}" in "${s}": only letters, full stops, commas, ? and !`); continue; }
        if (w === "a" || trickyTaught.has(w) || (l.stretch.includes(s) && l.tricky.includes(w))) continue;
        const r = checkWord(twoPartForms.get(w) || w, taught, at);
        r.problems.forEach((p) => fail(`"${w}" in "${s}": ${p}`));
      }
    };
    l.sentences.forEach((s) => {
      const sentence = /^[A-Z].*[.?!]$/.test(s);
      const caption = /^[a-z][a-z ]*$/.test(s);
      if (!sentence && !caption) fail(`"${s}" should start with a capital letter and end with . ? or !, or be a short caption in lower case`);
      readable(s);
    });
    l.stretch.forEach(readable);
    // Words to spell are built from the sounds in blends.js, so they must be listed there.
    l.spell = l.spell.map((w) => {
      const word = w.replace("-", "");
      if (!l.words.includes(w) && !l.sounds.some((s) => s.example === w)) fail(`spell word "${w}" is not in this lesson`);
      if (!blends[word]) { fail(`spell word "${w}" is not in phonics/blends.js`); return null; }
      return { word, units: blends[word], sounds: blendSounds[word], on: null };
    }).filter(Boolean);
    l.alien.forEach((u) => u.units.forEach((g) => {
      const base = { bb: "b", mm: "m", ed: "e" }[g] || g;
      if (!taught.has(base)) fail(`made-up word "${u.word}" uses ${g}, which is not taught yet`);
      if (blends[u.word]) fail(`made-up word "${u.word}" is a real word`);
    }));

    const newTricky = l.tricky.filter((t) => !trickyTaught.has(t));
    if (l.week === "Review" || !newTricky.length) {
      newTricky.forEach((t) => fail(`tricky word "${t}" has not been taught yet`));
    }
    l.tricky.forEach((t) => trickyTaught.add(t));

    report.push(`Reception, ${l.name}: ${l.sounds.length} sounds, ${l.words.length} words` +
      (newSounds.length ? ` (${usesNew} use this week's sounds)` : "") +
      `, ${l.sentences.length} sentences, ${l.tricky.length} tricky`);
  });
  return { errors, report, tricky: trickyTaught };
}

module.exports = { readLessons, checkReception, defaultSound };
