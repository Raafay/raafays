// Where each ride starts, saves and finishes, in metres from its start line. The game and the server both read this one
// file, so the server knows how long every leg is without asking the phone.
// Made from the road files by tools/stops.mjs. Once people have rides under way, don't move a stop by more than a few metres.
export const ROADS = {
  a406: { label: 'A406', name: 'North Circular', stops: [
    { s: 0, name: 'Chiswick', kind: 'start' },
    { s: 1124, name: 'Gunnersbury', kind: 'fuel' },
    { s: 9076, name: 'Neasden', kind: 'fuel' },
    { s: 16864, name: 'East Finchley', kind: 'fuel' },
    { s: 22560, name: 'Palmers Green', kind: 'fuel' },
    { s: 27756, name: 'Chingford', kind: 'fuel' },
    { s: 35292, name: 'Redbridge', kind: 'fuel' },
    { s: 41355, name: 'Beckton', kind: 'finish' }] },
  m62: { label: 'M62', name: 'Trans-Pennine', stops: [
    { s: 0, name: 'Liverpool', kind: 'start' },
    { s: 18010, name: 'Burtonwood', kind: 'services' },
    { s: 52760, name: 'Birch', kind: 'services' },
    { s: 91230, name: 'Hartshead Moor', kind: 'services' },
    { s: 128180, name: 'Ferrybridge', kind: 'services' },
    { s: 171069, name: 'North Cave', kind: 'finish' }] },
  m25: { label: 'M25', name: 'London Orbital', stops: [
    { s: 0, name: 'Dartford', kind: 'start' },
    { s: 28960, name: 'Clacket Lane', kind: 'services' },
    { s: 63950, name: 'Cobham', kind: 'services' },
    { s: 134300, name: 'South Mimms', kind: 'services' },
    { s: 186180, name: 'Thurrock', kind: 'services' },
    { s: 190768, name: 'Dartford', kind: 'finish' }] }
}

// The bike, and the most it can do in miles an hour. `sport` was a slower one people could pick, and is only here for timed rides that were begun on it.
export const BIKES = { sport: { name: 'Sports', mph: 186 }, super: { name: 'Supercharged', mph: 249 } }

// Riding time is cut into slices this many milliseconds long, and the phone notes how far the bike got in each.
export const SLICE = 2000
