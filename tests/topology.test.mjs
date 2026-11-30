import assert from 'node:assert/strict'
import test from 'node:test'
import { computeEdgeGeometry } from '../src/lib/layout.ts'
import { computeTopologyLayout } from '../src/lib/topology.ts'

const edge = (fromId, toId) => ({ fromId, toId })
const arrange = (ids, edges) => computeTopologyLayout(ids, edges, 1200, 1200)

function crossingCount(positions, edges) {
  const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  let total = 0
  for (const [index, { fromId, toId }] of edges.entries()) {
    const a = positions[fromId]
    const b = positions[toId]
    for (const other of edges.slice(index + 1)) {
      const c = positions[other.fromId]
      const d = positions[other.toId]
      if (turn(a, b, c) * turn(a, b, d) < -0.001 && turn(c, d, a) * turn(c, d, b) < -0.001) total++
    }
  }
  return total
}

test('centers the highest-degree node and spreads branches in rings', () => {
  const edges = [edge('hub', 'A'), edge('hub', 'B'), edge('hub', 'C'), edge('B', 'D'), edge('B', 'E')]
  const { positions } = arrange(['A', 'hub', 'B', 'C', 'D', 'E'], [...edges, edge('hub', 'A'), edge('C', 'missing')])
  // Both branch nodes have three neighbors; the original node order breaks the tie.
  assert.deepEqual(positions.hub, { x: 600, y: 600 })
  const radius = (id) => Math.round(Math.hypot(positions[id].x - 600, positions[id].y - 600))
  assert.equal(radius('A'), radius('B'))
  assert.ok(radius('D') > radius('B'))
  assert.equal(crossingCount(positions, edges), 0)
})

test('lays out a cycle without crossings or a link running through the hub', () => {
  const edges = [edge('A', 'B'), edge('B', 'C'), edge('C', 'D'), edge('D', 'A')]
  const { positions } = arrange(['A', 'B', 'C', 'D'], edges)
  assert.equal(crossingCount(positions, edges), 0)
  const { A, B, C, D } = positions
  for (const p of [B, D]) {
    const distanceToLine = Math.abs((C.x - p.x) * (p.y - A.y) - (C.y - p.y) * (p.x - A.x)) / Math.hypot(C.x - p.x, C.y - p.y)
    assert.ok(distanceToLine > 60)
  }
})

test('avoids the diagonal crossing of a four-node circular layout for K4', () => {
  const edges = [edge('A', 'B'), edge('A', 'C'), edge('A', 'D'), edge('B', 'C'), edge('B', 'D'), edge('C', 'D')]
  const ids = ['A', 'B', 'C', 'D']
  const circle = { A: { x: 600, y: 100 }, B: { x: 1100, y: 600 }, C: { x: 600, y: 1100 }, D: { x: 100, y: 600 } }
  assert.equal(crossingCount(circle, edges), 1)
  const result = arrange(ids, edges)
  assert.equal(crossingCount(result.positions, edges), 0)
  assert.deepEqual(result, arrange(ids, edges))
})

test('separates disconnected groups and omits isolated or invalid nodes', () => {
  const { positions, nodeSizes } = arrange(['A', 'B', 'C', 'D', 'E', 'F'], [
    edge('A', 'B'), edge('C', 'D'), edge('E', 'missing'), edge('F', 'F'),
  ])
  assert.deepEqual(Object.keys(positions), ['A', 'B', 'C', 'D'])
  assert.ok(positions.B.x + nodeSizes.get('B') / 2 < positions.C.x - nodeSizes.get('C') / 2)
  assert.equal(positions.A.y, positions.B.y)
  assert.equal(positions.C.y, positions.D.y)
})

test('routes single topology links straight while keeping parallel links distinct', () => {
  const a = { x: 100, y: 250 }
  const b = { x: 500, y: 250 }
  const single = computeEdgeGeometry(a, b, 50, 50, 0, 1, 200, 'topology')
  assert.equal(single.cy, a.y)
  assert.equal(single.sy, a.y)
  assert.equal(single.ey, a.y)
  assert.ok(computeEdgeGeometry(a, b, 50, 50, 0, 2, 0, 'topology').cy < a.y)
  assert.ok(computeEdgeGeometry(a, b, 50, 50, 1, 2, 0, 'topology').cy > a.y)
  assert.notEqual(computeEdgeGeometry(a, b, 50, 50, 0, 1).cy, a.y)
})
