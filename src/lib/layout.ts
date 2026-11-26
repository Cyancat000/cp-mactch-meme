import type { CharacterNode, LayoutConfig } from '@/types/chart'

export const CANVAS_WIDTH = 1200
export const CANVAS_HEIGHT = 1200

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

  // Square / Rectangular layout
  if (layout.mode === 'square') {
    if (layout.squareVariant === 'grid') {
      const cols = Math.max(1, Math.min(layout.gridColumns, n))
      const rows = Math.ceil(n / cols)
      const totalW = layout.squareSpreadX * 2
      const totalH = layout.squareSpreadY * 2
      const stepX = cols > 1 ? totalW / (cols - 1) : 0
      const stepY = rows > 1 ? totalH / (rows - 1) : 0
      const startX = cols > 1 ? cx - totalW / 2 : cx
      const startY = rows > 1 ? cy - totalH / 2 : cy

      for (let i = 0; i < n; i++) {
        const col = i % cols
        const row = Math.floor(i / cols)
        result[characters[i].id] = {
          x: Math.round(startX + col * stepX),
          y: Math.round(startY + row * stepY),
        }
      }
      return result
    }

    // Perimeter mode: place characters evenly along the perimeter of a rectangle
    const halfW = layout.squareSpreadX
    const halfH = layout.squareSpreadY
    const w = halfW * 2
    const h = halfH * 2
    const perimeter = 2 * (w + h)

    if (n === 1) {
      result[characters[0].id] = { x: cx, y: cy }
      return result
    }

    // Start from top-left corner going clockwise
    for (let i = 0; i < n; i++) {
      const d = (perimeter * i) / n
      let x = cx
      let y = cy
      if (d < w) {
        // Top edge: left -> right
        x = cx - halfW + d
        y = cy - halfH
      } else if (d < w + h) {
        // Right edge: top -> bottom
        x = cx + halfW
        y = cy - halfH + (d - w)
      } else if (d < 2 * w + h) {
        // Bottom edge: right -> left
        x = cx + halfW - (d - w - h)
        y = cy + halfH
      } else {
        // Left edge: bottom -> top
        x = cx - halfW
        y = cy + halfH - (d - 2 * w - h)
      }
      result[characters[i].id] = { x: Math.round(x), y: Math.round(y) }
    }
    return result
  }

  return result
}

/**
 * Computes quadratic Bezier geometry for a connection edge, automatically
 * fanning out parallel edges between the same pair of nodes and stopping cleanly
 * outside each circular node's border.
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
  manualOffset = 0
): ComputedEdgePath {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  // Normal vector perpendicular to line
  const nx = -uy
  const ny = ux

  // Fan offset when multiple edges connect same two characters
  const centeredIdx = edgeIndexInPair - (totalInPair - 1) / 2
  const baseFan = centeredIdx * 68 + manualOffset

  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const ctrlX = midX + nx * baseFan
  const ctrlY = midY + ny * baseFan

  // Direction at start (towards control point) and at end (from control point)
  const sdx = ctrlX - from.x
  const sdy = ctrlY - from.y
  const sLen = Math.hypot(sdx, sdy) || 1
  const padStart = fromRadius + 6
  const sx = from.x + (sdx / sLen) * padStart
  const sy = from.y + (sdy / sLen) * padStart

  const edx = to.x - ctrlX
  const edy = to.y - ctrlY
  const eLen = Math.hypot(edx, edy) || 1
  const padEnd = toRadius + 6
  const ex = to.x - (edx / eLen) * padEnd
  const ey = to.y - (edy / eLen) * padEnd

  // Midpoint on quadratic bezier at t=0.5: 0.25*S + 0.5*C + 0.25*E
  const labelX = 0.25 * sx + 0.5 * ctrlX + 0.25 * ex
  const labelY = 0.25 * sy + 0.5 * ctrlY + 0.25 * ey

  return { sx, sy, ex, ey, cx: ctrlX, cy: ctrlY, labelX, labelY }
}
