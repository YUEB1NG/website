import {test} from 'node:test';
import assert from 'node:assert/strict';
import {greetingY,planetY,prismPose,worldRadius} from '../src/scene-layout.ts';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' differs from '+b);

test('regular viewports keep the approved Wabi geometry and dissolve curve',()=>{
  for(const height of [568,667,800,844,1080]){
    close(planetY(height),height*.4);
    close(greetingY(height,62.4),Math.min(height*.55+62.4,height-180));
    for(let n=0;n<=500;n++){
      const t=n/500;
      const {radius,mix}=prismPose(height,height-height*.6*t);
      const previous=200-150*t;
      const s=Math.min(1,Math.max(0,(160-previous)/110));
      close(radius,previous);close(mix,s*s*(3-2*s));
    }
  }
});

test('a short screen leaves space between the planet, caption, greeting and footer',()=>{
  for(let height=320;height<=520;height++){
    const y=planetY(height),font=height<=350?18:20,line=height<=350?26:30;
    const top=greetingY(height,font*2.4)-font*.85;
    assert.ok(y>50);
    assert.ok(y+50+21+5<top);
    assert.ok(top+3*line<height-70);
    assert.ok(prismPose(height,height).radius<height*.5);
  }
});

test('every height starts transparent, ends fully visible and clamps overshoot',()=>{
  for(const h of [320,350,375,390,480,520,568,844,1024]){
    const release=planetY(h);
    assert.equal(prismPose(h,h+7).mix,0);
    assert.equal(prismPose(h,release+(.8*(h-release))).mix,0);
    assert.deepEqual(prismPose(h,release-6),{progress:1,radius:50,mix:1});
    let last=0;
    for(let i=0;i<=100;i++){
      const {mix}=prismPose(h,h-(h-release)*i/100);
      assert.ok(mix>=last);last=mix;
    }
  }
});

test('shrink the rendered worlds by 30% at every size without changing the prism',()=>{
  for(const [width,height,offset] of [[390,844,62.4],[1440,900,67.2],[844,320,43.2],[320,568,57.6],[1536,1280,67.2]]){
    const y=planetY(height),gap=greetingY(height,offset)-y-offset*.85/2.4;
    const prior=Math.max(42,Math.min(188,width*.315,height*.158,gap-36,y*.72));
    const radius=worldRadius(width,height,offset);
    close(prismPose(height,y,radius).radius,prior*.70);
    close(prismPose(height,height,radius).radius,Math.min(200,height*.415));
  }
});
