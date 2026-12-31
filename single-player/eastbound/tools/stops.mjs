// Fills in stops.js from the road files.   node tools/stops.mjs <folder with a406.road, m62.road, m25.road>
// A road that has no file yet keeps the figures it has. With --check it changes nothing and says whether they agree.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { ROADS } from '../stops.js'

const folder = process.argv[2], check = process.argv.includes('--check'), FILE = new URL('../stops.js', import.meta.url)
if (!folder) { console.log('Which folder are the road files in?'); process.exit(1) }

// The start of a road file is the length of its header, then the header itself. See ROADS.md.
export function header(file) { const b = gunzipSync(readFileSync(file)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString('utf8')) }

let wrong = 0, made = 0; const next = {}
for (const id of ['a406', 'm62', 'm25']) {
  const file = `${folder}/${id}.road`; if (!existsSync(file)) { console.log(`${id}: no road file yet, kept as it was`); next[id] = ROADS[id]; continue }
  const h = header(file), stops = h.stops.map(({ s, name, kind }) => ({ s: Math.round(s), name, kind })).sort((a, b) => a.s - b.s), ends = [stops[0], stops.at(-1)], say = t => { wrong++; console.log(`${id}: ${t}`) }
  if (h.id !== id) say(`the file says it is ${h.id}`)
  if (ends[0].kind !== 'start' || ends[1].kind !== 'finish') say('the first stop must be the start and the last the finish')
  if (stops.some((q, i) => i && q.s - stops[i - 1].s < 500)) say('two stops are less than 500 m apart')
  if (ends[1].s > h.length + 1) say('the finish is past the end of the road')
  if (check && JSON.stringify(stops) !== JSON.stringify(ROADS[id].stops)) say('stops.js is different')
  next[id] = { label: h.label, name: h.name, stops }; made++; console.log(`${id}: ${stops.length - 1} legs, ${(ends[1].s / 1609.344).toFixed(1)} miles. ${stops.slice(1).map((q, i) => `${q.name} ${((q.s - stops[i].s) / 1000).toFixed(1)} km`).join(', ')}`)
}
if (wrong) process.exitCode = 1
else if (!check && made) {
  const text = readFileSync(FILE, 'utf8'), one = q => `{ s: ${q.s}, name: ${JSON.stringify(q.name).replace(/^"|"$/g, "'").replace(/\\"/g, '"')}, kind: '${q.kind}' }`
  const body = Object.entries(next).map(([id, r]) => `  ${id}: { label: '${r.label}', name: '${r.name}', stops: [\n${r.stops.map(q => '    ' + one(q)).join(',\n')}] }`).join(',\n')
  writeFileSync(FILE, text.replace(/export const ROADS = \{[\s\S]*?\n\}\n/, () => `export const ROADS = {\n${body}\n}\n`).replace(/\/\/ THESE FIGURES ARE PLACEHOLDERS.*\n/, made === 3 ? '' : '// THESE FIGURES ARE PLACEHOLDERS for any road that had no file yet: run tools/stops.mjs again when it has.\n'))
  console.log('stops.js written')
}
