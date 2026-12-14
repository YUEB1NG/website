import test from 'node:test';
import assert from 'node:assert/strict';
import {treePrefetch} from '../src/aurora.ts';

function setup(t,{idle=true,online=true,reducedData=false,connection}={}){
  const jobs=[],requests=[];
  const globals={
    window:idle?{requestIdleCallback:fn=>jobs.push(fn)}:{setTimeout:fn=>jobs.push(fn)},
    document:{hidden:false},
    navigator:{connection,onLine:online},
    matchMedia:query=>({matches:reducedData&&query==='(prefers-reduced-data: reduce)'}),
    fetch:async(url,init)=>{requests.push({url,init});throw new Error('optional download failed');}
  };
  for(const [key,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
  }
  let settled=false;
  const warm=treePrefetch(()=>settled);
  return {jobs,requests,warm,setHome:value=>{settled=value;}};
}

test('one low priority tree document, only on a settled visible home and never retrying on failure',t=>{
  const {jobs,requests,warm,setHome}=setup(t);
  warm.schedule();
  assert.equal(jobs.length,0);
  setHome(true);
  warm.schedule();warm.schedule();
  assert.equal(jobs.length,1);
  setHome(false); // replay or gesture began while idle work was pending
  jobs.shift()();
  assert.equal(requests.length,0);
  setHome(true);
  warm.schedule();
  document.hidden=true;
  jobs.shift()();
  warm.schedule();
  assert.equal(jobs.length,0);
  assert.equal(requests.length,0);
  document.hidden=false;
  warm.schedule();jobs.shift()();warm.schedule();
  assert.equal(jobs.length,0);
  assert.equal(requests.length,1);
  const [{url,init}]=requests;
  assert.equal(url,'/aurora-christmas-tree.html');
  assert.equal(init.priority,'low');
  assert.equal(init.mode,'same-origin');
  assert.equal(init.cache,undefined);
});

test('opening before a pending fallback timer supersedes speculation for this visit',t=>{
  const {jobs,requests,warm,setHome}=setup(t,{idle:false});
  setHome(true);
  warm.schedule();
  warm.visited();
  jobs.shift()();
  warm.schedule();
  assert.equal(jobs.length,0);
  assert.equal(requests.length,0);
});

test('skip speculative data on restricted or slow networks',async t=>{
  for(const options of [{online:false},{reducedData:true},{connection:{saveData:true}},
      {connection:{effectiveType:'3g'}},{connection:{effectiveType:'4g',downlink:0.7}}]){
    await t.test(JSON.stringify(options),ctx=>{
      const {jobs,requests,warm,setHome}=setup(ctx,options);
      setHome(true);
      warm.schedule();jobs.shift()();warm.schedule();
      assert.equal(jobs.length,0);
      assert.equal(requests.length,0);
    });
  }
});

test('a real tap supersedes a speculative request even mid-body',async t=>{
  const {jobs,requests,warm,setHome}=setup(t);
  let finish;
  const body=new Promise(resolve=>{finish=resolve;});
  globalThis.fetch=async(url,init)=>{requests.push({url,init});return {blob:()=>body};};
  setHome(true);
  warm.schedule();jobs.shift()();
  await Promise.resolve();
  assert.equal(requests[0].init.signal.aborted,false);
  warm.visited();
  assert.equal(requests[0].init.signal.aborted,true);
  finish();
  warm.schedule();
  assert.equal(jobs.length,0);
});
