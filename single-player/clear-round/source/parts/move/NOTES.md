# Movement

`move.js` has no imports. `new Mover(bones, riderBones, { size })`, then `update(dt, s)` every frame with the riding code's own `s`. It turns bones and moves the two root bones (`body`, `r_hips`), nothing else. `stride(speed, gait)` gives the length of a stride.

## How it works
- **Feet.** Each leg has its own clock. While a foot is down its hoof is held to one spot in the world and the leg is solved from there, so it can't slide whatever the speed, turn or slope. In the air the leg swings from how it left the ground to how it will land, folding as measured. When the gait, the lead or the timing changes, the clocks drift to their new places over a stride or two instead of jumping.
- **Phase.** At a canter, 0 is the first hind foot landing (LH on the off lead), .24 the diagonal pair, .49 the leading foreleg, .84 the last foot off. `s.length` is used when it's there.
- **Jump.** `near` under half a second gathers the horse, under a quarter lifts the forehand and brings the hind legs together. The push lasts to about .07 s into `air`. At take-off it works out from `air.h`, `air.spread` and `air.far` how tightly each pair must fold to pass just over the poles, or how low the lazy pair must hang to hit them. Without those it works them out from `rise`, `dur` and speed. `s.rise` and `s.scope` at the tap are used if there.
- **Landing.** Trailing foreleg at `dur`, leading one about .07 s later, hind pair as phase comes round to 0.
- **`near` means it is going to jump.** The forehand really does come up for it, so only give it when the horse is on line for the fence, not when it is passing beside one. It is ignored while `refuse` is above 0.
- **Refusal.** The hind legs step under, the quarters sit down and the forelegs brace while the speed runs off, then it stands. If the forelegs were already up for the jump they come down from there. In this one case feet that are down do slide, with the horse.
- **Moved elsewhere** (a new course, another go): a jump of more than a metre or so in one frame starts it afresh.
- `onStep` is called in world metres as each hoof lands. `seat` follows the saddle. `eye` is steadied: the bounce of a stride is smoothed out, the height of a jump isn't. After a fall `eye` comes gently down to the sitting rider.
- Other riders' horses can use the same class with what net.js gives them.

## Files
`viewer.html` shows it on the finished horse: `?do=jump&h=1.4&view=quarter&slow=0.25` and so on, listed at its top. It is for us, not for the game.
My own tools are in agents/move, and none of them needs a browser. `node test.mjs [frames a second] [part of a name]` is the self-test. `node sheet.mjs canter out.png` draws contact sheets with the finished horse, rider and tack (`node plain.mjs in.glb out.json` takes in new ones first). `clear.mjs`: how far each leg clears the poles. `size.mjs`: smaller and bigger horses. `bare.mjs`: the thin facts other riders' horses arrive with, and long uneven frames. `pops.mjs`: anything that still jumps at 480 frames a second. `trace.mjs`: one leg, frame by frame. `near.mjs`: how close hooves come to each other. `ears.mjs`, `past.mjs`, `lift.mjs`, `eye.mjs`, `tail.mjs`, `stretch.mjs`, and `node --expose-gc perf.mjs` for speed and garbage.

## What the self-test says (60 frames a second)
Biggest turn of any horse bone in one frame: walk 9 degrees, trot 16, canter 17, gallop 25, changes of gait 26, changes of lead 23, jumps 23 to 26, refusals 20 to 26, a fall 22, and 34 when it is asked a whole stride too early. Those are fetlocks and hocks at their quickest, not jumps in the movement. Planted hooves slide 0.0 cm on the flat, up to 1 cm on hills, and the toe rolls up to 5 cm as a foot pushes off or lands over a fence. One update takes about 0.05 ms.

## Still weak
- On hills at a gallop a hoof can still sink 2 cm for a moment as it lands. Elsewhere it's about 1 cm or less.
- At a trot the hind hoof comes within 8 cm (middle to middle) of the forefoot it follows, so in slow motion they can just touch. Everywhere else hooves stay 9 cm or more apart (`near.mjs`).
- Lateral work (going sideways) isn't there. The riding code never asks for it.
- Canter and gallop angles are worked out from published figures and the trot, not measured from one real horse.

## Credits
- Walk and trot limb movement, and part of the gallop, measured from Amitesh Nandan's "Horse Walk", "Horse Trot" and "Horse Run Cycle On Place" (https://sketchfab.com/creatureanimator), CC BY 4.0. Only angles and timings were measured. None of the meshes are used.
- Published figures used for timing and size (facts only, nothing copied): "Timing of Vertical Head, Withers and Pelvis Movements Relative to the Footfalls in Different Equine Gaits and Breeds", doi 10.3390/ani12213053; "Timing of head movements is consistent with energy minimization in walking ungulates", doi 10.1098/rspb.2016.1908; "Biomechanics of Horse Jumping", https://ojs.ub.uni-konstanz.de/cpa/article/view/1606 (over a 1.6 m oxer the back tilts up .6 rad in .32 s, then down 1.2 rad in .75 s); Powers 2005, doi 10.1080/14763140508522860 (take-off at a puissance wall); Bobbert and Santamaria 2005 on what the fore and hind limbs do in the push-off, Journal of Experimental Biology 208, 249; "Stride characteristics of horses competing in Grand Prix jumping", PubMed 6732020; "Jumping characteristics of naive foals", doi 10.1111/j.2042-3306.2002.tb05437.x (order and length of the footfalls).
