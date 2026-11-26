import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, RotateCcw, MousePointer, Link2, ArrowLeftRight } from 'lucide-react'
import { CANVAS_HEIGHT, CANVAS_WIDTH, CONTENT_PADDING, computeCharacterPositions, computeEdgeGeometry, unscaleContentCoordinate } from '@/lib/layout'
import { TemplateBar } from '@/components/TemplateBar'
import { useChartStore } from '@/store/useChartStore'
import { resolveCharacterStyle } from '@/lib/characterStyle'
import type { ContentTextItem, CornerOrCustomPosition } from '@/types/chart'
import { cn } from '@/lib/utils'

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

export const ChartCanvas: React.FC = () => {
  const {
    characters,
    relations,
    edges,
    globalAvatar,
    layout,
    background,
    brand,
    contentTexts,
    updateContentText,
    legend,
    contentImages,
    contentScale,
    selectedCharacterId,
    selectedEdgeId,
    selectedContentImageId,
    activeTool,
    connectSourceId,
    swapSourceId,
    showEdgeLabels,
    handleCharacterClick,
    handleEdgeClick,
    setSelectedContentImageId,
    moveCharacterFree,
    setActiveTool,
    setContentScale,
  } = useChartStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const [fitScale, setFitScale] = useState(0.5)
  const [zoomMultiplier, setZoomMultiplier] = useState(1)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const didDragRef = useRef(false)
  const textDragRef = useRef<{ pointerId: number; x: number; y: number; clientX: number; clientY: number } | null>(null)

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

  const effectiveScale = fitScale * zoomMultiplier

  const positions = useMemo(
    () => computeCharacterPositions(characters, layout),
    [characters, layout]
  )

  const styles = useMemo(
    () => new Map(characters.map((c) => [c.id, resolveCharacterStyle(c, globalAvatar)])),
    [characters, globalAvatar]
  )
  const relMap = useMemo(() => new Map(relations.map((r) => [r.id, r])), [relations])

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

        const geom = computeEdgeGeometry(fromPos, toPos, r1, r2, idx, bucket.length, edge.curveOffset ?? 0)
        return { edge, rel, geom }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
  }, [edges, styles, positions, relMap])

  const handlePointerDownText = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const stage = e.currentTarget.closest('[data-stage]')?.getBoundingClientRect()
    if (!stage) return
    const box = e.currentTarget.getBoundingClientRect()
    textDragRef.current = {
      pointerId: e.pointerId,
      x: (box.left - stage.left) / effectiveScale,
      y: (box.top - stage.top) / effectiveScale,
      clientX: e.clientX,
      clientY: e.clientY,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMoveText = (e: React.PointerEvent<HTMLDivElement>, item: ContentTextItem) => {
    const drag = textDragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = (e.clientX - drag.clientX) / effectiveScale
    const dy = (e.clientY - drag.clientY) / effectiveScale
    if (dx === 0 && dy === 0 && item.position !== 'custom') return
    updateContentText(item.id, {
      position: 'custom',
      customX: Math.max(0, Math.min(CANVAS_WIDTH - 24, drag.x + dx)),
      customY: Math.max(0, Math.min(CANVAS_HEIGHT - 24, drag.y + dy)),
    })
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
      {/* Top Canvas Toolbar: 选择 / 连线 / 交换 */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-1.5 border-b border-zinc-200 bg-white px-2 py-1.5">
        <div className="flex items-center rounded-lg bg-zinc-100 p-0.5 sm:gap-1">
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
        </div>

        <div className="hidden flex-1 truncate px-1 text-xs text-zinc-500 xl:block">
          {activeTool === 'connect' &&
            (connectSourceId ? '请点击第二个角色完成连线' : '依次点击两个角色创建连线')}
          {activeTool === 'swap' &&
            (swapSourceId ? '请点击第二个角色互换位置' : '依次点击两个角色互换位置')}
          {activeTool === 'select' &&
            (layout.mode === 'free'
              ? '自由模式：可拖拽头像，点击头像或箭头可单独编辑'
              : '点击头像、箭头或图片可在左侧单独修改样式')}
        </div>

        {/* Template actions and view zoom */}
        <div className="relative ml-auto flex shrink-0 items-center gap-1">
          <TemplateBar />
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
            onClick={() => setZoomMultiplier(1)}
            className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Centered Stage Area */}
      <div
        ref={containerRef}
        className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-2 sm:p-4"
      >
        <div
          style={{
            width: CANVAS_WIDTH * effectiveScale,
            height: CANVAS_HEIGHT * effectiveScale,
          }}
          className="relative shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
        >
          <div
            data-stage="true"
            style={{
              width: CANVAS_WIDTH,
              height: CANVAS_HEIGHT,
              transform: `scale(${effectiveScale})`,
              transformOrigin: 'top left',
              ...backgroundStyle,
            }}
            className="relative overflow-hidden select-none"
          >
            {/* Background Image Layer (independent of contentScale) */}
            {background.type === 'image' && background.imageUrl && (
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
              {contentImages.map((item) => {
                const isSelected = selectedContentImageId === item.id
                return (
                  <div
                    key={item.id}
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedContentImageId(item.id)
                    }}
                    style={{
                      ...getAnchorStyle(item.position, item.customX, item.customY, contentScale),
                      width: item.baseWidth * item.scale,
                      opacity: item.opacity,
                      borderRadius: item.borderRadius,
                    }}
                    className={cn(
                      'absolute cursor-pointer overflow-hidden transition-shadow',
                      isSelected && 'ring-4 ring-zinc-900/40 ring-offset-2'
                    )}
                  >
                    <img
                      src={item.url}
                      alt={item.name}
                      draggable={false}
                      className="h-auto w-full object-contain"
                    />
                  </div>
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
                    return (
                      <React.Fragment key={`m-${edge.id}`}>
                        <marker
                          id={`arrow-end-${edge.id}`}
                          viewBox="0 0 12 12"
                          refX="10"
                          refY="6"
                          markerWidth="7"
                          markerHeight="7"
                          orient="auto"
                        >
                          <path d="M 0 1 L 12 6 L 0 11 L 3 6 Z" fill={color} />
                        </marker>
                        <marker
                          id={`arrow-start-${edge.id}`}
                          viewBox="0 0 12 12"
                          refX="2"
                          refY="6"
                          markerWidth="7"
                          markerHeight="7"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 1 L 12 6 L 0 11 L 3 6 Z" fill={color} />
                        </marker>
                      </React.Fragment>
                    )
                  })}
                </defs>

                {computedEdges.map(({ edge, rel, geom }) => {
                  const pathD = `M ${geom.sx} ${geom.sy} Q ${geom.cx} ${geom.cy} ${geom.ex} ${geom.ey}`
                  const { color, label: labelText } = rel
                  const lineWidth = edge.lineWidth ?? 4.5
                  const isSelected = selectedEdgeId === edge.id
                  const dashArray =
                    edge.lineStyle === 'dashed'
                      ? '12 10'
                      : edge.lineStyle === 'dotted'
                        ? '3 8'
                        : undefined

                  return (
                    <g
                      key={edge.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleEdgeClick(edge.id)
                      }}
                      className="pointer-events-auto cursor-pointer"
                    >
                      {/* Invisible wider hit area */}
                      <path d={pathD} fill="none" stroke="transparent" strokeWidth={24} />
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
                            ? `url(#arrow-end-${edge.id})`
                            : undefined
                        }
                        markerStart={
                          edge.arrowType === 'double' ? `url(#arrow-start-${edge.id})` : undefined
                        }
                      />
                      {showEdgeLabels && labelText && (
                        <g transform={`translate(${geom.labelX}, ${geom.labelY})`}>
                          <rect
                            x={-(labelText.length * 9 + 16) / 2}
                            y={-13}
                            width={labelText.length * 9 + 16}
                            height={26}
                            rx={13}
                            fill="rgba(255,255,255,0.92)"
                            stroke={color}
                            strokeWidth={isSelected ? 2.6 : 1.8}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={color}
                            fontSize={14}
                            fontWeight={600}
                          >
                            {labelText}
                          </text>
                        </g>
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
                const isSelected = selectedCharacterId === c.id
                const isSource = connectSourceId === c.id || swapSourceId === c.id

                return (
                  <div
                    key={c.id}
                    onPointerDown={(e) => handlePointerDownNode(e, c.id)}
                    onPointerMove={handlePointerMoveNode}
                    onPointerUp={handlePointerUpNode}
                    onClick={() => {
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
                      'absolute flex flex-col items-center',
                      layout.mode === 'free' && activeTool === 'select'
                        ? 'cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer'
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
                          fontSize: globalAvatar.nameFontSize,
                          color: globalAvatar.nameColor,
                          backgroundColor: globalAvatar.nameBgColor,
                        }}
                        className="max-w-[200px] truncate rounded-full px-3 py-1 font-semibold leading-tight shadow-xs"
                      >
                        {c.name}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Work Brand / Logo + Label */}
              {brand.enabled && (brand.logoUrl || brand.label.trim()) && (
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
              {legend.enabled && relations.length > 0 && (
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
              {contentTexts.filter((item) => item.text.trim()).map((item) => {
                const scale = item.scale ?? 1
                return (
                  <div
                    key={item.id}
                    data-content-text={item.id}
                    onPointerDown={handlePointerDownText}
                    onPointerMove={(e) => handlePointerMoveText(e, item)}
                    onLostPointerCapture={() => { textDragRef.current = null }}
                    style={{
                      ...getAnchorStyle(item.position, item.customX, item.customY, contentScale),
                      backgroundColor: item.bgColor,
                      color: item.color,
                      fontSize: item.fontSize * scale,
                      textAlign: item.align,
                      padding: `${12 * scale}px ${16 * scale}px`,
                      borderRadius: 12 * scale,
                      lineHeight: 1.4,
                    }}
                    className="absolute w-max touch-none cursor-grab font-medium whitespace-pre active:cursor-grabbing"
                  >
                    {item.text.replace(/\r\n?/g, '\n')}{item.text.endsWith('\n') && '\u200b'}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar Below Canvas: Content Scale (affects exported content) */}
      <div className="z-20 flex items-center justify-between gap-3 border-t border-zinc-200 bg-white/95 px-3 py-1.5 backdrop-blur-sm">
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
      </div>
    </div>
  )
}
