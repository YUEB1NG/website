import {Vector3 as V} from 'three'
import {panelsFor} from '../../src/ball-art-panels.ts'
import {frame,printBasis} from '../../src/matchballs.ts'
import {draw} from './screen.mjs'

// Every motif has a spherical centre, orientation and extent. Ink is painted
// in angular units, independently of cuts. Adjacent UV charts look up the
// same ray on the uncut ball and thus share the same ink along every seam.
const scale=4
const up=new V(0,1,0)
function sheet(width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  return canvas.getContext('2d',{willReadFrequently:true})
}

export function render(year){
  const panels=panelsFor(year,false)
  const frames=panels.map(frame)
  const basis=printBasis(year,frames[0])
  const cols=Math.ceil(Math.sqrt(panels.length)),rows=Math.ceil(panels.length/cols)
  const pitch=Math.floor(1280/cols)
  const ctx=sheet(pitch*cols,pitch*rows)
  const plates=[]
  const axis=(x,y,z)=>new V(x,y,z).normalize().applyMatrix4(basis)
  function stamp(n, north, extent, drawPlate) {
    const right=new V().crossVectors(north,n).normalize()
    const top=new V().crossVectors(n,right)
    const w=2*scale*extent
    const c=sheet(w,w)
    c.translate(w/2,w/2)
    c.scale(scale,scale)
    c.lineJoin='round'
    c.lineCap='round'
    c.textAlign='center'
    c.textBaseline='middle'
    drawPlate(c)
    plates.push({n,right,top,w,pixels:c.getImageData(0,0,w,w).data,limit:Math.cos(extent/100)})
  }
  draw(year,{stamp,axis,up,frames,basis,V})
  if (!plates.length)throw Error('Missing print plates')
  const pixel=ctx.createImageData(pitch,pitch),out=pixel.data
  for(const [j,{n,right,up:top,radius}] of frames.entries()){
    n.applyMatrix4(basis);right.applyMatrix4(basis);top.applyMatrix4(basis)
    // Empty corners of this atlas cell are outside the physical panel.
    // Preserve a guard band for the mip chain, skip the unused pixels.
    const chosen=plates.filter(st=>n.angleTo(st.n)<radius*1.3+Math.acos(st.limit))
    let o=0
    for(let i=0;i<pitch;i++)for(let k=0;k<pitch;k++){
      const u=((k+.5)/pitch-.5)*2.26*radius,v=(.5-(i+.5)/pitch)*2.26*radius
      const dist=Math.hypot(u,v)
      if(dist>radius*1.065){
        out[o++]=249;out[o++]=250;out[o++]=248;out[o++]=255
        continue
      }
      const a=Math.cos(dist),d=dist>1e-6?Math.sin(dist)/dist:1
      const x=a*n.x+d*(right.x*u+top.x*v)
      const y=a*n.y+d*(right.y*u+top.y*v)
      const z=a*n.z+d*(right.z*u+top.z*v)
      const dot=v=>v.x*x+v.y*y+v.z*z
      let r=249,g=250,b=248
      for(const st of chosen){
        const l=dot(st.n)
        if(l<st.limit)continue
        const s=l>.9999999?100*scale:100*scale*Math.acos(l)/Math.sqrt(1-l*l)
        const at=4*(Math.floor(.5*st.w+s*dot(st.right))+st.w*Math.floor(.5*st.w-s*dot(st.top)))
        const ink=st.pixels
        const t=ink[at+3]/255
        if(!t)continue
        r+=(ink[at]-r)*t;g+=(ink[at+1]-g)*t;b+=(ink[at+2]-b)*t
      }
      out[o++]=r;out[o++]=g;out[o++]=b;out[o++]=255
    }
    ctx.putImageData(pixel,(j%cols)*pitch,Math.floor(j/cols)*pitch)
  }
  return ctx.canvas.toDataURL('image/webp',year===2018?.91:.878)
}
