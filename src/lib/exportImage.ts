import { CANVAS_HEIGHT, CANVAS_WIDTH, computeCharacterPositions, computeEdgeGeometry } from '@/lib/layout'
import type {
  BackgroundConfig,
  CharacterNode,
  ConnectionEdge,
  ContentImageItem,
  CornerOrCustomPosition,
  GlobalAvatarStyle,
  IntroTextConfig,
  LayoutConfig,
  LegendConfig,
  RelationType,
  WorkBrandConfig,
} from '@/types/chart'

export interface ExportChartOptions {
  characters: CharacterNode[]
  relations: RelationType[]
  edges: ConnectionEdge[]
  globalAvatar: GlobalAvatarStyle
  layout: LayoutConfig
  background: BackgroundConfig
  brand: WorkBrandConfig
  intro: IntroTextConfig
  legend: LegendConfig
  contentImages: ContentImageItem[]
  contentScale: number
  showArrows: boolean
  showEdgeLabels: boolean
  includeSourceFooter: boolean
  exportResolution: number
}

const FOOTER_HEIGHT = 56

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function resolveBorderColor(c: CharacterNode, global: GlobalAvatarStyle): string {
  const mode = c.borderColorMode ?? global.borderColorMode
  if (mode === 'auto-avatar') return c.dominantColor || '#3f3f46'
  if (mode === 'custom') return c.borderColorMode ? c.customBorderColor : global.customBorderColor
  return '#3f3f46'
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  color: string,
  size = 15
) {
  const angle = Math.atan2(tipY - fromY, tipX - fromX)
  ctx.save()
  ctx.translate(tipX, tipY)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-size, -size * 0.56)
  ctx.lineTo(-size * 0.72, 0)
  ctx.lineTo(-size, size * 0.56)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split(/\r?\n/)
  const lines: string[] = []
  for (const para of paragraphs) {
    if (!para) {
      lines.push('')
      continue
    }
    let current = ''
    for (const ch of para) {
      const test = current + ch
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = ch
      } else {
        current = test
      }
    }
    if (current) lines.push(current)
  }
  return lines
}

function resolveBoxAnchor(
  position: CornerOrCustomPosition,
  boxW: number,
  boxH: number,
  customX: number,
  customY: number
): { x: number; y: number } {
  const pad = 42
  switch (position) {
    case 'top-left':
      return { x: pad, y: pad }
    case 'top-center':
      return { x: (CANVAS_WIDTH - boxW) / 2, y: pad }
    case 'top-right':
      return { x: CANVAS_WIDTH - boxW - pad, y: pad }
    case 'bottom-left':
      return { x: pad, y: CANVAS_HEIGHT - boxH - pad }
    case 'bottom-center':
      return { x: (CANVAS_WIDTH - boxW) / 2, y: CANVAS_HEIGHT - boxH - pad }
    case 'bottom-right':
      return { x: CANVAS_WIDTH - boxW - pad, y: CANVAS_HEIGHT - boxH - pad }
    case 'custom':
    default:
      return { x: customX, y: customY }
  }
}

export async function exportChartToPng(options: ExportChartOptions): Promise<Blob> {
  const {
    characters,
    relations,
    edges,
    globalAvatar,
    layout,
    background,
    brand,
    intro,
    legend,
    contentImages,
    contentScale,
    showArrows,
    showEdgeLabels,
    includeSourceFooter,
    exportResolution,
  } = options

  const exportScale = exportResolution / CANVAS_WIDTH
  const totalHeight = CANVAS_HEIGHT + (includeSourceFooter ? FOOTER_HEIGHT : 0)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(CANVAS_WIDTH * exportScale)
  canvas.height = Math.round(totalHeight * exportScale)

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  ctx.scale(exportScale, exportScale)

  // Preload images in parallel
  const [bgImg, logoImg, avatarImgs, extraContentImgs] = await Promise.all([
    background.type === 'image' && background.imageUrl ? loadImage(background.imageUrl) : Promise.resolve(null),
    brand.enabled && brand.logoUrl ? loadImage(brand.logoUrl) : Promise.resolve(null),
    Promise.all(characters.map((c) => loadImage(c.avatarUrl))),
    Promise.all(contentImages.map((img) => loadImage(img.url))),
  ])

  // 1. Background (independent of contentScale)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  ctx.clip()

  if (background.type === 'solid') {
    ctx.fillStyle = background.solidColor
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  } else if (background.type === 'gradient') {
    const rad = ((background.gradientAngle - 90) * Math.PI) / 180
    const len = CANVAS_WIDTH * 0.72
    const cx = CANVAS_WIDTH / 2
    const cy = CANVAS_HEIGHT / 2
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len
    )
    grad.addColorStop(0, background.gradientStart)
    grad.addColorStop(1, background.gradientEnd)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  } else if (background.type === 'image') {
    ctx.fillStyle = background.solidColor || '#ffffff'
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
    if (bgImg) {
      ctx.save()
      if (background.imageBlur > 0) {
        ctx.filter = `blur(${background.imageBlur}px)`
      }
      const scale =
        background.imageFit === 'cover'
          ? Math.max(CANVAS_WIDTH / bgImg.width, CANVAS_HEIGHT / bgImg.height)
          : Math.min(CANVAS_WIDTH / bgImg.width, CANVAS_HEIGHT / bgImg.height)
      const dw = bgImg.width * scale
      const dh = bgImg.height * scale
      const dx = (CANVAS_WIDTH - dw) / 2
      const dy = (CANVAS_HEIGHT - dh) / 2
      ctx.drawImage(bgImg, dx, dy, dw, dh)
      ctx.restore()
    }
    if (background.overlayOpacity > 0) {
      ctx.save()
      ctx.globalAlpha = background.overlayOpacity
      ctx.fillStyle = background.overlayColor
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
      ctx.restore()
    }
  }
  ctx.restore()

  // Apply global contentScale around canvas center for all foreground content
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  ctx.clip()
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2)
  ctx.scale(contentScale, contentScale)
  ctx.translate(-CANVAS_WIDTH / 2, -CANVAS_HEIGHT / 2)

  const positions = computeCharacterPositions(characters, layout)
  const charMap = new Map(characters.map((c) => [c.id, c]))
  const relMap = new Map(relations.map((r) => [r.id, r]))

  // 2. Uploaded Content Images
  for (let i = 0; i < contentImages.length; i++) {
    const item = contentImages[i]
    const img = extraContentImgs[i]
    if (!img) continue
    const w = item.baseWidth * item.scale
    const h = (img.height / img.width) * w
    const { x, y } = resolveBoxAnchor(item.position, w, h, item.customX, item.customY)
    ctx.save()
    ctx.globalAlpha = item.opacity
    drawRoundedRect(ctx, x, y, w, h, item.borderRadius)
    ctx.clip()
    ctx.drawImage(img, x, y, w, h)
    ctx.restore()
  }

  // 3. Edges (only when exporting with arrows)
  if (showArrows && edges.length > 0) {
    const pairBuckets = new Map<string, ConnectionEdge[]>()
    for (const edge of edges) {
      const pairKey = [edge.fromId, edge.toId].sort().join('::')
      const list = pairBuckets.get(pairKey) ?? []
      list.push(edge)
      pairBuckets.set(pairKey, list)
    }

    for (const edge of edges) {
      const fromChar = charMap.get(edge.fromId)
      const toChar = charMap.get(edge.toId)
      const fromPos = positions[edge.fromId]
      const toPos = positions[edge.toId]
      const rel = relMap.get(edge.relationId)
      if (!fromChar || !toChar || !fromPos || !toPos || !rel) continue

      const pairKey = [edge.fromId, edge.toId].sort().join('::')
      const bucket = pairBuckets.get(pairKey) ?? [edge]
      const idxInPair = bucket.findIndex((e) => e.id === edge.id)

      const r1 = (fromChar.size ?? globalAvatar.size) / 2 + (fromChar.borderWidth ?? globalAvatar.borderWidth)
      const r2 = (toChar.size ?? globalAvatar.size) / 2 + (toChar.borderWidth ?? globalAvatar.borderWidth)

      const geom = computeEdgeGeometry(fromPos, toPos, r1, r2, idxInPair, bucket.length, edge.curveOffset ?? 0)
      const color = edge.customColor || rel.color
      const lineWidth = edge.lineWidth ?? 4.5
      const labelText = edge.customLabel !== undefined && edge.customLabel !== null ? edge.customLabel : rel.label

      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = lineWidth
      ctx.lineCap = 'round'
      if (edge.lineStyle === 'dashed') ctx.setLineDash([12, 10])
      else if (edge.lineStyle === 'dotted') ctx.setLineDash([3, 8])

      ctx.beginPath()
      ctx.moveTo(geom.sx, geom.sy)
      ctx.quadraticCurveTo(geom.cx, geom.cy, geom.ex, geom.ey)
      ctx.stroke()
      ctx.setLineDash([])

      const arrowSize = Math.max(13, lineWidth * 3.3)
      if (edge.arrowType === 'single' || edge.arrowType === 'double') {
        drawArrowHead(ctx, geom.ex, geom.ey, geom.cx, geom.cy, color, arrowSize)
      }
      if (edge.arrowType === 'double') {
        drawArrowHead(ctx, geom.sx, geom.sy, geom.cx, geom.cy, color, arrowSize)
      }

      if (showEdgeLabels && labelText) {
        ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
        const textW = ctx.measureText(labelText).width
        const pillW = textW + 16
        const pillH = 26
        drawRoundedRect(ctx, geom.labelX - pillW / 2, geom.labelY - pillH / 2, pillW, pillH, 13)
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        ctx.fill()
        ctx.strokeStyle = color
        ctx.lineWidth = 1.8
        ctx.stroke()

        ctx.fillStyle = color
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(labelText, geom.labelX, geom.labelY + 0.5)
      }
      ctx.restore()
    }
  }

  // 4. Character Avatars & Names
  for (let i = 0; i < characters.length; i++) {
    const c = characters[i]
    const pos = positions[c.id]
    if (!pos) continue

    const diameter = c.size ?? globalAvatar.size
    const radius = diameter / 2
    const borderWidth = c.borderWidth ?? globalAvatar.borderWidth
    const borderColor = resolveBorderColor(c, globalAvatar)
    const img = avatarImgs[i]

    ctx.save()
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2)
    ctx.closePath()
    ctx.fillStyle = '#f4f4f5'
    ctx.fill()
    ctx.clip()

    if (img) {
      const baseScale = Math.max(diameter / img.width, diameter / img.height)
      const scale = baseScale * (c.imageZoom || 1)
      const dw = img.width * scale
      const dh = img.height * scale
      const dx = pos.x - dw / 2 + (c.imageOffsetX || 0)
      const dy = pos.y - dh / 2 + (c.imageOffsetY || 0)
      ctx.drawImage(img, dx, dy, dw, dh)
    }
    ctx.restore()

    if (borderWidth > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, radius + borderWidth / 2, 0, Math.PI * 2)
      ctx.strokeStyle = borderColor
      ctx.lineWidth = borderWidth
      ctx.stroke()
      ctx.restore()
    }

    if (globalAvatar.showName && c.showName && c.name.trim()) {
      ctx.save()
      const fontSize = globalAvatar.nameFontSize
      ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`
      const textW = ctx.measureText(c.name).width
      const pillW = textW + 20
      const pillH = fontSize + 12
      const pillY = pos.y + radius + borderWidth + 10

      drawRoundedRect(ctx, pos.x - pillW / 2, pillY, pillW, pillH, pillH / 2)
      ctx.fillStyle = globalAvatar.nameBgColor
      ctx.fill()

      ctx.fillStyle = globalAvatar.nameColor
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(c.name, pos.x, pillY + pillH / 2 + 0.5)
      ctx.restore()
    }
  }

  // 5. Work Logo & Label (with independent brand.scale)
  if (brand.enabled && (logoImg || brand.label.trim())) {
    const s = brand.scale ?? 1
    ctx.save()
    const logoSize = brand.logoSize * s
    const labelSize = brand.labelSize * s
    ctx.font = `700 ${labelSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`
    const labelW = brand.label.trim() ? ctx.measureText(brand.label).width : 0
    const gap = logoImg && labelW > 0 ? 14 * s : 0
    const logoW = logoImg ? logoSize : 0
    const boxW = logoW + gap + labelW
    const boxH = Math.max(logoW, labelSize * 1.25)
    const { x, y } = resolveBoxAnchor(brand.position, boxW, boxH, brand.customX, brand.customY)

    if (logoImg) {
      const scale = Math.min(logoSize / logoImg.width, logoSize / logoImg.height)
      const dw = logoImg.width * scale
      const dh = logoImg.height * scale
      ctx.drawImage(logoImg, x + (logoSize - dw) / 2, y + (boxH - dh) / 2, dw, dh)
    }

    if (brand.label.trim()) {
      ctx.fillStyle = brand.labelColor
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(brand.label, x + logoW + gap, y + boxH / 2 + 1)
    }
    ctx.restore()
  }

  // 6. Relation Legend (with independent legend.scale)
  if (legend.enabled && relations.length > 0) {
    const s = legend.scale ?? 1
    ctx.save()
    const cols = Math.max(1, legend.columns)
    const rows = Math.ceil(relations.length / cols)
    const itemH = 30 * s
    const colW = 196 * s
    const pad = 16 * s
    const boxW = cols * colW + pad * 2
    const boxH = rows * itemH + pad * 2
    const { x, y } = resolveBoxAnchor(legend.position, boxW, boxH, legend.customX, legend.customY)

    drawRoundedRect(ctx, x, y, boxW, boxH, 12 * s)
    ctx.fillStyle = legend.bgColor
    ctx.fill()
    ctx.strokeStyle = 'rgba(24,24,27,0.1)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.font = `500 ${16 * s}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    relations.forEach((rel, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const ix = x + pad + col * colW
      const iy = y + pad + row * itemH + itemH / 2

      ctx.strokeStyle = rel.color
      ctx.lineWidth = 4 * s
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(ix, iy)
      ctx.lineTo(ix + 24 * s, iy)
      ctx.stroke()

      ctx.fillStyle = legend.textColor
      ctx.fillText(rel.label, ix + 34 * s, iy + 0.5, colW - 42 * s)
    })
    ctx.restore()
  }

  // 7. Intro Text (with independent intro.scale)
  if (intro.enabled && intro.text.trim()) {
    const s = intro.scale ?? 1
    ctx.save()
    const fontSize = intro.fontSize * s
    const maxWidth = intro.maxWidth * s
    ctx.font = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif`
    const padX = 18 * s
    const padY = 14 * s
    const lines = wrapLines(ctx, intro.text, maxWidth - padX * 2)
    const lineHeight = fontSize * 1.4
    const boxW = Math.min(
      maxWidth,
      Math.max(...lines.map((l) => ctx.measureText(l).width), 80 * s) + padX * 2
    )
    const boxH = lines.length * lineHeight + padY * 2
    const { x, y } = resolveBoxAnchor(intro.position, boxW, boxH, intro.customX, intro.customY)

    drawRoundedRect(ctx, x, y, boxW, boxH, 12 * s)
    ctx.fillStyle = intro.bgColor
    ctx.fill()

    ctx.fillStyle = intro.color
    ctx.textBaseline = 'top'
    ctx.textAlign = intro.align
    const textX =
      intro.align === 'left' ? x + padX : intro.align === 'center' ? x + boxW / 2 : x + boxW - padX

    lines.forEach((line, idx) => {
      ctx.fillText(line, textX, y + padY + idx * lineHeight)
    })
    ctx.restore()
  }

  ctx.restore() // end contentScale transform

  // 8. Source Footer
  if (includeSourceFooter) {
    ctx.save()
    const fy = CANVAS_HEIGHT
    ctx.fillStyle = '#18181b'
    ctx.fillRect(0, fy, CANVAS_WIDTH, FOOTER_HEIGHT)

    ctx.fillStyle = '#fafafa'
    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textBaseline = 'middle'
    const midY = fy + FOOTER_HEIGHT / 2

    ctx.textAlign = 'left'
    ctx.fillText('CP连线制作器', 28, midY)

    ctx.textAlign = 'center'
    ctx.fillText('Designed & Developed with love by Heki喵', CANVAS_WIDTH / 2, midY)

    ctx.textAlign = 'right'
    ctx.fillText('制作你的CP连线图: cp.hekinyan.vip', CANVAS_WIDTH - 28, midY)
    ctx.restore()
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('PNG export failed'))
    }, 'image/png')
  })
}
