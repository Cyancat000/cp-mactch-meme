import { useLayoutEffect, useRef, useState } from 'react'

type Point = { x: number; y: number }
type Positions = Record<string, Point>

type Frame = { positions: Positions; zoom: number }

// Positions are interpolated before computing edge geometry, so lines move with their nodes.
export function useCanvasMotion(target: Frame, context: {
  scene: string
  preset: string
  order: string
  tool: string
  dragging: boolean
}) {
  const { positions, zoom } = target
  const { scene, preset, order, tool, dragging } = context
  const previous = useRef({ positions, scene, preset, order })
  const current = useRef<Frame>(target)
  const [frame, setFrame] = useState<Frame | null>(null)

  useLayoutEffect(() => {
    const old = previous.current
    previous.current = { positions, scene, preset, order }
    const end = { positions, zoom }
    const start = current.current
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sameScene = scene === old.scene
    const move = sameScene && !dragging && (preset !== old.preset || (tool === 'swap' && positions !== old.positions) || order !== old.order)
    const resize = sameScene && !dragging && start.zoom !== zoom
    let raf = 0
    const finish = () => {
      cancelAnimationFrame(raf)
      current.current = end
      setFrame(null)
    }
    if (media.matches || (!move && !resize)) {
      finish()
      return
    }

    const initial = {
      positions: move ? Object.fromEntries(Object.entries(positions).map(([id, to]) => [id, start.positions[id] ?? to])) : positions,
      zoom: resize ? start.zoom : zoom,
    }
    current.current = initial
    setFrame(initial)
    const began = performance.now()
    const duration = move ? 280 : 220
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t
    const tick = (now: number) => {
      const progress = (now - began) / duration
      if (progress >= 1) {
        finish()
        return
      }
      const t = 1 - (1 - progress) ** 3
      const next = {
        zoom: lerp(initial.zoom, zoom, t),
        positions: move ? Object.fromEntries(Object.entries(positions).map(([id, to]) => {
          const from = initial.positions[id] ?? to
          return [id, { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) }]
        })) : positions,
      }
      current.current = next
      setFrame(next)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    media.addEventListener('change', finish)
    return () => {
      cancelAnimationFrame(raf)
      media.removeEventListener('change', finish)
    }
  }, [positions, zoom, scene, preset, order, tool, dragging])

  return frame ?? target
}
