// The games in a lobby: tag, and hide and seek. The server says who is chasing and who has been caught. This puts everybody in their places,
// shows what is going on, and tells the server when I've reached somebody.
import { GAMES, NEIGHS } from 'kit/net'
import { picture, called, HAND, EYE } from './balloons.js'
import * as ui from './ui.js'
const { $, make: el, toast, say } = ui, clamp = (v, a, b) => v < a ? a : v > b ? b : v, clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
export const INFO = {
  tag: { name: 'Tag', mark: HAND, line: 'One of you chases. If you\'re caught, it\'s your turn.' },
  hide: { name: 'Hide and seek', mark: EYE, line: 'One of you counts to 25 while the rest hide.' }
}
export const icon = kind => { const e = picture(0, INFO[kind].mark); e.classList.add('icon'); return e }

// The open ground between the ring and the lane has room for everybody, in rows of seven. This is place number i.
export const row = (i, x = 78) => ({ x: x - Math.floor(i / 7) * 3.4, z: [0, 1, -1, 2, -2, 3, -3][i % 7] * 2.3, heading: Math.PI / 2 })

export function games(g, club) { // g: what main.js shares. club: { room, others, sheet, back }
  const { S, horse, place, eye, sound } = g, box = $('#game'), cover = $('#cover'), number = $('#cover b'); let set = 0, wait = 0, beep = 0, neighed = -1, peeping = false, status = ''
  const name = id => { const r = club.room.riders.get(id); return r ? called(r) : 'Somebody' }, on = () => [...club.room.game.who].filter(([id, a]) => a.on && club.room.riders.has(id)).map(([id]) => id), buzz = ms => { try { navigator.vibrate?.(ms) } catch { } }

  // Where I start. In tag everybody is spread round the ring, facing out, with whoever is on in the middle. For hide and seek it's the open ground by the gate, with whoever is looking at the back.
  function spot() {
    const r = club.room, { kind, who } = r.game, me = who.get(r.me), ids = [...who.keys()].sort((a, b) => a - b), mine = ids.filter(id => who.get(id).on === me.on), i = mine.indexOf(r.me), n = mine.length
    if (kind === 'hide') return { ...row(i, me.on ? 84 : 76), heading: -Math.PI / 2 }
    if (me.on) return { x: (i - (n - 1) / 2) * 3, z: 0, heading: Math.PI / 2 }; const a = (i + .5) / n * Math.PI * 2, wide = n > 12 && i % 2 ? .66 : 1; return { x: Math.sin(a) * 34 * wide, z: Math.cos(a) * 21 * wide, heading: Math.atan2(Math.sin(a) * 34, Math.cos(a) * 21) }
  }
  async function lineUp() {
    const r = club.room, n = set = r.game.n, tag = r.game.kind === 'tag', me = r.part; wait = 0; beep = 0; neighed = -1; S.ride = {}; club.letGo(); for (const d of document.querySelectorAll('dialog[open]')) d.close(); g.go('ride')
    await ui.dip(() => {
      if (club.room !== r || !r.playing || r.game.n !== n) return; g.ownHorse(); ground(tag ? 'ring' : 'show'); horse.free = true; horse.pilot = null; horse.targets = []; horse.put(spot(), 0); eye.set(g.view()); eye.ahead(); eye.fresh = true; const late = performance.now() > r.game.at
      if (tag) me.on ? say('You\'re it', 'Catch somebody and it\'s their turn', { ms: 2600 }) : say('Get away!', chaser(), { ms: 2600 }); else if (!me.on) say('Hide!', 'Behind a tent, or a lorry', { ms: 2600 }); else if (late) say('Help to look', '', { ms: 2600 }); if (tag && !me.on) sound.horse('snort')
    })
  }
  const chaser = () => { const list = on(); return list.length > 1 ? `${list.length} are it` : list.length ? `${name(list[0])} is it` : 'Nobody\'s it' }
  // What the ground is like: the empty ring with the gate shut for tag, the showground and no further for hide and seek, and otherwise everywhere.
  function ground(what) { g.set_(what); place.shut = what === 'ring'; place.within = what === 'show' ? [92.2, 71.2] : null }
  function stop() { set = 0; horse.extra = 1; S.cap = 4; S.held = peeping = false; cover.hidden = box.hidden = true; status = ''; delete document.body.dataset.on; ui.count('') }

  function heard(d) { // something has happened
    const r = club.room, game = r?.game; if (!r || !S.room) return; if (!game || !r.playing) { if (set || d.what === 'over') over(d); return } const me = r.part; club.draw(); if (!me) return; if (set !== game.n) return lineUp()
    const tag = game.kind === 'tag', mine = d.who === r.me, by = d.by === r.me
    if (d.what === 'go') { sound.bell('start'); if (tag && me.on) say('Go!', '', { ms: 1100 }); if (!tag) me.on ? say('Ready or not!', 'Ride right up to them', { ms: 2400 }) : say('Shh', 'You can only walk now', { ms: 2400 }) }
    if (d.what === 'got') {
      if (mine) { buzz([60, 40, 60]); if (tag) { wait = performance.now() + GAMES.tag.held; say('You\'re it!', 'Count to three', { bad: true, ms: 2300 }); sound.horse('snort') } else say('Found you!', 'Now help to look', { ms: 2400 }) }
      else if (by) { buzz(30); sound.point(5); say(tag ? 'Got them!' : `Found ${name(d.who)}!`, tag ? 'Now get away' : '', { ms: 1800 }) } else if (!tag && game.who.size < 9) toast(`${name(d.by)} found ${name(d.who)}`, 1900); sound.react('cheer', .7); place.arena?.crowd('cheer', .7)
    }
    if (d.what === 'swap') { if (mine && me.on) { wait = performance.now() + 1500; tag ? say('You\'re it!', '', { bad: true, ms: 2000 }) : say('Your turn to look', '', { ms: 2200 }) } else if (mine) say('Get away!', '', { ms: 1800 }) }
  }
  function over(d) {
    const r = club.room, game = r.game, rows = game?.rows, was = set, n = game?.n; stop(); if (!was) return club.draw(); S.ride = {}; ui.hush()
    if (rows) sound.react('cheer', 1); if (rows?.find(x => x.me)?.place === 1) sound.point(10); if (!rows) toast(game?.why === 'few' ? 'There\'s nobody left to play with' : 'The game has been stopped', 2600)
    ui.dip(() => { // everybody is back together by the gate, so nobody has to go and look for anybody
      if (club.room !== r || r.playing || r.game?.n !== n) return; ground('all'); g.ownHorse(); horse.pilot = null; horse.put(club.line(), 0); eye.ahead(); eye.fresh = true; if (rows) result(game.kind, rows); club.draw()
    })
  }
  function result(kind, rows) {
    const tag = kind === 'tag', me = rows.find(x => x.me), top = rows[0], safe = rows.filter(x => x.place && !x.found), who = x => x.me ? 'You' : called(x), won = rows.filter(x => x.place === 1), title = tag ? won.length > 1 ? me?.place === 1 ? 'You were never caught' : `${won.length} were never caught` : `${who(top)} won` : safe.length > 1 ? `${safe.length} were never found` : safe.length ? (safe[0].me ? 'They never found you' : `Nobody found ${called(safe[0])}`) : top.place ? `${who(top)} hid the longest` : 'All found'
    const note = x => x.late ? tag ? 'Joined late' : 'Helped to look' : tag ? x.time < 1000 ? 'Never caught' : `It for ${ui.time(x.time)}` : x.first ? x.got ? `Found ${x.got}` : 'Looked first' : x.found ? `Hid for ${ui.time(x.found)}` : 'Never found'
    club.results(title, rows.map(x => el('li', { className: x.me ? 'me' : '' }, picture(x.c), el('b', { textContent: called(x) }), el('span', { textContent: note(x) }))), kind)
  }

  // Every frame: how fast I may go, whether I've reached anybody, the clock, and the neighing.
  function frame(now) {
    const r = club.room, game = r?.game, me = r?.part; if (!me || set !== game.n) { if (set) stop(); return }
    const tag = game.kind === 'tag', G = GAMES[game.kind], live = now >= game.at, left = (live ? game.ends : game.at) - now, secs = (now - Math.max(me.since, game.at)) / 1000
    S.held = me.on && (!live || now < wait); S.cap = tag ? 3 : me.on || !live ? 4 : 1; horse.extra = tag && me.on ? 1.1 + clamp((secs - 8) / 40, 0, .35) : 1 // the longer you've been on, the faster you go, so nobody is on for ever
    if (me.on && live && now > wait) for (const [id, o] of club.others) { const a = game.who.get(id); if (!a || a.on || !o.s) continue; const d = Math.hypot(o.s.x - horse.s.x, o.s.z - horse.s.z); if (d < 3.3 || (!tag && d < G.reach && !place.between(horse.s, o.s))) { r.got(id); break } }
    // counting down
    const n = Math.ceil(left / 1000), blind = !tag && me.on && !live; if (cover.hidden === blind) { cover.hidden = !blind; if (blind) eye.ahead() } if (blind && number.textContent !== String(n)) number.textContent = Math.max(0, n)
    if (!live) { if (!blind) ui.count(tag && n <= 5 && n > 0 ? String(n) : ''); if (n !== beep && n <= 5 && n > 0) { beep = n; sound.tick(n === 1) } } else if (tag && now < wait) { const w = Math.ceil((wait - now) / 1000); ui.count(String(w)); if (w !== beep) { beep = w; sound.tick(w === 1) } } else { ui.count(''); if (left < 10500 && n !== beep && n > 0) { beep = n; sound.tick(n <= 3) } }
    document.body.dataset.on = me.on && live ? 'yes' : ''
    if (!tag && live) { // now and then the hidden horses neigh, and their balloons go up for a moment
      const t = (now - game.at) / 1000, i = NEIGHS.findIndex(s => t >= s && t < s + 3); peeping = i >= 0
      if (peeping && neighed !== i) { neighed = i; if (!me.on) { sound.horse('whinny'); toast('Your horse neighed!', 2200) } else [...club.others].filter(([id, o]) => o.s && game.who.has(id) && !game.who.get(id).on).sort((a, b) => a[1].far - b[1].far).slice(0, 3).forEach(([, o], k) => setTimeout(() => sound.horse('whinny', { distance: o.far / 3, pan: clamp((o.s.x - eye.c.position.x) / 30, -1, 1) }), k * 420)) }
    } else peeping = false
    const hid = [...game.who].filter(([id, a]) => !a.on && r.riders.has(id)).length, text = tag ? me.on ? live ? 'You\'re it' : 'Get ready' : chaser() : me.on ? `Find ${hid}` : live ? 'Stay hidden' : 'Hide', key = [text, clock(left), me.on].join('|'); if (box.hidden !== blind) box.hidden = blind; if (key === status) return; status = key
    box.className = me.on ? 'chip on' : 'chip'; if (box.dataset.k !== game.kind) { box.dataset.k = game.kind; box.replaceChildren(icon(game.kind), el('b'), el('span')) } if (box.children[1].textContent !== text) { box.children[1].textContent = text; box.classList.add('pop') } box.children[2].textContent = clock(left)
  }
  // What to show of another rider: a red balloon if they're chasing or looking, and nothing at all if they're hiding from me. When it's
  // me who is on, a balloon at the side of the screen is always somebody to catch or to find. The others who are on only have theirs while I can see them.
  function sight(id) {
    const r = club.room, game = r.game, me = set && r.part; if (!me || set !== game.n) return { mark: '', hide: false }; const a = game.who.get(id), tag = game.kind === 'tag'
    return tag ? { mark: a?.on ? HAND : '', hide: false, quiet: me.on && a?.on } : { mark: a?.on ? EYE : '', hide: !a || (!a.on && !(me.on && peeping)), quiet: me.on && a?.on }
  }
  return { heard, frame, sight, stop, ground, get active() { return !!set }, join: () => { if (club.room?.playing && club.room.part && set !== club.room.game.n) lineUp() } }
}
