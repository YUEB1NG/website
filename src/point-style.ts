import * as THREE from 'three';
import { createBrush, FLOATS, seeded } from './vendor/cool-particles/brush.ts';

/** cool-particles' round, lit dots, adapted to the site's existing Three.js depth buffer.
 * A single shader serves settled surfaces and moving particles, so the handoff
 * never changes from a soft particle to a solid, reflective skin.
 */
export const dotFragment = `
uniform float opacity;uniform float progress;uniform float day;uniform float time;uniform float objectStyle;uniform vec3 objectInk;uniform vec3 objectGlow;
varying vec3 vTint;varying float vLight;varying float vFacing;varying float vSeed;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;
 float edge=1.-smoothstep(.52,1.,r);
 float lum=dot(vTint,vec3(.2126,.7152,.0722));
 float feature=smoothstep(.015,.40,lum);
 vec3 tintHue=mix(vec3(.20,.58,1.),vTint,.35);
 vec3 night=mix(vec3(.035,.14,.28),mix(tintHue,vec3(.72,.90,1.),feature*.7),feature);
 night*=.70+vLight*.9;
 vec3 ink=mix(vec3(.22,.38,.59),vec3(.025,.08,.19),feature);
 vec3 tint=mix(night,ink,day);
 // Carry material colours into and out of the luminous particle phase.
 float edgePhase=1.-smoothstep(.0,.25,min(progress,1.-progress));
 tint=mix(tint,vTint*(.42+vLight*.92),edgePhase*.84);
 float glint=.95+.05*sin(time*.65+vSeed*35.);
 float alpha=opacity*edge*vFacing*glint*mix(.33,1.,feature)*mix(1.,.92,objectStyle);
 gl_FragColor=vec4(tint,alpha);
 #include <tonemapping_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(objectGlow,objectInk,day),objectStyle);
 #include <colorspace_fragment>
}`;
export function dotMaterial(transition=false){
 return new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,vertexColors:true,
 uniforms:{objectStyle:{value:0},objectInk:{value:new THREE.Color(0x3159c1)},objectGlow:{value:new THREE.Color(0xdce4ff)},opacity:{value:1},pointSize:{value:1.6},day:{value:1},time:{value:0},openSurface:{value:0},progress:{value:0},motionKind:{value:2},gather:{value:1},burst:{value:0},scan:{value:-10},twinkle:{value:0},motionEnvelope:{value:0},repel:{value:new THREE.Vector3()},sourceOpen:{value:0},targetOpen:{value:0},destinationMatrix:{value:new THREE.Matrix4()}},
 vertexShader:transition ? `
 attribute vec3 destination;attribute vec3 scatter;attribute vec3 targetColor;attribute float delay;
 uniform float progress;uniform float pointSize;uniform mat4 destinationMatrix;
 uniform float motionKind;uniform float gather;uniform float burst;uniform float scan;uniform float twinkle;
 uniform float motionEnvelope;uniform vec3 repel;uniform float sourceOpen;uniform float targetOpen;
 varying vec3 vTint;varying float vLight;varying float vFacing;varying float vSeed;
 float hash(float v){return fract(sin(v*127.1+311.7)*43758.5453);}
 vec3 heading(float s){
   float y=hash(s+1.7)*2.-1.,a=hash(s+3.3)*6.28318531;
   return vec3(cos(a)*sqrt(max(0.,1.-y*y)),y,sin(a)*sqrt(max(0.,1.-y*y)));
 }
 void main(){
  float p=clamp((progress-delay)/(1.-delay),0.,1.);
  float seed=delay*17.;
  float order=clamp(position.y*.5+.5,0.,1.)*.4+hash(seed+9.)*.28;
  float m=smoothstep(0.,1.,clamp(smoothstep(.08,.72,p)*1.68-order,0.,1.));
  float flight=sin(m*3.14159265);
  vec3 landing=(destinationMatrix*vec4(destination,1.)).xyz;
  vec3 pos=mix(position,landing,m);
  // cool-particles morph: ranked stagger, short curved flights, one continuous cloud.
  if(motionKind==2.){
    float spin=flight*(.35+hash(seed+5.)*.9)*.55;
    pos.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*pos.xz;
    pos+=normalize(pos+heading(seed)*.6)*flight*.14*hash(seed+2.);
  }
  if(motionKind==0.){
    float stage=clamp(pos.y*.5+.5,0.,1.)*.5+hash(seed)*.28;
    float g=smoothstep(0.,1.,clamp(gather*1.9-stage*.9,0.,1.));
    vec3 loose=heading(seed+11.)*(.4+hash(seed)*.75);
    float swirl=(1.-g)*(1.-g)*1.6;
    pos=mix(loose,pos,g);
    pos.xz=mat2(cos(swirl),-sin(swirl),sin(swirl),cos(swirl))*pos.xz;
  }
  if(motionKind==1.){
    float b=clamp(burst*1.35-hash(seed+4.)*.35,0.,1.);
    vec3 outward=normalize(pos+heading(seed)*.7);
    float spin=b*(hash(seed+6.)-.3)*1.4;
    pos.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*pos.xz;
    pos+=outward*b*(.12+.40*hash(seed+8.));
  }
  if(motionKind==4.){
    vec2 d=pos.xy-repel.xy;
    float f=exp(-dot(d,d)/.34)*repel.z;
    pos.xy+=normalize(d+.001)*f*.30*(.45+hash(seed+12.));
  }
  vec3 normal=normalize(normalMatrix*normalize(mix(position,landing,m)+vec3(.00001)));
  float open=mix(sourceOpen,targetOpen,m);
  vFacing=mix(smoothstep(-.04,.14,normal.z),1.,max(open,flight));
  vLight=max(dot(normal,normalize(vec3(-.45,.75,.5))),0.);
  vTint=mix(color,targetColor,m);vSeed=seed;
  float size=1.;
  if(motionKind==3.){
    float band=exp(-pow((pos.y-scan)/.11,2.));
    vTint=mix(vTint,vec3(.8,.94,1.),band*motionEnvelope*.8);
    size+=band*motionEnvelope*.45;
  }
  if(motionKind==5.){
    float spark=pow(max(0.,sin(progress*6.28318531*(3.+floor(hash(seed+14.)*5.))+seed*91.)),14.);
    size+=spark*.45*twinkle;
    vFacing*=mix(1.,.8+spark*.9,twinkle);
    vTint=mix(vTint,vec3(.9,.97,1.),spark*twinkle*.5);
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  gl_PointSize=pointSize*(.9+.2*fract(seed*19.))*size;
 }` : `
 attribute float seed;uniform float pointSize;uniform float openSurface;
 varying vec3 vTint;varying float vLight;varying float vFacing;varying float vSeed;
 void main(){
  vec3 n=normalize(normalMatrix*normalize(position));
  vFacing=mix(smoothstep(-.04,.14,n.z),1.,openSurface);
  vLight=max(dot(n,normalize(vec3(-.45,.75,.5))),0.);
  vTint=color;vSeed=seed;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_PointSize=pointSize*(.9+.2*fract(seed*19.));
 }`,fragmentShader:dotFragment});
}
export type DotSurface={positions:Float32Array;colors:Float32Array};
export function createDotSurface(surface:DotSurface){
 const geometry=new THREE.BufferGeometry(),count=surface.positions.length/3,seeds=new Float32Array(count);
 const random=seeded(8187);
 for(let i=0;i<count;i++)seeds[i]=random();
 geometry.setAttribute('position',new THREE.BufferAttribute(surface.positions,3));
 geometry.setAttribute('color',new THREE.BufferAttribute(surface.colors,3));
 geometry.setAttribute('seed',new THREE.BufferAttribute(seeds,1));
 const points=new THREE.Points(geometry,dotMaterial());points.name='cool-particles-surface';
 points.renderOrder=3;points.frustumCulled=false;points.userData.dotSurface=true;
 // Samples sit just above the invisible depth shell; back covers remain occluded.

 return points;
}
export function dotRing(inner:number,outer:number,color:THREE.Color){
 const brush=createBrush(31);
 const random=seeded(31),count=1800;
 for(let i=0;i<count;i++){
  const angle=i*2.39996323,r=Math.sqrt(inner*inner+random()*(outer*outer-inner*inner));
  brush.pen.dot([Math.cos(angle)*r,Math.sin(angle)*r,0],{tone:.6,size:.012});
 }
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
 for(let i=0;i<count;i++){positions.set(brush.data.slice(i*FLOATS,i*FLOATS+3),i*3);color.toArray(colors,i*3);}
 const points=createDotSurface({positions,colors});points.material.uniforms.openSurface.value=1;
 points.userData.dotRing=true;return points;
}
export function styleDots(root:THREE.Object3D,radius:number,dpr:number,day:boolean,time:number){
 root.traverse(o=>{
  if(!(o instanceof THREE.Points)||!o.userData.dotSurface)return;
  const material=o.material as THREE.ShaderMaterial;
  material.uniforms.pointSize.value=Math.max(1.4,Math.min(2.5,radius*.030))*dpr;
  material.uniforms.day.value=day?1:0;material.uniforms.time.value=time;
 });
}
