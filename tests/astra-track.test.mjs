import test from 'node:test';
import assert from 'node:assert/strict';
import { track, book, viewOf, section } from '../single-player/astra/track.js?v=4';
import { routes } from '../single-player/astra/specs.js?v=4';

test('all three timed courses use their complete surveyed centreline',()=>{
  assert.deepEqual(Object.keys(routes),['a406','m25','m62']);
  let segments=0;
  for(const id in routes){
    const {length}=routes[id],{coord,pts,link}=track(id);
    assert.equal(length,book[id].length);
    assert.equal(pts.length*2,book[id].delta.length);
    segments+=pts.length-1;
    assert.ok(Math.abs(pts.at(-1)[2]-length)<.01);
    const url=new URL(link);
    assert.equal(url.hostname,'www.google.com');
    assert.equal(url.searchParams.get('waypoints').split('|').length,3);
    assert.equal(url.searchParams.get('origin')===url.searchParams.get('destination'),id==='m25');
    const ends=coord(length);
    assert.equal(Math.hypot(ends[0],ends[1])<.01,id==='m25');
    for(let d=0;d<=length+500;d+=500){
      const {data,bearing,slope}=viewOf(id,d);
      assert.ok(Number.isFinite(bearing+slope)&&data.every(Number.isFinite));
      assert.equal(Math.hypot(...data.slice(112,115)),0);
      assert.ok(section(id,d));
    }
  }
  assert.equal(segments,6515);
});
