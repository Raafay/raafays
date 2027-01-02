// Riding with friends: making a lobby, the list of who is in it, everybody else's horses, and finding your way back to them.
import { make, join, codeIn, CALLS, link as linkOf } from 'kit/net'
import { makeMount, ready } from './mount.js'
import { flier, rideOf, tidy } from './look.js'
import { Balloons, picture, called, colourName } from './balloons.js'
import { games, row, INFO, icon } from './games.js'
import { follows } from './follow.js'
import * as links from './link.js'
import * as ui from './ui.js'
const { $, make: el, toast, say } = ui, clamp = (v, a, b) => v < a ? a : v > b ? b : v

export function friends(g) { // g: what main.js shares (see the end of that file)
  const { S, horse, place, eye, sound } = g, box = $('#gather'), top = $('#lobby'), others = new Map(), balloons = new Balloons($('#tags')); let room = null, frame = 0, panel = '', greeted = true
  const button = (text, onclick, className = 'plain', more = {}) => el('button', { type: 'button', textContent: text, onclick, className, ...more })
  // Going along with somebody. `after`: the button that says so, and lets go again
  const after = $('#after'), follow = follows({ horse, sample: id => { const o = others.get(id); return o?.r.here && room ? room.sample(id) : null }, near: id => visit(id, true), wings: on => g.magicWings(on), done: why => { shown(0); g.magicWings(false); if (why === 'gone') toast('They\u2019ve gone', 1600) } })
  function shown(id) { const o = others.get(id); after.hidden = !o; if (o) { after.replaceChildren(picture(o.r.c), el('b', { textContent: `With ${called(o.r)}` }), el('i')); after.setAttribute('aria-label', `Stop going along with ${called(o.r)}`) } }
  after.onclick = () => { sound.tap(); follow.stop('button') }
  function along(id) { const o = others.get(id); if (!o?.s || play.active) return false; if (S.at !== 'ride') close(); if (!follow.start(id)) return false; sound.sparkle?.(); try { navigator.vibrate?.(18) } catch { } shown(id); if ((g.set.followed || 0) < 2) { g.set.followed = (g.set.followed || 0) + 1; g.saveSettings(); g.ui.tip(ui.touch ? 'You\u2019ll stay with them by yourself. Hold a finger down to ride off on your own' : 'You\u2019ll stay with them by yourself. Ride with the arrows to go off on your own', 5000) } return true }
  const play = games(g, { get room() { return room }, others, draw: () => draw(), results, line: () => mine(), letGo: () => follow.stop('game') })

  /* ---------- making or joining ---------- */
  function menu() {
    if (room) return lobby(); const code = el('input', { id: 'code', maxLength: 60, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'Code', enterKeyHint: 'go' }), bad = el('p', { className: 'bad', role: 'alert' }), start = button('Start a lobby', null, 'main'); start.onclick = () => begin_(bad)
    box.replaceChildren(el('div', { className: 'top' }, el('h2', { textContent: 'With friends' }), button('Back', () => g.home(true), 'small')), el('p', { className: 'fine lead', textContent: 'Ride out over the fields together, or play tag, and hide and seek.' }), start,
      el('form', { className: 'joining', onsubmit: e => { e.preventDefault(); const c = codeIn(code.value); if (!c) { bad.textContent = 'That code doesn\'t look right. It\'s five letters and numbers.'; return } code.blur(); enter(c) } }, el('label', { htmlFor: 'code', textContent: 'Got a code?' }), el('div', { className: 'field' }, code, button('Join', null, 'small strong', { type: 'submit' }))), bad); S.kind = 'home'; panel = 'menu'; g.go('gather')
  }
  async function begin_(bad) { sound.start(); sound.tap(); const all = box.querySelectorAll('button'); for (const x of all) x.disabled = true; bad.textContent = ''; try { enter(await make(), true) } catch (e) { bad.textContent = e.say || 'That didn\'t work. Try again in a moment.'; for (const x of all) x.disabled = false } }
  function enter(code, mine) {
    sound.start(); leave(true); room = join(code, { name: g.myName(), look: g.rideLook() }); room.ground = place.ground; const r = room, on = (what, fn) => r.on(what, d => { if (room === r) fn(d) })
    on('riders', () => { gather(); draw() }); on('settings', () => { if (!S.room) begin(mine); draw() }); on('game', d => play.heard(d)); on('no', t => toast(t, 3000)); on('lag', d => toast(d.away ? 'Signal lost. Getting it back' : 'Back in', d.away ? 60000 : 1200))
    on('say', d => { if (d.me) return; const o = others.get(d.id); if (o) o.said = { text: d.text, until: performance.now() + 3200 }; toast(`${o ? called(o.r) : d.name}: ${d.text}`, 1800); sound.tap() })
    on('closed', d => { const had = S.room; tidyUp(); if (d.why !== 'left') toast(d.say || 'The lobby has closed.', 4000); g.home(!had) }); toast('Finding the lobby', 8000)
  }
  async function begin(mine) { // in, and out into the fields
    const r = S.room = room; toast('', 1); if (!(await g.fields())) { if (room === r) leave(); return } if (room !== r) return; S.ride = {}
    await ui.dip(() => {
      S.kind = 'gather'; g.ownHorse(); S.paused = false; S.slow = 1; play.ground('all'); place.showFields(true); horse.free = true; horse.pilot = null; horse.targets = []; horse.on = g.roam; horse.in.gait = 0; g.hands.free = true; S.cap = 4; horse.put(start(), 0); eye.set(g.view()); eye.ahead(); eye.fresh = true; g.go('ride')
    }); if (room !== r) return; g.awake(true); greeted = false; if (mine) lobby(); else if (!r.playing) greet(); play.join()
  }
  // Which balloon is mine, once, before anything else
  function greet() { if (greeted || !room?.self) return; greeted = true; const c = room.self.c; say(picture(c), `You\u2019re ${colourName(c)}`, { ms: 2600 }); g.teach() }

  /* ---------- being together ---------- */
  const spare = {}, free = q => !place.blocks(q.x, q.z, .9, spare, q.y, false) && place.surface(q.x, q.z, q.y) !== 'water' && ![...others.values()].some(o => { const s = o.s || room.sample(o.r.id); return s && Math.hypot(s.x - q.x, s.z - q.z) < 1.9 })
  // A place next to somebody, a little behind, so that they're the first thing you see
  function beside(s) { const c = Math.cos(s.heading), k = Math.sin(s.heading), at = ([side, back]) => ({ x: s.x + c * side - k * back, z: s.z - k * side - c * back, y: s.y, heading: s.heading }); for (const o of [[2.4, 4.5], [-2.4, 4.5], [3.2, 1], [-3.2, 1], [0, 7], [4.8, 4], [-4.8, 4], [2, -5], [-2, -5]]) { const q = at(o); if (free(q)) return q } return { x: s.x, z: s.z, y: s.y, heading: s.heading } }
  const mine = () => row(Math.max(0, [...room.riders.keys()].indexOf(room.me))) // my place by the gate
  function start() { // next to the host if anybody is out already, and otherwise by the gate
    const near = others.get(room.host), o = near?.r.ready && room.sample(room.host) ? near : [...others.values()].find(o => o.r.here && o.r.ready && room.sample(o.r.id)); return o ? beside(room.sample(o.r.id)) : mine()
  }
  function visit(id, still) { const o = others.get(id); if (!o?.s || play.active) return; if (!still) { follow.stop('visit'); sound.tap() } S.ride = {}; if (S.at !== 'ride') close(); ui.dip(() => { if (!room || !o.s || play.active) return; const q = beside(o.s), up = o.s.fly > .5 && horse.wings; horse.put(q, 0); if (up) { horse.s.y = o.s.y; horse.flying = true; horse.s.fly = 1; horse.s.speed = o.s.speed; horse.held = 0 } eye.ahead(); eye.fresh = true }); // somebody in the air is joined in the air, if you're on something that can fly
    if (!still) toast(`You\u2019re with ${called(o.r)}`, 1500) }
  const press = (x, y) => S.at === 'ride' && !play.active && balloons.on ? balloons.at(x, y) : 0 // is there a balloon under this finger?
  function tap(x, y) { const id = play.active ? 0 : balloons.at(x, y); if (id) visit(id); return !!id }

  /* ---------- the lobby ---------- */
  const invite = async () => { const how = await links.share('Come for a ride with me in Clear Round:', linkOf(room.code)); if (how === 'copied') toast('Link copied') }
  const close = () => { panel = ''; g.go('ride'); if (eye.view === 'turn') { eye.set(g.view()); eye.fresh = true } draw(); greet() }
  const line = (t, c) => el('div', { className: 'line' }, el('span', { textContent: t }), c), choice = (now, opts, pick) => el('div', { className: 'choice' }, ...opts.map(([v, t]) => { const b = button(t, () => pick(v), ''); b.setAttribute('aria-pressed', v === now); return b }))
  const pick = kind => { const b = button('', () => { if (room.here < 2) return toast('You need at least two riders'); sound.tap(); room.play(kind) }, 'main dark game'); b.append(icon(kind), el('b', { textContent: INFO[kind].name }), el('small', { textContent: INFO[kind].line })); return b }
  // Taking somebody out asks once more first, because they can't come back in
  let sure = 0; const out = id => button(sure === id ? 'Sure?' : 'Remove', () => { const r = room; if (sure === id) { sure = 0; return r.remove(id) } sure = id; lobby(); setTimeout(() => { if (sure === id) { sure = 0; if (room === r && S.at === 'gather' && panel === 'lobby') lobby() } }, 3500) }, sure === id ? 'tiny sure' : 'tiny')
  function lobby() {
    if (!room) return menu(); const r = room, at = panel === 'lobby' ? box.scrollTop : 0, down = panel === 'lobby' ? box.querySelector('.riders')?.scrollTop : 0, host = r.riders.get(r.host), all = [...r.riders.values()].sort((a, b) => (b.id === r.me) - (a.id === r.me) || a.id - b.id)
    box.replaceChildren(el('div', { className: 'top' }, el('div', {}, el('p', { className: 'fine flat', textContent: 'Your lobby' }), el('p', { className: 'code', textContent: r.code })), button('Close', close, 'small')), button('Send the link', invite, 'main'),
      ...(r.playing ? [el('div', { className: 'line' }, el('span', { textContent: `${INFO[r.game.kind].name} is on` }), ...(r.hosting ? [button('Stop the game', () => { r.stop(); close() }, 'small')] : []))] : r.hosting ? [el('h3', { textContent: r.here < 2 ? 'Games, for when somebody joins' : 'Play a game' }), el('div', { className: 'pair games' }, ...Object.keys(INFO).map(pick))] : [el('p', { className: 'fine', textContent: `${host ? called(host) : 'The host'} can start tag, or hide and seek, for everybody.` })]),
      el('h3', { textContent: r.here < 2 ? 'Just you so far' : `${r.here} here` }), el('ul', { className: 'riders' }, ...all.map(x => el('li', { className: x.id === r.me ? 'me' : '' }, picture(x.c), el('b', { textContent: called(x) }), el('span', { textContent: [x.id === r.me ? 'You' : '', x.id === r.host ? 'Host' : '', !x.here ? 'No signal' : ''].filter(Boolean).join(', ') }), ...(x.id !== r.me && x.here && x.ready && !r.playing ? [button('Go to', () => visit(x.id), 'tiny'), button('Go with', () => along(x.id), 'tiny')] : []), ...(r.hosting && x.id !== r.me ? [out(x.id)] : [])))),
      ...(r.here > 1 ? [el('div', { className: 'calls' }, ...CALLS.map((t, i) => button(t, () => { if (!room) return; room.say(i); toast(t, 1000); if (t === 'Wave') { horse.s.wave = 1; setTimeout(() => { horse.s.wave = 0 }, 1500) } close() }, 'chip')))] : []),
      ...(r.hosting ? [line('Let more in', choice(r.open, [[true, 'Yes'], [false, 'No']], v => r.set({ open: v })))] : []), line('View', choice(g.view(), [['saddle', 'Saddle'], ['out', 'Outside']], v => { if (g.view() !== v) g.flip(); lobby() })), el('div', { className: 'links' }, button('How to ride', g.help, ''), button(g.set.sound ? 'Sound on' : 'Sound off', () => { g.mute(); lobby() }, ''), button('Leave', () => leave(), '')))
    panel = 'lobby'; if (S.at !== 'gather') g.go('gather'); box.scrollTop = at; box.querySelector('.riders').scrollTop = down || 0
  }
  function results(title, rows, kind) {
    const r = room; panel = 'results'; box.replaceChildren(el('h2', { textContent: title }), el('ol', { className: 'riders placed' }, ...rows), r.hosting ? el('div', { className: 'pair' }, button('Play again', () => { if (room.here < 2) return toast('You need at least two riders'); room.play(kind) }, 'main'), button('Ride about', close, 'main dark')) : button('Ride about', close, 'main dark'), el('div', { className: 'links' }, button(r.hosting ? 'Another game' : 'Lobby', lobby, ''), button('Leave', () => leave(), '')))
    g.go('gather'); eye.set('turn'); Object.assign(eye.turn, { a: .42, up: .26, far: 8.6, drift: 0 }); eye.turn.at.set(0, 1.3, 0); eye.fresh = true // from in front, over the heads of the rest
  }
  function draw() { // whatever is on the screen when something changes
    if (!room) return; if (S.at === 'gather' && panel === 'lobby') lobby(); const what = !S.room || play.active || room.playing ? '' : room.here < 2 ? 'Invite' : room.hosting ? 'Play a game' : ''; top.hidden = !what; if (top.dataset.what === what) return; top.dataset.what = what
    top.replaceChildren(...(what ? [button(what, what === 'Invite' ? invite : () => { sound.tap(); lobby() }, 'pill')] : []))
  }

  /* ---------- everybody else ---------- */
  function gather() { // a horse for each rider, and none for anyone who has gone
    if (!room) return; for (const [id, o] of others) if (!room.riders.has(id)) { if (follow.id === id) follow.stop('gone'); o.mount?.dispose(); g.magic.forget(id); balloons.drop(id); others.delete(id) }
    for (const r of room.riders.values()) { if (r.id === room.me) continue; let o = others.get(r.id); if (!o) { o = { mount: null, look: '', wait: 0, s: null, far: 1e9 }; others.set(r.id, o) } o.r = r; const look = r.packed; if (o.mount && o.look !== look) { const t = tidy(r.look); if (o.mount.fits(t)) o.mount.setLook(t); else { o.mount.dispose(); o.mount = null; g.magic.forget(r.id); if (o.s) g.magic.burst(o.s, flier(t)?.big || 1, rideOf(t).hex, 36) } } o.look = look }
  }
  function each(dt, now, W, H, camera) {
    if (!room) return; frame++; if (S.room && S.kind === 'gather') room.send(horse.s); const cam = eye.c.position, list = []
    for (const [id, o] of others) { const s = o.r.here ? room.sample(id) : null; o.s = s; if (!s) { if (o.mount) o.mount.group.visible = false; continue } o.far = Math.hypot(s.x - cam.x, s.y - cam.y + 2, s.z - cam.z); list.push(o) }
    list.sort((a, b) => a.far - b.far); let made = 0
    list.forEach((o, i) => {
      if (!o.mount) { if (made++) return; const t = tidy(o.r.look); o.mount = makeMount(g.kit, t, { quality: g.quality, level: 2 }); o.sort = flier(t)?.sort; o.waiting = !ready(t); g.scene.add(o.mount.group); o.trail = {}; o.mount.onStep = (leg, x, z, k) => { if (o.far < 45 && o.s) sound.hoof(place.surface(x, z, o.s.y), k, leg, clamp((o.s.x - cam.x) / 20, -1, 1), o.far) } }
      if (o.waiting && ready(tidy(o.r.look))) { o.mount.dispose(); o.mount = null; return } // the dragon has arrived
      const big = rideOf(o.r.look).dragon ? 2 : 1, level = o.far < 11 * big && i < 3 ? 1 : o.far < 34 * big && i < 10 ? 2 : 3, skip = i < 8 ? 1 : i < 18 ? 2 : 4; o.mount.setLevel(level); o.mount.group.visible = o.far > (eye.view === 'saddle' ? 1.7 : 1); o.wait += dt; if ((frame + i) % skip === 0) { o.mount.step(o.wait, o.s); o.wait = 0 } else o.mount.place(o.s); if (o.far < 260) { if (o.s.trick && !o.tricked) trick(o); o.tricked = o.s.trick; g.magic.trail(dt, o.s, o.sort || 'unicorn', o.trail, o.mount, o.r.id) } // (an ordinary horse that's flying along after somebody does it by magic)
      if (o.s.fly > .5 && o.far < 60) { if (o.beat > .75 && o.s.beat < .5 && o.sort !== 'unicorn') sound.flap(o.s.work * .7, big * .9, clamp((o.s.x - cam.x) / 20, -1, 1), o.far) } o.beat = o.s.beat
    })
    if (S.kind === 'gather') play.frame(now); if (S.at !== 'ride') { if (!balloons.box.hidden) balloons.box.hidden = true; return } balloons.box.hidden = false
    balloons.frame(list.map(o => ({ id: o.r.id, c: o.r.c, name: called(o.r), x: o.s.x, y: o.s.y + (o.mount?.beast ? 5.2 : 2.75) + (o.s.air ? .5 : 0), z: o.s.z, far: o.far, said: o.said && now < o.said.until ? o.said.text : '', pal: o.r.id === follow.id, ...play.sight(o.r.id) })), camera, W, H, dt)
  }

  function trick(o) { const r = rideOf(o.r.look); if (r.sort === 'dragon') { o.trail.fire = .75; o.trail.hue = r.dragon; o.mount.breathe(.8); if (o.far < 90) sound.flame() } else g.magic.burst(o.s, 1.2, null, 40) }

  /* ---------- going ---------- */
  function tidyUp() { follow.stop('left'); for (const [id, o] of others) { o.mount?.dispose(); g.magic.forget(id) } others.clear(); balloons.clear(); play.stop(); place.within = null; room = null; S.room = null; panel = ''; top.hidden = true; top.dataset.what = ''; g.awake(false) }
  function leave(quiet) { const r = room; if (!r) { if (!quiet) g.home(true); return } if (quiet) { tidyUp(); r.leave() } else r.leave() }
  return { menu, enter, lobby, each, leave, tap, press, along, follow, visit, get room() { return room }, others, balloons, games: play }
}
