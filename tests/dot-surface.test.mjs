import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {prepareFootballSurface,FootballTransition,createFootballParticles} from '../src/football-transition.ts';
test('settled shell and morph target share the exact same samples',()=>{
 const root=new THREE.Group();
 const source=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshPhongMaterial({color:0x6688cc}));
 root.add(source);prepareFootballSurface(source);
 const target=new THREE.Group();target.add(new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshPhongMaterial({color:0xeeeeee})));
 prepareFootballSurface(target);
 const dots=target.children.find(o=>o instanceof THREE.Points);
 assert.equal(dots.geometry.attributes.position.count,6000);
 assert.equal(target.children[0].material.colorWrite,false);
 const t=new FootballTransition(root,target,createFootballParticles(),source);
 assert.deepEqual(t.points.geometry.attributes.destination.array,dots.geometry.attributes.position.array);
 t.tick(t.duration,50,1,true);
 assert.equal(dots.material.uniforms.opacity.value,1);
 t.dispose();assert.equal(dots.visible,true);
});
test('lattice is deterministic, finite and uniform in radius',()=>{
 const make=()=>{const s=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshPhongMaterial());prepareFootballSurface(s);return s.children[0].geometry.attributes.position.array};
 const a=make(),b=make();assert.deepEqual(a,b);
 for(let i=0;i<a.length;i+=3)assert.ok(Math.abs(Math.hypot(a[i],a[i+1],a[i+2])-1.006)<1e-6);
});
test('cancelling restores point opacities as well as invisible depth shells',()=>{
 const root=new THREE.Group(),source=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshPhongMaterial());
 root.add(source);prepareFootballSurface(source);
 const target=new THREE.Group();target.add(new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshPhongMaterial()));prepareFootballSurface(target);
 const t=new FootballTransition(root,target,createFootballParticles(),source);t.tick(.5,50,1,false);t.dispose();
 assert.equal(source.children[0].material.uniforms.opacity.value,1);
 assert.equal(target.children.find(o=>o instanceof THREE.Points).material.uniforms.opacity.value,1);
 assert.equal(source.material.colorWrite,false);
});
