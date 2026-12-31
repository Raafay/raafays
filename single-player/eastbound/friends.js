// The screens for riding with friends: who is in the lobby, what the host has picked, and the window where the host picks it.
// main.js runs the ride itself, lobby.js the connection.
import { ROADS } from './stops.js'
import { places, ends, trip, find } from './places.js'
import { PAINTS } from './film.js'
import { plate, check } from './plates.js'
import { named } from './pack.js'
const $ = (q, box = document) => box.querySelector(q), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e }
export const LEAST = { race: 8000, easy: 900 }, MOST = 100 // the shortest ride of each kind in metres, and riders in a lobby. server/lobby/rules.js has the same
export const far = m => { const n = m / 1609.344; return n < 10 ? n.toFixed(1) : String(Math.round(n)) }

// The three roads as a row of buttons, and two lists of places to ride from and to. The start screen uses them as well.
export const roadButtons = (box, on, pick) => box.replaceChildren(...Object.entries(ROADS).map(([k, r]) => { const b = el('button', { className: r.label[0] === 'M' ? '' : 'green', textContent: r.label, onclick: () => pick(k) }); b.type = 'button'; b.setAttribute('aria-label', `${r.label}, ${r.name}`); b.setAttribute('aria-pressed', k === on); return b }))
export function placeLists(from, to, road, way, least) {
  const fill = (box, list, on) => { const parts = new Map(); for (const p of list) (parts.get(p.part) || parts.set(p.part, []).get(p.part)).push(p); box.replaceChildren(...[...parts].map(([label, all]) => { const g = document.createElement('optgroup'); g.label = label; g.append(...all.map(p => new Option([p.ref, p.name].filter(Boolean).join(' ') + (p.also ? `, ${p.also}` : ''), p.id, false, p.id === on.id))); return g })) }
  fill(from, places(road).filter(p => ends(road, p, least).length), way.from); fill(to, ends(road, way.from, least), way.to)
}
// The best thing to call somebody: their number plate if they have one.
export const badge = r => r.plate && !check(r.plate).say ? plate(r.plate, { small: true }) : el('span', { textContent: named(r) })

export class Friends {
  // act: { choose, start, invite, leave, remove, enter }, what to do when something is pressed.
  constructor(act) {
    Object.assign(this, { act, state: null, open: false }); this.box = $('#lobby'); this.plan = $('#planner')
    $('#plan').addEventListener('click', () => this.planning()); $('#setoff').addEventListener('click', () => this.go()); $('#invite').addEventListener('click', () => act.invite()); for (const q of ['#unlobby', '#lobbyleave']) $(q).addEventListener('click', () => act.leave())
    for (const b of $('#kind').children) b.addEventListener('click', () => this.pick({ race: b.dataset.kind === 'race' })); for (const k of ['from', 'to']) $(`#plan${k}`).addEventListener('change', e => this.pick(k === 'from' ? { from: e.target.value } : { to: e.target.value }))
    $('#fewer').addEventListener('click', () => this.pick({ need: Math.max(2, this.set.need - 1) })); $('#more').addEventListener('click', () => this.pick({ need: Math.min(MOST, this.set.need + 1) }))
    for (const q of ['.shut', '.main']) $(q, this.plan).addEventListener('click', () => this.plan.close()); this.plan.addEventListener('click', e => { if (e.target === this.plan) this.plan.close() })
  }
  show(on) { this.open = on; this.box.hidden = !on; if (!on && this.plan.open) this.plan.close(); if (on) this.draw(this.state) }
  get hosting() { return !!this.state && this.state.host === this.state.you }

  // The host picks something. It shows straight away, and the lobby puts right anything that can't be ridden.
  pick(change) { const s = this.set = { ...this.set, ...change }, w = trip(s.road, s.from, s.to, s.race ? LEAST.race : LEAST.easy); s.from = w.from.id; s.to = w.to.id; this.dials(); this.act.choose(s) }
  planning() { if (!this.hosting) return; this.set = { ...this.state.set }; this.dials(); this.plan.showModal(); $('.main', this.plan).focus({ preventScroll: true }) }
  dials() {
    const s = this.set, w = trip(s.road, s.from, s.to, s.race ? LEAST.race : LEAST.easy); for (const b of $('#kind').children) b.setAttribute('aria-pressed', (b.dataset.kind === 'race') === s.race)
    roadButtons($('#planroads'), s.road, road => this.pick({ road, from: '', to: '' })); placeLists($('#planfrom'), $('#planto'), s.road, w, s.race ? LEAST.race : LEAST.easy); $('#needed').hidden = !s.race; $('#needed b').textContent = s.need; $('#fewer').disabled = s.need <= 2; $('#more').disabled = s.need >= MOST
    $('#planfar').textContent = s.race ? `${far(w.far)} miles. The shortest race is 5 miles.` : `${far(w.far)} miles, with nothing to win. Friends can join on the way.`
  }

  // Everything on the lobby screen, from what the lobby last said.
  draw(m) {
    this.state = m; if (!m) return; const mine = this.hosting, S = m.set, w = trip(S.road, S.from, S.to, S.race ? LEAST.race : LEAST.easy), here = m.riders.filter(r => r.on), on = m.ride && !m.ride.over ? m.ride : null, host = m.riders.find(r => r.id === m.host), short = S.race ? S.need - here.length : 0
    $('#lobbycode').textContent = m.code; const riding = new Set(on ? on.who.filter(q => !q.end && !q.out).map(q => q.id) : [])
    const rank = r => (r.id === m.you ? 0 : r.id === m.host ? 1 : r.on ? 2 : 3), list = [...m.riders].sort((a, b) => rank(a) - rank(b) || a.at - b.at)
    $('#riders').replaceChildren(...list.map(r => {
      const dot = el('i'), you = r.id === m.you, tag = you ? (mine ? 'You, host' : 'You') : r.id === m.host ? 'Host' : !r.on ? 'Away' : riding.has(r.id) ? 'Riding' : ''; dot.style.setProperty('--coat', (PAINTS[r.coat] || PAINTS.black).css)
      const inside = [dot, badge(r), tag && el('small', { textContent: tag })], li = el('li', { className: r.on ? '' : 'away' }); if (mine && !you) { const b = el('button', { onclick: () => { if (b.dataset.sure) return this.act.remove(r); b.dataset.sure = 1; b.append(el('small', { className: 'sure', textContent: 'Take out?' })); setTimeout(() => { delete b.dataset.sure; b.querySelector('.sure')?.remove() }, 3500) } }, ...inside); b.setAttribute('aria-label', `${named(r)}. Take out of the lobby`); li.append(b) } else li.append(el('span', {}, ...inside)); return li
    })); $('#riders').classList.toggle('many', m.riders.length > 6)
    const n = here.length; $('#howmany').textContent = n === 1 ? 'Just you so far. Send your friends the link.' : `${n} riders`
    const p = $('#plan'); p.disabled = !mine; $('b', p).textContent = `${S.race ? 'Race' : 'Ride'} from ${w.from.name} to ${w.to.name}`; $('small', p).textContent = `${ROADS[S.road].label}, ${far(w.far)} miles${S.race ? `, needs ${S.need} riders` : ', casual'}`; $('em', p).hidden = !mine
    const go = $('#setoff'), into = on && !on.race && !riding.has(m.you), label = into ? 'Join in' : on ? (mine ? 'Start again' : 'On the road') : S.race ? 'Start race' : 'Set off'
    $('span', go).textContent = label; $('small', go).textContent = into ? `${riding.size} riding now` : on ? on.race && !mine ? 'You\u2019re in the next one' : `${riding.size} still riding` : !mine ? `Waiting for ${host ? named(host) : 'the host'}` : short > 0 ? `Waiting for ${short} more` : ''; $('small', go).hidden = !$('small', go).textContent; go.disabled = into ? false : !mine || short > 0; go.dataset.does = into ? 'enter' : 'start'
  }
  go() { const t = performance.now(); if (t - (this.pressed || -9e9) < 1500) return; this.pressed = t; this.act[$('#setoff').dataset.does]() }
}

// The board after a ride: everybody in order, with their time, or how far they still have to go.
export function results(state, rows, { race, to }) {
  const box = el('div', { className: 'pl-board pack' }), list = el('ol'); let place = 0; for (const q of rows) {
    const r = state.riders.find(r => r.id === q.id); if (!r && !q.end) continue; const who = r || { id: q.id }, dot = el('i'); dot.style.setProperty('--coat', (PAINTS[who.coat] || PAINTS.black).css); if (q.end) place++
    list.append(el('li', { className: q.id === state.you ? 'me' : '' }, el('b', { textContent: q.end && race ? place : '' }), dot, badge(who), el('em', { textContent: q.end ? race ? q.time : 'There' : q.out ? 'Left' : `${far(Math.max(0, to - q.s))} mi to go` })))
  } box.append(list); return box
}
