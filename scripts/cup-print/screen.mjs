// Screen artwork for the six thermobonded designs. Distances in the
// local tangent planes are hundredths of a radian on the finished ball.
const tau=Math.PI*2,black='#10151b',white='#fffef9',gold='#bc8b3d'
function ink(c,d,fill,edge,width=1) {
  const p=typeof d==='string'?new Path2D(d):d
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
function dot(c,x,y,r,fill,edge,w){
  const p=new Path2D();p.arc(x,y,r,0,tau);ink(c,p,fill,edge,w)
}
function at(c,x,y,angle,size,draw){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
  draw(c);c.restore()
}
function gradient(c,colors,x=-25,y=-25,X=20,Y=26){
  const g=c.createLinearGradient(x,y,X,Y)
  colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a))
  return g
}
function type(c,t,x,y,height,width,color=black,font='bold'){
  c.save();c.translate(x,y);c.fillStyle=color;c.font=font+' 36px Arial'
  c.scale(width/c.measureText(t).width,height/26)
  c.fillText(t,0,0)
  c.restore()
}
function mark(c,x,y,w,col=black,letters=true){
  at(c,x,y,0,w/40,()=>{
    ink(c,'M-20 1l7 -4 5 8h-10Z M-11 -5l7 -4 9 14h-10Z M-2 -11l7 -4 13 20H8Z',col)
    if(letters)type(c,'adidas',-.4,10,8.7,39,col)
  })
}
function star(n,r,inner,spin=0){
  const p=new Path2D()
  for(let i=0;i<2*n;i++){
    const a=i*Math.PI/n+spin,d=i%2?inner:r
    p.lineTo(d*Math.sin(a),-d*Math.cos(a))
  }
  p.closePath()
  return p
}
function trophy(c,x,y,size,col){
  at(c,x,y,0,size,()=>{
    dot(c,0,-6,5,col)
    ink(c,'M-5 -6 Q-5 -2 -2 2 L-3 10H3L2 3Q5 -2 5 -6 L0 -1Z',col)
    ink(c,'M-3 -6Q5 -2 -1 6Q-1 2 -3 -6',null,'#fffaf3',.7)
    ink(c,'M-3 7H3 M-1 -9L2 -8L1 -6L-2 -7Z',null,'#fffaf3',.65)
  })
}

// 2006. The pair of linked lobes occupies the long axis of each cap.
function germany(c,i){
  const d='M0 -78 C-22 -78 -34 -67 -34 -48 C-34 -26 -16 -21 -16 0 C-16 21 -34 26 -34 48 C-34 67 -22 78 0 78 C22 78 34 67 34 48 C34 26 16 21 16 0 C16 -21 34 -26 34 -48 C34 -67 22 -78 0 -78Z'
  const inner='M0 -60 C-17 -60 -26 -50 -26 -38 C-26 -23 -10 -18 -10 0 C-10 18 -26 23 -26 38 C-26 50 -17 60 0 60 C17 60 26 50 26 38 C26 23 10 18 10 0 C10 -18 26 -23 26 -38 C26 -50 17 -60 0 -60Z'
  // Pearl-grey hairlines trace the moulded shoulders.
  for(let j=0;j<7;j++)at(c,0,0,0,1+j*.039,()=>ink(c,d,null,'#8f90967e',.49))
  ink(c,d,gradient(c,['#0c0d12','#303138','#08090d','#13131c']),gold,1.3)
  for(let j=1;j<=4;j++)at(c,0,0,0,1+j*.037,()=>ink(c,inner,null,'#bfc2c4ae',.53))
  ink(c,inner,white,'#ebbf59',1.26)
  for(const sign of [-1,1]){
    at(c,0,38*sign,sign>0?-.03:.01,1,()=>{
      if((sign<0)!==(i%2===1)){
        mark(c,0,-2.7,40)
        type(c,'+TEAMGEIST',0,14,2.8,22,gold)
      }else{
        for(const [x,y,r] of [[-5,-5,7],[5,-4,6.5],[2,-13,4.3]]){
          dot(c,x,y,r,black)
          ink(c,`M${x-r*.48} ${y}q${r*.51} ${r*.9} ${r*.97} 0`,null,white,1.25)
          dot(c,x-2,y-2,.82,white);dot(c,x+1,y-2,.82,white)
        }
        type(c,'FIFA WORLD CUP',0,5,2.35,22)
        type(c,'GERMANY',0,10,4.3,27)
        type(c,'2006',0,15.5,4,14)
      }
    })
  }
}

// 2010. Four perforated panels surround the white presentation faces.
function jabulani(c,variant){
  const shape='M-60 17 Q-44 -25 -14 -55Q0 -69 14 -55Q44 -25 60 17Q69 41 44 45Q0 53 -44 45Q-69 41 -60 17Z'
  ink(c,shape,null,'#12121b',15)
  c.setLineDash([.8,2.15])
  ink(c,shape,null,'#e5b4ad70',13)
  c.setLineDash([])
  ink(c,shape,null,'#f3f4fa',8.1)
  ink(c,shape,'#0b0d18',white,1)
  c.save();c.clip(new Path2D(shape))
  const tones=['#a62412','#0c533e','#bb4512','#074787']
  ink(c,shape,gradient(c,['#070609',tones[variant%4],'#030509','#080b0f'].reverse(),-15,-35,23,48))
  for(let k=0;k<3;k++)at(c,0,0,k*tau/3,1,()=>{
    for(let j=0;j<8;j++){
      const col=['#cb3128','#eda930','#46a163','#1593bd','#eee5c8'][(k+variant+j)%5]
      for(let i=-18;i<18;i++){
        const x=i*3.38+(j%2)*1.7,y=25+j*2.34-.0023*x*x
        ink(c,`M${x} ${y}l1.7 1.5l1.7 -1.5`,null,col,.32)
        dot(c,x,y,.21,white)
      }
    }
    for(let i=-12;i<12;i++)ink(c,`M${i*5} ${44-.002*i*i*25}l2.5 -3l2.5 3`,null,i%2?'#fa7863':'#efeedf',.46)
  })
  c.restore()
  ink(c,shape,null,white,6.4)
  ink(c,shape,null,'#eeb840',3.2)
  at(c,0,1,0,.525,()=>ink(c,shape,white,black,1.3))
}
function southAfrica(c){
  mark(c,0,-15,38)
  type(c,'JABULANI',0,4,6.4,36,black)
  type(c,'OFFICIAL MATCH BALL',0,10,2,24)
  at(c,0,28,0,1.08,()=>{
    ink(c,'M-8 11Q10 7 7 -13L12 -9V12H-8Z','#0c3683')
    ink(c,'M-8 11Q7 6 6 -12L8 -10Q9 7 -3 11Z','#028cc9')
    dot(c,-2,-4,9,'#ed3828');dot(c,-2,-5,7,'#eab320')
    ink(c,'M-8 -10 Q6 -12 4 7 Q0 -6 -8 -10Z','#008749')
    ink(c,'M-6 -9L0 -4L7 -9L1 -2L-4 2L2 7L-3 6L-9 1L-2 -3Z',black)
    dot(c,-2,-10,2,black)
    type(c,'SOUTH',-6,6,2.2,10)
    type(c,'AFRICA',-6,9,2.4,11)
    type(c,'2010',-6,12,2.2,9,'#dd2c15')
    type(c,'FIFA',7,8,3,7,white)
  })
}

// Brazil. A ribbon connects two three-way junctions. Both colours follow
// the same curve all the way around the sphere, independent of the UV cuts.
function ribbon(c, left, right) {
  const arms=[['#bc1406','#ff5108','#ff8c12'],['#083468','#0393c5','#18cbec'],['#004029','#00a13a','#3ab561']]
  const length=100*Math.asin(1/Math.sqrt(3))
  const stops=[]
  function segment(a,b,d,e){
    for(let i=0;i<48;i++){
      const t=i/48,s=1-t
      stops.push([0,1].map(k=>s*s*s*a[k]+3*t*s*s*b[k]+3*t*t*s*d[k]+t*t*t*e[k]))
    }
  }
  segment([0,-length],[27,-46],[53,-35],[53,-18])
  segment([53,-18],[53,3],[31,-4],[0,0])
  segment([0,0],[-31,4],[-53,-3],[-53,18])
  segment([-53,18],[-53,35],[-27,46],[0,length])
  stops.push([0,length])
  const curve=(offset,begin=0,end=stops.length,tape=false)=>{
    const p=new Path2D()
    function point(i,edge){
      const [x,y]=stops[i],b=stops[Math.max(0,i-1)],a=stops[Math.min(stops.length-1,i+1)]
      const dx=a[0]-b[0],dy=a[1]-b[1],t=i/(stops.length-1)
      const w=Math.sin(Math.PI*Math.min(.5,Math.min(t,1-t)*3.8))
      const width=(3.72-1.57*Math.sign(offset)*Math.sin(t*tau))*w
      const midpoint=offset*(.94+.06*w)
      const d=(midpoint+width*edge)/Math.hypot(dx,dy)
      p.lineTo(x+dy*d,y-dx*d)
    }
    for(let i=begin;i<end;i++)point(i,tape?1:0)
    if(tape){
      for(let i=end-1;i>=begin;i--)point(i,-1)
      p.closePath()
    }
    return p
  }
  ink(c,curve(0),null,'#060b14',22.4)
  for(const [direction,index] of [[1,right],[-1,left]]){
    const [dim,med,bright]=arms[index]
    const color=gradient(c,[dim,dim,med,bright,med,dim,dim],-35*direction,34*direction,34*direction,-35*direction)
    const band=curve(5.9*direction,3,stops.length-3,true)
    ink(c,band,color,'#9daab680',.52)
    c.save()
    c.clip(band)
    c.setLineDash([.59,1.78])
    for(let j=0;j<8;j++)ink(c,curve(direction*(2.5+1.47*j),7,stops.length-7),null,'#fffcdb75',.62)
    c.restore()
    ink(c,curve(1.6*direction,2,stops.length-2),null,'#c9d1e93d',.37)
  }
  ink(c,curve(0),null,'#000613',2.5)
  ink(c,curve(.92),null,'#c5d0e04f',.45)
}
function brazuca({stamp,axis,up,V,corners}){
  const pos=a=>{
    const n=axis(...a)
    return new V(-n.x,-n.y,n.z)
  }
  for(const a of corners)for(let j=0;j<3;j++){
    if(a[j]<0)continue
    const b=a.slice()
    b[j]=-1
    const from=pos(a),to=pos(b),tangent=new V().crossVectors(from,to)
    const sides=[0,1,2].filter(i=>i!==j)
    const choose=i=>tangent.dot(pos(a.map((v,k)=>k===i?v:0)))
    const [l,r]=sides.sort((k,m)=>choose(k)-choose(m))
    stamp(from.clone().add(to).normalize(),from.clone().sub(to),83,c=>ribbon(c,l,r))
  }
  for(const a of corners){
    stamp(pos(a),pos([0,a[1],0]),21,c=>{
      c.scale(.78,.78)
      for(let k=0;k<3;k++)at(c,0,0,k*tau/3,1,()=>{
        ink(c,"M0 0L-21 12Q-2 1 0 -24Z",gradient(c,["#0f2b41","#010716","#254052"],-22,14,-5,-11))
        ink(c,"M-19 11L0 0",null,"#040714",1)
        for(let j=1;j<7;j++){
          for(let i=1;i<7-j;i++){
            const x=-j*2.27,y=j*1.25-i*2.9
            ink(c,`M${x-.58} ${y+.46}l1.16 -.92M${x-.46} ${y-.58}l.92 1.16`,null,"#c1d2e495",.35)
          }
        }
      })
    })
  }
  for(const sign of [1,-1]){
    const n=pos([sign,sign,-sign])
    stamp(n,up,73,c=>{
      if(sign<0)c.rotate(Math.PI)
      at(c,-6,37.3,.015,.95,()=>{
        type(c,'brazuca',0,0,7.2,37,'#dc5713')
        type(c,'OFFICIAL MATCH BALL',0,6.3,1.8,26,'#944019')
      })
      at(c,-28.2,-23.2,-1.04,.82,()=>mark(c,0,0,34))
      at(c,34,-14,-.55,.805,()=>{
        ink(c,'M-8 -4 C-18 -14 -1 -26 9 -15 Q15 -8 5 4L4 11H-3Z','#e9b51f')
        ink(c,'M-10 -10C-8 -15 -4 -16 2 -15Q-4 -13 -7 -10 Q-1 -14 6 -10 Q-4 -10 -8 -5Z M-6 -4 Q7 8 8 1L4 11 H-4Z','#007541')
        type(c,'2014',7,-9,3.5,9,'#992402')
        type(c,'FIFA WORLD CUP',0,16,2.7,26)
        type(c,'Brasil',0,20,3.5,12,'#007749')
      })
    })
  }
}

// Russia. A sharp corner becomes a staircase of half-tone print squares.
function digital(c,index){
  let seed=3007+index*374
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const tones=['#080b10','#15181c','#1a2430','#333d46','#565f70','#838c98','#b5bfc2','#d2d8db']
  const step=5.35
  for(let y=-5;y<5;y++){
    for(let x=-8;x<8;x++){
      if(x+y< -8.85||x+y>7)continue
      const diagonal=(x*.65+y*.95+2)/9
      const level=Math.max(0,Math.min(7,Math.floor(rand()*3.45-2.12+diagonal*5.8)))
      if(level>5&&rand()<.22)continue
      c.fillStyle=tones[level]
      const a=step*x,b=step*y
      c.fillRect(a,b,step+.12,step+.12)
      const k=Math.min(7,level+(level>3?-2:1))
      c.fillStyle=tones[k]
      if(rand()<.48)c.fillRect(a,b,step*.49,step*.49)
      if(rand()<.6){
        for(let j=0;j<6;j++)for(let l=0;l<6;l++)dot(c,a+.33+j*.72,b+.26+l*.72,.145,'#d9f4ff80')
      }
    }
  }
  if(index!==15&&index!==11)return
  const col='#966328'
  type(c,'TELSTAR',-22,34,8,42,col)
  type(c,'lllllllllllll  18  llllllllllllllllll',-22,41,3.8,41,col)
  type(c,'O F F I C I A L',-22,47,3.1,32,col)
  type(c,'M A T C H   B A L L',-22,52,2.6,35,col)
}
function russian(c,n){
  if(n%2===0){mark(c,0,-3,28,'#87572c');return}
  const metal='#774820'
  ink(c,'M-8 -4Q-17 -18 -4 -21Q13 -22 10 -9Q5 -1 4 7L10 11H-8L-3 6Z',metal)
  dot(c,-2,-12,6,'#fcfcf9')
  dot(c,0,-14,2.6,metal)
  dot(c,6,-9,1.5,'#fff8e9')
  ink(c,'M-7 -17Q-10 -11 0 -4Q5 1 2 7Q2 -3 -6 -5Z','#f7f2db')
  type(c,'FIFA WORLD CUP',0,15,2.7,24,metal)
  type(c,'RUSSIA 2018',0,20,4.2,31,metal)
}

// Qatar. A continuous three-sided outline and offset steps of CMYK diamonds.
function sail(c,id){
  for(let j=0;j<3;j++)at(c,0,0,j*tau/3,1,()=>{
    const field=['#050c42','#1243a4','#0ea6ff','#ff4341','#ffac07','#eb1c40','#6c248e','#021858'];
    if((id+j)%3===1)field.reverse()
    const paint=gradient(c,field,-52,19,50,30)
    ink(c,'M-53 26Q0 21 53 26L56 31Q0 27 -56 32Z',paint)
    const dark=gradient(c,['#071549','#7f2550','#ec2421','#ff9511','#1476d7','#101a70'],-26,18,41,29)
    // Strokes expand at the two ends and break up into thinner rhombi
    // as they approach the neighbouring sail.
    for(let k=0;k<12;k++){
      for(let i=-12;i<12;i++){
        const fade=k/11
        const x=i*4.4+fade*13, y=29+2.22*k+Math.abs(i)*.12+.02*i*i
        const w=(1-fade*.96)*3.65,h=3.46-k*.13
        if(x>41-k*1.12||x< -51+k*2.66||x>17&&k>9)continue
        const navy=i+k*.85>3
        const fill=navy?(k%3===0?'#053077':'#0097f4'):(i+k)%3===0?dark:paint
        ink(c,`M${x} ${y}l${w} -.35l-2.45 ${h}l${-w} .35Z`,fill)
      }
    }
    for(let i=0;i<12;i++){
      const x=-49+i*3
      ink(c,`M${x} ${27-.14*i}l1.9 -.21l-4.1 ${6-i*.29}Z`,'#0d206b')
    }
  })
}
function emblem22(c){
  const loop='M-6 -15 C14 -33 9 -7 3 -4 C-6 5 -6 14 0 12 C4 11 6 8 1 1 C-1 -3 -11 -9 -6 -15Z'
  ink(c,loop,null,'#23151d',3.3)
  ink(c,'M-5 -12Q-4 -9 0 -5M2 -4L4 -8',null,white,.75)
  type(c,'FIFA WORLD CUP',0,17,3,25)
  type(c,'Qatar 2022',0,22,4.8,25)
}
function wake(c,i){
  // The long inserts form a second, swept triangular point at each corner.
  for(const angle of [0,Math.PI])at(c,0,0,angle,.99,()=>{
    const field=gradient(c,['#07336e','#0279fe','#00c4f7','#032ead'],-11,-39,-5,-8)
    for(let j=-6;j<=6;j++){
      const x=j*1.54,y=-45+Math.abs(j)*3.34
      const d=11+.32*j*j
      ink(c,`M${x} ${y}l1.45 1.65l${3+j*.35} ${d}Z`,field)
    }
  })
  if(i===0||i===11)return
  c.save();c.rotate(i===2?1.57:-1.57)
  type(c,i%2===1?'SPEEDSHELL':'AL RIHLA',0,0,4.5,27)
  c.restore()
}
// Trionda. The three nations meet at each of four tetrahedral junctions.
// Each emblem is framed by the print contours carried into the next panel.
function wave(c,motif,side){
  const palette=[['#032671','#024cb5','#177ddd','#060f40'],['#920713','#d50c10','#f44931','#610619'],['#005027','#078631','#50af37','#00312a']][motif]
  const [dark,base,high,shadow]=palette
  const sweep='M-109 29 C-83 62 -53 42 -27 27 C-4 14 5 7 29 23 C48 36 71 67 54 84 C38 101 13 87 -11 75 C-42 59 -80 78 -109 29 Z'
  c.save()
  const edge=new Path2D(sweep)
  c.clip(edge)
  ink(c,edge,gradient(c,[high,base,dark,base,high],-17,-2,15,77))
  let seed=1913
  for(let i=0;i<1750;i++){
    const r=()=>((seed=(seed*16807)%2147483647)/2147483647)
    dot(c,-40+r()*100,r()*91,.31+r()*.72,r()>.32?'#0502114b':'#fffffa29')
  }
  const line=gradient(c,['#efc665','#825124','#ffdf79','#754d24','#ddaf63'],-18,0,18,68)
  for(let j=0;j<9;j++){
    const y=66-j*2.12
    ink(c,`M-112 28 C-79 ${y+16} -48 ${y-3} -22 ${y} Q-3 ${y} 32 ${y+17}`,null,j%2===0?line:shadow,1.14)
    ink(c,`M-65 41 Q-46 ${39+j*1.65} -15 ${22+j*2.2} Q6 ${7+j*2} 21 ${19+j*2}L60 ${51+j*2}`,null,j%2===0?line:shadow,1.08)
  }
  at(c,5,42,.14,1.24,()=>{
    if(motif===0){
      for(let k=0;k<5;k++)ink(c,star(5,30-k*2,14-k*1.05),k===4?base:null,k%2===0?line:shadow,1.4)
      for(const [x,y] of [[-8,-24],[-13,21],[6,24]])at(c,x,y,0,.37,()=>ink(c,star(5,13,6),dark,line,2))
    }else if(motif===1){
      const leaf='M0 -25L5 -15L11 -19L8 -6L18 -10L18 -5L28 -6L24 2L28 5L12 14L15 18L2 17L2 27L-2 27L-2 17L-15 18L-12 14L-28 5L-24 2L-28 -6L-18 -5L-18 -10L-8 -6L-11 -19L-5 -15Z'
      for(let k=0;k<4;k++)at(c,0,0,0,1.25-.115*k,()=>ink(c,leaf,k===3?base:null,k%2===0?line:shadow,1))
    }else{
      const face='M-21 -7 Q-17 -19 3 -15 Q18 -11 18 -1 Q13 -5 7 -4 Q4 5 -8 8 L1 1 Q-18 -1 -15 -9 Q-9 -4 3 -10Z'
      for(let k=0;k<4;k++)at(c,0,0,-.5,1.74-k*.22,()=>ink(c,face,k===3?dark:null,k%2===0?line:shadow,1.6))
      ink(c,'M-23 13Q-8 26 18 12 M-23 19Q-8 32 18 18',null,shadow,2.9)
      ink(c,'M-23 13Q-8 26 18 12 M-23 19Q-8 32 18 18',null,line,.77)
    }
  })
  c.restore()
  ink(c,edge,null,shadow,.42)
  if(!side)return
  at(c,motif===1?24:27,motif===2?59:55,motif===2?.36:motif===0?2.79:-1.94,motif===2?1.55:1.76,()=>{
    if(motif===0){
      type(c,'2',0,-5,12,17,white,'900')
      type(c,'6',0,5,12,17,white,'900')
      trophy(c,0,-1,.73,dark);type(c,'FIFA',0,8.7,2.35,7,dark)
    }else if(motif===1){
      mark(c,1,1,24,white,false)
    }else{
      type(c,'TRIONDA',0,-2,6.4,32,white,'italic 900')
      type(c,'OFFICIAL MATCH BALL',0,3.9,1.56,22,white)
      type(c,'FIFA WORLD CUP 26',0,6.6,1.85,21,white)
    }
  })
}

export function draw(year,{stamp,axis,up,frames,basis,V}){
  const signs=[1,-1]
  const corners=signs.flatMap(x=>signs.flatMap(y=>signs.map(z=>[x,y,z])))
  const face=(x,y,z)=>axis(x,y,z)
  if(year===2006){
    frames.slice(0,6).forEach((f,i)=>stamp(f.n.clone().applyMatrix4(basis),f.up.clone().applyMatrix4(basis),110,c=>{c.scale(1.19,1.165);germany(c,i)}))
  }
  if(year===2010||year===2022){
    for(const [i,[x,y,z]] of corners.entries()){
      const n=face(x,y,z),north=face(0,y,0)
      if(year===2010){
        if(x*y*z<0)stamp(n,north,93,c=>at(c,0,0,0,1.19,()=>jabulani(c,[1,2,4,7].indexOf(i))))
        else stamp(n,north,45,c=>southAfrica(c))
      }else{
        stamp(n,north,81,c=>sail(c,i))
      }
    }
    if(year===2022){
      frames.slice(8).forEach((f,i)=>stamp(f.n.clone().applyMatrix4(basis),f.up.clone().applyMatrix4(basis),47,c=>wake(c,i)))
      for(const i of [0,11])stamp(frames[8+i].n.clone().applyMatrix4(basis),up,20,c=>at(c,0,1,.02,.64,()=>emblem22(c)))
      for(const [i,[x,y,z]] of corners.entries()){
        stamp(face(x,y,z),face(0,y,0),34,c=>{
          if(i===0||i===7)mark(c,0,3.4,42,black,false)
          else type(c,'AL RIHLA',0,1,4.3,28.4)
        })
      }
    }
  }
  if(year===2014)brazuca({stamp,axis,up,V,corners})
  if(year===2026){
    for(const [x,y,z] of corners.filter(([a,b,d])=>a*b*d<0)){
      const n=face(x,y,z)
      stamp(n,face(0,-y,0),120,c=>{
        for(let i=0;i<3;i++)at(c,0,0,i*tau/3,1,()=>{
          wave(c,[2,1,0][i],x===y||i===0&&z===1)
        })
      })
    }
  }
  if(year===2018){
    // Cuboctahedral spacing, with the first square exactly facing the viewer.
    const rot=new V(1,0,0)
    const v=(x,y,z)=>new V(x,y,z).normalize().applyAxisAngle(rot,Math.PI/4)
    // A little more white leather surrounds the bronze event emblems.
    // Move the adjacent rows towards the poles to keep the stair steps clear.
    const row=(n,a,b)=>a===b?n.addScaledVector(up,Math.sign(n.y)*.072).normalize():n
    for(const a of signs)for(const b of signs){
      stamp(row(v(a,b,0),a,b),v(0,b,0),69,c=>at(c,0,0,-.23,.89,()=>digital(c,a*2+b)))
      stamp(row(v(a,0,b),a,b),v(a,0,0),69,c=>at(c,0,0,-.16,.86,()=>digital(c,a+b+7)))
      stamp(v(0,a,b),v(0,a,0),69,c=>{c.scale(1.28,1.07);digital(c,a+b+13)})
    }
    for(const a of signs)stamp(new V(a,0,0),up,54,c=>at(c,0,0,Math.PI/2,.825,()=>digital(c,a+4)))
    stamp(new V(-.73,-.013,-.685).normalize(),up,23,c=>at(c,0,0,0,.85,()=>russian(c,1)))
    stamp(new V(.75,0,-.67).normalize(),up,23,c=>russian(c,0))
    stamp(new V(-.746,.014,.674).normalize(),up,23,c=>at(c,0,0,0,1.07,()=>russian(c,0)))
    stamp(new V(.727,-.017,.685).normalize(),up,23,c=>at(c,0,0,0,.85,()=>russian(c,1)))
  }
}
