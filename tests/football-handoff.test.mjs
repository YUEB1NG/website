import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FootballTransition,createFootballParticles} from '../src/football-transition.ts';
function setup(){const root=new THREE.Group(),source=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshPhongMaterial());root.add(source);const target=new THREE.Group();target.add(new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshPhongMaterial()));return {source,transition:new FootballTransition(root,target,createFootballParticles(),source)};}
test('restored 2.15 second morph has a particle-only stage and a gradual overlapping reveal',()=>{
 const {transition:t}=setup();let crossover=0,particleOnly=0,previous=0;
 assert.equal(t.duration,2.15);
 for(let frame=0;frame<1000;frame++){
  t.tick(t.duration/1000,50,1,false);const d=t.diagnostics;
  if(d.progress>.13&&d.progress<.78){assert.equal(d.targetVisible,false);particleOnly++;}
  const opacity=t.target.children[0].material.opacity;assert.ok(opacity>=previous);previous=opacity;
  if(opacity>0&&opacity<1)crossover++;
 }
 assert.ok(particleOnly>400);assert.ok(crossover>200);assert.equal(previous,1);t.dispose();
});

test('reduced motion and cancellation restore all materials',()=>{
 for(const reduced of [false,true]){const {source,transition:t}=setup();t.tick(.8,50,1,reduced);if(reduced){assert.equal(t.target.children[0].material.opacity,1);assert.equal(t.points.material.uniforms.opacity.value,0);}t.dispose();assert.equal(source.material.opacity,1);assert.equal(source.visible,true);assert.equal(t.points.parent,null);assert.equal(t.target.children[0].material.opacity,1);}
});

import {footballRate,handoffAngle,transitionMotions} from '../src/particle-motions.ts';

test('launch and landing match native angular speeds even across dropped frames',()=>{
 const duration=2.15,step=1e-5;
 for(const sourceRate of [.032,-.027,.046,footballRate]){
  const at=age=>handoffAngle(age,duration,sourceRate);
  assert.equal(at(0),0);
  assert.ok(Math.abs(at(step)/step-sourceRate)<1e-7);
  assert.ok(Math.abs((at(duration)-at(duration-step))/step-footballRate)<1e-7);
  // No held frame while the two shells are both hidden. The retrograde
  // worlds blend into forward flight before this window begins.
  for(let i=13;i<78;i++)assert.ok(at((i+1)*duration/100)>at(i*duration/100));
  assert.ok(at(.6*duration)-at(.3*duration)>1);
  assert.equal(at(duration),at(duration+3));
 }
});

test('one angular clock drives both meshes and reusable point buffers for every preset',()=>{
 const points=createFootballParticles(), attr=points.geometry.attributes;
 const buffers=Object.values(attr).map(a=>a.array);
 for(const motion of transitionMotions){
  const host=new THREE.Group(),source=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshPhongMaterial());
  const target=new THREE.Group();target.add(source.clone());target.children[0].material=source.material.clone();
  host.scale.setScalar(.9);host.add(source);source.rotation.set(.33,3.19,0);
  source.userData.handoffSpin=.033;
  const t=new FootballTransition(host,target,points,source,motion);
  const u=points.material.uniforms;
  const initial=source.matrix.clone();
  let previous=0;
  for(const p of [0,.05,.22,.39,.5,.61,.78,.95,.999,1]){
   t.tick((p-previous)*t.duration,48,2,false);previous=p;
   const d=t.diagnostics;
   assert.equal(d.sourceAngle,d.particleAngle);
   assert.equal(d.particleAngle,d.targetAngle);
   assert.ok(Math.abs(d.targetAngle-3.19-handoffAngle(t.age,t.duration,.033))<1e-6);
   const spun=u.sourceSpin.value.clone().multiply(initial);
   assert.ok(spun.elements.every((v,i)=>Math.abs(v-source.matrix.elements[i])<1e-6));
   assert.ok(u.destinationMatrix.value.equals(target.matrix));
   assert.ok(Math.abs(u.orbit.value.length()-1)<1e-6);
   Object.values(attr).forEach((a,i)=>assert.equal(a.array,buffers[i]));
  }
  t.dispose();
  assert.equal(source.rotation.y,3.19);
  assert.equal(source.visible,true);
  assert.equal(points.parent,null);
 }
});

test('the last partial frame coasts at native speed without a stop or phase slip',()=>{
 for(const hz of [24,30,50,59.94,60,90,120]){
  const {transition:t}=setup();
  let angle=t.target.rotation.y;
  for(let i=0;i<Math.ceil(hz*t.duration)+2;i++){
   const done=t.tick(1/hz,45,1,false);
   if(done){
    assert.ok(Math.abs((t.target.rotation.y-angle)*hz-footballRate)<1e-7);
    break;
   }
   angle=t.target.rotation.y;
  }
  assert.equal(t.diagnostics.progress,1);t.dispose();
 }
});
