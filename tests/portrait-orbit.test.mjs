import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitOrbit} from '../src/portrait-orbit.ts';

test('shared orbit scratch slot tracks each materialized slot without aliasing',()=>{
  const slot=portraitOrbit(0),first=portraitOrbit(0);
  for(let count=20;count<=25;count++){
    for(let i=-count;i<=2*count;i++){
      const angle=.55+i/count*Math.PI*2;
      assert.equal(portraitOrbit(angle,slot),slot);
      assert.deepEqual(slot,portraitOrbit(angle));
      assert.ok(Math.abs(Math.hypot(slot.x,slot.y,slot.z)-2.15)<1e-12);
    }
  }
  assert.deepEqual(first,{x:2.15,y:0,z:-0,size:.36});
});
