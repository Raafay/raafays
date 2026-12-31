# The showground and the fences

`arena.js` is the way in. It pulls in `build.js` (the mesh builder and the one shared material), `fences.js`, `ground.js`, `show.js` and `crowd.js`. The pictures sit beside them.

## The ring
```js
const arena = await makeArena({ renderer, base, quality })
scene.add(arena.group)
arena.update(dt, time, camera, focus)      // every frame
arena.crowd('clap', .6)                    // clap cheer whistle gasp aww, the same names the sound uses, strength 0..1
arena.board({ points, fence, time, name }) // time in seconds, or any words. Also joker: true. board({}) goes back to the ring's own name
arena.print(x, z, heading, strength)       // extra: leaves a hoofprint in the sand. Mover.onStep gives just what it needs
arena.blocks                               // [{ x, z, r }] and [{ x1, z1, x2, z2 }]
arena.gate                                 // { x: 51.2, z: 0, width: 6.2, heading }  the way out, always open
arena.collecting                           // the practice ring: x1 x2 z1 z2, its opening is on the side nearest the track
```
Night is noticed by itself: when the sun drops below strength 1.5 the four floodlights come on (two at quality 0). That changes the number of lights, so the first night frame takes a moment.

## A fence
```js
const kit = await loadFences({ renderer, base, quality })
const f = new Fence(kit); scene.add(f.group)
f.set(spec)            // the course designer's spec. Setting the same spec again just puts the poles back up
f.knock({ side, speed, part, x })   // gives back what fell: 'pole' 'plank' 'gate' 'block' 'water', or null if nothing was left
f.rattle({ part, strength })        // extra: brushed but stayed up. Goes with sound.touch()
f.update(dt)           // costs nothing when nothing is moving
f.parts                // [{ z, h }]
f.half                 // half the distance between the flags. 1.75, but wider for a wide water jump
f.blocks               // circles round the wings, in world metres, if you want horses to bump into them
f.onLand = (kind, strength, x, z) => {}   // each time a piece hits the sand, so the sound can land with it
makeLine(kit, 'S').set({ x, z, heading, width })   // returns a group
```
- `mend()` puts a fence back up without rebuilding it.
- White flag on the rider's left (+x in the fence's own frame), red on the right. One pair for a vertical, two for a spread, three for a triple.
- A liverpool with a spread over 0.3 is an oxer over the tray, otherwise a vertical. A wall's top is in the middle of its thickness, so its plane is 0.2 m on from x, z. A brush's is 0.21.
- The front of an oxer is level with the back, or up to 8 cm lower.

## Things worth knowing
- `arena.practice` is two real fences in the collecting ring. Each has `.spec`, so the riding code can let people jump them.
- `arena.light('evening' | 'day' | 'night')` switches the floodlights at once. Left alone, the arena works it out from the sun within a second.
- `loadFences` and `makeArena` share one copy of the big picture. Call `kit.dispose()` and `arena.dispose()` when finished with them.
- Riders can go anywhere on the grass. The edge has hedges with gaps, and a wide opening at (93.5, 0) for the track out.
- The seats face the evening sun on purpose, and the scoreboard and judges face the stand.
- `horses.bin` is seven horses' worth of one light standing horse (1,766 triangles), for the ones waiting by the lorries. If the file can't be had the show goes on without them.
- Nothing carries a brand or a real name. The rose on the stand and the blue wings is my own drawing of the old white rose badge.

## What it costs (quality 1, looking up the ring with a full course)
About 20 to 55 draws and 85 to 150 thousand triangles, counting the shadow pass. 1.8 MB in the folder, of which the pictures are 1.6 MB. On the graphics chip: about 55 MB, or 15 MB at quality 0. `set` takes one to two milliseconds on this machine.

## Pictures and how they were made
Everything can be made again with the scripts in `/home/claude/work/agents/arena/bake`.
- `show.webp`, `show_n.webp` (atlas.py): paint, timber, birch, flowers, hedge, brick, stone, letters, canvas, signs. One sheet for the fences and all the buildings.
- `sand.webp`, `sand_n.webp`, `grass.webp` (ground.py). `crowd.webp`, `crowd_n.webp` (people.py, pack_crowd.py). `horses.bin` (standing.py). The plants are grown in plants.py.

## Credits
| What | Maker | Link | Licence | What was changed |
|---|---|---|---|---|
| Painted Wood 006 A, Wood 049, Planks 021, Bark 014, Fabric 030, Corrugated Steel 005, Grass 001, Grass 004 | ambientCG (Lennart Demes) | https://ambientcg.com | CC0 | cropped, recoloured, joined into one sheet |
| Playground Sand, Castle Wall Slates | Poly Haven | https://polyhaven.com/a/playground_sand, https://polyhaven.com/a/castle_wall_slates | CC0 | grain and colour used under harrow lines and hoofprints made by calculation; stones cropped |
| MakeHuman base mesh, body shapes, skeleton, clothes, hair and skins | the MakeHuman team | http://www.makehumancommunity.org, https://github.com/makehumancommunity/makehuman | CC0 | sixteen people shaped, dressed, posed and photographed onto cards |
| "1801005 - Ping Pong", the horse sculpt the whole game uses | Arty Lobster | https://sketchfab.com/artylobster | CC BY 4.0 | cut down to 1,766 triangles for the horses waiting about, each given its own coat, headcollar and saddle |
| Cabin (the lettering on boards and signs) | Pablo Impallari | https://github.com/google/fonts/tree/main/ofl/cabin | SIL Open Font Licence 1.1 | drawn into the picture; the font itself is not shipped |

The flowers, box hedge, birch, ferns, long grass, bricks, rose, and every fence, stand, tent and lorry were made from scratch for this game.
