// Bundles a file for testing on this machine. In the finished game the layout is src/*.js beside server/*.js. While the parts still live in
// different folders, anything that isn't where an import says is looked for in this folder and then in the game's own src (or wherever GAME points).
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), PLACES = [join(here, '../src'), join(here, '..'), process.env.GAME || '/home/claude/work/game/src'], SPARE = '/home/claude/work/agents/net/node_modules/'
export const find = name => PLACES.map(p => join(p, name)).find(existsSync)
// Miniflare, esbuild and ws come from npm. If they aren't installed here, the ones in the folder where this was made will do.
export async function borrow(name) { try { return await import(name) } catch (e) { if (!existsSync(SPARE)) throw e; return import(pathToFileURL(createRequire(SPARE).resolve(name))) } }
export async function bundle(entry, more = {}) {
  const { build } = await borrow('esbuild'), r = await build({
    entryPoints: [entry], bundle: true, write: false, format: 'esm', target: 'es2022', external: ['cloudflare:workers', 'node:*'], logLevel: 'error', ...more,
    plugins: [{ name: 'find', setup(b) { b.onResolve({ filter: /^\.\.?\// }, a => { if (existsSync(resolve(a.resolveDir, a.path))) return; const at = find(basename(a.path)); return at ? { path: at } : undefined }) } }]
  })
  return r.outputFiles[0].text
}
// Run by itself, it makes the one-file Worker again: node server/build.mjs
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { writeFileSync } = await import('node:fs'), text = await bundle(join(here, 'worker.js')); writeFileSync(join(here, 'bundle.mjs'), text); console.log('server/bundle.mjs', (text.length / 1024).toFixed(0) + ' KB') }
