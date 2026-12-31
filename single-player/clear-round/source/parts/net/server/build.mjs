// Bundles a file for the server, or for testing on this machine. Run by itself it makes the one-file Worker again: node build.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
const here = dirname(fileURLToPath(import.meta.url))
export async function bundle(entry, more = {}) { const r = await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', target: 'es2022', external: ['cloudflare:workers', 'node:*'], logLevel: 'error', ...more }); return r.outputFiles[0].text }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const text = await bundle(join(here, 'worker.js')); writeFileSync(join(here, 'bundle.mjs'), text); console.log('server/bundle.mjs', (text.length / 1024).toFixed(0) + ' KB') }
