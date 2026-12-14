import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../public/aurora-christmas-tree.html',import.meta.url),'utf8');
const source=html.match(/const treeClock = \(\(\) => \{[\s\S]+?^\}\)\(\);/m)?.[0];
assert.ok(source, 'entry clock exists');

function scene(embedded=true) {
  let ms=0, hold=embedded;
  const window=new EventTarget(),document=new EventTarget();
  document.hidden=false;
  window.frameElement=embedded?{hasAttribute:key=>key==='data-hold-score'&&hold}:null;
  const clock=runInNewContext(source+'\n;treeClock',{window,document,performance:{now:()=>ms}});
  return {
    clock, expose(){hold=false;},
    advance(elapsed){ms+=elapsed;return clock.seconds(clock.now());},
    hide(hidden){document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));}
  };
}
test('cached trees do not spend their ascent behind the closed dome',()=>{
  const scene1=scene();scene1.clock.start();
  assert.equal(scene1.advance(1600),0);
  assert.equal(scene1.advance(16),0);
  scene1.expose();
  assert.equal(scene1.advance(200),0);
  assert.equal(scene1.advance(125),.125);
  scene1.clock.start(8);
  assert.equal(scene1.advance(125),.25);
});
test('exposure while hidden does not consume the first visible frame',()=>{
  const scene1=scene();scene1.clock.start(.5);scene1.hide(true);scene1.expose();
  assert.equal(scene1.advance(2000),.5);
  scene1.hide(false);
  assert.equal(scene1.advance(100),.5);
  assert.equal(scene1.advance(125),.625);
});
test('standalone preview preserves its existing clock',()=>{
  const scene1=scene(false);scene1.clock.start(.25);
  assert.equal(scene1.advance(500),.75);
});
