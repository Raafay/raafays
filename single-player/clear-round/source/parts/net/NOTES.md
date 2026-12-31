# Riding with friends, the ranking and the server

Everything runs on Cloudflare's own runtime (workerd) on this machine. Nothing has been deployed, and nothing here ever calls the live server.

| file | what it is |
|---|---|
| net.js | rooms, the phone's side |
| scores.js | the ranking and names, the phone's side |
| both.js | what the phone and the server share: codes, calls, names, the week, what is possible on a course, how a horse is packed small |
| server/worker.js | the front door and the Durable Object `Ride` |
| server/room.js | the rules of a ride, with nothing of Cloudflare's in them |
| server/ranking.js, server/words.js | the ranking, and the rude words (scrambled) |
| server/schema.sql, server/wrangler.jsonc | the database and the settings |
| server/bundle.mjs, server/metadata.json | the whole Worker in one file, and its settings, for sending through Cloudflare's API. `node server/build.mjs` makes it again from game/src |
| server/local.mjs | runs the real server on this machine |
| tests/ | see below |

The imports point at `../../game/src` (rules, look, course, track). If the files move, change the paths at the top of each one.

## Put it online
It is one new Worker, `raafays-clear-round`, in the same Cloudflare account as raafays-scores. Put the server up before the game. What it needs:

| binding | what | value |
|---|---|---|
| RIDE | Durable Object, class `Ride`, with SQLite storage | made by the first deploy (migration `v1`) |
| DB | D1 database `raafays-clear-round` | made first, then filled from server/schema.sql |
| LIMIT | rate limit | 150 a minute, namespace 620027 |
| VERSION | version metadata | nothing to fill in |
| SECRET | secret | 64 random letters and numbers, such as `openssl rand -hex 32` gives. Without it the server refuses to work. Never change it, or the codes for moving a horse stop working |
| RUDE | secret, can be left out | more names to refuse, with spaces between and = in front of whole words only. The same list as raafays-scores will do |

**Either with wrangler**, from the server folder:

    npx wrangler d1 create raafays-clear-round            # put the id it prints into wrangler.jsonc
    npx wrangler d1 execute raafays-clear-round --remote --file schema.sql
    npx wrangler deploy
    openssl rand -hex 32 | npx wrangler secret put SECRET
    npx wrangler secret put RUDE
Afterwards, whenever the rules, the courses or anything here changes: `npx wrangler deploy --keep-vars`

**Or with Cloudflare's API** and the one-file Worker. `A` is https://api.cloudflare.com/client/v4/accounts/<account id>:
1. `POST A/d1/database` with `{"name":"raafays-clear-round","primary_location_hint":"weur"}`. The answer's `result.uuid` is the database's id. Put it in server/metadata.json.
2. `POST A/d1/database/<database id>/query` with `{"sql":"<the whole of server/schema.sql>"}`.
3. `PUT A/workers/scripts/raafays-clear-round` as a form with two parts: `metadata` (server/metadata.json, type application/json) and `bundle.mjs` (server/bundle.mjs, file name bundle.mjs, type application/javascript+module). With curl:
   `curl -X PUT A/workers/scripts/raafays-clear-round -H "Authorization: Bearer $TOKEN" -F 'metadata=@metadata.json;type=application/json' -F 'bundle.mjs=@bundle.mjs;filename=bundle.mjs;type=application/javascript+module'`
4. `PUT A/workers/scripts/raafays-clear-round/secrets` with `{"name":"SECRET","text":"<64 random letters>","type":"secret_text"}`, and again for RUDE if there is one.
5. `POST A/workers/scripts/raafays-clear-round/subdomain` with `{"enabled":true}`, which gives it its workers.dev address.
Afterwards, run `node server/build.mjs` to make the bundle again from game/src, take the `migrations` line out of metadata.json, and do step 3 again. `keep_bindings` keeps the secrets.

To see that it's alive: `curl -d '{"kind":"casual"}' -H 'Origin: https://raafays.com' https://raafays-clear-round.hasamzcars.workers.dev/ride` gives a code.
It only answers raafays.com, www.raafays.com, raafays.co.uk and raafays.vercel.app. `LOCAL`, which lets localhost in, is only ever set by local.mjs.
Rides that are going on during a deploy are cut off for a moment and carry on by themselves.
If course.js or rules.js changes once people are playing, add one to VERSION in both.js as well. Then a phone that still has the old courses is told to refresh before it can ride with others.

## Try it here
    node /home/claude/work/out/net/server/local.mjs 8370
Open http://127.0.0.1:8370 in two windows for a plain page to try rides on (`/?robot=1` rides by itself, `/?ride=CODE` joins). Two tabs are two riders.
Point the game at it with `globalThis.CLEAR_ROUND_SERVER = 'http://127.0.0.1:8370'` before anything else, or open the game on this machine with `?server=http://127.0.0.1:8370`.

## Rooms
    const code = await make({ kind: 'casual' | 'show', rounds: 1 | 3 | 'last' })      // throws an Error with .say
    const room = join(code, { name, look })                                             // comes back at once, and the riders arrive a moment later
    room.ground = (x, z) => height                                                      // once. Every horse then stands on it, and s.ground is filled in
    every frame: room.send(horse.s), and room.sample(id) for each of the others         // always call send. It decides when to send
    room.fence(...card.log.at(-1))                                                      // what happened, how long since the last thing, and seconds over
- `room.riders`: a Map, number -> { id, name, look, points, fence, ms, round, out, ready, here, in, lane }, with me in it (`room.me`, `room.self`). `in` false is watching, `here` false is a phone that has dropped.
- `room.host`, `room.hosting`, `room.phase` ('joining', 'gather', 'countdown', 'round', 'over', 'closed'), `room.table()` (live, best first), `room.link`, `room.code`, `room.ping`, `room.card` (my card, for a page loaded again in the middle of a round).
- Host: `room.set({ kind, rounds, open })` (open false shuts the gate behind whoever is in), `room.start()`, `room.again()`, `room.remove(id)`. Anyone: `room.say(n)` from CALLS, `room.change({ look, name })`, `room.leave()`.
- `room.on(event, fn)`: **riders** (the Map), **settings** { kind, rounds, open, host, hosting }, **countdown** and **round** { round, rounds, seed, at, left, in, lane, lanes }, **fence** { id, name, what, points, fence, change, ms, out, me }, **result** { round, rows, more }, **over** { rows }, **say** { id, name, n, text, me }, **lag** { away, ms }, **no** (a sentence to show), **closed** { why, say } with why one of gone, full, shut, old, moved, lost, busy, left.
- The server's word is final: if `fence` says `me` and `out`, stop the round.
- `at` is the same moment on every phone, by that phone's performance.now().

How true the others are: about 160 ms behind on an ordinary line, half the time within a centimetre of where they really went and 99% within 5, heading within 2 degrees, stride within 3%. On a line that sticks for most of a second now and then, 200 to 500 ms behind and 99% within half a metre. A jump always plays once, from the ground to the ground.

How it behaves: a dropped phone has a minute to come back as the same rider, and does it by itself. Fences jumped meanwhile are sent when it is back. After a minute it comes back as somebody new. The ride belongs to whoever made it: if they are away for 12 seconds the longest-standing rider looks after it, and it is theirs again when they return, which matters because making a ride means leaving the page to send the link. Somebody who arrives in the first 7 seconds of a countdown is in, later ones watch. A rider who does nothing for 55 seconds is out of time, and no round lasts much longer than twice the time allowed. An empty ride is kept for three hours for a friend who opens the link late, then deletes itself.

## The ranking
    const run = begin(thisWeek())     // at the start line. run.rows: this week's scores to beat, highest first
    const r = await finish(run, card) // { points, place, of, best, better, rows, week: { the same for this week } }
Errors have `say` and `about`: 'name' (claim one, then call finish again with the same two), 'course' (not this week's), or `offline: true` (kept, and goes by itself later: `news.sent(result)`).
- A score needs a ticket from the server at least as old as the ride. The phone keeps two ready, so a ride can begin with no signal. If it has none at all, it gets one when the signal is back and hands the ride in once enough time has gone by. So the only honest scores that stay on the phone are on another week's course, more than nine days late, or never given a name.
- **Call finish() even when the horse has no name.** It keeps the ride, says about: 'name', and the ride goes on the ranking as soon as the horse is named, even another day. If finish() is never called, a player who closes the page without naming the horse loses the score.
- `claim(name, look)` names the horse being ridden, or renames it. `bring(name, code)`, `code(name)`, `giveUp(name)`, `rename(from, to)`, `refresh()`, `saveLook(horse)`, `table('week' | 'all')`, `nextWeek()` (a Date), `waiting()`.
- The week's seed is the number of weeks since 5 January 1970, by British time, put right by the server if the phone's clock is wrong. A ride begun before midnight on Sunday goes on the week it was ridden in.
- A ride can have 50 rounds at most, and the game ends it there. More are refused.

What the server checks: the ticket is its own, for this phone, used once, and at least as old as the ride. The list follows the rules. No part of the course was covered faster than 9 m/s in a straight line, no round quicker than its length allows, no gap over 45 seconds. Points and time penalties are added up again. 160 robot rides over 8 weeks' courses: none refused, and the closest took half as long again as the least it could.
Every score keeps its ride, fence by fence. To look into one, and take it off:

    npx wrangler d1 execute raafays-clear-round --remote --command "SELECT h.name, s.points, s.ms, s.log FROM scores s JOIN horses h ON h.id = s.horse WHERE s.board = 0 ORDER BY -s.points LIMIT 20"
    npx wrangler d1 execute raafays-clear-round --remote --command "DELETE FROM scores WHERE horse = (SELECT id FROM horses WHERE name = 'Its Name')"
    npx wrangler d1 execute raafays-clear-round --remote --command "UPDATE boards SET n = (SELECT COUNT(*) FROM scores WHERE board = boards.board)"
A log that starts with * was possible, but not on the course the server laid out. That should never happen. It is there so that a phone whose sums came out differently never loses a score.
It can't stop somebody who writes a program that rides believably and waits as long as a real ride takes. Nothing on a phone can. The list of rides is how you would spot them.

## Laying out courses: the 10 millisecond limit
course() takes 35 to 300 ms here (typically 70), and a plain Worker request on the free plan is given 10 ms. So **the front door never lays out a course**. The Durable Object does (it is given 30 seconds for each message), and all that is kept is how quick each part could be: a few numbers a round, in the D1 table `pars`, worked out once a week for each round anybody reaches, and again after every deploy. Checking a 12-round ride against them takes under 1 ms. In a ride with friends the same Durable Object lays the course out just after the countdown has been told to everyone.
The courses came out the same in Chrome's engine and in Safari's (JavaScriptCore, by way of Bun) for the next 30 weeks, rounds 1 to 3, and the next 10, rounds 1 to 12. That is with course.js as it was at 15:20 on 31 December. If it changes, it is worth checking again.

## What it costs
Cloudflare gives away 100,000 Durable Object requests a day, where 20 messages from phones count as one and messages to phones are free, and 13,000 GB-s. Measured with pretend riders steering, changing pace, resting and jumping on the real Worker:

| riders | doing | messages a second from each phone | requests an hour | of the day's 100,000 | hours a day | down to each phone |
|---|---|---|---|---|---|---|
| 2 | riding out | 2.7 | 970 | 1.0% | 103 | 0.1 kB/s |
| 2 | a show | 3.2 | 1,150 | 1.2% | 87 | 0.1 kB/s |
| 10 | riding out | 2.6 | 4,590 | 4.6% | 22 | 0.7 kB/s |
| 10 | a show | 3.0 | 5,340 | 5.3% | 19 | 0.9 kB/s |
| 40 | riding out | 2.2 | 16,100 | 16% | 6 | 2.6 kB/s |
| 40 | a show | 3.0 | 21,300 | 21% | 5 | 3.6 kB/s |

The object was busy for 0.3% (2 riders) to 5.3% (40) of the time, which is 1.4 to 24 GB-s an hour of the day's 13,000. Thumbs are jerkier than robots: if every phone sent as often as it is ever allowed to, 2 riders would use 3.6% of a day in an hour, 10 riders 11% and 40 riders 30%.

- A phone only sends when the others' picture of its horse would be wrong by more than about 9 cm or 3 degrees, at most ten times a second (four with 40 riders). Standing still sends nothing.
- The object sleeps between messages: sockets that hibernate, one alarm, and no timers while people ride. Cloudflare says that time isn't counted. If it were, an open ride would come to 460 GB-s an hour, so 28 ride-hours a day in all.
- The rides count their own messages. Past half of the day's allowance everybody sends a little less often, and past 85% no new rides begin ("That's all the riding with friends for today"), so raafays.com/social-games, which shares the allowance, keeps going. The ranking isn't affected.
- Storage: about 1 row written for each fence jumped in a show. In the database, 1 to 8 for each score handed in. The free plan has 100,000 a day of each kind.

## Private and safe
- No accounts, no typing, no addresses kept. A phone's network address is only used, scrambled with the date, to slow down somebody who keeps trying.
- A name can have letters, numbers, spaces, apostrophes and hyphens, and four numbers at most, so no phone numbers, links or emails. Rude ones are refused on the ranking, and in a ride become "Rider 3".
- Cloudflare's request log is off in wrangler.jsonc. Only faults are written down.
- A ride can only be found by its code, one of four million. An address that tries 300 codes in a day that aren't there is told every code is wrong.
- The host can shut the gate or show somebody out. One address can take 30 of the 40 places at most, so nobody can fill a ride alone and a whole class still fits.
- Phones never connect to each other, so nobody can find out anybody else's address.

## Tests
    node --test tests/room.test.mjs       19, a second: a whole ride's rules with a pretend clock, cheats, 30,000 rubbish messages, sleeping and waking
    node --test tests/smooth.test.mjs     6, a second: how true a friend's horse is drawn on good lines and bad
    node --test tests/ranking.test.mjs    16, ten seconds: the real Worker and a real database
    node --test tests/live.test.mjs       13, three minutes: the phone's own code over a pretend mobile network that is slow, jerky or gone
    node tests/traffic.mjs 30 2,10,40     the table above
    tools/heavy node tests/two-phones.mjs http://127.0.0.1:8370 <folder>     two real browsers and a whole show
    tools/heavy node tests/sleep.mjs http://127.0.0.1:8370                    three, where the host's phone goes to sleep in the middle and another loses its signal
    node tests/chaos.mjs 90 1 1           a dozen riders who keep dropping, leaving, sleeping and coming back. At the end every phone has to show the same
They need `npm i miniflare esbuild ws`, or use the ones in /home/claude/work/agents/net.

## Credits
- "List of Dirty, Naughty, Obscene, and Otherwise Bad Words" by LDNOOBW and contributors, https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words, CC BY 4.0. Changed: single English words only, sorted against a dictionary, some left out, some added, and scrambled. On the server only.
- For testing only, not shipped: Miniflare and workerd (Cloudflare, MIT and Apache 2.0), esbuild (MIT), ws (MIT).
