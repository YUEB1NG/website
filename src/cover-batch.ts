// Only the opening orbit gets a deadline. A slow last cover must not hold a
// usable group hostage, but a slow connection still gets time to build one.
export async function openingCovers<T>(size:number,decodeNext:()=>Promise<T|undefined>){
 const slots=Array<T|undefined>(size).fill(undefined);
 let usable=0,sealed=false,timer:ReturnType<typeof setTimeout>|undefined;
 let release:()=>void;
 const grace=new Promise<void>(resolve=>{release=resolve;});
 const fill=async(index:number)=>{
  const art=await decodeNext();
  if(sealed||art===undefined)return;
  slots[index]=art;
  if(++usable===18)timer=setTimeout(release,900);
 };
 const complete=async()=>{
  await Promise.all(slots.map((_,i)=>fill(i)));
  if(sealed)return;
  // At most one pass for missing files; only replace the failed slots.
  const missing=slots.flatMap((art,i)=>art===undefined?[i]:[]).slice(0,6);
  await Promise.all(missing.map(fill));
 };
 try{await Promise.race([complete(),grace]);}
 finally{sealed=true;clearTimeout(timer);}
 // Publish once, in pick order. Late images must not move orbiting portraits.
 return slots.filter(art=>art!==undefined);
}
