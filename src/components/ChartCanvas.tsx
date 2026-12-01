import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ZoomIn, ZoomOut, RotateCcw, MousePointer, Link2, ArrowLeftRight, Network, BookOpen, Pencil } from 'lucide-react'
import { CANVAS_HEIGHT, CANVAS_WIDTH, CONTENT_PADDING, computeCharacterPositions, computeEdgeGeometry, unscaleContentCoordinate } from '@/lib/layout'
import { EdgeText } from '@/components/EdgeText'
import { getEdgeArrowShape } from '@/lib/edgeArrow'
import { resolveEdgeText } from '@/lib/edgeText'
import { TemplateBar } from '@/components/TemplateBar'
import { Button } from '@/components/ui/primitives'
import { useChartStore } from '@/store/useChartStore'
import { resolveCharacterStyle } from '@/lib/characterStyle'
import { DEFAULT_TEXT_CORNER_RADIUS, resolveContentBorder } from '@/lib/contentStyle'
import { computeTopologyLayout } from '@/lib/topology'
import type { ContentBorderStyle, ContentImageItem, ContentTextItem, CornerOrCustomPosition } from '@/types/chart'
import { cn } from '@/lib/utils'
import { useCanvasMotion } from '@/lib/useCanvasMotion'

function getAnchorStyle(pos: CornerOrCustomPosition, customX: number, customY: number, scale: number): React.CSSProperties {
  const pad = unscaleContentCoordinate(CONTENT_PADDING, CANVAS_WIDTH, scale)
  switch (pos) {
    case 'top-left':
      return { left: pad, top: pad }
    case 'top-center':
      return { left: '50%', top: pad, transform: 'translateX(-50%)' }
    case 'top-right':
      return { right: pad, top: pad }
    case 'bottom-left':
      return { left: pad, bottom: pad }
    case 'bottom-center':
      return { left: '50%', bottom: pad, transform: 'translateX(-50%)' }
    case 'bottom-right':
      return { right: pad, bottom: pad }
    case 'custom':
    default:
      return {
        left: unscaleContentCoordinate(customX, CANVAS_WIDTH, scale),
        top: unscaleContentCoordinate(customY, CANVAS_HEIGHT, scale),
      }
  }
}

function ContentBorder({ item, scale = 1 }: { item: ContentBorderStyle; scale?: number }) {
  const { width, color, opacity } = resolveContentBorder(item)
  if (width <= 0 || opacity <= 0) return null
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ boxShadow: `inset 0 0 0 ${width * scale}px ${color}`, borderRadius: 'inherit', opacity }}
    />
  )
}

const CANVAS_TABS = [
  { id: 'edit', label: '编辑', icon: Pencil },
  { id: 'topology', label: '拓扑', icon: Network },
] as const

export const ChartCanvas: React.FC<{ onTutorial: () => void }> = ({ onTutorial }) => {
  const {
    characters: allCharacters,
    activeTemplateId,
    relations,
    edges: allEdges,
    globalAvatar,
    layout,
    background,
    brand,
    contentTexts,
    updateContentText,
    legend,
    contentImages,
    updateContentImage,
    contentScale: documentScale,
    selectedCharacterId,
    selectedEdgeId,
    selectedContentImageId,
    selectedContentTextId,
    activeTool,
    connectSourceId,
    swapSourceId,
    showEdgeLabels,
    handleCharacterClick,
    handleEdgeClick,
    updateEdge,
    setSelectedContentImageId,
    setSelectedContentTextId,
    moveCharacterFree,
    setActiveTool,
    setContentScale,
  } = useChartStore()

  const viewId = useId()
  const [view, setView] = useState<(typeof CANVAS_TABS)[number]['id']>('edit')
  const isTopology = view === 'topology'
  const changeView = (next: typeof view, moveFocus = false) => {
    const focusTab = () => document.getElementById(`${viewId}-${next}`)?.focus()
    if (next === view) {
      if (moveFocus) focusTab()
      return
    }
    if (
      typeof document.startViewTransition === 'function' &&
      CSS.supports('selector(:active-view-transition-type(canvas-toolbar))') &&
      matchMedia('(width < 64rem) and (prefers-reduced-motion: no-preference)').matches
    ) {
      document.startViewTransition({
        types: ['canvas-toolbar'],
        update: () => {
          flushSync(() => setView(next))
          if (moveFocus) focusTab()
        },
      })
    } else {
      setView(next)
      if (moveFocus) focusTab()
    }
  }
  const contentScale = isTopology ? 1 : documentScale
  const containerRef = useRef<HTMLDivElement>(null)
  const [fitScale, setFitScale] = useState(0.5)
  const [viewZoom, setViewZoom] = useState({ edit: 1, topology: 1 })
  const zoomMultiplier = viewZoom[view]
  const setZoomMultiplier = (update: (zoom: number) => number) => {
    setViewZoom((previous) => ({ ...previous, [view]: update(previous[view]) }))
  }
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const didDragRef = useRef(false)
  const contentDragRef = useRef<{
    pointerId: number
    x: number
    y: number
    width: number
    height: number
    clientX: number
    clientY: number
    hasMoved: boolean
  } | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const updateScale = () => {
      const rect = el.getBoundingClientRect()
      const padding = rect.width < 500 ? 16 : 36
      const availW = Math.max(180, rect.width - padding)
      const availH = Math.max(180, rect.height - padding)
      const scale = Math.min(availW / CANVAS_WIDTH, availH / CANVAS_HEIGHT)
      setFitScale(scale)
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const relMap = useMemo(() => new Map(relations.map((r) => [r.id, r])), [relations])
  const { characters, edges } = useMemo(() => {
    if (!isTopology) return { characters: allCharacters, edges: allEdges }
    const characterIds = new Set(allCharacters.map((c) => c.id))
    const connected = new Set<string>()
    const edges = allEdges.filter(({ fromId, toId, relationId }) => {
      if (fromId === toId || !characterIds.has(fromId) || !characterIds.has(toId) || !relMap.has(relationId)) return false
      connected.add(fromId)
      connected.add(toId)
      return true
    })
    return { characters: allCharacters.filter((c) => connected.has(c.id)), edges }
  }, [isTopology, allCharacters, allEdges, relMap])

  const topology = useMemo(
    () => isTopology ? computeTopologyLayout(characters.map((c) => c.id), edges, CANVAS_WIDTH, CANVAS_HEIGHT) : null,
    [characters, edges, isTopology]
  )
  const targetPositions = useMemo(
    () => topology?.positions ?? computeCharacterPositions(characters, layout),
    [characters, layout, topology]
  )
  const scene = `${view}:${activeTemplateId}`
  const { positions, zoom } = useCanvasMotion({ positions: targetPositions, zoom: zoomMultiplier }, {
    scene,
    preset: layout.mode,
    order: characters.map((character) => character.id).join('\0'),
    tool: activeTool,
    dragging: draggingId !== null,
  })
  const effectiveScale = fitScale * zoom

  const styles = useMemo(() => new Map(characters.map((c) => {
    const style = resolveCharacterStyle(c, globalAvatar)
    if (!topology) return [c.id, style] as const
    const size = topology.nodeSizes.get(c.id) ?? 120
    return [c.id, { ...style, size, borderWidth: Math.min(4, size * 0.06), showName: true, imageOffsetX: 0, imageOffsetY: 0 }] as const
  })), [characters, globalAvatar, topology])

  const computedEdges = useMemo(() => {
    const pairBuckets = new Map<string, typeof edges>()
    for (const edge of edges) {
      const key = [edge.fromId, edge.toId].sort().join('::')
      const list = pairBuckets.get(key) ?? []
      list.push(edge)
      pairBuckets.set(key, list)
    }

    return edges
      .map((edge) => {
        const fromChar = styles.get(edge.fromId)
        const toChar = styles.get(edge.toId)
        const fromPos = positions[edge.fromId]
        const toPos = positions[edge.toId]
        const rel = relMap.get(edge.relationId)
        if (!fromChar || !toChar || !fromPos || !toPos || !rel) return null

        const key = [edge.fromId, edge.toId].sort().join('::')
        const bucket = pairBuckets.get(key) ?? [edge]
        const index = bucket.findIndex((e) => e.id === edge.id)
        const idx = edge.fromId > edge.toId ? bucket.length - 1 - index : index

        const r1 = fromChar.size / 2 + fromChar.borderWidth
        const r2 = toChar.size / 2 + toChar.borderWidth

        const clearance = getEdgeArrowShape(edge.lineWidth ?? 4.5).clearance
        const startRadius = r1 + (edge.arrowType === 'double' ? clearance : 0)
        const endRadius = r2 + (edge.arrowType !== 'none' ? clearance : 0)
        const geom = computeEdgeGeometry(
          fromPos, toPos, startRadius, endRadius, idx, bucket.length,
          edge.curveOffset ?? 0, isTopology ? 'topology' : 'canvas'
        )
        return { edge, rel, geom }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [edges, styles, positions, relMap, isTopology])

  const getContentDragHandlers = (item: ContentImageItem | ContentTextItem) => {
    const isText = 'text' in item
    const select = isText ? setSelectedContentTextId : setSelectedContentImageId
    const update = isText ? updateContentText : updateContentImage
    return {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (!e.isPrimary || e.button !== 0) return
        const stage = e.currentTarget.closest('[data-stage]')?.getBoundingClientRect()
        if (!stage) return
        const box = e.currentTarget.getBoundingClientRect()
        // Custom anchors are stored in stage units, before view zoom but after content scaling.
        contentDragRef.current = {
          pointerId: e.pointerId,
          x: (box.left - stage.left) / effectiveScale,
          y: (box.top - stage.top) / effectiveScale,
          width: box.width / effectiveScale,
          height: box.height / effectiveScale,
          clientX: e.clientX,
          clientY: e.clientY,
          hasMoved: false,
        }
        e.currentTarget.setPointerCapture(e.pointerId)
        select(item.id)
      },
      onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
        const drag = contentDragRef.current
        if (!drag || drag.pointerId !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const dx = e.clientX - drag.clientX
        const dy = e.clientY - drag.clientY
        if (!drag.hasMoved && Math.hypot(dx, dy) < 3) return
        drag.hasMoved = true
        // Leave enough of each item on the stage to grab it again.
        const visibleWidth = Math.min(drag.width, 24)
        const visibleHeight = Math.min(drag.height, 24)
        update(item.id, {
          position: 'custom',
          customX: Math.max(visibleWidth - drag.width, Math.min(CANVAS_WIDTH - visibleWidth, drag.x + dx / effectiveScale)),
          customY: Math.max(visibleHeight - drag.height, Math.min(CANVAS_HEIGHT - visibleHeight, drag.y + dy / effectiveScale)),
        })
      },
      onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (contentDragRef.current?.pointerId === e.pointerId) contentDragRef.current = null
      },
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        // Pointer selection also happens on pointer down, so a drag selects immediately.
        if (e.detail === 0) select(item.id)
      },
    }
  }

  const handlePointerDownNode = (e: React.PointerEvent, id: string) => {
    if (layout.mode !== 'free' || activeTool !== 'select') return
    e.stopPropagation()
    const pos = positions[id]
    if (!pos || !containerRef.current) return
    const stageEl = containerRef.current.querySelector('[data-stage="true"]')
    if (!stageEl) return
    const rect = stageEl.getBoundingClientRect()
    const pointerX = (e.clientX - rect.left) / effectiveScale
    const pointerY = (e.clientY - rect.top) / effectiveScale
    // Adjust for contentScale around canvas center
    const scaledX = CANVAS_WIDTH / 2 + (pointerX - CANVAS_WIDTH / 2) / contentScale
    const scaledY = CANVAS_HEIGHT / 2 + (pointerY - CANVAS_HEIGHT / 2) / contentScale
    dragOffsetRef.current = { dx: pos.x - scaledX, dy: pos.y - scaledY }
    didDragRef.current = false
    setDraggingId(id)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMoveNode = (e: React.PointerEvent) => {
    if (!draggingId || !containerRef.current) return
    const stageEl = containerRef.current.querySelector('[data-stage="true"]')
    if (!stageEl) return
    const rect = stageEl.getBoundingClientRect()
    const pointerX = (e.clientX - rect.left) / effectiveScale
    const pointerY = (e.clientY - rect.top) / effectiveScale
    const scaledX = CANVAS_WIDTH / 2 + (pointerX - CANVAS_WIDTH / 2) / contentScale
    const scaledY = CANVAS_HEIGHT / 2 + (pointerY - CANVAS_HEIGHT / 2) / contentScale
    didDragRef.current = true
    moveCharacterFree(draggingId, scaledX + dragOffsetRef.current.dx, scaledY + dragOffsetRef.current.dy)
  }

  const handlePointerUpNode = () => {
    if (draggingId) setDraggingId(null)
  }

  const backgroundStyle = useMemo<React.CSSProperties>(() => {
    if (background.type === 'solid') return { backgroundColor: background.solidColor }
    if (background.type === 'gradient') {
      return {
        backgroundImage: `linear-gradient(${background.gradientAngle}deg, ${background.gradientStart}, ${background.gradientEnd})`,
      }
    }
    return { backgroundColor: background.solidColor || '#ffffff' }
  }, [background])

  return (
    <div className="relative flex h-full w-full flex-col bg-zinc-100/80">
      <div className="canvas-toolbar z-20 flex shrink-0 flex-wrap items-center gap-1.5 border-b border-zinc-200 bg-white px-2 py-1.5">
        <div className="flex grow items-center justify-between gap-1.5">
          {!isTopology && <div className="canvas-toolbar-tools motion-content flex shrink-0 items-center rounded-lg bg-zinc-100 p-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setActiveTool('select')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                activeTool === 'select'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              )}
            >
              <MousePointer className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">选择</span>
            </button>
            <button
              type="button"
              data-tutorial="connect"
              onClick={() => setActiveTool('connect')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                activeTool === 'connect'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              )}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">连线</span>
            </button>
            <button
              type="button"
              data-tutorial="swap"
              onClick={() => setActiveTool('swap')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                activeTool === 'swap'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              )}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">交换</span>
            </button>
          </div>}
          <div role="tablist" aria-label="画布视图" className="canvas-toolbar-tabs flex shrink-0 items-center gap-0.5 rounded-lg bg-zinc-100 p-0.5 max-lg:order-first">
            {CANVAS_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`${viewId}-${id}`}
                type="button"
                role="tab"
                aria-selected={view === id}
                aria-controls={`${viewId}-panel`}
                tabIndex={view === id ? 0 : -1}
                onClick={() => changeView(id)}
                onKeyDown={(e) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
                  e.preventDefault()
                  const next = e.key === 'Home' ? 'edit' : e.key === 'End' ? 'topology' : id === 'edit' ? 'topology' : 'edit'
                  changeView(next, true)
                }}
                className={cn(
                  'flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
                  view === id ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-950'
                )}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          {!isTopology && <div key={`${activeTool}-${Boolean(connectSourceId || swapSourceId)}`} className="motion-content hidden w-0 min-w-0 flex-1 truncate px-1 text-xs text-zinc-500 2xl:block">
            {activeTool === 'connect' &&
              (connectSourceId ? '请点击第二个角色完成连线' : '依次点击两个角色创建连线')}
            {activeTool === 'swap' &&
              (swapSourceId ? '请点击第二个角色互换位置' : '依次点击两个角色互换位置')}
            {activeTool === 'select' &&
              (layout.mode === 'free'
                ? '自由模式：可拖拽头像，点击头像或箭头可单独编辑'
                : '点击头像、箭头或图片可在左侧单独修改样式')}
          </div>}
        </div>

        {/* Template actions and view zoom */}
        <div className="relative ml-auto flex shrink-0 items-center gap-1">
          {!isTopology && <div className="canvas-toolbar-templates"><TemplateBar /></div>}
          <div className="canvas-toolbar-actions flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-haspopup="dialog"
              className="h-8 px-1.5 sm:px-2"
              onClick={() => { setView('edit'); onTutorial() }}
            >
              <BookOpen aria-hidden="true" className="size-3.5" />
              <span className="sr-only sm:not-sr-only lg:sr-only xl:not-sr-only">教程</span>
            </Button>
            <button
              type="button"
              aria-label="缩小画布"
              onClick={() => setZoomMultiplier((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-7 text-center text-xs font-medium text-zinc-600 tabular-nums sm:w-10">
              {Math.round(zoomMultiplier * 100)}%
            </span>
            <button
              type="button"
              aria-label="放大画布"
              onClick={() => setZoomMultiplier((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="重置视图缩放"
              onClick={() => setZoomMultiplier(() => 1)}
              className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Extra mobile scroll room lets users bring the bottom of the chart above the editor overlay. */}
      <div
        ref={containerRef}
        id={`${viewId}-panel`}
        role="tabpanel"
        aria-labelledby={`${viewId}-${view}`}
        tabIndex={0}
        className={cn(
          'min-h-0 flex-1 overflow-auto p-2 sm:p-4',
          'max-lg:grid max-lg:grid-cols-[minmax(100%,max-content)] max-lg:grid-rows-[minmax(100%,max-content)_auto] max-lg:place-items-center max-lg:overscroll-contain',
          !(isTopology && edges.length === 0) && 'max-lg:after:h-(--mobile-editor-max-height) max-lg:after:content-[\'\']',
          'lg:flex lg:items-center-safe lg:justify-center-safe'
        )}
      >
        {isTopology && edges.length === 0 ? (
          <div className="motion-content flex flex-col items-center gap-2 text-center">
            <Network aria-hidden="true" className="h-7 w-7 text-zinc-400" />
            <p className="text-sm font-semibold text-zinc-800">暂无关系连线</p>
            <p className="text-xs text-zinc-500">在编辑视图连接角色后，这里会显示关系网络。</p>
          </div>
        ) : <div
          key={scene}
          style={{
            width: CANVAS_WIDTH * effectiveScale,
            height: CANVAS_HEIGHT * effectiveScale,
          }}
          className="motion-content relative shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
        >
          <div
            data-stage="true"
            style={{
              width: CANVAS_WIDTH,
              height: CANVAS_HEIGHT,
              transform: `scale(${effectiveScale})`,
              transformOrigin: 'top left',
              ...(isTopology ? {
                backgroundImage: 'radial-gradient(circle, #d4d4d8 1.5px, transparent 1.5px)',
                backgroundSize: '32px 32px',
              } : backgroundStyle),
            }}
            className="relative overflow-hidden select-none"
          >
            {/* Background Image Layer (independent of contentScale) */}
            {!isTopology && background.type === 'image' && background.imageUrl && (
              <>
                <img
                  src={background.imageUrl}
                  alt="background"
                  draggable={false}
                  style={{
                    objectFit: background.imageFit,
                    filter: background.imageBlur > 0 ? `blur(${background.imageBlur}px)` : undefined,
                  }}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                />
                {background.overlayOpacity > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: background.overlayColor,
                      opacity: background.overlayOpacity,
                    }}
                  />
                )}
              </>
            )}

            {/* Foreground Content Scaled Layer (affects exported content) */}
            <div
              style={{
                width: CANVAS_WIDTH,
                height: CANVAS_HEIGHT,
                transform: `scale(${contentScale})`,
                transformOrigin: 'center center',
              }}
              className="relative"
            >
              {/* Uploaded Content Images */}
              {!isTopology && contentImages.map((item) => {
                const isSelected = selectedContentImageId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`内容图片：${item.name}`}
                    {...getContentDragHandlers(item)}
                    style={{
                      ...getAnchorStyle(item.position, item.customX, item.customY, contentScale),
                      width: item.baseWidth * item.scale,
                      borderRadius: item.borderRadius,
                    }}
                    className={cn(
                      'absolute touch-none cursor-grab overflow-hidden transition-shadow active:cursor-grabbing',
                      isSelected && 'ring-4 ring-zinc-900/40 ring-offset-2'
                    )}
                  >
                    <img
                      src={item.url}
                      alt=""
                      draggable={false}
                      style={{ opacity: item.opacity }}
                      className="pointer-events-none h-auto w-full object-contain"
                    />
                    <ContentBorder item={item} />
                  </button>
                )
              })}

              {/* SVG Edges Layer (clickable for individual styling) */}
              <svg
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
                className="pointer-events-none absolute inset-0"
              >
                <defs>
                  {computedEdges.map(({ edge, rel: { color } }) => {
                    if (edge.arrowType === 'none') return null
                    const { d, length, halfWidth, strokeWidth } = getEdgeArrowShape(edge.lineWidth ?? 4.5)
                    return (
                      <marker
                        key={edge.id}
                        id={`arrow-${edge.id}`}
                        markerUnits="userSpaceOnUse"
                        markerWidth={length}
                        markerHeight={2 * halfWidth}
                        refX={0}
                        refY={0}
                        orient="auto-start-reverse"
                        overflow="visible"
                      >
                        <path
                          d={d}
                          fill={color}
                          stroke={color}
                          strokeWidth={strokeWidth}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </marker>
                    )
                  })}
                </defs>

                {computedEdges.map(({ edge, rel, geom }) => {
                  const pathD = `M ${geom.sx} ${geom.sy} Q ${geom.cx} ${geom.cy} ${geom.ex} ${geom.ey}`
                  const { color } = rel
                  const lineWidth = edge.lineWidth ?? 4.5
                  const isSelected = !isTopology && selectedEdgeId === edge.id
                  const label = resolveEdgeText(isTopology
                    ? { ...edge, textPosition: 0.5, textMode: 'box' }
                    : edge, geom)
                  const dashArray =
                    edge.lineStyle === 'dashed'
                      ? '12 10'
                      : edge.lineStyle === 'dotted'
                        ? '3 8'
                        : undefined

                  return (
                    <g
                      key={edge.id}
                      onClick={isTopology ? undefined : (e) => {
                        e.stopPropagation()
                        handleEdgeClick(edge.id)
                      }}
                      className={cn('motion-content', !isTopology && 'pointer-events-auto cursor-pointer')}
                    >
                      {!isTopology && <path d={pathD} fill="none" stroke="transparent" strokeWidth={24} />}
                      {isSelected && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke="rgba(24,24,27,0.28)"
                          strokeWidth={lineWidth + 8}
                          strokeLinecap="round"
                        />
                      )}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={color}
                        strokeWidth={lineWidth}
                        strokeDasharray={dashArray}
                        strokeLinecap="round"
                        markerEnd={
                          edge.arrowType === 'single' || edge.arrowType === 'double'
                            ? `url(#arrow-${edge.id})`
                            : undefined
                        }
                        markerStart={
                          edge.arrowType === 'double' ? `url(#arrow-${edge.id})` : undefined
                        }
                      />
                      {(isTopology || showEdgeLabels) && (
                        <EdgeText
                          {...label}
                          text={isTopology ? label.text || rel.label : label.text}
                          path={geom}
                          color={color}
                          selected={isSelected}
                          onMove={isTopology ? undefined : (textPosition) => updateEdge(edge.id, { textPosition })}
                        />
                      )}
                    </g>
                  )
                })}
              </svg>

              {/* Character Avatar Nodes */}
              {characters.map((c) => {
                const pos = positions[c.id]
                if (!pos) return null
                const style = styles.get(c.id)!
                const { size: diameter, borderWidth, borderColor } = style
                const isSelected = !isTopology && selectedCharacterId === c.id
                const isSource = !isTopology && (connectSourceId === c.id || swapSourceId === c.id)

                return (
                  <div
                    key={c.id}
                    title={isTopology ? c.name : undefined}
                    onPointerDown={isTopology ? undefined : (e) => handlePointerDownNode(e, c.id)}
                    onPointerMove={isTopology ? undefined : handlePointerMoveNode}
                    onLostPointerCapture={isTopology ? undefined : handlePointerUpNode}
                    onClick={isTopology ? undefined : () => {
                      if (didDragRef.current) {
                        didDragRef.current = false
                        return
                      }
                      handleCharacterClick(c.id)
                    }}
                    style={{
                      left: pos.x,
                      top: pos.y,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={cn(
                      'motion-content absolute flex flex-col items-center',
                      !isTopology && (layout.mode === 'free' && activeTool === 'select'
                        ? 'touch-none cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer')
                    )}
                  >
                    <div
                      style={{
                        width: diameter,
                        height: diameter,
                        borderWidth,
                        borderColor,
                        borderStyle: 'solid',
                        boxSizing: 'content-box',
                      }}
                      className={cn(
                        'relative overflow-hidden rounded-full bg-zinc-100 shadow-md transition-shadow',
                        isSelected && 'ring-4 ring-zinc-900/35 ring-offset-2',
                        isSource && 'ring-4 ring-rose-500 ring-offset-2'
                      )}
                    >
                      <img
                        src={c.avatarUrl}
                        alt={c.name}
                        draggable={false}
                        style={{
                          transform: `translate(${style.imageOffsetX}px, ${style.imageOffsetY}px) scale(${style.imageZoom})`,
                        }}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {style.showName && c.name.trim() && (
                      <div
                        style={{
                          marginTop: 10,
                          fontSize: isTopology ? Math.min(25, diameter * 0.36) : globalAvatar.nameFontSize,
                          maxWidth: isTopology ? diameter * 1.45 : undefined,
                          color: isTopology ? '#18181b' : globalAvatar.nameColor,
                          backgroundColor: isTopology ? '#ffffff' : globalAvatar.nameBgColor,
                        }}
                        className={cn(
                          'max-w-[200px] truncate rounded-full px-3 py-1 font-semibold leading-tight shadow-xs',
                          isTopology && 'absolute top-full w-max'
                        )}
                      >
                        {c.name}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Work Brand / Logo + Label */}
              {!isTopology && brand.enabled && (brand.logoUrl || brand.label.trim()) && (
                <div
                  style={{
                    ...getAnchorStyle(brand.position, brand.customX, brand.customY, contentScale),
                    gap: 14,
                  }}
                  className="pointer-events-none absolute flex items-center"
                >
                  {brand.logoUrl && (
                    <img
                      src={brand.logoUrl}
                      alt="logo"
                      style={{
                        width: brand.logoSize,
                        height: brand.logoSize,
                        transform: `translate(${brand.logoOffsetX / contentScale}px, ${brand.logoOffsetY / contentScale}px)`,
                      }}
                      className="shrink-0 object-contain"
                    />
                  )}
                  {brand.label.trim() && (
                    <span
                      style={{
                        fontSize: brand.labelSize,
                        color: brand.labelColor,
                        transform: `translate(${brand.labelOffsetX / contentScale}px, ${brand.labelOffsetY / contentScale}px)`,
                      }}
                      className="font-bold tracking-tight whitespace-nowrap"
                    >
                      {brand.label}
                    </span>
                  )}
                </div>
              )}

              {/* Relation Legend (with independent legend.scale) */}
              {!isTopology && legend.enabled && relations.length > 0 && (
                <div
                  style={{
                    ...getAnchorStyle(legend.position, legend.customX, legend.customY, contentScale),
                    backgroundColor: legend.bgColor,
                    color: legend.textColor,
                    transform: `${
                      legend.position === 'top-center' || legend.position === 'bottom-center'
                        ? 'translateX(-50%) '
                        : ''
                    }scale(${legend.scale ?? 1})`,
                    transformOrigin: `${legend.position.endsWith('right') ? 'right' : legend.position.endsWith('center') ? 'center' : 'left'} ${legend.position.startsWith('bottom') ? 'bottom' : 'top'}`,
                    gridTemplateColumns: `repeat(${Math.max(1, legend.columns)}, minmax(0, 1fr))`,
                  }}
                  className="pointer-events-none absolute grid gap-x-4 gap-y-2 rounded-xl border border-zinc-900/10 p-4 shadow-xs"
                >
                  {relations.map((rel) => (
                    <div key={rel.id} className="flex items-center gap-2.5 text-base font-medium">
                      <span
                        style={{ backgroundColor: rel.color }}
                        className="inline-block h-1 w-6 shrink-0 rounded-full"
                      />
                      <span className="max-w-[160px] truncate">{rel.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Free text blocks stay draggable in any layout. */}
              {!isTopology && contentTexts.map((item) => {
                const scale = item.scale ?? 1
                const hasText = Boolean(item.text.trim())
                const isSelected = selectedContentTextId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-content-text={item.id}
                    aria-pressed={isSelected}
                    {...getContentDragHandlers(item)}
                    style={{
                      ...getAnchorStyle(item.position, item.customX, item.customY, contentScale),
                      backgroundColor: item.bgColor,
                      color: item.color,
                      fontSize: item.fontSize * scale,
                      textAlign: item.align,
                      padding: `${12 * scale}px ${16 * scale}px`,
                      borderRadius: (item.borderRadius ?? DEFAULT_TEXT_CORNER_RADIUS) * scale,
                      lineHeight: 1.4,
                    }}
                    className={cn(
                      'absolute w-max touch-none cursor-grab font-medium whitespace-pre active:cursor-grabbing',
                      isSelected && 'ring-4 ring-zinc-900/40 ring-offset-2',
                      !hasText && 'outline-2 outline-dashed outline-zinc-400'
                    )}
                  >
                    <ContentBorder item={item} scale={scale} />
                    {hasText ? `${item.text.replace(/\r\n?/g, '\n')}${/[\r\n]$/.test(item.text) ? '\u200b' : ''}` : '空文本'}
                  </button>
                )
              })}
            </div>
          </div>
        </div>}
      </div>

      {isTopology ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-t border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
          <span>{characters.length} 个关联角色 · {edges.length} 条连线</span>
          <span className="text-zinc-500">只读预览 · 已隐藏 {allCharacters.length - characters.length} 个孤立角色</span>
        </div>
      ) : <div className="z-20 flex items-center justify-between gap-3 border-t border-zinc-200 bg-white/95 px-3 py-1.5 backdrop-blur-sm">
        <div className="flex flex-1 items-center gap-2.5">
          <span className="shrink-0 text-xs font-medium text-zinc-700">内容比例</span>
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={contentScale}
            onChange={(e) => setContentScale(Number(e.target.value))}
            className="h-1.5 w-full max-w-[220px] cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-zinc-900"
          />
          <span className="w-11 shrink-0 font-mono text-xs text-zinc-600 tabular-nums">
            {Math.round(contentScale * 100)}%
          </span>
        </div>
        <button
          type="button"
          onClick={() => setContentScale(1)}
          className="shrink-0 rounded-md border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
        >
          重置100%
        </button>
      </div>}
    </div>
  )
}
