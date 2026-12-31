// Paints the road signs. They follow the real layouts: white on blue for motorways, black on yellow for works.
import { gl, texture } from './gl.js'
const CELL = 512, GRID = 4, SIZE = CELL * GRID
const GREEN = '#00693c', YELLOW = '#ffd200', BLUE = '#0b5fae', WORDS = [['THINK BIKE', 'CHECK MIRRORS'], ['TIREDNESS KILLS', 'TAKE A BREAK'], ['SPRAY', 'SLOW DOWN'], ['QUEUE AHEAD', 'SLOW DOWN'], ['DON\'T DRIVE', 'TIRED'], ['STRONG WINDS', 'SLOW DOWN']]

export class Signs {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = CELL; this.g = this.c.getContext('2d', { willReadFrequently: false })
    const blank = document.createElement('canvas'); blank.width = blank.height = SIZE; const b = blank.getContext('2d'); b.fillStyle = BLUE; b.fillRect(0, 0, SIZE, SIZE)
    this.t = texture(blank, { srgb: true, aniso: 8 }); this.slots = new Map(); this.free = Array.from({ length: GRID * GRID }, (_, i) => i); this.clock = 0
  }
  // Where on the sheet a sign lives, painting it first if it is new. Signs left behind give up their place.
  place(art) {
    const key = JSON.stringify(art), had = this.slots.get(key); this.clock++
    if (had) { had.used = this.clock; return had.at }
    let i = this.free.pop()
    if (i === undefined) { let old; for (const [k, v] of this.slots) if (!old || v.used < old[1].used) old = [k, v]; i = old[1].i; this.slots.delete(old[0]) }
    const g = this.g, x = i % GRID, y = Math.floor(i / GRID); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1
    const lit = this.paint(g, art); gl.bindTexture(gl.TEXTURE_2D, this.t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x * CELL, y * CELL, gl.RGBA, gl.UNSIGNED_BYTE, this.c); gl.generateMipmap(gl.TEXTURE_2D)
    const e = 1.5 / SIZE, at = { uv: [x / GRID + e, y / GRID + e, 1 / GRID - 2 * e, 1 / GRID - 2 * e], lit }; this.slots.set(key, { i, used: this.clock, at }); return at
  }
  // Every sign fills the whole square; the board it goes on has the right proportions, so letters are drawn stretched to match.
  paint(g, a) {
    const panel = (w, h, back, edge = '#fff') => { g.setTransform(CELL / w, 0, 0, CELL / h, 0, 0); g.fillStyle = edge; g.fillRect(0, 0, w, h); g.fillStyle = back; const m = .055; g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, .16); g.fill() }
    const text = (t, x, y, size, col = '#fff', al = 'left', max) => { g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.font = '700 100px Signs'; const k = max ? Math.min(1, max / (g.measureText(t).width * size / 100)) : 1; g.scale(k, 1); g.fillText(t, 0, 0); g.restore() }
    if (a.type === 'ahead' || a.type === 'here') { // junction ahead: its number, the roads it leads to and where they go
      const n = Math.max(1, a.to.length), h = 1.35 + .72 * n + (a.dist ? .95 : .60), w = Math.min(7.4, Math.max(4.6, .46 * Math.max(8, ...a.to.map(t => t.length)) + 1)), back = a.green ? GREEN : BLUE, num = a.green ? YELLOW : '#fff'; panel(w, h, back); let x = .36
      if (a.j) { const q = .42 + a.j.length * .30; g.fillStyle = '#111'; g.beginPath(); g.roundRect(.34, .30, q, .68, .06); g.fill(); text(a.j, .34 + q / 2, .82, .60, '#fff', 'center', q - .16); x = .34 + q + .26 }
      if (a.roads.length) text(a.roads.join('  '), x, .82, .58, num, 'left', w - x - .3); else if (!a.j && a.name) text(a.name, x, .82, .52, '#fff', 'left', w - .7)
      a.to.forEach((t, i) => text(t, .36, 1.66 + i * .72, .66, '#fff', 'left', w - (a.dist ? .7 : 1.5))); if (a.dist) text(a.dist, .36, h - .32, .70)
      const ax = w - .72, ay = h - .36; g.strokeStyle = '#fff'; g.lineWidth = .15; g.beginPath(); if (a.dist) { g.moveTo(ax + .1, ay); g.lineTo(ax + .1, ay - .62); g.moveTo(ax + .1, ay - .2); g.lineTo(ax - .28, ay - .56) } else { g.moveTo(ax + .28, ay); g.lineTo(ax - .34, ay - .74); g.moveTo(ax - .36, ay - .30); g.lineTo(ax - .36, ay - .78); g.lineTo(ax + .08, ay - .78) } g.stroke(); return 0
    }
    if (a.type === 'where') { const w = 3.8, h = 1.9, q = a.green ? YELLOW : '#fff'; panel(w, h, a.green ? GREEN : BLUE); text(a.road, w / 2, .84, .62, q, 'center'); text(a.name, w / 2, 1.50, .46, '#fff', 'center', 3.3); return 0 }
    if (a.type === 'round') { // speed limits: a number in a red ring, or the black stripe that means the national limit
      g.setTransform(CELL / 2, 0, 0, CELL / 2, 0, 0); g.fillStyle = '#6d7174'; g.fillRect(0, 0, 2, 2); g.fillStyle = '#fff'; g.beginPath(); g.arc(1, 1, .97, 0, 7); g.fill()
      if (a.n >= 70) { g.save(); g.beginPath(); g.arc(1, 1, .93, 0, 7); g.clip(); g.strokeStyle = '#111'; g.lineWidth = .32; g.beginPath(); g.moveTo(.1, 1.9); g.lineTo(1.9, .1); g.stroke(); g.restore() } else { g.strokeStyle = '#c8102e'; g.lineWidth = .22; g.beginPath(); g.arc(1, 1, .84, 0, 7); g.stroke(); text(String(a.n), 1, 1.30, .86, '#111', 'center') } return 0
    }
    if (a.type === 'fuel') { const w = 2.6, h = 2.4; panel(w, h, a.blue ? BLUE : GREEN); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(.32, .34, .98, 1.02, .07); g.fill(); g.save(); g.translate(.80, .85); g.fillStyle = g.strokeStyle = '#111'; g.fillRect(-.28, -.34, .34, .68); g.fillStyle = '#fff'; g.fillRect(-.22, -.27, .22, .20); g.lineWidth = .06; g.beginPath(); g.moveTo(.06, .18); g.lineTo(.19, .18); g.lineTo(.25, -.18); g.lineTo(.12, -.31); g.stroke(); g.restore(); text('Fuel', 1.46, 1.06, .48); text(a.name, w / 2, 1.78, .34, '#fff', 'center', 2.3); if (a.dist) text(a.dist, w / 2, 2.18, .30, '#fff', 'center'); return 0 }
    if (a.type === 'dist') { const w = 4.2, h = a.rows.length > 1 ? 2.7 : 1.9; panel(w, h, BLUE); text('M62', .34, .82, .60); a.rows.forEach(([t, d], i) => { text(t, .34, 1.60 + i * .74, .66); text(String(d), w - .36, 1.60 + i * .74, .66, '#fff', 'right') }); return 0 }
    if (a.type === 'services') {
      const w = 4.6, h = 3.4; panel(w, h, BLUE); text('Services', w / 2, .86, .62, '#fff', 'center'); text(a.name, w / 2, 1.52, .50, '#fff', 'center', 4.1)
      const box = (x, f) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, 1.86, .98, .98, .08); g.fill(); g.save(); g.translate(x + .49, 2.35); g.fillStyle = g.strokeStyle = '#111'; f(); g.restore() }
      box(.52, () => { g.fillRect(-.26, -.32, .30, .62); g.fillStyle = '#fff'; g.fillRect(-.20, -.25, .18, .17); g.lineWidth = .06; g.beginPath(); g.moveTo(.04, .16); g.lineTo(.16, .16); g.lineTo(.22, -.16); g.lineTo(.10, -.28); g.stroke() })
      box(1.81, () => { g.lineWidth = .055; for (const x of [-.20, -.13, -.06]) { g.beginPath(); g.moveTo(x, -.32); g.lineTo(x, -.12); g.stroke() } g.fillRect(-.17, -.14, .08, .46); g.beginPath(); g.ellipse(.16, -.16, .08, .17, 0, 0, 7); g.fill(); g.fillRect(.13, -.14, .06, .46) })
      box(3.10, () => { g.beginPath(); g.moveTo(-.26, -.12); g.lineTo(.18, -.12); g.lineTo(.12, .26); g.lineTo(-.20, .26); g.fill(); g.lineWidth = .05; g.beginPath(); g.arc(.18, .02, .10, -1.5, 1.6); g.stroke(); g.lineWidth = .035; for (const x of [-.14, .0]) { g.beginPath(); g.moveTo(x, -.18); g.bezierCurveTo(x - .06, -.24, x + .06, -.28, x, -.35); g.stroke() } })
      if (a.dist) text(a.dist, w / 2, 3.20, .30, '#fff', 'center'); return 0
    }
    if (a.type === 'summit') { const w = 4.8, h = 3.1; panel(w, h, BLUE); g.fillStyle = '#fff'; g.fillRect(.055, .90, w - .11, .06); text('M62 Summit', w / 2, .68, .50, '#fff', 'center', 4.3); text('Highest motorway', w / 2, 1.52, .47, '#fff', 'center', 4.3); text('in England', w / 2, 2.10, .47, '#fff', 'center'); text('372 m (1221 feet)', w / 2, 2.70, .47, '#fff', 'center', 4.3); return 0 }
    if (a.type === 'count') { const w = 1.05, h = 1.7; panel(w, h, BLUE); g.strokeStyle = '#fff'; g.lineWidth = .17; for (let i = 0; i < a.n; i++) { const y = 1.34 - i * .40; g.beginPath(); g.moveTo(.18, y + .12); g.lineTo(.87, y - .24); g.stroke() } return 0 }
    if (a.type === 'words' || a.type === 'say') { // amber dots on black
      const rows = a.rows || WORDS[a.n % WORDS.length]; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050505'; g.fillRect(0, 0, CELL, CELL); g.save(); g.scale(CELL / 5.2, CELL / 2.0); rows.forEach((t, i) => text(t, 2.6, .86 + i * .74, .60, '#ffb000', 'center', 4.7)); g.restore()
      g.setTransform(CELL / 5.2, 0, 0, CELL / 2.0, 0, 0); rows.forEach((t, i) => text(t, 2.6, .88 + i * .76, .62, '#ffb000', 'center', 4.8)); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = 'rgba(5,5,5,.55)'; g.lineWidth = 1.6
      for (let i = 0; i < CELL; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, CELL); g.stroke() } for (let i = 0; i < CELL; i += 9) { g.beginPath(); g.moveTo(0, i); g.lineTo(CELL, i); g.stroke() } return 1
    }
    if (a.type === 'limit') { g.setTransform(CELL / 2, 0, 0, CELL / 2, 0, 0); g.fillStyle = '#050505'; g.fillRect(0, 0, 2, 2); if (a.n) { g.strokeStyle = '#f01810'; g.lineWidth = .17; g.beginPath(); g.arc(1, 1, .72, 0, 7); g.stroke(); text(String(a.n), 1, 1.30, .84, '#fff', 'center') } return 1 }
    if (a.type === 'shut') { g.setTransform(CELL / 2, 0, 0, CELL / 2, 0, 0); g.fillStyle = '#050505'; g.fillRect(0, 0, 2, 2); g.strokeStyle = '#f01810'; g.lineWidth = .24; g.beginPath(); g.moveTo(.42, .42); g.lineTo(1.58, 1.58); g.moveTo(1.58, .42); g.lineTo(.42, 1.58); g.stroke(); return 1 }
    if (a.type === 'works') { // a triangle on yellow, with the lane that is closed
      const w = 3.2, h = 3.6; panel(w, h, '#ffd200', '#111'); g.fillStyle = '#d3141a'; g.beginPath(); g.moveTo(1.6, .28); g.lineTo(2.62, 2.04); g.lineTo(.58, 2.04); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1.6, .72); g.lineTo(2.24, 1.84); g.lineTo(.96, 1.84); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(1.55, 1.14, .10, 0, 7); g.fill(); g.lineWidth = .11; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(1.5, 1.26); g.lineTo(1.38, 1.76); g.moveTo(1.5, 1.32); g.lineTo(1.84, 1.62); g.stroke(); g.beginPath(); g.moveTo(1.78, 1.78); g.quadraticCurveTo(1.96, 1.5, 2.12, 1.78); g.fill()
      text(a.line1, w / 2, 2.62, .46, '#111', 'center', 2.8); text(a.line2, w / 2, 3.20, .46, '#111', 'center', 2.8); return 0
    }
    if (a.type === 'narrows') { // fewer lanes ahead: the left one runs into the next
      const w = 3.2, h = 3.0; panel(w, h, a.green ? GREEN : BLUE); g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = .16; const n = a.n, gap = Math.min(.85, 2.3 / n), at = i => 1.6 + (i - (n - 1) / 2) * gap, tip = i => { g.beginPath(); g.moveTo(at(i), .22); g.lineTo(at(i) - .22, .66); g.lineTo(at(i) + .22, .66); g.fill() }
      for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(at(i), 2.28); g.lineTo(at(i), .55); g.stroke(); tip(i) } g.beginPath(); g.moveTo(at(0), 2.28); g.lineTo(at(0), 1.75); g.lineTo(at(1), 1.15); g.stroke(); text(a.dist, w / 2, 2.78, .36, '#fff', 'center'); return 0
    }
    if (a.type === 'chevron') { // white arrows on black, pointing the way the road goes
      const w = 2.4, h = 1; g.setTransform(CELL / w, 0, 0, CELL / h, 0, 0); g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; if (a.left) g.transform(-1, 0, 0, 1, w, 0); for (const x of [.14, .86, 1.58]) { g.beginPath(); g.moveTo(x, .06); g.lineTo(x + .34, .06); g.lineTo(x + .72, .5); g.lineTo(x + .34, .94); g.lineTo(x, .94); g.lineTo(x + .38, .5); g.fill() } return 0
    }
    if (a.type === 'bend') { // a sharp bend, on yellow so that it is seen from a long way back
      const w = 2.1, h = 2.9; panel(w, h, '#ffd200', '#111'); g.lineJoin = 'round'; g.fillStyle = '#d3141a'; g.beginPath(); g.moveTo(1.05, .20); g.lineTo(1.94, 1.74); g.lineTo(.16, 1.74); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1.05, .58); g.lineTo(1.63, 1.57); g.lineTo(.47, 1.57); g.fill()
      g.save(); if (a.left) g.transform(-1, 0, 0, 1, w, 0); g.strokeStyle = g.fillStyle = '#111'; g.lineWidth = .15; g.beginPath(); g.moveTo(.96, 1.50); g.lineTo(.96, 1.24); g.quadraticCurveTo(.96, 1.06, 1.12, 1.06); g.stroke(); g.beginPath(); g.moveTo(1.10, .87); g.lineTo(1.36, 1.06); g.lineTo(1.10, 1.25); g.fill(); g.restore()
      g.fillStyle = '#d3141a'; g.beginPath(); g.roundRect(.16, 1.90, 1.78, .84, .07); g.fill(); text('Reduce', w / 2, 2.27, .37, '#fff', 'center', 1.6); text('speed now', w / 2, 2.62, .37, '#fff', 'center', 1.6); return 0
    }
    if (a.type === 'closed') { // lanes shown from above, one of them stopped
      const w = 3.2, h = 2.6; panel(w, h, '#d3141a'); g.strokeStyle = '#fff'; const n = a.n || 3, gap = Math.min(.8, 2.4 / n); for (let i = 0; i < n; i++) { const x = 1.6 + (i - (n - 1) / 2) * gap; g.lineWidth = .15; if (i === a.lane) { g.beginPath(); g.moveTo(x, 2.3); g.lineTo(x, 1.1); g.stroke(); g.lineWidth = .22; g.beginPath(); g.moveTo(x - .28, 1.05); g.lineTo(x + .28, 1.05); g.stroke() } else { g.beginPath(); g.moveTo(x, 2.3); g.lineTo(x, .55); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, .26); g.lineTo(x - .22, .68); g.lineTo(x + .22, .68); g.fill() } } return 0
    }
    return 0
  }
}
