import { globe } from './models';
import type { Model } from './dots';
import { TAU, type Vec3 } from './brush';
// Style studies used by the kit's sheet/check tool; production keeps the
// site's actual planet textures and individual historical football panels.
export const planet:Model={...globe,name:'planet',palette:'ice',fx:[],loop:48};
export const football:Model={
 name:'football',motion:'orbit',view:'orbit',loop:48,palette:'ice',fx:[],
 draw(pen){
  const phi=(1+Math.sqrt(5))/2;
  const vertices:Vec3[]=[];
  for(const a of [-1,1])for(const b of [-1,1])vertices.push([0,a,b*phi],[a,b*phi,0],[b*phi,0,a]);
  const axes=vertices.map(v=>{const l=Math.hypot(...v);return v.map(x=>x/l) as Vec3;});
  for(let i=0;i<6000;i++){
   const y=1-2*(i+.5)/6000,a=i*TAU*.381966,r=Math.sqrt(1-y*y);
   const p:Vec3=[Math.cos(a)*r,y,Math.sin(a)*r];
   const patch=axes.some(v=>v[0]*p[0]+v[1]*p[1]+v[2]*p[2]>.94);
   pen.lit(p,p,{tone:patch?.3:1,size:patch?.009:.014,hue:patch?.1:.7});
  }
  pen.ellipsoid([0,0,0],[.985,.985,.985],{size:0,gap:.5});
 }
};
