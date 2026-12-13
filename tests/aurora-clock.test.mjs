import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../public/aurora-christmas-tree.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('const treeClock ='),html.indexOf('function treeTilt('));

function scene(embedded=true) {
  let ms=0, hold=embedded;
  const window=new EventTarget(),document=new EventTarget();
  document.hidden=false;
  window.frameElement=embedded?{hasAttribute:key=>key==='data-hold-score'&&hold}:null;
  const clock=runInNewContext(source+'\n;treeClock',{window,document,performance:{now:()=>ms}});
  return {
    clock, expose(){hold=false;},
    advance(elapsed){ms+=elapsed;return clock.seconds(clock.now());},
    hide(hidden){document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));},
    lifecycle(event){window.dispatchEvent(new Event(event));}
  };
}

test('a stalled paint queue cannot consume the opening ascent before exposure',()=>{
  const page=scene();
  page.clock.start();
  assert.equal(page.advance(1250),0);
  page.expose();
  assert.equal(page.advance(310),0);
  assert.equal(page.advance(125),.125);
  page.clock.start(9); // A restarted renderer must not rewind the clock.
  assert.equal(page.advance(125),.25);
});

test('the first visible frame and hidden restores preserve the intended offset',()=>{
  const page=scene();
  page.clock.start(.5);
  page.hide(true);
  page.lifecycle('pagehide');
  page.expose();
  assert.equal(page.advance(5000),.5);
  page.lifecycle('pageshow'); // WebKit may fire this before visibilitychange.
  assert.equal(page.clock.paused,true);
  page.hide(false);
  assert.equal(page.advance(125),.625);
  page.hide(true);
  assert.equal(page.advance(7000),.625);
  page.hide(false);
  assert.equal(page.advance(125),.75);
});

test('a standalone tree starts normally without a parent handshake',()=>{
  const page=scene(false);
  page.clock.start(.25);
  assert.equal(page.advance(500),.75);
});
