// Three real browsers in a show. The host's phone goes to sleep in the middle and wakes up, and another loses its signal and gets it back.
// Asleep means that nothing on the page runs but the line stays open, as with a phone in a pocket.
// usage: /home/claude/work/tools/heavy node sleep.mjs [http://127.0.0.1:8370]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs'
const at = process.argv[2] || 'http://127.0.0.1:8370', wait = ms => new Promise(f => setTimeout(f, ms)), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] })
const phone = async (who, q) => { const c = await b.newContext({ viewport: { width: 400, height: 420 } }), p = await c.newPage(); p.on('pageerror', e => log(who, 'PAGE ERROR', e.message)); await p.goto(at + '/?robot=1&ms=25&name=' + who + q); p.c = c; p.who = who; return p }
const until = async (p, f, ms, what) => { const t = Date.now(); await p.waitForFunction(f, null, { timeout: ms, polling: 100 }); log(p.who + ':', what, `(${((Date.now() - t) / 1000).toFixed(1)} s)`) }
let bad = 0; const check = (ok, what) => { if (!ok) bad++; log(ok ? 'yes ' : 'NO  ', what) }
try {
  const A = await phone('Bramble', ''); await A.selectOption('#rounds', '3'); await A.click('#show'); await A.waitForFunction(() => globalThis.room?.me); const code = await A.evaluate(() => room.code), B = await phone('Clover', '&ride=' + code), C = await phone('Teasel', '&ride=' + code); await until(C, () => room.riders?.size === 3, 8000, 'all three in')
  await A.click('#start'); await until(B, () => room.phase === 'round', 14000, 'off we go'); await wait(6000); const cdp = await A.c.newCDPSession(A), id = await A.evaluate(() => room.me)
  await cdp.send('Debugger.enable'); await cdp.send('Debugger.pause'); log('the host\u2019s phone is asleep'); await until(B, `!room.riders.get(${id}).here`, 16000, 'sees the host has dropped'); await until(B, `room.host !== ${id}`, 20000, 'somebody else has the ride'); await wait(3000)
  await cdp.send('Debugger.resume'); await cdp.send('Debugger.disable'); log('and awake again'); await until(A, () => room.up && room.self?.here, 9000, 'back in'); check(await A.evaluate(() => room.me) === id, 'the same rider'); await until(B, `room.host === ${id}`, 5000, 'and the host again')
  await C.c.setOffline(true); log('Teasel has no signal'); const cid = await C.evaluate(() => room.me); await until(B, `!room.riders.get(${cid}).here`, 16000, 'sees Teasel has dropped').catch(() => log('Chrome kept the line open')); await wait(4000); await C.c.setOffline(false); log('and it is back'); await until(C, () => room.up && room.self?.here, 12000, 'back in'); check(await C.evaluate(() => room.me) === cid, 'the same rider')
  const see = p => p.evaluate(() => JSON.stringify(room.table().map(r => [r.name, r.points, r.fence]))); await wait(1500); const [a, c] = [await see(B), await see(C)]; log(a); log(c)
} catch (e) { bad++; log('FAILED', e.message.split('\n')[0]) } await b.close(); process.exit(bad ? 1 : 0)
