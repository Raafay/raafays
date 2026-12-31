// The course plan: the ring from above, the way round, the next fence and you.
const X = 50, Z = 32
export class Plan {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.still = document.createElement('canvas') }
  size() { const r = Math.min(3, devicePixelRatio || 1), w = this.c.clientWidth || 128, k = w / (X * 2 + 6); this.k = k * r; this.w = Math.round(w * r); this.h = Math.round((Z * 2 + 6) * this.k); for (const c of [this.c, this.still]) { c.width = this.w; c.height = this.h } this.c.style.height = this.h / r + 'px'; this.r = r; if (this.course) this.set(this.course) }
  at(x, z) { return [(x + X + 3) * this.k, (z + Z + 3) * this.k] }
  bar(g, f, colour, wide) { const s = Math.sin(f.heading), c = Math.cos(f.heading), m = f.spread / 2, x = f.x + s * m, z = f.z + c * m, w = 2.5; g.strokeStyle = colour; g.lineWidth = wide * this.k; g.lineCap = 'butt'; g.beginPath(); g.moveTo(...this.at(x + c * w, z - s * w)); g.lineTo(...this.at(x - c * w, z + s * w)); g.stroke() }
  set(course) {
    this.course = course; if (!this.k) return this.size(); const g = this.still.getContext('2d'); g.clearRect(0, 0, this.w, this.h); g.beginPath(); g.roundRect(...this.at(-X - 1.5, -Z - 1.5), (X * 2 + 3) * this.k, (Z * 2 + 3) * this.k, 5 * this.k); g.fillStyle = 'rgba(16,20,16,.42)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .7 * this.k; g.stroke()
    if (!course) return; g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = .7 * this.k; g.lineJoin = 'round'; g.beginPath(); course.path.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...this.at(p.x, p.z))); g.stroke(); for (const f of [...course.fences, course.joker]) this.bar(g, f, 'rgba(255,255,255,.8)', f.spread > .5 ? 2.2 : 1.3)
  }
  draw(s, next, joker, others) {
    const g = this.g, k = this.k; if (!k) return; g.clearRect(0, 0, this.w, this.h); g.drawImage(this.still, 0, 0)
    for (const f of joker ? [next, joker] : next ? [next] : []) { this.bar(g, f, '#ff4a4f', 3); const m = 6.4, [x, y] = this.at(f.x + Math.sin(f.heading) * (f.spread + m), f.z + Math.cos(f.heading) * (f.spread + m)); g.fillStyle = '#fff'; g.font = `700 ${Math.round(7.4 * k)}px "Libre Franklin", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.joker ? 'J' : f.n, Math.max(5 * k, Math.min(this.w - 5 * k, x)), Math.max(5 * k, Math.min(this.h - 5 * k, y))) }
    if (others) for (const o of others) { g.fillStyle = 'rgba(255,214,120,.95)'; g.beginPath(); g.arc(...this.at(o.x, o.z), 1.5 * k, 0, 7); g.fill() }
    const [x, y] = this.at(s.x, s.z); g.save(); g.translate(x, y); g.rotate(Math.PI - s.heading); g.fillStyle = '#ffd447'; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = .6 * k; g.beginPath(); g.moveTo(0, -4 * k); g.lineTo(2.5 * k, 3 * k); g.lineTo(0, 1.7 * k); g.lineTo(-2.5 * k, 3 * k); g.closePath(); g.fill(); g.stroke(); g.restore()
  }
}
