import * as THREE from 'three';

// Positions follow the spinning world, not the camera. Expand the silhouette
// in the image plane, however: a cloud right on the limb must not collapse
// into a pink dot when we look straight down its long axis.
export type Bank = {
  longitude:number; latitude:number; radius:number; width:number; lean:number;
};

export function cloudBanks(sites:Bank[], warm=false){
  const positions:number[]=[],uv:number[]=[],shapes:number[]=[],indices:number[]=[];
  for(const [i,site] of sites.entries()){
    const a=site.longitude*Math.PI/180,b=site.latitude*Math.PI/180;
    const x=site.radius*Math.cos(a)*Math.cos(b),y=site.radius*Math.sin(b),z=-site.radius*Math.sin(a)*Math.cos(b);
    const variant=(.26+i*.618034)%1;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      positions.push(x,y,z);
      uv.push(u,v);
      shapes.push(site.width*(.87+.13*Math.sin(3.8*i)),site.lean+.113*Math.cos(i*2.21),variant);
    }
    const base=i*4;
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('shape',new THREE.Float32BufferAttribute(shapes,3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  if(geometry.boundingSphere)geometry.boundingSphere.radius+=.3;
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{opacity:{value:1},day:{value:0},warm:{value:Number(warm)}},
    vertexShader:`
      attribute vec3 shape;
      varying vec2 p;
      varying float sunlight,phase,fade;
      void main(){
        vec4 centre=modelViewMatrix*vec4(position,1.);
        vec3 radial=normalize(normalMatrix*position);
        sunlight=dot(radial,normalize(vec3(-.85,.42,.33)));
        fade=smoothstep(-.19,.055,radial.z)*mix(.64,1.,smoothstep(.05,.41,radial.z));
        phase=shape.z;
        p=uv*vec2(1.10,.64);
        float tilt=shape.y-.51*radial.x*radial.y;
        float s=sin(tilt),c=cos(tilt);
        float scale=length(modelViewMatrix[0].xyz);
        vec2 expansion=vec2(p.x,p.y*(.49+.62*phase));
        // Project each near-side quad onto the tangent plane of its sky
        // shell. A constant z slices the inboard wing off near the limb.
        vec2 delta=mat2(c,s,-s,c)*expansion*(scale*shape.x*.5);
        centre.z-=dot(delta,radial.xy)/max(.29,radial.z);
        centre.xy+=delta;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      uniform float opacity,day,warm;
      varying vec2 p;
      varying float sunlight,phase,fade;
      // Smoothly union the lobes into one volume, then let its base disperse
      // into a thin, horizontal tail. No intersections between hard spheres.
      float billow(vec2 q,vec2 center,vec2 radii){
        return (length((q-center)/radii)-1.)*radii.y;
      }
      float joinCloud(float a,float b,float k){
        float f=max(k-abs(a-b),0.)/k;
        return min(a,b)-.25*k*f*f;
      }
      void main(){
        vec2 q=p;
        q.x*=phase<.5?-1.:1.;
        float shift=fract(phase*4.)-.5;
        float gust=fract(phase*7.81)-.5;
        float d=billow(q,vec2(-.19+.22*gust,.068),vec2(.38+.13*gust,.372+.12*shift));
        d=joinCloud(d,billow(q,vec2(.27+.18*gust,.012),vec2(.333-.11*gust,.232-.19*shift)),.095);
        d=joinCloud(d,billow(q,vec2(-.535+.087*shift,-.042),vec2(.239,.168-.133*gust)),.066);
        d=joinCloud(d,billow(q,vec2(.057,-.114),vec2(.926,.113)),.076);
        d=max(d,-.213-q.y+.027*q.x*q.x+.013*sin(q.x*8.+phase*5.));
        float feather=clamp(fwidth(d)*.73,.024,.12);
        float density=1.-smoothstep(-feather-.022,feather,d);
        float daySide=smoothstep(-.53,.64,sunlight);
        vec3 shade=mix(vec3(.305,.38,.57),vec3(.683,.792,.906),daySide);
        vec3 light=mix(vec3(.745,.818,.978),vec3(1.,.997,.969),daySide);
        light=mix(light,vec3(1.,.926,.774),warm*.78*daySide);
        float upper=smoothstep(-.216,.20,p.y-.17*p.x+.056*sin(q.x*9.+shift));
        float soft=smoothstep(.03,.22,-d);
        float crest=smoothstep(-.016,.125,p.y)*smoothstep(.16,.49,p.y-.28*p.x);
        vec3 tint=mix(shade,light,clamp(.08+.79*upper+.15*soft+.13*crest,0.,1.));
        tint+=vec3(.054,.063,.077)*day*(1.-daySide);
        float alpha=mix(.55,.98,smoothstep(-.23,.06,p.y+.04));
        float tail=1.-smoothstep(.59,.986,abs(q.x));
        gl_FragColor=vec4(tint,density*fade*opacity*alpha*tail);
      }`
  }));
  mesh.userData.transitionIgnore=true;
  mesh.raycast=()=>{};
  return mesh;
}
