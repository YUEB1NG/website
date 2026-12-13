import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { editions, makeMatchBall } from '../src/matchballs.ts'

// Exercise the actual mesh builder in Node. The canvas stand-ins intentionally
// skip painting. Assess colour and relief in a WebGL browser.
function installCanvas(t) {
  const previous = [globalThis.document, globalThis.Path2D]
  const noop = () => {}
  const context = new Proxy({
    createLinearGradient: () => ({addColorStop: noop}),
  }, {get: (object,key) => object[key] ?? noop})
  globalThis.document = {createElement: () => ({getContext: () => context})}
  globalThis.Path2D = class {
    arc() {}
    moveTo() {}
    lineTo() {}
    closePath() {}
  }
  t.after(() => {
    for (const [i,key] of ['document','Path2D'].entries()) {
      if (previous[i] === undefined) delete globalThis[key]
      else globalThis[key] = previous[i]
    }
  })
}

test('Main editions descend to both halves of the 1930 final', () => {
  assert.deepEqual(editions.map(e => e.year), [
    2026, 2022, 2018, 2014, 2010, 2006, 2002, 1998, 1994, 1990,
    1986, 1982, 1978, 1974, 1970, 1966, 1962, 1958, 1954, 1950,
    1938, 1934, 1930, 1930,
  ])
  assert.deepEqual(editions.slice(-2).map(e => e.name), ['Tiento','T-model'])
  assert.equal(new Set(editions.map(e => e.name)).size, editions.length)
})

test('All panel shells are closed, outward, and individually disposable', t => {
  installCanvas(t)
  const counts = [4,20,6,6,8,14,32,32,32,32,32,32,32,32,32,25,18,24,18,12,13,13,12,11]
  const seen = new WeakSet()
  for (const [i, edition] of editions.entries()) {
    const root = makeMatchBall(i)
    assert.equal(root.userData.edition, edition)
    assert.equal(root.userData.panelCount, counts[i])
    assert.equal(root.children.length,1)
    const {geometry, material} = root.children[0]
    assert.ok(material.isMeshStandardMaterial && !material.transparent)
    assert.ok(material.map.isCanvasTexture && material.bumpMap.isCanvasTexture)
    const {position, normal, uv} = geometry.attributes
    const a = new Vector3(), b = a.clone(), c = a.clone()
    const keys = []
    for (let k = 0; k < position.count; k++) {
      a.fromBufferAttribute(position,k)
      assert.ok(a.length() <= 1.000001 && a.length() >= .98, edition.name)
      assert.ok(a.dot(b.fromBufferAttribute(normal,k)) > 0, edition.name)
      assert.ok(uv.getX(k) >= 0 && uv.getX(k) <= 1 && uv.getY(k) >= 0 && uv.getY(k) <= 1)
      keys.push(a.toArray().map(n => Math.round(n*1e5)).join())
    }
    // A cut has separate UV vertices on opposite panels. Weld by position
    // before checking that every edge has exactly two opposite windings.
    const ids = new Map()
    const weld = keys.map(key => {
      if (!ids.has(key)) ids.set(key, ids.size)
      return ids.get(key)
    })
    const edges = new Set()
    const checkEdge = (p,q) => {
      const forward = weld[p] * ids.size + weld[q]
      const back = weld[q] * ids.size + weld[p]
      assert.ok(!edges.has(forward), edition.name)
      if (!edges.delete(back)) edges.add(forward)
    }
    const index = geometry.index.array
    for (let k=0;k<index.length;k+=3) {
      const p = index[k], q = index[k+1], r = index[k+2]
      a.fromBufferAttribute(position,p)
      b.fromBufferAttribute(position,q).sub(a)
      c.fromBufferAttribute(position,r).sub(a)
      assert.ok(a.dot(b.cross(c)) > 1e-11, edition.name)
      checkEdge(p,q)
      checkEdge(q,r)
      checkEdge(r,p)
    }
    assert.equal(edges.size,0,edition.name)
    assert.equal(ids.size-index.length/6,2,edition.name)
    for (const resource of [material.map, material.bumpMap, material, geometry]) {
      assert.ok(!seen.has(resource))
      seen.add(resource)
      resource.dispose()
    }
  }
})
