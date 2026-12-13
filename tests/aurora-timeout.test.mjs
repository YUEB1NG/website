import test from 'node:test';
import assert from 'node:assert/strict';
import {bindAurora} from '../src/aurora.ts';

test('the tree watchdog gives a blocked event queue one bounded grace period',t=>{
  let now=0,id=0;
  const tasks=new Map();
  class Element extends EventTarget {
    attrs=new Map();
    dataset={};
    classList={
      contains:k=>this.classes.has(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)
    };
    classes=new Set();
    setAttribute(k,v){this.attrs.set(k,v)}
    hasAttribute(k){return this.attrs.has(k)}
    removeAttribute(k){this.attrs.delete(k)}
    showModal(){this.setAttribute('open','')}
    close(){this.removeAttribute('open')}
    append(frame){this.child=frame}
    remove(){if(dialog.child===this)dialog.child=null}
    querySelector(){return status}
    focus(){}
  }
  const trigger=new Element(),dialog=new Element(),status=new Element();
  const globals={
    document:{
      querySelector:s=>s==='#tree-toggle'?trigger:dialog,
      createElement:()=>Object.assign(new Element(),{contentWindow:{}})
    },
    window:Object.assign(new EventTarget(),{setTimeout:(fn,ms)=>{tasks.set(++id,{fn,ms});return id;}}),
    location:{origin:'https://example.test'},
    history:{state:null,pushState(){},back(){}},
    matchMedia:()=>({matches:true})
  };
  for(const [key,value] of Object.entries(globals)){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key];});
  }
  t.mock.method(performance,'now',()=>now);
  t.mock.method(globalThis,'clearTimeout',key=>tasks.delete(key));
  const tree=bindAurora(()=>true,()=>{});
  const open=()=>{
    trigger.dispatchEvent(new Event('click'));tree.mount();
    assert.equal(tasks.size,1);assert.equal(tasks.get(id).ms,15000);
    return dialog.child;
  };
  const send=(frame,type)=>window.dispatchEvent(Object.assign(new Event('message'),{
    source:frame.contentWindow,origin:location.origin,data:{type:'aurora:'+type}
  }));
  const run=(ms,late=0)=>{
    const task=tasks.get(id);assert.equal(task.ms,ms);tasks.delete(id);
    now+=ms+late;task.fn();
  };

  // Normal and slightly late loads still time out in a single step.
  for(const lag of [0,850]){
    open();run(15000,lag);assert.equal(dialog.child,null);run(1800);
  }
  const child=open();run(15000,2550);
  assert.equal(tasks.get(id).ms,2500);assert.equal(dialog.child,child);
  const stale=tasks.get(id).fn;
  send(child,'ready');assert.equal(tasks.size,0);assert.ok(child.classList.contains('ready'));
  stale();assert.equal(dialog.child,child);
  send(child,'close');run(60);
  const next=open();stale();send(child,'error');
  assert.equal(dialog.child,next);
  run(15000,1500);run(2500,6000);
  assert.equal(dialog.child,null);run(1800);assert.equal(tasks.size,0);
  const failed=open();run(15000,3000);send(failed,'error');
  assert.equal(dialog.child,null);run(1800);assert.equal(tasks.size,0);
});
