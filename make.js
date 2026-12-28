// make.js turns the lesson files into the phonics and maths pages.
//
//   lessons.txt            phonics, Reception
//   lessons-year-1.txt     phonics, Year 1, and so on up to Year 6
//   maths-lessons/         maths, one file for each year
//
// After editing any of them, run:   node make.js
//
// It checks every word, sentence and question first, and works out every maths answer
// a second way. If anything breaks a rule it lists the problems and changes nothing.
// The pages it writes are plain HTML, so the site needs no build step.
//
// New words need recording. make.js says how many are missing, and until they are
// recorded the site uses the voice on the child's own device. To record them, see
// the top of tools/phonics-voice.py and tools/maths-voice.py.

"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { readLessons, checkReception } = require("./tools/phonics-reception.js");
const { readYear, checkYear1, checkSpellingYear } = require("./tools/phonics-years.js");
const { YEARS, makeCards, lessonPage, yearPage, redirectPage } = require("./tools/phonics-pages.js");
const { blends } = require("./phonics/blends.js");
const { readMaths, buildMaths } = require("./tools/maths-build.js");

const ROOT = __dirname;
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const hash = data => crypto.createHash("sha256").update(data).digest("hex").slice(0, 10);

// Old addresses from before the lessons were sorted into terms.
const OLD_ADDRESSES = {
  "s-a-t-p": "Autumn 1, Week 1", "i-n-m-d": "Autumn 1, Week 2", "g-o-c-k": "Autumn 1, Week 3", "ck-e-u-r": "Autumn 1, Week 4", "h-b-f-l": "Autumn 1, Week 5",
  "ff-ll-ss-j": "Autumn 2, Week 1", "v-w-x-y": "Autumn 2, Week 2", "z-zz-qu-ch": "Autumn 2, Week 3", "sh-th-ng-nk": "Autumn 2, Week 4", "s-says-z": "Autumn 2, Week 5",
};

// ---------- Read and check ----------

const files = { reception: read("lessons.txt") };
for (let n = 1; n <= 6; n++) files[`year-${n}`] = read(`lessons-year-${n}.txt`);

const years = {}, errors = [], report = [];
years.reception = readLessons(files.reception);
const first = checkReception(years.reception);
errors.push(...first.errors); report.push(...first.report);
for (let n = 1; n <= 6; n++) {
  const id = `year-${n}`, data = readYear(id, files[id]);
  const result = n === 1 ? checkYear1(data, first.tricky) : checkSpellingYear(data);
  errors.push(...result.errors); report.push(...result.report);
  years[id] = data.lessons;
}
for (const [id, text] of Object.entries(files)) {
  if (/[–—]/.test(text)) errors.push(`${id}: there is a long dash. Use a comma or a full stop instead.`);
  const names = years[id].map(l => l.name);
  if (names.length !== 36 || new Set(names).size !== 36) errors.push(`${id}: expected 36 lessons, each once, and found ${names.length}`);
}
const maths = readMaths(read);
errors.push(...maths.errors);
if (process.argv.includes("--report")) report.forEach(r => console.log(r));
if (errors.length) {
  console.error(`\n${errors.length} problem(s). Nothing was changed.\n`);
  errors.forEach(e => console.error("  " + e));
  process.exit(1);
}

// ---------- Reviews: a mix of the five weeks before ----------

const unique = list => [...new Set(list)];
function mix(list, seed) { // a steady shuffle, so reviews jump between patterns
  return list.map((v, i) => [hash(seed + i), v]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]);
}
for (const [id, lessons] of Object.entries(years)) {
  if (id === "reception") continue;
  lessons.filter(l => l.week === "Review").forEach(r => {
    const weeks = lessons.filter(l => l.half === r.half && l !== r);
    const each = f => weeks.flatMap(f);
    if (!r.tiles.length) r.tiles = weeks[1].tiles;
    if (r.check.length) return;
    if (id === "year-1") {
      const seen = new Set();
      r.sounds = each(l => l.sounds).filter(s => s.marks.length === 1 && !seen.has(s.mark + s.sound) && seen.add(s.mark + s.sound)).slice(0, 12);
      const shown = new Set(r.sounds.map(s => s.example.word));
      r.words = each(l => l.words.filter(u => !l.spell.includes(u) && !shown.has(u.word)).filter((u, i) => i % 3 === 1).slice(0, 3));
      r.alien = each(l => l.alien.slice(0, 1));
      r.sentences = weeks.map((l, i) => l.sentences[i % l.sentences.length]);
      r.tricky = unique(each(l => l.tricky)).slice(0, 12);
      r.spell = each(l => l.spell.slice(-1));
      r.stretch = weeks[3].stretch.filter(s => s.read);
    } else if (id === "year-2") {
      r.words = each(l => l.words.filter(w => !w.star && !w.meaning && !w.word.includes(" ")).slice(1, 3));
      r.tricky = unique(each(l => l.tricky));
      r.spell = each(l => l.spell.slice(0, 2).map(w => ({ ...w, decoys: l.decoys })));
      r.pick = each(l => [...l.pick, ...l.stretch.filter(s => s.question)].slice(0, l.pick.length ? 2 : 1));
    } else {
      const test = id === "year-6" && r.half === "Spring 2";
      const picked = test ? each(l => [2, 7, 12, 16].map(i => l.spell[i])) : [...each(l => [l.spell[0], l.spell[3]]), ...each(l => l.know)];
      r.spell = mix(picked, r.slug);
      r.stretch = test ? [] : [weeks[1], weeks[3]].map(l => l.stretch.filter(s => s.question)[0]);
      r.reviewCard = test ? "Full practice test" : "Twenty words";
    }
  });
}

// ---------- Recordings ----------

const CLIPS = "tools/phonics-clips.json";
const clips = fs.existsSync(path.join(ROOT, CLIPS)) ? JSON.parse(read(CLIPS)) : {};
const wanted = {}; // every clip each lesson needs, for tools/phonics-voice.py
function voice(track, key, what) {
  (wanted[track] ??= {})[key] ??= what;
  return clips[track]?.times[key];
}

// ---------- Write the pages ----------

const asset = (up, file) => {
  const url = `${up}${file}?v=${hash(read("phonics/" + file))}`;
  return file.endsWith(".css") ? `<link rel="stylesheet" href="${url}">` : `<script defer src="${url}"></script>`;
};
const styles = up => `<link rel="stylesheet" href="${up}../style.css?v=${hash(read("style.css"))}">\n${asset(up, "practice.css")}`;
// Only the younger years sound words out, so only they load the letter sounds.
const scripts = (id, up) => [...(id === "reception" ? ["practice.js", "blends.js", "sounds.js", "words.js"] : id === "year-1" ? ["practice.js", "sounds.js"] : ["practice.js"]),
  "player.js", "tasks.js", "lesson.js"].map(f => asset(up, f)).join("\n");
const write = (file, html) => {
  fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), html);
};

const pages = [];
let cardTotal = 0;
for (const [id, lessons] of Object.entries(years)) {
  // Sounds taught by each point in the year, for choosing wrong tiles worth thinking about.
  const known = new Set("s a t p i n m d g o c k e u r h b f l j v w x y z sh/sh ch/ch th/th ng/ng ck/k ai/ai ee/ee igh/igh oa/oa oo/oo ar/ar or/or ur/ur ow/ow oi/oi ear/ear air/air er/er".split(" "));
  lessons.forEach(l => {
    if (id === "year-1") { l.sounds.forEach(s => s.marks.forEach(m => known.add(m.letters + "/" + m.sound))); l.taught = [...known].filter(p => p.includes("/")); }
    if (id === "reception") l.tiles = [...l.sounds.map(s => s.example), ...l.words].map(w => blends[w.replace("-", "")]).find(p => p?.length === 3) || blends.sat;
    const name = `${l.year}/${l.short.replace("/", "-")}`;
    l.track = name + (clips[name] ? `.${clips[name].version}.mp3` : ".mp3");
    const cards = makeCards(l, (_, key, what) => voice(name, key, what));
    l.count = cards.length;
    cardTotal += cards.length;
    const up = id === "reception" ? "../../" : "../../../";
    pages.push([`phonics/${l.slug}/index.html`, lessonPage(l, cards, { css: styles(up), js: scripts(id, up) })]);
  });
  const up = id === "reception" ? "" : "../";
  pages.push([id === "reception" ? "phonics/index.html" : `phonics/${id}/index.html`,
    yearPage(id, lessons, { css: styles(up), js: asset(up, "practice.js"), arrival: read("phonics/arrival.js"), entry: id === "reception" ? read("phonics/entry.js") : "" })]);
}
for (const [old, name] of Object.entries(OLD_ADDRESSES)) {
  const to = years.reception.find(l => l.name === name);
  pages.push([`phonics/${old}/index.html`, redirectPage(to, `<link rel="stylesheet" href="../../style.css?v=${hash(read("style.css"))}">`)]);
}

const sums = buildMaths(maths.years, { read, hash });
pages.push(...sums.pages);

for (const [flag, list] of [["--voice", wanted], ["--maths-voice", sums.wanted]]) {
  const at = process.argv.indexOf(flag);
  if (at > 0) fs.writeFileSync(process.argv[at + 1], JSON.stringify(list, null, 1));
}

pages.forEach(([file, html]) => write(file, html));
const count = f => Object.entries(wanted).reduce((n, [t, keys]) => n + Object.keys(keys).filter(k => f(clips[t]?.times[k])).length, 0);
const total = count(() => true), missing = count(time => !time);
const recorded = (missing, total, tool) => missing ? `${missing} of ${total} recordings are missing. See ${tool}.` : `All ${total} recordings are in place.`;
console.log(`Phonics: all checks passed. Wrote ${Object.values(years).flat().length} lessons (${cardTotal} cards) for ${Object.keys(YEARS).length} years, and ${Object.keys(OLD_ADDRESSES).length} redirects.`);
console.log(recorded(missing, total, "tools/phonics-voice.py"));
console.log(`Maths: all ${maths.questions} questions checked. Wrote ${Object.values(maths.years).flat().length} lessons (${sums.cards} cards) for ${Object.keys(maths.years).length} years.`);
console.log(recorded(sums.missing, sums.total, "tools/maths-voice.py"));
