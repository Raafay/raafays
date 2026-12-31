// How much of Cloudflare's free allowance an hour of riding uses, measured with pretend riders on the real Worker.
// usage: node traffic.mjs [seconds] [how many riders, such as 2,10,40] [riding,tag,hide]    The riders steer themselves about, change pace, rest, chase and hide, like people do.
import { serve } from '../server/local.mjs'
import { make, join } from '../net.js'
import { Pretend, ride } from './pretend.js'
import { random } from '../../../src/look.js'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const secs = +(process.argv[2] || 40), sizes = (process.argv[3] || '2,10,40').split(',').map(Number), wait = ms => new Promise(f => setTimeout(f, ms)), s = await serve(8376, { quiet: true, vars: { ALLOWED: '1e12', HOUSE: '40' } }); globalThis.CLEAR_ROUND_SERVER = s.url
const runtime = () => { try { return execFileSync('pgrep', ['-P', String(process.pid), 'workerd']).toString().trim().split('\n').reduce((n, p) => { const f = readFileSync(`/proc/${p}/stat`, 'utf8').split(') ')[1].split(' '); return n + (+f[11] + +f[12]) * 10 }, 0) } catch { return NaN } } // the processor time the server has used, in ms
const idle = async () => { const a = runtime(); await wait(3000); return (runtime() - a) / 3 }
const base = await idle(); let number = 0; console.log('riders  what     in/s per rider  in/s  out/s per phone  kB/s down each  requests an hour  of the day  hours a day  server busy  GB-s an hour')
for (const n of sizes) for (const kind of (process.argv[4] || 'riding,tag').split(',')) {
  const code = await make(), rooms = []; for (let i = 0; i < n; i++) { rooms.push(join(code, { name: 'Horse', look: random(), pass: (++number).toString(16).padStart(32, '0') })); if (i % 5 === 4) await wait(150) } while (!rooms.every(r => r.riders.size === n)) await wait(50)
  let sent = 0, got = 0, bytes = 0; for (const r of rooms) { const ws = r.ws, put = ws.send.bind(ws), hear = ws.onmessage; ws.send = d => { if (d !== 'ping') sent++; put(d) }; ws.onmessage = e => { got++; bytes += (e.data.length ?? e.data.byteLength) + 4; hear(e) } }
  const stop = ride(rooms.map((r, i) => new Pretend(r, { luck: i + 1 }))); await wait(1500); if (kind !== 'riding') { rooms.find(r => r.hosting).play(kind); while (rooms[0].game?.phase !== 'play') await wait(100) }
  sent = got = bytes = 0; const cpu = runtime(), t0 = performance.now(); await wait(secs * 1000); const t = (performance.now() - t0) / 1000, busy = (runtime() - cpu) / t / 1000 - base / 1000, rate = sent / t, hour = rate * 3600 / 20; stop()
  console.log(`${String(n).padStart(6)}  ${kind.padEnd(7)}  ${(rate / n).toFixed(2).padStart(14)}  ${rate.toFixed(0).padStart(4)}  ${(got / t / n).toFixed(1).padStart(15)}  ${(bytes / t / n / 1000).toFixed(1).padStart(14)}  ${hour.toFixed(0).padStart(16)}  ${(hour / 1000).toFixed(1).padStart(9)}%  ${(100000 / hour).toFixed(0).padStart(11)}  ${(busy * 100).toFixed(1).padStart(10)}%  ${(busy * 3600 * .125).toFixed(1).padStart(12)}`); for (const r of rooms) r.leave(); await wait(500)
}
await s.close(); process.exit()
