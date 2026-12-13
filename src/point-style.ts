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
 void main(){
  vec3 source=(sourceSpin*vec4(position,1.)).xyz;
  vec3 landing=(destinationMatrix*vec4(destination,1.)).xyz;
  float strand=step(scatter.z,0.);
  float seed=abs(scatter.z);
  float peel=.062+.118*clamp(.5+.39*position.y+.13*position.x,0.,1.)+.045*seed;
  float sew=.447+.12*clamp(.5+.32*destination.x-.34*destination.y,0.,1.)+.018*seed;
  float outflow=smoothstep(peel,.386+.03*seed,progress);
  float inflow=smoothstep(sew,sew+.19,progress);
  float open=outflow*(1.-inflow);
  // Hide only a stable subset in flight. Otherwise 6000 points on a 90px
  // ball collapse into thick, unbroken strokes, especially on dark screens.
  float live=1.-smoothstep(.24,.88,open)*smoothstep(density-.04,density+.04,delay);
  if(live<.002){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
    vFacing=0.; vTint=vec3(0.); vLight=0.; vSeed=0.;
    return;
  }
  // Two interrupted, tapering seam ribbons in 3D. Ball spin carries the
  // foreground from left to right; the return leg moves behind it.
  float v=scatter.x;
  float taper=1.-v*v;
  float lane=floor(seed*3.)-1.;
  float side=1.-2.*strand;
  float fringe=(lane*.094+scatter.y*.25)*taper;
  float arc=1.31*v+.075*lane+.065*scatter.y;
  float h=.13*v+taper*(1.96*v+.41*side)+fringe;
  float r=1.37+.22*taper+fringe*.63-.23*strand;
  // Six cuts of the same rotating surface. Preserve negative space between
  // strands, even on a small phone: no two poses use the same projection.
  if(motionKind==0.) { // An unzipping check seam.
    arc+=.31*v*(1.-gather); h-=.27*v+.10*v*taper;
  } else if(motionKind==1.) { // Opposed crescents split apart.
    h=side*(.20+.76*taper)-.48*v*side+fringe;
    r+=burst*(.08+.29*scatter.y);
  } else if(motionKind==2.) { // Two loops weave through one another.
    h=1.03*v+.61*taper*side+fringe; arc=1.84*v+.19*lane+.13*scatter.y;
  } else if(motionKind==3.) { // A low, almost horizontal latitude scan.
    h=.40*side-.18*v+.14*lane+.18*scatter.y+.56*(.55-taper);
    arc+=.24*lane;
  } else if(motionKind==4.) { // A reverse curve avoiding the moving focus.
    h=-h+.21*side; arc+=.14*v;
  } else { // A winding helix, with one high, sparkling thread.
    h=1.36*v+.11*side+fringe; arc=3.75*v+.15*lane+.23*scatter.y;
    r*=.74+.16*taper;
  }
  vec2 radial=mat2(orbit.x,-orbit.y,orbit.y,orbit.x) * (side*vec2(sin(arc),cos(arc)));
  vec3 seam=vec3(r*radial.x,h,r*radial.y);
  if(motionKind==4.){
    vec2 d=seam.xy-repel.xy;
    seam.xy+=d*exp(-dot(d,d)*2.6)*repel.z*.74;
  }
  vec3 pos=mix(mix(source,seam,outflow),landing,inflow);
  float blend=smoothstep(.24,.61,progress);
  vec3 normal=normalize(normalMatrix*pos+vec3(.00001));
  float face=mix(smoothstep(-.04,.14,normal.z),1.,mix(sourceOpen,targetOpen,blend));
  float front=smoothstep(-1.3,1.4,seam.z);
  vFacing=mix(face,.68+.32*front,open)*live;
  vLight=max(dot(normal,normalize(vec3(-.45,.75,.5))),0.);
  vTint=mix(color,targetColor,blend);vSeed=delay;
  // A clean thread of pearl carries the paint; accent grains catch light
  // as they cross the front, with no extra halo or second particle pass.
  float thread=1.-abs(lane);
  vTint=mix(vTint,vec3(.67,.86,1.),open*(.14+.29*thread));
  float size=mix(1.,.86+.25*front+.15*thread,open);
  if(motionKind==3.){
    float band=1.-smoothstep(.02,.21,abs(pos.y-scan));
    vTint=mix(vTint,vec3(.8,.94,1.),band*motionEnvelope*.8);
    size+=band*motionEnvelope*.48;
  }
  if(motionKind==5.){
    float spark=pow(max(0.,sin(progress*27.+seed*91.)),14.)*twinkle;
    size+=spark*.64;
    vTint=mix(vTint,vec3(.9,.97,1.),spark*.8);
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  gl_PointSize=pointSize*(.83+.34*seed)*size;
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
