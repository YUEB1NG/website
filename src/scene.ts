import { coverEnvelope, easeCoverContacts, freshCover, projectCover, type CoverFrame, type CoverPath } from './cover-motion';
import { prismFragment } from './prism';
import { planetY, worldRadius } from './scene-layout';
import { floatingCoversReady, onFloatingCovers, refreshCoverSlot } from './assets';


const vertex = `attribute vec2 a_position; void main(){gl_Position=vec4(a_position,0.,1.);}`;
// Direct GLSL port of quattro4maggi/common/StarsShader.tsx.
const stars = `precision highp float;
uniform vec2 resolution; uniform float time; uniform float pixelRatio; uniform sampler2D layer; uniform float day;
float hash12(vec2 p){vec3 p3=fract(vec3(p.x,p.y,p.x)*.1031);p3+=dot(p3,vec3(p3.y,p3.z,p3.x)+33.33);return fract((p3.x+p3.y)*p3.z);}
void main(){vec2 p=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);vec2 q=p/pixelRatio;float d=pow(hash12(q),3.);float mult=.55+.45*(sin(.22*time+q.x+q.y)+1.)*.5;d=smoothstep(.99,1.,d)*mult;vec4 image=texture2D(layer,p/resolution);gl_FragColor=vec4(mix(mix(vec3(d),vec3(.957,.965,.98)-vec3(d*.12),day),image.rgb,image.a),1.);}`;

type Particle = CoverPath & {image:HTMLImageElement; phase:number; progress:number; delay:number; speed:number};
export interface Frame { x:number; y:number; radius:number; active:boolean; time:number; dt:number; reduced:boolean; tiltX:number; tiltY:number; day:number; planetMix:number; orbit:boolean; threeParticles:boolean }
export type ParticleFrame=CoverFrame;

export class Scene {
  private gl: WebGLRenderingContext | null;
  private programs: WebGLProgram[] = [];
  private uniforms = new Map<WebGLProgram, Map<string,WebGLUniformLocation|null>>();
  private buffer?: WebGLBuffer;
  private framebuffer?: WebGLFramebuffer;
  private source?: WebGLTexture;
  private layer?: WebGLTexture;
  private uploadedParticleLayer=false;
  private staticFrame?:Frame;
  private allocated=false;
  private emptyPixel=new Uint8Array(4);
  private paint?:CanvasRenderingContext2D|null;
  private width=1; private height=1; private ratio=1;
  private elapsed=0; private active=false;
  private spread=Math.random();
  private orbitMix=0;
  private orbitVelocity=0;
  private previousStep=1/30;
  private particles: Particle[]=[];
  readonly particleFrames:ParticleFrame[]=[];
  private fallback?:HTMLDivElement;
  private lost=false;
  readonly ready:Promise<unknown>;

  constructor(private canvas:HTMLCanvasElement) {
    this.gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power',preserveDrawingBuffer:true});
    this.ready=floatingCoversReady.then(({images})=>{
      images.forEach((image,index)=>{
        this.particles.push({image,bearing:(index*.61803398875+.29)%1,diameter:0,drift:0,scaleSample:0,phase:0,progress:0,delay:index*200,speed:.000252*(.5+Math.random()*1.3),x:0,y:0,endX:0,endY:0});
        this.particleFrames.push(freshCover());
        this.reset(this.particles[this.particles.length-1]);
      });
    }).catch(()=>{});
    onFloatingCovers(({images})=>this.particles.forEach((p,i)=>p.image=images[i]));
    try { if(this.gl) this.initialize(); else this.enableFallback(); }
    catch(error){console.error('Wabi WebGL initialization:',error); this.gl=null;this.enableFallback();}
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.enableFallback();});
    canvas.addEventListener('webglcontextrestored',()=>{
      this.lost=false;this.uniforms.clear();this.initialize();this.resize(this.width,this.height);
      this.fallback?.remove();this.fallback=undefined;document.body.classList.remove('webgl-fallback');
    });
  }
  private enableFallback(){
    if(this.fallback)return;
    document.body.classList.add('webgl-fallback');
    this.fallback=document.createElement('div');this.fallback.className='fallback-orb';this.canvas.after(this.fallback);
  }
  private compile(type:number,source:string){const gl=this.gl!;const shader=gl.createShader(type)!;gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)??'Shader compile failed');return shader;}
  private program(fragment:string){
    const gl=this.gl!,program=gl.createProgram()!,vs=this.compile(gl.VERTEX_SHADER,vertex),fs=this.compile(gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.bindAttribLocation(program,0,'a_position');gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'Link failed');
    this.uniforms.set(program,new Map());return program;
  }
  private texture(){const gl=this.gl!,t=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
  private initialize(){
    const gl=this.gl!;
    this.programs=[this.program(stars),this.program(prismFragment)];
    this.buffer=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    // Both programs use the same full-screen triangle pair. GPU state is
    // local to this canvas, so these bindings only need rebuilding on restore.
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const [base,lens]=this.programs;
    gl.useProgram(base);
    gl.uniform1i(this.uniform(base,'layer'),0);
    gl.useProgram(lens);
    gl.uniform1i(this.uniform(lens,'u_source'),0);
    const one=(name:string,value:number)=>gl.uniform1f(this.uniform(lens,name),value);
    const three=(name:string,r:number,g:number,b:number)=>gl.uniform3f(this.uniform(lens,name),r,g,b);
    one('u_refraction',.5);one('u_edgeWidth',.1);one('u_dispersion',.9);one('u_specular',1);
    one('u_shadowOpacity',.15);one('u_shadowSpread',.2);one('u_transparentBg',0);
    one('u_bubbleOpacity',0);one('u_shape',0);one('u_cornerRadius',0);
    three('u_shadowColor',1,1,1);three('u_bubbleColor',0,0,0);
    [[1,0,0],[1,1,0],[0,1,0],[0,1,1],[0,0,1],[1,0,1]].forEach((c,i)=>three('u_prismColor'+i,c[0],c[1],c[2]));
    this.allocated=false;this.staticFrame=undefined;
    this.framebuffer=gl.createFramebuffer()!;this.source=this.texture();this.layer=this.texture();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,this.emptyPixel);this.uploadedParticleLayer=false;
  }
  private uniform(program:WebGLProgram,name:string){const cache=this.uniforms.get(program)!;if(!cache.has(name))cache.set(name,this.gl!.getUniformLocation(program,name));return cache.get(name)!;}
  resize(width:number,height:number){
    const ratio=Math.min(window.devicePixelRatio||1,1.5);
    if(this.allocated&&width===this.width&&height===this.height&&ratio===this.ratio)return;
    this.allocated=true;this.staticFrame=undefined;
    this.width=width;this.height=height;this.ratio=ratio;
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    this.canvas.width=w;this.canvas.height=h;
    const gl=this.gl;
    if(gl&&!this.lost){gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,this.source!);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer!);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.source!,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Incomplete scene framebuffer');gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
    // Reproject each cover in place. Resetting all births on resize would send
    // every already-unlocked slot back to the horizon in the same frame.
    this.particles.forEach(p=>this.project(p));
  }
  private reset(p:Particle){
    p.drift=(Math.random()-.5)*.13;
    p.phase=Math.random()*Math.PI*2;
    p.scaleSample=Math.random();
    p.progress=0;
    this.project(p);
  }
  private project(p:Particle){
    const type=this.height<=350?18:this.height<=520?20:this.height<=650?24:this.width<=400?26:28;
    const radius=worldRadius(this.width,this.height,2.4*type);
    projectCover(p,this.width,this.height,radius,planetY(this.height),this.spread);
  }
  render(frame:Frame){
    // Analytic critically damped spring: a fast O → O keeps the current
    // velocity instead of instantly reversing every portrait on screen.
    const target=frame.orbit?1:0;
    // Smooth isolated late frames without dragging an old tab's elapsed
    // time into the new frame. Sustained 30/60/120 Hz still use real dt.
    const step=Math.min(frame.dt,1/25,Math.max(1/120,this.previousStep??1/30)*1.18);
    this.previousStep=step;
    if(frame.reduced){
      this.orbitMix=target;this.orbitVelocity=0;
    }else if(this.orbitMix!==target||this.orbitVelocity!==0){
      const w=3.02,offset=this.orbitMix-target;
      const impulse=this.orbitVelocity+w*offset,decay=Math.exp(-w*step);
      this.orbitMix=target+(offset+impulse*step)*decay;
      this.orbitVelocity=(this.orbitVelocity-w*impulse*step)*decay;
      if(Math.abs(this.orbitMix-target)<.0005&&Math.abs(this.orbitVelocity)<.003){
        this.orbitMix=target;this.orbitVelocity=0;
      }
    }
    if(this.fallback){Object.assign(this.fallback.style,{left:`${frame.x-frame.radius}px`,top:`${frame.y-frame.radius}px`,width:`${frame.radius*2}px`,height:`${frame.radius*2}px`});return;}
    const gl=this.gl!;if(this.lost)return;
    if(frame.active&&!this.active){this.elapsed=0;this.spread=Math.random();this.particles.forEach(p=>this.reset(p));}
    this.active=frame.active;
    // Keep the opening delay in wall time, then stagger births on the same
    // clock as flight so a slow screen never launches a pile of covers at once.
    if(frame.active)this.elapsed+=(this.elapsed<1500?frame.dt:step)*1000;
    this.particleFrames.forEach(p=>p.visible=false);
    if((!frame.reduced&&this.elapsed>=1500&&(frame.active||frame.planetMix>0||!frame.threeParticles))||frame.orbit||this.orbitMix>.001){for(let i=0;i<this.particles.length;i++){
      const p=this.particles[i];
      const born=p.progress>0||(frame.active&&this.elapsed>=1500+p.delay);
      if(this.orbitMix<.001&&!born)continue;
      if(!frame.reduced){
        // Early orbit toggles must keep a valid lane even before natural birth.
        // Ease out the current flight and rejoin a separate lane for each cover.
        if(this.orbitMix>.94){
          const catchUp=Math.min(1,(this.orbitMix-.94)/.04);
          p.progress+=(.23+p.bearing*.54-p.progress)*(1-Math.exp(-step*2*catchUp));
        }else if(born&&this.orbitMix<.18){
          const flight=1-this.orbitMix/.18;
          p.progress=Math.min(1,p.progress+p.speed*step*1000*flight*(1-this.particleFrames[i].brake));
        }
      }
      if(p.progress>=1&&this.orbitMix<.001){if(frame.active){this.reset(p);refreshCoverSlot(i);}else continue;}
      const t=Math.min(1,p.progress);
      const pos=this.particleFrames[i];
      pos.x=p.x+(p.endX-p.x)*t+Math.sin(p.phase+t*4.2)*9+frame.tiltX*14;
      pos.y=p.y+(p.endY-p.y)*t+Math.min(frame.tiltY*14,0);
      const back=Math.hypot(pos.x-this.width*.1-12,pos.y-this.height*.1-12);
      const free=Math.max(0,Math.min(1,(back-22)/24));
      coverEnvelope(pos,p.diameter,t,free);
    }}
    const frames=this.particleFrames;
    easeCoverContacts(frames,frame.reduced?0:step);
    const layer=frame.threeParticles?undefined:this.coverLayer();

    // The WebGL background has its own preserved drawing buffer. In reduced
    // motion the separate Three.js layer can change over a stationary sky.
    const prior=this.staticFrame;
    this.staticFrame=frame.reduced&&!layer?frame:undefined;
    if(prior&&this.staticFrame&&prior.day===frame.day&&prior.planetMix===frame.planetMix
      &&prior.x===frame.x&&prior.y===frame.y&&prior.radius===frame.radius)return;

    const w=this.canvas.width,h=this.canvas.height,[base,prism]=this.programs;
    // At full reveal mix(prism, source, 1) is exactly the star field.
    // Use the same precision as the shader's float uniform during spring settling.
    const direct=Math.fround(frame.planetMix)===1;
    gl.useProgram(base);
    gl.bindFramebuffer(gl.FRAMEBUFFER,direct?null:this.framebuffer!);
    gl.bindTexture(gl.TEXTURE_2D,this.layer!);
    if(layer){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,layer);
      this.uploadedParticleLayer=true;
    }else if(this.uploadedParticleLayer){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,this.emptyPixel);
      this.uploadedParticleLayer=false;
    }
    gl.uniform1f(this.uniform(base,'day'),frame.day);
    gl.uniform2f(this.uniform(base,'resolution'),w,h);
    gl.uniform1f(this.uniform(base,'pixelRatio'),this.ratio);
    gl.uniform1f(this.uniform(base,'time'),frame.reduced?0:frame.time);
    gl.drawArrays(gl.TRIANGLES,0,6);
    if(direct)return;
    gl.useProgram(prism);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,this.source!);
    gl.uniform1f(this.uniform(prism,'u_planetMix'),frame.planetMix);
    gl.uniform2f(this.uniform(prism,'u_resolution'),w,h);
    gl.uniform2f(this.uniform(prism,'u_center'),frame.x*this.ratio,frame.y*this.ratio);
    gl.uniform1f(this.uniform(prism,'u_radius'),frame.radius*this.ratio);
    gl.uniform3f(this.uniform(prism,'u_bgColor'),frame.day*.957,frame.day*.965,frame.day*.98);
    gl.drawArrays(gl.TRIANGLES,0,6);
  }
  // WebGL1 fallback only: no full-size Canvas2D buffer/upload while
  // the ring is idle, covers are still loading or all slots are invisible.
  private coverLayer(){
    if(!this.particleFrames.some(f=>f.visible))return;
    if(this.paint===undefined)this.paint=document.createElement('canvas').getContext('2d');
    const ctx=this.paint;if(!ctx)return;
    const layer=ctx.canvas;
    if(layer.width!==this.canvas.width||layer.height!==this.canvas.height){
      layer.width=this.canvas.width;layer.height=this.canvas.height;
    }
    ctx.clearRect(0,0,layer.width,layer.height);
    ctx.save();ctx.scale(this.ratio,this.ratio);
    for(let i=0;i<this.particleFrames.length;i++){
      const f=this.particleFrames[i],image=this.particles[i].image;
      if(f.visible&&image.complete&&image.naturalWidth){
        ctx.globalAlpha=f.opacity;ctx.drawImage(image,f.x-f.size/2,f.y-f.size/2,f.size,f.size);
      }
    }
    ctx.restore();
    return layer;
  }
  get orbitBlend(){return this.orbitMix;}
  get renderer(){return this.fallback?'fallback':'webgl';}
}
