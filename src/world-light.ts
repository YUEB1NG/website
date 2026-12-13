import * as THREE from 'three';

// Colours below are authored in display space, including the blue hour palette.
// Globe coordinates are equirectangular. The ridge and the shoreline share UVs.
const common=`
uniform sampler2D albedo, sea, lights, relief;
uniform float kind,clock,day;
varying vec2 st;
varying float contour;
varying vec3 eyeNormal,local,eyePosition;
`;
const planetVertex=common+`
attribute float basin;
void main(){
  st=uv;contour=basin;
  local=normalize(position);
  eyeNormal=normalMatrix*local;
  float altitude=0.;
  if(kind==2.){
    float continent=1.-smoothstep(.18,.92,texture2D(sea,uv).r);
    float folded=length(texture2D(relief,uv).rg-.5);
    altitude=continent*(.009+.021*min(folded*4.,1.));
  }else if(kind==0.||kind==3.||kind==8.){
    altitude=.012*(texture2D(albedo,uv).r-.24);
  }
  altitude*=smoothstep(.035,.29,abs(eyeNormal.z));
  vec4 p=modelViewMatrix*vec4(local*(length(position)+altitude),1.);
  eyePosition=p.xyz;
  gl_Position=projectionMatrix*p;
}
`;

const planetFragment=common+`
uniform float opacity;
float hash(vec3 v){
  v=fract(v*.1031); v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec3 p){
  vec3 s=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  vec2 a=vec2(0.,1.);
  return mix(mix(mix(hash(s),hash(s+a.yxx),u.x),
    mix(hash(s+a.xyx),hash(s+a.yyx),u.x),u.y),
    mix(mix(hash(s+a.xxy),hash(s+a.yxy),u.x),
    mix(hash(s+a.xyy),hash(s+a.yyy),u.x),u.y),u.z);
}
vec3 art(vec2 p){return pow(max(texture2D(albedo,p).rgb,vec3(.00001)),vec3(.455));}
float seaLevel(vec2 at){return texture2D(sea,at).r;}
float windowLights(vec2 at){return texture2D(lights,at,-.8).r;}
vec3 globe(vec3 n, vec3 L,float sun,float flicker){
  vec2 d=vec2(.00175,.0035);
  vec2 dx=vec2(d.x,0.),dy=vec2(0.,d.y);
  float water=seaLevel(st);
  float coastal=(seaLevel(st+dx)+seaLevel(st-dx)+seaLevel(st+dy)+seaLevel(st-dy))*.25;
  float mask=mix(water,coastal,.25);
  float shelf=1.-smoothstep(.18,1.,mask);
  float sand=smoothstep(.16,.59,mask)*(1.-smoothstep(.63,.97,mask));
  vec3 raw=art(st);
  float lat=abs(local.y);
  float height=length(texture2D(relief,st).rg-.5);
  float desert=smoothstep(.50,.77,raw.r)*smoothstep(.013,.116,raw.r-raw.g+.02);
  desert*=1.-smoothstep(.56,.83,lat);
  float ice=smoothstep(.65,.9,raw.b+height*.43)*smoothstep(.30,.75,lat)
    +smoothstep(.947,.993,lat);
  float forest=smoothstep(.025,.36,raw.g-raw.r*.44);
  vec3 plains=mix(vec3(.227,.441,.24),vec3(.54,.745,.371),forest);
  plains=mix(plains,vec3(.98,.755,.423),desert);
  plains=mix(plains,vec3(.297,.451,.236),smoothstep(.05,.32,height)*.52);
  plains=mix(plains,vec3(.764,.898,.96),clamp(ice,0.,1.));
  plains+=vec3(.045,.055,.02)*(flicker-.4);
  vec3 ocean=mix(vec3(.047,.214,.453),vec3(.063,.492,.746),.4*n.y+.37*flicker+.18);
  ocean=mix(ocean,vec3(.1,.79,.88),clamp(shelf*1.2,0.,1.));
  vec3 land=mix(plains,vec3(1.,.84,.5),sand*.69);
  float dry=1.-smoothstep(.35,.68,mask);
  vec3 color=mix(ocean,land,dry);
  vec3 terrain=normalize(cross(dFdx(eyePosition),dFdy(eyePosition)));
  vec3 topo=normalize(mix(n,terrain,.48*dry));
  float noon=dot(topo,L);
  float direct=smoothstep(-.23,.47,sun);
  vec3 dark=mix(vec3(.014,.065,.19),vec3(.021,.112,.129),dry);
  dark+=color*vec3(.045,.072,.106);
  vec3 bright=color*(.58+max(noon,0.)*.58)*vec3(1.13,1.012,.93);
  vec3 lit=mix(dark*(1.+day*.62),bright,direct);
  lit+=vec3(1.,.65,.28)*pow(max(0.,1.-abs(sun-.29)),6.)*.12;
  vec3 H=normalize(L+vec3(.0,.0,1.));
  float shine=pow(max(0.,dot(H,n)),46.);
  lit+=vec3(.94,.83,.65)*shine*(.12+.18*flicker)*(1.-dry);
  lit+=vec3(.08,.55,.89)*pow(max(0.,1.-n.z),3.)*.19;
  float lamp=windowLights(st);
  float city=windowLights(st+dx)+windowLights(st-dx)+windowLights(st+dy)+windowLights(st-dy);
  float glow=(pow(max(0.,lamp-.006),.66)*3.18+pow(max(0.,city-.033),.74)*.39)*(1.-smoothstep(-.41,.12,sun));
  lit+=min(glow,1.55)*vec3(1.,.60,.18);
  return lit;
}

vec3 giant(vec3 n,float grain){
  vec3 v=normalize(local);
  float turbulence=noise(v*4.9+17.)-.5;
  float twist=sin(v.x*4.+v.y*27.+clock*.13)*sin(v.z*7.+v.y*16.);
  float whirl=noise(v*9.+3.*turbulence+clock*.021);
  float curve=v.y+.066*turbulence+.014*twist+.017*(whirl-.5);
  float band=sin(curve*43.+sin(curve*26.)*.8);
  float ridge=sin(curve*104.+5.*turbulence);
  vec3 raw=art(st+vec2(turbulence*.008,twist*.002));
  if(kind==4.){
    float belt=clamp((raw.g-.245)*1.85+.13*band+.055*ridge,.0,1.);
    belt=mix(belt,smoothstep(.33,.55,belt),.29);
    vec3 col=mix(vec3(.65,.194,.08),vec3(1.,.892,.694),belt);
    col+=vec3(.08,.09,.105)*smoothstep(.68,.98,belt);
    // The eye and its currents follow the rotating longitude.
    vec2 eye=vec2(atan(v.x,v.z)-.035,v.y+.26)*vec2(3.33,7.68);
    float r=length(eye)+turbulence*.17+.07*(whirl-.5);
    if(r<1.24){
      vec3 storm=mix(vec3(.82,.245,.105),vec3(1.,.78,.47),smoothstep(.5,1.,r));
      float shear=2.*atan(eye.y,eye.x)+r*15.+turbulence*3.8+whirl-clock*.28;
      col=mix(col,storm+vec3(.23,.155,.12)*sin(shear),1.-smoothstep(.9,1.23,r));
    }
    return col;
  }
  if(kind==5.){
    float cream=.33+.14*band+.38*raw.g+.044*ridge;
    vec3 sky=mix(vec3(.80,.436,.214),vec3(1.,.91,.686),cream);
    return mix(sky,vec3(.41,.66,.69),smoothstep(.595,.99,abs(curve))*.79);
  }
  if(kind==6.){
    float shelf=smoothstep(.50,.56,.54*whirl+.35*turbulence+.2+.12*v.y);
    vec3 aqua=mix(vec3(.067,.506,.625),vec3(.47,.921,.886),.44+.22*curve+.055*band+.04*ridge);
    return mix(aqua,vec3(.827,.999,.929),shelf*.64);
  }
  float line=smoothstep(.49,.89,.62*twist+.48*ridge);
  vec2 eye=vec2(atan(v.x,v.z)-.349, v.y-.052)*vec2(4.6,9.9);
  if(length(eye)<1.22){
    float tendril=sin(2.*atan(eye.y,eye.x)+length(eye)*15.+3.*whirl-clock*.3);
    return mix(vec3(.025,.065,.36),vec3(.14,.65,1.),smoothstep(.21,1.31,length(eye)+.112*tendril));
  }
  vec3 deep=mix(vec3(.027,.094,.482),vec3(.059,.665,.965),clamp(.48+.079*band+.062*ridge+.33*curve+.24*turbulence,0.,1.));
  return mix(deep,vec3(.255,.82,1.),smoothstep(.68,.78,whirl)*.79)+line*vec3(.15,.14,.10);
}

void main(){
  if(opacity<.9999 && hash(vec3(floor(gl_FragCoord.xy),1.))>opacity)discard;
  vec3 n=normalize(eyeNormal);
  vec3 L=normalize(vec3(-.935,.26,.225+.105*day));
  float sun=dot(L,n);
  float facing=clamp(n.z,0.,1.);
  float grain=noise(local*16.);
  vec3 col;
  if(kind==2.)col=globe(n,L,sun,grain);
  else if(kind==9.){
    vec3 p=local*4.2;
    float molten=noise(p+vec3(0.,clock*.063,0.));
    float convection=noise(p*3.7+1.3*molten+clock*.04);
    float heat=clamp(art(st).g*.245+convection*.28+molten*.66+grain*.066-.045,0.,1.);
    heat=mix(heat,smoothstep(.39,.65,heat),.34);
    col=mix(vec3(1.,.28,.04),vec3(1.,.93,.5),smoothstep(.07,.98,heat));
    col+=vec3(.08,.12,.02)*smoothstep(.63,.91,convection);
    col=mix(col,vec3(1.,.45,.045),pow(1.-facing,1.7)*.67);
    col+=vec3(1.,.61,.37)*pow(1.-facing,12.);
    gl_FragColor=vec4(col,1.);return;
  }else{
    vec3 raw=art(st);
    float luma=dot(raw,vec3(.35,.47,.18));
    float grain2=noise(local*4.2);
    float level=clamp(.36*luma+.56*grain2+.19*grain,0.,1.);
    float plains=smoothstep(.41,.48,level);
    float ridge=smoothstep(.56,.59,level);
    vec3 ink;
    if(kind>=4.&&kind<=7.)ink=giant(n,grain);
    else if(kind==1.){
      float w=noise(local*vec3(3.,13.,3.)+.26*sin(local*6.));
      float depth=mix(w,luma,.27)+grain*.16;
      ink=mix(vec3(.77,.29,.104),vec3(1.,.787,.339),smoothstep(.29,.72,depth));
      ink=mix(ink,vec3(1.,.95,.76),.84*smoothstep(.62,.735,depth));
    }else if(kind==3.){
      ink=mix(vec3(.643,.19,.123),vec3(.95,.407,.193),plains);
      ink=mix(ink,vec3(1.,.70,.384),.72*ridge);
      float cut=local.y+.18-.08*sin(local.x*5.8)-.056*grain;
      ink*=1.-.36*(1.-smoothstep(.002,.048,abs(cut)))*smoothstep(.26,.91,local.z);
      ink=mix(ink,vec3(.98,.886,.79),smoothstep(.829,.914,abs(local.y)+.067*grain));
    }else if(kind==8.){
      float rough=smoothstep(.265,.575,luma+.25*(grain2-.49)+.056*grain);
      ink=mix(vec3(.37,.38,.524),vec3(.932,.911,.836),rough);
      ink=mix(ink,vec3(.92,.89,.875),.4*smoothstep(.45,.52,level));
    }else{
      ink=mix(vec3(.30,.247,.32),vec3(.673,.459,.306),smoothstep(.235,.57,level));
      ink=mix(ink,vec3(.95,.729,.52),.72*smoothstep(.488,.538,level));
    }
    ink*=1.+contour;
    vec3 normalGeo=normalize(cross(dFdx(eyePosition),dFdy(eyePosition)));
    float key=max(.0,dot(normalize(mix(n,normalGeo,.87)),L));
    float wrap=smoothstep(-.29,.53,sun);
    col=ink*(.307+.594*wrap+.239*key)*mix(vec3(.46,.61,.96),vec3(1.14,1.004,.935),wrap);
    col+=vec3(.85,.38,.135)*.105*pow(1.-abs(sun-.18)*.75,8.);
    if(kind==0.||kind==1.||kind==3.||kind==6.||kind==7.||kind==8.){
      vec3 tiny=floor(local*172.);
      float city=smoothstep(.913,.97,hash(tiny))*smoothstep(.61,.80,grain);
      col+=city*vec3(1.,.65,.21)*(1.-smoothstep(-.48,.09,sun));
    }
    if(kind==5.){
      float plane=dot(n,vec3(.32,-.86,-.33));
      col*=1.-.20*(1.-smoothstep(.045,.135,abs(plane+.41)))*smoothstep(.21,.75,n.x);
    }
    if(kind==4.||kind==5.||kind==6.||kind==8.)col*=1.-.13*max(0.,-n.x);
    col+=ink*(key-max(0.,sun))*.31*wrap;
    col+=vec3(.075,.122,.19)*(.19+.82*day)*(1.-wrap);
  }
  float dusk=smoothstep(.05,.98,-n.x);
  vec3 rim=mix(vec3(.29,.54,1.),vec3(1.,.55,.21),dusk);
  if(kind==6.||kind==7.)rim=mix(rim,vec3(.36,.90,1.),.42);
  col+=rim*(.40*pow(1.-facing,3.4)+.60*pow(1.-facing,13.));
  col+=vec3(.8,.34,.08)*pow(max(0.,-n.x),9.)*.36;
  if(kind==2.)col+=vec3(.85,.41,.28)*smoothstep(.89,1.,-n.x)*.48;
  gl_FragColor=vec4(col,1.);
}
`;
export interface PlanetTextures {
  surface:THREE.Texture; water:THREE.Texture; night:THREE.Texture; normal:THREE.Texture;
}
export function skin(index:number,maps:PlanetTextures){
  return new THREE.ShaderMaterial({toneMapped:false,
    uniforms:{
      kind:{value:index},day:{value:0},clock:{value:0},opacity:{value:1},
      albedo:{value:maps.surface},sea:{value:maps.water},lights:{value:maps.night},relief:{value:maps.normal},
    },vertexShader:planetVertex,fragmentShader:planetFragment
  });
}

// The camera is orthographic. Place the halo behind solid geometry in the
// globe's local units. The depth buffer keeps near covers and clouds clean.
export function limb(){
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(3.24,3.24),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{solar:{value:0},day:{value:0},opacity:{value:1},ball:{value:0},clock:{value:0},hue:{value:new THREE.Vector3(.24,.47,.97)}},
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 p;
    uniform float opacity,day,solar,ball,clock;
    uniform vec3 hue;
    void main(){
      float r=length(p),d=max(0.,r-1.);
      if(r>1.56||r<.976)discard;
      float dusk=pow(max(.0,-normalize(p).x),4.);
      float haze=exp(-d*(10.5-3.25*dusk));
      float rim=exp(-d*84.);
      vec3 tint=mix(mix(hue,vec3(.30,.56,1.),ball),vec3(1.,.438,.15),dusk);
      vec3 color=mix(tint,vec3(.79,.88,1.),rim*.82);
      float alpha=.75*rim+(.37+.32*dusk)*haze;
      if(solar>.0){
        float a=atan(p.y,p.x);
        float plumes=sin(a*15.+1.1*sin(23.*a+clock*.17)+clock*.12);
        color=mix(vec3(1.,.226,.013),vec3(1.,.822,.23),exp(-15.*d));
        alpha=mix(alpha,exp(-d*(7.8+1.9*plumes+1.2*sin(a*48.-clock*.11))),solar);
      }
      color=mix(color,tint,day*.57);
      alpha*=1.-smoothstep(.33,.56,d);
      gl_FragColor=vec4(color,alpha*opacity*(1.-.47*day)*(1.-.28*ball));
    }`
  }));
  plane.position.z=-.06;plane.renderOrder=-4;
  plane.raycast=()=>{};
  return plane;
}

export function ribbon(index:number){
  const saturn=index===5;
  const group=new THREE.Group();
  const radius=saturn?1.68:1.46,inner=saturn?1.14:1.21;
  const disk=new THREE.Mesh(new THREE.RingGeometry(inner,radius,192),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{ice:{value:saturn?0:1},opacity:{value:1},orbit:{value:0}},
    vertexShader:`varying vec3 plane;
      void main(){plane=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 plane;uniform float ice,opacity,orbit;
      void main(){
        float r=length(plane);
        float band=sin(110.*r)*.051+sin(230.*r)*.043+sin(66.*r)*.038;
        float t=(r-1.14)/.54;
        float b=1.-smoothstep(.018,.033,abs(t-.742));
        float c=1.-smoothstep(.005,.016,abs(t-.941));
        vec3 tint=mix(vec3(.72,.47,.25),vec3(1.,.887,.69),smoothstep(.02,.59,t))+band;
        tint=mix(tint,vec3(.67,.827,.973),ice*.95);
        float shade=smoothstep(.48,.96,length(plane.xy-vec2(1.19,-.64)));
        float density=mix(.36,1.,smoothstep(.02,.39,t))*(1.-b*.93)*(1.-c*.89);
        if(ice>.5){
          float dist=min(abs(r-1.44),min(abs(r-1.32),abs(r-1.264)));
          float aa=max(.002,fwidth(r));
          density=.13+.68*(1.-smoothstep(.004,.004+aa,dist))+.18*smoothstep(.54,.94,cos(123.*r));
        }
        gl_FragColor=vec4(tint*(.49+.51*shade),density*opacity*(1.-orbit));
      }`
  }));
  disk.rotation.x=saturn?Math.PI-1.235:1.215;
  group.rotation.z=saturn?.34:1.19;
  group.add(disk);
  return {group,material:disk.material};
}
