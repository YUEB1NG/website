import * as THREE from 'three';
import {skin,ribbon,type PlanetTextures} from './world-light';
import {earthDetails} from './tiny-world';
import {worldScenes} from './world-scenes';

export const bodies=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Moon','Sun'];
export const maps=['mercury','venus_surface','earth_daymap','mars','jupiter','saturn','uranus','neptune','moon','sun'];
const axes=[.065,.13,.337,-.09,.12,-.08,.15,.12,-.09,.13];
const spin=[.032,-.027,.033,.037,.046,.04,-.033,.041,.026,.027];
const dusk=[0x91a7e1,0xea9b58,0x466ef5,0xdf735e,0xde986e,0xd7aa79,0x55d9e1,0x476fec,0xa5bfff,0xff8627];

function sunLoops(){
  const loops=new THREE.Group();
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:1},clock:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float opacity,clock;
      void main(){float f=.5+.5*sin(v.x*12.-clock*1.2);
      gl_FragColor=vec4(1.,.56+.37*f,.22+.31*f,(.58+.35*f)*opacity);}`
  });
  for(let i=0;i<9;i++){
    const r=.108+Math.sin(i*35)*.045;
    const a=i*2.40;
    const trail=new THREE.CatmullRomCurve3([new THREE.Vector3(-r,.98,0),new THREE.Vector3(-r*.64,1.04,.028),
      new THREE.Vector3(.02,1+r*1.31,-.025),new THREE.Vector3(r,1.037,0),new THREE.Vector3(r*1.1,.98,0)]);
    const loop=new THREE.Mesh(new THREE.TubeGeometry(trail,36,.012,7,false),material);
    loop.rotation.set(.23*Math.cos(i*15),.1,a);
    loops.add(loop);
  }
  return {loops,material};
}

// Bowl profiles are sculpted into the terrain. The sloping wall, raised lip
// and floor share vertices with the surrounding surface, including the poles.
function basinTerrain(id:number){
  const geometry=new THREE.SphereGeometry(1,256,144);
  const position=geometry.getAttribute('position'),tones=new Float32Array(position.count);
  const v=new THREE.Vector3();
  let stream=1873+id*477;
  const random=()=>(stream=(stream*48271)%2147483647)/2147483647;
  const count=id===3?24:id===8?86:65;
  for(let k=0;k<count;k++){
    const r=(.038+.132*random()**2)*(id===3?.68:1.);
    const dir=new THREE.Vector3().setFromSphericalCoords(1,Math.acos(random()*2-1),random()*Math.PI*2);
    const limit=Math.cos(r*1.46);
    for(let j=0;j<position.count;j++){
      v.fromBufferAttribute(position,j);
      const dot=v.dot(dir);if(dot<limit-.025)continue;
      const d=Math.sqrt(Math.max(0,2*(1-dot/v.length())))/r;
      if(d>1.45)continue;
      const wall=Math.exp(-((d-.91)**2)/.033);
      const floor=1-THREE.MathUtils.smoothstep(d,.22,.96);
      const amount=wall*.108-floor*.192;
      v.multiplyScalar(1+r*amount);
      position.setXYZ(j,v.x,v.y,v.z);
      tones[j]=THREE.MathUtils.clamp(tones[j]+wall*.103-floor*.29,-.325,.105);
    }
  }
  geometry.setAttribute('basin',new THREE.BufferAttribute(tones,1));
  return geometry;
}

export function makeWorld(id:number,assets:PlanetTextures,globeGeometry:THREE.SphereGeometry){
  const root=new THREE.Group();
  root.name=bodies[id];
  if(!globeGeometry.hasAttribute('basin'))globeGeometry.setAttribute('basin',new THREE.BufferAttribute(new Float32Array(globeGeometry.getAttribute('position').count),1));
  const landform=[0,3,8].includes(id)?basinTerrain(id):globeGeometry;
  const ground=new THREE.Mesh(landform,skin(id,assets));
  ground.userData.handoffSpin=spin[id];
  const terrain=id===2?earthDetails():worldScenes(id);
  const disk=id===5||id===6?ribbon(id):null;
  const corona=id===9?sunLoops():null;
  root.add(ground);
  ground.add(...terrain.attached);root.add(terrain.track);
  if(disk)root.add(disk.group);
  if(corona)ground.add(corona.loops);
  const aura=new THREE.Vector3(((dusk[id]>>16)&255)/255,((dusk[id]>>8)&255)/255,(dusk[id]&255)/255);
  const update=(seconds:number,day:number,orbit:number)=>{
    // Camera looks down -Z. Start on central Asia and the Indian Ocean.
    ground.rotation.set(axes[id],(id===2?3.19:.05)+seconds*spin[id],0);
    const u=ground.material.uniforms;
    u.clock.value=seconds;u.day.value=day;
    terrain.update(seconds,day);
    if(disk)disk.material.uniforms.orbit.value=THREE.MathUtils.smoothstep(orbit,0,.46);
    if(corona)corona.material.uniforms.clock.value=seconds;
  };
  update(0,0,0);
  return {root,ground,update,aura,id};
}

export type World=ReturnType<typeof makeWorld>;
