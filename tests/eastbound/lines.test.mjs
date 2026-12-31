// The files here have long lines with a comment at the end of many of them, so a line joined on to one with a comment stops running without a sound.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs'
const dir = new URL('../../single-player/eastbound/', import.meta.url), CODE = /[A-Za-z_\]]\([^()]*\);|\b(const|let) [\w, ]+ = .*;|[a-z]\.[a-z]+ = [^=].*;|\) \{ .*\}/
test('no code is hidden behind a comment', () => {
  const bad = []; for (const box of ['', 'server/', 'server/lobby/']) for (const f of readdirSync(new URL(box, dir)).filter(f => f.endsWith('.js'))) readFileSync(new URL(box + f, dir), 'utf8').split('\n').forEach((line, i) => { const at = line.search(/(^|[\s;{})])\/\/ /); if (at >= 0 && CODE.test(line.slice(at))) bad.push(`${box}${f}:${i + 1} ${line.slice(at, at + 160)}`) }); assert.deepEqual(bad, [])
})
