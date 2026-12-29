// The parts of Alibi that the room server and the screens both need to agree on.

// Three blackouts, each in a different part of the house. The names and pictures are in house.js.
export const HOUSE = {
  down: ['kitchen', 'library', 'dining', 'pantry', 'music', 'cloakroom'],
  up: ['attic', 'study', 'bathroom', 'nursery', 'guest', 'dressing'],
  out: ['greenhouse', 'shed', 'stables', 'boathouse', 'garage', 'treehouse']
}
export const FLOORS = Object.keys(HOUSE)

// Always fewer rooms than people, so somebody usually sees what you do. Tested with
// thousands of pretend games: a careful group catches the killer a bit over half the time.
export const roomsFor = players => players < 5 ? 3 : players < 7 ? 4 : players < 9 ? 5 : 6

// When the lights come back on, the TV goes round the rooms one at a time. In seconds.
export const LIGHTS = {first: 1.2, each: 2.8, rest: .6}
export const lightsTake = rooms => rooms ? LIGHTS.first + rooms * LIGHTS.each + LIGHTS.rest : 0
