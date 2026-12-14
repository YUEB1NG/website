// Keep the original 200px prism and 40% planet anchor on regular screens.
// In landscape reserve space for all three lines, the caption and footer.
export function planetY(height:number){
  return Math.min(height*.4,Math.max(height*.208,height-286));
}

export function greetingY(height:number,textOffset:number){
  if(height<=350)return height-157;
  if(height<=520)return height-176;
  return Math.min(height*.55+textOffset,height-180);
}

// The footprint stays inside both the halo clearance and the cover orbit.
export function worldRadius(width:number,height:number,textOffset:number){
  const gap=greetingY(height,textOffset)-planetY(height)-textOffset*.85/2.4;
  // Scale the final model and its hit target together, after the viewport cap.
  // The resting prism and the spring travel are independent of this radius.
  return .70*Math.max(42,Math.min(188,width*.315,height*.158,gap-36,planetY(height)*.72));
}

export function prismPose(height:number,y:number,inner=50){
  const progress=Math.max(0,Math.min(1,(height-y)/(height-planetY(height))));
  const outer=Math.min(200,height*.415);
  const radius=outer-(outer-inner)*progress;
  // Stage the next surface behind the same fraction of travel at every size.
  const t=Math.max(0,Math.min(1,(150*progress-40)/110));
  return {progress,radius,mix:t*t*(3-2*t)};
}

// The glass and globe use separate canvases. During a rise the prismatic
// edge (including its 1.5px antialias fringe) must fit inside the smaller
// globe before any of the globe becomes visible. Both follow spring travel;
// no extra timer, scale animation or change to the input/caption geometry.
export function domeReveal(progress:number,radius:number,scale:number,turn=0){
  const start=Math.max(40/150,turn), reveal=.43+(start-40/150);
  const ease=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const fold=ease((progress-start)/(reveal-start));
  return {
    glassRadius:radius-((1-scale)*radius+2)*fold,
    surfaceMix:ease((progress-reveal)/(1-reveal)),
  };
}
