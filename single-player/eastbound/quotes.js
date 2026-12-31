// What the road says after a crash: one line on the screen, and one thing to do about it on a real road.
// Every quote is traced to where it was first printed. The list, with links, is in SOURCES.md.
//
//   QUOTES           { id, about, text, by, act }   about is time, haste, speed, others, home, chance, fear or regret
//   FACTS            { id, text, source, act }      true for Great Britain, with the year in the words
//   atSpeed(mph)     two or three lines worked out from how fast the rider was going: { id, text, source, act }
//   pick(seen, mph)  what to show next: { id, kind, text, by, act }   kind is quote, fact or speed
//   HELP             who to ring after a real crash
//
// Keep a list of the ids shown on this phone, oldest first, and add each new one to the end. Hand it to pick every time.
// Poems keep their line breaks as \n. Give each line its own block with a hanging indent (padding-left 1.1em, text-indent -1.1em),
// or on a phone the wrapped ends look like new lines. Anything over 90 characters reads better about a sixth smaller.

export const QUOTES = [
  // ---------- time ----------
  { id: 'johnson', about: 'time', by: 'Samuel Johnson, 1781',
    text: 'He that runs against time has an antagonist not subject to casualties.',
    act: 'The clock cannot be hurt. Set off ten minutes early and let it win.' },
  { id: 'ghazali-life', about: 'time', by: 'Al-Ghazali, Persia, about 1105',
    text: 'Thou hast only one life; no single moment that has passed can be recovered.',
    act: 'Keep to the limit, even when the road is empty.' },
  { id: 'aurelius', about: 'time', by: 'Marcus Aurelius, about AD 175',
    text: 'Do not act as if thou wert going to live ten thousand years.',
    act: 'Do the checks before every ride: tyres, brakes, lights, chain.' },
  { id: 'hardy-day', about: 'time', by: 'Thomas Hardy, on the date each of us will die, 1891',
    text: 'A day which lay sly and unseen among all the other days.',
    act: 'Treat the road you ride every day as carefully as one you have never seen.' },
  { id: 'austen', about: 'time', by: 'Jane Austen, on a fall, 1817',
    text: 'She was too precipitate by half a second.',
    act: 'Half a second at 70 mph is 16 metres. Leave two whole seconds.' },

  // ---------- haste ----------
  { id: 'livy', about: 'haste', by: 'Livy, Rome, first century BC',
    text: 'The man who is not in a hurry will always see his way clearly; haste blunders on blindly.',
    act: 'Running late? Pull over, tell them, then ride as if you had all day.' },
  { id: 'whymper-haste', about: 'haste', by: 'Edward Whymper, survivor of the Matterhorn disaster of 1865',
    text: 'Do nothing in haste; look well to each step; and from the beginning think what may be the end.',
    act: 'Before you overtake, know your way out. If there isn’t one, wait.' },
  { id: 'chilon', about: 'haste', by: 'Chilon of Sparta, sixth century BC',
    text: 'Not to make too much haste on one’s road.',
    act: 'Plan your stops before you set off: fuel, food, somewhere to stretch.' },
  { id: 'shakespeare-slow', about: 'haste', by: 'Shakespeare, Romeo and Juliet',
    text: 'Wisely and slow; they stumble that run fast.',
    act: 'Do your braking before the bend, not in it.' },
  { id: 'sadi', about: 'haste', by: 'Sa’di of Shiraz, 1258',
    text: 'Affairs succeed by patience; and he that is hasty falleth headlong.',
    act: 'Stuck behind something slow? Drop back, see more, and wait for the clear stretch.' },
  { id: 'titanic-letter', about: 'haste', by: 'The Titanic’s owners, in their letter to every new captain',
    text: 'Lose time or suffer any other temporary inconvenience rather than incur the slightest risk which can be avoided.',
    act: 'If it saves time but adds risk, let the time go.' },
  { id: 'yoruba', about: 'haste', by: 'Yoruba proverb, written down by Samuel Ajayi Crowther, 1852',
    text: 'Do not be in too great a hurry to enjoy the world; you have life enough before you yet.',
    act: 'There will be other rides. Finish this one at the speed on the signs.' },

  // ---------- speed ----------
  { id: 'shakespeare-outrun', about: 'speed', by: 'Shakespeare, Henry VIII',
    text: 'We may outrun\nBy violent swiftness that which we run at,\nAnd lose by over-running.',
    act: 'If you could not stop in the road you can see, you are going too fast for it.' },
  { id: 'ruskin', about: 'speed', by: 'John Ruskin, 1856',
    text: 'It does a bullet no good to go fast; and a man, if he be truly a man, no harm to go slow.',
    act: 'Hold the limit. The people who matter will not think less of you.' },
  { id: 'ovid', about: 'speed', by: 'Ovid: a father, as his son takes the reins, AD 8',
    text: 'The coursers of themselves will run too fast,\nYour art must be to moderate their haste.',
    act: 'The bike will always go faster than you should. Roll it back.' },
  { id: 'kipling', about: 'speed', by: 'Rudyard Kipling, in the voice of the machines, 1911',
    text: 'We can neither love nor pity nor forgive.',
    act: 'A machine makes no allowances. Leave room for your own mistakes.' },
  { id: 'shakespeare-toy', about: 'speed', by: 'Shakespeare, 1594',
    text: 'Who buys a minute’s mirth to wail a week,\nOr sells eternity to get a toy?',
    act: 'Want to ride flat out? Book a track day, with marshals and medics standing by.' },
  { id: 'homer-pass', about: 'speed', by: 'Homer: a shout to a young man racing, about 700 BC',
    text: 'Rein in your horses; the road is too narrow here, it will be wider soon, and you can pass me then.',
    act: 'If you have to squeeze, it is not a gap. Wait for the wider road.' },
  { id: 'mersey', about: 'speed', by: 'Lord Mersey, judge, on the loss of the Titanic, 1912',
    text: 'Brought about by the excessive speed at which the ship was being navigated.',
    act: 'Slow down for what might be there, not just for what you can see.' },
  { id: 'bagnaia', about: 'speed', by: 'Pecco Bagnaia, twice MotoGP world champion, 2025',
    text: 'When I’m on the street reaching 80 kilometres per hour, I’m scared.',
    act: 'That is 50 mph. If it scares him, let it slow you.' },
  { id: 'levitt', about: 'speed', by: 'Dorothy Levitt, who had driven at 91 mph, writing in 1909',
    text: 'Avoid the bad and perilous habit of trying to squeeze through doubtful openings.',
    act: 'Filter only past slow traffic, and keep your own speed low.' },

  // ---------- others ----------
  { id: 'code-1931', about: 'others', by: 'The first Highway Code, to motor cyclists, 1931',
    text: 'The risks you take are not only risks to yourself but to other users of the road.',
    act: 'Give everyone you pass a full lane. They may not know you are there.' },
  { id: 'donne-mankind', about: 'others', by: 'John Donne, 1624',
    text: 'Any man’s death diminishes me, because I am involved in mankind.',
    act: 'See a crash ahead? Slow down, leave a way through for the blue lights, and do not film it.' },
  { id: 'cardozo', about: 'others', by: 'Judge Benjamin Cardozo, New York, 1921',
    text: 'The wrong that imperils life is a wrong to the imperilled victim; it is a wrong also to his rescuer.',
    act: 'Red X over a lane? Move out of it early. There may be people in there.' },
  { id: 'wilde', about: 'others', by: 'Oscar Wilde, writing in prison, 1897',
    text: 'Where there is sorrow there is holy ground.',
    act: 'When you pass flowers by the road, ease off. It means more than you know.' },
  { id: 'hersman', about: 'others', by: 'Deborah Hersman, head of the US transport safety board, 2011',
    text: 'No call, no text, no update, is worth a human life.',
    act: 'Phone away before the engine starts. It can wait for the next stop.' },
  { id: 'whitman', about: 'others', by: 'Walt Whitman, 1855',
    text: 'I do not ask the wounded person how he feels, I myself become the wounded person.',
    act: 'First at a crash? Ring 999, keep them still and warm, and leave a rider’s helmet on.' },
  { id: 'shakespeare-sorrow', about: 'others', by: 'Shakespeare, Macbeth',
    text: 'Give sorrow words. The grief that does not speak\nWhispers the o’er-fraught heart, and bids it break.',
    act: 'If a crash has touched your life, talk to someone. Brake will listen, free, on 0808 8000 401.' },

  // ---------- home ----------
  { id: 'synge', about: 'home', by: 'J. M. Synge: a mother to her last son, 1904',
    text: 'What is the price of a thousand horses against a son where there is one son only?',
    act: 'If someone who loves you says not today, listen to them.' },
  { id: 'shackleton', about: 'home', by: 'Ernest Shackleton to his wife, after turning back from the South Pole, 1909',
    text: 'Anyway, darling, I thought you would like a living donkey better than a dead lion.',
    act: 'Weather turning, or it just feels wrong? Turn back. You can go another day.' },
  { id: 'filial', about: 'home', by: 'The Classic of Filial Piety, China, about 300 BC',
    text: 'Our bodies, to every hair and bit of skin, are received by us from our parents, and we must not presume to injure or wound them.',
    act: 'Cover all of it: jacket, trousers, gloves and boots made for riding.' },
  { id: 'byron', about: 'home', by: 'Lord Byron, 1819',
    text: '’Tis sweet to know there is an eye will mark\nOur coming, and look brighter when we come.',
    act: 'When you get there, park up and tell someone you have arrived.' },
  { id: 'twain', about: 'home', by: 'Mark Twain, on the telegram about his daughter, 1906',
    text: 'It is one of the mysteries of our nature that a man, all unprepared, can receive a thunder-stroke like that and live.',
    act: 'Put an emergency contact on your phone’s lock screen today.' },
  { id: 'lincoln', about: 'home', by: 'Abraham Lincoln, to a girl whose father had been killed, 1862',
    text: 'In this sad world of ours, sorrow comes to all; and, to the young, it comes with bitterest agony, because it takes them unawares.',
    act: 'If a child looks up to you, ride as if they are watching.' },
  { id: 'curie', about: 'home', by: 'Marie Curie, whose husband was killed crossing the road in 1906',
    text: 'In the study room to which he was never to return, the water buttercups he had brought from the country were still fresh.',
    act: 'In the wet, slow right down near people on foot. They cannot always see you coming.' },
  { id: 'chesterton', about: 'home', by: 'G. K. Chesterton, 1909',
    text: 'The way to love anything is to realise that it might be lost.',
    act: 'Picture one person waiting for you tonight. Ride home to them.' },

  // ---------- chance ----------
  { id: 'publilius', about: 'chance', by: 'Publilius Syrus, once a slave in Rome, first century BC',
    text: 'What one hath suffered may befall us all.',
    act: 'Ride as if the next driver has not seen you. Cover your brakes.' },
  { id: 'crane', about: 'chance', by: 'Stephen Crane, 1899',
    text: 'A man said to the universe:\n“Sir, I exist!”\n“However,” replied the universe,\n“The fact has not created in me\nA sense of obligation.”',
    act: 'The road will not look after you. Look twice at every junction and slip road.' },
  { id: 'hardy-iceberg', about: 'chance', by: 'Thomas Hardy, on the Titanic, 1912',
    text: 'And as the smart ship grew\nIn stature, grace, and hue,\nIn shadowy silent distance grew the Iceberg too.',
    act: 'The hazard is already up there. Look as far ahead as you can see.' },
  { id: 'donne-minute', about: 'chance', by: 'John Donne, on falling ill, 1624',
    text: 'This minute I was well, and am ill, this minute.',
    act: 'Carry a card with your name, your allergies and who to ring.' },
  { id: 'feynman', about: 'chance', by: 'Richard Feynman, on the loss of the shuttle Challenger, 1986',
    text: 'The fact that this danger did not lead to a catastrophe before is no guarantee that it will not the next time.',
    act: 'Had a near miss? Work out what caused it before you ride again.' },

  // ---------- fear ----------
  { id: 'burke', about: 'fear', by: 'Edmund Burke, 1792',
    text: 'Early and provident fear is the mother of safety.',
    act: 'If your gut says ease off, ease off now, not after the next bend.' },
  { id: 'melville', about: 'fear', by: 'Herman Melville, Moby-Dick, 1851',
    text: 'An utterly fearless man is a far more dangerous comrade than a coward.',
    act: 'Ride with people who slow down, and be the one who does it first.' },
  { id: 'melville-helm', about: 'fear', by: 'Herman Melville, Moby-Dick, 1851',
    text: 'Never dream with thy hand on the helm.',
    act: 'Mind wandering? Say what you see out loud: lorry, gap, slip road.' },
  { id: 'pascal-edge', about: 'fear', by: 'Blaise Pascal, 1670',
    text: 'We run carelessly to the precipice, after we have put something before us to prevent us seeing it.',
    act: 'Cannot see past the lorry? Drop back until you can.' },
  { id: 'pascal-drop', about: 'fear', by: 'Blaise Pascal, on how little it takes, 1670',
    text: 'A vapour, a drop of water suffices to kill him.',
    act: 'On a wet road you need at least twice as far to stop. Leave four seconds, not two.' },
  { id: 'hazlitt', about: 'fear', by: 'William Hazlitt, 1827',
    text: 'No young man believes he shall ever die.',
    act: 'Believe it for one ride, and see how much more room you leave.' },
  { id: 'young', about: 'fear', by: 'Edward Young, 1742',
    text: 'All men think all men mortal, but themselves.',
    act: 'Ask a mate what worries them about your riding. Believe them.' },
  { id: 'kenko', about: 'fear', by: 'Yoshida Kenko, Japan, on a man climbing down a tree, about 1330',
    text: 'When he had reached a safer position, he was far more likely to slip.',
    act: 'Ride the last easy mile home as carefully as the first.' },
  { id: 'tiruvalluvar', about: 'fear', by: 'Tiruvalluvar, southern India, some 1,500 years ago',
    text: 'Not to fear what ought to be feared, is folly.',
    act: 'Wet leaves, diesel, drain covers, tired eyes. Slow down for every one.' },
  { id: 'homer-sleep', about: 'fear', by: 'Homer, about 700 BC',
    text: 'Sleep, own brother to Death.',
    act: 'Eyes heavy? Come off at the next services and stop. Cold air will not fix it.' },

  // ---------- regret ----------
  { id: 'dequincey', about: 'regret', by: 'Thomas De Quincey, after his night coach hit a young couple’s carriage, 1849',
    text: 'The turn of the road carried the scene out of my eyes in an instant, and swept it into my dreams for ever.',
    act: 'Give anyone on foot, a bicycle or a horse more room than they need.' },
  { id: 'whymper-lifetime', about: 'regret', by: 'Edward Whymper, survivor of the Matterhorn disaster of 1865',
    text: 'A momentary negligence may destroy the happiness of a lifetime.',
    act: 'One last look over your shoulder before you move. Every single time.' },
  { id: 'bronte', about: 'regret', by: 'Charlotte Brontë, Jane Eyre, 1847',
    text: 'Remorse is the poison of life.',
    act: 'Had a drink, or any doubt? Leave the bike and get a lift home.' },
  { id: 'eliot-wrong', about: 'regret', by: 'George Eliot, Adam Bede, 1859',
    text: 'There’s a sort of wrong that can never be made up for.',
    act: 'Parked cars on both sides? Slow right down. Children step out from between them.' },
  { id: 'eliot-consequences', about: 'regret', by: 'George Eliot, Adam Bede, 1859',
    text: 'Consequences are unpitying.',
    act: 'Ask who else pays if this goes wrong. Then decide how to ride.' },
  { id: 'khayyam', about: 'regret', by: 'Omar Khayyam, in Edward FitzGerald’s English',
    text: 'The Moving Finger writes; and, having writ,\nMoves on: nor all your Piety nor Wit\nShall lure it back to cancel half a Line.',
    act: 'You get another go here. Out there, ease off while it is still a near miss.' },
  { id: 'shelley', about: 'regret', by: 'Mary Shelley, Frankenstein, 1818',
    text: 'Nothing is so painful to the human mind as a great and sudden change.',
    act: 'Sudden is what hurts. Brake early, smoothly and in a straight line.' },
  { id: 'ghazali-day', about: 'regret', by: 'Al-Ghazali, Persia, about 1105',
    text: 'Treat this day as if thy life had been already spent, and this were an extra day granted thee.',
    act: 'You have been given one back. Ride the next real road gently.' }
]

// Most people will only ever crash a few times, so the first few lines they see come from here.
const FIRST = ['johnson', 'whymper-lifetime', 'synge', 'pascal-edge', 'hazlitt', 'shackleton', 'code-1931', 'dequincey', 'shakespeare-toy', 'livy', 'publilius', 'bagnaia']

export const FACTS = [
  { id: 'f-day', source: 'Department for Transport, 2025',
    text: 'In 2025, 1,538 people were killed on the roads of Great Britain. That is more than four a day.',
    act: 'Take ten seconds before you pull away. Visor, mirrors, breath.' },
  { id: 'f-riders', source: 'Department for Transport, 2025',
    text: '386 motorcyclists were killed in Great Britain in 2025. That is the most since 2010.',
    act: 'Book a BikeSafe day. A police rider follows you and tells you what they see.' },
  { id: 'f-share', source: 'Department for Transport, 2025',
    text: 'In 2025 motorcycles were 1% of the traffic in Great Britain. Their riders were 25% of the deaths.',
    act: 'Keep your lights on, and never sit where a lorry’s mirrors miss you.' },
  { id: 'f-mile', source: 'Department for Transport, 2025',
    text: 'Mile for mile in 2025, motorcyclists in Great Britain were killed at around 50 times the rate of people in cars.',
    act: 'Wear your kit on the short rides too.' },
  { id: 'f-alone', source: 'Department for Transport, 2021 to 2025',
    text: 'From 2021 to 2025, one in four motorcyclists killed in Great Britain died with no other vehicle involved.',
    act: 'Set your speed before the bend, and look where you want to go.' },
  { id: 'f-speed', source: 'Department for Transport, 2025',
    text: 'In 2025, speed was a factor in 52% of the fatal crashes in Great Britain where police recorded one.',
    act: 'Start from the limit, then take some off for rain, dark or traffic.' },
  { id: 'f-minutes', source: 'Department for Transport, 2025',
    text: 'In 2025 someone was killed or seriously injured on Britain’s roads about every 18 minutes.',
    act: 'Learn what to do first at a crash. Fire crews run Biker Down courses, free.' },
  { id: 'f-hurt', source: 'Department for Transport, 2025',
    text: 'Of the motorcyclists reported hurt in Great Britain in 2025, 39% were killed or seriously injured. In cars it was 17%.',
    act: 'There is no car around you. Leave more room than a car would.' },
  { id: 'f-unseen', source: 'Department for Transport, 2024 and 2025',
    text: 'In fatal and serious crashes with motorcycles in 2024 and 2025, police put poor observation down for 63% of the other vehicles.',
    act: 'Assume they have not seen you. Slow down until you know they have.' },
  { id: 'f-rural', source: 'Department for Transport, 2021 to 2025',
    text: 'From 2021 to 2025, 70% of motorcyclist deaths in Great Britain were on rural roads.',
    act: 'On a country road, expect mud, a tractor or a horse round the bend.' },
  { id: 'f-motorway', source: 'Department for Transport, 2025',
    text: '88 people were killed on Britain’s motorways in 2025. Mile for mile, those are the safest roads we have.',
    act: 'Someone stopped on the hard shoulder? Move over a lane if it is safe.' },
  { id: 'f-tired', source: 'Department for Transport, 2025',
    text: 'In 2025, tiredness was a factor in 9% of the fatal or serious motorway crashes where police recorded one.',
    act: 'Stop for 15 minutes every two hours, before you feel you need to.' },
  { id: 'f-drink', source: 'Department for Transport, 2024',
    text: 'In 2024 about 220 people in Great Britain died in crashes with a driver or rider over the drink-drive limit.',
    act: 'One drink? Leave the bike, and think about the morning after too.' },
  { id: 'f-male', source: 'Department for Transport, 2025',
    text: 'More than three in four of the people killed on Britain’s roads in 2025 were male.',
    act: 'If a mate rides like it is a game, tell him. He will hear it from you.' },
  { id: 'f-stop', source: 'The Highway Code, 2026, rules 126 and 227',
    text: 'The Highway Code in 2026 gives 96 metres to stop from 70 mph. On a wet road, at least double.',
    act: 'Two seconds behind the one in front. Four in the rain.' },
  { id: 'f-react', source: 'Transport Research Laboratory for Brake, 2017',
    text: 'The Highway Code allows two thirds of a second to react. In 2017 researchers put the average at 1.5 seconds.',
    act: 'Cover the brakes whenever something ahead might move.' },
  { id: 'f-close', source: 'National Highways, 2026',
    text: 'National Highways said in 2026 that following too close plays a part in about 8% of deaths and serious injuries on its roads.',
    act: 'Pick a sign. Count two seconds between the one in front passing it and you.' },
  { id: 'f-slower', source: 'Transport Research Laboratory, 2000',
    text: 'Road researchers found in 2000 that 1 mph off average speed cuts injury crashes by about 5%.',
    act: 'Take 5 mph off. You will hardly notice, and it counts.' },
  { id: 'f-helmet', source: 'SHARP, Department for Transport, 2026',
    text: 'In 2026 the government’s helmet testers still found no link between price and protection.',
    act: 'Look up your helmet’s star rating, free, at sharp.dft.gov.uk.' },
  { id: 'f-law', source: 'Police, Crime, Sentencing and Courts Act 2022',
    text: 'Since June 2022, causing death by dangerous driving in Great Britain can mean life in prison.',
    act: 'Ride every mile so that you could explain it to a judge.' },
  { id: 'f-first', source: 'BBC News, with RoSPA’s estimate, 2010',
    text: 'A car first killed someone in Britain in 1896. The coroner hoped she would be the last. By 2010 it was over 550,000.',
    act: 'Give people on foot more time and room than they ask for.' },
  { id: 'f-minute', source: 'Worked out: ten miles at each speed',
    text: 'Ten miles at 80 mph instead of 70 saves 64 seconds.',
    act: 'Leave two minutes earlier and you have already beaten it.' }
]

// ---------- worked out from the rider's own speed ----------
// The Highway Code's stopping chart follows an old rule in feet: your speed to think, plus your speed squared over 20 to brake.
// Rounding each part to a metre gives every figure on the chart, from 20 to 70 mph, so the same sum is carried on upwards.
// The Transport Research Laboratory (TRL) puts the average driver's reaction at 1.5 seconds. The energy in a moving bike goes up with the square of its speed.
const FOOT = .3048, SECOND = 1609.344 / 3600, REACT = 1.5
const thinking = mph => Math.round(mph * FOOT), braking = mph => Math.round(mph * mph / 20 * FOOT), stopping = mph => thinking(mph) + braking(mph)
const number = n => n.toLocaleString('en-GB')
export function atSpeed(mph) {
  const v = Math.max(0, Math.round(mph || 0)), a = Math.round(v * SECOND), gone = Math.round(v * SECOND * REACT), stop = number(stopping(v))
  const lines = [
    { id: 'v-react', source: 'Worked out from your speed and an average reaction of 1.5 seconds',
      text: `At ${v} mph you cover ${number(a)} metres a second. By the time an average driver reacts, ${number(gone)} are gone.`,
      act: 'Look further up the road, and leave more of it empty in front of you.' },
    { id: 'v-stop', source: 'Worked out from your speed, by the Highway Code’s sums',
      text: v > 75 ? `Carry the Highway Code’s sums up to ${v} mph and you need ${stop} metres to stop. At 70 it is ${stopping(70)}.` : `By the Highway Code’s sums, stopping from ${v} mph takes ${stop} metres. On a wet road, at least double.`,
      act: 'Ride at a speed that lets you stop in the road you can see.' }
  ]
  if (v > 75) lines.push({ id: 'v-force', source: 'Worked out from your speed',
    text: `At ${v} mph you carry ${((v / 70) ** 2).toFixed(1)} times the energy you carry at 70. All of it has to go somewhere.`,
    act: 'Brake early. Speed you have already lost cannot hurt you.' })
  return lines
}

// ---------- choosing ----------
// Mostly quotes. Never a fact or a speed line twice running, and nothing comes round again until everything has been seen.
export function pick(seen = [], mph = 0, dice = Math.random) {
  const quotes = QUOTES.map(q => ({ id: q.id, kind: 'quote', text: q.text, by: q.by, act: q.act }))
  const facts = FACTS.map(f => ({ id: f.id, kind: 'fact', text: f.text, by: f.source, act: f.act }))
  const speed = !(mph >= 40) ? [] : atSpeed(mph).map(l => ({ id: l.id, kind: 'speed', text: l.text, by: l.source, act: l.act })) // slow crashes have nothing to say here
  const all = [...quotes, ...facts, ...speed], known = new Set(all.map(x => x.id)), shown = [...(seen ?? [])].filter(id => known.has(id))

  // What has been seen in this round. Once that is everything a new round starts, and the last dozen are held back so none comes straight back.
  let round = new Set(); for (const id of shown) { round.add(id); if (round.size === known.size) round = new Set() }
  const hold = new Set([...round, ...shown.slice(-12)]), left = list => list.filter(x => !hold.has(x.id)), one = list => list[Math.floor(dice() * list.length)]

  // The odds follow what is left, so the facts are spread through the quotes and both run out together.
  const q = left(quotes), f = left(facts), s = left(speed), others = f.length + s.length, last = all.find(x => x.id === shown.at(-1))
  if (q.length && (last?.kind !== 'quote' || dice() >= others / (q.length + 1))) { const best = q.filter(x => FIRST.includes(x.id)); return one(best.length ? best : q) }
  return one(s.length && (!f.length || dice() < .35) ? s : f)
}

// ---------- after a real crash ----------
export const HELP = {
  name: 'Brake, National Road Victim Service',
  text: 'If a crash has hurt you or someone you love, Brake will listen. It is free.',
  number: '0808 8000 401', tel: 'tel:08088000401', email: 'help@brake.org.uk', link: 'https://www.brake.org.uk/support',
  hours: 'Monday to Friday, 10am to 4pm, not bank holidays',
  // Brake sends people here when its own line is closed.
  also: { name: 'Cruse Bereavement Support', number: '0808 808 1677', tel: 'tel:08088081677', link: 'https://www.cruse.org.uk/get-support/helpline/' }
}
