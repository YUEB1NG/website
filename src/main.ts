import { floatingCoversReady, startCoverUpdates, setCoverOrbitMode, loadFloatingCovers } from './assets';
import { bindAurora, treePrefetch } from './aurora';
import { entranceState } from './entrance';
import { ObjectCaption } from './object-caption';
import { Scene } from './scene';
import { domeReveal, greetingY, planetY, prismPose, worldRadius } from './scene-layout';
import { opening as blueprint } from './blueprint';
import { modelScale, Planets, planetNames } from './planets';
import { syncTheme, toggleTheme } from './theme';
import { revealCycle, RandomNameCycle } from './reveal-cycle';
import { initRegionalSocial } from './regional-social';

const $=<T extends HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const app=$('#wabi'),start=$<HTMLButtonElement>('#start'),orb=$<HTMLButtonElement>('#orb'),greeting=$('#greeting'),swipe=$('#swipe'),social=$<HTMLAnchorElement>('#social'),status=$('#status');
initRegionalSocial(social);
const media=matchMedia('(prefers-reduced-motion: reduce)');
const scene=new Scene($<HTMLCanvasElement>('#scene'));
const planets=new Planets();
const registration=document.querySelector<HTMLAnchorElement>('#registration');
let entryAge=0,socialAlpha=0,registrationAlpha=0,socialAge=0,pressedParticle:number|null=null,lastObjectName='';
const caption=$('#object-caption'),likeButton=$('#football-toggle');
const captionSequence=new ObjectCaption();
let planetIndex=2,hasEntered=false,queuedEntry=false,nameUnlocked=false,wordUnlocked=false;
let orbit=false,holdTimer:ReturnType<typeof setTimeout>|undefined,held=false;
function clearHold(){if(holdTimer!==undefined)clearTimeout(holdTimer);holdTimer=undefined;}
function toggleOrbit(){orbit=!orbit;setCoverOrbitMode(orbit);orb.setAttribute('aria-pressed',String(orbit));status.textContent=orbit?'Song covers gathered into an orbit. Long press again to release.':'Song covers released.';}
let textOffset=67.2,footerY=0,greetingFoot=0;
const textTarget=()=>greetingY(height,textOffset);
const nameLine=$('.name-line'),englishName=$('.english-name'),profileName=$('.profile-name');
const lines=[greeting.querySelector<HTMLElement>('h1')!,nameLine,$('.likes')];

// These boxes move vertically with textY, but their sizes only change with
// the viewport or type. Never read layout after every frame's style writes.
function measureText(){
  const style=getComputedStyle(greeting);
  textOffset=parseFloat(style.fontSize)*2.4;
  greetingFoot=greeting.getBoundingClientRect().bottom-parseFloat(style.top);
  footerY=social.getBoundingClientRect().top;
  if(registration)registration.style.top=String(social.offsetTop+social.offsetHeight+8)+'px';
}
const nameCycle=new RandomNameCycle();
function resetName(){nameUnlocked=false;$('.english-name').style.opacity='1';$('.profile-name').style.opacity='0';$('.name-line').classList.remove('profile');$('.english-name').inert=false;$('.profile-name').setAttribute('aria-hidden','true');$('.profile-name').inert=true;const b=$('[data-reveal=name]');b.setAttribute('aria-expanded','false');$('#name-content').dataset.state='closed';}
let width=Math.max(1,innerWidth),height=Math.max(1,innerHeight),x=width/2,y=height,targetX=x,targetY=y,vx=0,vy=0,textY=height,textV=0,active=false,dragging=false,reduced=media.matches;
let last=performance.now(),elapsed=0,wordStarted=0,downX=0,downY=0,fromX=0,fromY=0,moved=false,tiltX=0,tiltY=0,smoothTiltX=0,smoothTiltY=0,pointer:number|null=null;
let flipIndex=0,pressedOrb=false;
// This excursion never advances the planet index or discards a football.
let toTree=false,fromTree=false;
let domeStart:number|undefined=0;
const homeVisible=()=>active&&!toTree;
let tapTimer:ReturnType<typeof setTimeout>|undefined,lastTouchEnd=0,lastTapAt=0,lastTapX=0,lastTapY=0,lastDoubleBurst=-Infinity;
function cancelTap(){if(tapTimer!==undefined)clearTimeout(tapTimer);tapTimer=undefined;}
function doubleSceneTap(x:number,y:number){
  cancelTap();lastTapAt=0;
  if(performance.now()-lastDoubleBurst<300)return;
  lastDoubleBurst=performance.now();planets.celebrateAt(x,y,reduced);
}
function sceneTap(e:PointerEvent){
  const now=performance.now(),double=now-lastTapAt<280&&Math.hypot(e.clientX-lastTapX,e.clientY-lastTapY)<30;
  cancelTap();
  if(double&&active){doubleSceneTap(e.clientX,e.clientY);return;}
  lastTapAt=now;lastTapX=e.clientX;lastTapY=e.clientY;
  if(pressedParticle!==null){planets.celebrate(pressedParticle,reduced);return;}
  if(pressedOrb){if(!active){setActive(true);lastTapAt=0;}else tapTimer=setTimeout(()=>{tapTimer=undefined;lastTapAt=0;setActive(false);},280);}
}
const words=['Learn','Build','Share'];
const flipWord=$('#flip-word');
window.addEventListener('wabi:opening-finished',()=>{app.dataset.state=active?'revealed':'rest';app.inert=false;syncTheme();status.textContent='Tap, swipe up or press Enter to start.';});
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));

function setWord(word:string){
  flipWord.textContent=word;flipWord.style.opacity='1';
}
setWord(words[0]);

function resetReveals(){document.querySelectorAll<HTMLButtonElement>('[data-reveal]').forEach(button=>{button.setAttribute('aria-expanded','false');button.querySelector<HTMLElement>('.reveal-content')!.dataset.state='closed';});}
function setActive(next:boolean){
  cancelTap();
  if(toTree)return;
  if(!next)fromTree=false;
  const changed=active!==next;
  const incoming=hasEntered?(planetIndex+1)%planetNames.length:2;
  // An early second visit can beat a cold download. Hold the transparent
  // ring until the next model is ready, without showing the previous planet.
  if(changed&&next&&!planets.canSelect(incoming)){
    queuedEntry=true;targetY=height;targetX=width/2;
    start.setAttribute('aria-busy','true');
    status.textContent=`Loading ${planetNames[incoming]}`;
    return;
  }
  start.removeAttribute('aria-busy');
  // A fast second tap must not replace a still-visible outgoing surface.
  // Finish closing to the ring, stage the next body, then honor that tap.
  if(changed&&next&&planets.needsHandoff(incoming)&&!reduced){queuedEntry=true;targetY=height;targetX=width/2;return;}
  queuedEntry=false;
  if(changed&&next){planetIndex=incoming;hasEntered=true;planets.select(planetIndex);syncObject();}
  active=next;targetY=next?planetY(height):height;targetX=width/2;
  app.dataset.state=next?'revealed':'rest';orb.setAttribute('aria-label',next?`${planets.objectName}. Click to return to the transparent ring`:`Transparent ring. Click to discover ${planetNames[hasEntered?(planetIndex+1)%planetNames.length:2]}`);
  orb.title=next?'Click: transparent ring · Long press or O: gather into orbit':'Click to discover the next planet';
  if(!next){orbit=false;setCoverOrbitMode(false);orb.setAttribute('aria-pressed','false');clearHold();planets.cancelFootball();}
  $('#back').setAttribute('aria-label',next?'Back to start':'Replay opening animation');
  $('#back').setAttribute('title',next?'Back to start':'Replay opening animation');
  if(changed){entryAge=0;socialAlpha=0;registrationAlpha=0;socialAge=0;wordStarted=0;flipIndex=0;setWord(words[0]);resetName();wordUnlocked=false;resetReveals();}
  const focused=document.activeElement;
  const moveFocus=next?focused===start:greeting.contains(focused)||focused===orb||focused===social||focused===registration;
  greeting.inert=!next;social.inert=!next;start.inert=next;
  orb.tabIndex=next?0:-1;
  if(changed&&moveFocus)requestAnimationFrame(()=>{if(active===next)(next?orb:start).focus({preventScroll:true});});
  $('#celebrate').inert=!next;
  greeting.style.pointerEvents=next?'auto':'none';social.style.pointerEvents=next?'auto':'none';
  status.textContent=next?'Click Hi There for the aurora Christmas tree, click like for World Cup balls or reveal the blurred words. Swipe down or press Escape to return.':'Tap, swipe up or press Enter to start.';
  if(reduced){x=targetX;y=targetY;vx=vy=0;textY=next?textTarget():height;textV=0;}
}
function replay(){
  if(blueprint.active)return;
  setActive(false);x=targetX=width/2;y=targetY=height;vx=vy=textV=0;textY=height;
  updateDOM();
  if(reduced)return;
  app.dataset.state='intro';app.inert=true;blueprint.start();
}

function resize(){
  // A transient zero viewport during suspension must not enter the spring
  // normalization: otherwise the next real size turns the scene position NaN.
  const w=app.clientWidth,h=app.clientHeight;
  if(!w||!h)return;
  const oldHeight=height,oldWidth=width;width=w;height=h;
  const fraction=(oldHeight-y)/(oldHeight-planetY(oldHeight));
  y=height-fraction*(height-planetY(height));
  x=x/oldWidth*width;textY=textY/oldHeight*height;
  measureText();
  targetY=homeVisible()?planetY(height):height;targetX=width/2;
  if(reduced){x=targetX;y=targetY;textY=homeVisible()?textTarget():height;vx=vy=textV=0;}
  scene.resize(width,height);planets.resize(width,height);updateDOM();
  if(blueprint.active)blueprint.measure();
  // A resized viewport clears WebGL buffers and moves the fallback dome.
  // While the tree is downloading, replace that still frame exactly once.
  if(toTree&&!sceneFrame&&aurora.loading)sceneFrame=requestAnimationFrame(tick);
}
function scenePose(){
  const pose=prismPose(height,y,worldRadius(width,height,textOffset));
  if(toTree||fromTree){
    // Match treeArcLayout on compact phones and landscape, including mid-turn.
    const dome=Math.min(200,width*.465,height*.265);
    pose.radius+=(dome-Math.min(200,height*.415))*(1-pose.progress);
  }
  return pose;
}
// Compare numeric inputs, not serialized CSS, so a settled greeting does not
// reparse the same filters and transforms while the 3D world is still moving.
const painted={prompt:NaN,active:false,rows:lines.map(()=>NaN),x:NaN,y:NaN,radius:NaN,textY:NaN};
function updateDOM(){
  const pose=scenePose();
  const {progress,radius}=pose,opacity=clamp(progress/.3,0,1);
  if(fromTree&&progress>.995)fromTree=false;
  // On either leg reveal the greeting from the same spring, not a new intro.
  const entrance=entranceState(homeVisible()&&(!fromTree||reduced),entryAge,progress,reduced);
  if(toTree||fromTree)entrance.prompt=0;
  const {prompt,rows}=entrance;
  if(painted.prompt!==prompt||painted.active!==active){
    start.style.opacity=String(prompt);start.style.visibility=prompt<=.001?'hidden':'visible';
    start.style.filter='blur(' + (1-prompt)*3 + 'px)';start.style.translate='0 ' + (-(1-prompt)*5) + 'px';
    start.style.pointerEvents=active||prompt<.8?'none':'auto';
    painted.prompt=prompt;painted.active=active;
  }
  if(painted.x!==x||painted.y!==y||painted.radius!==radius){
    orb.style.left=caption.style.left=x+'px';orb.style.top=y+'px';
    orb.style.width=orb.style.height=radius*2+'px';
    caption.style.top=y+radius+17+'px';
    painted.x=x;painted.y=y;painted.radius=radius;
  }
  if(painted.textY!==textY){greeting.style.top=textY+'px';painted.textY=textY;}
  greeting.style.opacity=String(opacity);
  for(let i=0;i<lines.length;i++){
    if(painted.rows[i]===rows[i])continue;
    lines[i].style.opacity=String(rows[i]);lines[i].style.translate='0 ' + (1-rows[i])*7 + 'px';
    painted.rows[i]=rows[i];
  }
  const pull=clamp((Math.max(y,dragging?targetY:y)-planetY(height))/(height*.18),0,1);
  const gap=footerY-textY-greetingFoot;
  const clearance=height<=650?clamp((gap-3)/11,0,1):clamp((gap-12)/28,0,1);
  const socialOpacity=socialAlpha*(1-pull)*clearance;
  social.style.opacity=String(socialOpacity);social.inert=!active||socialOpacity<.05;social.style.pointerEvents=active&&socialOpacity>.2?'auto':'none';
  if(registration){
    const a=registrationAlpha*(1-pull)*clearance;
    registration.style.opacity=String(a);registration.inert=!active||a<.05;
    registration.style.pointerEvents=active&&a>.2?'auto':'none';
  }
  const objectUI=planets.objectUI;
  const label=captionSequence.update(active?objectUI.name:'',performance.now(),reduced);
  if(caption.textContent!==label.text)caption.textContent=label.text;
  if(likeButton.getAttribute('aria-busy')!==String(objectUI.busy))likeButton.setAttribute('aria-busy',String(objectUI.busy));
  caption.style.opacity=String(active?opacity*(1-pull)*label.opacity:0);
  swipe.style.opacity=String(toTree||fromTree?0:clamp((y+radius-(height-200/2.75-30))/30,0,1)*.8);
  return pose;
}
start.addEventListener('click',()=>{if(!blueprint.active)setActive(true);});
// Pointer taps are handled at release because pointer capture retargets click.
orb.addEventListener('click',e=>{if(e.detail===0&&!blueprint.active)setActive(!active);});
$('#back').addEventListener('click',()=>active?setActive(false):replay());
document.querySelectorAll<HTMLButtonElement>('[data-reveal]').forEach(button=>button.addEventListener('click',()=>{
  const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));button.querySelector<HTMLElement>('.reveal-content')!.dataset.state=open?'open':'closed';
  if(button.dataset.reveal==='name'){nameUnlocked=open;if(open)nameCycle.reset(performance.now());if(!open)resetName();}
  if(button.dataset.reveal==='word'){wordUnlocked=open;wordStarted=performance.now();flipIndex=0;setWord(words[0]);}
}));
$('#theme-toggle').addEventListener('click',()=>{toggleTheme();});
function syncObject(){lastObjectName=planets.objectName;if(active)orb.setAttribute('aria-label',`${lastObjectName}. Click to return to the transparent ring`);status.textContent=lastObjectName;}
likeButton.addEventListener('click',()=>{likeButton.setAttribute('aria-busy','true');planets.nextFootball(reduced);syncObject();});
$('#celebrate').addEventListener('click',()=>planets.celebrate(0,reduced));
for(const event of ['contextmenu','selectstart','dragstart','copy'])document.addEventListener(event,e=>e.preventDefault());
// End ownership without turning a cancelled drag into a scene tap. Clear
// it before releasing capture: the resulting loss event is not a new input.
function cancelSceneGesture(){
  clearHold();cancelTap();lastTapAt=lastTouchEnd=0;
  const id=pointer;
  pointer=null;dragging=moved=held=pressedOrb=false;pressedParticle=null;
  if(id===null)return;
  if(app.hasPointerCapture(id))app.releasePointerCapture(id);
  targetX=width/2;targetY=homeVisible()?planetY(height):height;
  vx=vy=0;
  if(reduced){x=targetX;y=targetY;}
}
let touchSequence=false;
app.addEventListener('pointerdown',e=>{
  touchSequence=e.pointerType==='touch';
  if(!e.isPrimary){cancelSceneGesture();return;}
  if(blueprint.active||e.button!==0||pointer!==null)return;
  const el=e.target as HTMLElement;cancelTap();
  if(el.closest('a,button')&&el!==orb&&el!==start){lastTapAt=0;return;}
  // Reserve edge-origin background touches for browser navigation. An orb grab
  // can start near an edge, and an existing drag can cross either edge.
  if(e.pointerType==='touch'&&(e.clientX<20||e.clientX>width-20)&&el!==orb){lastTapAt=0;return;}
  pressedParticle=active?planets.hitParticle(e.clientX,e.clientY):null;
  pressedOrb=(el===orb||el===start)&&pressedParticle===null;held=false;pointer=e.pointerId;dragging=true;moved=false;downX=e.clientX;downY=e.clientY;fromX=x;fromY=y;app.setPointerCapture(pointer);
  if(pressedOrb&&active)holdTimer=setTimeout(()=>{if(!moved&&dragging){held=true;toggleOrbit();}},550);
});
app.addEventListener('pointermove',e=>{
  tiltX=clamp((e.clientX-width/2)/(width/2),-1,1)*.3;tiltY=clamp((e.clientY-height/2)/(height/2),-1,1)*.2;
  if(!dragging||pointer!==e.pointerId)return;
  const dx=e.clientX-downX,dy=e.clientY-downY;if(Math.hypot(dx,dy)>6){moved=true;clearHold();cancelTap();lastTapAt=0;}
  targetY=clamp(fromY+dy,0,height);targetX=clamp(fromX+dx,0,width);
  if(reduced){x=targetX;y=targetY;}
});
function endDrag(e:PointerEvent){
  if(pointer!==e.pointerId)return;
  if(e.type==='pointercancel'){cancelSceneGesture();return;}
  clearHold();
  dragging=false;pointer=null;if(app.hasPointerCapture(e.pointerId))app.releasePointerCapture(e.pointerId);
  if(moved)setActive(targetY<(planetY(height)+height)/2);
  else{
    if(!held)sceneTap(e);
    targetY=active?planetY(height):height;targetX=width/2;
    // Tiny movement during a hold still changed x/y. With no release
    // spring in reduced motion, put the body back on its actual anchor.
    if(reduced){x=targetX;y=targetY;vx=vy=0;}
  }
}
orb.addEventListener('contextmenu',e=>e.preventDefault());
app.addEventListener('dblclick',e=>{
  e.preventDefault();const el=e.target as HTMLElement;
  // Touch pairs are already resolved on pointerup. A browser can synthesize
  // a dblclick across Start and the newly revealed orb, cancelling its return.
  // Track the pointer too for browsers without sourceCapabilities.
  const source=(e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities;
  if(source?.firesTouchEvents??touchSequence)return;
  if(active&&e instanceof MouseEvent&&(!el.closest('a,button')||el===orb))doubleSceneTap(e.clientX,e.clientY);
});
document.addEventListener('touchend',e=>{
  // Two quick native button/link activations are not a double zoom.
  if(aurora.open||(e.target instanceof Element&&e.target.closest('button,a'))){lastTouchEnd=0;return;}
  const now=performance.now();
  if(e.cancelable&&e.touches.length===0&&lastTouchEnd&&now-lastTouchEnd<300)e.preventDefault();
  lastTouchEnd=now;
},{passive:false});
for(const event of ['gesturestart','gesturechange','gestureend'])document.addEventListener(event,e=>e.preventDefault(),{passive:false});
document.addEventListener('touchstart',e=>{
  if(e.touches.length>1){if(e.cancelable)e.preventDefault();cancelSceneGesture();}
},{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
window.addEventListener('blur',cancelSceneGesture);
window.addEventListener('pagehide',cancelSceneGesture);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelSceneGesture();});
window.addEventListener('pageshow',()=>{pointer=null;dragging=false;x=targetX=width/2;y=targetY=homeVisible()?planetY(height):height;vx=vy=0;});
app.addEventListener('pointerup',endDrag);app.addEventListener('pointercancel',endDrag);
app.addEventListener('lostpointercapture',e=>{if(e.pointerId===pointer)cancelSceneGesture();});
app.addEventListener('wheel',e=>{if(blueprint.active)return;e.preventDefault();if(Math.abs(e.deltaY)>12)setActive(e.deltaY>0);},{passive:false});
window.addEventListener('keydown',e=>{
  if(aurora.open||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key.toLowerCase()==='o'&&active&&!blueprint.active){
    e.preventDefault();if(!e.repeat)toggleOrbit();return;
  }
  if(e.key==='Escape'){if(blueprint.active)blueprint.finish();else setActive(false);return;}
  if(blueprint.active||document.activeElement?.matches('button,a'))return;
  if(['ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();setActive(true);}
  if(e.key==='ArrowDown'){e.preventDefault();setActive(false);}
});
window.addEventListener('deviceorientation',e=>{if(e.gamma!==null)tiltX=clamp(e.gamma/35,-1,1);if(e.beta!==null)tiltY=clamp((e.beta-45)/45,-1,1);});
const textObserver=new ResizeObserver(measureText);
textObserver.observe(greeting);textObserver.observe(social);
window.addEventListener('resize',resize);
// Safari's dynamic viewport may settle after the window resize event.
new ResizeObserver(()=>{if(app.clientWidth!==width||app.clientHeight!==height)resize();}).observe(app);
media.addEventListener('change',()=>{reduced=media.matches;if(reduced){blueprint.finish();if(!toTree)setActive(active);}});

// Keep the blueprint, scene initialization and first greeting out of the
// speculation budget. Nothing in the foreground waits for the tree.
let coversReady=false;
void floatingCoversReady.then(()=>{coversReady=true;},()=>{});
const warmTree=treePrefetch(()=>coversReady&&homeVisible()&&entryAge>=1&&!reduced&&!app.inert&&
  !blueprint.active&&!fromTree&&!dragging&&!planets.objectUI.busy);

// Keep the two renderers off the GPU while the tree is on screen.
let sceneFrame=0,dusk=0;
const aurora=bindAurora(restoring=>(active||restoring)&&!dragging&&!blueprint.active,open=>{
  clearHold();cancelTap();lastTapAt=0;
  // Browser Forward can revisit the tree after Escape returned to rest.
  // Preserve that state rather than selecting a different planet on exit.
  if(open)warmTree.visited();
  toTree=open;fromTree=!open&&active;
  // Loading accepts a tap as soon as the glass touches the bottom edge,
  // just before the outgoing globe fully fades. Fold from this exact pose
  // on that early reversal, not during an ordinary descent or browser Back
  // above the horizon.
  if(fromTree&&domeStart===undefined&&!reduced){
    const {progress,radius}=scenePose();
    if(y+radius>=height)domeStart=progress;
  }
  targetX=width/2;targetY=homeVisible()?planetY(height):height;
  if(open)document.documentElement.dataset.aurora='true';
  else delete document.documentElement.dataset.aurora;
  if(reduced){x=targetX;y=targetY;textY=homeVisible()?textTarget():height;vx=vy=textV=0;}
  if(!sceneFrame){last=performance.now();sceneFrame=requestAnimationFrame(tick);}
  syncTheme();
});

function tick(now:number){
  const dt=clamp((now-last)/1000,0,.064);last=now;elapsed+=dt;
  if(homeVisible())entryAge+=dt;
  const socialTarget=homeVisible()&&(reduced||entryAge>.85)&&social.dataset.regionReady==='true'?1:0;
  socialAge=socialTarget?socialAge+dt:0;
  const settle=1-Math.exp(-dt*1.8);
  socialAlpha=reduced?socialTarget:socialAlpha+(socialTarget-socialAlpha)*settle;
  const registrationTarget=socialTarget&&(reduced||socialAge>.45)?1:0;
  registrationAlpha=reduced?registrationTarget:registrationAlpha+(registrationTarget-registrationAlpha)*settle;
  if(!reduced){
    // Substeps keep the original stiff spring stable across refresh rates.
    // The short tree excursion keeps the globe's release curve, without
    // waiting nearly a second for the final few pixels on a cold visit.
    const travelDt=toTree?dt*1.45:dt;
    const steps=Math.max(1,Math.ceil(travelDt/.008)),step=travelDt/steps;
    for(let i=0;i<steps;i++){
      // A held orb follows the finger more closely. Keep the original release spring.
      const stiffness=dragging?1200:550,damping=dragging?90:140,mass=dragging?3:9;
      vx+=((targetX-x)*stiffness-vx*damping)/mass*step;vy+=((targetY-y)*stiffness-vy*damping)/mass*step;x+=vx*step;y+=vy*step;
      const ty=dragging?clamp(targetY,textTarget(),height):homeVisible()?textTarget():height;
      textV+=((ty-textY)*900-textV*120)/4*step;textY+=textV*step;
    }
  }
  const docked=toTree&&(reduced||Math.abs(height-y)<Math.max(.5,height*.004));
  if(docked){x=width/2;y=textY=height;vx=vy=textV=0;}
  const follow=1-Math.pow(.92,dt*60);
  smoothTiltX+=(tiltX-smoothTiltX)*follow;smoothTiltY+=(tiltY-smoothTiltY)*follow;
  if(homeVisible()&&!blueprint.active&&nameUnlocked){
    const namePhase=nameCycle.read(now,reduced),profile=namePhase.step%2===1;
    const wasProfile=nameLine.classList.contains('profile');
    const transferToProfile=profile&&!wasProfile&&$('.english-name button').matches(':focus-visible');
    const transferToEnglish=!profile&&wasProfile&&$('#theme-toggle').matches(':focus-visible');
    if(profile!==wasProfile){
      nameLine.classList.toggle('profile',profile);englishName.inert=profile;
      profileName.setAttribute('aria-hidden',String(!profile));profileName.inert=!profile;
    }
    englishName.style.opacity=String(profile?0:namePhase.opacity);
    profileName.style.opacity=String(profile?namePhase.opacity:0);
    if(transferToProfile)$('#theme-toggle').focus({preventScroll:true});
    if(transferToEnglish)$('[data-reveal=name]').focus({preventScroll:true});
  }
  if(homeVisible()&&!blueprint.active&&wordUnlocked){
    const phase=revealCycle(now-wordStarted,reduced),index=phase.step%words.length;
    if(index!==flipIndex){flipIndex=index;setWord(words[index]);}
    flipWord.style.opacity=String(phase.opacity);
  }

  const {progress,radius,mix}=updateDOM(), day=document.documentElement.dataset.theme==='day';
  const incoming=hasEntered?(planetIndex+1)%planetNames.length:2;
  const waiting=!active&&(dragging||queuedEntry)&&!planets.canSelect(incoming);
  const planetMix=planets.available&&!waiting?mix:0;
  // Select while fully transparent, before a tap or drag can reveal any pixels.
  if(!active&&!toTree&&planetMix===0){
    planets.select(incoming);
    if(queuedEntry&&planets.canSelect(incoming))setActive(true);
  }
  // In daylight, descend through the existing star shader into the
  // same black night as the child. A quick reversal retraces this curve.
  // Night visitors stay at zero throughout, including while waiting.
  dusk=reduced||docked?(toTree?1:0):clamp(dusk+(toTree?dt:-dt)/.32,0,1);
  const daylight=day?1-dusk*dusk*(3-2*dusk):0;
  // Latch at each end so an interrupted drag retraces its curve instead
  // of switching radii mid-frame. Descents still use the original prism.
  if(mix===0)domeStart=0;
  else if(progress>.995)domeStart=undefined;
  const rise=domeStart!==undefined&&planetMix>0&&!reduced&&scene.renderer==='webgl'
    ?domeReveal(progress,radius,modelScale,domeStart):null;
  scene.render({x,y,radius:rise?.glassRadius??radius,active:homeVisible()&&!blueprint.active,time:elapsed,dt,reduced,tiltX:smoothTiltX,tiltY:smoothTiltY,day:daylight,planetMix,orbit:orbit&&homeVisible(),threeParticles:planets.available});
  planets.render(x,y,radius,rise?.surfaceMix??planetMix,dt,reduced,day,scene.orbitBlend,scene.particleFrames);
  if(lastObjectName!==planets.objectName)syncObject();
  warmTree.schedule();
  if(docked){sceneFrame=0;aurora.dock();}
  else sceneFrame=requestAnimationFrame(tick);
}
// rAF is suspended by the browser in background tabs; reset timestamps on return.
document.addEventListener('visibilitychange',()=>{last=performance.now();});
resize();
await planets.ready;
if(!document.querySelector<HTMLElement>('#site-fallback')!.hidden)throw new Error('Scene initialization exceeded the loading window');
const avatar=$<HTMLImageElement>('#theme-toggle img');
avatar.src=avatar.dataset.src!;
loadFloatingCovers();
resize();
blueprint.markReady();
window.dispatchEvent(new Event('wabi:scene-ready'));
if(reduced){app.dataset.state='rest';$('#blueprint').hidden=true;app.inert=false;}
last=performance.now();sceneFrame=requestAnimationFrame(tick);startCoverUpdates();
// Read-only diagnostics used by the browser smoke check.
Object.defineProperty(window,'wabi',{value:{get state(){return app.dataset.state},get orbit(){return orbit},get renderer(){return scene.renderer},get earth(){return planets.diagnostics},get planet(){return planets.diagnostics},get theme(){return document.documentElement.dataset.theme},get position(){return {x,y,radius:scenePose().radius}}},writable:false});
