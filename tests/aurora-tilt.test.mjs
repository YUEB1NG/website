import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../public/aurora-christmas-tree.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function treeTilt('), html.indexOf('const treeGesture ='));
const treeTilt=runInNewContext(code+'\n;treeTilt');
const limit=14*Math.PI/180;

test('tree tilt resists the stop and reverses without banking excess travel',()=>{
  const tilt=treeTilt({now:()=>0},{matches:false});
  tilt.drag(.5);
  const middle=tilt.angle();
  assert(middle>limit*.5 && middle<limit);
  tilt.drag(10);
  assert.equal(tilt.angle(),limit);
  tilt.drag(-.005);
  assert(tilt.angle()<limit);
  tilt.drag(-10);
  assert.equal(tilt.angle(),-limit);
});

test('return is monotone, time-based, cancellable and identical at different refresh rates',()=>{
  for(const sign of [1,-1]){
    let now=0;
    const clock={now:()=>now};
    const tilt=treeTilt(clock,{matches:false});
    const slow=treeTilt(clock,{matches:false});
    for(const turn of [tilt,slow]){turn.drag(sign);turn.release();}
    let last=sign*tilt.angle();
    for(now=1;now<=650;now++){
      const current=sign*tilt.angle();
      assert(current>=0&&current<=last);
      if(now===175){
        assert.equal(tilt.angle(),slow.angle());
        slow.drag(0);
      }
      last=current;
    }
    assert.equal(tilt.angle(),0);
    assert(sign*slow.angle()>0); // a fresh grab interrupted the release
  }
});

test('reduced motion and suspension reset the tree without animation',()=>{
  let refreshes=0;
  const clock={now:()=>0,paused:false},motion={matches:true};
  const tilt=treeTilt(clock,motion,()=>refreshes++);
  tilt.drag(1);
  assert.equal(tilt.angle(),limit);
  tilt.release();
  assert.equal(tilt.angle(),0);
  assert.equal(refreshes,2);
  motion.matches=false;
  tilt.drag(-1);
  tilt.release();
  clock.paused=true;
  tilt.release();
  assert.equal(tilt.angle(),0);
  assert.equal(refreshes,2);
});
