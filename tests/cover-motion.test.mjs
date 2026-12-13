import assert from 'node:assert/strict';
import {test} from 'node:test';
import {coverDiameter,coverEnvelope,easeCoverContacts,freshCover,projectCover} from '../src/cover-motion.ts';

test('birth sizes vary gently and stay legible over the full visible flight',()=>{
  for(const [w,h] of [[320,568],[390,844],[1440,900],[844,390],[1920,1080]]){
    const lo=coverDiameter(w,h,0),hi=coverDiameter(w,h,1);
    assert.ok(lo/hi>=.7799&&lo/hi<=.7801);
    for(const d of [lo,hi]){
      const f=freshCover();
      for(let i=0;i<=100;i++){
        coverEnvelope(f,d,i/100,1);
        assert.equal(f.visible,i!==0&&i!==100&&f.opacity>.04);
        assert.ok(f.size>17&&f.size<=36);
      }
      coverEnvelope(f,d,.5,0);
      assert.equal(f.visible,false);
    }
  }
});

function portrait(){
  const f=freshCover();
  coverEnvelope(f,30,.5,1);return f;
}
test('passing portraits yield sideways without changing the vertical order or snapping',()=>{
  for(const hz of [30,60,120]){
    const a=portrait(),b=portrait(),frames=[a,b],dt=1/hz;
    let minGap=Infinity,peakBrake=0,peakRate=0;
    for(let i=0;i<=hz;i++){
      const last=a.offsetX;
      a.x=b.x=100;a.y=60*i*dt;b.y=60-a.y;
      easeCoverContacts(frames,dt);
      minGap=Math.min(minGap,Math.hypot(a.x-b.x,a.y-b.y));
      peakRate=Math.max(peakRate,Math.abs(last-a.offsetX)/dt);
      peakBrake=Math.max(peakBrake,a.brake);
      assert.ok(Math.abs(a.y+b.y-60)<1e-8);
      assert.ok(Math.abs(a.x+b.x-200)<1e-8);
    }
    assert.ok(minGap>=29.5,'clearance '+minGap);
    assert.ok(peakBrake>.2&&peakBrake<=.32);
    assert.ok(peakRate<109,'lateral rate '+peakRate);
  }
});

test('release is gradual over 750ms, independent of refresh rate, with clean rebirth',()=>{
  for(const hz of [30,60,120]){
    const a=portrait(),b=portrait(),frames=[a,b];
    easeCoverContacts(frames,1/hz);
    const initial=a.brake,offset=a.offsetX;
    assert.ok(initial>0&&offset!==0);
    b.visible=false;
    for(let i=0;i<hz;i++){
      a.x=0;
      easeCoverContacts(frames,1/hz);
      assert.ok(Math.abs(a.brake/initial-Math.exp(-4*(i+1)/hz))<1e-8);
      assert.ok(Math.abs(a.offsetX/offset-Math.exp(-4*(i+1)/hz))<1e-8);
    }
    assert.equal(b.brake,0);assert.equal(b.offsetX,0);
  }
});

test('viewport reflow preserves the 25 distinct flights and restores the original paths exactly',()=>{
  const paths=Array.from({length:25},(_,i)=>({
    bearing:(i*.61803398875+.29)%1,drift:(i-12)*.005,scaleSample:i/25,
    phase:i*.24,progress:.05+i*.035,delay:i*200,
  }));
  for(const p of paths)projectCover(p,390,844,86,337.6,.28);
  const original=structuredClone(paths);
  for(const p of paths)projectCover(p,1024,720,79.6,288,.28);
  assert.equal(new Set(paths.map(p=>p.progress)).size,25);
  for(const [i,p] of paths.entries()){
    assert.equal(p.progress,original[i].progress);
    assert.equal(p.phase,original[i].phase);
    assert.equal(p.scaleSample,original[i].scaleSample);
    assert.notEqual(p.diameter,original[i].diameter);
    assert.ok(p.endX>=0&&p.endX<=1024);
    projectCover(p,390,844,86,337.6,.28);
  }
  assert.deepEqual(paths,original);
});

test('crowded crossings share one lateral budget per portrait, even after a missed frame',()=>{
  for(const dt of [1/120,1/60,1/30,.064]){
    const frames=Array.from({length:25},portrait),step=Math.min(dt,1/30);
    const positions=frames.map(()=>0),speeds=frames.map(()=>0);
    let moved=false;
    for(let tick=0;tick<160;tick++){
      const ys=[];
      for(const [i,f] of frames.entries()){
        f.x=100+Math.sin(i+tick*.09)*3;
        f.y=100+Math.cos(i+tick*.08)*8;
        // Reflow into a narrower viewport, then let each cover drift apart.
        f.size=tick<40?36:19;
        if(tick>=80)f.x=i*100;
        ys.push(f.y);
      }
      easeCoverContacts(frames,dt);
      for(const [i,f] of frames.entries()){
        assert.equal(f.y,ys[i]);
        assert.ok(Math.abs(f.offsetX-positions[i])<=82*step+1e-9);
        assert.ok(Math.abs(f.velocityX-speeds[i])<=2300*step+1e-9);
        assert.ok(f.brake>=0&&f.brake<=.32);
        moved ||= Math.abs(f.offsetX)>2;
        positions[i]=f.offsetX;
        speeds[i]=f.velocityX;
      }
    }
    assert.ok(moved,'contacts still steer');
    for(const f of frames)f.visible=false;
    easeCoverContacts(frames,dt);
    for(const f of frames){
      assert.equal(f.brake,0);
      assert.equal(f.offsetX,0);
      assert.equal(f.velocityX,0);
      assert.equal(f.trialX,0);
    }
  }
});

test('the trailing cover yields more than the leader, regardless of slot order',()=>{
  for(const reverse of [false,true]){
    const leading=portrait(),following=portrait();
    leading.x=100;following.x=102;leading.y=50;following.y=69;
    easeCoverContacts(reverse?[leading,following]:[following,leading],1/60);
    assert.ok(following.brake>leading.brake&&leading.brake>0);
    assert.ok(following.brake<=.32);
  }
});
