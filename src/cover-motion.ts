// Positions are CSS pixels. Keep natural flight separate from orbital depth.
export type CoverFrame={
  x:number; y:number; size:number; visible:boolean; opacity:number;
  offsetX:number; brake:number; trialX:number; velocityX:number;
};

export function freshCover():CoverFrame{
  return {x:0,y:0,size:0,visible:false,opacity:0,offsetX:0,brake:0,trialX:0,velocityX:0};
}

export function coverDiameter(w:number,h:number,sample:number){
  // Distinct profiles without pinheads on phones or oversized desktop portraits.
  const ceiling=Math.max(24,Math.min(36,h*.048,Math.max(26,w*.076)));
  return ceiling*(.78+.22*sample);
}

// Geometry changes on a viewport resize; lifetime and random birth choices do not.
export type CoverPath={
  bearing:number; drift:number; scaleSample:number;
  x:number; y:number; endX:number; endY:number; diameter:number;
};
export function projectCover(p:CoverPath,w:number,h:number,radius:number,cy:number,rotation:number){
  const cx=w*.5, lane=((p.bearing+rotation)%1)*2-1;
  const angle=lane*1.60+p.drift;
  const spread=Math.min(cx*.92,Math.max(cx*.73,radius*1.7));
  p.diameter=coverDiameter(w,h,p.scaleSample);
  p.x=cx+Math.sin(angle)*radius*.97;
  p.y=cy-Math.cos(angle)*radius*.94;
  p.endX=cx+spread*lane;p.endY=-p.diameter*.58;
}

export function coverEnvelope(f:CoverFrame,diameter:number,progress:number,clearance:number){
  // Bring details in with opacity, not by growing a dot into an album cover.
  const k=Math.max(0,Math.min(1,progress/.16,(1-progress)/.18,clearance));
  f.opacity=k*k*(3-2*k);
  f.size=diameter*(.93+.07*f.opacity);
  f.visible=f.opacity>.04;
}

// Ease the contact impulse and let it outlive the collision. Never feed the
// corrected position back into the flight path or the 3D orbit coordinates.
export function easeCoverContacts(frames:CoverFrame[],dt:number){
  // Solve into a scratch offset first. A group of albums can produce many
  // impulses on one frame; the speed limit applies per portrait, not per pair.
  dt=Math.max(0,Math.min(dt,1/30));
  const limit=82,release=Math.exp(-dt*4),response=-Math.expm1(-dt*30);
  for(const f of frames){
    if(!f.visible){f.offsetX=f.brake=f.velocityX=f.trialX=0;continue;}
    f.trialX=f.offsetX*release; f.brake*=release;
  }
  for(let i=0;i<frames.length;i++){
    const a=frames[i];if(!a.visible)continue;
    for(let j=0;j<i;j++){
      const b=frames[j];if(!b.visible)continue;
      const dx=(a.x+a.trialX)-(b.x+b.trialX),dy=a.y-b.y;
      const diameter=(a.size+b.size)*.5;
      const across=diameter*1.13, ahead=diameter*1.32;
      if(Math.abs(dx)>=across||Math.abs(dy)>=ahead)continue;
      // The flight is upward: yield sideways before a faster cover catches
      // up. Unlike an instantaneous radial push, this cannot swap vertical
      // direction when one cover passes directly through the other's lane.
      const overlap=across*Math.sqrt(1-dy*dy/(ahead*ahead))-Math.abs(dx);
      if(overlap<=0)continue;
      const strength=response*Math.min(a.opacity,b.opacity);
      const step=Math.min(108*dt,.5*overlap*strength)*(dx<0?-1:1);
      a.trialX+=step;b.trialX-=step;
      const weight=strength*Math.min(1,4*overlap/diameter);
      // The front portrait keeps climbing while its follower yields. Equal
      // braking traps two neighbours together when their flight speeds match.
      const bias=.12*Math.max(-1,Math.min(1,2*dy/diameter));
      a.brake+=(.20+bias-a.brake)*weight;
      b.brake+=(.20-bias-b.brake)*weight;
    }
  }
  for(const f of frames){
    if(!f.visible)continue;
    if(dt>0){
      const max=f.size*.78;
      const target=Math.max(-max,Math.min(max,f.trialX));
      const velocity=Math.max(-limit,Math.min(limit,(target-f.offsetX)/dt));
      // Ease the release too: a near miss must not reverse a full-speed sidestep.
      const impulse=(f.trialX===f.offsetX*release?2300:1900)*dt;
      f.velocityX+=Math.max(-impulse,Math.min(impulse,velocity-f.velocityX));
      // A resize may shrink the cap. Return toward it; never teleport to it.
      const bounded=Math.max(-max,Math.min(max,f.offsetX+dt*f.velocityX));
      f.offsetX+=Math.max(-limit*dt,Math.min(limit*dt,bounded-f.offsetX));
    }
    f.x+=f.offsetX;
  }
}
