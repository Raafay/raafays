# The horse

## Files
- **horse.glb** (1.3 MB, meshopt: load it with MeshoptDecoder, as coat.js does). Every mesh is skinned to the 45 bones of skeleton.json, in that order. A bone and a mesh are both called `body`, so three's GLTFLoader renames one of them; the real name is always in `object.userData.name`.
- **coat.js**: `loadHorse(url, renderer, { quality })`, `makeHorse(kit, look, { quality })`, `boneScales(build)`, `applyBuild(skeleton, build)`. It imports `./look.js`, so put it beside the real one (the look.js here only points at yours).
- **viewer.html**: `?view=quarter&coat=grey&mane=long&pose=jump&build=cob&light=day` and so on; the full list is at the top of the file. It uses out/country/sky.js, so the light is the game's own.
- The scripts that made it are in agents/horse. `chain.sh shape` runs all of them in order.

## Using it
- One `loadHorse`, then one `makeHorse` per rider: geometry and pictures are shared. `setLook(look)` only changes numbers and which meshes show. Markings and patches vary with `look.seed` (any number). Without one they are worked out from the rest of the look, so everybody sees the same horse.
- `loadHorse(url, renderer, { quality: 0 })` halves the normal map and hair picture, a quarter of the memory. Worth passing on.
- `setLevel(0..3)`: 0 everything, 1 lighter body, 2 lighter body and one light mane, 3 the 2,000 triangle body with painted eyes.
- Bind tack to `horse.skeleton`. Builds live in that skeleton's boneInverses, so tack gets fatter and thinner with the horse. The back itself never moves, so saddle and rider sit the same on every build.
- With `look.bonnet` other than 'none' the forelock is hidden, as it would be under a real one.
- Hair follows the skin under it, so it can't sink into the neck, whatever the neck does. The free ends hand over from neck1..4 to mane1..4: a few degrees on each is plenty, and turning them inwards (about +Z) presses the hair into the neck.
- `renderer.compile(scene, camera)` also readies the horn, so the first unicorn doesn't stutter.

## Sizes
| | triangles |
|---|---|
| body, body1, body2 | 19,806 / 7,000 / 2,016 |
| mane natural, long, plaited, hogged, light | 6,048 / 8,008 / 3,944 / 708 / 512 |
| tail, light tail, forelock | 4,556 / 420 / 906 |
| eyes, lashes and whiskers, horn | 884 / 612 / 1,792 |

One horse up close is 5 draws (6 as a unicorn, plus shadows); far away 3. Pictures: normal map 2048, masks 1024, hair 1024, about 32 MB on the graphics chip at quality 1 and 2, 13 MB at 0. The noise and coat-grain pictures are made in the browser.

## How it's made
- The body is the sculpt cut to its left half, evened along the crest, opened at the eyelids and mirrored. Detail is baked in exactly the frame three.js works out for itself, so there are no seams, and the material needs `normalScale (1, -1)`.
- Coats are painted in the shader from where each point stands on the resting horse. Painted swatches in look.js are lighter than real coats, so `deep()` takes dark ones down before use.
- Every lock of hair is laid over the horse by gravity in hair.py. Edges use alpha to coverage, with blending set so the canvas's own alpha stays 1. **Anything else that uses alphaToCoverage needs the same four lines**, or the web page behind the canvas shows through as pale dots.
- Whiskers and lashes are left untrimmed on purpose: the sport no longer allows trimming them.

## What's weak
- Judged only on this machine's software 3D. Speed and heat on a real phone are not known.
- Plaits are neat knots rather than woven hair when seen from a foot away.
- With the head thrown very high, under 2 in 100 points of the lowest mane locks go under the skin.
- `arab` has a finer head, neck and legs, but not the dished face, and the neck isn't set on higher: that needs different bones.

## Credit
| What | Maker | Link | Licence | Changed |
|---|---|---|---|---|
| 1801005 - Ping Pong (sculpt of a polo pony) | Arty Lobster | https://sketchfab.com/artylobster | CC BY 4.0 | hair taken off and remade, crest and dock mended, mirrored, reduced, rebaked, recoloured, rigged |

Hair, eyes, horn, coats, masks and noise are our own. The code uses three.js and meshoptimizer (both MIT).
