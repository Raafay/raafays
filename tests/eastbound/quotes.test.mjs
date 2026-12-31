// Checks the crash quotes. Run it with: node --test quotes.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'
import { QUOTES, FACTS, atSpeed, pick, HELP } from '../../single-player/eastbound/quotes.js'

const words = s => s.split(/\s+/).filter(Boolean).length, ABOUT = ['time', 'haste', 'speed', 'others', 'home', 'chance', 'fear', 'regret'], SPEEDS = [60, 70, 120, 186, 249]
const lines = SPEEDS.flatMap(v => atSpeed(v)), sources = readFileSync(new URL('./SOURCES.md', import.meta.url), 'utf8')

test('there are enough of each', () => { assert.ok(QUOTES.length >= 40 && QUOTES.length <= 60, `${QUOTES.length} quotes`); assert.ok(FACTS.length >= 15 && FACTS.length <= 25, `${FACTS.length} facts`) })

test('quotes can be read in five seconds', () => {
  for (const q of QUOTES) { assert.ok(words(q.text) <= 26, `${q.id} is ${words(q.text)} words`); assert.ok(q.by.length <= 80, `${q.id}: long name line`) }
  assert.ok(QUOTES.filter(q => words(q.text) < 15).length > QUOTES.length / 2, 'most should be under 15 words')
})

test('every quote says what it is about, and all eight are used', () => { for (const q of QUOTES) assert.ok(ABOUT.includes(q.about), q.id); for (const a of ABOUT) assert.ok(QUOTES.some(q => q.about === a), a) })

test('ids are unique and plain', () => {
  const ids = [...QUOTES, ...FACTS, ...atSpeed(186)].map(x => x.id); assert.equal(new Set(ids).size, ids.length); for (const id of ids) assert.match(id, /^[a-z][a-z0-9-]{2,24}$/)
})

test('everything comes with something to do, and no advice is given twice', () => {
  const all = [...QUOTES, ...FACTS, ...atSpeed(186)]
  for (const x of all) { assert.ok(x.act && words(x.act) >= 4 && words(x.act) <= 20, `${x.id}: ${x.act}`); assert.match(x.act, /\.$/, x.id) }
  assert.equal(new Set(all.map(x => x.act)).size, all.length)
})

test('no em dashes anywhere, and no exclamation marks in our own words', () => {
  for (const x of [...QUOTES, ...FACTS, ...lines]) for (const s of [x.text, x.act, x.by, x.source, HELP.text]) if (s) assert.doesNotMatch(s, /—/, x.id)
  for (const x of [...QUOTES, ...FACTS, ...lines]) for (const s of [x.act, x.by, x.source]) if (s) assert.doesNotMatch(s, /!/, x.id)
  for (const x of [...FACTS, ...lines]) assert.doesNotMatch(x.text, /!/, x.id)
})

test('facts carry a source and name their year', () => { for (const f of FACTS) { assert.ok(f.source, f.id); if (f.id !== 'f-minute') assert.match(f.text, /\b(19|20)\d\d\b/, f.id) } })

test('SOURCES.md lists every one with the same words', () => {
  const rows = sources.split('\n').filter(l => l.startsWith('| ')).map(l => l.slice(2, -2).split(' | '))
  for (const x of [...QUOTES, ...FACTS]) { const r = rows.find(r => r[0] === x.id); assert.ok(r, `${x.id} has no source`); assert.equal(r[1], x.text.replace(/\n/g, ' / '), x.id) }
  for (const q of QUOTES) { const r = rows.find(r => r[0] === q.id); assert.match(r[3], /https:\/\//, q.id); assert.match(r[4], /^(certain|strong)$/, q.id) }
})

// Worked out by hand: mph x 0.44704 for metres a second, 1.5 seconds of that, the Highway Code's sum in feet, and (mph / 70) squared.
const RIGHT = { 60: [27, 40, '73'], 70: [31, 47, '96'], 120: [54, 80, '256', '2.9'], 186: [83, 125, '584', '7.1'], 249: [111, 167, '1,021', '12.7'] }
for (const v of SPEEDS) test(`atSpeed is right at ${v} mph`, () => {
  const [react, stop, force] = atSpeed(v), [second, gone, metres, times] = RIGHT[v]
  assert.equal(react.text, `At ${v} mph you cover ${second} metres a second. By the time an average driver reacts, ${gone} are gone.`)
  assert.ok(stop.text.includes(`${v} mph`) && stop.text.includes(` ${metres} metres`), stop.text)
  if (times) { assert.ok(force.text.includes(` ${times} times `), force.text); assert.ok(stop.text.endsWith('At 70 it is 96.')) } else { assert.equal(force, undefined); assert.ok(stop.text.endsWith('at least double.')) }
})

test('the stopping sum gives the Highway Code’s own chart', () => { for (const [v, m] of [[20, 12], [30, 23], [40, 36], [50, 53], [60, 73], [70, 96]]) assert.ok(atSpeed(v)[1].text.includes(`takes ${m} metres`), `${v}: ${atSpeed(v)[1].text}`) })

test('pick never repeats until everything has been seen, round after round', () => {
  const total = QUOTES.length + FACTS.length + 3, seen = []; let was = ''
  for (let round = 0; round < 40; round++) {
    const now = new Set()
    for (let i = 0; i < total; i++) {
      const x = pick(seen, 186); assert.ok(x && x.text && x.by && x.act, 'something to show'); assert.ok(!now.has(x.id), `${x.id} came round again after ${i}`); assert.ok(!seen.slice(-12).includes(x.id), `${x.id} came straight back`)
      if (x.kind !== 'quote') assert.equal(was, 'quote', 'the first line is a quote, and facts never come back to back'); was = x.kind; now.add(x.id); seen.push(x.id)
    }
    assert.equal(now.size, total)
  }
})

test('pick is mostly quotes', () => {
  let quotes = 0, all = 0; for (let n = 0; n < 400; n++) { const seen = []; for (let i = 0; i < 12; i++) { const x = pick(seen, 120); seen.push(x.id); all++; if (x.kind === 'quote') quotes++ } }
  assert.ok(quotes / all > .6 && quotes / all < .85, `${Math.round(quotes / all * 100)}% quotes`)
})

test('pick copes with a new phone, old ids and odd speeds', () => {
  for (const seen of [undefined, null, [], ['gone-long-ago', 7, null], new Set(['johnson'])]) for (const v of [undefined, NaN, 0, 25, 70, 249, 1e4]) { const x = pick(seen, v); assert.ok(x.text && x.act && x.id) }
  const seen = ['johnson']; pick(seen, 186); assert.deepEqual(seen, ['johnson'], 'the list is left alone')
  for (let i = 0; i < 300; i++) assert.notEqual(pick(QUOTES.slice(0, 5).map(q => q.id), 12).kind, 'speed') // nothing about speed after a slow crash
})

test('the helpline is there to ring', () => { assert.equal(HELP.tel, 'tel:' + HELP.number.replace(/ /g, '')); assert.match(HELP.link, /^https:\/\/www\.brake\.org\.uk\//); assert.ok(QUOTES.find(q => q.id === 'shakespeare-sorrow').act.replace(/\u00a0/g, ' ').includes(HELP.number)) })
