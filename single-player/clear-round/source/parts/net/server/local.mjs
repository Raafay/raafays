// The real server, running on this machine for testing, with Cloudflare's own runtime.   usage: node local.mjs [port]
// It answers for rides and the ranking at http://127.0.0.1:<port>. Open the game on this machine with ?server=http://127.0.0.1:8370 to use it.
// It needs miniflare, which isn't one of the game's own packages: npm install --no-save miniflare ws
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle } from './build.mjs'
const here = dirname(fileURLToPath(import.meta.url))

// vars: anything to change in the server's settings. folder: keep the database there between runs.
export async function serve(port = 8370, { vars = {}, folder, quiet = false, limit = 100000 } = {}) {
  const { Miniflare, convertV4MiniflareOptions, Log, LogLevel } = await import('miniflare')
  const mf = new Miniflare(convertV4MiniflareOptions({
    host: '127.0.0.1', port, cf: false, log: new Log(quiet ? LogLevel.ERROR : LogLevel.WARN), ...(folder && { defaultPersistRoot: folder }),
    name: 'clear-round', modules: [{ type: 'ESModule', path: 'worker.mjs', contents: await bundle(join(here, 'worker.js')) }], compatibilityDate: '2026-10-01',
    bindings: { SECRET: 'only for testing', RUDE: 'zzrude =zzbad', LOCAL: '1', ...vars }, durableObjects: { RIDE: { className: 'Ride', useSQLite: true } }, d1Databases: ['DB'], ratelimits: { LIMIT: { namespace_id: '1', simple: { limit, period: 60 } } }
  }))
  const url = await mf.ready, db = await mf.getD1Database('DB'); for (const line of readFileSync(join(here, 'schema.sql'), 'utf8').replace(/--.*$/gm, '').split(';').map(s => s.trim()).filter(Boolean)) await db.prepare(line).run()
  return { mf, url: String(url).replace(/\/$/, ''), db, close: () => mf.dispose() }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.argv[2] || 8370); console.log('Clear Round server at', s.url); for (const n of ['SIGINT', 'SIGTERM']) process.on(n, async () => { await s.close(); process.exit() }) }
