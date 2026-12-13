import { Vector3 as V } from 'three'

/** Each boundary is a spherical polygon. Adjacent panels share the same edge
 * directions in reverse order, including the undulating thermobonded cuts. */
export type Panel = {
  points: V[]
  up?: V
  kind?: 'strip' | 'lace' | 'fever' | 'bridge'
}

const signs = [1, -1]
const axes = [new V(1, 0, 0), new V(0, 1, 0), new V(0, 0, 1)]
const corners = signs.flatMap(x => signs.flatMap(y => signs.map(z => new V(x, y, z))))
const poles = axes.flatMap(a => [a, a.clone().negate()])

function triangles(): Panel[] {
  return corners.map(v => ({ points: axes.map(a => a.clone().multiply(v)) }))
}

function cubes(): Panel[] {
  return poles.map(n => ({ points: corners.filter(p => n.dot(p) === 1) }))
}

// Truncate the octahedron, varying opposite cuts for the double-ended 2006 panels.
function teamgeist(): Panel[] {
  function cut(a: V, b: V) {
    const across = Math.abs(a.x * b.y + a.y * b.z + a.z * b.x)
    return a.clone().addScaledVector(b, across ? .9 : .37)
  }
  const caps = poles.map(a => ({
    points: poles.filter(b => !a.dot(b)).map(b => cut(a, b)),
    up: poles.find(b => Math.abs(a.x * b.y + a.y * b.z + a.z * b.x) === 1),
  }))
  const joins = triangles().map(({points}) => ({
    points: points.flatMap(a => points.filter(b => a !== b).map(b => cut(a, b))),
  }))
  return [...caps, ...joins]
}

function rihla(): Panel[] {
  // The eight triangular sails meet twelve elongated six-sided inserts.
  const sails = corners.map(v => ({
    points: axes.map(a => a.clone().multiply(v).addScaledVector(v, .22)),
  }))
  const inserts: Panel[] = []
  corners.forEach((a, i) => {
    for (let j = i + 1; j < 8; j++) {
      const b = corners[j]
      if (a.dot(b) !== 1) continue
      const pair = [0,1,2].filter(k => a.getComponent(k) === b.getComponent(k))
      const points = pair.flatMap(k => [
        axes[k].clone().multiply(a), sails[i].points[k], sails[j].points[k],
      ])
      inserts.push({ points, up: points[0] })
    }
  })
  return [...sails, ...inserts]
}

function crack(): Panel[] {
  function capPoint(n: V, c: V) {
    const up = axes[(poles.findIndex(a => a.equals(n)) >> 1) + 1] ?? axes[0]
    const across = new V().crossVectors(up, n)
    return n.clone().multiplyScalar(2.04).addScaledVector(up, 1.22 * c.dot(up))
      .addScaledVector(across, .8 * c.dot(across))
  }
  const caps = poles.map((n, i) => ({
    points: corners.filter(c => c.dot(n) > 0).map(c => capPoint(n,c)),
    up: axes[(Math.floor(i / 2) + 1) % 3],
  }))
  const bridges: Panel[] = []
  corners.forEach(c => {
    axes.forEach(a => {
      if (c.dot(a) !== 1) return
      const d = c.clone().addScaledVector(a, -2)
      const edge = axes.filter(n => n !== a).flatMap(n =>
        [c,d].map(v => capPoint(n.clone().multiply(v),v)))
      bridges.push({ kind: 'bridge', points: [c,d,...edge], up: c })
    })
  })
  return [...caps, ...bridges]
}

function classic(): Panel[] {
  const phi = (1 + Math.sqrt(5)) / 2
  const verts = signs.flatMap(a => signs.flatMap(b => [
    new V(0, a, b * phi), new V(a, b * phi, 0), new V(b * phi, 0, a),
  ]))
  const adjacent = (a: V, b: V) => Math.abs(a.distanceToSquared(b) - 4) < .001
  const cut = (a: V, b: V) => a.clone().multiplyScalar(2).add(b)
  const patches: Panel[] = verts.map(a => ({
    points: verts.filter(b => adjacent(a, b)).map(b => cut(a, b)),
  }))
  for (const [i, a] of verts.entries()) {
    for (let j = i + 1; j < 12; j++) {
      const b = verts[j]
      if (!adjacent(a, b)) continue
      for (let k = j + 1; k < 12; k++) {
        const c = verts[k]
        if (!adjacent(a, c) || !adjacent(b, c)) continue
        const n = a.clone().add(b).add(c)
        patches.push({
          points: [cut(a,b), cut(b,a), cut(b,c), cut(c,b), cut(c,a), cut(a,c)],
          // Put a triad tip halfway along a hexagon-to-hexagon edge.
          up: a.clone().add(b),
          kind: Math.abs(n.x * n.y * n.z) > .01 && n.x * n.y * n.z > 0 ? 'fever' : undefined,
        })
      }
    }
  }
  return patches
}

function strips(year: number, tModel: boolean): Panel[] {
  const patches: Panel[] = []
  for (const [i, n] of poles.entries()) {
    const split = year === 1966 || year === 1958
    const count = tModel && !i ? 1 : split || year === 1954 ||
      (!i && year >= 1934 && year < 1950) ? 3 : 2
    const up = axes[(Math.floor(i / 2) + 1) % 3]
    const across = new V().crossVectors(up, n)
    // Top Star and Challenge split only the middle band. The 1966 valve
    // occupies a separate shorter section between two others.
    const width = year === 1966 ? .4 : .375
    const cut = (j: number) => split ? [-1,-width,width,1][j] : 2 * j / count - 1
    const corner = (u: number, v: number) => n.clone().addScaledVector(across, u).addScaledVector(up, v)
    for (let j = 0; j < count; j++) {
      const a = cut(j), b = cut(j + 1)
      const lengths = split && j === 1 ? (!i && year === 1966 ? [-1,-.3,.3,1] : [-1,0,1]) : [-1,1]
      for (let k=1; k<lengths.length; k++) {
        const l = lengths[k-1], r = lengths[k]
        patches.push({
          points: [corner(a,l), corner(b,l), corner(b,r), corner(a,r)], up,
          kind: !i && j === Math.floor(count / 2) && year < 1950 ? 'lace' : 'strip',
        })
      }
    }
  }
  return patches
}

export function panelsFor(year: number, tModel: boolean): Panel[] {
  switch (year) {
    case 2026: {
      const v = corners.filter(p => p.x * p.y * p.z < 0)
      return v.map(n => ({points: v.filter(p => p !== n)}))
    }
    case 2022: return rihla()
    case 2018:
    case 2014: return cubes()
    case 2010: return triangles()
    case 2006: return teamgeist()
    case 1962: return crack()
    default: return year >= 1970 ? classic() : strips(year, tModel)
  }
}
