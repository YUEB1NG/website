import { paintModern } from './modern.ts'
import type { Panel } from './ball-art-panels.ts'

type Ctx = CanvasRenderingContext2D
type Ink = string | CanvasGradient | CanvasPattern
const tau = Math.PI * 2
const paper = '#f9fbff'

function gradient(c: Ctx, colors: string[], x0 = -30, y0 = -65, x1 = 25, y1 = 0) {
  const g = c.createLinearGradient(x0,y0,x1,y1)
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1), color))
  return g
}

function shape(c: Ctx, path: string | Path2D, fill?: Ink, line?: Ink, width = 1) {
  const p = typeof path === 'string' ? new Path2D(path) : path
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.lineWidth = width
    c.strokeStyle = line
    c.stroke(p)
  }
}

function star(x: number, y: number, r: number, spin = 0, points = 5) {
  const path = new Path2D()
  for (let i = 0; i < 2 * points; i++) {
    const a = spin + i * Math.PI / points
    const d = i % 2 ? r * .44 : r
    path.lineTo(x + d * Math.sin(a), y - d * Math.cos(a))
  }
  path.closePath()
  return path
}

function circle(c: Ctx, x: number, y: number, r: number, fill: Ink) {
  const p = new Path2D()
  p.arc(x, y, r, 0, tau)
  shape(c,p,fill)
}

function repeat(c: Ctx, n: number, draw: (i: number) => void) {
  for (let i = 0; i < n; i++) {
    c.save()
    c.rotate(i * tau/n)
    draw(i)
    c.restore()
  }
}

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function leatherGrain(year: number) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const c = tile.getContext('2d')!
  const random = randomSequence(year)
  // A pair of batched paths keeps the pebbled leather inexpensive to construct.
  const old = year < 2006
  const grain = new Path2D(), glint = new Path2D()
  for (let i = 0; i < (old ? 1500 : 1024); i++) {
    const x = old ? random()*128 : (i%32)*4 + (i>>5)%2*2
    const y = old ? random()*128 : (i>>5)*4
    const r = old ? .3 + random()*1.5 : 1.18
    grain.moveTo(x+r,y)
    grain.arc(x,y,r,0,tau)
    glint.moveTo(x-.4+r*.82,y-.5)
    glint.arc(x-.4,y-.5,r*.82,0,tau)
  }
  shape(c,grain,old ? '#25213985' : '#15265095')
  shape(c,glint,'#ffffffb0')
  return tile
}

const sans = 'Arial, sans-serif'
const bold = '"Arial Black", Arial, sans-serif'
const serif = 'Georgia, "Times New Roman", serif'
const print = '#0c111a'
const inkBlue = '#142674'

// All lettering is inked directly into the same UV tile as the leather, so
// markings turn and foreshorten with the panel. Widths are in panel units.
function stamp(c: Ctx, text: string, x: number, y: number, w: number, size: number,
               ink: Ink, font = sans, weight = 'bold', outline = 0) {
  c.save()
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillStyle = ink
  c.font = `${weight} ${size}px ${font}`
  if (outline) {
    c.strokeStyle = ink
    c.lineWidth = outline
    c.strokeText(text,x,y,w)
  } else {
    c.fillText(text,x,y,w)
  }
  c.restore()
}

function rule(c: Ctx, x0: number, y0: number, x1: number, y1: number, ink: Ink, width: number) {
  shape(c,`M${x0} ${y0} L${x1} ${y1}`,undefined,ink,width)
}

function badge(c: Ctx, year: number, ink: Ink) {
  // The trefoil and later performance mark use different silhouettes, even
  // where the lettering itself is only a few pixels high.
  const leaves = year === 1986 || year === 1990
  const bars = year >= 1998
  if (leaves) {
    repeatLeaf(c,ink)
  } else if (bars) {
    shape(c,'M-52 9 L-30 -5 L-22 9Z M-16 9 L-34 -23 L-13 -35 L12 9Z M19 9 L-11 -43 L10 -55 L47 9Z',ink)
  }
  stamp(c,'adidas',0,leaves || bars ? 31 : 0,139,47,ink,sans,'bold')
  if (year < 1998) stamp(c,'Made in France',0,leaves ? 58 : 29,95,12,ink,serif,'normal')
}

function repeatLeaf(c: Ctx, ink: Ink) {
  const leaves = new Path2D('M-6 8 C-45 1 -57 -23 -60 -51 Q-24 -47 -13 -25 Q-15 -44 0 -65 Q15 -44 13 -25 Q24 -47 60 -51 C57 -23 45 1 6 8Z')
  shape(c,leaves,ink)
  c.save()
  c.clip(leaves)
  for (const y of [-14,-6,2]) rule(c,-65,y,65,y,paper,3.8)
  c.restore()
}

function fever(c: Ctx, h: Ctx) {
  // 2002. Three continuous burnished gold blades, with dark olive cores and
  // tapering red flame strokes. The decal crosses six neighbouring seams.
  c.scale(1.14,1.14)
  const core = 'M0 -67 Q15 -67 37 -16 L56 24 Q55 43 0 42 Q-51 44 -57 25 Q-45 3 -16 -52Z'
  shape(c,core,'#213531')
  repeat(c,3,() => {
    const blade = 'M-48 7 C-21 -28 -20 -89 27 -95 L54 -73 Q34 -73 35 -57 L48 -3 Q30 -25 18 -47 Q8 -49 -9 -29Z'
    const gold = gradient(c,['#a77121','#f8d485','#c18d40','#f6d695','#ac7326'],-37,-72,41,-23)
    shape(c,blade,gold,'#2c291e',2.1)
    shape(c,'M-47 6 Q-21 -22 -5 -61 Q-11 -32 11 -47 Q-25 -4 -47 6Z','#253d36')
    shape(c,'M-33 -12 Q-22 -33 -13 -54 Q-6 -76 18 -80 L13 -75 L35 -79 Q20 -67 23 -54 Q6 -66 12 -45 C7 -52 3 -49 -1 -30 Q-3 -43 -10 -39Z','#ad0614')
    shape(c,'M-23 -21 Q-7 -67 18 -74 Q-1 -59 6 -55 Q-14 -50 -23 -21Z','#ea1422')
    shape(c,'M-50 14 Q-4 -32 38 -69 M-39 10 Q-12 -16 3 -19',undefined,'#970718',1.8)
    shape(c,'M-32 -20 L-18 -58 L-27 -28Z M39 -51 L49 -20 L40 -41Z','#fce7bc')
  })
  shape(h,core,'#989898','#5a5a5a',1)
  c.save()
  c.rotate(-.205)
  stamp(c,'FEVERNOVA',0,-2,62,12,paper,sans,'italic bold')
  c.translate(0,20)
  c.scale(.205,.205)
  badge(c,2002,paper)
  c.restore()
}

function nameplate(c: Ctx, year: number, ink: Ink) {
  if (year === 1978 || year === 1982) {
    stamp(c,'Tango',0,-12,145,58,ink,bold)
    stamp(c,year === 1978 ? 'Durlast' : 'España',0,29,120,30,ink,serif)
  } else if (year === 1986) {
    stamp(c,'azteca',0,-13,148,49,'#941d22',bold)
    stamp(c,'México',0,27,108,30,'#8d2530',serif)
  } else if (year === 1990) {
    // Chiselled Etruscan forms of the original Italian masthead.
    shape(c,'M-55 -38 L-70 -25 L-55 -12 M-68 -25 H-57 M-51 -38 H-35 M-43 -38 V-12 M-30 -12 V-38 H-18 L-28 -24 L-15 -11 M-11 -38 L-2 -12 L8 -38 M28 -38 H17 L12 -29 L25 -21 L20 -12 H10 M45 -38 Q28 -37 32 -23 Q34 -12 46 -12 M59 -38 Q47 -27 59 -12 Q71 -27 59 -38Z',undefined,ink,5)
    stamp(c,'UNICO',0,20,139,43,ink,serif,'normal')
  } else if (year === 1994) {
    c.rotate(-.2)
    shape(c,'M-3 -47 C-68 -53 -76 12 -15 46 Q-69 -7 -3 -47Z',ink)
    stamp(c,'Questra',0,-2,153,43,ink,bold,'italic bold',4)
    stamp(c,'Questra',0,-2,153,43,paper,bold,'italic bold')
  } else {
    stamp(c,'Tricolore',0,0,148,40,inkBlue,serif,'italic bold')
    shape(c,'M-8 35 Q11 10 3 -32 Q18 0 7 15Z',inkBlue)
    shape(c,'M-9 33 Q12 20 12 -13 Q16 22 -9 33Z','#d3102a')
  }
}

function tournament(c: Ctx, year: number, ink: Ink) {
  const lines = year === 1978 ? ['Official','World Cup','1978'] :
    year === 1982 ? ['Official','World Cup Ball','1982'] :
    year === 1986 ? ['Official','World Cup Ball','1986','Ballon Officiel','Coupe du Monde'] :
    ['OFFICIAL BALL','OF THE','WORLD CUP',String(year)]
  const step = lines.length === 5 ? 21 : lines.length === 4 ? 26 : 32
  lines.forEach((line,i) => {
    const y = (i-(lines.length-1)/2)*step
    const font = year <= 1982 ? serif : sans
    stamp(c,line,0,y,124,step,ink,font)
  })
}

function pentagon(c: Ctx, year: number, id: number) {
  // Four repeats, each with separate name, competition and maker panels.
  const ink = year === 1998 ? inkBlue : print
  const role = [0,1,2,1,2,1,2,0,0,2,1,0][id]
  const angle = [0,Math.PI,1.88,0,0,-.63,.63,-1.88,0,0,0,0][id]
  c.save()
  c.rotate(angle)
  if (!role) nameplate(c,year,ink)
  else if (role === 1) tournament(c,year,ink)
  else badge(c,year,ink)
  c.restore()
}

function telstar(c: Ctx, h: Ctx, outline: Path2D, year: number, id: number) {
  const gold = year === 1970
  const ink = gold ? '#8d5611' : print
  if (id < 12) {
    shape(c,outline,gradient(c,['#181716','#100f13','#07070b'],-50,-70,45,59))
    shape(h,outline,'#888')
    if (gold && id === 2) {
      c.rotate(.63)
      stamp(c,'DURLAST',0,0,145,30,'#92753c',sans,'bold',1.8)
    }
    return
  }
  const turns: Record<number,number> = {12:0,13:Math.PI,14:-1.05,17:1.05,20:-Math.PI/2,21:Math.PI/2}
  c.rotate(turns[id] ?? 0)
  if ([12,23,26,31].includes(id)) {
    stamp(c,'TELSTAR',0,gold ? -4 : -16,163,39,ink,bold,'bold',3.2)
    if (!gold) stamp(c,'durlast',0,20,125,35,ink)
  } else if (id === 20 || id === 21) {
    const left = id === 20
    // The two hexagons share a flat edge. Align one baseline across the
    // seam instead of typesetting either half of the name independently.
    const seam = left ? 87.836 : -87.836
    stamp(c,'adidas',seam+9,0,228,72,ink)
    stamp(c,'made in france',seam+49,39,96,14,ink)
  } else if ([14,17,22,24,28,30].includes(id)) {
    const words = gold ? ['OFFICIAL','WORLD CUP','MEXICO','1970'] : ['official','world cup','1974']
    const step = gold ? 28 : 37
    words.forEach((word,k) => stamp(c,word,0,(k-(words.length-1)/2)*step,141,step+3,ink))
  } else if ([15,19,25,29].includes(id)) badge(c,year,ink)
}

function triads(c: Ctx, h: Ctx, year: number) {
  // The narrow white breaks are deliberate. Each three-armed print stops
  // just shy of the seam instead of joining the adjacent hexagon.
  const tri = new Path2D('M-23 -78 H23 A116 116 0 0 0 79 19 L56 59 A116 116 0 0 0 -56 59 L-79 19 A116 116 0 0 0 -23 -78Z')
  const ink = year === 1998 ? '#0c1e6a' : year === 1978 ? '#191618' : '#0b0d13'
  shape(c,tri,ink)
  shape(h,tri,'#9b9b9b','#626262',1.6)
  c.save()
  c.clip(tri)
  repeat(c,3,() => {
    // One inset ring on Tango, two on Questra and the French tricolour.
    if (year !== 1990) {
      shape(c,'M13 -82 A126 126 0 0 0 79 31',undefined,paper,year === 1978 ? 3.1 : 3.7)
    }
    if (year === 1986) {
      shape(c,'M-4 -53 V-34 H10 V-27 H-16 V-45 H-7 M-19 -20 H13 L2 -2 L-10 -2Z',undefined,paper,5)
      shape(c,'M-9 -70 H9 V-62 H5 V-57 H-5 V-62 H-9Z',paper)
    } else if (year === 1990) {
      shape(c,'M16 -80 A123 123 0 0 0 80 28',undefined,paper,7)
      c.save()
      c.setLineDash([1.8,3.4])
      shape(c,'M16 -80 A123 123 0 0 0 80 28',undefined,ink,5.2)
      c.restore()
      // Three lions share a continuous striped mane.
      shape(c,'M-14 -48 L-5 -45 L0 -49 L5 -45 L14 -48 L11 -38 L16 -31 L8 -19 L0 -11 L-8 -19 L-16 -31 L-11 -38Z',paper)
      shape(c,'M-11 -38 L-4 -35 L-5 -32 L-9 -33Z M11 -38 L4 -35 L5 -32 L9 -33Z M-4 -30 H4 L0 -25Z',ink)
      shape(c,'M-12 -30 L-5 -24 L-10 -23 M12 -30 L5 -24 L10 -23 M-3 -23 Q0 -20 3 -23',undefined,ink,2)
      for (let k=-2;k<=2;k++) rule(c,k*3,-17,k*6,-4,paper,2.2)
    } else if (year === 1994) {
      shape(c,'M4 -81 A135 135 0 0 0 74 40',undefined,paper,2.4)
      shape(c,star(-5,-26,8,.4,8),paper)
      circle(c,-5,-26,4.1,ink)
      circle(c,7,-36,3.7,paper)
      shape(c,'M0 -34 Q7 -34 14 -42 Q7 -32 0 -34Z',paper)
      const rand = randomSequence(491)
      for (let k=0;k<34;k++) {
        const x=(rand()-.5)*21
        circle(c,x,.55*x-2+(rand()-.5)*6,rand()*1.5+.45,paper)
      }
      for (const [x,y] of [[-3,-44],[8,-17],[-19,-13]]) shape(c,star(x,y,3.3,.2,4),paper)
    } else if (year === 1998) {
      shape(c,'M3 -80 Q-19 -36 -6 -31 Q6 -27 14 -10 C14 -30 4 -48 3 -80Z',paper)
      shape(c,'M2 -75 Q-16 -41 -8 -34 L7 -23 Q2 -44 2 -75Z','#e31131')
      shape(c,'M-19 -24 Q-13 -22 2 -10 Q-3 -21 -17 -30Z','#2d7eb7')
      shape(c,'M-16 -10 L-3 -12 L-11 -3Z M2 -17 L17 -8 L4 -8Z',paper)
    }
  })
  if (year === 1986) shape(c,star(0,0,24,0,3),ink,paper,4)
  c.restore()
}

function lace(c: Ctx, h: Ctx, year: number, wide: boolean) {
  const count = wide ? 8 : year === 1934 ? 7 : year === 1938 ? 8 : 6
  const strap = wide ? 16 : year === 1930 ? 13 : 10
  const cord = year === 1930 ? wide ? ['#371b12','#9e6335','#e3ab67','#603817'] :
    ['#361f16','#93572e','#c99153','#633116'] : ['#65402c','#ccb28b','#fff6df','#b09166']
  // The outer slit is pinched at both ends, with separate reinforced holes.
  const slit = 'M0 -65 C-16 -65 -10 31 -6 55 Q0 76 6 54 C10 31 16 -65 0 -65Z'
  shape(c,slit,'#361a0ea6','#eab47573',2.3)
  shape(c,'M0 -58 Q-3 13 1 58',undefined,'#21100b',5)
  shape(h,slit,'#404040')
  for (let k=0;k<count;k++) {
    const y = -49 + 98*k/(count-1)
    const slant = year === 1930 ? (k%2 ? 2 : -1) : k%2 ? 3.4 : -2.1
    const dx = strap + Math.cos(k*2)
    for (const sign of [-1,1]) {
      const py=y+(sign>0 ? slant : 0)
      circle(c,sign*dx,py,5.7,'#dda468')
      circle(c,sign*dx,py,4.5,'#2e1209')
      circle(h,sign*dx,py,5,'#141414')
    }
    const tie = `M${-dx} ${y} C-7 ${y-3} 7 ${y+slant+3} ${dx} ${y+slant}`
    shape(c,tie,undefined,'#180701ae',10.5)
    shape(c,tie,undefined,gradient(c,cord,0,y+5,0,y-4),year === 1930 ? 8.5 : 6.5)
    shape(h,tie,undefined,'#f8f8f8',8)
    c.save()
    c.setLineDash([.6,2.6])
    shape(c,tie,undefined,'#5c32196b',4)
    c.restore()
  }
}

function crackPrint(c: Ctx, id: number, ink: Ink) {
  if (id < 6) {
    // The 1962 Chilean maker's mark is an almond, with a very large central A.
    shape(c,'M-42 -17 Q-59 -17 -73 1 Q-59 18 -42 18 L-42 5 L-49 7 Q-62 0 -49 -6 L-42 -5Z M-39 -18 L-37 21 L-29 25 L-30 7 L-22 26 L-12 30 L-23 2 Q-4 -8 -14 -27 L-24 -26 Q-14 -11 -30 -6 L-31 -20Z',ink)
    shape(c,'M-14 29 L-3 -29 H5 L16 29 L6 31 L4 14 H-4 L-5 31Z',ink)
    shape(c,'M-3 4 L1 -12 L3 4Z','#bb7045')
    shape(c,'M39 -17 C36 -33 14 -28 15 2 Q16 34 36 20 L39 8 L30 7 Q23 18 24 -1 Q24 -20 30 -13 L30 -8 L39 -9Z M42 -17 V18 L50 15 V4 L61 10 L68 6 L55 0 L68 -5 L60 -10 L50 -4 V-14Z',ink)
  } else if (id === 7 || id === 11) {
    circle(c,0,0,37,ink)
    circle(c,0,0,33,'#c58152')
    stamp(c,'CAMPEONATO MUNDIAL DE FUTBOL',0,-1,153,16,ink)
    stamp(c,'1962',0,20,64,16,ink)
  } else if (id === 10 || id === 13) {
    stamp(c,'FABRICANTE',0,-14,113,23,ink)
    stamp(c,'C. ZAMORA H.',0,13,148,27,ink,bold)
  } else {
    stamp(c,'MODELO',0,-20,112,20,ink)
    stamp(c,'Nº 607',0,0,110,22,ink,bold)
    stamp(c,'INDUSTRIAL',0,20,118,19,ink)
  }
}

function leatherPrint(c: Ctx, year: number, id: number) {
  const ink = year === 1958 ? '#1a2223' : '#301916'
  c.rotate(-Math.PI/2)
  switch (year) {
    case 1966:
      if (!id) stamp(c,'Slazenger',0,-1,169,40,ink,serif)
      if (id === 1 || id === 3) stamp(c,id === 1 ? '2' : '5',0,0,95,90,ink,bold)
      if (id === 4) {
        for(let i=0; i<4; i++) shape(c,star(i*26-39,-13,9),ink)
        stamp(c,'CHALLENGE',0,8,161,26,ink)
      }
      break
    case 1962:
      crackPrint(c,id,ink)
      break
    case 1958:
      if (!id) {
        stamp(c,'VM',-55,0,43,33,ink,bold)
        stamp(c,'bollen',-6,1,67,25,ink,serif,'italic')
        stamp(c,'1958',55,0,53,28,ink,bold)
      } else if (id === 1 || id === 2) {
        stamp(c,id === 1 ? 'TOP-' : 'STAR',0,0,134,61,ink,bold)
      } else if (id === 3) {
        stamp(c,'VALD AV',0,-9,114,16,ink)
        stamp(c,'FIFA:S VM-KOMMITTÉ',0,7,132,14,ink)
      }
      break
    case 1954:
      if (!id) stamp(c,'SWISS WORLD',0,1,161,32,ink,serif)
      if (id === 1) stamp(c,'CHAMPION',0,0,155,33,ink,serif)
      if (id === 2) stamp(c,'MATCH-BALL',0,0,147,27,ink,sans,'normal')
      break
    case 1950:
      if (!id) {
        stamp(c,'Superball',0,-6,138,36,ink,serif,'italic bold')
        shape(c,'M-52 -20 Q10 -40 62 -17 Q83 8 38 9',undefined,ink,2.3)
        stamp(c,'PATENTEADA',0,15,121,12,ink)
      } else if (id === 1) {
        stamp(c,'DUPLO T',0,-6,146,37,ink,bold)
        stamp(c,'INDUSTRIA BRASILEIRA',0,16,144,13,ink)
      }
      break
    case 1938:
      if (id === 0 || id === 3) stamp(c,'COUPE DU MONDE',0,0,161,44,ink)
      if (id === 2 || id === 4) stamp(c,'ALLEN OFFICIEL',0,0,160,44,ink)
      break
    case 1934:
      if (id === 0 || id === 3) stamp(c,'E.C.A.S.   ROMA',0,0,129,20,ink,serif)
      if (id === 2 || id === 4) {
        stamp(c,'FEDERALE 102',0,-6,157,30,ink,bold)
        shape(c,'M-15 20 L0 4 L15 20Z',undefined,ink,1.8)
        shape(c,'M-21 13 L1 8 L5 13 L-1 21 L1 13Z',ink)
      }
      break
  }
}

function historic(c: Ctx, h: Ctx, panel: Panel, year: number, id: number, outline: Path2D) {
  const wide = year === 1930 && id === 0 && panel.kind === 'lace'
  const colors = year === 1966 ? ['#a52509','#e6490c','#d03408'] :
    year === 1962 ? ['#88451f','#ce8154','#ad602d'] :
    year === 1958 ? ['#bd802c','#edbd57','#e2af4e'] :
    year === 1954 ? ['#c4891f','#eec043','#d7a122'] :
    year === 1950 ? ['#885128','#cf8f55','#ae6029'] :
    year === 1938 ? ['#773819','#c18445','#a76337'] :
    year === 1934 ? ['#612717','#a95729','#b7622e'] :
    wide ? ['#39261e','#74442b','#663119'] : ['#58361d','#99602e','#804522']
  const rand = randomSequence(year * 20 + id)
  shape(c,outline,gradient(c,colors,-63,-13,65,24))
  c.save()
  c.globalAlpha = .045 + .13*rand()
  shape(c,outline,id%3 === 0 ? '#ffcc78' : '#592815')
  c.restore()
  for (let k=0;k<46;k++) {
    const x=rand()*170-85, y=rand()*180-90
    rule(c,x,y,x+3+rand()*9,y+rand()*2-1,k%2 ? '#5522112b':'#ffdb9033',rand()*.7+.45)
  }
  shape(c,outline,undefined,'#3f120e22',14)
  shape(c,outline,undefined,'#34100b35',8)
  if (panel.kind === 'lace') {
    lace(c,h,year,wide)
  } else {
    leatherPrint(c,year,id)
    if ((year === 1966 && id === 2) || (year >= 1950 && id === 5 && year !== 1966)) {
      circle(c,0,0,7.5,'#f2a650')
      circle(c,0,0,6.5,'#6d3014')
      circle(c,0,0,4.3,'#bd632c')
      circle(c,0,0,2.7,'#231310')
      circle(h,0,0,5.2,'#151515')
    }
  }
}

export type Decal = { x: number; y: number; turn: number; size: number }

export function paintPanel(c: Ctx, h: Ctx, outline: Path2D, panel: Panel, year: number,
                           id: number, radius: number, grain: HTMLCanvasElement, decals: Decal[]) {
  const old = year < 1970
  const base = old ? '#ba6232' : year === 1970 ? '#faf4e1' : year === 1978 ? '#fff8e9' :
    year === 2002 ? '#fffff5' : '#f4f8ff'
  c.fillStyle = base
  h.fillStyle = '#929292'
  c.fillRect(-115,-115,230,230)
  h.fillRect(-115,-115,230,230)
  c.save()
  h.save()
  if (old) historic(c,h,panel,year,id,outline)
  else if (year >= 2006) paintModern(c,h,outline,panel,year,id)
  else if (year === 2002) {
    for (const {x,y,turn,size} of decals) {
      for (const ctx of [c,h]) {
        ctx.save()
        ctx.translate(x,y)
        ctx.rotate(turn)
        ctx.scale(size,size)
      }
      fever(c,h)
      c.restore()
      h.restore()
    }
  }
  else if (year >= 1978 && panel.points.length === 6) triads(c,h,year)
  else if (year >= 1978) pentagon(c,year,id)
  else telstar(c,h,outline,year,id)
  c.restore()
  h.restore()

  for (const ctx of [c,h]) {
    ctx.save()
    const step = (year < 2006 ? .36 : .61) / radius
    ctx.scale(step,step)
    ctx.fillStyle = ctx.createPattern(grain,'repeat')!
    ctx.globalAlpha = ctx === h ? .78 : old ? .21 : .135
    ctx.fillRect(-500,-500,1000,1000)
    ctx.restore()
  }

  // Two nested rolls of light and occlusion follow the actual seam.
  const px = 1 / radius
  if (year >= 2006) {
    shape(c,outline,undefined,'#6e778433',.8*px)
    shape(h,outline,undefined,'#777',px)
    return
  }
  shape(c,outline,undefined,old ? '#38100656' : '#38425d19',5*px)
  shape(c,outline,undefined,old ? '#ffdb9b8a' : '#ffffffa0',3.7*px)
  shape(c,outline,undefined,old ? '#431610' : '#423e485a',(old ? 2.4 : .84)*px)
  shape(h,outline,undefined,'#d2d2d2',4*px)
  shape(h,outline,undefined,'#272727',1.7*px)
  c.setLineDash([1.22*px,1.06*px])
  shape(c,outline,undefined,old ? '#33171490' : '#1519324a',(old ? 2.6 : 1.6)*px)
}
