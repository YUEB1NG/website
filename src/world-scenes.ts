import * as THREE from 'three';
import {Sculpture,shadeRelief,polarLights,type Footprint} from './tiny-world';

// Objects are modelled in the tangent frame of their landing site. Each
// layer shares a single mesh and one draw call, even across the far side.
type Site=[longitude:number,latitude:number,scale:number,heading?:number];
type Builder=(b:Sculpture,k:number)=>void;
const tau=Math.PI*2;
const ivory=0xfff4e5,blue=0x3663a9,ink=0x2b3654,ruby=0xe94939,lit=0xffde58;
const wrap=[-1,1];

function observatory(b:Sculpture,i:number){
  b.add('drum',0x8b91ac,0,.05,0,.77,.20,.73);
  b.add('drum',ivory,0,.28,0,.55,.33,.55);
  b.add('drum',ink,0,.48,0,.556,.13,.556);
  b.add('puff',0xd6ebff,0,.54,0,.56,.54,.56);
  b.add('puff',0x294067,0,.55,.015,.12,.565,.556);
  b.add('drum',0xf5cf83,.15,1,.025,.114,.82,.114,-.46);
  b.add('drum',ink,.315,1.345,.025,.164,.16,.164,-.46);
  b.add('block',blue,-.67,.33,.06,.45,.25,.52);
  for(let side=-1;side<=1;side++)b.add('block',lit,side*.23,.46,.53,.09,.085,.07);
}

function rocket(b:Sculpture){
  b.add('drum',0xb0b1be,0,.028,0,.58,.12,.58);
  b.add('drum',ink,0,.21,0,.233,.41,.23);
  b.add('tower',0xffc985,0,.36,0,.26,.34,.26);
  b.add('drum',ivory,0,.88,0,.304,.92,.304);
  b.add('drum',ruby,0,.77,0,.31,.105,.31);
  b.add('pine',ruby,0,1.61,0,.309,.59,.309);
  b.add('puff',0xffc268,0,1.908,0,.04,.047,.04);
  b.add('wheel',ink,0,1.065,.28,.166,.16,.087);
  b.add('wheel',0x79dafa,0,1.08,.324,.119,.119,.057);
  for(const a of wrap)b.add('cup',ruby,.303*a,.41,0,.169,.66,.12,.32*a);
}

function rover(b:Sculpture){
  for(const z of wrap)for(const x of [-.52,0,.52]){
    b.add('wheel',ink,x,.208,z*.34,.213,.22,.18);
    b.add('wheel',0x97a6bf,x,.208,z*.445,.122,.122,.077);
  }
  b.add('block',0xe8ac58,0,.51,0,1.27,.38,.64);
  b.add('block',ivory,0,.76,0,1.10,.18,.68);
  b.add('drum',ivory,.31,1.096,0,.071,.62,.071);
  b.add('block',ivory,.32,1.41,0,.52,.32,.33);
  b.add('block',ink,.32,1.41,.174,.42,.195,.05);
  b.add('puff',0x70c9fc,.42,1.43,.19,.076,.074,.036);
  b.add('drum',ink,-.44,1.04,0,.036,.48,.036);
  b.add('bell',0x9fc5df,-.44,1.28,.013,.223,.21,.183,.54);
}

function goldspire(b:Sculpture,id:number){
  const cap=id%2?0x1a969e:0xef8d39;
  for(const [x,z,h,w] of [[0,0,1.12,.235],[-.417,.067,.55,.202],[.387,.14,.735,.15]]){
    b.add('tower',0xffebca,x,h*.42,z,w,h*1.10,w);
    b.add('drum',0xb77332,x,h,z,w*.84,.10,w*.84);
    b.add('puff',cap,x,h+.113,z,w*.92,w*1.01,w*.92);
    b.add('tip',0xffbf64,x,h+.29,z,w*.47,.42,w*.47);
    b.add('puff',lit,x,h+.501,z,.048,.048,.048);
    for(const q of wrap)b.add('block',lit,x+.06*q,h-.183,z+w*.64,.065,.145,.06);
  }
}

function mesa(b:Sculpture,i:number){
  for(const [x,z,h,w] of [[-.33,0,.87,.58],[.42,.08,.53,.48],[.19,-.5,.41,.49]]){
    b.add('tower',0xa23929,x,h*.27,z,w,h*.99,w*.82);
    b.add('tower',0xdd5c30,x,h*.67,z,w*.81,h*.41,w*.68);
    b.add('tower',0xf99c55,x,h*.83,z,w*.78,h*.18,w*.61);
    b.add('tower',0xc45132,x,h*.93,z,w*.602,h*.17,w*.483);
    b.add('drum',0xffad6c,x,h,z,w*.55,h*.105,w*.455);
  }
  if(i%3===0)b.add('rock',0xffd497,.25,.196,.66,.22,.21,.25);
}

function floe(b:Sculpture,i:number){
  b.add('rock',0x408bb8,0,-.08,0,1.05,.38,.737);
  b.add('rock',0xcaeaff,0,.147,.024,.99,.24,.66);
  for(const [x,z,h] of [[-.36,.2,.52],[.03,-.03,1.13],[.45,.09,.7]]){
    b.add('cup',0x54b9d6,x,h*.36,z,.355,h*.61,.27,x*.24);
    b.add('tip',i%2?0xc6ffff:0xf7fbff,x-.036*x,h*.81,z,.221,h*.596,.207,x*.24);
  }
}

function crystals(b:Sculpture,i:number){
  for(const [x,z,h] of [[-.42,.24,.86],[.02,-.03,1.24],[.47,.067,.63],[-.06,.32,.46]]){
    const color=i%2?0x66ebef:0xb2a6ff;
    b.add('rock',0x44476a,x,.02,z,.42,.26,.38);
    b.add('gem',color,x,h*.49,z,.245,h*.705,.23,-x*.65,.2);
    b.add('gem',0xcdfcff,x*1.3-.02,h*.81,z+.074,.142,h*.393,.111,-x*.65,.2);
  }
}

function lighthouse(b:Sculpture,i:number){
  b.add('rock',0x26446e,0,-.06,0,.89,.32,.65);
  b.add('rock',0x71b4a4,-.074,.08,.015,.67,.25,.54);
  b.add('tower',ivory,.13,.75,0,.31,1.22,.31);
  for(const [y,r] of [[.57,.29],[1.04,.235]])b.add('tower',ruby,.13,y,0,r,.21,r);
  b.add('drum',ink,.13,1.32,0,.33,.125,.33);
  b.add('drum',lit,.13,1.522,0,.19,.34,.19);
  b.add('tip',ruby,.13,1.84,0,.35,.35,.35);
  b.add('block',ivory,-.36,.355,0,.43,.28,.42);
  b.add('cup',ruby,-.36,.56,0,.32,.21,.30);
  if(i%2===0)b.add('pine',0x0d6769,-.617,.54,0,.18,.68,.17,-.17);
}

function sailboat(b:Sculpture){
  b.add('puff',0x9af6fd,0,.018,0,1.07,.05,.30);
  b.add('bell',0x944f3e,0,.17,0,.81,.34,.36);
  b.add('block',ink,0,.95,0,.05,1.38,.054);
  b.add('tip',ivory,-.186,.99,0,.34,1.23,.061,-.28);
  b.add('tip',0xfe7f4e,.186,.85,0,.24,.98,.051,.29);
  b.add('block',0xff5c45,.18,1.60,0,.31,.145,.041);
}

function balloon(b:Sculpture,i:number){
  const main=[ruby,0x0da7a3,0x307ccc,0xf5a23f][i%4];
  b.add('block',0x905337,0,0,0,.33,.275,.33);
  for(const a of wrap)b.add('drum',0xede0cb,a*.14,.323,0,.024,.42,.023,.16*a);
  b.add('bell',main,0,.797,0,.485,.635,.47);
  b.add('puff',main,0,1.267,0,.61,.68,.615);
  for(let k=0;k<4;k++)b.add('puff',ivory,0,1.26,0,.173,.702,.632,0,k*Math.PI/4);
  b.add('drum',lit,0,.5,0,.217,.117,.217);
}

// Each site is placed by longitude so the skyline remains populated while
// the daylight sweeps across it. Scales are relative to the sphere, not pixels.
function settlements(id:number,b:Sculpture,sites:Footprint[]){
  const place=(build:Builder,locations:Site[])=>locations.forEach(([lo,la,s,a],i)=>{
    const scale=s*(build===rover||build===lighthouse||build===sailboat?1.38:build===goldspire?1.36:1.21);
    b.location(lo,la,1.007,a??-.32,scale);
    build(b,i);sites.push([lo,la,scale*.88,scale*1.9]);
  });
  if(id===0){
    place(crystals,[[-164,26,.135],[-123,18,.116],[-96,-41,.086],[-37,42,.114],[-7,-26,.098],[18,6,.14],[61,-34,.12],[124,39,.15],[143,-16,.12]]);
    place(observatory,[[-112,41,.151,-.34],[40,22,.134],[158,27,.12]]);
  }
  if(id===1){
    place(goldspire,[[-133,41,.131],[-72,35,.085],[-23,-12,.136],[9,33,.104],[56,-21,.119],[96,44,.129],[162,-3,.117]]);
  }
  if(id===3){
    place(mesa,[[-154,29,.141],[-139,21,.086],[-113,-12,.12],[-102,-18,.092],[-84,32,.064],[-42,-5,.16],[-13,-30,.105],[38,-32,.1],[58,25,.145],[121,21,.12],[153,-27,.16],[176,-22,.1]]);
    place(rover,[[-118,39,.129,.12],[85,40,.112]]);
    place(rocket,[[-59,55,.092],[146,-14,.093]]);
    place(observatory,[[-152,-22,.105],[72,-17,.13]]);
  }
  if(id===4){
    place(balloon,[[-149,33,.132],[-91,22,.089],[10,-26,.124],[61,41,.095],[133,-32,.124]]);
  }
  if(id===5){
    place(goldspire,[[-161,21,.111],[-109,34,.154],[-53,26,.084],[58,32,.163],[143,-18,.132]]);
  }
  if(id===6){
    place(floe,[[-176,25,.12],[-138,30,.152],[-115,-29,.13],[-56,49,.088],[-17,-14,.108],[25,41,.138],[96,-25,.148],[150,19,.102]]);
    place(crystals,[[-146,-3,.083],[-82,17,.109],[-58,-12,.08],[-12,52,.16],[54,16,.13],[104,-25,.092],[158,-11,.14]]);
    place(observatory,[[-119,38,.141],[108,39,.124]]);
  }
  if(id===7){
    place(floe,[[-168,26,.101],[-98,49,.122],[-56,38,.11],[-23,-29,.094],[3,27,.104],[53,54,.138],[95,-23,.114],[153,13,.094]]);
    place(lighthouse,[[-129,27,.139,-.11],[-15,-6,.08],[48,15,.126],[129,-11,.106]]);
    place(sailboat,[[-106,-9,.108,.11],[-51,-18,.077],[20,-33,.1],[106,34,.113]]);
  }
  if(id===8){
    place(rocket,[[-118,41,.162,.17],[93,42,.143]]);
    place(observatory,[[-157,5,.107],[-112,-19,.102],[-21,29,.124],[28,-30,.105],[147,4,.122]]);
    place(rover,[[-82,16,.107,-.27],[38,26,.127]]);
  }
}

// Local relief breaks the silhouette. Group rocks into asymmetric ridges,
// leaving flat basins or waterways around the larger landmarks.
function relief(id:number,b:Sculpture,sites:Footprint[],rand:()=>number){
  const palette:number[][]=[
    [0x765562,0xa06d55,0xdd9762],[0xd55926,0xff9953,0xffdc84],[],
    [0xa93e2b,0xdf573c,0xff9f5a],[],[],[0x60a1bf,0x91e8ef,0xedfdff],
    [0x213b7f,0x538ddc,0xd5e6ff],[0x514f77,0x89809c,0xc4c7da]
  ];
  if(!palette[id]?.length)return;
  const rock=palette[id],ridges=id===0||id===8?47:24;
  for(let i=0;i<ridges;i++){
    const lo=-171+360*rand(),la=Math.asin(rand()*1.86-.93)*180/Math.PI;
    const scale=(.045+.063*rand())*(id>=6&&id<8?.66:1);
    b.location(lo,la,1.001,rand()*tau,scale);
    if(id===1){
      b.add('cup',rock[0],0,.287,0,.97,.79,.86);
      b.add('ridge',rock[2],0,.67,0,.526,.66,.48);
      b.add('drum',lit,0,.67,0,.396,.102,.35);
    }else{
      for(let j=-1;j<2;j++){
        const size=rand()*.48+(j===0?.61:.25);
        b.add('rock',rock[(i+j+4)%3],j*.568,.11,rand()*.36,.62*size,size*.73,.67*size,rand()*.41);
        b.add('rock',rock[(i+1)%3],j*.69,.063,.54,.237,.275,.252);
      }
    }
    sites.push([lo,la,scale*.85,scale*1.2]);
  }
}

function atmosphere(id:number,rand:()=>number){
  const b=new Sculpture(),sites:Footprint[]=[];
  const chalk=[0xffce96,0xffdb8f,0,0xffb496,0xffe2c4,0xffd99e,0xb7faff,0xb9d9ff,0xd7d8fe,0xffd759][id];
  const active=id!==0&&id!==8;
  const spots=[[-161,37],[-144,-21],[-126,6],[-80,-35],[-66,46],[-41,8],[-14,-28],[-3,14],
    [13,48],[53,-12],[73,16],[105,-36],[135,18],[132,47],[156,-21],[173,10]];
  for(const [i,[x,y]] of spots.entries()){
    const k=.78+rand()*.54;
    const lo=x+rand()*16-8,la=y+rand()*12-6;
    if(id===7 && (i===2||i===4)||id===4 && (i===2||i===6))continue;
    if(!active){
      if(i%2===1)continue;
      b.location(lo,la,1.24+.10*rand(),.3);
      for(let k=0;k<3;k++){
        const r=k===0?.047:.012+rand()*.009;
        b.add('rock',k===0?chalk:0xaf92a0,k*.069,-k*.057,0,r,.83*r,r*.82,rand());
      }
    }else if(id===9){
      b.location(lo,la,1.026,.5,k);
      for(let j=0;j<5;j++){
        const s=.049+rand()*.024;
        b.add('puff',j%2?0xffb72d:0xffda62,j*.04-.095,0,.04*rand(),s,s*1.33,s*.77,.3);
      }
      b.add('puff',0xffe988,.04,.14,.018,.023,.032,.02);
    }else{
      b.location(lo,la,1.095+.04*rand(),rand()*.24-.12,k);
      const stretch=id===4||id===7?1.25:1;
      for(const [x1,h,r] of [[-.103,0,.04],[-.055,.019,.056],[.006,.036,.068],[.064,.016,.052],[.113,.002,.029]]){
        b.add('puff',chalk,x1*stretch,h,.024*rand(),r*1.25,r*.74,r*.85,-.03);
      }
      b.add('puff',chalk,.016,.0,.013,.15*stretch,.023,.036,.032);
      sites.push([lo,la,.066*k,.265*k]);
    }
  }
  if(id===1)for(const [i,[lo,la]] of [[-126,14],[-84,-28],[6,8],[99,31]].entries()){
    b.location(lo,la,1.083,.26,.139);
    balloon(b,i);
  }
  const layer=new THREE.Group(),puffs=b.mesh(id===9?4:active?3:2);
  layer.add(puffs);
  if(sites.length)layer.add(shadeRelief(sites));
  return {layer,puffs};
}

// Compact raised cirrus banks follow the two outer arcs of the painted
// cyclone. Leave the eye and the wind shear visible between them.
function storm(id:number){
  const b=new Sculpture();
  const size=id===4?1:.78;
  const banks=[[.035,1.18],[2.86,.70],[3.93,1.28],[5.54,.43]];
  for(const [base,length] of banks)for(let i=0;i<10;i++){
    const t=i/9,a=base+t*length;
    const r=(.011+.022*Math.sin(t*Math.PI))*(.89+.17*Math.cos(i*2.23));
    const lo=(id===4?-88:-70)+Math.cos(a)*19*size;
    const la=(id===4?-15:3)+Math.sin(a)*8.34*size;
    b.location(lo,la,1.005);
    b.add('puff',id===4?0xffca89:0xb8e3ff,0,0,0,r*1.6,r*.55,r*.91);
  }
  return b.mesh(3);
}

function orbiter(id:number){
  const b=new Sculpture();
  if(id===4||id===5||id===6||id===7){
    const r=id===4?.103:.073;
    const tones=[0xffbf6e,0xf6c895,0xd2ecff,0x99cffe];
    b.add('puff',tones[id-4],0,0,0,r,r,r);
    for(let i=0;i<12;i++){
      const a=i*2.4,v=.7*Math.sin(4*i);
      const d=Math.sqrt(1-v*v);
      b.add('rock',i%2?0xe9c1a0:0x997968,Math.cos(a)*d*r,v*r,Math.sin(a)*d*r,r*.125,r*.12,r*.09);
    }
  }else if(id===9){
    for(let i=0;i<32;i++){
      const a=i*2.412,k=1.082+.215*Math.sin(i*2.7)**2,r=.006+i%5*.003;
      b.add('puff',i%3?0xffb84e:0xfff69d,Math.cos(a)*k,Math.sin(a)*k,.08,r,r*1.24,r,a);
    }
  }else{
    b.add('block',0xffb356,0,0,0,.08,.063,.081);
    b.add('tower',ivory,0,.052,0,.038,.077,.03);
    for(const a of wrap){
      b.add('block',0xf9edce,.091*a,0,0,.102,.056,.012);
      for(let j=0;j<2;j++)b.add('block',blue,(.067+.051*j)*a,0,.002,.044,.05,.022);
    }
    b.add('puff',lit,0,.091,0,.012,.012,.012);
  }
  const body=b.mesh(id===9?4:2);
  body.position.x=id===9?0:id===5?1.405:1.267;
  const track=new THREE.Group(),tilt=new THREE.Group();
  track.add(body);tilt.add(track);
  tilt.rotation.x=id===9?0:(id===5?.34:.55);
  return {body,track,tilt};
}

export function worldScenes(id:number){
  const b=new Sculpture(),sites:Footprint[]=[];
  let seed=7351+id*147;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  settlements(id,b,sites);relief(id,b,sites,rand);
  const land=sites.length?b.mesh():null;
  const {layer,puffs}=atmosphere(id,rand);
  const attached:THREE.Object3D[]=[layer];
  if(land)attached.push(land,shadeRelief(sites));
  const cyclone=id===4||id===7?storm(id):null;
  if(cyclone)attached.push(cyclone);
  const glow=[1,4,6,7].includes(id)?polarLights(id===1?3:id===6?2:1):null;
  if(glow)attached.push(glow);
  const {body,track,tilt}=orbiter(id);
  return {
    attached,track:tilt,
    update(time:number,day:number){
      layer.rotation.y=time*(id===1?-.017:id===9?.009:.016);
      layer.position.y=.012*Math.sin(time*.325+id);
      track.rotation.z=(id===4?.53:id===7?2.87:id===5?-.705:id===8?.89:id===3?2.89:id===1?-.49:2.12)+time*(id===9?.016:-.053);
      body.rotation.set(.32,.18+Math.sin(time*.14)*.46,.11);
      if(glow)glow.material.uniforms.clock.value=time;
      for(const part of [puffs,land,cyclone,glow])if(part)part.material.uniforms.day.value=day;
    }
  };
}
