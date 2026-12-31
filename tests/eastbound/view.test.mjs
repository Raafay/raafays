// The view from behind the bike: where the camera goes, and whether the dots over the others land where the lens really puts them.
import test from 'node:test'; import assert from 'node:assert/strict'
globalThis.document ||= { querySelector: () => null, createElement: () => ({ getContext: () => null }) }
const { Film } = await import('../../single-player/eastbound/film.js'), { Engine } = await import('../../single-player/eastbound/engine.js')
const film = all => new Film({ traffic: { all } }), screen = (w, h) => Object.assign(globalThis, { innerWidth: w, innerHeight: h }), settle = (f, ...a) => { let q; for (let i = 0; i < 300; i++) q = f.tailing(...a); return q }

test('the camera follows the bike across the road, and never falls far behind', () => {
  screen(390, 664); const f = film([]); f.tailing(40, 1 / 60, 0, 1000); let worst = 0; for (let i = 0; i < 120; i++) { const x = Math.min(3.65, i / 60 * 3); worst = Math.max(worst, x - f.tailing(40, 1 / 60, x, 1000 + i).T.x) } assert.ok(worst < .5, `${worst} m`); assert.ok(Math.abs(f.tail.x - 3.65) < .01)
  assert.equal(f.tailing(40, 1 / 60, 30, 1200).T.x, 30, 'after a jump, such as catching the others up, it is simply there')
})
test('it looks far enough down to show the road, whatever the shape of the screen', () => {
  for (const [w, h] of [[390, 664], [390, 844], [320, 568], [820, 1180], [844, 390], [1280, 800], [2560, 1080]]) { screen(w, h); const f = film([]), { fov, drop, high, T } = settle(f, 40, 1 / 60, 0, 0), a = w / h, k = .5 / Math.tan(fov / 2) * Math.pow(a / .46, .38), at = (y, z) => .5 + k * Math.tan(Math.atan((high - y) / z) + drop); assert.ok(at(0, 1e5) > .3 && at(0, 1e5) < .4, `horizon ${w}x${h}`); assert.ok(at(0, T.far + .7) < .93 && at(1.3, T.far) > .42, `the whole bike is in the picture at ${w}x${h}: ${at(1.3, T.far)} to ${at(0, T.far + .7)}`) }
})
test('a lorry right behind brings the camera in a little, and a car does nothing', () => {
  screen(390, 664); const far = settle(film([]), 30, 1 / 60, 0, 1000).T.far, with_ = c => settle(film([c]), 30, 1 / 60, 0, 1000).T.far, lorry = { tall: 4, wide: 2.55, long: 16, x: 0 }
  assert.ok(with_({ ...lorry, s: 1000 - 8 - 4 }) < far - .5); assert.ok(with_({ ...lorry, s: 1000 - 8 - 1 }) >= 3.39); for (const c of [{ ...lorry, s: 1000 - 8 - 12 }, { ...lorry, s: 996, x: 3.6 }, { ...lorry, s: 1030 }, { tall: 1.5, wide: 1.8, long: 4.4, x: 0, s: 994 }]) assert.ok(Math.abs(with_(c) - far) < 1e-6)
})
test('a dot goes where the lens puts the rider', () => {
  for (const aspect of [.46, .587, 1.6, 2.16]) { const k = aspect < 1 ? .20 : .24; for (const [x, y] of [[0, 0], [.3, .2], [-.6, -.5], [.75, .1], [.1, -.8]]) { const [u, v] = Object.getOwnPropertyDescriptor(Engine.prototype, 'seen').value.call({ project: () => [x, y], aspect, bend: k }, [0, 0, 0]), r = (u * u * aspect * aspect + v * v) / (aspect * aspect + 1), b = (1 + k * r) / (1 + k); assert.ok(Math.abs(u * b - x) < 2e-3 && Math.abs(v * b - y) < 2e-3, `${aspect} ${x},${y}`) } } // the same sum as `bend` in lens.js
})
