// Adds words to the list of plates that aren't allowed, or says whether one is there. They are kept scrambled in plates.js
// so nobody has to read them.   node tools/rude.mjs WORD        says whether it is refused already
//                               node tools/rude.mjs --any WORD  refuses it wherever it can be read in a plate (4 letters or more is best)
//                               node tools/rude.mjs --end WORD  refuses it only as a whole group of letters, or at the end
//                               node tools/rude.mjs --drop WORD takes it off
import { readFileSync, writeFileSync } from 'node:fs'
import { scramble } from '../plates.js'
const FILE = new URL('../plates.js', import.meta.url), [how, ...rest] = process.argv.slice(2), words = (/^--/.test(how || '') ? rest : [how, ...rest]).filter(Boolean).map(w => w.toUpperCase()).filter(w => /^[A-Z]{3,7}$/.test(w))
if (!words.length) { console.log('Give one or more words of 3 to 7 letters.'); process.exit(1) }
let text = readFileSync(FILE, 'utf8'); const RULE = { any: /(const ANY = new Set\(')([^']*)/, end: /(END = new Set\(')([^']*)/ }, list = k => RULE[k].exec(text)[2].split(' '), put = (k, all) => { text = text.replace(RULE[k], (_, a) => a + [...new Set(all)].sort().join(' ')) }
for (const w of words) {
  const s = scramble(w)
  if (how === '--any' || how === '--end') put(how.slice(2), [...list(how.slice(2)), s]); else if (how === '--drop') for (const k of ['any', 'end']) put(k, list(k).filter(q => q !== s))
  console.log(w, list('any').includes(s) ? 'is refused anywhere' : list('end').includes(s) ? 'is refused as a whole group or at the end' : 'is not on the list')
}
if (/^--(any|end|drop)$/.test(how)) writeFileSync(FILE, text)
