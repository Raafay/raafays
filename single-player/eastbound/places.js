// Where a chilled ride can start and finish: every junction, by the name people know it for, and the best known spots in between.
// They are in the order you pass them, under the part of the country they are in. Each is [metres from the start of the road, name, junction, what else it is for].
// The metres are the ones in the road files, and tests/eastbound/places.test.mjs checks that they still agree.
const PLACES = {
  a406: {
    'West London': [[0, 'Chiswick'], [560, 'Gunnersbury'], [2383, 'Ealing Common'], [4600, 'Hanger Lane'], [6160, 'Park Royal']],
    'North West London': [[6890, 'Wembley'], [8032, 'Brent Park'], [9295, 'Neasden'], [11560, 'Staples Corner'], [12560, 'Brent Cross'], [13214, 'Golders Green'], [14640, 'Henlys Corner']],
    'North London': [[16986, 'East Finchley'], [18663, 'Colney Hatch'], [19870, 'Bounds Green'], [20585, 'Bowes Road'], [21892, 'Palmers Green'], [23580, 'Great Cambridge', '', 'for Enfield'], [25175, 'Edmonton']],
    'East London': [[27175, 'Chingford'], [29250, 'Walthamstow'], [31306, 'Epping Forest'], [33200, 'South Woodford'], [35200, 'Redbridge'], [37850, 'Ilford'], [40140, 'Barking'], [41290, 'Beckton']]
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
// What is picked before anyone chooses: over the Pennines, past Wembley, and round from Heathrow.
const FIRST = { a406: ['Hanger Lane', 'Brent Cross'], m62: ['Rochdale', 'Huddersfield'], m25: ['Heathrow', 'Watford'] }
const LEAST = 900 // no ride is shorter than this

const lists = Object.fromEntries(Object.entries(PLACES).map(([road, parts]) => [road, Object.entries(parts).flatMap(([part, all]) => all.map(([s, name, ref = '', also = '']) => ({ s, name, ref, also, part, id: (ref || name).toLowerCase().replace(/[^a-z0-9]+/g, '-') })))]))
export const places = road => lists[road]
export const find = (road, id) => lists[road]?.find(p => p.id === String(id).toLowerCase())
export const starts = road => lists[road].filter(p => lists[road].at(-1).s - p.s >= LEAST)
export const ends = (road, from) => lists[road].filter(p => p.s - from.s >= LEAST)
// The ride somebody has asked for. Anything that can't be ridden is put right: these roads only go one way.
export function trip(road, a, b) {
  const [x, y] = FIRST[road].map(n => lists[road].find(p => p.name === n)), asked = find(road, a), from = starts(road).includes(asked) ? asked : x, to = find(road, b), on = ends(road, from)
  return { from, to: on.includes(to) ? to : asked && asked !== x ? on.find(p => p.s - from.s > 9000) || on.at(-1) : on.includes(y) ? y : on[0] }
}
