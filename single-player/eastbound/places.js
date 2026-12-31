// Where a ride can start and finish: every junction, by the name people know it for, and the best known spots in between.
// They are in the order they come along the road, under the part of the country they are in. Each is [metres from the start of the road, name, junction,
// what else it is for, the main road it meets there if the junctions have no numbers].
// The metres are the ones in the road files, and tests/eastbound/places.test.mjs checks that they still agree. The lobby server uses this file too.
import { ROADS } from './stops.js'
const PLACES = {
  a406: {
    'West London': [[0, 'Chiswick', '', '', 'M4'], [560, 'Gunnersbury'], [2383, 'Ealing Common', '', '', 'A4020'], [4600, 'Hanger Lane', '', '', 'A40'], [6160, 'Park Royal']],
    'North West London': [[6890, 'Wembley', '', '', 'A404'], [8032, 'Brent Park'], [9295, 'Neasden', '', '', 'A4088'], [11560, 'Staples Corner', '', '', 'M1'], [12560, 'Brent Cross', '', '', 'A41'], [13214, 'Golders Green', '', '', 'A502'], [14640, 'Henlys Corner', '', '', 'A1']],
    'North London': [[16986, 'East Finchley', '', '', 'A1000'], [18663, 'Colney Hatch'], [19870, 'Bounds Green', '', '', 'A109'], [20585, 'Bowes Road'], [21892, 'Palmers Green', '', '', 'A105'], [23580, 'Great Cambridge', '', 'for Enfield', 'A10'], [25175, 'Edmonton', '', '', 'A1010']],
    'East London': [[27175, 'Chingford', '', '', 'A1009'], [29250, 'Walthamstow', '', '', 'A112'], [31306, 'Epping Forest', '', '', 'A104'], [33200, 'South Woodford', '', '', 'M11'], [35200, 'Redbridge', '', '', 'A12'], [37850, 'Ilford', '', '', 'A118'], [40140, 'Barking', '', '', 'A124'], [41290, 'Beckton', '', '', 'A13']]
  },
  m62: {
    'Merseyside and Cheshire': [[0, 'Liverpool', 'J4'], [2008, 'Huyton', 'J5'], [6276, 'Prescot', 'J6'], [10577, 'St Helens', 'J7'], [17313, 'Burtonwood', 'J8'], [20676, 'Warrington', 'J9'], [23481, 'Croft', 'J10', 'for the M6'], [27378, 'Birchwood', 'J11']],
    'Greater Manchester': [[29000, 'Chat Moss'], [37726, 'Manchester', 'J12'], [39465, 'Worsley', 'J13'], [41100, 'Swinton', 'J14'], [42500, 'Bolton', 'J15'], [44082, 'Clifton', 'J16'], [47630, 'Prestwich', 'J17'], [49884, 'Bury', 'J18'], [54574, 'Heywood', 'J19'], [58136, 'Rochdale', 'J20'], [61568, 'Milnrow', 'J21']],
    'The Pennines': [[69011, 'Saddleworth Moor', 'J22'], [73730, 'Stott Hall Farm'], [76000, 'Scammonden Dam']],
    'West Yorkshire': [[80802, 'Outlane', 'J23'], [82940, 'Huddersfield', 'J24'], [88905, 'Brighouse', 'J25'], [94144, 'Bradford', 'J26'], [100655, 'Leeds', 'J27'], [105611, 'Tingley', 'J28'], [109947, 'Lofthouse', 'J29', 'for the M1'], [113540, 'Wakefield', 'J30'], [118560, 'Castleford', 'J31'], [123005, 'Pontefract', 'J32'], [128143, 'Ferrybridge', 'J33']],
    'North and East Yorkshire': [[135621, 'Selby', 'J34'], [148293, 'Rawcliffe', 'J35', 'for the M18'], [152898, 'Goole', 'J36'], [157192, 'Howden', 'J37'], [170524, 'North Cave', 'J38', 'for Hull']]
  },
  m25: {
    'Kent': [[307, 'Dartford', 'J1a'], [3486, 'Darenth', 'J2', 'for Bexleyheath'], [8764, 'Swanley', 'J3'], [14412, 'Orpington', 'J4'], [20734, 'Sevenoaks', 'J5'], [25000, 'Westerham']],
    'Surrey': [[28960, 'Clacket Lane'], [30800, 'Oxted'], [36543, 'Godstone', 'J6'], [41112, 'Merstham', 'J7', 'for Gatwick'], [46381, 'Reigate', 'J8'], [57024, 'Leatherhead', 'J9'], [62800, 'Cobham'], [67433, 'Wisley', 'J10', 'for Guildford'], [75214, 'Chertsey', 'J11', 'for Woking'], [78759, 'Thorpe', 'J12', 'for the M3'], [83731, 'Staines', 'J13']],
    'Heathrow and Bucks': [[86914, 'Heathrow', 'J14'], [90089, 'Slough', 'J15'], [98493, 'Uxbridge', 'J16']],
    'Hertfordshire': [[107394, 'Rickmansworth', 'J17'], [109500, 'Chorleywood', 'J18'], [114414, 'Watford', 'J19'], [116675, 'Kings Langley', 'J20', 'for Hemel'], [121371, 'Chiswell', 'J21', 'for Luton'], [122383, 'St Albans', 'J21A'], [129275, 'London Colney', 'J22'], [134077, 'South Mimms', 'J23', 'for Barnet'], [138288, 'Potters Bar', 'J24'], [147149, 'Enfield', 'J25']],
    'Essex': [[152963, 'Waltham Abbey', 'J26'], [159896, 'Epping', 'J27', 'for Harlow'], [172481, 'Brentwood', 'J28'], [176889, 'Upminster', 'J29', 'for Romford'], [185536, 'Thurrock', 'J30'], [190700, 'Dartford Crossing']]
  }
}
// Where a ride sets off from, when the place itself is no good for it: in the middle of a roundabout, say, or just before a bend. How many metres
// further on it is, going one way and then the other, or before if it is less than nought. tools/starts.mjs works these out from the road files.
const CLEAR = {
  a406: { chiswick: [176, 0], gunnersbury: [64, -208], 'ealing-common': [-208, 416], 'hanger-lane': [288, 240], 'park-royal': [432, 272], wembley: [48, 240], 'brent-park': [96, 480], neasden: [0, -208], 'staples-corner': [32, -176], 'brent-cross': [320, 736], 'golders-green': [320, 0], 'henlys-corner': [496, 800], 'east-finchley': [0, -160], 'colney-hatch': [0, -96], 'bounds-green': [160, 208], 'bowes-road': [48, 192], 'palmers-green': [192, 224], 'great-cambridge': [112, 0], edmonton: [0, -208], chingford: [0, 176], walthamstow: [128, 112], 'epping-forest': [32, 0], 'south-woodford': [0, 288], redbridge: [64, 0], ilford: [208, 80], barking: [0, -128] },
  m62: { j4: [48, 0], j12: [464, 96], j13: [0, 640], j14: [0, 272], j24: [0, 80], j27: [0, 64], j33: [0, -160] },
  m25: { j5: [144, 864], j18: [304, 32], j23: [0, 112], j24: [544, 0] }
}
const clear = (road, p, back) => CLEAR[road][p.id]?.[back ? 1 : 0] || 0
// What is picked before anyone chooses: over the Pennines, past Wembley, and round from Heathrow. High score rides set off from the first miles
// worth riding: on the A406 everything before Hanger Lane is traffic lights.
const FIRST = { a406: ['Hanger Lane', 'Brent Cross'], m62: ['Rochdale', 'Huddersfield'], m25: ['Heathrow', 'Watford'] }, SETOFF = { a406: 'hanger-lane', m62: 'j4', m25: 'j1a' }
export const LEAST = { easy: 900, time: 3000, race: 8000 } // the shortest ride of each kind, in metres. server/lobby/rules.js has the ones it needs
export const WAYS = { a406: ['Chiswick', 'Beckton'], m62: ['Liverpool', 'Hull'], m25: ['anticlockwise', 'clockwise'] } // what each way along is called: back first, then on
const lists = Object.fromEntries(Object.entries(PLACES).map(([road, parts]) => [road, Object.entries(parts).flatMap(([part, all]) => all.map(([s, name, ref = '', also = '', meets = '']) => ({ s, name, ref, also, meets, part, id: (ref || name).toLowerCase().replace(/[^a-z0-9]+/g, '-') })))]))
export const places = road => lists[road]
export const find = (road, id) => lists[road]?.find(p => p.id === String(id).toLowerCase())

// The M25 goes round in a circle, so a ride goes whichever way is shorter. The other two go from one end to the other.
export const ROUND = { m25: true }, STEP = 16
export const size = road => Math.ceil(ROADS[road].stops.at(-1).s / STEP) * STEP
// What a place on the road file is called on a ride: metres from where that ride's road begins. `back` is the way back, and `start` is where the start
// line goes on a circle, so that nobody has to ride across it. `home` is the other way about.
export function along(length, loop, { back = false, start = 0 } = {}) {
  const L = length, wrap = s => loop ? ((s % L) + L) % L : s, turn = s => wrap(L - s + start); return { there: back ? turn : s => wrap(s - start), home: back ? turn : s => wrap(s + start) }
}
export function apart(road, a, b) { // how far a ride from one place to another is, and whether that is the way back
  const L = size(road), d = b.s - a.s, on = ROUND[road] ? ((d % L) + L) % L : d, back = ROUND[road] ? on > L / 2 : d < 0; return { far: (back ? ROUND[road] ? L - on : -d : on) - clear(road, a, back), back }
}
export const ends = (road, from, least = LEAST.easy) => lists[road].filter(p => apart(road, from, p).far >= least)
const setOff = (road, p, back) => p.s + (back ? -1 : 1) * clear(road, p, back) // where it sets off from, in metres along the road file
// The ride somebody has asked for, either way along the road. Anything that can't be ridden is put right. `far` is how long it is.
export function trip(road, a, b, least = LEAST.easy) {
  const [x, y] = FIRST[road].map(n => lists[road].find(p => p.name === n)), from = find(road, a) || x, on = ends(road, from, least), asked = find(road, b), next = on.filter(p => !apart(road, from, p).back).sort((p, q) => apart(road, from, p).far - apart(road, from, q).far)
  const to = on.includes(asked) ? asked : from === x && on.includes(y) ? y : next.find(p => apart(road, from, p).far > 9000) || next.at(-1) || on[0], { far, back } = apart(road, from, to)
  const L = size(road), start = ROUND[road] && (back ? from.s < to.s : from.s > to.s) ? L / 2 : 0, { there } = along(L, ROUND[road], { back, start }); return { road, from: { ...from, s: there(setOff(road, from, back)) }, to: { ...to, s: there(to.s) }, far, back, start }
}
// A ride from one place for as far as you can get, one way or the other. If there is hardly any road left that way, it goes the other way.
const LEFT = 8000 // metres
export const setsOff = (road, id) => SETOFF[road] === id
export function away(road, a, back = false) {
  const L = size(road), from = find(road, a) || find(road, SETOFF[road]), ways = (ROUND[road] ? [0, L / 2] : [0]).flatMap(start => [false, true].map(back => { const { there } = along(L, ROUND[road], { back, start }), s = there(setOff(road, from, back)); return { road, from: { ...from, s }, to: { s: L, name: WAYS[road][back ? 0 : 1] }, back, start, far: L - s } })).filter(w => w.from.s > 0 || w.from.s === 0 && !w.back).sort((p, q) => q.far - p.far)
  return ways.find(w => w.back === !!back && w.far >= LEFT) || ways[0]
}
// The timed rides. Each road has one from end to end (see stops.js), and there is one for any two places on it as well: 'm62~j20~j24'. The
// services in between are where it saves. Phones and the server both work it out from here, so they agree on how long every leg is.
const made = new Map()
export const course = (road, w) => w ? [road, w.from.id, w.to.id].join('~') : road
export function timed(id) { // { id, road, way, stops }, or null if there is no such ride. `way` is null for a whole road
  id = String(id); if (made.has(id)) return made.get(id); const [road, a, b, more] = id.split('~'); if (!Object.hasOwn(ROADS, road)) return null; let q = { id, road, way: null, stops: ROADS[road].stops }
  if (a !== undefined) {
    const w = trip(road, a, b, LEAST.time); if (more !== undefined || w.from.id !== a || w.to.id !== b) return null; const { there } = along(size(road), ROUND[road], w)
    q = { id, road, way: w, stops: [{ s: w.from.s, name: w.from.name, kind: 'start' }, ...ROADS[road].stops.filter(p => p.kind !== 'start' && p.kind !== 'finish').map(p => ({ ...p, s: there(p.s) })).filter(p => p.s > w.from.s + 2000 && p.s < w.to.s - 1500).sort((p, q) => p.s - q.s), { s: w.to.s, name: w.to.name, kind: 'finish' }] }
  } if (made.size > 400) made.clear(); made.set(id, q); return q
}
