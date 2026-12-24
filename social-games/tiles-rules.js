// The rules of Tiles. The room server and the phones both use this file,
// so the score a phone previews is always the score the server gives.

export const SIZE = 13
export const CENTRE = 84
export const RACK = 7
export const ALL_TILES_BONUS = 40

export const VALUE = {
  A:1, B:4, C:3, D:2, E:1, F:4, G:2, H:3, I:1, J:8, K:4, L:1, M:3,
  N:1, O:1, P:3, Q:9, R:1, S:1, T:1, U:2, V:5, W:4, X:7, Y:3, Z:8, '?':0
}
const COUNT = {
  A:9, B:2, C:3, D:4, E:12, F:2, G:3, H:3, I:8, J:1, K:2, L:5, M:3,
  N:6, O:8, P:3, Q:1, R:6, S:5, T:6, U:4, V:2, W:2, X:1, Y:2, Z:1, '?':2
}

// 2 and 3 multiply a letter. D and T multiply the whole word.
const QUARTER = [
  'T..2..D',
  '.D...3.',
  '..D.2..',
  '2..D..2',
  '..2..3.',
  '.3..3..',
  'D..2..D'
]
export const BONUS = Array.from({length: SIZE * SIZE}, (_, i) => {
  const fold = n => n > 6 ? 12 - n : n
  return QUARTER[fold(Math.floor(i / SIZE))][fold(i % SIZE)]
}).join('')

export const EMPTY = '.'.repeat(SIZE * SIZE)

export function bag(sets = 1) {
  const out = []
  for (let n = 0; n < sets; n++)
    for (const l in COUNT) for (let k = 0; k < COUNT[l]; k++) out.push(l)
  return out
}

// board: 169 characters. '.' is empty, 'A' a normal tile, 'a' a blank standing in for A.
// tiles: [{i: square, l: 'A', b: true if it is a blank}]
export function judge(board, tiles) {
  if (!tiles.length) return {err: 'Put some tiles on the board first.'}
  const placed = new Map()
  for (const t of tiles) {
    if (!(t.i >= 0 && t.i < SIZE * SIZE) || board[t.i] !== '.' || placed.has(t.i)) return {err: 'That square is taken.'}
    placed.set(t.i, t)
  }
  const row = i => Math.floor(i / SIZE), col = i => i % SIZE
  const oneRow = tiles.every(t => row(t.i) === row(tiles[0].i))
  const oneCol = tiles.every(t => col(t.i) === col(tiles[0].i))
  if (!oneRow && !oneCol) return {err: 'Tiles have to go in one straight line.'}
  const first = board === EMPTY
  if (first && !placed.has(CENTRE)) return {err: 'The first word has to cross the middle square.'}

  const at = i => placed.get(i) || (board[i] === '.' ? null : {i, l: board[i].toUpperCase(), b: board[i] !== board[i].toUpperCase(), old: true})
  const run = (i, across) => {
    const step = across ? 1 : SIZE
    const inside = j => j >= 0 && j < SIZE * SIZE && (!across || row(j) === row(i))
    let j = i
    while (inside(j - step) && at(j - step)) j -= step
    const cells = []
    for (; inside(j) && at(j); j += step) cells.push(at(j))
    return cells
  }

  const runs = []
  const across = tiles.length > 1 ? oneRow : run(tiles[0].i, true).length > 1
  const main = run(tiles[0].i, across)
  if (tiles.some(t => !main.some(c => c.i === t.i))) return {err: 'There’s a gap between your tiles.'}
  if (main.length > 1) runs.push(main)
  for (const t of tiles) {
    const side = run(t.i, !across)
    if (side.length > 1) runs.push(side)
  }
  if (!runs.length) return {err: first ? 'The first word needs at least two letters.' : 'Join your tiles onto a word on the board.'}
  if (!first && !runs.some(r => r.some(c => c.old))) return {err: 'Join your tiles onto a word on the board.'}

  const words = runs.map(cells => {
    let sum = 0, times = 1
    for (const c of cells) {
      let v = c.b ? 0 : VALUE[c.l]
      if (!c.old) {
        const x = BONUS[c.i]
        if (x === '2') v *= 2
        if (x === '3') v *= 3
        if (x === 'D') times *= 2
        if (x === 'T') times *= 3
      }
      sum += v
    }
    return {word: cells.map(c => c.l).join(''), score: sum * times}
  })
  const all = tiles.length === RACK
  return {words, all, score: words.reduce((n, w) => n + w.score, 0) + (all ? ALL_TILES_BONUS : 0)}
}
