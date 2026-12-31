// What happens in a lobby: who is in it, what the host has picked, and how a ride begins and ends.
// Nothing in here talks to a phone, so the tests can run it by itself. worker.js does the talking.
import { trip } from '../../places.js'
import { ROADS } from '../../stops.js'

export const MOST = 100                                   // riders in one lobby. It is what one small server can pass around ten times a second
export const LEAST = { race: 8000, easy: 900 }            // the shortest race is 5 miles, in metres. A casual ride can be as short as a chilled one
export const COATS = ['black', 'white', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'], BIKES = ['sport', 'super']
const COUNT = 7000                                        // from pressing Start to GO: time to hear about it, line up and count down
const AWAY = { lobby: 90e3, ride: 300e3, host: 20e3 }     // how long somebody's place is kept when their phone goes quiet, and how long a lobby waits for its host
export const LIFE = 12 * 3600e3                           // a lobby nobody touches is deleted after this long, so a link can be sent round in the afternoon for the evening
const FASTEST = 112                                       // metres a second, a little over what the quicker bike can do
export class Oops extends Error { constructor(text, why) { super(text); this.why = why } } // why: when there is no point in staying

const least = race => race ? LEAST.race : LEAST.easy, whole = (n, a, b) => Math.max(a, Math.min(b, Math.round(+n) || a))
// Anything that can't be ridden is put right: a place that isn't on that road, or a race that is too short.
function plan({ race, road, from, to, need } = {}) {
  road = Object.hasOwn(ROADS, String(road)) ? road : 'm62'; race = race !== false; const w = trip(road, from, to, least(race)); return { race, road, from: w.from.id, to: w.to.id, need: whole(need, 2, MOST) }
}
const PLATE = /^[A-Z0-9]{2,7}$/, look = ({ plate, coat, bike } = {}) => ({ plate: typeof plate === 'string' && PLATE.test(plate) ? plate : null, coat: COATS.includes(coat) ? coat : 'black', bike: BIKES.includes(bike) ? bike : 'sport' })

// A plate belongs to one phone, and the ranking keeps the list (road_plates, in ../worker.js). A phone proves which one it is with its key, which is
// scrambled here the same way as there. Gives back the plate if it is theirs, and the scrambled key, so that no two phones can show the same plate.
export async function vouch(db, { plate, key }) {
  if (typeof plate !== 'string' || !PLATE.test(plate) || !/^[0-9a-f]{32}$/.test(key)) return { plate: null, phone: null }; const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('roads key ' + key)), phone = [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, '0')).join('').slice(0, 32)
  return { plate: await db.prepare('SELECT 1 AS ok FROM road_plates WHERE plate = ?1 AND owner = ?2').bind(plate, phone).first() ? plate : null, phone }
}
// If a plate has just moved to this phone, whoever was riding under it here goes on without.
function wear(room, me, phone) { if (phone) me.phone = phone; if (me.plate) for (const r of room.riders) if (r.plate === me.plate && r.phone !== me.phone) r.plate = null }

export const open = (code, now, set) => ({ code, made: now, touched: now, host: 0, founder: null, removed: [], riders: [], set: plan({ road: 'm62', from: 'j12', to: 'j26', ...set }), ride: null })
export const find = (room, id) => room.riders.find(r => r.id === id)
export const here = room => room.riders.filter(r => r.on)
const mine = (room, me) => room.ride && !room.ride.over && room.ride.who.find(q => q.id === me.id)
const hosting = (room, me) => { if (room.host !== me.id) throw new Oops('Only the host can do that.') }

// Takes a place in the lobby, or takes up the one this phone already has. Whoever made the lobby is its host whenever they are here.
export function join(room, { token, ...how }, now) {
  if (room.removed.includes(token)) throw new Oops('The host took you out of this lobby.', 'removed'); let me = room.riders.find(r => r.token === token)
  if (!me) {
    if (room.riders.length >= MOST) throw new Oops(`This lobby is full. It holds ${MOST} riders.`, 'full'); let id = 1; while (find(room, id)) id++
    me = { id, token, at: now }; room.riders.push(me)
  }
  Object.assign(me, look(how), { on: true, seen: now }); wear(room, me, how.phone); room.founder ||= token; if (token === room.founder || !find(room, room.host)) room.host = me.id; room.touched = now; return me
}
export function dress(room, me, how, now) { Object.assign(me, look({ ...me, ...how })); wear(room, me, how.phone); room.touched = now }
export function choose(room, me, set, now) { hosting(room, me); room.set = plan({ ...room.set, ...set }); room.touched = now }

export function start(room, me, now, rand) {
  hosting(room, me); const S = room.set, n = here(room).length; if (S.race && n < S.need) throw new Oops(`Waiting for ${S.need - n} more.`)
  const line = room.riders.map(r => r.id); for (let i = line.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [line[i], line[j]] = [line[j], line[i]] } // who starts where
  room.ride = { n: (room.ride?.n || 0) + 1, seed: Math.floor(rand() * 2 ** 31), go: now + COUNT, race: S.race, road: S.road, from: S.from, to: S.to, far: Math.round(trip(S.road, S.from, S.to, least(S.race)).far), over: false, who: line.map(id => ({ id, end: 0, out: false })) }; room.touched = now
}
// Joins a casual ride that is already under way, or goes back to it. Nobody can drop into the middle of a race.
export function enter(room, me, now) {
  const r = room.ride; if (!r || r.over) throw new Oops('That ride has finished.'); if (r.race) throw new Oops('The race has started. You\u2019re in the next one.')
  const q = mine(room, me); if (q) { q.out = false; q.end = 0 } else r.who.push({ id: me.id, end: 0, out: false, late: true }); room.touched = now
}
// Somebody has crossed the line. `heard` is when their phone last said where it was, so that one that was out of reach at the finish can still say so later.
export function finish(room, me, ms, now, heard = now) {
  const q = mine(room, me), r = room.ride; if (!q || q.end || q.out) return false; const took = Math.max(1, now - r.go); if (r.race && took < (r.far - 400) / FASTEST * 1000) throw new Oops('That finish could not be checked.') // on a casual ride, somebody can be brought up to their friends
  q.end = whole(ms, Math.max(1, Math.min(heard, now) - r.go - 4000), took); room.touched = now; settle(room); return true
}
export function stop(room, me, now) { const q = mine(room, me); if (!q || q.end || q.out) return false; q.out = true; room.touched = now; settle(room); return true }
const settle = room => { const r = room.ride; if (r && !r.over && r.who.every(q => q.end || q.out)) r.over = true }

export function leave(room, me, now) { gone(room, me); room.touched = now }
export function remove(room, me, id, now) { hosting(room, me); const r = find(room, id); if (!r || r === me) return null; room.removed = [...room.removed, r.token].slice(-60); gone(room, r); room.touched = now; return r }
function gone(room, r) { const q = mine(room, r); room.riders = room.riders.filter(o => o !== r); if (q && !q.end) { q.out = true; settle(room) } if (room.host === r.id) pass(room) }
function pass(room) { const next = here(room).sort((a, b) => a.at - b.at)[0] || room.riders[0]; room.host = next ? next.id : 0 }

// Phones that have gone quiet give up their places in the end, and a host who has gone hands over. Says when to look again.
export function tidy(room, now) {
  let next = room.touched + LIFE; const riding = r => { const q = mine(room, r); return q && !q.end && !q.out }
  for (const r of [...room.riders]) if (!r.on) { const until = r.seen + (riding(r) ? AWAY.ride : AWAY.lobby); if (now >= until) gone(room, r); else next = Math.min(next, until) }
  const h = find(room, room.host); if (h && !h.on && here(room).length) { const until = h.seen + AWAY.host; if (now >= until) pass(room); else next = Math.min(next, until) } return next
}

// What a phone is told. Nobody is ever sent anything that stands for somebody else's phone.
export const view = (room, me, now) => ({
  t: 'lobby', now, code: room.code, you: me.id, host: room.host, set: room.set, riders: room.riders.map(({ id, plate, coat, bike, on, at }) => ({ id, plate, coat, bike, on, at })),
  ride: room.ride && { ...room.ride, who: room.ride.who.map(q => ({ ...q })) }
})
