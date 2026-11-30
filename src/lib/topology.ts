import type { Point } from '@/lib/layout'
import type { ConnectionEdge } from '@/types/chart'

type Link = Pick<ConnectionEdge, 'fromId' | 'toId'>
type Node = { id: string; depth: number; children: Node[]; weight: number }

const TAU = 2 * Math.PI

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

function crosses(a: Point, b: Point, c: Point, d: Point) {
  const side = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const separates = (x: number, y: number) => (x > 0.001 && y < -0.001) || (y > 0.001 && x < -0.001)
  return separates(side(a, b, c), side(a, b, d)) && separates(side(c, d, a), side(c, d, b))
}

function improveOrdering(nodes: Node[], links: Link[], positions: Record<string, Point>, center: Point, gap: number) {
  // Bound the pairwise scoring cost; large components still get the radial tree layout.
  if (nodes.length > 40 || links.length > 100) return

  const score = () => {
    let cost = 0
    for (let i = 0; i < links.length; i++) {
      const { fromId, toId } = links[i]
      const a = positions[fromId]
      const b = positions[toId]
      cost += Math.hypot(a.x - b.x, a.y - b.y) / gap * 0.25
      for (const { id } of nodes) {
        if (id === fromId || id === toId) continue
        const distance = distanceToSegment(positions[id], a, b)
        if (distance < gap) cost += 18 * (1 - distance / gap) ** 2
      }
      for (let j = i + 1; j < links.length; j++) {
        const other = links[j]
        if (other.fromId === fromId || other.fromId === toId || other.toId === fromId || other.toId === toId) continue
        if (crosses(a, b, positions[other.fromId], positions[other.toId])) cost += 24
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = positions[nodes[i].id]
      for (let j = i + 1; j < nodes.length; j++) {
        const b = positions[nodes[j].id]
        const distance = Math.hypot(a.x - b.x, a.y - b.y)
        if (distance < 2 * gap) cost += 70 * (1 - distance / (2 * gap)) ** 2
      }
    }
    return cost
  }

  const rings = new Map<number, Node[]>()
  for (const node of nodes.slice(1)) {
    const ring = rings.get(node.depth) ?? []
    ring.push(node)
    rings.set(node.depth, ring)
  }
  const angle = ({ x, y }: Point) => Math.atan2(y - center.y, x - center.x)
  let best = score()
  // Local swaps and angular nudges keep every node on its original ring.
  for (let pass = 0; pass < 2; pass++) {
    for (const ring of rings.values()) {
      ring.sort((a, b) => angle(positions[a.id]) - angle(positions[b.id]))
      const step = Math.min(Math.PI / 4, TAU / Math.max(4, ring.length) / 3) / (pass + 1)
      for (let i = 0; i < ring.length; i++) {
        const { id } = ring[i]
        const next = ring[(i + 1) % ring.length].id
        if (next !== id) {
          const a = positions[id]
          const b = positions[next]
          positions[id] = b
          positions[next] = a
          const cost = score()
          if (cost < best - 0.001) best = cost
          else {
            positions[id] = a
            positions[next] = b
          }
        }
        const p = positions[id]
        const radius = Math.hypot(p.x - center.x, p.y - center.y)
        let chosen = p
        for (const delta of [-step, step]) {
          const a = angle(p) + delta
          positions[id] = { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) }
          const cost = score()
          if (cost < best - 0.001) {
            best = cost
            chosen = positions[id]
          }
        }
        positions[id] = chosen
      }
    }
  }
}

export function computeTopologyLayout(ids: readonly string[], links: readonly Link[], width: number, height: number) {
  const neighbors = new Map(ids.map((id) => [id, new Set<string>()]))
  for (const { fromId, toId } of links) {
    if (fromId === toId || !neighbors.has(fromId) || !neighbors.has(toId)) continue
    neighbors.get(fromId)!.add(toId)
    neighbors.get(toId)!.add(fromId)
  }
  const degree = (id: string) => neighbors.get(id)!.size
  const ordered = [...neighbors.keys()].filter((id) => degree(id) > 0).sort((a, b) => degree(b) - degree(a))
  const components: Node[][] = []
  const visited = new Set<string>()
  // Starting each component at its highest-degree node puts its hub at the center.
  for (const id of ordered) {
    if (visited.has(id)) continue
    const nodes: Node[] = [{ id, depth: 0, children: [], weight: 1 }]
    visited.add(id)
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const adjacent = [...neighbors.get(node.id)!].sort((a, b) => degree(b) - degree(a))
      for (const neighbor of adjacent) {
        if (visited.has(neighbor)) continue
        visited.add(neighbor)
        const child = { id: neighbor, depth: node.depth + 1, children: [], weight: 1 }
        node.children.push(child)
        nodes.push(child)
      }
    }
    components.push(nodes)
  }

  const positions: Record<string, Point> = Object.create(null)
  const nodeSizes = new Map<string, number>()
  const cols = Math.ceil(Math.sqrt(components.length)) || 1
  const rows = Math.ceil(components.length / cols) || 1
  const cellWidth = width / cols
  const cellHeight = height / rows
  const cellSize = Math.min(cellWidth, cellHeight)
  components.forEach((nodes, index) => {
    const row = Math.floor(index / cols)
    const countInRow = Math.min(cols, components.length - row * cols)
    const center = {
      x: width / 2 + ((index % cols) - (countInRow - 1) / 2) * cellWidth,
      y: (row + 0.5) * cellHeight,
    }
    const [root] = nodes
    positions[root.id] = center
    if (nodes.length === 2) {
      const offset = cellSize * 0.19
      positions[root.id] = { x: center.x - offset, y: center.y }
      positions[nodes[1].id] = { x: center.x + offset, y: center.y }
    } else {
      const maxDepth = nodes[nodes.length - 1].depth
      const ringGap = cellSize * 0.36 / maxDepth
      // Allocate a sector to each branch in proportion to its number of leaves.
      for (const node of [...nodes].reverse()) {
        if (node.children.length) node.weight = node.children.reduce((total, child) => total + child.weight, 0)
      }
      const sectors = new Map<string, [number, number]>([[root.id, [-Math.PI / 2 - Math.PI / root.weight, TAU]]])
      for (const node of nodes) {
        let [start, span] = sectors.get(node.id)!
        for (const child of node.children) {
          const arc = span * child.weight / node.weight
          const angle = start + arc / 2
          const radius = child.depth * ringGap
          positions[child.id] = { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
          sectors.set(child.id, [start, arc])
          start += arc
        }
      }
      const componentLinks: Link[] = []
      const added = new Set<string>()
      for (const { id } of nodes) {
        added.add(id)
        for (const toId of neighbors.get(id)!) {
          if (!added.has(toId)) componentLinks.push({ fromId: id, toId })
        }
      }
      if (componentLinks.length >= nodes.length) {
        improveOrdering(nodes, componentLinks, positions, center, Math.min(64, ringGap * 0.38))
      }
    }
    // Give crowded rings smaller nodes without shrinking separate, less crowded graphs.
    let clearance = cellSize * 0.32
    for (let i = 0; i < nodes.length; i++) {
      const a = positions[nodes[i].id]
      for (let j = i + 1; j < nodes.length; j++) {
        const b = positions[nodes[j].id]
        clearance = Math.min(clearance, Math.hypot(a.x - b.x, a.y - b.y))
      }
    }
    const size = Math.min(120, clearance * 0.60)
    for (const { id } of nodes) nodeSizes.set(id, size)
  })
  return { positions, nodeSizes }
}
