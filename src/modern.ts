import type {Panel} from './ball-art-panels.ts'
type Ctx = CanvasRenderingContext2D
// Print colour atlases are baked from the original vector plates in scripts/cup-print.
// Reuse only decoded artwork. Leather, seam shading and normals remain live.
const sheets=new Map<number,HTMLImageElement>()
const loading=new Map<number,Promise<void>>()
export function preparePrint(year:number):Promise<void>{
  if(year<2006||sheets.has(year))return Promise.resolve()
  const waiting=loading.get(year)
  if(waiting)return waiting
  const img=new Image()
  img.decoding='async'
  img.src=`/ball-prints/${year}.webp?v=4`
  // A dropped connection leaves the current scene intact and the next tap
  // retries the same edition. Limit outstanding requests on mobile radios.
  let timer:ReturnType<typeof setTimeout>
  const expiry=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>{img.removeAttribute('src');reject(new Error('Artwork request timed out'))},8500)
  })
  const task=Promise.race([img.decode(),expiry]).then(()=>{
    sheets.set(year,img)
    if(sheets.size>3)sheets.delete(sheets.keys().next().value!)
  }).finally(()=>{clearTimeout(timer);loading.delete(year)})
  loading.set(year,task)
  return task
}

export function paintModern(c:Ctx,h:Ctx,outline:Path2D,_panel:Panel,year:number,id:number){
  const img=sheets.get(year)
  if(!img)return
  const cols=year===2026?2:year===2022?5:year===2006?4:3
  const pitch=img.naturalWidth/cols
  c.drawImage(img,(id%cols)*pitch,Math.floor(id/cols)*pitch,pitch,pitch,-113,-113,226,226)
  // Heat-bonding ridges sit just inside the panel cuts.
  h.save()
  h.scale(.925,.925)
  h.strokeStyle='#676767';h.lineWidth=1.1;h.stroke(outline)
  h.scale(.968,.968)
  h.strokeStyle='#aeaeae';h.lineWidth=.78;h.stroke(outline)
  h.restore()
}
