// Riding with friends: making a ride, the list of who is in it, everybody else's horses, and shows where all of you jump at once.
import { make, join, codeIn, CALLS, link as linkOf } from 'kit/net'
import { course, lanes } from './course.js'
import { Show, pilotTo } from './ride.js'
import { mix } from './track.js'
import { Mount } from './mount.js'
import { tidy } from './look.js'
import * as links from './link.js'
import * as ui from './ui.js'
const { $, make: el, toast, say } = ui, clamp = (v, a, b) => v < a ? a : v > b ? b : v
const ROUNDS = [[1, 'One'], [3, 'Three'], ['last', 'Last standing']]

export function friends(g) { // g: what main.js shares (see the end of that file)
  const { S, horse, place, eye, sound } = g, box = $('#gather'), others = new Map(); let room = null, show = null, frame = 0, held = null, going = 0, was = ''
  const button = (text, onclick, className = 'plain', more = {}) => el('button', { type: 'button', textContent: text, onclick, className, ...more }), name = () => g.myName()

  /* ---------- making or joining ---------- */
  function menu() {
    if (room) return lobby(); const code = el('input', { id: 'code', maxLength: 60, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'Code', enterKeyHint: 'go' }), bad = el('p', { className: 'bad', role: 'alert' })
    const big = (title, small, kind, cls) => { const b = el('button', { type: 'button', className: 'main ' + cls }, el('span', { textContent: title }), el('small', { textContent: small })); b.onclick = () => start(kind, b, bad); return b }
    box.replaceChildren(el('div', { className: 'top' }, el('h2', { textContent: 'With friends' }), button('Back', () => g.home(true), 'small')), el('div', { className: 'pair tall' }, big('Ride out', 'Wander the fields together', 'casual', 'dark'), big('Hold a show', 'Same fences, same moment', 'show', '')),
      el('form', { className: 'joining', onsubmit: e => { e.preventDefault(); const c = codeIn(code.value); if (!c) { bad.textContent = 'That code doesn\'t look right. It\'s five letters and numbers.'; return } code.blur(); enter(c) } }, el('label', { htmlFor: 'code', textContent: 'Got a code?' }), el('div', { className: 'field' }, code, button('Join', null, 'small strong', { type: 'submit' }))), bad); S.kind = 'home'; g.go('gather')
  }
  async function start(kind, b, bad) { sound.start(); sound.tap(); for (const x of box.querySelectorAll('button')) x.disabled = true; bad.textContent = ''; try { enter(await make({ kind, rounds: 1 }), true) } catch (e) { bad.textContent = e.say || 'That didn\'t work. Try again in a moment.'; for (const x of box.querySelectorAll('button')) x.disabled = false } }
  function enter(code, mine) {
    sound.start(); leave(true); room = join(code, { name: name(), look: g.myLook() }); room.ground = (x, z) => place.ground(x, z); const r = room, on = (what, fn) => r.on(what, d => { if (room === r) fn(d) })
    // the host can change a ride out into a show, or back, which moves everybody
    on('riders', () => { gather(); draw() }); on('settings', () => { if (!S.room) begin(mine); else if (was !== r.kind && ['gather', 'over'].includes(r.phase)) begin(false); draw() }); on('countdown', countdown); on('round', round); on('result', d => { S.table = d.rows; if (!d.more) return; draw() }); on('over', result); on('no', t => toast(t, 3000)); on('lag', d => toast(d.away ? 'Signal lost. Getting it back' : 'Back in', d.away ? 60000 : 1200))
    on('fence', d => { if (d.me && d.out && show && !show.card.out) show.finish(d.out); draw() }); on('say', d => { if (d.me) return; const o = others.get(d.id); if (o) o.said = { text: d.text, until: performance.now() + 3200 }; toast(`${d.name}: ${d.text}`, 1800); sound.tap() })
    on('closed', d => { const had = S.room; tidyUp(); if (d.why !== 'left') toast(d.say || 'The ride has finished.', 4000); g.home(!had) }); toast('Finding the ride', 8000)
  }
  // In. Everybody rides about together while people gather.
  async function begin(mine) {
    S.room = room; was = room.kind; toast('', 1); const casual = room.kind === 'casual'; if (casual && !(await g.fields())) { leave(); return } if (!room) return; S.ride = {}; const open = S.at === 'gather' && S.kind === 'gather'
    await ui.dip(() => { loose(casual); g.go('ride') }); if (open) lobby(); g.awake(true); if (mine) lobby()
  }
  function loose(fields) { // free to ride: the ring while a show gathers, everywhere on a ride out
    S.kind = 'gather'; S.paused = false; S.slow = 1; show = g.setShow(null); g.lay(course(1 + mix(...[...room.code].map(c => c.charCodeAt(0))) % 1e6, 1)); place.open = place.all; place.shut = !fields; place.showFields(fields); horse.free = true; horse.pilot = null; horse.on = g.roam; horse.in.gait = fields ? 1 : 1; g.hands.free = true
    const n = Math.max(0, [...room.riders.keys()].indexOf(room.me)); horse.put(fields ? spot({ x: 72, z: 0, heading: Math.PI / 2 }, n) : spot({ x: -30, z: 24, heading: Math.PI / 2 }, n), 0); eye.set(g.view()); eye.fresh = true
  }
  const spare = {}; function spot(p, n) { const side = [0, 1, -1, 2, -2][n % 5] * 1.9, back = Math.floor(n / 5) * 3.4, c = Math.cos(p.heading), s = Math.sin(p.heading), q = { x: p.x + c * side - s * back, z: p.z - s * side - c * back, heading: p.heading }; for (let i = 0; i < 3 && place.blocks(q.x, q.z, .8, spare); i++) { q.x = spare.x; q.z = spare.z } return q }

  /* ---------- the list ---------- */
  const invite = async () => { const how = await links.share(room.kind === 'show' ? 'Come and jump against me in Clear Round:' : 'Come for a ride with me in Clear Round:', linkOf ? linkOf(room.code) : links.rideLink(room.code)); if (how === 'copied') toast('Link copied') }
  const host = () => room.riders.get(room.host)?.name || 'the host', waiting = () => ['gather', 'over'].includes(room.phase)
  function lobby() {
    if (!room) return menu(); const r = room, list = r.phase === 'gather' ? [...r.riders.values()] : r.table(), choice = (now, opts, pick) => el('div', { className: 'choice' }, ...opts.map(([v, t]) => { const b = button(t, () => pick(v), ''); b.setAttribute('aria-pressed', v === now); return b })), line = (t, c) => el('div', { className: 'line' }, el('span', { textContent: t }), c)
    box.replaceChildren(el('div', { className: 'top' }, el('div', {}, el('p', { className: 'fine flat', textContent: 'Code' }), el('p', { className: 'code', textContent: r.code })), button('Close', () => g.go('ride'), 'small')),
      button('Send the link', invite, 'main'), el('ul', { className: 'riders' }, ...list.map(x => el('li', { className: x.id === r.me ? 'me' : '' }, el('b', { textContent: x.name }), el('span', { textContent: [x.id === r.host ? 'Host' : '', !x.here ? 'No signal' : '', r.phase !== 'gather' && x.in ? `${x.points}` : ''].filter(Boolean).join(', ') }), ...(r.hosting && x.id !== r.me ? [button('Remove', () => r.remove(x.id), 'tiny')] : [])))),
      ...(r.hosting && waiting() ? [line('Kind', choice(r.kind, [['casual', 'Ride out'], ['show', 'Show']], v => r.set({ kind: v }))), ...(r.kind === 'show' ? [line('Rounds', choice(r.rounds, ROUNDS, v => r.set({ rounds: v })))] : [])] : []), ...(r.hosting ? [line('Let more in', choice(r.open, [[true, 'Yes'], [false, 'No']], v => r.set({ open: v })))] : []),
      ...(r.kind === 'show' && waiting() ? [r.hosting ? button(r.here < 2 ? 'Start when a friend arrives' : 'Start the show', () => { r.start(); g.go('ride') }, 'main dark', { disabled: r.here < 2 }) : el('p', { className: 'fine', textContent: `Waiting for ${host()} to start` })] : []),
      line('View', choice(g.view(), [['saddle', 'Saddle'], ['out', 'Outside']], v => { if (g.view() !== v) g.flip(); lobby() })), el('div', { className: 'links' }, button(g.set.sound ? 'Sound on' : 'Sound off', () => { g.mute(); lobby() }, ''), button('Leave', () => leave(), '')))
    if (S.at !== 'gather') { if (horse.free) horse.in.gait = 0; g.go('gather') } // stand still while you read it
  }
  function draw() { // whatever is on the screen when something changes
    if (!room) return; if (S.at === 'gather') lobby(); const r = room, top = $('#lobby'), live = ['countdown', 'round'].includes(r.phase); top.hidden = !S.room || live; $('#deck').hidden = !S.room
    if (!live) top.replaceChildren(el('b', { textContent: r.code }), el('span', { textContent: r.here < 2 ? 'Just you so far' : `${r.here} riding` }), el('div', { className: 'row' }, button('Invite', invite, 'pill'), ...(r.kind === 'show' ? r.hosting ? [button('Start', () => r.here < 2 ? toast('You need at least two riders') : r.start(), 'pill red')] : [el('em', { textContent: `Waiting for ${host()}` })] : [])))
    const t = live && r.round ? r.table() : [], me = t.find(x => x.me); if (live) $('#goal').textContent = me ? `${ui.place(me.place)} of ${t.length}` : '' // where you're lying, and no more than that. The whole table is behind the pause button
  }

  /* ---------- a show ---------- */
  function countdown(d) {
    S.waiting = S.resulting = false; S.ride = {}; going = d.at; held = null; S.table = null; if (!d.in) { if (show) loose(false); toast(d.round === 1 ? 'This show has started. You\'re in the next one' : 'You\'re out. Watch the rest', 3500); draw(); return }
    const c = course(d.seed, d.round), keep = d.round > 1 && show; g.plot(d.seed, d.round + 1); ui.dip(() => {
      if (!room) return; S.kind = 'gather'; g.lay(c); place.open = [c.fences[0]]; place.shut = true; place.showFields(false); if (keep) show.set(c); else { show = g.setShow(new Show(horse, c)); show.on = heard } const line = lanes(c, Math.max(1, d.lanes || 1)); held = line[Math.max(0, d.lane) % line.length]; horse.free = true; horse.pilot = null; horse.targets = []; horse.in.gait = 0; horse.put(held, 0); g.hands.free = false; eye.set(g.view()); eye.fresh = true; g.go('ride'); g.tally(); g.aim(); S.counting = true; say(d.round > 1 ? `Round ${d.round}` : 'Get ready', `${c.fences[9].h.toFixed(2)} m at the last`, { ms: 2600 })
    }); draw()
  }
  function round(d) { S.counting = false; ui.count(''); if (!d.in || !show) return; horse.free = false; horse.targets = []; horse.asked = -1; sound.bell('start'); if (room.card?.log.length > show.card.log.length) { show.resume(room.card); g.tally(); g.aim(); eye.fresh = true } draw() } // the page was loaded again in the middle of a round, so carry on from there
  function heard(what, d) {
    g.heard(what, d); if (!room || !show) return; if (what === 'score') { room.fence(...show.card.log.at(-1)); g.aim() }
    if (what === 'round' || what === 'over') { const mine = S.ride; g.later(what === 'over' ? 2600 : 3600, () => { if (S.ride !== mine || room?.phase !== 'round') return; free(); if (what === 'round') say('Waiting for the others', '', { ms: 2400 }) }) }
  }
  function free() { const { x, z, heading } = horse.s; horse.put({ x, z, heading }, 1.2); horse.on = g.roam; place.open = place.all; horse.free = true; horse.pilot = null; horse.targets = []; horse.in.gait = 1; g.hands.free = true; eye.set(g.view()); eye.fresh = true; S.waiting = true; g.go('ride') } // finished or out: ride about until everyone else is done
  function result(d) {
    S.counting = false; S.waiting = false; const me = d.rows.find(x => x.me); show = g.setShow(null); S.ride = {}; free(); S.waiting = false; sound.react('cheer', 1); const r = room, seedless = me && me.points > 0
    box.replaceChildren(el('h2', { textContent: me ? me.place === 1 ? 'You won' : `You came ${ui.place(me.place)}` : `${d.rows[0]?.name || 'Nobody'} won` }), el('ol', { className: 'riders placed' }, ...d.rows.map(x => { const li = ui.rankRow(x); return li })), el('div', { className: 'pair' }, seedless ? button('Share', async () => { const how = await links.share(`I came ${ui.place(me.place)} of ${d.rows.length} with ${me.points.toLocaleString('en-GB')} points in Clear Round. Come and ride:`, linkOf ? linkOf(r.code) : links.rideLink(r.code)); if (how === 'copied') toast('Link copied') }, 'main') : button('Invite', invite, 'main'),
      r.hosting ? button('Go again', () => { r.again(); g.go('ride') }, 'main dark') : button('Ride about', () => g.go('ride'), 'main dark')), el('div', { className: 'links' }, button('Riders', lobby, ''), button('Leave', () => leave(), ''))); g.go('gather'); eye.set('turn'); Object.assign(eye.turn, { a: 1.1, up: .13, far: 7.4, drift: .11 }); eye.turn.at.set(0, 1.3, 0); eye.fresh = true; S.resulting = true
  }

  /* ---------- everybody else ---------- */
  function gather() { // a horse for each rider, and none for anyone who has gone
    if (!room) return; for (const [id, o] of others) if (!room.riders.has(id)) { o.mount?.dispose(); o.tag.remove(); others.delete(id) }
    for (const r of room.riders.values()) { if (r.id === room.me) continue; let o = others.get(r.id); if (!o) { o = { tag: el('b', { hidden: true }), mount: null, look: '', wait: 0, s: null }; $('#tags').append(o.tag); others.set(r.id, o) } o.r = r; const look = r.packed || JSON.stringify(r.look); if (o.mount && o.look !== look) o.mount.setLook(tidy(r.look)); o.look = look }
  }
  function each(dt, now, W, H, project) {
    if (!room) return; frame++; if (S.room) room.send(horse.s); const cam = eye.c.position, list = []
    for (const [id, o] of others) { const s = o.r.here ? room.sample(id) : null; if (!s) { if (o.mount) o.mount.group.visible = false; o.tag.hidden = true; continue } o.s = s; o.far = Math.hypot(s.x - cam.x, s.z - cam.z); list.push(o) }
    list.sort((a, b) => a.far - b.far); let made = 0
    list.forEach((o, i) => {
      if (!o.mount) { if (made++) return; o.mount = new Mount(g.kit, tidy(o.r.look), { quality: g.quality, level: 2 }); g.scene.add(o.mount.group); o.mount.mover.onStep = (leg, x, z, k) => { if (o.far < 45) sound.hoof(place.surface(x, z), k, leg, clamp((o.s.x - cam.x) / 20, -1, 1), o.far) } }
      const level = o.far < 11 && i < 3 ? 1 : o.far < 34 && i < 10 ? 2 : 3, skip = i < 8 ? 1 : i < 18 ? 2 : 4; o.mount.setLevel(level); o.mount.group.visible = o.far > (eye.view === 'saddle' ? 1.7 : 1); o.wait += dt; if ((frame + i) % skip === 0) { o.mount.step(o.wait, o.s); o.wait = 0 } else o.mount.place(o.s)
      // a small dot over each rider, and their name when they're near or have just called out
      const p = i < 12 && o.far < 70 && S.at !== 'gather' ? project(o.s.x, o.s.y + 2.95 + (o.s.air ? .5 : 0), o.s.z) : null; o.tag.hidden = !p || o.far < 2.5; if (!p) return; const said = o.said && now < o.said.until ? o.said.text : '', close = o.far < (o.text?.startsWith('.') ? 15 : 19) || said, text = close ? o.r.name + '|' + said : '.'; if (o.text !== text) { o.text = text; o.tag.className = close ? '' : 'dot'; o.tag.replaceChildren(...(close ? [o.r.name, ...(said ? [el('i', { textContent: said })] : [])] : [])) }; o.tag.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0) translate(-50%,-100%)`; o.tag.style.opacity = clamp(1.4 - o.far / 60, .35, 1)
    })
    if (S.counting) { const left = (going - now) / 1000; ui.count(left > 0 && left < 9.4 ? String(Math.ceil(left)) : ''); if (left > 0 && left <= 3 && Math.ceil(left) !== S.beep) { S.beep = Math.ceil(left); sound.tick(S.beep === 1) } }
  }

  /* ---------- going ---------- */
  function tidyUp() { for (const o of others.values()) { o.mount?.dispose(); o.tag.remove() } others.clear(); room = null; show = null; S.room = null; S.counting = S.waiting = S.resulting = false; S.table = null; ui.count(''); $('#goal').textContent = ''; $('#lobby').hidden = $('#deck').hidden = true; g.awake(false) }
  function leave(quiet) { const r = room; if (!r) { if (!quiet) g.home(true); return } if (quiet) { tidyUp(); r.leave() } else r.leave() }
  const calls = $('#calls'); $('#call').onclick = () => { calls.hidden = !calls.hidden }; calls.replaceChildren(...CALLS.map((t, i) => button(t, () => { calls.hidden = true; if (!room) return; room.say(i); toast(t, 1000); if (t === 'Wave') { horse.s.wave = 1; setTimeout(() => { horse.s.wave = 0 }, 1500) } }, '')))
  return { menu, enter, lobby, each, leave, get room() { return room }, others, dots: () => [...others.values()].filter(o => o.s && o.mount?.group.visible).map(o => o.s) }
}
