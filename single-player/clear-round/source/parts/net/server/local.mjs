// The real server, running on this machine for testing, with Cloudflare's own runtime.   usage: node local.mjs [port]
// It answers for rides and the ranking at http://127.0.0.1:<port>, and shows a page to try them in at that same address.
// Point the game at it with globalThis.CLEAR_ROUND_SERVER = 'http://127.0.0.1:8370', or open the game on this machine with ?server=http://127.0.0.1:8370
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle, find, borrow } from './build.mjs'
const here = dirname(fileURLToPath(import.meta.url))

// vars: anything to change in the server's settings. folder: keep the database there between runs. pages: false leaves out the page to try it in.
export async function serve(port = 8370, { vars = {}, folder, pages = true, quiet = false, limit = 100000 } = {}) {
  const { Miniflare, convertV4MiniflareOptions, Log, LogLevel } = await borrow('miniflare'), shown = {}
  if (pages && existsSync(join(here, '../demo.html'))) { shown['/'] = ['text/html; charset=utf-8', readFileSync(join(here, '../demo.html'), 'utf8')]; shown['/demo.js'] = ['text/javascript', await bundle(join(here, '../demo.js'), { platform: 'browser' })]; for (const f of ['net.js', 'scores.js']) if (find(f)) shown['/' + f] = ['text/javascript', await bundle(find(f), { platform: 'browser' })] }
  const main = `import w, { Ride } from './worker.mjs'; export { Ride }; const P = ${JSON.stringify(shown)}
export default { fetch(q, env, ctx) { const p = q.method === 'GET' && !q.headers.get('Upgrade') && P[new URL(q.url).pathname]; return p ? new Response(p[1], { headers: { 'Content-Type': p[0], 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } }) : w.fetch(q, env, ctx) } }`
  const mf = new Miniflare(convertV4MiniflareOptions({
    host: '127.0.0.1', port, cf: false, log: new Log(quiet ? LogLevel.ERROR : LogLevel.WARN), ...(folder && { defaultPersistRoot: folder }),
    name: 'clear-round', modules: [{ type: 'ESModule', path: 'main.mjs', contents: main }, { type: 'ESModule', path: 'worker.mjs', contents: await bundle(join(here, 'worker.js')) }], compatibilityDate: '2026-10-01',
    bindings: { SECRET: 'only for testing', RUDE: 'zzrude =zzbad', LOCAL: '1', ...vars }, durableObjects: { RIDE: { className: 'Ride', useSQLite: true } }, d1Databases: ['DB'], ratelimits: { LIMIT: { namespace_id: '1', simple: { limit, period: 60 } } }
  }))
  const url = await mf.ready, db = await mf.getD1Database('DB'); for (const line of readFileSync(join(here, 'schema.sql'), 'utf8').replace(/--.*$/gm, '').split(';').map(s => s.trim()).filter(Boolean)) await db.prepare(line).run()
  return { mf, url: String(url).replace(/\/$/, ''), db, close: () => mf.dispose() }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.argv[2] || 8370); console.log('Clear Round server at', s.url); for (const n of ['SIGINT', 'SIGTERM']) process.on(n, async () => { await s.close(); process.exit() }) }
