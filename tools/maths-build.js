// Checks the maths lessons and builds their pages. make.js calls this.
//
//   maths-lessons/*.txt          what each week asks (the top of reception.txt says how they work)
//   tools/maths-curriculum.txt   what each year has to cover
//   maths/*.js                   how each kind of question is made, drawn and answered
"use strict";
const fs = require("fs");
const path = require("path");
const { Maths, YEARS, YOUNG, readYear, addLookBack, makeCards, questionsOf, filesFor, lessonPage, yearPage } = require("./maths-pages.js");
const { check } = require("./maths-check.js");

const ROOT = path.join(__dirname, "..");
const CLIPS = "tools/maths-clips.json";

// The list of points, as {year: Map of code to words}.
function readCurriculum(text) {
  const list = {};
  let points;
  for (const line of text.split("\n")) {
    const head = /^== (\S+)$/.exec(line), point = /^(\w+) (.+)$/.exec(line);
    if (head) points = list[head[1]] = new Map(); else if (point && points) points.set(point[1], point[2]);
  }
  return list;
}

// Reads and checks everything. Nothing is written here.
function readMaths(read) {
  const years = {}, errors = [], curriculum = readCurriculum(read("tools/maths-curriculum.txt"));
  for (const id of Object.keys(YEARS)) {
    const text = read(`maths-lessons/${id}.txt`), data = readYear(id, text);
    errors.push(...data.errors);
    if (/[–—]/.test(text)) errors.push(`maths ${id}: there is a long dash. Use a comma or a full stop instead.`);
    years[id] = data.lessons;
    const covered = new Set(data.lessons.flatMap(l => l.covers));
    for (const [code, words] of curriculum[id]) if (!covered.has(code)) errors.push(`maths ${id}: no lesson covers ${code}, "${words}"`);
    for (const code of covered) if (!curriculum[id].has(code)) errors.push(`maths ${id}: "${code}" is not in tools/maths-curriculum.txt`);
  }
  if (errors.length) return { years, errors, questions: 0 };
  addLookBack(years);
  // Every version of every question, worked out a second way.
  const done = new Set();
  let questions = 0;
  for (const [id, lessons] of Object.entries(years)) for (const l of lessons) for (const line of questionsOf(l)) {
    const key = YOUNG.test(id) + line;
    if (done.has(key)) continue;
    done.add(key);
    const wrong = new Map();
    for (let seed = 0; seed < Maths.POOL; seed++) {
      try { check(Maths.make(line, seed, YOUNG.test(id))).forEach(t => wrong.set(t, seed)); questions++; } catch (e) { wrong.set(e.message, seed); break; }
    }
    for (const [t, seed] of [...wrong].slice(0, 3)) errors.push(`maths ${id}, ${l.name}: "${line}" version ${seed}: ${t}`);
  }
  return { years, errors, questions };
}

// Every line a lesson can say, as words with numbers between them.
const spokenKey = piece => piece.f ? piece.f + (piece.end ? "." : "") : piece;
function speechFor(l) {
  const young = YOUNG.test(l.year), lines = [];
  for (const line of new Set(questionsOf(l))) for (let seed = 0; seed < Maths.POOL; seed++) {
    const q = Maths.make(line, seed, young);
    lines.push(q.speech, young && q.helpSpeech, ...(q.items || []).map(i => i.speech));
  }
  return lines.filter(p => p?.length);
}
// The youngest hear everything a little slower.
const paceOf = id => id === "reception" || id === "year-1" ? "first" : id === "year-2" ? "second" : "later";

function buildMaths(years, { read, hash }) {
  const clips = fs.existsSync(path.join(ROOT, CLIPS)) ? JSON.parse(read(CLIPS)) : {};
  const asset = (up, file) => { const url = `${up}${file}?v=${hash(read(file))}`; return file.endsWith(".css") ? `<link rel="stylesheet" href="${url}">` : `<script defer src="${url}"></script>`; };
  const assets = (up, files) => files.map(f => asset(up, f)).join("\n");
  const css = up => assets(up, ["style.css", "phonics/practice.css", "maths/maths.css"]);

  // Numbers are shared by every lesson. The rest of the voice is in a file for each lesson.
  const numbers = {};
  for (const [track, t] of Object.entries(clips)) if (track.startsWith("numbers-")) for (const [key, time] of Object.entries(t.times)) numbers[key] = [`${track}.${t.version}.mp3`, ...time];
  const pages = [["maths/spoken.js", `// Where each spoken number is. make.js writes this file.\nwindow.MathsNumbers = ${JSON.stringify(numbers)};\n`]];
  const spoken = `maths/spoken.js?v=${hash(pages[0][1])}`;

  // For tools/maths-voice.py: what each lesson needs, and one line that says each part.
  const wanted = { lessons: {}, lines: [] }, said = new Set();
  let cards = 0, total = 0, missing = 0;
  for (const [id, lessons] of Object.entries(years)) {
    for (const l of lessons) {
      const name = `${id}/${l.short.replace("/", "-")}`, have = clips[name], list = makeCards(l), lines = speechFor(l);
      const keys = new Set([...l.looks.map(k => k.say), ...lines.flat().filter(p => p.n == null).map(spokenKey)]);
      const pace = paceOf(id), isNew = key => !said.has(pace + key) && said.add(pace + key);
      wanted.lessons[name] = { pace, keys: [...keys] };
      for (const say of l.looks.map(k => k.say)) if (isNew(say)) wanted.lines.push({ pace, pieces: [say] });
      for (const pieces of lines) if (pieces.filter(p => p.n == null).map(spokenKey).filter(isNew).length) wanted.lines.push({ pace, pieces });
      const voice = {};
      for (const key of keys) { total++; if (have?.times[key]) voice[key] = have.times[key]; else missing++; }
      l.track = have ? `${name}.${have.version}.mp3` : "";
      l.count = list.length;
      cards += list.length;
      const up = id === "reception" ? "../../../" : "../../../../";
      const js = [assets(up, ["maths/core.js", "maths/pictures.js", ...filesFor(l).map(f => "maths/" + f)]), `<script defer src="${up}${spoken}"></script>`,
        assets(up, ["phonics/practice.js", "phonics/player.js", "maths/cards.js", "phonics/lesson.js"])].join("\n");
      pages.push([`maths/${l.slug}/index.html`, lessonPage(l, list, { css: css(up), js, voice })]);
    }
    const up = id === "reception" ? "../" : "../../";
    pages.push([id === "reception" ? "maths/index.html" : `maths/${id}/index.html`,
      yearPage(id, lessons, { css: css(up), js: asset(up, "phonics/practice.js"), arrival: read("phonics/arrival.js"), entry: id === "reception" ? read("phonics/entry.js").replace("phonics.reception.v1", "maths.v1") : "" })]);
  }
  return { pages, wanted, cards, total, missing };
}

module.exports = { readMaths, buildMaths };
