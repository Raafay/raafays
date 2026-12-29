// The rules of chess. The room server and the phones both use this file,
// so the squares a phone offers are always squares the server will accept.
//
// A position is {b, t, c, e, h}
//   b  64 characters, a8 first and h1 last. Capitals are white and '.' is empty
//   t  whose turn it is, 'w' or 'b'
//   c  who can still castle, some of 'KQkq'
//   e  the square a pawn has just jumped over, or null
//   h  moves by either side since a pawn moved or something was taken

export const START = {b: 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR', t: 'w', c: 'KQkq', e: null, h: 0}
export const NAMES = {p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'}
export const other = side => side === 'w' ? 'b' : 'w'
export const sideOf = p => !p || p === '.' ? null : p < 'a' ? 'w' : 'b'
export const square = i => 'abcdefgh'[i % 8] + (8 - (i >> 3))

const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]], BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ALL = [...ROOK, ...BISHOP]
// The square so many across and down from this one, or -1 off the edge.
const step = (i, [x, y]) => { const c = i % 8 + x, r = (i >> 3) + y; return c < 0 || c > 7 || r < 0 || r > 7 ? -1 : r * 8 + c }

function attacked(b, i, by) {
  const is = (j, kinds) => j >= 0 && sideOf(b[j]) === by && kinds.includes(b[j].toLowerCase())
  if (JUMPS.some(d => is(step(i, d), 'n')) || ALL.some(d => is(step(i, d), 'k'))) return true
  const back = by === 'w' ? 1 : -1
  if (is(step(i, [1, back]), 'p') || is(step(i, [-1, back]), 'p')) return true
  const seen = (lines, kinds) => lines.some(d => {
    let j = step(i, d)
    while (j >= 0 && b[j] === '.') j = step(j, d)
    return is(j, kinds)
  })
  return seen(ROOK, 'rq') || seen(BISHOP, 'bq')
}
export const kingAt = (pos, side) => pos.b.indexOf(side === 'w' ? 'K' : 'k')
export const inCheck = (pos, side = pos.t) => attacked(pos.b, kingAt(pos, side), other(side))

// Every legal move, as {f: from, t: to, p: what a pawn turns into}.
export function moves(pos) {
  const {b, t: me} = pos, them = other(me), out = []
  const add = (f, t, p) => { const m = p ? {f, t, p} : {f, t}; if (!inCheck(play(pos, m), me)) out.push(m) }
  for (let f = 0; f < 64; f++) {
    if (sideOf(b[f]) !== me) continue
    const kind = b[f].toLowerCase()
    if (kind === 'p') {
      const up = me === 'w' ? -1 : 1, home = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7
      const go = t => t >> 3 === last ? [...'qrbn'].forEach(p => add(f, t, p)) : add(f, t)
      const one = step(f, [0, up])
      if (b[one] === '.') {
        go(one)
        if (f >> 3 === home && b[one + up * 8] === '.') add(f, one + up * 8)
      }
      for (const x of [1, -1]) { const t = step(f, [x, up]); if (t >= 0 && (sideOf(b[t]) === them || t === pos.e)) go(t) }
    } else if (kind === 'n' || kind === 'k') {
      for (const d of kind === 'n' ? JUMPS : ALL) { const t = step(f, d); if (t >= 0 && sideOf(b[t]) !== me) add(f, t) }
      if (kind === 'k' && !attacked(b, f, them)) {
        // Nothing in between, and the king can't pass over a square that's attacked.
        if (pos.c.includes(me === 'w' ? 'K' : 'k') && b[f + 1] === '.' && b[f + 2] === '.' && !attacked(b, f + 1, them)) add(f, f + 2)
        if (pos.c.includes(me === 'w' ? 'Q' : 'q') && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !attacked(b, f - 1, them)) add(f, f - 2)
      }
    } else for (const d of kind === 'r' ? ROOK : kind === 'b' ? BISHOP : ALL) {
      let t = step(f, d)
      while (t >= 0 && b[t] === '.') { add(f, t); t = step(t, d) }
      if (t >= 0 && sideOf(b[t]) === them) add(f, t)
    }
  }
  return out
}

const CORNERS = {0: 'q', 4: 'kq', 7: 'k', 56: 'Q', 60: 'KQ', 63: 'K'}
// Makes a move without checking it, and gives back the new position.
export function play(pos, m) {
  const b = [...pos.b], p = b[m.f], kind = p.toLowerCase(), took = b[m.t] !== '.'
  b[m.f] = '.'
  b[m.t] = m.p ? pos.t === 'w' ? m.p.toUpperCase() : m.p : p
  if (kind === 'p' && m.t === pos.e) b[m.t + (pos.t === 'w' ? 8 : -8)] = '.'
  if (kind === 'k' && Math.abs(m.t - m.f) === 2) {
    const right = m.t > m.f
    b[(m.f + m.t) / 2] = b[right ? m.f + 3 : m.f - 4]
    b[right ? m.f + 3 : m.f - 4] = '.'
  }
  const lost = (CORNERS[m.f] || '') + (CORNERS[m.t] || '')
  return {
    b: b.join(''), t: other(pos.t), c: [...pos.c].filter(x => !lost.includes(x)).join(''),
    e: kind === 'p' && Math.abs(m.t - m.f) === 16 ? (m.f + m.t) / 2 : null, h: took || kind === 'p' ? 0 : pos.h + 1
  }
}

// Two positions are the same if you could do all the same things from them.
export const key = pos => pos.b + pos.t + pos.c + (pos.e != null && moves(pos).some(m => m.t === pos.e && pos.b[m.f].toLowerCase() === 'p') ? pos.e : '')

// True when neither side has enough left to checkmate anybody.
export function bare(b) {
  const small = [...b].flatMap((p, i) => '.kK'.includes(p) ? [] : [{p: p.toLowerCase(), dark: (i + (i >> 3)) % 2}])
  if (small.some(x => 'pqr'.includes(x.p))) return false
  return small.length < 2 || small.every(x => x.p === 'b' && x.dark === small[0].dark)
}

// Why the game is over, or null. "before" is how many times this position has now come up.
export function ending(pos, before = 1) {
  if (!moves(pos).length) return inCheck(pos) ? 'mate' : 'stalemate'
  if (bare(pos.b)) return 'bare'
  if (before >= 3) return 'repeat'
  return pos.h >= 100 ? 'fifty' : null
}

// A move the way chess players write it down, like Nf3 or exd5.
export function write(pos, m) {
  const kind = pos.b[m.f].toLowerCase(), took = pos.b[m.t] !== '.' || (kind === 'p' && m.t === pos.e), next = play(pos, m)
  let text
  if (kind === 'k' && Math.abs(m.t - m.f) === 2) text = m.t > m.f ? 'O-O' : 'O-O-O'
  else if (kind === 'p') text = (took ? square(m.f)[0] + 'x' : '') + square(m.t) + (m.p ? '=' + m.p.toUpperCase() : '')
  else {
    // If another one could have gone there too, say which it was.
    const twins = moves(pos).filter(x => x.t === m.t && x.f !== m.f && pos.b[x.f] === pos.b[m.f])
    const [file, rank] = square(m.f)
    const which = !twins.length ? '' : twins.every(x => square(x.f)[0] !== file) ? file : twins.every(x => square(x.f)[1] !== rank) ? rank : file + rank
    text = kind.toUpperCase() + which + (took ? 'x' : '') + square(m.t)
  }
  return text + (inCheck(next) ? moves(next).length ? '+' : '#' : '')
}
