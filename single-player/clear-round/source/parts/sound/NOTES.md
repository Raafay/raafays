# Sound

Everything plays through one class in **sound.js** (39 KB). The sounds are five files: hooves.mp3 312 KB, fence.mp3 217 KB, crowd.mp3 253 KB, horse.mp3 176 KB, places.mp3 297 KB. That's 1.28 MB in all, 230 sounds, about 33 MB once a phone has unpacked them. **listen.html** is a page of buttons for judging by ear. It isn't part of the game, and the game's build leaves it out.

## Using it
The names and order are those in SOUND.md. sound.js and the five files must be copied together: the list of where each sound starts is inside sound.js, with a mark worked out from the files, so a phone never mixes old with new.

Two small things worth changing in the game:
- `hoof(surface, strength, leg, pan, distance, true)` for the player's own horse when it is seen from outside. Without that last `true`, a horse with a distance is taken to be somebody else's, so yours stops breathing and creaking in that view.
- `fall(surface)` when the rider comes off: a soft bump and a rustle. Nothing calls it yet.

Optional:
- `drop(kind, strength, pan, distance)`: one piece meeting the ground, for the fence's own `onLand(kind, strength, x, z)`. If you connect it, call `down(kind, { fall: 0 })` at the knock, so only the knock and rattle play there and each landing comes exactly when the pole lands. As it is, `down(kind)` plays the whole fall by itself and takes 0.44 s to reach the sand (`{ fall: seconds }` changes that).
- `down(kind, { pan })`, `touch(pan)` and `horse(kind, { pan, distance })` take a side.
- A new `place` counts once it has held for 0.7 s, so riding along the edge of the wood doesn't make the birds stutter.

## What was measured
I have no speakers. Every number comes from playing the real sound.js in Chrome into a file and measuring that.

| Test ride | Loudness, LUFS | Highest peak, dBFS | Loudness above 400 Hz, roughly what a phone's own speaker plays |
|---|---|---|---|
| walk on sand | -25.3 | -4.2 | -33.7 |
| trot on sand | -21.8 | -2.5 | -30.0 |
| canter on sand | -18.4 | -1.6 | -26.6 |
| canter on grass | -18.7 | -1.4 | -28.3 |
| gallop on grass | -16.3 | -1.2 | -25.3 |
| a round of five fences, crowd close | -17.8 | -0.8 | -24.9 |
| a hack: field, lane, beck, bridge, wood, gallop, moor | -20.7 | -1.2 | -28.7 |
| twelve horses galloping, eight fences falling, bell, cheering and everything else at once | -11.9 | -0.8 | -18.8 |

Nothing goes past the top of the scale, even in the last one: a soft stop at the end holds every peak below -0.5 dBFS.

How loud each thing is at its loudest 0.4 s, in LUFS, with the crowd close: pole down -15, plank -15, wall -16, water -19 to -18, brushed pole -21, start bell -15, elimination bell -17, gasp -21 (small) and -17 (big), groan -21 and -17, clap -24 and -20, cheer -19 and -16, snort -19, whinny -16, a fence cleared -26, button -30.

Standing still, in LUFS: ring with people -33, fields -34, wood -28, moor -32, beck -28. That is 10 to 15 below the hooves at a canter.

**Hooves beside real ones.** Share of a footfall's energy in each band, in dB, as the game plays it at a canter's strength, against the average of real footfalls I didn't touch:

| | 90 Hz | 125 | 180 | 250 | 355 | 500 | 710 | 1k | 1.4k | 2k | 2.8k | 4k | 5.6k |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| real, sand and dirt (26 footfalls, 3 recordings) | -12 | -9 | -8 | -7 | -11 | -14 | -16 | -15 | -20 | -22 | -25 | -26 | -27 |
| ours on sand | -15 | -8 | -8 | -9 | -10 | -11 | -16 | -14 | -18 | -20 | -22 | -23 | -28 |
| real, field (61 footfalls, 3 recordings) | -10 | -5 | -5 | -9 | -16 | -18 | -25 | -28 | -29 | -29 | -30 | -33 | -33 |
| ours on grass | -11 | -5 | -6 | -9 | -12 | -13 | -17 | -18 | -18 | -24 | -25 | -26 | -28 |

Ours has up to 11 dB more knock from 500 Hz to 4 kHz on grass. Part of that is on purpose: a phone's speaker plays little below 300 Hz, and the step has to come through it. The low thump of a real step on sand is down 8 to 10 dB by 20 ms and 12 to 16 dB by 30 ms; ours is down 8 and 17.

The beats of the canter in my test rides (first hind foot, the pair 135 ms later, the leading front foot 140 ms after that, then 300 ms of nothing) were timed from a real horse, which gave 130, 130 and 290. In the game the timing is the movement code's.

**Clicks.** All 230 sounds come out of the decoder exactly where the list says, to the sample. Each starts and ends at least 42 dB below its own top. The three loops have no step at the join and no jump in tone, and each plays twice at once, out of step and at slightly different speeds, so its pattern doesn't come round. A steady signal sent through the wind, leaves, beck, crowd and main volume controls during the test rides came out with no step in it. Pausing fades out over a twentieth of a second. Bird calls are single calls dealt out at random, and the skylark is seven phrases in a new order each time.

**Speed.** A footfall is heard about 3 ms after the call, plus whatever the phone's own output adds. hoof() costs about 0.1 ms here and update() far less.

**A second opinion.** Two published listening models (AST and CLAP, not shipped) were asked what they heard, with real recordings mixed in. AST scores a sound for "clip-clop, horse, animal" out of 1. Untouched recordings: a canter past the microphone 0.96, a gallop over a field 0.95, a horse turning on sand 0.88, hooves heard from the saddle 0.33, two of trotting on sand 0.25 and 0.08. Ours, over seven renders while I was tuning: canter on sand 0.77 to 0.97, gallop 0.85 to 0.94, trot 0.32 to 0.58, walk 0.17 to 0.58. My first hooves, tidier and more processed, scored under 0.1, which is why they were thrown away. Asked to choose between descriptions, CLAP picks "a horse cantering" for our canter on sand, "horse hooves" for walk and trot on sand, grass and road, "splashing through water" for the beck, "a hand bell ringing" for the bell, "an audience clapping", "a horse snorting" and "a horse whinnying". For falling poles it wavers between "a wooden pole falling and clattering" and "a drum", for walls more often "a drum", and for the groan when a fence comes down, between a groan and a cheer. These models are a rough check, not a pair of ears.

**In a phone-sized page** with real taps: silent until the first tap, running 0.15 s after it; no sound work at all when switched off or asleep, and it comes back; with crowd.mp3 or hooves.mp3 missing, the rest still plays and nothing throws; nonsense arguments do no harm.

## What only a person can judge by ear
- Anything on a real iPhone: the silent switch, a phone call in the middle, headphones going in and out. I could only test Chrome. The Safari parts follow what already works in Eastbound.
- Whether the hooves feel like your own horse from the saddle, above all at walk and trot, and whether the breathing at canter is still welcome after five minutes. One number each in `stride()`: `-13` for breath, `-11, -4` for leather.
- Whether a wall sounds like show blocks rather than drums. It's the weakest of the falls.
- Whether the groan when a pole comes down sounds sorry and not pleased, and whether the crowd sounds like a polite British one. Most of it was recorded indoors and made to sound further off.
- The bridge, and the two finger whistles, which are made by calculation.

## How it was made
Real footfalls were cut one at a time out of recordings of real horses, with their own tails left on. Each step in the game lays two together, one for the hoof and one for the weight, with a little of what the ground does. Each foot keeps to its own recordings, pitch and side, and no recording comes up twice running. Sand has 16 hoof recordings and 20 for the weight, grass and track 20 and 12, road 14, bridge 9, water 8 splashes, heather 8 rustles.
The wind, the ticks, the whistles and the ring of the poles are worked out. Everything else is a real recording.
The scripts are in /home/claude/work/agents/sound: py/ makes the sounds, py/pack.py squeezes them and writes the list into sound.js, test/ renders the rides. The rendered rides are in mix/ there, round.mp3 and hack.mp3 first.

## Credits
98 recordings, all from Freesound by way of the FSD50K set (Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font and Xavier Serra, CC BY 4.0, https://zenodo.org/record/4060432). Each one's licence was read from the set's own list: 51 are CC0 and 47 are CC BY. The CC BY ones must be credited where players can see it. For the CC0 ones it's a courtesy, but two makers ask for it: "Horse walk with shoes" as Sae Ho Oh, and the two Berlin cheers as BerlinGameScene.com.
Licence texts: CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/ and CC BY 3.0 https://creativecommons.org/licenses/by/3.0/

**hooves.mp3**: the feet. Single footfalls cut out, the hiss behind them taken away, their balance nudged, their level evened. In the game two or three are laid together. The person's footsteps in water are played lower and slower, for a heavier animal.

- "Paardengetrappel.001(13).wav" by kupper, https://freesound.org/s/23500/, CC0 1.0
- "20070918.galloping.horse.wav" by dobroide, https://freesound.org/s/41180/, CC BY 3.0
- "footstepswetgrass.WAV" by stomachache, https://freesound.org/s/48248/, CC0 1.0
- "Footsteps-Stairs-Wooden-Hollow-08.wav" by D W, https://freesound.org/s/152785/, CC BY 3.0
- "Running through grass" by Slave2theLight, https://freesound.org/s/157037/, CC BY 3.0
- "Horse Clip Clopping Downhill (stereo)" by swiftoid, https://freesound.org/s/182504/, CC0 1.0
- "Caball galop passa i frena.wav" by Crater RF, https://freesound.org/s/189737/, CC BY 3.0
- "Footsteps_Water_Light_002.wav" by duckduckpony, https://freesound.org/s/204013/, CC BY 3.0
- "Footsteps_Water_Light_001.wav" by duckduckpony, https://freesound.org/s/204014/, CC BY 3.0
- "Footsteps_Water_Light_004.wav" by duckduckpony, https://freesound.org/s/204017/, CC BY 3.0
- "Footsteps_Water_Light_003_9624.wav" by duckduckpony, https://freesound.org/s/204018/, CC BY 3.0
- "Footsteps_Water_Light_005.wav" by duckduckpony, https://freesound.org/s/204032/, CC BY 3.0
- "Footsteps_Water_Light_006.wav" by duckduckpony, https://freesound.org/s/204033/, CC BY 3.0
- "Footsteps_Water_Light_007.wav" by duckduckpony, https://freesound.org/s/204034/, CC BY 3.0
- "Footsteps_Water_Light_008.wav" by duckduckpony, https://freesound.org/s/204035/, CC BY 3.0
- "Cabalgando.wav" by nmarciniegasm, https://freesound.org/s/237309/, CC0 1.0
- "Footsteps_In_Sand 01.wav" by n_audioman, https://freesound.org/s/321841/, CC BY 3.0
- "Footsteps_In_Dirt 02.wav" by n_audioman, https://freesound.org/s/321848/, CC BY 3.0
- "Horse Running By In Dirt 02.WAV" by n_audioman, https://freesound.org/s/321941/, CC BY 3.0
- "Horse_Spinning_In_Dirt 08.WAV" by n_audioman, https://freesound.org/s/321974/, CC BY 3.0
- "Horse_Spinning_In_Dirt 07.wav" by n_audioman, https://freesound.org/s/321975/, CC BY 3.0
- "Horse walk with shoes" by saeho90, https://freesound.org/s/345656/, CC0 1.0
- "Footsteps_6_Dirt_shoe.wav" by monte32, https://freesound.org/s/353799/, CC0 1.0
- "Running in forest/grass.MP3" by SoundsForHim, https://freesound.org/s/395564/, CC0 1.0
- "Footsteps_Dirt_02.wav" by IPaddeh, https://freesound.org/s/422854/, CC0 1.0

**fence.mp3**: poles, planks, blocks, splashes, bell, marimba. Single knocks, clatters and splashes cut out and evened. Most are layered with the worked-out ring of a 3.5 m pole. The bells are only trimmed. The marimba notes are moved up and down to make a scale.

- "20070918.galloping.horse.wav" by dobroide, https://freesound.org/s/41180/, CC BY 3.0
- "Ploppy_1.wav" by digifishmusic, https://freesound.org/s/53684/, CC BY 3.0
- "wood_hit.wav" by j1987, https://freesound.org/s/79391/, CC0 1.0
- "Ringing a Hand Bell.wav" by Tewkesound, https://freesound.org/s/140150/, CC BY 3.0
- "Water splash 6.wav" by Adam_N, https://freesound.org/s/164595/, CC0 1.0
- "Hit on wood - 5" by Aiwha, https://freesound.org/s/190025/, CC BY 3.0
- "Hits on wood" by Aiwha, https://freesound.org/s/190027/, CC BY 3.0
- "Footsteps_In_Sand 01.wav" by n_audioman, https://freesound.org/s/321841/, CC BY 3.0
- "Footsteps_In_Dirt 02.wav" by n_audioman, https://freesound.org/s/321848/, CC BY 3.0
- "Hollow_Thuds_Many.wav" by mickyman5000, https://freesound.org/s/340567/, CC0 1.0
- "Body fall_04.wav" by Adam_N, https://freesound.org/s/346692/, CC0 1.0
- "Clatter wood_04.wav" by Adam_N, https://freesound.org/s/349263/, CC0 1.0
- "Clatter wood_03.wav" by Adam_N, https://freesound.org/s/349264/, CC0 1.0
- "Clatter wood_02.wav" by Adam_N, https://freesound.org/s/349265/, CC0 1.0
- "Clatter wood_01.wav" by Adam_N, https://freesound.org/s/349266/, CC0 1.0
- "Clatter wood_08.wav" by Adam_N, https://freesound.org/s/349267/, CC0 1.0
- "Clatter wood_07.wav" by Adam_N, https://freesound.org/s/349268/, CC0 1.0
- "Clatter wood_06.wav" by Adam_N, https://freesound.org/s/349269/, CC0 1.0
- "Clatter wood_05.wav" by Adam_N, https://freesound.org/s/349270/, CC0 1.0
- "Clatter wood_10.wav" by Adam_N, https://freesound.org/s/349271/, CC0 1.0
- "Clatter wood_09.wav" by Adam_N, https://freesound.org/s/349272/, CC0 1.0
- "Ship Bell Single Ring" by Sojan, https://freesound.org/s/353233/, CC0 1.0
- "Marimba - B5 (Marimba_hit_Outrigger_B4_loud_01.wav)" by Samulis, https://freesound.org/s/373578/, CC0 1.0
- "Marimba - C5 (Marimba_hit_Outrigger_C4_loud_01.wav)" by Samulis, https://freesound.org/s/373580/, CC0 1.0
- "Marimba - E#4 (Marimba_hit_Outrigger_F3_loud_01.wav)" by Samulis, https://freesound.org/s/373583/, CC0 1.0
- "Marimba - F#5 (Marimba_hit_Outrigger_G4_loud_01.wav)" by Samulis, https://freesound.org/s/373586/, CC0 1.0
- "Water splash" by nilbul, https://freesound.org/s/404829/, CC0 1.0
- "Grassy thud" by Coolshows101sound, https://freesound.org/s/412125/, CC BY 3.0

**crowd.mp3**: the people. Trimmed, laid over one another, softened as if heard across a field, two groans slid down in pitch. The murmur is two crowds mixed and joined into a loop.

- "Crowd Talking.wav" by barrigan, https://freesound.org/s/60688/, CC BY 3.0
- "aww.wav" by phmiller42, https://freesound.org/s/124996/, CC0 1.0
- "Audience_Gasping" by unchaz, https://freesound.org/s/150964/, CC BY 3.0
- "People  02.wav" by VKProduktion, https://freesound.org/s/244947/, CC0 1.0
- "BerlinGameScene.com Crowd Cheer 3" by BerlinGameScene, https://freesound.org/s/267247/, CC0 1.0
- "BerlinGameScene.com Crowd Cheer 2" by BerlinGameScene, https://freesound.org/s/267248/, CC0 1.0
- "Crowd gasp.wav" by Adam_N, https://freesound.org/s/324895/, CC0 1.0
- "Group of people - Cheering - Outside - 04.wav" by Sirderf, https://freesound.org/s/332300/, CC BY 3.0
- "Group of people - Screaming Yeaaaah - Outside - 02.wav" by Sirderf, https://freesound.org/s/332316/, CC BY 3.0
- "Gasp 4.wav" by jayfrosting, https://freesound.org/s/333396/, CC0 1.0
- "Gasp 2 with wonder.wav" by jayfrosting, https://freesound.org/s/333398/, CC0 1.0
- "Gasp 5.wav" by jayfrosting, https://freesound.org/s/333402/, CC0 1.0
- "Gasp 1 with surprise.wav" by jayfrosting, https://freesound.org/s/333412/, CC0 1.0
- "Woo 3.wav" by jayfrosting, https://freesound.org/s/333420/, CC0 1.0
- "Crowd cheering at parade" by SoundsAreGr8, https://freesound.org/s/340965/, CC0 1.0
- "Light Applause" by ojosdedurazno, https://freesound.org/s/391326/, CC0 1.0
- "Medium Crowd Clapping 4" by jentlemen, https://freesound.org/s/432327/, CC0 1.0
- "Medium Crowd Clapping 2" by jentlemen, https://freesound.org/s/432329/, CC0 1.0
- "Medium Crowd Clapping 1" by jentlemen, https://freesound.org/s/432330/, CC0 1.0

**horse.mp3**: breath, voice, leather, buckles. Single breaths, snorts, whinnies, creaks and jingles cut out, evened, some with their low rumble turned down.

- "horse snort 2.wav" by ERH, https://freesound.org/s/32043/, CC BY 3.0
- "Effect-LeatherSqueak-003.wav" by D W, https://freesound.org/s/145032/, CC BY 3.0
- "Effect-LeatherSqueak-001.wav" by D W, https://freesound.org/s/145034/, CC BY 3.0
- "Horse_Whinny.wav" by foxen10, https://freesound.org/s/149024/, CC0 1.0
- "Metal_BeltBuckle_Jingle_003.wav" by duckduckpony, https://freesound.org/s/204045/, CC BY 3.0
- "Horse Breathing.wav" by metaepitome, https://freesound.org/s/275388/, CC0 1.0
- "Hevonen hörähtelee / Horse guffaws, a close sound" by YleArkisto, https://freesound.org/s/319330/, CC BY 3.0
- "Horse Breathing CU.wav" by n_audioman, https://freesound.org/s/321849/, CC BY 3.0
- "Horse Nicker 2.wav" by GoodListener, https://freesound.org/s/322449/, CC BY 3.0
- "horse's whinny" by Kubuzz, https://freesound.org/s/347036/, CC0 1.0
- "20170507_horse.snort.wav" by dobroide, https://freesound.org/s/392307/, CC BY 3.0
- "Horse Snort.wav" by black_trillium, https://freesound.org/s/397236/, CC0 1.0
- "Horse Whinny, Close, A.wav" by InspectorJ, https://freesound.org/s/419231/, CC BY 3.0

**places.mp3**: birds, sheep, water, leaves. Single calls cut out with the background taken from behind them. The skylark is cut into seven phrases. Stream and leaves are made level and joined into loops.

- "wren 1.wav" by ERH, https://freesound.org/s/31909/, CC BY 3.0
- "Nice to meet you Chaffinch.WAV" by inchadney, https://freesound.org/s/44526/, CC BY 3.0
- "Lapwing.wav" by juskiddink, https://freesound.org/s/72560/, CC BY 3.0
- "Curlew .wav" by Benboncan, https://freesound.org/s/72892/, CC BY 3.0
- "sheep 1 (C).wav" by confusion_music, https://freesound.org/s/103440/, CC BY 3.0
- "sheep 2 (B).wav" by confusion_music, https://freesound.org/s/103441/, CC BY 3.0
- "sheep 4 (B).wav" by confusion_music, https://freesound.org/s/103443/, CC BY 3.0
- "woodpigeon.wav" by soundbytez, https://freesound.org/s/108776/, CC BY 3.0
- "2012_6_14_1070_skylark.wav" by reinsamba, https://freesound.org/s/159374/, CC BY 3.0
- "Turdus_merula_25.wav" by tinga, https://freesound.org/s/189540/, CC0 1.0
- "Turdus_merula_31.wav" by tinga, https://freesound.org/s/189551/, CC0 1.0
- "Bird Whistling, A.wav" by InspectorJ, https://freesound.org/s/339326/, CC BY 3.0
- "Tree in the wind" by martin12ha, https://freesound.org/s/361120/, CC BY 3.0
- "Bubble, murmur of small stream in Sweden, Spring (01)" by dankri2, https://freesound.org/s/394304/, CC0 1.0
- "Sheep Baa" by emilyws, https://freesound.org/s/414541/, CC0 1.0
- "hors bristling - crow calling 170917_1223.wav" by klankbeeld, https://freesound.org/s/417386/, CC BY 3.0
