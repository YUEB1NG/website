import * as THREE from 'three';
import { floatingCoversReady, onFloatingCovers, coverDiagnostics, COVER_SLOTS, onPreparedCover, setCoverMotionBusy } from './assets';
import type { ParticleFrame } from './scene';
import { makeMatchBall, editions } from './matchballs';
import { preparePrint } from './modern';
import { makeWorld, maps, bodies as planetNames, type World } from './world-model';
import { limb } from './world-light';
import { createMotionPicker } from './particle-motions';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { firstBurst, loadStickers, pickStickerCategory, stickerCount, type StickerPools } from './stickers';
import { portraitOrbit, PORTRAIT_LAYER } from './portrait-orbit';
import { FootballTransition, createFootballParticles, prepareDissolve, prepareSolidSurface } from './football-transition';

export {planetNames};
const footballPlayOrder=editions.map((_,i)=>i);
type Mode='planet'|'football';
type Burst={sprite:THREE.Sprite;origin:THREE.Vector3;offset:THREE.Vector3;size:THREE.Vector3;age:number;life:number;spin:number;lift:number};
// Keep the original tap target, gesture spring, portrait orbit and glass prism.
// Scale only the shared 3D parent (worlds, match balls and their morph) and halo.
export const modelScale=.9;
const smooth=(x:number)=>x*x*(3-2*x);

export class Planets {
  private renderer?:THREE.WebGLRenderer;
  private scene=new THREE.Scene();
  private camera=new THREE.OrthographicCamera(-2.25,2.25,2.25,-2.25,.1,30);
  private group=new THREE.Group();
  private glow=limb();
  private worlds=new Map<number,World>();
  private focus?:World;
  private clock=0;
  // First visits open on the featured landscape. Later visits resume where
  // that particular body was left rather than advancing all ten off screen.
  private worldTimes=new Float64Array(planetNames.length);
  private daylight=0;
  private orbitSprites:THREE.Sprite[]=[];
  private naturalMaps:THREE.Texture[]=[];
  // Keep the sprite programs resident before any cover downloads complete.
  private coverWarmMaterial=new THREE.SpriteMaterial({map:(()=>{const t=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;})(),transparent:true,depthTest:true,depthWrite:false,alphaTest:.04,toneMapped:false});
  private coverTextures=new Map<HTMLImageElement,THREE.Texture>();
  private coverUploads=0;
  private coverUploadsDuringMorph=0;
  private pendingCovers=new Map<number,THREE.Texture>();
  private coverSwapAges:number[]=Array(COVER_SLOTS).fill(1);
  private stickersStarted=false;
  private starter:THREE.Texture[]=[];
  private charmMaps:StickerPools={planet:[],stranger:[],football:[]};
  private ambient=new THREE.HemisphereLight(0xd0e2ff,0x584566,1.0);
  private light=new THREE.DirectionalLight(0xffdfb5,2.6);
  private index=2;
  private warmedPlanets=new Set<number>();
  private rotation=0;
  private orbitAngle=.55;
  private lost=false;
  private width=0;
  private height=0;
  private resizePending=false;
  private mode:Mode='planet';
  private keepsake?:THREE.Group;
  private footballIndex=footballPlayOrder[0];
  private footballCursor=-1;
  private pickMotion=createMotionPicker();
  private lastMotion='';
  private footballTransition?:FootballTransition;
  private footballPoints=createFootballParticles();
  private footballCache=new Map<number,THREE.Group>();
  private footballWarming=new Map<number,Promise<THREE.Group>>();
  private particlesWarmed=false;
  private quietUntil=0;
  private warmTimer:ReturnType<typeof setTimeout>|undefined;
  private retired=new Set<THREE.Group>();
  private releaseTimer?:number;
  private maintenance={builds:0,disposals:0,workDuringTransition:0};
  private pendingFootball=false;
  private footballRequest=0;
  private lastFootballClickMs=0;
  private targetFootballIndex=0;
  private queuedFootball=false;
  private surfaceMix=0;
  private bursts:Burst[]=[];
  private lastBurst: {count:number;categories:string[];distances:number[]}|null=null;
  private orbitMix=0;
  private raycaster=new THREE.Raycaster();
  private orbitalPosition=new THREE.Vector3();
  private readonly orbitSlot=portraitOrbit(0);
  private staticSurface?:THREE.Group;
  private studioMap?:THREE.WebGLRenderTarget;
  readonly canvas=document.createElement('canvas');
  readonly ready:Promise<unknown>;

  constructor(){
    this.canvas.style.opacity='0';this.canvas.id='planet-scene';this.canvas.setAttribute('aria-hidden','true');
    document.querySelector('#scene')!.after(this.canvas);
    this.camera.layers.enable(PORTRAIT_LAYER);this.raycaster.layers.enable(PORTRAIT_LAYER);
    this.camera.position.z=10;
    this.light.position.set(-4.3,2.36,2.85);
    const rim=new THREE.DirectionalLight(0x72b7ff,3.1);rim.position.set(2.3,.52,-3.73);
    const bounce=new THREE.DirectionalLight(0xff9544,2.16);bounce.position.set(-4,-.38,-2.1);
    this.group.scale.setScalar(modelScale);
    this.glow.scale.setScalar(modelScale);
    this.scene.add(this.group,this.glow,this.ambient,this.light,rim,bounce);
    this.glow.visible=false;
    const context=this.canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if(context){
      try{
        this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,context,alpha:true,antialias:true,powerPreference:'low-power'});
        this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
        this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
        this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
      }catch{this.renderer=undefined;}
    }
    this.canvas.hidden=!this.renderer;
    this.prepareEnvironment();
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.lost=true;this.canvas.hidden=true;this.staticSurface=undefined;
    });
    this.canvas.addEventListener('webglcontextrestored',()=>{
      // Unlike image maps, a GPU-generated reflection has no CPU-side pixels to re-upload.
      this.prepareEnvironment();
      this.lost=false;this.canvas.hidden=!this.renderer;
    });
    this.ready=this.prepareModels();
    void floatingCoversReady.then(({images})=>images.forEach((image,i)=>{
        const texture=this.coverTexture(image);this.naturalMaps[i]=texture;
        const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,alphaTest:.04,toneMapped:false}));sprite.layers.set(PORTRAIT_LAYER);sprite.renderOrder=2;sprite.userData.particle=i;sprite.visible=false;this.scene.add(sprite);this.orbitSprites[i]=sprite;
      })).catch(()=>{});
    if(this.renderer)void firstBurst().then(textures=>{this.starter=textures;}).catch(()=>{});

    onPreparedCover(image=>{this.coverTexture(image);});
    onFloatingCovers(({images,birth})=>{
      images.forEach((image,i)=>{
        if(this.naturalMaps[i]?.image===image||this.pendingCovers.get(i)?.image===image)return;
        const texture=this.coverTexture(image);
        if(birth===i){this.naturalMaps[i]=texture;this.orbitSprites[i].material.map=texture;this.pendingCovers.delete(i);this.coverSwapAges[i]=1;}
        else{this.pendingCovers.set(i,texture);this.coverSwapAges[i]=0;}
      });
    });
  }
  private prepareEnvironment(){
    if(!this.renderer)return;
    const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(this.renderer);
    try{
      const map=pmrem.fromScene(room,.05);
      this.studioMap?.dispose();
      this.studioMap=map;this.scene.environment=map.texture;
      this.scene.environmentIntensity=.19;
    }finally{room.dispose();pmrem.dispose();}
  }
  private coverTexture(image:HTMLImageElement){
    const hit=this.coverTextures.get(image);if(hit){this.coverTextures.delete(image);this.coverTextures.set(image,hit);return hit;}
    const texture=new THREE.Texture(image);texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
    this.renderer?.initTexture(texture);this.coverUploads++;if(this.footballTransition)this.coverUploadsDuringMorph++;
    this.coverTextures.set(image,texture);
    if(this.coverTextures.size>160){const protectedMaps=new Set([...this.naturalMaps,...this.pendingCovers.values()]);for(const [key,t] of this.coverTextures){if(this.coverTextures.size<=160)break;if(!protectedMaps.has(t)){this.coverTextures.delete(key);t.dispose();}}}
    return texture;
  }
  private async prepareModels(){
    if(!this.renderer)return;
    const loader=new THREE.TextureLoader();
    const texture=(file:string)=>new Promise<THREE.Texture>((resolve,reject)=>{
      // A connection that never finishes must not hold the entire scene hostage.
      let expired=false;
      const timeout=setTimeout(()=>{expired=true;reject(new Error('Texture timeout'));},file.startsWith('earth')?12000:6000);
      loader.load(`/planets/${file}`,map=>{
        clearTimeout(timeout);
        if(expired)map.dispose();else resolve(map);
      },undefined,error=>{clearTimeout(timeout);reject(error);});
    });
    const load=async(name:string,color=true)=>{
      let t:THREE.Texture;
      // Keep the four original Earth layers. On the other nine worlds the
      // projected diameter is small enough for a 1024 px equirectangular map.
      const jpeg=`${name}.jpg`;
      const file=name.startsWith('earth')?jpeg:`${name}.webp`;
      try{
        t=await texture(file).catch(error=>{
          if(file===jpeg)throw error;
          return texture(jpeg);
        });
        t.name=(t.image as HTMLImageElement).src.split('/').pop()||file;
      }catch{
        // A failed optional map must not block entry.
        const rgb=name==='earth-normal'?[128,128,255]:color?[93,117,159]:[0,0,0];
        t=new THREE.DataTexture(new Uint8Array([...rgb,255]),1,1);t.needsUpdate=true;
      }
      if(color)t.colorSpace=THREE.SRGBColorSpace;
      t.wrapS=THREE.RepeatWrapping;
      this.renderer?.initTexture(t);
      return t;
    };
    // Only Earth is on the critical path. The browser can start fetching
    // these four maps from the document while the renderer is still loading.
    const [water,night,normal,surface]=await Promise.all([
      load('earth-specular',false),load('earth_nightmap'),load('earth-normal',false),load(maps[2])
    ]);
    const shell=new THREE.SphereGeometry(1,192,112);
    const build=(index:number,map:THREE.Texture)=>{
      const world=makeWorld(index,{surface:map,water,night,normal},shell);
      prepareSolidSurface(world.ground,map);
      return world;
    };
    this.worlds.set(2,build(2,surface));
    this.select(2);
    await this.warmPlanet();
    // Stage the next destinations in travel order. A separate compile target
    // leaves the displayed object, caption and running morph untouched.
    const renderer=this.renderer;
    const stage=async(index:number)=>{
      const texture=await load(maps[index]);
      await this.waitForIdle();
      const world=build(index,texture);
      await renderer.compileAsync(world.root,this.camera,this.scene).catch(()=>undefined);
      this.worlds.set(index,world);
      this.warmedPlanets.add(index);
    };
    const queue=maps.map((_,n)=>(n+3)%maps.length).slice(0,-1);
    const preload=async()=>{while(queue.length)await stage(queue.shift()!);};
    void Promise.all([preload(),preload()]).catch(()=>window.dispatchEvent(new Event('wabi:load-failed')));
    void this.warmFootball(0).then(()=>{
      if(this.footballCursor<0&&!this.footballTransition&&!this.pendingFootball)
        return this.warmFootball(1);
    }).catch(()=>undefined);
  }
  private disposeObject(object:THREE.Group){
    this.maintenance.disposals++;
    if(this.footballTransition)this.maintenance.workDuringTransition++;
    const disposed=new Set<unknown>();
    object.traverse(o=>{
      if(!(o instanceof THREE.Mesh||o instanceof THREE.Points))return;
      if(!disposed.has(o.geometry)){o.geometry.dispose();disposed.add(o.geometry);}
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(disposed.has(m))continue;
        disposed.add(m);
        for(const texture of Object.values(m)){
          if(!(texture instanceof THREE.Texture)||disposed.has(texture))continue;
          texture.dispose();
          // Each finished ball owns its two painting canvases. Release those
          // backing stores immediately on mobile without touching shared maps.
          if(texture instanceof THREE.CanvasTexture&&texture.image instanceof HTMLCanvasElement){
            texture.image.width=1;
          }
          disposed.add(texture);
        }
        m.dispose();
      }
    });
    object.removeFromParent();
  }
  private trimRetired(keep:number){
    if(this.footballTransition)return;
    while(this.retired.size>keep){
      const oldest=this.retired.values().next().value!;
      this.retired.delete(oldest);
      this.disposeObject(oldest);
    }
  }
  private retire(object:THREE.Group){
    object.removeFromParent();
    this.retired.add(object);
    this.quietUntil=Math.max(this.quietUntil,performance.now()+1000);
    // A single timer must not keep references to every old model. A quick
    // sequence can last a minute without ever reaching the one-second idle gap.
    if(this.releaseTimer!==undefined)return;
    const drain=()=>{
      this.releaseTimer=undefined;
      if(!this.retired.size)return;
      if(!this.footballTransition){
        const busy=this.pendingFootball||performance.now()<this.quietUntil;
        this.trimRetired(busy?1:0);
      }
      if(this.retired.size)this.releaseTimer=window.setTimeout(drain,200);
    };
    this.releaseTimer=window.setTimeout(drain,1100);
  }
  private clearKeepsake(){if(this.keepsake)this.retire(this.keepsake);this.keepsake=undefined;}
  cancelFootball(){
    this.footballRequest++;this.pendingFootball=false;this.queuedFootball=false;
    if(!this.footballTransition)return;
    const target=this.footballTransition.target;this.footballTransition.dispose();this.footballTransition=undefined;this.retire(target);
  }
  private setMode(mode:Mode,prepared?:THREE.Group){
    this.cancelFootball();
    this.clearKeepsake();
    this.mode=mode;
    if(this.focus)this.focus.root.visible=mode==='planet';
    if(mode==='football'){
      const target=prepared??makeMatchBall(this.footballIndex);
      prepareDissolve(target);
      prepareSolidSurface(target);
      this.keepsake=target;
      this.group.add(target);
    }
  }
  needsHandoff(index:number){return this.index!==index&&this.surfaceMix>.0001;}
  canSelect(index:number){return !this.available||this.worlds.has(index);}
  select(index:number){
    const world=this.worlds.get(index);
    if(!world||this.focus===world&&this.mode==='planet')return;
    this.setMode('planet');
    this.focus?.root.removeFromParent();
    this.index=index;
    this.focus=world;
    world.root.visible=true;
    this.group.add(world.root);
    this.glow.material.uniforms.hue.value.copy(world.aura);
    world.update(this.worldTimes[index],this.daylight,this.orbitMix);
  }
  private async warmPlanet(){
    const renderer=this.renderer;if(!renderer)return;
    const camera=new THREE.OrthographicCamera(-2.6,2.6,2.6,-2.6,.1,30);camera.position.z=10;
    // During start-up this canvas is transparent and still at its small
    // initial size. Warm the actual screen passes at that small size.
    this.glow.visible=true;
    await renderer.compileAsync(this.scene,camera);
    renderer.render(this.scene,camera);
    this.warmedPlanets.add(this.index);
  }
  private waitForIdle(){
    return new Promise<void>(resolve=>{
      // An idle callback alone can still run in the middle of the closing morph.
      const attempt=()=>{
        if(this.footballTransition||(performance.now()<this.quietUntil&&!this.pendingFootball)){setTimeout(attempt,100);return;}
        if('requestIdleCallback' in window)window.requestIdleCallback(()=>{
          if(this.footballTransition||(performance.now()<this.quietUntil&&!this.pendingFootball)){setTimeout(attempt,100);return;}resolve();
        },{timeout:500});else setTimeout(()=>{if(this.footballTransition)attempt();else resolve();},16);
      };attempt();
    });
  }
  private async warmFootball(index:number):Promise<THREE.Group>{
    const cached=this.footballCache.get(index);if(cached)return cached;
    const pending=this.footballWarming.get(index);if(pending)return pending;
    const task=(async()=>{
      await preparePrint(editions[index].year);
      await this.waitForIdle();
      this.trimRetired(1);
      this.maintenance.builds++;
      if(this.footballTransition)this.maintenance.workDuringTransition++;
      const target=makeMatchBall(index);
      prepareDissolve(target);
      await this.waitForIdle();prepareSolidSurface(target);
      if(this.renderer){
        const warmScene=new THREE.Scene();warmScene.environment=this.scene.environment;warmScene.environmentIntensity=this.scene.environmentIntensity;
        this.scene.children.filter(o=>o instanceof THREE.Light).forEach(o=>warmScene.add(o.clone()));warmScene.add(target);
        const warmParticles=!this.particlesWarmed;
        if(warmParticles){
          warmScene.add(this.footballPoints);
          const cover=new THREE.Sprite(this.coverWarmMaterial);cover.layers.set(PORTRAIT_LAYER);warmScene.add(cover);
          // Keep the sprite warm-up for the first morph.
          // Avatars enter the glass capture during the first morph too.
          // Warm their linear-color sprite shader and upload every portrait texture.
          this.orbitSprites.forEach(sprite=>{const copy=sprite.clone();copy.visible=true;warmScene.add(copy);});
        }
        const camera=new THREE.OrthographicCamera(-2.6,2.6,2.6,-2.6,.1,30);camera.position.z=10;camera.layers.enable(PORTRAIT_LAYER);
        const renderer=this.renderer,previous=renderer.getRenderTarget();
        // When the glass capture path is in use:
        // Compile both the screen and the half-float glass capture variants.
        // Point clouds use the screen program only, so no capture buffer is needed.
        await renderer.compileAsync(warmScene,camera);
        await this.waitForIdle();
        // Issue actual screen draw calls as well, without altering any screen pixels.
        // This uploads buffers / VAOs before the first user-triggered particle frame.
        const states=new Map<THREE.Material,{colorWrite:boolean;depthWrite:boolean}>();
        warmScene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points||o instanceof THREE.Sprite){
          for(const m of Array.isArray(o.material)?o.material:[o.material])if(!states.has(m)){
            states.set(m,{colorWrite:m.colorWrite,depthWrite:m.depthWrite});m.colorWrite=false;m.depthWrite=false;
          }
        }});
        const autoClear=renderer.autoClear;renderer.autoClear=false;
        try{renderer.setRenderTarget(null);renderer.render(warmScene,camera);this.staticSurface=undefined;}
        finally{states.forEach((state,m)=>Object.assign(m,state));renderer.autoClear=autoClear;renderer.setRenderTarget(previous);}
        target.removeFromParent();if(warmParticles){this.footballPoints.removeFromParent();this.particlesWarmed=true;}
      }
      this.footballCache.set(index,target);this.footballWarming.delete(index);
      while(this.footballCache.size>3){const oldest=this.footballCache.keys().next().value!;this.retire(this.footballCache.get(oldest)!);this.footballCache.delete(oldest);}
      return target;
    })().catch((error:unknown)=>{this.footballWarming.delete(index);throw error;});
    this.footballWarming.set(index,task);return task;
  }
  private warmAhead(){
    clearTimeout(this.warmTimer);this.quietUntil=Math.max(this.quietUntil,performance.now()+1000);
    this.warmTimer=setTimeout(()=>{
      const next=footballPlayOrder[(this.footballCursor+1)%footballPlayOrder.length],after=footballPlayOrder[(this.footballCursor+2)%footballPlayOrder.length];
      void this.warmFootball(next).then(()=>this.warmFootball(after)).catch(()=>undefined);
    },1050);
  }
  nextFootball(reduced=false){
    const started=performance.now();clearTimeout(this.warmTimer);setCoverMotionBusy(true);
    if(this.footballTransition||this.pendingFootball){this.queuedFootball=true;return;}
    const index=footballPlayOrder[(this.footballCursor+1)%footballPlayOrder.length];
    if(!this.available)return;
    const request=++this.footballRequest;
    const begin=(target:THREE.Group)=>{
      if(request!==this.footballRequest)return;
      this.pendingFootball=false;this.footballCache.delete(index);this.targetFootballIndex=index;
      const motion=this.pickMotion();this.lastMotion=motion;
      if(reduced){
        const queued=this.queuedFootball;
        this.footballIndex=index;this.footballCursor=footballPlayOrder.indexOf(index);
        this.setMode('football',target);this.warmAhead();
        if(queued)this.nextFootball(true);
        return;
      }
      this.footballTransition=new FootballTransition(this.group,target,this.footballPoints,this.keepsake??this.focus!.ground,motion);
    };
    const target=this.footballCache.get(index);
    if(target)begin(target);
    else {
      this.pendingFootball=true;
      void this.warmFootball(index).then(begin).catch(()=>{
        if(request!==this.footballRequest)return;
        this.pendingFootball=false;this.queuedFootball=false;
        const hint=document.getElementById('status');
        if(hint)hint.textContent='Match ball artwork unavailable. Tap like to retry.';
      });
    }
    this.lastFootballClickMs=performance.now()-started;
  }
  hitParticle(x:number,y:number){
    if(!this.available)return null;const rect=this.canvas.getBoundingClientRect();this.raycaster.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),this.camera);
    const objects:THREE.Object3D[]=[...this.orbitSprites.filter(s=>s.visible),...this.group.children.filter(s=>s.visible)];const hit=this.raycaster.intersectObjects(objects,true).find(h=>h.object.visible);
    return hit?.object instanceof THREE.Sprite&&typeof hit.object.userData.particle==='number'?hit.object.userData.particle as number:null;
  }
  private requestStickers(){
    if(this.stickersStarted)return;
    this.stickersStarted=true;
    void loadStickers(this.charmMaps);
  }
  celebrateAt(x:number,y:number,reduced:boolean){
    const r=this.canvas.getBoundingClientRect();
    const at=new THREE.Vector3(this.camera.left+(x-r.left)/r.width*(this.camera.right-this.camera.left),this.camera.top-(y-r.top)/r.height*(this.camera.top-this.camera.bottom),3);
    this.celebrate(-1,reduced,at);
  }
  celebrate(index:number,reduced:boolean,at?:THREE.Vector3){
    if(!this.available)return;
    this.requestStickers();
    const origin=this.orbitSprites[index];
    const loaded=Object.values(this.charmMaps).flat();
    if(!loaded.length&&!this.starter.length)return;
    if(origin)origin.userData.pop=1;
    // Stickers are screen-space keepsakes. Growing the model must not also
    // triple the size of a burst or force every flight into a vertical line.
    const unit=Math.min(55,Math.min(this.width,this.height)*.14)*(this.camera.right-this.camera.left)/this.width;
    const count=stickerCount(),categories:string[]=[],distances:number[]=[],endpoints:THREE.Vector3[]=[];
    while(this.bursts.length+count>40)this.removeBurst(this.bursts[0]);
    const used=new Set<THREE.Texture>(),mode=this.footballTransition?.diagnostics.targetVisible?'football':this.mode;
    for(let i=0;i<count;i++){
      const category=pickStickerCategory(mode),pool=this.charmMaps[category].filter(t=>!used.has(t));
      // A missing sheet must never suppress the two healthy pools. The
      // inlined preview also covers a slow connection or complete outage.
      const choices=pool.length?pool:(loaded.length?loaded:this.starter).filter(t=>!used.has(t));
      const map=choices[Math.floor(Math.random()*choices.length)];
      used.add(map);categories.push(map.userData.category);
      const material=new THREE.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,rotation:(Math.random()-.5)*.32});
      const sprite=new THREE.Sprite(material);sprite.layers.set(PORTRAIT_LAYER);sprite.renderOrder=3;
      const from=(at??origin?.position??this.group.position).clone();from.z=3;
      const margin=.42*unit,offset=new THREE.Vector3();let best=-Infinity;
      // Rejection sampling avoids off-screen directions and nearly identical paths.
      for(let attempt=0;attempt<48;attempt++){
        const angle=Math.random()*Math.PI*2,distance=(1.95+Math.random()*1.85)*unit;
        const dx=Math.cos(angle)*distance,dy=Math.sin(angle)*distance;
        const tx=from.x+dx,ty=from.y+dy;
        if(tx<this.camera.left+margin||tx>this.camera.right-margin||ty<this.camera.bottom+margin||ty>this.camera.top-margin-.7*unit)continue;
        const separation=endpoints.length?Math.min(...endpoints.map(p=>Math.hypot(tx-p.x,ty-p.y))):2;
        if(separation>best){best=separation;offset.set(dx,dy,0);}if(separation>.9*unit)break;
      }
      if(best===-Infinity){offset.set(-from.x*.6,-from.y*.45+.65*unit,0);}
      endpoints.push(from.clone().add(offset));
      const aspect=map.userData.aspect as number,size=(.44+Math.random()*.24)*unit;
      const scale=new THREE.Vector3(size*Math.min(1,aspect),size/Math.max(1,aspect),1);
      sprite.position.copy(from);sprite.scale.setScalar(.001);sprite.material.opacity=0;this.scene.add(sprite);distances.push(offset.length());
      this.bursts.push({sprite,origin:from,offset,size:scale,age:reduced?0:-Math.random()*.085,life:reduced?1.5:2.35+Math.random()*.55,spin:reduced?0:(Math.random()-.5)*1.6,lift:(.25+Math.random()*.45)*unit});
    }
    this.lastBurst={count,categories,distances};
  }
  private removeBurst(b:Burst){this.scene.remove(b.sprite);b.sprite.material.dispose();this.bursts.splice(this.bursts.indexOf(b),1);}
  resize(w:number,h:number){
    if(w===this.width&&h===this.height)return;
    this.width=w;this.height=h;
    this.resizePending=true;
  }
  render(x:number,y:number,radius:number,mix:number,dt:number,reduced:boolean,day:boolean,orbitMix:number,particles:ParticleFrame[]){
    const w=this.width,h=this.height;
    if(this.resizePending){
      this.renderer?.setSize(w,h,false);this.resizePending=false;this.staticSurface=undefined;
    }
    setCoverMotionBusy(!!this.footballTransition||this.pendingFootball||(orbitMix>.001&&orbitMix<.999));
    this.orbitMix=orbitMix;
    if(this.surfaceMix!==mix)this.canvas.style.opacity=String(mix);
    this.surfaceMix=mix;
    const halfW=w/(2*radius),halfH=h/(2*radius),cx=(x-w/2)/radius,cy=(h/2-y)/radius;
    if(this.camera.right!==halfW||this.camera.top!==halfH){
      this.camera.left=-halfW;this.camera.right=halfW;
      this.camera.top=halfH;this.camera.bottom=-halfH;
      this.camera.updateProjectionMatrix();this.staticSurface=undefined;
    }
    if(this.group.position.x!==cx||this.group.position.y!==cy)this.staticSurface=undefined;
    this.group.position.set(cx,cy,0);this.group.visible=mix>0;
    if(!this.available)return;
    if(mix>.001&&!this.stickersStarted)this.requestStickers();
    // Only reuse a composited, completely still reduced-motion frame. Timers,
    // cover swaps, DOM captions and all normal-motion scenes continue to tick.
    const still=reduced&&mix===1&&orbitMix===0&&!this.footballTransition&&!this.pendingFootball&&!this.bursts.length;
    const surface=still?(this.keepsake??this.focus?.root):undefined;
    const reuse=!!surface&&surface===this.staticSurface&&this.daylight===Number(day);
    this.staticSurface=surface;
    const completed=this.footballTransition?.tick(dt,radius*modelScale,this.renderer!.getPixelRatio(),reduced);
    if(!reduced&&mix>0){
      if(this.mode==='planet'&&!this.footballTransition)this.worldTimes[this.index]+=dt;
      this.clock+=dt;this.rotation+=dt*.033;this.orbitAngle+=dt*.11;
      if(this.keepsake&&!this.footballTransition)this.keepsake.rotation.y+=dt*.08;
    }
    this.daylight=reduced?Number(day):THREE.MathUtils.damp(this.daylight,Number(day),5,dt);
    this.group.rotation.z=.042;
    this.ambient.intensity=.67+this.daylight*.19;
    this.light.intensity=2.29+this.daylight*.24;
    this.scene.environmentIntensity=.18+.10*this.daylight;
    if(!reuse&&mix>0&&this.mode==='planet'&&!this.footballTransition)this.focus?.update(this.worldTimes[this.index],this.daylight,orbitMix);
    const ball=this.mode==='football'?1:this.footballTransition?.landingMix??0;
    const glow=this.glow.material.uniforms;
    this.glow.position.set(this.group.position.x,this.group.position.y,-.06*modelScale);
    this.glow.visible=mix>0;
    glow.opacity.value=this.footballTransition?.shellPresence??1;
    glow.ball.value=ball;
    glow.solar.value=Number(this.index===9)*(1-ball);
    glow.day.value=this.daylight;
    glow.clock.value=this.clock;
    this.updateCovers(x,y,radius,mix,dt,reduced,orbitMix,particles);
    // Removing expired sprites in reverse order avoids cloning the live array.
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i];
      b.age+=dt;if(b.age<0)continue;if(b.age>b.life){this.removeBurst(b);continue;}
      const t=THREE.MathUtils.clamp(b.age/b.life,0,1),travel=reduced?1:(1-Math.exp(-1.4*t))/(1-Math.exp(-1.4)),enter=reduced?1:smooth(Math.min(1,b.age/.12));
      b.sprite.position.copy(b.origin).addScaledVector(b.offset,travel);
      if(!reduced)b.sprite.position.y+=4*b.lift*t*(1-t);
      b.sprite.scale.copy(b.size).multiplyScalar(enter);b.sprite.material.rotation+=dt*b.spin;
      b.sprite.material.opacity=enter*(1-smooth(Math.max(0,(b.age/b.life-.72)/.28)));
    }
    if(completed&&this.footballTransition){
      const transition=this.footballTransition,queued=this.queuedFootball;transition.dispose();this.footballTransition=undefined;this.footballIndex=this.targetFootballIndex;this.footballCursor=footballPlayOrder.indexOf(this.footballIndex);this.setMode('football',transition.target);this.warmAhead();if(queued&&!reduced)this.nextFootball();
    }
    this.footballPoints.material.uniforms.day.value=this.daylight;
    this.footballPoints.material.uniforms.time.value=this.clock;
    // Keep the sprite and motion clocks continuous while the canvas is hidden.
    // Three.js updates world matrices as part of the visible draw.
    if(mix>0&&!reuse)this.renderer!.render(this.scene,this.camera);
  }
  private updateCovers(x:number,y:number,radius:number,mix:number,dt:number,reduced:boolean,orbitMix:number,particles:ParticleFrame[]){
    const w=this.width,h=this.height,count=this.orbitSprites.length,blend=orbitMix*.65+smooth(orbitMix)*.35;
    // Leave room at both screen edges while retaining front/back depth.
    const orbitWidth=Math.min(1.88,(w*.5-9)/(radius*1.13));
    const coverScale=Math.min(.87,orbitWidth*.49,83/radius);
    for(let i=0;i<count;i++){
      const sprite=this.orbitSprites[i],p=particles[i];
      let fade=1;
      if(orbitMix<=.001&&this.coverSwapAges[i]<1){
        const age=this.coverSwapAges[i]=Math.min(1,this.coverSwapAges[i]+dt);
        const pending=this.pendingCovers.get(i);
        if(pending&&age>=.3){
          this.naturalMaps[i]=pending;sprite.material.map=pending;this.pendingCovers.delete(i);
        }
        fade=age<.3?1-smooth(age/.3):smooth(Math.min(1,(age-.3)/.3));
      }
      sprite.userData.pop=Math.max(0,(sprite.userData.pop??0)-dt*1.8);
      sprite.visible=mix>.001&&((!!p?.visible&&!reduced)||orbitMix>.005);
      if(!sprite.visible)continue;
      // One persistent sprite. Ordinary floating covers never need the
      // equal-arc lookup or trigonometry used to place a portrait on its orbit.
      sprite.position.set(((p?.x??x)-w/2)/radius,(h/2-(p?.y??y))/radius,-2);
      let size=(p?.visible?p.size:0)/radius;
      if(blend>0){
        const slot=portraitOrbit(i/count*Math.PI*2+this.orbitAngle,this.orbitSlot);
        const orbital=this.orbitalPosition.set(slot.x*orbitWidth/2.15,slot.y*.94,slot.z).add(this.group.position);
        sprite.position.lerp(orbital,blend);
        size=THREE.MathUtils.lerp(size,slot.size*coverScale,blend);
      }
      sprite.material.opacity=fade*THREE.MathUtils.lerp(p?.visible?p.opacity:0,1,blend);
      const pop=1+Math.sin(sprite.userData.pop*Math.PI)*.3;
      sprite.scale.setScalar(Math.max(.001,size)*pop);
    }
  }
  // User-requested cold objects bypass the housekeeping cooldown; active morphs never do.
  get objectUI(){
    const transition=this.footballTransition;
    const ball=transition?(transition.age/transition.duration>.66?editions[this.targetFootballIndex]:null)
      :this.mode==='football'?editions[this.footballIndex]:null;
    return {name:ball?`${ball.year} · ${ball.name}`:'',busy:this.pendingFootball||!!this.footballTransition};
  }
  get available(){return !!this.renderer&&!this.lost;}
  get objectName(){const edition=editions[this.footballIndex];return this.mode==='planet'?planetNames[this.index]:edition.name;}
  get diagnostics(){const visible=this.orbitSprites.filter(s=>s.visible),depths=visible.map(s=>s.position.z);return {covers:coverDiagnostics(),renderer:this.available?'threejs':'fallback',name:this.objectName,mode:this.mode,index:this.index,rotation:this.rotation,ready:!!this.focus,loadedSurfaces:this.worlds.size,modelStyle:'miniature-worlds',warmedPlanets:[...this.warmedPlanets],surfaceTexture:this.focus?.ground.material.uniforms.albedo.value.name||null,year:this.mode==='football'?editions[this.footballIndex].year:null,panelCount:this.keepsake?.userData.panelCount,daylight:this.daylight,activeModel:this.mode==='football'?this.keepsake?.name:this.focus?.root.name,modelAngle:this.mode==='football'?this.keepsake?.rotation.y:this.focus?.ground.rotation.y,objectLibrary:footballPlayOrder.map(i=>editions[i].name),lastMotion:this.lastMotion,orbitAngle:this.orbitAngle,orbitCount:visible.length,orbitDepth:[Math.min(...depths),Math.max(...depths)],depthTest:this.orbitSprites.every(s=>s.material.depthTest),orbitMix:this.orbitMix,objectCount:editions.length,bursts:this.bursts.length,starterStickers:this.starter.length,stickersLoaded:Object.values(this.charmMaps).reduce((n,p)=>n+p.length,0),stickerPools:Object.fromEntries(Object.entries(this.charmMaps).map(([k,v])=>[k,v.length])),lastBurst:this.lastBurst,stickerMotion:this.bursts.map(b=>({age:b.age,life:b.life,x:b.sprite.position.x,y:b.sprite.position.y,opacity:b.sprite.material.opacity})),orbitPortraits:visible.map(s=>({slot:s.userData.particle,opacity:s.material.opacity,x:s.position.x-this.group.position.x,y:s.position.y-this.group.position.y,z:s.position.z,size:s.scale.x})),surfaceMix:this.surfaceMix,surfaceScale:this.group.scale.x,footballTransition:this.footballTransition?.diagnostics??null,pendingFootball:this.pendingFootball,footballCache:this.footballCache.size,lastFootballClickMs:this.lastFootballClickMs,maintenance:{...this.maintenance,retired:this.retired.size,coverUploads:this.coverUploads,coverUploadsDuringMorph:this.coverUploadsDuringMorph,coverTextures:this.coverTextures.size},renderPose:{targetWorld:(this.footballTransition?.target??this.keepsake)?.matrixWorld.elements.slice()??null,ambient:this.ambient.intensity,light:this.light.intensity,tilt:this.group.rotation.z},shaderPrograms:this.renderer?.info.programs?.length,particlePositions:visible.slice(0,3).map(s=>({x:s.position.x,y:s.position.y,z:s.position.z,opacity:s.material.opacity}))};}
}
