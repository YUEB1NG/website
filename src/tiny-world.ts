import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {cloudBanks as makeCloudBanks} from './cloud-banks';

const V=THREE.Vector3,rad=Math.PI/180;
const toSky=(longitude:number,latitude:number)=>{
  const a=longitude*rad,b=latitude*rad;
  return new V(Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b));
};

// A single continuous fabric envelope, not intersecting white balls.
// Baking the gores once avoids another material or a per-frame texture.
function fabric(){
  const g=new THREE.LatheGeometry([
    [.265,-1],[.385,-.81],[.664,-.57],[.867,-.32],[.976,-.105],
    [1,.13],[.936,.396],[.782,.638],[.565,.827],[.325,.951],[0,1]
  ].map(([x,y])=>new THREE.Vector2(x,y)),32);
  const p=g.getAttribute('position'),uv=g.getAttribute('uv'),trim=[];
  for(let i=0;i<p.count;i++){
    const angle=uv.getX(i)*Math.PI*8;
    const volume=.985+.015*Math.cos(angle*2);
    p.setXYZ(i,p.getX(i)*volume,p.getY(i),p.getZ(i)*volume);
    trim.push(Math.max(0,Math.cos(angle))*Math.min(1,(1-p.getY(i))*5));
  }
  g.setAttribute('ivory',new THREE.Float32BufferAttribute(trim,1));
  return g;
}

// All relief is drawn in the local tangent plane of its latitude. Bake
// separate pieces into one indexed mesh per moving layer.
export class Sculpture {
  private positions:number[]=[];
  private colours:number[]=[];
  private normals:number[]=[];
  private indices:number[]=[];
  private base=new THREE.Matrix4();
  private pieces=new Map<string,THREE.BufferGeometry>();
  location(lon:number,lat:number,radius=1.014,twist=0,scale=1){
    const y=toSky(lon,lat),z=toSky(lon,lat-90),x=y.clone().cross(z);
    this.base.makeBasis(x,y,z).multiply(new THREE.Matrix4().makeRotationY(twist))
      .scale(new V(scale,scale,scale)).setPosition(y.multiplyScalar(radius));
    return this;
  }
  add(kind:'pod'|'envelope'|'puff'|'rock'|'tower'|'pine'|'cup'|'drum'|'block'|'tip'|'ridge'|'gem'|'wheel'|'bell',
    color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,spin=0){
    let g=this.pieces.get(kind);
    if(!g){
      switch(kind){
        case 'pod':g=new RoundedBoxGeometry(1,1,1,1,.19);break;
        case 'envelope':g=fabric();break;
        case 'puff':g=new THREE.SphereGeometry(1,12,8);break;
        case 'rock':g=new THREE.DodecahedronGeometry(1,0);break;
        case 'tower':g=new THREE.CylinderGeometry(.62,1,1,7);break;
        case 'pine':g=new THREE.CylinderGeometry(.09,1,1,8);break;
        case 'cup':g=new THREE.CylinderGeometry(.43,1,1,6);break;
        case 'drum':g=new THREE.CylinderGeometry(1,1,1,10);break;
        case 'tip':g=new THREE.ConeGeometry(1,1,6);break;
        case 'bell':g=new THREE.CylinderGeometry(1,.56,1,9);break;
        case 'gem':g=new THREE.OctahedronGeometry(1);break;
        case 'ridge':g=new THREE.TorusGeometry(.85,.17,6,18).rotateX(Math.PI*.5);break;
        case 'wheel':g=new THREE.CylinderGeometry(1,1,1,10).rotateX(Math.PI*.5);break;
        default:g=new THREE.BoxGeometry(1,1,1);
      }
      this.pieces.set(kind,g);
    }
    const trim=g.getAttribute('ivory');
    const at=this.positions.length/3,p=g.getAttribute('position'),n=g.getAttribute('normal');
    const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0,spin,tilt))
      .scale(new V(w,h,d)).setPosition(x,y,z).premultiply(this.base);
    const normals=new THREE.Matrix3().getNormalMatrix(transform);
    const v=new V(),rgb=[(color>>16)/255,(color>>8&255)/255,(color&255)/255];
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(transform);
      this.positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyNormalMatrix(normals);
      this.normals.push(v.x,v.y,v.z);
      if(trim){
        const tint=trim.getX(i);
        this.colours.push(...rgb.map((c,k)=>THREE.MathUtils.lerp(c,[1,.951,.855][k],tint)));
      }else this.colours.push(...rgb);
    }
    if(g.index){for(const i of g.index.array)this.indices.push(at+i);}
    else for(let i=0;i<p.count;i++)this.indices.push(at+i);
  }
  mesh(layer=0){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3));
    g.setAttribute('pigment',new THREE.Float32BufferAttribute(this.colours,3));
    g.setIndex(this.indices);
    for(const p of this.pieces.values())p.dispose();
    const material=new THREE.ShaderMaterial({
      uniforms:{opacity:{value:1},layer:{value:layer},day:{value:0}},
      vertexShader:`attribute vec3 pigment;varying vec3 dye,n,up;
        void main(){dye=pigment;n=normalMatrix*normal;up=normalMatrix*position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float opacity,layer,day;varying vec3 dye,n,up;
        void main(){
          if(opacity<.9999&&fract(dot(gl_FragCoord.xy,vec2(.754877,.56984)))>opacity)discard;
          vec3 N=normalize(n),U=normalize(up),L=normalize(vec3(-.86,.51,.41));
          float key=dot(N,L),sun=dot(U,L);
          float direct=smoothstep(-.37,.25,sun);
          float bounce=.38+.35*max(0.,N.y)+.26*max(0.,N.z);
          vec3 color=dye*(vec3(.54,.70,.96)*bounce+vec3(.90,.72,.48)*max(0.,key));
          color+=dye*vec3(.27,.47,.66)*smoothstep(.34,.82,N.x-.78*N.z);
          color*=mix(vec3(.33,.44,.60),vec3(1.15,1.06,1.),direct);
          color+=vec3(.95,.57,.31)*pow(max(0.,-N.x),7.)*.2;
          if(layer==2.){
            // Honey key, blue bounce and one soft reflection on the bevel.
            vec3 fill=vec3(.42,.54,.76)*(.84+.19*N.y);
            color=dye*(fill+vec3(.81,.675,.453)*smoothstep(-.23,.95,key));
            color+=vec3(.30,.32,.37)*pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),15.);
            color+=vec3(.12,.165,.19)*pow(1.-abs(N.z),3.);
          }
          if(layer==3.){
            float soft=smoothstep(-.66,.83,key+.2*N.y);
            vec3 cloud=mix(dye*vec3(.61,.48,.72),dye,soft);
            cloud+=vec3(.3,.185,.14)*pow(soft,4.);
            color=mix(cloud*vec3(.35,.42,.64),cloud,.16+direct*.84+day*.075);
          }
          if(layer==4.)color=dye*(.91+.16*N.y)+.11*vec3(1.,.45,.07)*max(0.,key);
          if(dye.r>.99&&dye.g>.72&&dye.b<.37)color=dye;
          gl_FragColor=vec4(color,1.);
        }`
    });
    const mesh=new THREE.Mesh(g,material);
    mesh.userData.transitionIgnore=true;
    return mesh;
  }
}

// Groups have different profiles and heights so continents stay readable at
// phone size. Distances, snow lines and tree silhouettes are in globe units.
function landscape(sites:Footprint[]){
  const b=new Sculpture();
  let seed=38215;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const groves=[
    [63,57],[84,53],[115,49],[103,40],[119,32],[101,17],[76,16],
    [35,56],[15,48],[19,63],[31,12],[20,-3],[31,-18],[140,38],
    [105,-3],[137,-21],[149,-32],[40,-8],[8,8],[-5,40],[-68,-12],
    [-58,-3],[-71,47],[-112,54],[-120,42],[-95,31],[-48,-21],[-104,64],[-85,16],
  ];
  for(const [lo,la] of groves){
    for(let k=0;k<3;k++){
      const size=.75+rand()*.53;
      const lon=lo+(k-1)*2.35+(rand()-.5)*.8,lat=la+rand()*3.4-1.65;
      sites.push([lon,lat,.030*size,.089*size]);
      b.location(lon,lat,1.015,rand()*2);
      const c=k%2===0?0x51954e:0x80b354;
      b.add('tower',0x75452b,0,.016,0,.006,.036,.006);
      if(la>31||la< -25){
        b.add('pine',0x2d733e,0,.036*size,0,.022*size,.05*size,.022*size);
        b.add('pine',c,0,.054*size,0,.017*size,.043*size,.017*size);
      }else{
        b.add('puff',c,0,.037*size,0,.023*size,.03*size,.022*size);
        b.add('puff',0x3d8241,.014,.029,0,.014,.017,.015);
      }
    }
  }
  for(const [lon,lat,k] of [[84,31,1],[91,30,.75],[76,34,.75],[99,34,.52],[29,42,.58],
    [13,46,.61],[41,6,.53],[59,64,.52],[-114,44,.86],[-122,51,.73],[-71,-20,.81],
    [-69,-31,.69],[-77,-8,.65],[148,-34,.58],[172,-41,.82],[161,64,.73]]){
    sites.push([lon,lat,.114*k,.20*k]);
    b.location(lon,lat,1.012,.28);
    b.add('cup',0x787496,0,.025*k,0,.082*k,.079*k,.069*k);
    b.add('tip',0xfff3e5,0,.075*k,0,.052*k,.084*k,.047*k,.03);
    b.add('cup',0x726986,-.042*k,.021*k,.035*k,.05*k,.056*k,.045*k);
    b.add('tip',0xf3ecff,-.042*k,.054*k,.035*k,.031*k,.053*k,.027*k);
  }
  // Small beacon, radio mast and observatory at the edge of the light.
  for(const [lon,lat,scale] of [[55,25,.82],[2,49,1],[-74,41,.83],[139,35,.90],[121,31,.72],[151,-34,.62]]){
    sites.push([lon,lat,.047,.158*scale]);
    b.location(lon,lat,1.014,-.28);
    b.add('tower',0xf5c494,0,.036*scale,0,.02,.082*scale,.02);
    b.add('drum',0xc45a34,0,.071*scale,0,.023,.015,.023);
    b.add('tower',0xeeeaf6,0,.094*scale,0,.012,.044*scale,.012);
    b.add('drum',0x86444b,0,.132*scale,0,.003,.041*scale,.003);
    b.add('puff',0xffcd58,0,.158*scale,0,.006,.006,.006);
    b.add('block',0xe4ab74,.029,.016,0,.019,.04,.017);
    b.add('puff',0xdce6ff,-.038,.012,0,.023,.023,.023);
  }
  return b.mesh();
}

const cloudBanks=[
  [68,65,.81],[50,33,.84],[78,37,.74],[114,9,.55],[134,20,.59],[92,-22,.94],[152,-18,.66],
  [11,4,.72],[21,-33,.96],[157,52,1.03],[-132,-23,.84],[-80,24,.79],
  [-44,43,.95],[-48,-39,.78],[-11,15,.70],[-138,4,1.04],[-83,-7,.62],[-149,69,.90],
];

function cirrus(){
  return makeCloudBanks(cloudBanks.map(([longitude,latitude,k],i)=>({
    longitude,latitude,radius:1.051+.048*(i%3)/2,width:.345*k,lean:-.08+(i%4)*.054
  })));
}

function shadows(){
  const g=new THREE.BufferGeometry(),pos:number[]=[],uv:number[]=[];
  for(const [lon,lat,size] of cloudBanks){
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[1,1],[-1,1],[-1,-1]]){
      const v=toSky(lon+4+size*x*9,lat-3+size*y*4).multiplyScalar(1.035);
      pos.push(v.x,v.y,v.z);uv.push(x,y);
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:1}},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float opacity;varying vec2 st;
    void main(){gl_FragColor=vec4(.06,.035,.16,.29*opacity*(1.-smoothstep(.16,1.,length(st))));}`
  }));
  mesh.raycast=()=>{};
  return mesh;
}

export function polarLights(phase=0){
  const g=new THREE.CylinderGeometry(.536,.465,.257,144,14,true);
  const m=new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true,
    uniforms:{opacity:{value:1},clock:{value:0},day:{value:0},palette:{value:phase}},
    vertexShader:`uniform float clock;varying float u,h,axis;
      void main(){
        axis=abs((normalMatrix*vec3(normal.x,0.,normal.z)).z);
        h=uv.y;u=uv.x*6.2831853;
        vec3 p=position;
        float phase=clock*.19;
        p.xz*=1.+.13*sin(7.*u+phase)+.095*cos(4.*u-phase)+.055*h*cos(9.*u+phase);
        p.y+=.029*sin(5.*u+phase)+h*.029*cos(13.*u-phase*.8);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float opacity,clock,day,palette;varying float u,h,axis;
      void main(){
        float wave=.5+.5*sin(u*9.+sin(6.*u-h*2.4)+clock*.32);
        float curtain=.68+.22*wave+.10*sin(36.*u+sin(h*3.)-clock*.32)+.036*sin(83.*u+clock*.5);
        float fade=smoothstep(.03,.32,h)*(1.-smoothstep(.28,1.,h))*smoothstep(.05,.77,axis);
        vec3 tint=mix(vec3(.046,.93,.72),vec3(.28,.42,1.),smoothstep(.23,.62,h));
        tint=mix(tint,vec3(.82,.33,1.),smoothstep(.52,.89,h));
        if(palette==1.)tint=mix(vec3(.15,.52,1.),vec3(.98,.48,1.),smoothstep(.1,.84,h));
        if(palette==2.)tint=mix(vec3(.3,1.,.95),vec3(.27,.33,1.),smoothstep(.2,.86,h));
        if(palette==3.)tint=mix(vec3(1.,.42,.22),vec3(1.,.71,.89),h);
        gl_FragColor=vec4(tint,fade*curtain*opacity*(.38+.55*wave)*(1.-day*.47));
      }`
  });
  const mesh=new THREE.Mesh(g,m);
  mesh.renderOrder=-2;mesh.position.y=1.008;mesh.raycast=()=>{};
  return mesh;
}

// Preserve the 0.28-unit span. At phone size a single framed solar cell
// per wing and a contrasting joint read better than hairline panel seams.
export function orbitalProbe(s:Sculpture,tall:boolean){
  const height=tall?.06:.046;
  s.add('block',0x334361,0,0,0,.146,.018,.018);
  s.add('pod',0xffb152,0,0,0,tall?.078:.066,.064,.063);
  s.add('wheel',0xfef3d9,0,0,.032,.021,.021,.012);
  s.add('wheel',0x234369,0,0,.04,.013,.013,.008);
  for(const sign of [-1,1]){
    s.add('block',0xe7ede5,.095*sign,0,0,.096,height,.012);
    s.add('block',0x3571bf,.095*sign,0,0,.083,height-.011,.015);
  }
  s.add('drum',0x364666,0,.035,0,.021,.012,.021);
  s.add('bell',0xfdf0d5,0,tall?.058:.047,0,.031,tall?.036:.019,.031);
  if(tall)s.add('puff',0xffda56,0,.083,0,.01,.01,.01);
}

function satellite(){
  const s=new Sculpture();
  orbitalProbe(s,false);
  const satellite=s.mesh(2);
  satellite.scale.setScalar(.74);
  satellite.rotation.set(.61,.16,.04);
  satellite.position.set(1.295,0,0);
  const track=new THREE.Group();
  track.add(satellite);
  return {track,satellite};
}

export function earthDetails(){
  const sites:Footprint[]=[];
  const land=landscape(sites),cloud=cirrus(),shade=shadows(),lights=polarLights();
  const layer=new THREE.Group();
  layer.add(cloud,shade);
  const {track,satellite:craft}=satellite();
  return {
    attached:[land,shadeRelief(sites),layer,lights],track,
    update(time:number,day:number){
      layer.rotation.y=time*.013;
      lights.material.uniforms.clock.value=time;
      for(const mesh of [lights,land,cloud])mesh.material.uniforms.day.value=day;
      track.rotation.z=2.47-time*.052;
      craft.rotation.y=.23+Math.sin(time*.13)*.31;
    }
  };
}

// Each footprint is projected along the same fixed solar direction as the
// terrain. The tangent frame changes as a grove rotates into the night.
export type Footprint=[number,number,number,number];
export function shadeRelief(sites:Footprint[]){
  const surface:number[]=[],corners:number[]=[],extent:number[]=[];
  for(const [lon,lat,width,length] of sites){
    const n=toSky(lon,lat);
    for(const [a,b] of [[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]]){
      surface.push(n.x,n.y,n.z);corners.push(a,b);extent.push(length,width);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(surface,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(corners,2));
  geometry.setAttribute('extent',new THREE.Float32BufferAttribute(extent,2));
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{opacity:{value:1}},
    vertexShader:`attribute vec2 extent;
      varying vec2 st;varying float intensity;
      void main(){
        vec3 N=normalize(normalMatrix*position),L=normalize(vec3(-.91,.35,.27));
        float energy=dot(L,N);
        vec3 U=normalize(N*energy-L+.00001);
        vec3 W=cross(N,U);
        st=uv;
        intensity=smoothstep(-.20,.37,energy)*smoothstep(.13,.57,N.z);
        vec3 shift=U*(uv.x-.18)*extent.x*(1.65-.93*energy)+W*uv.y*extent.y;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*vec4(center.xyz+normalize(N+shift)*1.028,1.);
      }`,
    fragmentShader:`uniform float opacity;varying vec2 st;varying float intensity;
      void main(){
        float blur=1.-smoothstep(.03,1.,abs(st.y));
        float attenuation=smoothstep(.0,.17,st.x)*(1.-smoothstep(.15,1.,st.x));
        gl_FragColor=vec4(.027,.024,.12,.55*opacity*intensity*blur*attenuation);
      }`
  });
  const mesh=new THREE.Mesh(geometry,mat);mesh.raycast=()=>{};
  return mesh;
}
