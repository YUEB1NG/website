import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {openingCovers} from '../src/cover-batch.ts';

function controlled(t,size=25){
 const pending=[],timers=new Map();
 t.mock.method(globalThis,'setTimeout',(fn,ms)=>{
  timers.set(fn,ms);return fn;
 });
 t.mock.method(globalThis,'clearTimeout',fn=>timers.delete(fn));
 const ready=openingCovers(size,()=>new Promise(resolve=>pending.push(resolve)));
 return {pending,ready,timers,expire(){
  assert.deepEqual([...timers.values()],[900]);
  timers.keys().next().value();
 }};
}

test('a full batch opens immediately in pick order, not decode order',async t=>{
 const {pending,ready,timers}=controlled(t);
 for(let i=24;i>=0;i--)pending[i](i);
 assert.deepEqual(await ready,Array.from({length:25},(_,i)=>i));
 assert.equal(timers.size,0);
});

test('the grace period starts at 18 decoded images, and late failures cannot trigger another pass',async t=>{
 const {pending,ready,timers,expire}=controlled(t);
 for(let i=1;i<=17;i++)pending[i](i);
 await flush();
 assert.equal(timers.size,0);
 pending[18](18);
 await flush();
 assert.deepEqual([...timers.values()],[900]);
 for(let i=19;i<25;i++)pending[i](i);
 await flush();
 expire();
 assert.deepEqual(await ready,Array.from({length:24},(_,i)=>i+1));
 assert.equal(timers.size,0);
 pending[0](undefined);
 await flush();
 assert.equal(pending.length,25);
});

test('a stalled substitute uses the same deadline and cannot add a slot after publication',async t=>{
 const {pending,ready,expire}=controlled(t,20);
 pending.forEach((resolve,i)=>resolve(i<2?undefined:i));
 await flush();
 assert.equal(pending.length,22);
 pending[21](21);
 await flush();
 expire();
 const shown=await ready;
 assert.deepEqual(shown,[21,...Array.from({length:18},(_,i)=>i+2)]);
 pending[20](20);
 await flush();
 assert.equal(shown.length,19);
 assert.equal(pending.length,22);
});

test('substitutes fill only missing slots; an outage stops after six extra requests',async t=>{
 let calls=0;
 const art=await openingCovers(20,async()=>{
  const id=calls++;return id===5?undefined:id;
 });
 assert.equal(calls,21);
 assert.deepEqual(art,Array.from({length:20},(_,i)=>i===5?20:i));
 calls=0;
 assert.deepEqual(await openingCovers(25,async()=>{calls++;}),[]);
 assert.equal(calls,31);
});
