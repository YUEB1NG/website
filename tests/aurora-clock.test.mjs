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

test('restoring motion while suspended cannot replay the settled greeting',()=>{
  const page=scene();
  page.clock.start();
  page.expose();
  page.advance(100);
  assert.equal(page.advance(750),.75);
  assert.equal(page.clock.settle(16.75),16.75);
  page.lifecycle('pagehide');
  page.clock.start(); // A renderer hand-off cannot restart the static score.
  page.lifecycle('pageshow');
  assert.equal(page.clock.lastSeconds,16.75);
  assert.equal(page.advance(4500),16.75);
  assert.equal(page.advance(125),16.875);
});

test('a reduced frame before the initial handshake stays settled on exposure',()=>{
  const page=scene();
  page.clock.settle(16.75);
  page.clock.start(0);
  assert.equal(page.advance(900),16.75);
  page.expose();
  assert.equal(page.advance(500),16.75);
  assert.equal(page.advance(250),17);
});

test('a held WebGL frame survives the initial observer callback and a real rotation',()=>{
  const code=html.slice(html.indexOf('const resizeScene = session.guard('),html.indexOf('const changeMotion = session.guard('));
  const canvas={clientWidth:844,clientHeight:390,width:844,height:390};
  const size={x:844,y:390};
  const events=[];
  let ratio=1;
  const page=scene();
  const treeClock=page.clock;
  treeClock.start();
  const resize=runInNewContext(code+'\n;resizeScene',{
    canvas,treeClock,treeFrame:{value:size},lost:false,
    renderer:{getPixelRatio:()=>ratio},session:{guard:fn=>fn},
    resize(seconds){
      size.x=canvas.clientWidth;size.y=canvas.clientHeight;
      canvas.width=Math.floor(size.x*ratio);canvas.height=Math.floor(size.y*ratio);
      events.push('resize',seconds);
    }
  });
  resize();
  assert.deepEqual(events,[]);
  canvas.clientWidth=390;canvas.clientHeight=844;
  resize();resize();
  assert.deepEqual(events,['resize',0]);
  ratio=1.6;
  resize();resize();
  assert.deepEqual(events,['resize',0,'resize',0]);
  page.expose();
  assert.equal(treeClock.waiting,false);
  canvas.clientHeight=780;
  resize();
  assert.deepEqual(events,['resize',0,'resize',0,'resize',0]);
  // Repainting at exposure must not have started the animation early.
  assert.equal(page.advance(900),0);
  assert.equal(page.advance(700),.7);
  canvas.clientHeight=792;
  resize();resize();
  assert.deepEqual(events.slice(6),['resize',.7]);
});
