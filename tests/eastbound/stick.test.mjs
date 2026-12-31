// The joystick: how a thumb becomes throttle and brake, and how it comes to the thumb and goes home again. And the words on the button that picks the road.
import test from 'node:test'; import assert from 'node:assert/strict'
import { Stick, pushed, GO, BRAKE } from '../../single-player/eastbound/stick.js'
import { places, trip, away } from '../../single-player/eastbound/places.js'
const el = () => ({ style: {}, dataset: {} }), make = () => { const knob = el(), box = Object.assign(el(), { querySelector: () => knob }), s = new Stick(box, { getBoundingClientRect: () => ({ left: 240, top: 680, width: 130, height: 130 }) }); s.rest(); return s }

test('up is go, down is brake, and a thumb that is only resting does neither', () => {
  for (const dy of [0, 5, -5, GO[0], -GO[0], BRAKE[0]]) assert.deepEqual([pushed(-Math.abs(dy)).gas === 0 || Math.abs(dy) > GO[0], pushed(Math.min(dy, BRAKE[0])).brake], [true, 0]); assert.deepEqual(pushed(-GO[1]), { gas: 1, brake: 0 }); assert.deepEqual(pushed(BRAKE[1]), { gas: 0, brake: 1 }); assert.deepEqual(pushed(-900), { gas: 1, brake: 0 }); assert.deepEqual(pushed(900), { gas: 0, brake: 1 })
  let was = -1; for (let dy = 0; dy <= 80; dy += 4) { const { gas, brake } = pushed(-dy); assert.ok(gas >= was && gas <= 1 && !brake); was = gas }
})
test('it rests in its corner, comes to the thumb, and glides home when let go', () => {
  const s = make(), run = (secs, o = {}) => { for (let t = 0; t < secs; t += 1 / 60) s.tick(1 / 60, { show: true, ...o }) }; run(.1); assert.deepEqual([s.x, s.y, s.r], [305, 745, 65]); assert.ok(s.over(300, 700)); assert.ok(!s.over(100, 400))
  s.grab(100, 400); run(.2, { dx: 30, dy: -24 }); assert.deepEqual([s.x, s.y], [100, 400]); assert.ok(Math.abs(s.kx - 30) < 1 && Math.abs(s.ky + 24) < 1); assert.deepEqual([s.glass.x, s.glass.y], [100, 400]); run(.3, { dx: 400, dy: 0 }); assert.ok(Math.hypot(s.kx, s.ky) < s.r * .75, 'the knob never leaves the glass'); s.rest(); assert.equal(s.x, 100, 'turning the phone does not pull it out from under the thumb')
  s.drop(); run(1.2); assert.ok(Math.hypot(s.x - 305, s.y - 745) < 1 && Math.hypot(s.kx, s.ky) < 1); run(.5, { lean: -1, gas: 1 }); assert.ok(s.kx < -20 && s.ky < -20, 'keys move it too'); assert.equal(s.box.dataset.does, 'go'); s.tick(1 / 60, { show: false }); assert.equal(s.glass, null)
})
test('with nowhere to rest there is no joystick', () => { const s = new Stick(Object.assign(el(), { querySelector: el }), { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); s.rest(); s.tick(1 / 60, { show: true }); assert.deepEqual([s.on, s.glass, s.over(5, 5)], [false, null, false]) })
test('every place can be told apart from its neighbours by name', () => { for (const id of ['a406', 'm62', 'm25']) { const names = places(id).map(p => p.name); assert.equal(new Set(names).size, names.length, id) } assert.equal(trip('a406', 'hanger-lane', 'redbridge').to.name, 'Redbridge'); assert.equal(away('m25', 'j13', true).back, true) })
