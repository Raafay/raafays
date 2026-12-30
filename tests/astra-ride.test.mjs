// node --test tests/astra-ride.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Ride, lane, miles } from '../single-player/astra/ride.js?v=4';
import { fleet, routes, clock, plateNumber } from '../single-player/astra/specs.js?v=4';
import { laneCount } from '../single-player/astra/track.js?v=4';
import { dimensions } from '../single-player/astra/traffic.js?v=4';

const courses = JSON.parse(readFileSync(new URL('../single-player/astra/courses.json', import.meta.url), 'utf8'));
const hz = 120;
function advance(r, seconds, braking = false, pass) {
  for (let i = 0; i < Math.round(seconds * hz); i++) r.step(1 / hz, braking, pass);
}

// Isolate a manoeuvre from the generator. Full journeys below use real traffic.
function clearRoad(vehicle = 'r7', manual = false, route = 'a406') {
  const r = new Ride(5, route, vehicle, manual);
  r.traffic = [];
  r.next = Infinity;
  return r;
}

test('a single steering target is continuous, persistent and constrained to the road', () => {
  for (const id of ['r7', 'golf']) {
    const r = clearRoad(id);
    r.steer(.37 * lane);
    assert.equal(r.target, .37 * lane);
    advance(r, .1);
    assert.ok(r.x > 0 && r.x < r.target && r.lean > 0);
    advance(r, .9);
    assert.ok(Math.abs(r.x - .37 * lane) < .001);
    r.steer(-20);
    assert.equal(r.target, -.37);
    advance(r, .15);
    assert.ok(r.vx < 0 && r.lean < 0);
    advance(r, 1);
    assert.ok(Math.abs(r.x - r.target) < .001);
    r.steer(20);
    assert.equal(r.target, lane + .37);
    advance(r, 1);
    assert.ok(Math.abs(r.x - r.target) < .002);
    assert.ok(r.distance > 0 && r.mph > 65, 'throttle stays open');
  }
});

test('steering expands only when the lane opens and assists a high-speed lane drop', () => {
  assert.equal(laneCount('a406', 1400), 2, 'a one-lane bottleneck retains a passing lane');
  const a = clearRoad('r7', false, 'm62');
  a.distance = 1200;
  a.steer(-99);
  assert.equal(a.target, -.37);
  advance(a, 1.6);
  a.steer(-99);
  assert.equal(a.target, -lane - .37);
  const r = clearRoad('agera', false, 'm25');
  r.distance = 2932;
  assert.equal(laneCount(r.route, r.distance), 6);
  r.steer(-99);
  assert.equal(r.target, -4 * lane - .37);
  r.x = r.target;
  r.gear = r.spec.gears.length;
  r.mph = r.spec.top;
  const start = r.x;
  advance(r, .1);
  assert.ok(r.x > start && r.x < -2 * lane, 'return is progressive');
  advance(r, .7);
  assert.equal(laneCount(r.route, r.distance), 4);
  assert.equal(r.target, -2 * lane - .37);
  assert.ok(Math.abs(r.x - r.target) < .02);
  r.steer(99);
  assert.equal(r.target, lane + .37, 'right edge never moves');
});

test('automatic gearboxes use every remaining ratio, cap speed and brake under load', () => {
  const limits = { r7: 139, bmw: 188.3, golf: 168, rs3: 186.4, '812': 211.3, agera: 277.87 };
  assert.deepEqual(Object.fromEntries(fleet.map(v => [v.id, v.top])), limits);
  for (const { id, gears, top, red } of fleet) {
    const r = clearRoad(id);
    const first = r.gear, seen = new Set([first]);
    for (let i = 0; i < 60 * hz; i++) {
      r.step(1 / hz);
      seen.add(r.gear);
      assert.ok(r.mph <= gears[r.gear - 1] && r.rpm <= red, id);
    }
    assert.deepEqual([...seen], gears.slice(first - 1).map((_, i) => i + first));
    assert.equal(r.mph, top);
    assert.equal(r.rpm, red);
    const at = r.distance;
    advance(r, 8, true);
    assert.ok(r.mph < top && r.mph > 0 && r.distance > at);
    assert.equal(r.peak, top);
    advance(r, 40);
    assert.equal(r.mph, top);
  }
  const car = clearRoad('golf');
  advance(car, 21);
  const gear = car.gear;
  advance(car, 6, true);
  assert.ok(car.gear < gear, 'automatic downshift after braking');
});

test('manual limiter, shift delay, over-rev protection and top/bottom stops', () => {
  for (const { id, gears, top } of fleet) {
    const r = clearRoad(id, true);
    const first = r.gear;
    advance(r, 6);
    assert.equal(r.gear, first);
    assert.equal(r.mph, gears[first - 1]);
    assert.equal(r.shift(-1), false);
    while (r.gear < gears.length) {
      const at = r.mph;
      assert.equal(r.shift(1), true);
      assert.equal(r.shift(-1), false);
      advance(r, .1);
      assert.equal(r.mph, at, 'no acceleration during gear change');
      advance(r, 20);
      assert.equal(r.mph, gears[r.gear - 1]);
      assert.equal(r.shift(-1), false, 'downshift would over-rev');
    }
    assert.equal(r.mph, top);
    assert.equal(r.shift(1), false);
  }
  const r = clearRoad('bmw', true);
  assert.equal(r.gear, 1);
  assert.equal(r.shift(-1), false);
  assert.equal(r.shift(1), true);
  advance(r, .15);
  assert.equal(r.shift(-1), true, 'safe downshift');
});

test('horn and flash request one safe left move, signal it and respect cooldown', () => {
  const r = clearRoad('r7', false, 'm25');
  r.addCar(0, 1, 90, 1);
  r.addCar(0, 1, 124, 2);
  const [lead, second] = r.traffic;
  assert.equal(r.requestLeft(true), 'moving');
  assert.equal(lead.signal, -1);
  assert.ok(r.highBeam > 0 && !second.yielding);
  assert.equal(r.requestLeft(), 'cooldown');
  advance(r, .5);
  assert.ok(lead.x > -lane && lead.x < 0 && lead.signal === -1);
  assert.equal(r.highBeam, 0);
  advance(r, .5);
  assert.equal(lead.n, -1);
  assert.equal(lead.signal, 0);
  assert.ok(Math.abs(lead.x + lane) < .1);
  advance(r, .4);
  assert.equal(r.requestLeft(), 'moving');
  assert.ok(second.yielding);
});

test('requests cannot force a move into occupied or merging traffic, or off road', () => {
  for (const merging of [false, true]) {
    const r = clearRoad('r7', false, 'm25');
    r.addCar(0, 0, 65, 1);
    r.addCar(merging ? 0 : -1, 4, 83, 2);
    if (merging) r.traffic[1].change = -1;
    assert.equal(r.requestLeft(), 'blocked');
    assert.ok(!r.traffic[0].yielding);
  }
  const r = clearRoad('r7', false, 'm25');
  r.addCar(-2, 0, 50, 1);
  r.addCar(0, 1, 140, 1);
  assert.equal(r.requestLeft(), 'empty');
  r.steer(-2 * lane);
  advance(r, 1.5);
  assert.equal(r.requestLeft(), 'left');
});

test('two-lane horn cannot send a car off road or into a disappearing lane', () => {
  const r = clearRoad();
  r.addCar(0, 0, 85, 0);
  assert.equal(r.requestLeft(), 'left');
  const narrowing = clearRoad('golf', false, 'm62');
  narrowing.distance = 60500;
  narrowing.addCar(0, 1, 50, 0);
  assert.equal(laneCount('m62', 60550), 4);
  assert.equal(laneCount('m62', 60572), 2);
  assert.equal(narrowing.requestLeft(), 'blocked');
});

test('A406 is the default and every vehicle can drive every timed course immediately', () => {
  assert.equal(new Ride().route, 'a406');
  assert.deepEqual(Object.keys(routes).sort(), ['a406', 'm25', 'm62']);
  assert.deepEqual(Object.keys(routes).sort(), Object.keys(courses).sort());
  for (const [route, {length}] of Object.entries(courses)) {
    assert.ok(Number.isSafeInteger(length) && length > 0);
    for (const vehicle of fleet) {
      const r = new Ride(71, route, vehicle.id);
      assert.equal(r.spec.id, vehicle.id);
      assert.equal(r.length, length);
      advance(r, .25);
      assert.ok(r.distance > 0 && !r.finished);
    }
  }
});

test('body widths affect filtering, close passes count once and lorry sides collide', () => {
  for (const id of ['r7', 'agera']) {
    const r = clearRoad(id), events = [];
    r.x = r.target = 1.5;
    r.addCar(0, 0, 3.1, 2);
    advance(r, 2, false, (side, margin) => events.push([side, margin]));
    if (id === 'r7') {
      assert.equal(r.hit, null);
      assert.equal(r.near, 1);
      assert.equal(r.passes, 1);
      assert.equal(events.length, 1);
      assert.equal(events[0][0], -1);
      assert.ok(events[0][1] >= 0 && events[0][1] < .43);
    } else {
      assert.equal(r.hit.kind, 0);
      assert.equal(events.length, 0);
    }
    const lorry = clearRoad(id);
    lorry.addCar(0, 4, -dimensions[4][2] / 2 + 1, 0);
    lorry.step(1 / hz);
    assert.equal(lorry.hit.kind, 4);
  }
});

test('timed recovery preserves distance, charges ten seconds once and restarts from rest', () => {
  for (const route of ['a406', 'm25', 'm62']) {
    const r = new Ride(17, route, 'golf', true);
    advance(r, 10);
    assert.ok(r.hit);
    const at = r.distance, ms = r.ms;
    advance(r, 1);
    assert.equal(r.distance, at);
    assert.equal(r.ms, ms);
    r.recover();
    r.recover();
    assert.equal(r.hit, null);
    assert.equal(r.distance, at);
    assert.equal(r.ms, ms + 10000);
    assert.equal(r.crashes, 1);
    assert.deepEqual([r.mph, r.gear, r.x, r.vx, r.target, r.lean], [0, 1, 0, 0, 0, 0]);
    assert.ok(r.traffic.every(c => c.z > 56));
    advance(r, 1);
    assert.ok(r.mph > 0 && r.distance > at && !r.hit);
    assert.equal(r.ms, ms + 11000);
    r.addCar(0, 1, 0, 1);
    r.step(1 / hz);
    assert.ok(r.hit);
    r.recover();
    assert.equal(r.ms, Math.round(r.time * 1000) + 20000);
  }
});

test('repeatable seeds generate denser groups and new lane changes at higher difficulty', () => {
  assert.deepEqual(new Ride(71).traffic, new Ride(71).traffic);
  assert.notDeepEqual(new Ride(71).traffic, new Ride(72).traffic);
  for (const { id } of fleet) {
    const counts = [0, 0], changes = [0, 0];
    for (let seed = 0; seed < 128; seed++) {
      for (const [i, distance] of [0, 20000].entries()) {
        const r = new Ride(seed, 'a406', id);
        r.traffic = [];
        r.next = 40;
        r.distance = distance;
        r.populate();
        counts[i] += r.traffic.length;
        changes[i] += r.traffic.filter(c => c.change).length;
      }
    }
    assert.ok(counts[1] > counts[0] * 1.2, id);
    assert.equal(changes[0], 0);
    assert.ok(changes[1] > 0);
  }
});

// Steer towards a free lane only after the previous group has passed.
// No position/speed overrides, horns, traffic deletion or skipped sections.
for (const [route, id] of [
  ['m62', 'r7'], ['a406', 'golf'], ['m25', 'agera']
]) {
  test(route + ' with ' + id + ' through live traffic to the finish line', () => {
    const r = new Ride(23, route, id);
    const {length} = courses[route];
    assert.equal(routes[route].length, length);
    let signals = 0, merges = 0, widest = 0;
    for (let i = 0; i < 3600 * 60 && !r.finished; i++) {
      const lead = r.traffic.find(c => !c.passed);
      const group = r.traffic.filter(c => Math.abs(c.z - lead.z) < 7);
      if (group.every(c => !c.passed)) {
        const clear = n => group.every(c => c.n + c.change !== n);
        if (!clear(r.target / lane)) {
          const next = [0, 1].find(clear);
          assert.notEqual(next, undefined);
          r.steer(next * lane);
        }
      }
      if (r.traffic.some(c => c.signal)) signals++;
      r.step(1 / 60);
      if (i % 12 === 0) {
        for (let j = 0; j < r.traffic.length; j++) {
          const c = r.traffic[j];
          const width = laneCount(route, r.distance + c.z);
          if (c.moves && c.signal) merges++;
          widest = Math.max(widest, 2 - Math.round(c.x / lane));
          assert.ok(c.x >= (2 - width) * lane - .4 && c.x <= lane + .4, 'traffic stays on the road');
          for (let k = j - 1; k >= 0 && Math.abs(c.z - r.traffic[k].z) < 10; k--) {
            assert.ok(width > 2, 'two lanes never fill with a pair');
            assert.ok(Math.abs(r.traffic[k].x - c.x) > 2.52, 'merging vehicles remain separate');
          }
        }
      }
      if (r.hit) assert.fail('collision at ' + r.distance + ' metres');
      assert.ok(r.traffic.length < 32 && r.opposite.length < 32);
    }
    assert.ok(signals > 0 && r.passes > 500);
    assert.ok(widest >= 4, 'additional lanes carry traffic');
    assert.ok(merges > 0, 'outer cars signal their return');
    assert.equal(r.finished, true);
    assert.equal(r.distance, length);
    const ms = r.ms;
    assert.ok(ms >= length / (r.spec.top * .44704) * 1000);
    advance(r, 1);
    assert.equal(r.ms, ms);
    assert.equal(r.distance, length);
  });
}

test('timing, units and GB plate dates', () => {
  assert.equal(miles(1609.344), '1.00');
  assert.equal(clock(61023, true), '01:01.023');
  assert.equal(clock(3600000), '60:00');
  const march = new Date('2026-03-01T12:00Z'), september = new Date('2026-09-01T12:00Z');
  assert.equal(plateNumber('  yk26xyz  ', march), 'YK26 XYZ');
  assert.equal(plateNumber('AB76 XYZ', march), null);
  assert.equal(plateNumber('AB76 XYZ', september), 'AB76 XYZ');
  for (const value of ['AB27 XYZ', 'AB01 ABC', 'AZ12 AAA', 'YK12 IQZ', '<name>']) {
    assert.equal(plateNumber(value, september), null);
  }
});
