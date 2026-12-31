// The Accumulator, as the sport's own rulebook has it: FEI Jumping Rules, 28th edition, with the updates that start on 1 January 2027.
// The numbers in brackets are the articles. The game and the ranking server both use this file, so a score means the same to each.

export const ROUND = 10                  // fences in a round (229.1 allows six, eight or ten)
export const worth = n => n              // one point for the first fence, two for the second, three for the third (229.2)
export const JOKER = 2                   // the joker is an extra-hard choice for the last fence. It pays double, or costs double if it comes down (229.5)
export const REFUSAL = 4                 // the first time the horse stops or runs out (217.1)
export const REFUSALS_OUT = 2            // the second time, at any fence, and you are eliminated (217.1.5, 263.4.25)
export const NEXT_FENCE = 45000          // milliseconds to jump the next fence before you are eliminated (263.4.5)
export const DOWNS_OUT = 3               // three fences down in a row and the judge rings the bell for the horse's sake (263.2 lets them)
export const PACE = { min: 325, max: 400 } // the speed a course is timed at, in metres a minute (258.1.1)
export const TALLEST = 1.70, WIDEST = 2.00, WIDEST_TRIPLE = 2.20, WIDEST_WATER = 4.00, WIDEST_LIVERPOOL = 2.00 // metres (233.1, 236.3)
export const PER_FENCE = 60              // a course is never longer than this many metres for each fence (241.2.4)
export const START_GAP = { min: 6, max: 15 } // metres from the start line to the first fence, and from the last fence to the finish (241.2.5)
// Fences are jumped between the flags with the red one on the rider's right and the white one on the left (241.5.3).

// What can happen, one letter each. A ride is a list of these with how long each took, and everything else is worked out from it.
//   c clear   d down   j joker clear   k joker down   r the horse stopped or ran out   e over the finish line at the end of a round (with the seconds over)
//   f fall    t too long to the next fence   q the rider stopped riding
const ENDS = { f: 'fall', t: 'time', q: 'retired' }

export class Card { // one rider's score sheet
  constructor() { this.points = 0; this.fence = 1; this.round = 1; this.refusals = 0; this.inRow = 0; this.clear = 0; this.streak = 0; this.bestStreak = 0; this.downs = 0; this.jokers = 0; this.ms = 0; this.out = ''; this.log = [] }
  // Adds something that happened. `ms` is the time since the last thing did; `over` is whole seconds over the time allowed, for `e` only.
  // Gives back how the points changed.
  add(what, ms, over = 0) {
    if (this.out) return 0
    ms = Math.max(0, Math.round(ms)); this.ms += ms; this.log.push(what === 'e' ? [what, ms, over] : [what, ms]); const had = this.points, n = this.fence, double = worth(n) * JOKER
    const jumped = up => { if (up) { this.clear++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.inRow = 0 } else { this.downs++; this.streak = 0; if (++this.inRow >= DOWNS_OUT) this.out = 'bell' } this.fence++ }
    if (what === 'c') { this.points += worth(n); jumped(true) }
    else if (what === 'd') jumped(false)
    else if (what === 'j') { this.points += double; this.jokers++; jumped(true) }
    else if (what === 'k') { this.points -= double; jumped(false) }
    else if (what === 'r') { this.points -= REFUSAL; this.streak = 0; if (++this.refusals >= REFUSALS_OUT) this.out = 'refusals' }
    else if (what === 'e') { this.points -= over; this.round++ } // one point for every second started over the time allowed (217.1)
    else if (ENDS[what]) this.out = ENDS[what]
    if (this.points < 0) this.points = 0 // the real thing can go below nought. This doesn't, because nobody wants to share that
    return this.points - had
  }
}
export const OUT = { fall: 'You came off', time: 'More than 45 seconds to the next fence', retired: 'You retired', refusals: 'Second refusal', bell: 'Three down in a row, so the judge rang the bell' }

// A ride written small, for sending: "c5210 c4100 r7000". And back again, or null if it isn't one.
export const write = log => log.map(([w, ms, over]) => w + ms + (over ? '+' + over : '')).join(' ')
export function readLog(text) {
  if (typeof text !== 'string' || text.length > 40000) return null; const out = []
  for (const s of text.split(' ')) { const m = /^([cdjkreftq])(\d{1,7})(?:\+(\d{1,4}))?$/.exec(s); if (!m || (m[3] && m[1] !== 'e')) return null; out.push(m[1] === 'e' ? [m[1], +m[2], +(m[3] || 0)] : [m[1], +m[2]]) }
  return out
}
// Adds a whole ride up again from its list. Null if the list breaks the rules (a joker where there isn't one, a round that ends early, anything after the end).
export function tally(log) {
  const card = new Card(); let line = 0 // line: fences since the last finish line
  for (const [w, ms, over] of log) {
    if (card.out) return null; if ('jk'.includes(w) && line !== ROUND - 1) return null; if ((w === 'e') !== (line === ROUND) && !ENDS[w]) return null
    card.add(w, ms, over); if ('cdjk'.includes(w)) line++; else if (w === 'e') line = 0
  }
  return card
}

// The order riders finish in: most points, then the quicker time (229.3).
export const order = (a, b) => b.points - a.points || a.ms - b.ms
