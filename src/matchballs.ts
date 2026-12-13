import * as THREE from 'three'
import { panelsFor, type Panel } from './ball-art-panels.ts'
import { paintPanel, leatherGrain, type Decal } from './ball-art-paint.ts'

/** Tournament editions, including the two halves of the 1930 final.
 * Graphics and seams are authored separately, so prints can cross panel cuts. */
export const editions: readonly { year: number; name: string }[] = [
  {year: 2026, name: 'Trionda'},
  {year: 2022, name: 'Al Rihla'},
  {year: 2018, name: 'Telstar 18'},
  {year: 2014, name: 'Brazuca'},
  {year: 2010, name: 'Jabulani'},
  {year: 2006, name: '+Teamgeist'},
  {year: 2002, name: 'Fevernova'},
  {year: 1998, name: 'Tricolore'},
  {year: 1994, name: 'Questra'},
  {year: 1990, name: 'Etrusco Unico'},
  {year: 1986, name: 'Azteca'},
  {year: 1982, name: 'Tango España'},
  {year: 1978, name: 'Tango Durlast'},
  {year: 1974, name: 'Telstar Durlast'},
  {year: 1970, name: 'Telstar'},
  {year: 1966, name: 'Challenge 4-Star'},
  {year: 1962, name: 'Crack'},
  {year: 1958, name: 'Top Star'},
  {year: 1954, name: 'Swiss World Champion'},
  {year: 1950, name: 'Duplo T'},
  {year: 1938, name: 'Allen'},
  {year: 1934, name: 'Federale 102'},
  {year: 1930, name: 'Tiento'},
  {year: 1930, name: 'T-model'},
]

const V = THREE.Vector3
const scale = 226 // Artwork is in units of 1/100th of each panel's angular radius.

function atlas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d', {alpha: false})!
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  return {context, texture}
}

export function frame(panel: Panel) {
  const points = panel.points
  const n = points.reduce((v,p) => v.add(p.clone().normalize()), new V()).normalize()
  const right = new V().crossVectors(panel.up ?? points[0], n).normalize()
  const up = new V().crossVectors(n, right)
  const angle = (p: THREE.Vector3) => Math.atan2(p.dot(right), p.dot(up))
  points.sort((a, b) => angle(a) - angle(b))
  const radius = Math.max(...points.map(p => n.angleTo(p)))
  return { n, up, right, radius }
}

function edge(a: THREE.Vector3, b: THREE.Vector3, year: number, count: number) {
  const curve = year === 2026 ? .195 : year === 2014 ? .185 :
    year === 2018 ? .105 : year === 2010 ? .092 : year === 2006 ? .062 : 0
  const strip = year < 1970 && year !== 1962
  const base = a.clone().normalize()
  const tip = b.clone().normalize()
  const side = new V().crossVectors(base, tip).normalize()
  const span = a.distanceTo(b)
  const steps = strip ? Math.round(span * (year === 1966 ? 10 : year === 1954 || count === 13 ? 9 : 8))
    : year === 2026 ? 38 : year === 2014 || year === 2018 ? 24 : year === 2010 ? 22 :
      year >= 2006 || year === 1962 ? 12 : 7
  const result: THREE.Vector3[] = []
  for (let k = 0; k < steps; k++) {
    const t = k / steps
    const p = strip ? a.clone().lerp(b, t) : base.clone().lerp(tip, t).normalize()
    if (curve) p.addScaledVector(side, curve * Math.sin(2 * Math.PI * t))
    if (strip && span === 2 && (count === 11 || year === 1954)) {
      for (const axis of [0, 1, 2]) {
        const c = a.getComponent(axis)
        if (c === b.getComponent(axis) && Math.abs(c) < .99) {
          // Stepped cuts and sawtooth edging on the earliest hand-sewn leather.
          const wave = count === 11 ? .17 * Math.tanh(Math.cos(2 * Math.PI * t) * 1.8)
            * Math.sin(Math.PI * t) : .027 * Math.sin(k * Math.PI / 2)
          p.setComponent(axis, c + wave)
        }
      }
    }
    result.push(p.normalize())
  }
  return result
}

// The same camera basis is used by the print workshop and the physical shell.
export function printBasis(year: number, first: ReturnType<typeof frame>) {
  let {n, up} = first
  if (year === 2014 || year === 2026) {
    n = new V(1,1,-1).normalize()
    up = new V(0,-1,0)
  } else if (year === 2010 || year === 2022) {
    up = new V(0,1,0)
  }
  const right = new V().crossVectors(up,n).normalize()
  return new THREE.Matrix4().makeBasis(right,new V().crossVectors(n,right),n).transpose()
}

export function makeMatchBall(i: number): THREE.Group {
  const edition = editions[i]
  if (!edition) throw new RangeError('Unknown match ball edition')
  const {year} = edition
  const panels = panelsFor(year, edition.name === 'T-model')
  const frames = panels.map(frame)
  const targets = year === 2002 ? frames.filter((_, i) => panels[i].kind === 'fever') : []
  const count = panels.length
  const cols = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)
  const pitch = Math.floor((year >= 2006 ? 1280 : 896) / cols)
  const w = pitch * cols, h = pitch * rows
  const albedo = atlas(w, h), relief = atlas(w, h)
  albedo.texture.colorSpace = THREE.SRGBColorSpace
  const grain = leatherGrain(year)
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  const depth = year < 1970 ? .014 : year < 2006 ? .008 : .00125
  const rings = count === 4 ? 21 : count <= 8 ? 16 : count <= 20 ? 10 : 7
  const front = year === 2002 ? panels.findIndex(p => p.kind === 'fever') :
    year === 1970 || year === 1974 ? 12 :
    year === 1966 ? 2 : year === 1958 || year === 1954 ? 1 :
    year < 1950 ? panels.findIndex(p => p.kind === 'lace') : 0
  let view = new THREE.Matrix4()

  // Radiate rings along great circles. The last few rings concentrate vertices
  // into a rolled shoulder and a recessed seam. No overlaid line meshes.
  panels.forEach((panel, j) => {
    const {n, up, right, radius} = frames[j]
    if (j === front) view = printBasis(year,frames[j])
    const ox = (j % cols + .5) * pitch, oy = (Math.floor(j / cols) + .5) * pitch
    const points = panel.points
    const rim = points.flatMap((a, k) => edge(a, points[(k+1) % points.length], year, count))
    const outline = new Path2D()
    const center = positions.length / 3
    positions.push(n.x, n.y, n.z)
    uvs.push(ox / w, 1 - oy / h)

    for (const [k, p] of rim.entries()) {
      const angle = n.angleTo(p)
      const dir = p.clone().addScaledVector(n, -p.dot(n)).normalize()
      const x = dir.dot(right) * 100 * angle / radius
      const y = -dir.dot(up) * 100 * angle / radius
      if (!k) outline.moveTo(x,y)
      else outline.lineTo(x,y)
      let here = center + 1 + k * rings
      let next = center + 1 + (k + 1) % rim.length * rings
      indices.push(center, next, here)
      for (let r = 1; r <= rings; r++, here++, next++) {
        const d = rings - r
        const f = d === 0 ? 1 : d === 1 ? 1 - depth / radius :
          (1 - 3.5 * depth / radius) * r / (rings-2)
        const size = 1 - depth * (d === 0 ? 1 : d === 1 ? .27 : d === 2 ? .035 : 0)
        const radial = Math.cos(angle * f) * size, tangential = Math.sin(angle * f) * size
        positions.push(n.x*radial + dir.x*tangential, n.y*radial + dir.y*tangential, n.z*radial + dir.z*tangential)
        uvs.push((ox + x*f*pitch/scale) / w, 1 - (oy + y*f*pitch/scale) / h)
        if (r > 1) indices.push(here-1, next-1, here, here, next-1, next)
      }
    }
    outline.closePath()
    for (const ctx of [albedo.context, relief.context]) {
      ctx.save()
      ctx.translate(ox,oy)
      ctx.scale(pitch / scale, pitch / scale)
      ctx.beginPath()
      ctx.rect(-scale/2,-scale/2,scale,scale)
      ctx.clip()
      ctx.lineJoin = ctx.lineCap = 'round'
    }
    // Parallel transport the four 2002 motifs across the surrounding panels.
    const decals: Decal[] = []
    for (const src of targets) {
      const angle = n.angleTo(src.n)
      if (angle > src.radius * 1.7 + radius) continue
      const local = src.right.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(src.n,n))
      const offset = angle < 1e-5 ? 0 : 100 * angle / (Math.sin(angle) * radius)
      decals.push({
        x: offset * src.n.dot(right), y: -offset * src.n.dot(up),
        turn: Math.atan2(-local.dot(up),local.dot(right)), size: 1.84 * src.radius / radius,
      })
    }
    paintPanel(albedo.context, relief.context, outline, panel, year, j, radius, grain, decals)
    albedo.context.restore()
    relief.context.restore()
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.applyMatrix4(view)
  if(year === 1958) geometry.rotateX(.430)
  if(year >= 1970 && year <= 1998) geometry.rotateX(year <= 1974 ? -.50 : -.42)
  geometry.rotateZ(year >= 2006 ? -.042 : year === 2002 ? -.28 : year < 1970 ? -1.48 : -.08)
  geometry.rotateY(-.095)
  geometry.rotateX(year === 2014 || year === 2026 ? -.106 : year >= 2006 ? .014 : .09)
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({
    map: albedo.texture,
    bumpMap: relief.texture,
    bumpScale: year < 1970 ? .009 : .004,
    roughness: year < 1970 ? .65 : year < 2006 ? .49 : .53,
    metalness: .015,
  })
  const group = new THREE.Group()
  group.name = edition.name
  group.userData = { edition, panelCount: count }
  group.add(new THREE.Mesh(geometry, material))
  return group
}
