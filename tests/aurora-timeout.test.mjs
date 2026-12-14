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
    document:Object.assign(new EventTarget(),{hidden:false,
      querySelector:s=>s==='#tree-toggle'?trigger:dialog,
      createElement:()=>Object.assign(new Element(),{contentWindow:{}})
    }),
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
  let active=true;
  const tree=bindAurora(restoring=>active||restoring,()=>{});
  const open=()=>{
    trigger.dispatchEvent(new Event('click'));
    assert.equal(dialog.child.src,'/aurora-christmas-tree.html');
    assert.ok(dialog.child.hasAttribute('data-approaching'));
    assert.ok(!dialog.hasAttribute('data-horizon'));
    assert.ok(dialog.child.hasAttribute('data-hold-score'));
    assert.equal(tasks.size,0);
    assert.ok(status.classList.contains('sr-only'));
    tree.dock();tree.dock();
    assert.ok(!dialog.child.hasAttribute('data-approaching'));
    assert.ok(dialog.hasAttribute('data-horizon'));
    assert.ok(dialog.child.hasAttribute('data-hold-score'));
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

  // A genuine browser Forward may enter the tree from rest, but a
  // stray click on the hidden greeting must not acquire that privilege.
  active=false;
  trigger.dispatchEvent(new Event('click'));
  assert.ok(!dialog.child);
  history.state={aurora:performance.timeOrigin};
  window.dispatchEvent(new Event('popstate'));
  assert.ok(dialog.child&&tree.loading);
  history.state=null;
  window.dispatchEvent(new Event('popstate'));
  assert.ok(!dialog.child&&!tree.loading);
  active=true;

  // Even an older cached child that paints early cannot cover a moving globe.
  assert.ok(!dialog.child);
  trigger.dispatchEvent(new Event('click'));
  const fast=dialog.child;
  send(fast,'ready');assert.ok(!fast.classList.contains('ready'));
  tree.dock();assert.ok(fast.classList.contains('ready'));assert.equal(tasks.size,0);
  assert.ok(!dialog.hasAttribute('data-horizon'));
  send(fast,'close');run(60);
  trigger.dispatchEvent(new Event('click'));
  window.dispatchEvent(new Event('popstate'));
  assert.equal(tasks.size,0);assert.ok(!dialog.child);assert.ok(!dialog.hasAttribute('aria-busy'));
  tree.dock();send(fast,'ready');assert.ok(!dialog.child);
  // A cancelled slow visit cannot flash its light on the next entrance.
  open();window.dispatchEvent(new Event('popstate'));
  assert.ok(!dialog.hasAttribute('data-horizon'));assert.equal(tasks.size,0);
  // App switching during startup preserves the outstanding budget; a
  // pageshow notification received while hidden cannot start a second timer.
  const loading=open();
  now+=4000;
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pagehide'));
  now+=60000;
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(tasks.size,0);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(tasks.size,1);assert.equal(tasks.get(id).ms,11000);
  send(loading,'ready');assert.equal(tasks.size,0);
  assert.ok(!dialog.hasAttribute('data-horizon'));
  assert.ok(!loading.hasAttribute('data-hold-score'));
  send(loading,'close');run(60);

  // Normal and slightly late loads still time out in a single step.
  for(const lag of [0,850]){
    open();run(15000,lag);assert.equal(dialog.child,null);
    assert.ok(!dialog.hasAttribute('data-horizon'));run(1800);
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
