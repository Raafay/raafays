// A dozen riders who keep losing their signal, leaving, coming back and starting shows, on the real Worker. At the end everybody has to agree.
// usage: node chaos.mjs [seconds] [seed] [rounds: 1, 3 or last]
import assert from 'node:assert/strict'
import { serve } from '../server/local.mjs'
import { make, join } from '../net.js'
import { Pretend } from './pretend.js'
import { dice } from '../../../game/src/track.js'
import { random } from '../../../game/src/look.js'
const secs = +(process.argv[2] || 90), rng = dice(+(process.argv[3] || 1)), wait = ms => new Promise(f => setTimeout(f, ms)), said = [], err = console.error; console.error = (...a) => { said.push(a.join(' ').slice(0, 300)); err(...a) }
const s = await serve(8378, { pages: false, quiet: false, vars: { HOUSE: '40' } }); globalThis.CLEAR_ROUND_SERVER = s.url; const code = await make({ kind: 'show', rounds: +process.argv[4] || process.argv[4] || 3 }), people = []; let n = 0, shows = 0, drops = 0, naps = 0
const add = () => { const r = join(code, { name: 'Horse', look: random(rng), pass: (++n).toString(16).padStart(32, '0') }), p = new Pretend(r, { luck: n, ms: 20 + rng() * 90 }); r.on('over', () => shows++); p.room = r; people.push(p) }
for (let i = 0; i < 12; i++) add(); let had = performance.now(); const loop = setInterval(() => { const now = performance.now(), dt = Math.min(.1, (now - had) / 1000); had = now; for (const p of people) if (!p.asleep) p.step(dt) }, 16), end = Date.now() + secs * 1000
while (Date.now() < end) {
  await wait(100 + rng() * 500); const p = people[Math.floor(rng() * people.length)], r = p.room, k = rng()
  if (k < .3) { r.cut(); drops++ } else if (k < .36 && people.length > 5) { r.leave(); people.splice(people.indexOf(p), 1) } else if (k < .46 && people.length < 16) add(); else if (k < .5 && !p.asleep) { p.asleep = true; naps++; const { put } = r; r.put = () => { }; setTimeout(() => { r.put = put; p.asleep = false }, 3000 + rng() * 14000) } else if (k < .7) people.find(q => q.room.hosting)?.room.start(); else if (k < .8) r.say(Math.floor(rng() * 7)); else if (k < .83) await s.mf.unsafeEvictDurableObject('clear-round', 'Ride', { name: code, webSockets: rng() < .5 ? 'hibernate' : 'close' }).catch(() => { })
}
for (const p of people) p.asleep = false; await wait(18000); clearInterval(loop); await wait(2500); for (const p of people) p.room.check(); await wait(4000)
const see = r => JSON.stringify([r.host, r.phase === 'round' || r.phase === 'countdown' ? 'live' : r.phase, r.show, r.round, [...r.riders.values()].sort((a, b) => a.id - b.id).map(v => [v.id, v.name, v.points, v.fence, v.out, v.in, v.here])]), all = people.map(p => p.room); assert.ok(all.every(r => r.up && !r.ended), 'everybody is in: ' + all.map(r => [r.up, r.ended, r.phase])); const views = new Set(all.map(see)); if (views.size > 1) console.log([...views].join('\n')); assert.equal(views.size, 1, 'everybody sees the same')
assert.equal(all[0].riders.size >= people.length, true); assert.deepEqual(said, [], 'no complaints'); console.log(`${secs} seconds, ${n} riders came, ${people.length} at the end, ${drops} lines cut, ${naps} naps, ${shows} results heard, show ${all[0].show}. Everybody agrees.`); await s.close(); process.exit()
