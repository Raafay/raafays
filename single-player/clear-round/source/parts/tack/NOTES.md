# Saddles, bridles and the rider

## What's here
| File | Size | What |
|---|---|---|
| tack.glb | 0.98 MB | everything the horse wears, in three levels of detail, and the picture of leather, stitching, quilting, crochet, cloth, rubber and hair that all of it shares |
| rider.glb | 0.31 MB | the rider in three levels, rounded shoulders for their own view, and a small face picture |
| tack.js | 31 kB | loads them, colours them, moves the reins and stirrups |
| viewer.html | | looks at any of it: `?look=<packed look>` or `?look=saddle:close,leather:tan&view=side`. Views: side front saddle rear boots bridle rider rback face hands reins leg eye down girth seat pommel nose chest ears and more. `&level=0..3`, `&gait=3&t=1.6` (rides it with the real mover), `&air=0.45` (over a fence), `&light=evening` (the game's own sky), `&rider=0` (nobody up), `&sheet=<look>@<view>;<look>@<view>` (many at once) |

## Using it
```js
const kit = await loadTack('tack.glb', 'rider.glb', renderer)
const tack = makeTack(kit, horse.skeleton, look), rider = makeRider(kit, look), reins = makeReins(kit, look)
horseGroup.add(tack.group, rider.group, reins.group)          // all three in the horse's own group
mover.update(dt, s); reins.update(horse.bones, rider.bones, slack)   // slack 0 tight .. 1 long
```
- `setLook(look)` on each changes colours and pieces at once. Nothing is rebuilt.
- `setLevel(0..3)`: 0 everything (about 26,000 triangles of tack and 13,600 of rider, in 9 draws with reins and stirrups), 1 the lighter set (4,000 + 3,800, with its own saddle still), 2 and 3 the far set (850 + 900, always the jumping saddle), one or two draws each.
- `rider.setOwn(true)`: for the player's own rider seen from the saddle. Head, hair, hat, neck, collar, stock and the top of the chest aren't drawn but still cast their shadow.
- **To show a saddle whole**, hide the rider: `rider.group.visible = false`. `reins.update` notices, lays the reins on the horse's neck and lets the stirrups hang. Worth doing in the tack room, where the rider's leg otherwise covers half of what the player is choosing.
- `reins.update` also carries the stirrups with the rider's feet. If the rider comes off, or `reins.group` is hidden, the stirrups hang where they belong by themselves.
- Everything binds to the skeleton passed in, so `applyBuild` keeps it fitting. `reins.update` reads how wide that skeleton is and opens or closes the rider's legs to match.
- To have the hands in the picture from the saddle, put the camera about 0.30 m behind and 0.06 m above `mover.eye` and tip it about 14 degrees down. At the eye itself they're 65 degrees below the view.
- `loadTack(..., { quality: 0 })` uses quarter-size detail pictures for weak phones.

## How it's made (in making/tack)
`build.sh` does the lot in about a minute: it reads out/horse/horse.glb for its bone weights, cuts and fits the tack (`tack_build.py`), makes the rider (`rider_build.py`), and packs both (`pack.mjs`, `plan.json`). **Run it again, then `publish.sh`, whenever horse.glb changes its shape or weights.** `tex.py` draws the shared picture, `face.py` the face. `peek.py` draws quick pictures without a browser.

Each point carries a colour slot, a material (which tile of the picture), contact shading and wear. One material draws everything, and the look only sets a dozen colours. Swatches are taken down a little in `dye()` because cloth in sunlight reads brighter than the same colour on a screen.

## Still weak
- In mid-jump a few spots of the girth, about a centimetre across, fold in by the elbow behind the rider's foot. In trot, canter and gallop the girth stays on top.
- Looking far to one side on a wide screen shows a plain rounded shoulder at the bottom of the picture.
- The jacket's folds are fixed: they bend with the arm but don't change as it moves, and nothing flaps.
- Not tried on a real phone: only software Chrome here.

## Credits
- Rider's body, eyes, brows and skin: MakeHuman base mesh and system assets (Data Collection AB, Joel Palmius, Jonas Hauquier), **CC0**. https://github.com/makehumancommunity/makehuman and http://static.makehumancommunity.org/assets/assetpacks.html . Averaged between the woman and the man and between regions, seated, face picture repainted and evened out.
- Jacket, shirt and tie: "Female Suit 2" by Margaret Toigo (MRT), MakeHuman suits01 pack, **CC0**. Taken in, shortened, cut away in front and settled over the seat.
- Horse the tack is fitted to: "1801005 - Ping Pong" by Arty Lobster, **CC BY 4.0** (https://sketchfab.com/artylobster). None of its surface is in these files except the ear bonnet's sleeves and front, which follow its shape.
- Everything else (saddles, cloth, girth, bridle, martingale, boots, stirrups, hat, long boots, gloves, hair, all textures) was made for this game.
