export type LayoutPreset = 'circle' | 'concentric' | 'square'
export type LayoutMode = LayoutPreset | 'free'

export type BorderColorMode = 'dark-gray' | 'auto-avatar' | 'custom'
export type ArrowType = 'none' | 'single' | 'double'
export type EdgeLineStyle = 'solid' | 'dashed' | 'dotted'
export type BackgroundType = 'solid' | 'gradient' | 'image'

export interface CharacterNode {
  id: string
  name: string
  showName: boolean
  avatarUrl: string
  dominantColor: string
  // Individual override controls (null = follow global)
  size: number | null
  borderWidth: number | null
  borderColorMode: BorderColorMode | null
  customBorderColor: string
  // Image crop inside circle
  imageZoom: number
  imageOffsetX: number
  imageOffsetY: number
  // Free mode coordinates (on 1200x1200 logical canvas)
  x: number
  y: number
}

export interface RelationType {
  id: string
  label: string
  color: string
}

export interface ConnectionEdge {
  id: string
  fromId: string
  toId: string
  relationId: string
  arrowType: ArrowType
  // Individual style overrides
  lineWidth?: number
  lineStyle?: EdgeLineStyle
  customColor?: string | null
  customLabel?: string | null
  curveOffset?: number
}

export interface GlobalAvatarStyle {
  size: number
  borderWidth: number
  borderColorMode: BorderColorMode
  customBorderColor: string
  showName: boolean
  nameFontSize: number
  nameColor: string
  nameBgColor: string
}

export interface LayoutConfig {
  mode: LayoutMode
  // Circle
  circleRadius: number
  circleStartAngle: number
  // Concentric
  innerCount: number
  innerRadius: number
  outerRadius: number
  innerStartAngle: number
  outerStartAngle: number
  // Square / Rectangle perimeter or grid
  squareVariant: 'perimeter' | 'grid'
  squareSpreadX: number
  squareSpreadY: number
  gridColumns: number
}

export interface BackgroundConfig {
  type: BackgroundType
  solidColor: string
  gradientStart: string
  gradientEnd: string
  gradientAngle: number
  imageUrl: string | null
  imageFit: 'cover' | 'contain'
  imageBlur: number
  overlayColor: string
  overlayOpacity: number
}

export type CornerOrCustomPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'custom'

export interface WorkBrandConfig {
  enabled: boolean
  logoUrl: string | null
  logoSize: number
  label: string
  labelSize: number
  labelColor: string
  scale: number
  position: CornerOrCustomPosition
  customX: number
  customY: number
}

export interface IntroTextConfig {
  enabled: boolean
  text: string
  fontSize: number
  color: string
  bgColor: string
  align: 'left' | 'center' | 'right'
  scale: number
  position: CornerOrCustomPosition
  customX: number
  customY: number
  maxWidth: number
}

export interface LegendConfig {
  enabled: boolean
  scale: number
  position: CornerOrCustomPosition
  customX: number
  customY: number
  columns: number
  bgColor: string
  textColor: string
}

export interface ContentImageItem {
  id: string
  name: string
  url: string
  baseWidth: number
  scale: number
  opacity: number
  borderRadius: number
  position: CornerOrCustomPosition
  customX: number
  customY: number
}

export interface ChartDocumentData {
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
  showEdgeLabels: boolean
}

export interface ChartTemplate {
  id: string
  name: string
  isBuiltIn?: boolean
  updatedAt: number
  data: ChartDocumentData
}
