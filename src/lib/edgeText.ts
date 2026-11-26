import type { ConnectionEdge } from '@/types/chart'
import type { ComputedEdgePath, Point } from '@/lib/layout'

export const EDGE_TEXT_FONT = '600 15px ui-sans-serif, system-ui, sans-serif'
export const EDGE_TEXT_COLOR = '#3f3f46'
export const EDGE_TEXT_HEIGHT = 26
export const EDGE_TEXT_LIFT = 11
export const EDGE_TEXT_MIN_POSITION = 0.05
export const EDGE_TEXT_MAX_POSITION = 0.95

function pointOnEdge(path: ComputedEdgePath, t: number): Point {
  const a = 1 - t
  return {
    x: a * a * path.sx + 2 * a * t * path.cx + t * t * path.ex,
    y: a * a * path.sy + 2 * a * t * path.cy + t * t * path.ey,
  }
}

export function resolveEdgeText(edge: ConnectionEdge, path: ComputedEdgePath) {
  const t = edge.textPosition ?? 0.5
  const { x, y } = pointOnEdge(path, t)
  const dx = (1 - t) * (path.cx - path.sx) + t * (path.ex - path.cx)
  const dy = (1 - t) * (path.cy - path.sy) + t * (path.ey - path.cy)
  let angle = Math.atan2(dy, dx)
  if (angle > Math.PI / 2) angle -= Math.PI
  if (angle < -Math.PI / 2) angle += Math.PI
  return {
    x,
    y,
    angle,
    offsetY: edge.textSide === 'below' ? EDGE_TEXT_LIFT : -EDGE_TEXT_LIFT,
    text: edge.text?.trim() ?? '',
    mode: edge.textMode ?? 'box',
  }
}

export function closestEdgeTextPosition(path: ComputedEdgePath, point: Point) {
  const distance = (t: number) => {
    const candidate = pointOnEdge(path, t)
    return (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2
  }
  // Find the best interval globally before refining it; a strongly bent edge can have multiple minima.
  const step = (EDGE_TEXT_MAX_POSITION - EDGE_TEXT_MIN_POSITION) / 32
  let best = EDGE_TEXT_MIN_POSITION
  for (let i = 1; i <= 32; i++) {
    const sample = EDGE_TEXT_MIN_POSITION + step * i
    if (distance(sample) < distance(best)) best = sample
  }
  let low = Math.max(EDGE_TEXT_MIN_POSITION, best - step)
  let high = Math.min(EDGE_TEXT_MAX_POSITION, best + step)
  for (let i = 0; i < 12; i++) {
    const a = (2 * low + high) / 3
    const b = (low + 2 * high) / 3
    if (distance(a) < distance(b)) high = b
    else low = a
  }
  return Math.round((low + high) * 500) / 1000
}
