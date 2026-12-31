# Countryside and light

Open viewer.html to ride about (arrow keys or drag, buttons for the good places, `?q=0|1|2`, `?m=day|night`).

## sky.js
```js
import { makeSky } from './sky.js'
const sky = await makeSky({ renderer, scene, base: '/out/country/', quality })
sky.follow(horse.x, horse.z)      // each frame, optional third value: height of the ground there
sky.update(dt, camera)            // each frame, before renderer.render
await sky.set('evening')          // or 'day', 'night'
```
- **Where the sun is**: low in the evening (21 degrees), from the +Z side and a little behind the gate end: the direction to it is about (-0.42, 0.36, 0.83). Shadows fall towards -Z and +X. Riding out of the gate the sun is over the right shoulder.
- It sets tone mapping (AgX with a little extra contrast and colour), exposure and shadow type. Please don't set them anywhere else.
- Shadows: one 2048 px map (quality 1) that follows the player, 68 m wide, reaching further ahead than behind, fading out at its edge. Anything put on layer 1 throws a shadow without being drawn (`mesh.layers.set(1)`), handy for a simple stand-in for something detailed.
- Haze is added before tone mapping, warm towards the sun and blue-grey away from it. `scene.fog` is only the switch. Every ordinary material gets it. Give `fog: false` to anything that should skip it.
- Cloud shadows drift over the land. None fall within 130 m of the middle of the ring.
- Night gives moonlight only; the ring needs its own lamps. Dim things lose their colour by moonlight, floodlit ones keep it.
- **Camera**: far 2600 is enough. The furthest fells are folded in to fit, and keep their size and haze.

## country.js
```js
import { makeCountry } from './country.js'
const c = await makeCountry({ renderer, base: '/out/country/', quality }); scene.add(c.group)
c.update(dt, time, camera, { x, z })     // each frame, after the camera has moved. The last thing is the player: sheep run from it
c.ground(x, z)   c.surface(x, z)   c.blocks(x, z, r, out)   c.jumps   c.places
```
- It works in short steps with pauses, so the ring can already be on screen while it loads. Call `await renderer.compileAsync(scene, camera)` once afterwards so the first look over the wall doesn't stutter.
- `ground` takes about 0.05 microseconds and `blocks` about 0.4 on this machine. `ground` is exactly 0 for |x| < 100, |z| < 80 and includes the bridges and banks you ride over.
- **Jumps**: 38, each `{ id, kind, x, z, y, heading, h, spread, width }`. `x, z` is the middle of the fence, `y` the ground there. Kinds: log, rails, wall, hedge, ditch, bank. All can be jumped both ways and have 8 m of short grass before and after. A `bank` is a raised step: `ground` goes up by `h` for `spread` metres and down again. A `ditch` is a dip `spread` wide (`h` is how high to hop). `blocks` leaves a gap exactly where each one stands, so **the riding code decides whether a horse stops, jumps or steps over**.
- `blocks` covers walls, hedges, trunks, big rocks, bales, buildings, posts, bridge sides, the deep river and the edge of the ride, which is always a wall, the river or thick wood.
- `surface`: the long gallop and the riverside way are ridden grass, so they answer 'grass'.
- My ground leaves room for the showground: inside |x| < 94, |z| < 74 it sits 30 cm lower. The wall round the showground is mine, at |x| = 104 and |z| = 84, with an opening 6.8 m wide at (104, 0).
- `c.land` has the rest: tracks, lane, beck, wood outline (`WOOD` in land.js), trees. For sound: the wood is about (400..630, 35..225), the moor is where `surface` says heather, the beck passes (318, 36) and (168, 214).

## Cost, measured by riding every track both ways (174 views, shadows included)
| quality | drawing calls, most / usual | triangles, most / usual | my update code a frame |
|---|---|---|---|
| 0 | 58 / 41 | 207,000 / 136,000 | 0.09 ms |
| 1 | 62 / 46 | 346,000 / 190,000 | 0.12 ms |
| 2 | 64 / 50 | 544,000 / 275,000 | 0.38 ms |

The heaviest spot is the middle of the wood. Times are from this machine's processor, not a phone. Nobody has seen it on a real phone yet.

## Files
country.js (joins it up), land.js (the map and every question about it, no three.js in it), terrain.js, grass.js, trees.js, walls.js, stones.js, jumps.js, water.js, life.js, far.js, build.js, shade.js, sky.js, the pictures (.webp), trees.bin, sheep.json. The scripts that made the pictures are in /home/claude/work/agents/country/.

## Credits
| What | Maker | Link | Licence | Changed |
|---|---|---|---|---|
| Sky "Kloppenheim 06 (Pure Sky)" | Greg Zaal, Jarod Guest | https://polyhaven.com/a/kloppenheim_06_puresky | CC0 | cut to the part above the horizon, turned, recoloured a little, made small |
| Sky "Sunflowers (Pure Sky)" | Sergej Majboroda, Jarod Guest | https://polyhaven.com/a/sunflowers_puresky | CC0 | the same; also darkened to make the night sky |
| Drystone wall "Broken Wall" | Rob Tuytel | https://polyhaven.com/a/broken_wall | CC0 | recoloured, made small |
| Barn stone "Castle Wall Varriation" | Rob Tuytel | https://polyhaven.com/a/castle_wall_varriation | CC0 | recoloured, made small |
| Roof slates "Grey Roof Tiles 02" | Rob Tuytel | https://polyhaven.com/a/grey_roof_tiles_02 | CC0 | recoloured, made small |
| Timber "Rough Wood" | Rob Tuytel | https://polyhaven.com/a/rough_wood | CC0 | recoloured, made small |
| Bark "Bark Brown 02" | Rob Tuytel | https://polyhaven.com/a/bark_brown_02 | CC0 | recoloured, made small |
| Rough grass "Leafy Grass" | Charlotte Baglioni | https://polyhaven.com/a/leafy_grass | CC0 | recoloured, made small |
| Woodland floor "Brown Mud Leaves 01" | Rob Tuytel | https://polyhaven.com/a/brown_mud_leaves_01 | CC0 | recoloured, made small |
| Pasture "Grass004", track "Ground108", lane "Asphalt031", moor "Ground068", stream bed "Gravel022" | Lennart Demes (ambientCG) | https://ambientcg.com | CC0 | recoloured, made small |
| Oak, ash and spruce leaf sprigs | Daniel Greenheck, EZ-Tree | https://github.com/dgreenheck/ez-tree | MIT | many sprigs laid together into leaf clumps |

Everything else is my own work, made by the scripts in /home/claude/work/agents/country/: the shape of the land, the trees (grow.py), the ground plants (makeplants.py), the sheep (makesheep.py), walls, buildings, bridges, fences, birds, water and shaders.
The MIT licence asks for its notice to travel with the leaf pictures: "Copyright (c) 2024 Daniel Greenheck", full text at the link above.
