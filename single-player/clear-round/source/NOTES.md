# Clear Round: how it's put together

The folder above this one is the finished game, as people get it. This folder is what it's made from.

| folder | what's in it |
|---|---|
| src | the game: riding (ride.js), courses (course.js, track.js), scoring (rules.js), looks (look.js), camera (eye.js), fingers (hands.js), screens, the lobby (friends.js), everybody's balloons (balloons.js), and tag and hide and seek (games.js) |
| site | the page and its styling |
| parts | the horse, tack and rider, movement, showground, countryside and sky, sound, and riding with friends and the ranking (net). Each has notes |
| parts/net/server | the Cloudflare Worker `raafays-clear-round`. Its database has the same name |
| tests | a robot that rides, and checks on courses, natural fences and the controls. They run with plain node |
| making.zip | the scripts that made the horse, tack, showground, countryside and sounds, for making them again |

The pictures, models and sounds are in ../a, where the game reads them.

## Changing it
1. `npm install` in this folder, once.
2. Change what you like, then `node build.mjs`. It writes the page and the program into the folder above and leaves ../a alone. `node build.mjs --dev` leaves the program readable and puts `G` on window for testing (`G.high()`, `G.hack()`, `G.skip(seconds)`).
3. `node tests/robot.mjs` shows how far riders with different timing get. Run it after touching ride.js, course.js or rules.js.
4. **If rules.js, course.js, track.js, look.js or anything in parts/net changes, the server has to be put up again too**, before the site. parts/net/NOTES.md says how, and when VERSION in both.js goes up.

Things that must stay as they are once people have scores: the order of the lists in look.js (looks are saved by position), and the letters in rules.js.

## How a score works
One course a week for everybody, from the number of the week. The phone sends the list of what happened at each fence and when. The server adds it up again with the same rules.js and checks that the times were possible on that course.

## Riding with friends
- It has to be simple enough for a four-year-old. Hold a finger down to go, slide it to steer, let go to stop. Anything that needs reading has a picture or a colour as well.
- Nobody should get lost. Everybody has a balloon of their own colour. It floats over them, or waits at the side of the screen you'd have to turn to, and a tap on it puts you beside them. Up to eight others all have one. In a crowd only the nearest few do, and the rest are dots, so that it doesn't get in the way.
- To look round, slide a finger across the top of the screen. There's nothing on the screen for it. The view comes back by itself.
- Whoever comes late starts next to the others, and after a game everybody is put back together by the gate.
- Tag is in the ring with its fences taken away and the gate shut. Hide and seek is anywhere in the showground, and no further.

## Things worth knowing
- Headings: forward is (sin h, 0, cos h), and a bigger heading is further left. A horse's left side is +X.
- The horse stretches or shortens its last strides so that the right moment to tap falls on the beat of the hooves.
- When frames are slow the picture gets less sharp before anything else gives. If that isn't enough, the next visit uses a lighter version. `?q=0`, `1` or `2` forces one.
- What only a person can judge about the sound is listed in parts/sound/NOTES.md.
