import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {particleModels,createParticleObject} from '../src/particle-library.ts';
import {createMotionPicker,transitionMotions,transitionMotionAt} from '../src/particle-motions.ts';
import {seeded} from '../src/vendor/cool-particles/brush.ts';
import {prepareFootballSurface,FootballTransition,createFootballParticles} from '../src/football-transition.ts';

test('all 26 original kit models have bounded finite geometry and matching depth walls',()=>{
 assert.equal(particleModels.length,26);
 assert.equal(new Set(particleModels.map(m=>m.name)).size,26);
 for(let i=0;i<particleModels.length;i++){
  const model=createParticleObject(i),surface=model.userData.particleSurface;
  assert.equal(surface.positions.length,18000,model.name);
  assert.ok(surface.positions.every(Number.isFinite),model.name);
  assert.ok(Math.max(...surface.positions.map(Math.abs))<1.65,model.name);
  const wall=model.children[0].geometry.attributes.position;
  assert.equal(wall.count%3,0,model.name);assert.ok(wall.array.every(Number.isFinite),model.name);
  prepareFootballSurface(model);
  const dots=model.children.find(o=>o instanceof THREE.Points);
  assert.equal(dots.material.uniforms.openSurface.value,1);
  assert.equal(dots.geometry.attributes.position.array,surface.positions);
 }
});
test('random motion bags cover every effect once and never repeat at boundaries',()=>{
 const pick=createMotionPicker(seeded(49));let previous;
 for(let bag=0;bag<100;bag++){
  const names=[];
  for(let i=0;i<6;i++){const name=pick();assert.notEqual(name,previous);names.push(name);previous=name;}
  assert.deepEqual([...names].sort(),[...transitionMotions].sort());
 }
});
test('each kit preset finishes before the shared handoff and cancels cleanly',()=>{
 for(const motion of transitionMotions){
  for(const p of [0,.78,1]){
   const state=transitionMotionAt(motion,p);
   assert.ok(Math.abs(state.gather-1)<1e-10,motion);
   assert.ok(Math.abs(state.burst)<1e-10,motion);
   assert.ok(Math.abs(state.envelope)<1e-10,motion);
  }
  const root=new THREE.Group(),source=createParticleObject(0),target=createParticleObject(5);
  prepareFootballSurface(source);prepareFootballSurface(target);root.add(source);
  const t=new FootballTransition(root,target,createFootballParticles(),source,motion);
  assert.deepEqual(t.points.geometry.attributes.destination.array,target.userData.particleSurface.positions);
  t.tick(.9,50,1,false);assert.equal(t.diagnostics.motion,motion);
  for(const key of ['gather','burst','scan','twinkle','motionEnvelope'])assert.ok(Number.isFinite(t.points.material.uniforms[key].value));
  t.dispose();assert.equal(source.children.find(o=>o instanceof THREE.Points).material.uniforms.opacity.value,1);
 }
});
