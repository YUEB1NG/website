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
 uniforms:{objectStyle:{value:0},objectInk:{value:new THREE.Color(0x3159c1)},objectGlow:{value:new THREE.Color(0xdce4ff)},opacity:{value:1},pointSize:{value:1.6},day:{value:1},time:{value:0},openSurface:{value:0},progress:{value:0},motionKind:{value:2},gather:{value:1},burst:{value:0},scan:{value:-10},twinkle:{value:0},motionEnvelope:{value:0},repel:{value:new THREE.Vector3()},sourceOpen:{value:0},targetOpen:{value:0},sourceSpin:{value:new THREE.Matrix4()},orbit:{value:new THREE.Vector2(1,0)},density:{value:1},destinationMatrix:{value:new THREE.Matrix4()}},
 vertexShader:transition ? `
 attribute vec3 destination;attribute vec3 scatter;attribute vec3 targetColor;attribute float delay;
 uniform float progress;uniform float pointSize;uniform mat4 destinationMatrix;
 uniform float motionKind;uniform float gather;uniform float burst;uniform float scan;uniform float twinkle;
 uniform float motionEnvelope;uniform vec3 repel;uniform float sourceOpen;uniform float targetOpen;
 varying vec3 vTint;varying float vLight;varying float vFacing;varying float vSeed;
 uniform mat4 sourceSpin;
 uniform vec2 orbit;
 uniform float density;
 // Orbit and surface transforms share the same clock. The paths differ in
 // 3D, not just in tint: each gesture has its own release and catch.
 vec2 rotate2(vec2 p, vec2 cs){
   return vec2(dot(p,cs),dot(p,vec2(-cs.y,cs.x)));
 }
 vec2 unit(float a){return vec2(cos(a),sin(a));}
 void main(){
  float seed=abs(scatter.z), v=.5+.5*scatter.x, jitter=scatter.y;
  float rank=clamp(.5+.39*position.y+.13*position.x,0.,1.);
  float catchRank=clamp(.5+.32*destination.x-.34*destination.y,0.,1.);
  float peel=.075+.10*rank+.04*seed;
  float sew=.45+.105*catchRank+.022*seed;
  float outflow=smoothstep(peel,.35+.04*seed,progress);
  float inflow=smoothstep(sew,sew+.18,progress);
  float coverage=1.;
  if(motionKind==0.) {
    coverage=1.24;
    outflow=smoothstep(.09+.11*v,.30+.05*seed,progress);
    inflow=smoothstep(.35+.20*v,.53+.19*v,progress);
  } else if(motionKind==1.) {
    outflow=smoothstep(.13+.07*seed,.353+.061*seed,progress);
    inflow=smoothstep(.435+.11*v,.658+.096*v,progress);
    coverage=1.50;
  } else if(motionKind==3.) {
    float u=.5+.5*position.y, w=.5+.5*destination.y;
    outflow=smoothstep(.08+.18*u,.22+.19*u,progress);
    inflow=smoothstep(.42+.19*w,.56+.19*w,progress);
    coverage=1.4;
  } else if(motionKind==4.) {
    coverage=1.36;
  }
  // Avoid doing orbital work on hidden grains. A stable per-point rank
  // reveals a denser cloud for wide shapes but never changes draw count.
  float open=outflow*(1.-inflow);
  float live=1.-smoothstep(.24,.88,open)*smoothstep(density*coverage-.04,density*coverage+.04,delay);
  if(live<.002){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
    vFacing=0.; vTint=vec3(0.); vLight=0.; vSeed=0.;
    return;
  }
  vec3 flight;
  float size=1., shine=0.;
  if(motionKind==0.) {
    // Assemble: loose outer grains spiral inwards on a tilted disc.
    float r=.11+1.52*v+.13*jitter;
    float angle=5.6*v+2.0944*floor(3.*seed)+.47*jitter+.96*gather;
    vec2 arm=rotate2(r*unit(angle),orbit);
    flight=vec3(arm.x,.53*arm.y+.26*arm.x+.21*jitter,.81*arm.y);
    size=1.04+.24*v; shine=.51+.16*abs(jitter);
  } else if(motionKind==1.) {
    // Disperse: strike the shell from within; spray fans out on
    // independent headings, slowing as it gets further from the ball.
    float ray=floor(seed*24.);
    float phase=fract(ray*.41421);
    float angle=ray*2.39996+(.23+.29*phase)*v+.11*jitter;
    float r=.29+.11*phase+(.56+.78*burst)*v*(.79+.21*phase);
    vec2 spoke=rotate2(unit(angle)*r,orbit);
    flight=vec3(spoke,.65*sin(4.72*ray)+.18*jitter);
    shine=.34+.46*v; size=1.09+.43*v;
  } else if(motionKind==2.) {
    // Morph: a continuous over-under pass through a figure eight.
    float a=3.14159*scatter.x+.16*jitter;
    vec2 path=unit(a);
    float thickness=.12*jitter+.06*(seed-.5);
    flight=vec3(1.46*path.y,.95*sin(2.*a)+thickness,.72*path.x+thickness);
    flight.xz=rotate2(flight.xz,orbit);
    flight.xy=rotate2(flight.xy,vec2(.958,-.287));
    shine=.4*path.x+.42;
  } else if(motionKind==3.) {
    // Scan: a travelling latitude reads the surface from pole to pole.
    // The intact regions ahead and behind it keep the sphere legible.
    float y=mix(scatter.x,scan,.63);
    float r=sqrt(max(0.,1.-y*y));
    float band=1.-smoothstep(.035,.20,abs(y-scan));
    float angle=6.28319*seed;
    vec2 ring=rotate2(unit(angle),orbit)*(r+.48*band+.055*jitter);
    flight=vec3(ring.x,y-.19*ring.x+.21*ring.y,ring.y);
    size=.85+.61*band; shine=.8*band;
  } else if(motionKind==4.) {
    // Repel: a moving gravity well parts a cloud of particles.
    float a=6.28319*seed;
    float r=1.13*sqrt(v);
    vec2 p=rotate2(r*unit(a),orbit);
    vec2 d=p-repel.xy;
    float falloff=exp(-dot(d,d)*1.1)*repel.z;
    // Finite core: a grain passing the centre must not teleport across the rim.
    p+=d*inversesqrt(dot(d,d)+.043)*falloff*(1.04+.18*jitter);
    // Fold the rim towards the viewer, then let it unfurl on departure.
    p.y*=.8+.19*orbit.y;
    p.y+=.33*p.x*p.x*orbit.x-.26;
    p*=.94;
    flight=vec3(p,.55*jitter+.68*sin(2.*a+orbit.y));
    flight.xy=rotate2(flight.xy,vec2(.875,.484));
    shine=falloff; size=.96+.49*falloff;
  } else {
    // Twinkle: the five corners of a football panel catch the light
    // in succession. A second, softer trail follows the bright tips.
    float a=6.28319*v;
    float petal=.5+.5*cos(5.*a);
    float r=.63+.79*petal*petal+.24*jitter;
    float echo=smoothstep(.73,.79,seed);
    r*=1.-.34*echo;
    a+=.30*echo;
    vec2 star=rotate2(unit(a-.31)*r,orbit);
    float spark=pow(max(0.,sin(progress*27.+seed*91.)),14.)*twinkle;
    flight=vec3(star,.63*sin(a*3.)+.17*jitter-.27*echo);
    flight.yz=rotate2(flight.yz,unit(.26*motionEnvelope+.24*orbit.y));
    size=.99+.23*petal+.84*spark-.21*echo;
    shine=.24*petal+.74*spark;
  }
  vec3 source=(sourceSpin*vec4(position,1.)).xyz;
  vec3 landing=(destinationMatrix*vec4(destination,1.)).xyz;
  vec3 pos=mix(mix(source,flight,outflow),landing,inflow);
  float blend=smoothstep(.24,.61,progress);
  vec3 normal=normalize(normalMatrix*pos+vec3(.00001));
  float face=mix(smoothstep(-.04,.14,normal.z),1.,mix(sourceOpen,targetOpen,blend));
  float front=smoothstep(-1.3,1.4,flight.z);
  vFacing=mix(face,.66+.34*front,open)*live;
  vLight=max(dot(normal,normalize(vec3(-.45,.75,.5))),0.);
  vTint=mix(color,targetColor,blend);vSeed=delay;
  vTint=mix(vTint,vec3(.73,.89,1.),open*(.14+.76*shine));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  gl_PointSize=pointSize*(.83+.34*seed)*mix(1.,size*(.88+.24*front),open);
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
