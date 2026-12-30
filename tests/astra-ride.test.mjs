import test from 'node:test';
import assert from 'node:assert/strict';
import { Ride, drive, lane, miles } from '../single-player/astra/ride.js';
import { dimensions } from '../single-player/astra/traffic.js';

test('no input leads to impact and freezes the ride',()=>{
  const r=new Ride(71);
  for(let i=0;i<12*120;i++)r.step(1/120);
  assert.equal(r.hit.kind,1);
  assert.equal(r.passes,2);
  const at=r.distance;r.step(1/60);assert.equal(at,r.distance);
});

test('braking, steering, distance units and automatic gears',()=>{
  const a=new Ride(),b=new Ride();
  a.steer(8);assert.equal(a.target,lane);
  a.steer(-8);assert.equal(a.target,-lane);
  a.steer(0);
  for(let i=0;i<120;i++){a.step(1/120);b.step(1/120,true)}
  assert.ok(a.mph>b.mph && a.distance>b.distance);
  assert.equal(miles(1609.344),'1.00');
  assert.equal(drive(185).gear,6);
});

test('deterministic traffic and no forced collision over an hour of continuous traffic',()=>{
  for(const seed of [122,42]){
    const ride=new Ride(seed);
    const input=new Ride(seed);
    assert.deepEqual(ride.traffic,input.traffic);
    // Follow the first clear lane in the next group. Each group must
    // leave time to cross the carriageway after passing the previous one.
    let signals=0;
    for(let i=0;i<3600*60;i++){
      const next=ride.traffic.find(c=>!c.passed);
      const wave=ride.traffic.filter(c=>Math.abs(c.z-next.z)<7);
      const behind=ride.traffic.filter(c=>c.z<next.z-7).every(c=>c.passed);
      if(behind && wave.every(c=>!c.passed)){
        const free=[0,1,-1].filter(n=>wave.every(c=>c.n+c.change!==n));
        assert.ok(free.length>0);
        if(!free.includes(ride.target/lane))ride.steer(free[0]*lane);
      }
      if(ride.traffic.some(c=>c.signal))signals++;
      ride.step(1/60);
      assert.ok(!ride.hit,'blocked at '+ride.distance+'m');
      assert.ok(ride.traffic.length<28 && ride.opposite.length<32);
    }
    assert.ok(signals>0 && ride.passes>4000 && ride.distance>250000);
    assert.ok(ride.mph>180 && ride.mph<=185);
  }
});

test('side contact along the length of a lorry is a crash',()=>{
  const ride=new Ride();ride.traffic=[];
  ride.addCar(0,4,-dimensions[4][2]/2+1,0);
  ride.step(1/120);assert.equal(ride.hit.kind,4);
});
