import { useRef, type PointerEvent } from 'react'
import {
  closestEdgeTextPosition, EDGE_TEXT_COLOR, EDGE_TEXT_FONT, EDGE_TEXT_HEIGHT,
  resolveEdgeText,
} from '@/lib/edgeText'
import type { ComputedEdgePath, Point } from '@/lib/layout'

type EdgeTextProps = ReturnType<typeof resolveEdgeText> & {
  path: ComputedEdgePath
  color: string
  selected: boolean
  onMove?: (position: number) => void
}

let measurement: CanvasRenderingContext2D | null = null

function measureText(text: string) {
  measurement ??= document.createElement('canvas').getContext('2d')
  if (!measurement) return text.length * 10
  measurement.font = EDGE_TEXT_FONT
  return measurement.measureText(text).width
}

function pointerOnCanvas(e: PointerEvent<SVGGElement>) {
  const matrix = e.currentTarget.ownerSVGElement?.getScreenCTM()
  if (!matrix) return null
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
}

export function EdgeText({ path, x, y, angle, offsetY, text, mode, color, selected, onMove }: EdgeTextProps) {
  const drag = useRef<(Point & { pointerId: number }) | null>(null)
  if (!text) return null
  if (mode === 'aligned') {
    return (
      <text
        transform={`translate(${x} ${y}) rotate(${angle * 180 / Math.PI})`}
        y={offsetY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={EDGE_TEXT_COLOR}
        stroke="rgba(255,255,255,0.9)"
        strokeWidth={3}
        strokeLinejoin="round"
        paintOrder="stroke"
        style={{ font: EDGE_TEXT_FONT }}
      >
        {text}
      </text>
    )
  }

  const width = measureText(text) + 16
  return (
    <g
      transform={`translate(${x} ${y})`}
      className={onMove ? 'touch-none cursor-grab active:cursor-grabbing' : undefined}
      onPointerDown={!onMove ? undefined : (e) => {
        if (!e.isPrimary || e.button !== 0) return
        const point = pointerOnCanvas(e)
        if (!point) return
        drag.current = { x: x - point.x, y: y - point.y, pointerId: e.pointerId }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={!onMove ? undefined : (e) => {
        const offset = drag.current
        if (!offset || offset.pointerId !== e.pointerId) return
        const point = pointerOnCanvas(e)
        if (point) onMove(closestEdgeTextPosition(path, { x: point.x + offset.x, y: point.y + offset.y }))
      }}
      onLostPointerCapture={() => { drag.current = null }}
    >
      <rect
        x={-width / 2}
        y={-EDGE_TEXT_HEIGHT / 2}
        width={width}
        height={EDGE_TEXT_HEIGHT}
        rx={EDGE_TEXT_HEIGHT / 2}
        fill="rgba(255,255,255,0.92)"
        stroke={color}
        strokeWidth={selected ? 2.6 : 1.8}
      />
      <text textAnchor="middle" dominantBaseline="central" fill={color} style={{ font: EDGE_TEXT_FONT }}>
        {text}
      </text>
    </g>
  )
}
