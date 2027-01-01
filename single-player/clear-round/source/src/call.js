// Calling something to ride: the button, the pictures, and how it comes. It flies in over your shoulder, lands just in front of you, and you hop across.
// The one you were on trots off and is gone in a sparkle, until you call it back.
import { RIDES, SORTS, flier, rideOf, tidy } from './look.js'
import { dragonKit, makeMount, ready } from './mount.js'
import { base } from './files.js'
import * as ui from './ui.js'
const { $, make: el, toast, tip } = ui, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
const ICON = { fly: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 35C6 20 18 9 42 7c-2 6-5 9-9 11 3 0 5 0 7-1-2 6-6 9-11 10 2 1 4 1 6 1-4 6-12 9-20 8-3 0-6 1-8-1z" fill="currentColor"/></svg>', land: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6v24M13 21l11 11 11-11M10 41h28" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>' }

export function calls(g) { // g: what main.js shares
  const { S, horse, place, sound, magic, set, saveSettings } = g, box = $('#call'), pad = $('#callers'), flyB = $('#fly'), last = set.calls ||= {}; let coming = null, going = [], open = false, fire = -1e9
  const now = () => g.ride(), sortOf = id => RIDES.find(r => r.id === id)?.sort || 'own', some = s => RIDES.filter(r => r.sort === s), picture = id => { const i = RIDES.findIndex(r => r.id === id), e = el('i', { className: 'face' }); e.style.backgroundImage = `url(${base('dragon')}faces.webp)`; e.style.backgroundPosition = `${(i % 4) / 3 * 100}% ${Math.floor(i / 4) / 3 * 100}%`; return e }
  const allowed = () => S.at === 'ride' && (S.kind === 'hack' || S.kind === 'gather') && !g.playing() && !S.held

  /* ---------- the pictures ---------- */
  function show(on = !open) { open = on && allowed(); pad.hidden = !open; box.setAttribute('aria-expanded', open); if (open) { sound.tap(); dragonKit().catch(() => { }); tip(''); draw() } }
  function draw() {
    const at = coming?.id || now(), sort = sortOf(at), tile = ([s, name]) => { const id = last[s] && sortOf(last[s]) === s ? last[s] : some(s)[0].id, b = el('button', { type: 'button', className: 'tile', onclick: () => call(id) }, picture(id), el('b', { textContent: name })); b.setAttribute('aria-pressed', s === sort); return b }
    const more = some(sort), far = place.country?.places?.filter(p => p.sky) || [], home = place.country?.places?.[0]
    pad.replaceChildren(el('div', { className: 'tiles' }, ...SORTS.map(tile)), ...(more.length > 1 ? [el('div', { className: 'hues' }, ...more.map(r => { const b = el('button', { type: 'button', className: 'hue', onclick: () => call(r.id) }); b.style.background = r.hex; b.setAttribute('aria-label', r.name); b.setAttribute('aria-pressed', r.id === at); return b }))] : []),
      el('div', { className: 'far' }, ...[...far, home].filter(Boolean).map(p => el('button', { type: 'button', className: 'chip', textContent: p.name === 'Showground gate' ? 'Showground' : p.name, onclick: () => { show(false); g.goTo(p) } }))))
  }
  box.onclick = () => show(); flyB.onclick = () => { if (!allowed() || !horse.wings) return; tip(''); horse.flying ? horse.down() : horse.up(); taught() }
  const taught = () => { if (!horse.flying || (set.flown || 0) >= 3) return; set.flown = (set.flown || 0) + 1; saveSettings(); setTimeout(() => { if (horse.flying) tip(ui.touch ? 'Hold to fly. Slide up to go higher, down to go lower. Let go to land' : 'Up arrow flies. Space goes higher, down arrow lower', 6500) }, 1300) }

  /* ---------- coming when it's called ---------- */
  async function call(id) {
    show(false); if (!allowed() || id === now() || coming) return; last[sortOf(id)] = id; saveSettings(); const ride = S.ride, look = tidy({ ...g.myLook(), ride: id }), r = rideOf(look); sound.summon?.(r.sort); if (!ready(look)) { toast('It\u2019s on its way', 9000); try { await dragonKit() } catch { toast('It couldn\u2019t hear you. Check your signal and try again'); return } toast('', 1) } if (S.ride !== ride || coming || !allowed()) return
    // the same sort in another colour: it changes where it stands
    if (g.mount.fits(look) && r.sort === rideOf(g.mount.look).sort) { g.take(look, g.mount); magic.burst(horse.s, flier(look)?.big || 1, r.hex); sound.sparkle?.(); return }
    const m = makeMount(g.kit, look, { quality: g.quality, level: 1 }); m.rider.group.visible = false; g.scene.add(m.group); const s = { ...horse.s, look: { yaw: 0, pitch: 0 }, air: null, near: null, trail: null, fall: 0, refuse: 0, pat: 0, wave: 0, fly: 1, vy: 0, pitch: 0, roll: 0, beat: 0, work: 1, ground: (x, z) => place.ground(x, z, s.y) }
    coming = { id, m, s, t: 0, look, side: Math.random() < .5 ? 1 : -1, wings: flier(look), o: {}, last: null }; if (r.sort === 'dragon') setTimeout(() => sound.roar?.(.5, 30), 350)
  }
  function step(dt) {
    horse.s.trick = performance.now() - fire < 600 // the others see it too
    for (const o of going) leave(o, dt); going = going.filter(o => { if (!o.done) return true; o.m.dispose(); return false }); if (!coming) return; const k = coming, s = k.s, h = horse.s; k.t += dt; if (!allowed()) return drop()
    // it comes in over your shoulder, so that you see it go by, and lands a little way in front of you, wherever you've got to by then
    const T = k.wings ? 3 : 2.4, u = clamp(k.t / T, 0, 1), e = 1 - (1 - u) ** 2, big = k.wings?.big || 1, far = k.wings ? 9 + 3 * big : 6, ahead = lerp(k.wings ? -62 : -22, far, e), out = lerp(k.wings ? 11 : 5, 1.2 + big, sm((ahead + 14) / (14 + far))) * k.side, si = Math.sin(h.heading), co = Math.cos(h.heading), x = h.x + si * ahead + co * out, z = h.z + co * ahead - si * out, land = place.ground(x, z, h.y + 3), high = k.wings ? 26 * (1 - e) ** .78 : 0, y = horse.flying ? h.y + high : land + high
    if (k.last) { const dx = x - k.last[0], dz = z - k.last[1], v = Math.hypot(dx, dz) / Math.max(dt, .001); s.speed = v; s.vy = (y - k.last[2]) / Math.max(dt, .001); const a = v > .6 ? Math.atan2(dx, dz) : h.heading, d = Math.atan2(Math.sin(a - s.heading), Math.cos(a - s.heading)); s.turn = clamp(d * 3, -1, 1); s.heading += d * (1 - Math.exp(-dt / .12)) } else s.heading = h.heading; k.last = [x, z, y]
    s.x = x; s.z = z; s.y = y; const up = k.wings && (horse.flying || y - land > .4); s.fly += ((up ? 1 : 0) - s.fly) * (1 - Math.exp(-dt / .12)); s.pitch = up ? clamp(Math.atan2(s.vy, 14), -.5, .3) + sm((u - .7) / .3) * .3 * (1 - sm((u - .95) / .05)) : 0; s.roll = -s.turn * .5 * s.fly; s.work = .6 + .4 * sm((u - .6) / .3); s.beat = (s.beat + dt * (k.wings?.beat || 1) * 1.1) % 1; s.gait = up ? 3 : clamp(s.speed / 2.6, 0, 3); s.phase = (s.phase + dt * clamp(s.speed / 4, 0, 1.6)) % 1; k.m.step(dt, s); magic.trail(dt, s, k.wings?.sort, k.o, k.m, 'coming')
    if (u >= 1) { coming = null; magic.forget('coming'); const was = g.mount, from = { ...h, look: { yaw: 0, pitch: 0 }, ground: (x, z) => place.ground(x, z, from.y) }, wings = horse.wings; was.rider.group.visible = false; going.push({ m: was, s: from, t: 0, wings: wings || horse.flying ? wings : null, o: {} }); k.m.rider.group.visible = true; horse.s.x = s.x; horse.s.z = s.z; if (!horse.flying) horse.s.y = s.y; g.take(k.look, k.m); g.slide(from.x - s.x, from.y - horse.s.y, from.z - s.z); if (!horse.wings && horse.flying) { horse.flying = false } magic.burst({ x: s.x, y: horse.s.y + .6, z: s.z }, big, rideOf(k.look).hex, 34); sound.sparkle?.(); g.cheer(k.wings?.sort); horse.s.fly = horse.flying ? 1 : 0; if (horse.wings && (set.met || 0) < 3) { set.met = (set.met || 0) + 1; saveSettings(); tip(ui.touch ? 'Ride it, or tap the wing to fly' : 'Ride it, or press F to fly', 5000) } }
  }
  function leave(o, dt) { // the old one goes on a little way by itself
    const s = o.s; o.t += dt; const up = o.wings && o.t > .5; s.speed += ((o.t < .5 ? 1 : 7) - s.speed) * (1 - Math.exp(-dt / .5)); s.gait = clamp(s.speed / 2.4, 0, 3.4); s.turn = o.t < 1.4 ? -.5 * (o.side ||= Math.random() < .5 ? -1 : 1) : 0; s.heading += s.turn * dt; s.x += Math.sin(s.heading) * s.speed * dt; s.z += Math.cos(s.heading) * s.speed * dt; s.fly = (s.fly || 0) + ((up || (o.wings && s.fly > .5) ? 1 : 0) - (s.fly || 0)) * (1 - Math.exp(-dt / .25)); s.vy = up ? 5 : 0; s.y = up || s.y - place.ground(s.x, s.z, s.y) > 1.5 ? s.y + s.vy * dt : place.ground(s.x, s.z, s.y); s.pitch = up ? .3 * s.fly : 0; s.roll = 0; s.work = 1; s.beat = ((s.beat || 0) + dt * (o.wings?.beat || 1)) % 1; s.phase = (s.phase + dt * clamp(s.speed / 3.6, 0, 1.6)) % 1; s.length = 3.4; s.air = s.near = null; o.m.step(dt, s)
    if (o.t > 2.4 && !o.done) { o.done = true; magic.burst(s, o.wings?.big || 1, null, 30) }
  }
  function drop() { if (coming) { coming.m.dispose(); coming = null; magic.forget('coming') } for (const o of going) o.m.dispose(); going = [] }

  /* ---------- every frame ---------- */
  let was = ''
  function buttons() { // which buttons are up
    const a = allowed(), f = a && !!horse.wings, state = `${a}${f}${horse.flying}${horse.settling}${now()}`; if (!a && open) show(false); if (state === was) return; was = state; box.hidden = !a; flyB.hidden = !f; flyB.className = 'big' + (horse.flying ? ' land' : '') + (horse.settling ? ' on' : ''); flyB.innerHTML = ICON[horse.flying ? 'land' : 'fly'] + `<b>${horse.flying ? 'Land' : 'Fly'}</b>`; box.replaceChildren(picture(now() === 'own' ? 'unicorn' : 'own'), el('b', { textContent: 'Call' }))
  }
  // A tap in the air: a dragon breathes fire, and the others scatter stars
  function trick() { const r = rideOf(g.mount.look), t = performance.now(); if (t - fire < 700) return true; fire = t; if (r.sort === 'dragon') { g.trail.fire = .75; g.trail.hue = r.dragon; g.mount.breathe(.8); sound.flame?.() } else { magic.burst(horse.s, 1.2, null, 46); sound.sparkle?.(); if (Math.random() < .5) sound.horse('whinny') } return true }
  return { call, step, buttons, trick, drop, show, get open() { return open }, get busy() { return !!coming } }
}
