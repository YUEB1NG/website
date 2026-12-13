import * as THREE from 'three';
import { createDotSurface, dotMaterial } from './point-style.ts';
import { createFlightState, footballRate, handoffAngle, transitionMotionAt, transitionMotions, type TransitionMotion } from './particle-motions.ts';

type Surface={positions:Float32Array;colors:Float32Array};
const count=6000;
const dotSurfaces=new WeakMap<THREE.Object3D|THREE.Texture,ReturnType<typeof createDotSurface>>();
type Triangles={areas:Float64Array;total:number};
const triangles=new WeakMap<THREE.BufferGeometry,Triangles>();
const texturePixels=new WeakMap<THREE.Texture,ImageData>();
const preparedSurfaces=new WeakMap<THREE.Object3D|THREE.Texture,Surface>();

/** Cache triangle areas, not thousands of temporary vectors on every click. */
function triangleTable(geometry:THREE.BufferGeometry){
  const existing=triangles.get(geometry);if(existing)return existing;
  const p=geometry.attributes.position,index=geometry.index,areas=new Float64Array((index?.count??p.count)/3);
  let total=0;
  for(let i=0;i<areas.length;i++){
    const a=index?index.getX(i*3):i*3,b=index?index.getX(i*3+1):i*3+1,c=index?index.getX(i*3+2):i*3+2;
    const ux=p.getX(b)-p.getX(a),uy=p.getY(b)-p.getY(a),uz=p.getZ(b)-p.getZ(a),vx=p.getX(c)-p.getX(a),vy=p.getY(c)-p.getY(a),vz=p.getZ(c)-p.getZ(a);
    total+=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)*.5;areas[i]=total;
  }
  const result={areas,total};triangles.set(geometry,result);return result;
}
function search(areas:Float64Array,value:number){let a=0,b=areas.length-1;while(a<b){const m=(a+b)>>1;if(areas[m]<value)a=m+1;else b=m;}return a;}

function surface(root:THREE.Object3D,space:THREE.Matrix4,solid=false):Surface {
  root.updateWorldMatrix(true,true);
  const meshes:{geometry:THREE.BufferGeometry;material:THREE.MeshPhongMaterial;matrix:THREE.Matrix4;table:Triangles;end:number}[]=[];
  let total=0;
  root.traverseVisible(object=>{
    if(!(object instanceof THREE.Mesh)||object.userData.transitionIgnore)return;
    if(object.geometry instanceof THREE.SphereGeometry&&object.geometry.parameters.radius<.99)return;
    const material=object.material as THREE.MeshPhongMaterial;
    if(Array.isArray(material)||material.transparent||material instanceof THREE.ShaderMaterial)return;
    const table=triangleTable(object.geometry);if(!table.total)return;
    const matrix=new THREE.Matrix4().multiplyMatrices(space,object.matrixWorld),e=matrix.elements;
    total+=table.total*(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]);
    meshes.push({geometry:object.geometry,material,matrix,table,end:total});
  });
  const positions=new Float32Array(count*3),colors=new Float32Array(count*3),point=new THREE.Vector3(),color=new THREE.Color(),uvPoint=new THREE.Vector2();
  // One set of working values for the whole mesh, not new arrays, colours
  // and a closure for each of the 6,000 surface points.
  const pigment=new THREE.Color(),white=new THREE.Color('white');
  let seed=8187;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<count;i++){
    const pick=rand()*total;
    let meshIndex=0;
    while(meshIndex<meshes.length&&meshes[meshIndex].end<pick)meshIndex++;
    const mesh=meshes[meshIndex];if(!mesh)continue;
    const {geometry,material,matrix,table}=mesh,index=geometry.index,p=geometry.attributes.position,uv=geometry.attributes.uv,vertexColor=geometry.attributes.color;
    const face=search(table.areas,rand()*table.total)*3;
    const s=Math.sqrt(rand()),t=rand();
    point.set(0,0,0);uvPoint.set(0,0);let cr=0,cg=0,cb=0;
    for(let k=0;k<3;k++){
      const n=index?index.getX(face+k):face+k;
      const weight=k===0?1-s:k===1?s*(1-t):s*t;
      point.x+=p.getX(n)*weight;point.y+=p.getY(n)*weight;point.z+=p.getZ(n)*weight;
      if(uv){uvPoint.x+=uv.getX(n)*weight;uvPoint.y+=uv.getY(n)*weight;}
      if(vertexColor){cr+=vertexColor.getX(n)*weight;cg+=vertexColor.getY(n)*weight;cb+=vertexColor.getZ(n)*weight;}
    }
    point.applyMatrix4(matrix).multiplyScalar(1.006).toArray(positions,i*3);
    color.copy(material.color??white);
    if(vertexColor&&material.vertexColors){color.r*=cr;color.g*=cg;color.b*=cb;}
    const map=material.map;
    if(map?.image){
      let pixels=texturePixels.get(map);
      if(!pixels){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(map.image as CanvasImageSource,0,0,128,128);pixels=ctx.getImageData(0,0,128,128);texturePixels.set(map,pixels);}
      map.transformUv(uvPoint);const x=Math.max(0,Math.min(127,Math.floor(uvPoint.x*128))),y=Math.max(0,Math.min(127,Math.floor(uvPoint.y*128))),n=(y*128+x)*4;
      color.multiply(pigment.setRGB(pixels.data[n]/255,pixels.data[n+1]/255,pixels.data[n+2]/255,THREE.SRGBColorSpace));
    }
    color.toArray(colors,i*3);
  }
  // Solid match balls keep the actual panel seams and their UV colouring.
  if(solid)return {positions,colors};
  // A Fibonacci lattice reads as a designed dot surface rather than random dust.
  // Reproject the sampled panel colours onto that stable lattice during prewarm.
  const sourcePositions=positions.slice(),sourceColors=colors.slice(),bins=new Map<string,number[]>();
  const bucket=(x:number,y:number,z:number)=>[Math.floor((x+1)*10),Math.floor((y+1)*10),Math.floor((z+1)*10)];
  for(let i=0;i<count;i++){const n=i*3,r=Math.hypot(...sourcePositions.subarray(n,n+3));if(!r)continue;const key=bucket(sourcePositions[n]/r,sourcePositions[n+1]/r,sourcePositions[n+2]/r).join(',');const list=bins.get(key)??[];list.push(i);bins.set(key,list);}
  const image=root instanceof THREE.Mesh?(root.material as THREE.MeshPhongMaterial).map:null;
  const pixels=image?texturePixels.get(image):undefined;
  for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,a=i*2.39996323,r=Math.sqrt(1-y*y),x=Math.cos(a)*r,z=Math.sin(a)*r;
    positions.set([x*1.006,y*1.006,z*1.006],i*3);
    if(pixels&&image){
      uvPoint.set((Math.atan2(z,-x)/(Math.PI*2)+1)%1,Math.asin(y)/Math.PI+.5);image.transformUv(uvPoint);
      const n=(Math.max(0,Math.min(127,Math.floor(uvPoint.y*128)))*128+Math.max(0,Math.min(127,Math.floor(uvPoint.x*128))))*4;
      color.setRGB(pixels.data[n]/255,pixels.data[n+1]/255,pixels.data[n+2]/255,THREE.SRGBColorSpace);
      if((image.image as HTMLImageElement).src?.includes('earth_daymap')){
        const ocean=color.b>color.g*1.25&&color.b>color.r*1.6;
        const brightness=(color.r+color.g+color.b)/3;
        if(ocean)color.setRGB(.015,.055,.14);
        else color.setRGB(.35+brightness*.4,.58+brightness*.25,.78+brightness*.2);
      }
      color.toArray(colors,i*3);
    }else{
      const b=bucket(x,y,z);let best=-1,distance=Infinity;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        for(const j of bins.get([b[0]+dx,b[1]+dy,b[2]+dz].join(','))??[]){
          const n=j*3,d=(sourcePositions[n]-x)**2+(sourcePositions[n+1]-y)**2+(sourcePositions[n+2]-z)**2;
          if(d<distance){best=j;distance=d;}
        }
      }
      if(best>=0)colors.set(sourceColors.subarray(best*3,best*3+3),i*3);
    }
  }
  return {positions,colors};
}

/** Keep the same shader variant before, during and after a dissolve. */
export function prepareDissolve(root:THREE.Object3D){root.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(!m.transparent&&!(m instanceof THREE.ShaderMaterial)&&!m.alphaHash){m.alphaHash=true;m.needsUpdate=true;}});}
export function prepareFootballSurface(target:THREE.Object3D,key:THREE.Object3D|THREE.Texture=target){
  target.updateWorldMatrix(true,true);
  if(!preparedSurfaces.has(key))preparedSurfaces.set(key,target.userData.particleSurface??surface(target,target.matrixWorld.clone().invert()));
  let dots=dotSurfaces.get(key);
  if(!dots){dots=createDotSurface(preparedSurfaces.get(key)!);dotSurfaces.set(key,dots);}
  for(const child of [...target.children])if(child.userData.dotSurface)child.removeFromParent();
  target.add(dots);
  if(target.userData.particleSurface){dots.material.uniforms.openSurface.value=1;dots.material.uniforms.objectStyle.value=1;}
  // Keep opaque geometry only as the depth shell for covers and hidden dots.
  target.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.colorWrite=false;});
}
/** Reuse samples in object space; rotation and drag are applied at the instant of the tap. */
function sourceSurface(source:THREE.Object3D,root:THREE.Group):Surface{
  const key=source instanceof THREE.Mesh?(source.material as THREE.MeshPhongMaterial).map??source:source;
  const cached=preparedSurfaces.get(key);
  const matrix=root.matrixWorld.clone().invert().multiply(source.matrixWorld);
  if(!cached)return surface(source,root.matrixWorld.clone().invert());
  return transformSurface(cached,matrix);
}
function transformSurface(cached:Surface,matrix:THREE.Matrix4):Surface{
  const positions=cached.positions.slice(),point=new THREE.Vector3();
  for(let i=0;i<count;i++)point.fromArray(positions,i*3).applyMatrix4(matrix).toArray(positions,i*3);
  return {positions,colors:cached.colors};
}

// A model is always rendered as a solid. The matching samples exist only
// in CPU memory until a transition starts. No duplicate dot skin is drawn.
export function prepareSolidSurface(object:THREE.Object3D,map?:THREE.Texture){
  if(preparedSurfaces.has(object))return;
  object.updateWorldMatrix(true,true);
  if(!map){
    preparedSurfaces.set(object,surface(object,object.matrixWorld.clone().invert(),true));
    return;
  }
  const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  let rgb:Uint8ClampedArray|undefined;
  if(map.image instanceof HTMLImageElement){
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=128;
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
    ctx.drawImage(map.image,0,0,256,128);
    rgb=ctx.getImageData(0,0,256,128).data;
  }
  const c=new THREE.Color();
  for(let i=0;i<count;i++){
    const y=(2*i+1)/count-1,phi=i*2.3999632297,r=Math.sqrt(1-y*y);
    const n=i*3;
    positions[n]=-Math.cos(phi)*r;positions[n+1]=y;positions[n+2]=Math.sin(phi)*r;
    const x=Math.floor(((phi/(Math.PI*2))%1)*256),row=Math.floor(Math.acos(y)*128/Math.PI);
    const base=4*(row*256+x);
    if(rgb)c.setRGB(rgb[base]/255,rgb[base+1]/255,rgb[base+2]/255,THREE.SRGBColorSpace);
    else c.setHex(0x68a4d6);
    c.toArray(colors,i*3);
  }
  preparedSurfaces.set(object,{positions,colors});
}

export function createFootballParticles(){
    // Reuse the surface capacity, not its density. A stable seed lets each
    // grain peel away and fade back in at exactly the same point on replay.
    const scatter=new Float32Array(count*3),delay=new Float32Array(count);
    let key=930811;
    const roll=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<count;i++){
      scatter[i*3]=roll()*2-1;                         // arc length
      scatter[i*3+1]=(roll()+roll()-1);               // across each seam
      scatter[i*3+2]=roll()<.70?roll():-roll();      // front / return
      delay[i]=roll();                                // stable density rank
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('destination',new THREE.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('scatter',new THREE.BufferAttribute(scatter,3));geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('targetColor',new THREE.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('delay',new THREE.BufferAttribute(delay,1));
    const material=dotMaterial(true);material.uniforms.opacity.value=0;
    const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=8;return points;
}

/** One GPU point cloud moves from the outgoing surface to the incoming ball. */
export class FootballTransition {
  readonly points:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
  readonly target:THREE.Group;
  age=0;
  readonly duration=2.15;
  private outgoing=new Map<THREE.Material,{opacity:number}>();
  private incoming=new Map<THREE.Material,{opacity:number}>();
  private sources:THREE.Object3D[];
  private sourceVisibility:boolean[];
  readonly motion:TransitionMotion;
  private readonly source:THREE.Object3D;
  private readonly sourceAngle:number;
  private readonly sourceRate:number;
  private readonly flight=createFlightState();
  private readonly initialInverse=new THREE.Matrix4();
  private readonly localSpin=new THREE.Matrix4();
  private turn=0;
  constructor(root:THREE.Group,target:THREE.Group,points:ReturnType<typeof createFootballParticles>,source:THREE.Object3D,motion:TransitionMotion='morph'){
    this.motion=motion;this.target=target;this.sources=[...root.children];this.sourceVisibility=this.sources.map(o=>o.visible);
    this.source=source;
    this.sourceAngle=source.rotation.y;
    this.sourceRate=source.userData.handoffSpin ?? footballRate;
    root.updateWorldMatrix(true,true);
    this.initialInverse.copy(source.matrix).invert();
    target.updateMatrix();
    const prepared=preparedSurfaces.get(target);
    const from=sourceSurface(source,root),to=prepared??surface(target,target.matrixWorld.clone().invert());
    this.points=points;
    this.points.material.uniforms.motionKind.value=transitionMotions.indexOf(this.motion);
    this.points.material.uniforms.sourceOpen.value=source.userData.particleSurface?1:0;
    this.points.material.uniforms.targetOpen.value=target.userData.particleSurface?1:0;
    this.points.material.uniforms.destinationMatrix.value.copy(target.matrix);
    for(const [name,values] of Object.entries({position:from.positions,destination:to.positions,color:from.colors,targetColor:to.colors})){
      const attribute=this.points.geometry.getAttribute(name) as THREE.BufferAttribute;(attribute.array as Float32Array).set(values);attribute.needsUpdate=true;
    }
    this.points.material.uniforms.progress.value=0;this.points.material.uniforms.opacity.value=0;
    const remember=(object:THREE.Object3D,map:typeof this.outgoing)=>object.traverseVisible(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points)for(const m of Array.isArray(o.material)?o.material:[o.material])if(!map.has(m)){map.set(m,{opacity:m.opacity});}});
    remember(root,this.outgoing);remember(target,this.incoming);
    this.incoming.forEach((_,m)=>{m.opacity=0;if(m instanceof THREE.ShaderMaterial&&m.uniforms.opacity)m.uniforms.opacity.value=0;});
    target.visible=false;root.add(target,this.points);
  }
  tick(dt:number,radius:number,pixelRatio:number,reduced:boolean){
    // The last frame often straddles the landing (e.g. 64.5 frames at
    // 30 Hz). Coast through the remainder instead of losing half a turn step.
    const nextAge=reduced ? this.duration : this.age+dt;
    this.age=Math.min(this.duration,nextAge);
    const t=this.age/this.duration;
    const remainder=nextAge-this.age;
    // Samples were baked in the source's initial pose. Subtract only that
    // pose so a tilted planet rotates about its actual local axis as it sheds.
    this.turn = reduced ? 0 : handoffAngle(this.age,this.duration,this.sourceRate)+remainder*footballRate;
    this.target.rotation.y = this.source.rotation.y = this.sourceAngle + this.turn;
    this.source.updateMatrix();
    this.localSpin.multiplyMatrices(this.source.matrix,this.initialInverse);
    const u=this.points.material.uniforms;
    u.sourceSpin.value.copy(this.localSpin);
    // A moving pair of open seams: the hero strand visits the front as its
    // counterstrand rolls behind. Same angular velocity as both real meshes.
    u.orbit.value.set(Math.cos(this.turn-1.12), Math.sin(this.turn-1.12));
    u.density.value=THREE.MathUtils.clamp(.14+radius*.00135,.18,.53);
    this.target.updateMatrix();this.points.material.uniforms.destinationMatrix.value.copy(this.target.matrix);
    const state=transitionMotionAt(this.motion,t,this.flight);
    u.objectStyle.value=THREE.MathUtils.lerp(u.sourceOpen.value,u.targetOpen.value,THREE.MathUtils.smoothstep(t,.2,.7));
    u.gather.value=state.gather;u.burst.value=state.burst;u.scan.value=state.scan;u.twinkle.value=state.twinkle;u.motionEnvelope.value=state.envelope;u.repel.value.set(...state.repel);
    this.points.material.uniforms.progress.value=t;this.points.material.uniforms.pointSize.value=Math.max(1.45,Math.min(6,radius*.034))*pixelRatio;
    this.points.material.uniforms.opacity.value=THREE.MathUtils.smoothstep(t,0,.09)*(1-THREE.MathUtils.smoothstep(t,.82,1));
    const old=1-THREE.MathUtils.smoothstep(t,0,.13),next=THREE.MathUtils.smoothstep(t,.78,1);
    this.outgoing.forEach((base,m)=>{m.opacity=base.opacity*old;if(m instanceof THREE.ShaderMaterial&&m.uniforms.opacity)m.uniforms.opacity.value=m.opacity;});this.incoming.forEach((base,m)=>{m.opacity=base.opacity*next;if(m instanceof THREE.ShaderMaterial&&m.uniforms.opacity)m.uniforms.opacity.value=m.opacity;});
    this.sources.forEach((o,i)=>o.visible=this.sourceVisibility[i]&&old>0);this.target.visible=next>0;
    return t===1;
  }
  dispose(){
    for(const cache of [this.outgoing,this.incoming])cache.forEach((base,m)=>{Object.assign(m,base);if(m instanceof THREE.ShaderMaterial&&m.uniforms.opacity)m.uniforms.opacity.value=base.opacity;});
    this.source.rotation.y=this.sourceAngle;this.source.updateMatrix();
    this.sources.forEach((o,i)=>o.visible=this.sourceVisibility[i]);this.points.removeFromParent();this.target.removeFromParent();this.target.visible=true;
  }
  get shellPresence(){const t=this.age/this.duration;return 1-THREE.MathUtils.smoothstep(this.age/this.duration,0,.13)+THREE.MathUtils.smoothstep(t,.78,1);}
  get landingMix(){return THREE.MathUtils.smoothstep(this.age/this.duration,.4,.78);}
  get diagnostics(){return {motion:this.motion,shellPresence:this.shellPresence,landingMix:this.landingMix,sourceAngle:this.source.rotation.y,particleAngle:this.sourceAngle+this.turn,targetAngle:this.target.rotation.y,progress:this.age/this.duration,particles:count,sourceCount:this.sources.length,sourceVisible:this.sources.filter(o=>o.visible).length,targetVisible:this.target.visible};}
}
