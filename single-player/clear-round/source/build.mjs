// Puts the game together: one main bundle, the fields as a second one that loads later, and every picture, model and sound with
// a fingerprint in its address so a new version is never mixed with an old one.
//   node build.mjs          finished version, squeezed, into dist/
//   node build.mjs --dev    readable, for looking for faults
import * as esbuild from 'esbuild'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve, extname } from 'node:path'
// In the site's own copy (single-player/clear-round/source) the makers' code is in parts/, the pictures and models are already in ../a, and
// the finished files go in the folder above.
const dev = process.argv.includes('--dev'), here = import.meta.dirname, home = existsSync(join(here, 'parts')), final = join(here, 'dist'), dist = join(here, '.dist-new'), out = home ? join(here, 'parts') : join(here, '.parts'), hash = b => createHash('sha256').update(b).digest('hex').slice(0, 8)
// The makers may still be saving files, so work from a copy, and only swap the finished game in when all of it has built.
if (!home) { const from = join(here, '../out'); rmSync(out, { recursive: true, force: true }); if (existsSync(from)) cpSync(from, out, { recursive: true, filter: f => !/node_modules|\/(tests|server)(\/|$)|\.npz$/.test(f.slice(from.length)) }) }
const KIT = { coat: 'horse/coat.js', tack: 'tack/tack.js', move: 'move/move.js', arena: 'arena/arena.js', country: 'country/country.js', sky: 'country/sky.js', sound: 'sound/sound.js', net: 'net/net.js', scores: 'net/scores.js' }
const NEEDS = { tack: ['tack/tack.glb', 'tack/rider.glb'], coat: ['horse/horse.glb'] }, used = {}, find = n => { const real = join(out, KIT[n]), stand = join(here, 'stand', n + '.js'), force = (process.env.STAND || '').split(','), f = existsSync(real) && (NEEDS[n] || []).every(k => existsSync(join(home ? join(here, '../a') : out, k))) && !force.includes(n) ? real : stand; used[n] = f === real ? 'real' : 'stand-in'; return f }
rmSync(dist, { recursive: true, force: true }); mkdirSync(join(dist, 'a'), { recursive: true })
// Pictures, models and sounds. The code asks for them through `file(name)`, which looks their full address up in this list.
const files = {}, SKIP = /viewer|test|NOTES|package|\.(js|mjs|md|html|txt|jsonc|sql|npz|py|sh)$/i
for (const [who, from] of [['horse', 'horse'], ['tack', 'tack'], ['arena', 'arena'], ['country', 'country'], ['sound', 'sound']]) {
  const dir = join(out, from); if (home || !existsSync(dir)) continue
  const walk = (d, at) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { walk(p, at + f + '/'); continue } if (SKIP.test(f)) continue; mkdirSync(join(dist, 'a', who, at), { recursive: true }); cpSync(p, join(dist, 'a', who, at, f)); files[who + '/' + at + f] = statSync(p).size } }
  walk(dir, '')
}
const kit = { name: 'kit', setup(b) {
  b.onResolve({ filter: /^kit\// }, a => ({ path: find(a.path.slice(4)) }))
  b.onResolve({ filter: /game\/src\// }, a => ({ path: join(here, 'src', a.path.split('game/src/')[1]) }))
  b.onResolve({ filter: /^three($|\/)/ }, a => a.pluginData === 'done' ? null : b.resolve(a.path, { kind: a.kind, resolveDir: here, pluginData: 'done' }))
} }
const w = await esbuild.build({ entryPoints: { planner: join(here, 'src/planner.js') }, bundle: true, format: 'iife', target: ['es2022', 'safari16.4', 'chrome110'], minify: !dev, outdir: dist, entryNames: dev ? '[name]' : '[name]-[hash]', metafile: true, legalComments: 'none' })
const planner = Object.keys(w.metafile.outputs)[0].split('/').pop()
const r = await esbuild.build({ entryPoints: { main: join(here, 'src/main.js') }, bundle: true, format: 'esm', splitting: true, target: ['es2022', 'safari16.4', 'chrome110'], minify: !dev, sourcemap: dev ? 'inline' : false, outdir: dist, entryNames: dev ? '[name]' : '[name]-[hash]', chunkNames: dev ? '[name]' : '[name]-[hash]', plugins: [kit], metafile: true, legalComments: 'none', define: { DEV: String(dev), PLANNER: JSON.stringify(planner) }, logLevel: 'warning', nodePaths: [join(here, 'node_modules')] })
const js = Object.entries(r.metafile.outputs).find(([, o]) => o.entryPoint?.endsWith('src/main.js'))[0].split('/').pop()
const css = readFileSync(join(here, 'site/style.css'), 'utf8'), small = dev ? css : (await esbuild.transform(css, { loader: 'css', minify: true })).code
for (const f of readdirSync(join(here, 'site'))) if (!['index.html', 'style.css'].includes(f)) cpSync(join(here, 'site', f), join(dist, f), { recursive: true })
writeFileSync(join(dist, 'index.html'), readFileSync(join(here, 'site/index.html'), 'utf8').replace('/*STYLE*/', () => small).replaceAll('MAIN_JS', js))
if (home) { const up = join(here, '..'); for (const f of readdirSync(up)) if (/^(main|chunk|country|planner)-\w+\.js$/.test(f)) rmSync(join(up, f)); rmSync(join(dist, 'a'), { recursive: true, force: true }); cpSync(dist, up, { recursive: true }); rmSync(dist, { recursive: true, force: true }) }
else { rmSync(final, { recursive: true, force: true }); renameSync(dist, final) }
const size = d => readdirSync(d).reduce((n, f) => { const p = join(d, f); return n + (statSync(p).isDirectory() ? size(p) : statSync(p).size) }, 0)
console.log(Object.entries(used).map(([k, v]) => k + ':' + v).join(' '), '| js', Object.entries(r.metafile.outputs).map(([f, o]) => f.split('/').pop() + ' ' + (o.bytes / 1024 | 0) + 'K').join(', '), '| all', (size(home ? join(here, '..') : final) / 1048576).toFixed(2), 'MB')
