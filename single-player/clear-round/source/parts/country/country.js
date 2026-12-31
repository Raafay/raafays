// The Yorkshire countryside round the showground.
//   const c = await makeCountry({ renderer, base, quality }); scene.add(c.group)
//   calm: gives back a promise that waits until there is time for a longer job
//   c.ground(x, z)  c.surface(x, z)  c.blocks(x, z, r, out)  c.jumps  c.places   each frame: c.update(dt, time, camera, focus)
import { Group, Mesh, Vector3 } from 'three'
import { N, makeLandGently } from './land.js'
import { bytes, heightTexture, layers } from './shade.js'
import { groundMaterial, makeCover, makeMask, makeSlopes, makeTerrain } from './terrain.js'
import { bridges, buildings, fingerposts, gateways, stoneMaterial, wallMeshes } from './walls.js'
import { farShadows, makeHills } from './far.js'
import { makeWater } from './water.js'
import { makeJumps } from './jumps.js'
import { makeTrees } from './trees.js'
import { makeGrass } from './grass.js'
import { makeStones } from './stones.js'
import { makeLife } from './life.js'

export async function makeCountry({ renderer, base = '', quality = 1, calm = async () => { } }) {
  const rest = () => new Promise(r => setTimeout(r)).then(calm) // lets the page draw a frame between the longer jobs
  if (base && !base.endsWith('/')) base += '/'
  const small = quality < 1, sheet = (name, colour) => layers(base + name + '.webp', colour, renderer, small, rest)
  const pictures = Promise.all([sheet('ground', true), sheet('relief', false), sheet('stone', true), sheet('stone-relief', false)])
  const L = await makeLandGently(rest), group = new Group(); group.name = 'country'

  // what the materials share: maps of the land worked out here, pictures, the time and where the sun is
  const u = value => ({ value }), shared = { time: u(0), sunDir: u(new Vector3(-.42, .36, .83)) }
  shared.landH = u(heightTexture(L)); shared.landMask = u(bytes(makeMask(L), L.M, L.M)); await rest()
  shared.landCover = u(bytes(makeCover(L), N, N)); shared.landSlope = u(bytes(makeSlopes(L), N, N)); await rest()
  const far = farShadows(L), drawn = shared.sunDir.value.clone(); far.draw(drawn); shared.farShadow = u(far.texture); await rest()
  const [ground, relief, stones, stoneRelief] = await pictures; Object.assign(shared, { groundTex: u(ground), reliefTex: u(relief), stoneTex: u(stones), stoneRelief: u(stoneRelief) })

  const stone = stoneMaterial(shared), terrain = makeTerrain(L, shared, quality); await rest()
  const trees = await makeTrees(L, shared, renderer, base, quality); await rest()
  const grass = await makeGrass(shared, renderer, base, quality), jumps = makeJumps(L, stone, trees), water = makeWater(L, shared); trees.finish(); await rest()
  const walls = wallMeshes(L, stone), crossings = bridges(L, stone, walls.copes); await rest()
  const loose = makeStones(L, stone, walls.copes, quality), life = await makeLife(L, shared, base, quality), fells = makeHills(L)
  group.add(terrain, fells, water, trees.group, grass.group, ...walls.meshes, loose.group, crossings, ...buildings(L, stone), gateways(L, stone), fingerposts(L, stone), jumps.mesh, life.group)
  if (jumps.top.size) { const turf = new Mesh(jumps.top.geometry(), groundMaterial(shared, false)); turf.receiveShadow = true; group.add(turf) }

  let sun = null
  return {
    group, land: L, ground: L.ground, surface: L.surface, blocks: L.blocks, places: L.places,
    jumps: L.jumps.map(({ id, kind, x, z, y, heading, h, spread, width }) => ({ id, kind, x, z, y, heading, h, spread, width })),
    update(dt, time, camera, focus) {
      shared.time.value = time
      if (!sun && group.parent) sun = group.parent.getObjectByName('sun') // made by sky.js
      if (sun) shared.sunDir.value.copy(sun.position).sub(sun.target.position).normalize()
      if (drawn.distanceToSquared(shared.sunDir.value) > .001) { drawn.copy(shared.sunDir.value); far.draw(drawn) } // evening turned to day, or back
      const e = camera.matrixWorld.elements
      terrain.pick(camera); trees.update(dt, time, camera); loose.update(e[12], e[14]); life.update(dt, time, camera, focus); grass.update(camera, sun, group.parent?.userData.light)
    },
    dispose() { group.removeFromParent(); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.() }); for (const v of Object.values(shared)) v.value?.dispose?.() }
  }
}
