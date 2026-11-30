export type LayoutPreset = 'circle' | 'concentric' | 'columns'
export type LayoutMode = LayoutPreset | 'free'

export type BorderColorMode = 'dark-gray' | 'auto-avatar' | 'custom'
export type ArrowType = 'none' | 'single' | 'double'
export type EdgeLineStyle = 'solid' | 'dashed' | 'dotted'
export type BackgroundType = 'solid' | 'gradient' | 'image'

export type CharacterStyleMode = 'global' | 'individual'

export interface CharacterNode {
  id: string
  name: string
  showName: boolean
  avatarUrl: string
  dominantColor: string
  styleMode: CharacterStyleMode
  // Null values are inherited until individual settings are first initialized.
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
  curveOffset?: number
  text?: string
  textMode?: 'box' | 'aligned'
  textSide?: 'above' | 'below'
  textPosition?: number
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
  lastPreset?: LayoutPreset
  // Circle
  circleRadius: number
  circleStartAngle: number
  // Concentric
  innerCount: number
  innerRadius: number
  outerRadius: number
  innerStartAngle: number
  outerStartAngle: number
  // Fixed-spacing grid
  gridColumns: number
  gridColumnGap: number
  gridRowGap: number
  gridDirection: 'column' | 'row'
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
  logoOffsetX: number
  logoOffsetY: number
  label: string
  labelSize: number
  labelOffsetX: number
  labelOffsetY: number
  labelColor: string
  position: CornerOrCustomPosition
  customX: number
  customY: number
}

export interface ContentBorderStyle {
  borderWidth?: number
  borderColor?: string
  borderOpacity?: number
}

export interface ContentTextItem extends ContentBorderStyle {
  id: string
  text: string
  fontSize: number
  color: string
  bgColor: string
  borderRadius?: number
  align: 'left' | 'center' | 'right'
  scale: number
  position: CornerOrCustomPosition
  customX: number
  customY: number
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

export interface ContentImageItem extends ContentBorderStyle {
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
  contentTexts: ContentTextItem[]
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
