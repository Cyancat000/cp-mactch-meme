import type { CharacterNode, LayoutConfig } from '@/types/chart'

export const CANVAS_WIDTH = 1200
export const CANVAS_HEIGHT = 1200
export const CONTENT_PADDING = 42

// Convert a fixed on-canvas anchor to coordinates in the center-scaled layer.
export function unscaleContentCoordinate(value: number, axisLength: number, scale: number) {
  const center = axisLength / 2
  return center + (value - center) / scale
}

export interface Point {
  x: number
  y: number
}

/**
 * Computes the logical (x, y) center for each character under the active layout mode.
 * In `free` mode, returns each character's stored (x, y).
 */
export function computeCharacterPositions(
  characters: CharacterNode[],
  layout: LayoutConfig,
  canvasWidth = CANVAS_WIDTH,
  canvasHeight = CANVAS_HEIGHT
): Record<string, Point> {
  const result: Record<string, Point> = {}
  const n = characters.length
  if (n === 0) return result

  const cx = canvasWidth / 2
  const cy = canvasHeight / 2

  if (layout.mode === 'free') {
    for (const c of characters) {
      result[c.id] = { x: c.x, y: c.y }
    }
    return result
  }

  if (layout.mode === 'circle') {
    const r = n === 1 ? 0 : layout.circleRadius
    const startRad = (layout.circleStartAngle * Math.PI) / 180
    for (let i = 0; i < n; i++) {
      const angle = startRad + (2 * Math.PI * i) / n
      result[characters[i].id] = {
        x: Math.round(cx + r * Math.cos(angle)),
        y: Math.round(cy + r * Math.sin(angle)),
      }
    }
    return result
  }

  if (layout.mode === 'concentric') {
    const innerCount = Math.max(1, Math.min(layout.innerCount, n))
    const outerCount = n - innerCount
    const innerStart = (layout.innerStartAngle * Math.PI) / 180
    const outerStart = (layout.outerStartAngle * Math.PI) / 180

    for (let i = 0; i < innerCount; i++) {
      const r = innerCount === 1 ? 0 : layout.innerRadius
      const angle = innerStart + (2 * Math.PI * i) / innerCount
      result[characters[i].id] = {
        x: Math.round(cx + r * Math.cos(angle)),
        y: Math.round(cy + r * Math.sin(angle)),
      }
    }

    for (let j = 0; j < outerCount; j++) {
      const idx = innerCount + j
      const angle = outerStart + (2 * Math.PI * j) / outerCount
      result[characters[idx].id] = {
        x: Math.round(cx + layout.outerRadius * Math.cos(angle)),
        y: Math.round(cy + layout.outerRadius * Math.sin(angle)),
      }
    }
    return result
  }

  if (layout.mode === 'columns') {
    const cols = Math.min(n, Math.max(2, Math.min(10, Math.round(layout.gridColumns))))
    const rows = Math.ceil(n / cols)
    const startX = cx - (cols - 1) * layout.gridColumnGap / 2
    const startY = cy - (rows - 1) * layout.gridRowGap / 2

    const place = (i: number, col: number, row: number) => {
      result[characters[i].id] = {
        x: startX + col * layout.gridColumnGap,
        y: startY + row * layout.gridRowGap,
      }
    }
    if (layout.gridDirection === 'row') {
      for (let i = 0; i < n; i++) place(i, i % cols, Math.floor(i / cols))
    } else {
      let i = 0
      for (let col = 0; col < cols; col++) {
        // Keep each requested column occupied when possible, leaving spare slots at the end.
        const count = Math.min(rows, n - i - (cols - col - 1))
        for (let row = 0; row < count; row++) place(i++, col, row)
      }
    }
  }

  return result
}

/**
 * Bends connections toward the canvas center and gives short links extra clearance.
 * Parallel edges are fanned around that default; endpoints remain outside the avatars.
 */
export interface ComputedEdgePath {
  sx: number
  sy: number
  ex: number
  ey: number
  cx: number
  cy: number
  labelX: number
  labelY: number
}

export function computeEdgeGeometry(
  from: Point,
  to: Point,
  fromRadius: number,
  toRadius: number,
  edgeIndexInPair: number,
  totalInPair: number,
  manualOffset = 0,
  routing: 'canvas' | 'topology' = 'canvas'
): ComputedEdgePath {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  // Normal vector perpendicular to line
  const nx = -uy
  const ny = ux

  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const signedCenterDistance = (CANVAS_WIDTH / 2 - midX) * nx + (CANVAS_HEIGHT / 2 - midY) * ny
  // Tolerate small round-off near a diameter, and measure short links between avatar borders.
  const centerClearance = Math.max(0, Math.abs(signedCenterDistance) - 8)
  const gap = Math.max(0, dist - fromRadius - toRadius - 12)
  const shortBoost = Math.max(0, 1 - gap / 240)
  const inward = Math.sign(signedCenterDistance) * Math.min(
    centerClearance * 0.82,
    Math.max(24, dist * 0.16) + shortBoost * 112
  )

  // Keep the automatic bend separate from parallel and hand-tuned offsets.
  const centeredIdx = edgeIndexInPair - (totalInPair - 1) / 2
  const offset = routing === 'topology'
    ? centeredIdx * Math.min(38, dist * 0.44 / totalInPair)
    : inward + centeredIdx * 68 + manualOffset
  const ctrlX = midX + nx * offset
  const ctrlY = midY + ny * offset

  // Direction at start (towards control point) and at end (from control point)
  const sdx = ctrlX - from.x
  const sdy = ctrlY - from.y
  const sLen = Math.hypot(sdx, sdy) || 1
  const padStart = routing === 'topology' ? Math.min(fromRadius + 6, sLen * 0.94) : fromRadius + 6
  const sx = from.x + (sdx / sLen) * padStart
  const sy = from.y + (sdy / sLen) * padStart

  const edx = to.x - ctrlX
  const edy = to.y - ctrlY
  const eLen = Math.hypot(edx, edy) || 1
  const padEnd = routing === 'topology' ? Math.min(toRadius + 6, eLen * 0.94) : toRadius + 6
  const ex = to.x - (edx / eLen) * padEnd
  const ey = to.y - (edy / eLen) * padEnd

  // Midpoint on quadratic bezier at t=0.5: 0.25*S + 0.5*C + 0.25*E
  const labelX = 0.25 * sx + 0.5 * ctrlX + 0.25 * ex
  const labelY = 0.25 * sy + 0.5 * ctrlY + 0.25 * ey

  return { sx, sy, ex, ey, cx: ctrlX, cy: ctrlY, labelX, labelY }
}
