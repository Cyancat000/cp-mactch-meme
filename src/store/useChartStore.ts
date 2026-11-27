import { create } from 'zustand'
import { resolveCharacterStyle } from '@/lib/characterStyle'
import { extractDominantColor, readFileAsDataUrl, stripFileExtension } from '@/lib/color'
import { CANVAS_HEIGHT, CANVAS_WIDTH, computeCharacterPositions } from '@/lib/layout'
import type {
  ArrowType,
  BackgroundConfig,
  CharacterNode,
  CharacterStyleMode,
  ChartDocumentData,
  ChartTemplate,
  ConnectionEdge,
  ContentImageItem,
  GlobalAvatarStyle,
  ContentTextItem,
  LayoutConfig,
  LayoutMode,
  LayoutPreset,
  LegendConfig,
  RelationType,
  WorkBrandConfig,
} from '@/types/chart'

export type InteractionTool = 'select' | 'connect' | 'swap'

const TEMPLATES_STORAGE_KEY = 'cp-chart-templates-v1'
const ACTIVE_TEMPLATE_STORAGE_KEY = 'cp-chart-active-template-v1'

const DEFAULT_RELATIONS: RelationType[] = [
  { id: 'rel-cp', label: '最爱', color: '#ef4444' },
  { id: 'rel-crush', label: '喜欢', color: '#f97316' },
  { id: 'rel-affection', label: '好感', color: '#eab308' },
  { id: 'rel-bestie', label: 'CB', color: '#3b82f6' },
  { id: 'rel-rival', label: '亲情', color: '#8b5cf6' },
  { id: 'rel-neutral', label: '无感', color: '#22c55e' },
]

const DEFAULT_BRAND_OFFSETS = { logoOffsetX: 0, logoOffsetY: 0, labelOffsetX: 0, labelOffsetY: 0 }

const DEFAULT_GRID = { gridColumns: 4, gridColumnGap: 200, gridRowGap: 200, gridDirection: 'column' } as const

type StoredLayout = Omit<LayoutConfig, 'mode' | 'lastPreset' | keyof typeof DEFAULT_GRID> & {
  mode: LayoutMode | 'square'
  lastPreset?: LayoutPreset | 'square'
  squareVariant?: 'perimeter' | 'grid'
  squareSpreadX?: number
  squareSpreadY?: number
  gridColumns?: number
  gridColumnGap?: number
  gridRowGap?: number
  gridDirection?: LayoutConfig['gridDirection']
}

function migrateLayout(stored: StoredLayout, count: number): LayoutConfig {
  const { mode, lastPreset, squareVariant, squareSpreadX, squareSpreadY, ...rest } = stored
  const cols = Math.max(2, Math.min(10, Math.round(stored.gridColumns ?? DEFAULT_GRID.gridColumns)))
  const oldCols = Math.min(cols, count)
  const oldRows = oldCols > 0 ? Math.ceil(count / oldCols) : 0
  return {
    ...rest,
    mode: mode === 'square' ? 'columns' : mode,
    lastPreset: lastPreset === 'square' ? 'columns' : lastPreset,
    gridColumns: cols,
    gridColumnGap: stored.gridColumnGap ?? (squareVariant === 'grid' && oldCols > 1 && squareSpreadX != null
      ? Math.round(2 * squareSpreadX / (oldCols - 1)) : DEFAULT_GRID.gridColumnGap),
    gridRowGap: stored.gridRowGap ?? (squareVariant === 'grid' && oldRows > 1 && squareSpreadY != null
      ? Math.round(2 * squareSpreadY / (oldRows - 1)) : DEFAULT_GRID.gridRowGap),
    gridDirection: stored.gridDirection ?? (squareVariant === 'grid' ? 'row' : DEFAULT_GRID.gridDirection),
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function makeAvatarPlaceholderDataUrl(text: string, bg: string, fg = '#ffffff'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#18181b"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" fill="url(#g)"/>
    <circle cx="120" cy="94" r="38" fill="rgba(255,255,255,0.22)"/>
    <path d="M56 212c0-36 28-60 64-60s64 24 64 60" fill="rgba(255,255,255,0.22)"/>
    <text x="120" y="130" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="44" fill="${fg}">${text}</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const DEMO_CHARACTERS: CharacterNode[] = [
  {
    id: 'demo-1',
    name: '星野',
    showName: true,
    avatarUrl: makeAvatarPlaceholderDataUrl('星', '#f43f5e'),
    dominantColor: '#f43f5e',
    styleMode: 'global',
    size: null,
    borderWidth: null,
    borderColorMode: null,
    customBorderColor: '#f43f5e',
    imageZoom: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    x: 600,
    y: 240,
  },
  {
    id: 'demo-2',
    name: '白石',
    showName: true,
    avatarUrl: makeAvatarPlaceholderDataUrl('白', '#3b82f6'),
    dominantColor: '#3b82f6',
    styleMode: 'global',
    size: null,
    borderWidth: null,
    borderColorMode: null,
    customBorderColor: '#3b82f6',
    imageZoom: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    x: 942,
    y: 489,
  },
  {
    id: 'demo-3',
    name: '千秋',
    showName: true,
    avatarUrl: makeAvatarPlaceholderDataUrl('千', '#f59e0b'),
    dominantColor: '#f59e0b',
    styleMode: 'global',
    size: null,
    borderWidth: null,
    borderColorMode: null,
    customBorderColor: '#f59e0b',
    imageZoom: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    x: 811,
    y: 891,
  },
  {
    id: 'demo-4',
    name: '凛音',
    showName: true,
    avatarUrl: makeAvatarPlaceholderDataUrl('凛', '#8b5cf6'),
    dominantColor: '#8b5cf6',
    styleMode: 'global',
    size: null,
    borderWidth: null,
    borderColorMode: null,
    customBorderColor: '#8b5cf6',
    imageZoom: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    x: 389,
    y: 891,
  },
  {
    id: 'demo-5',
    name: '真昼',
    showName: true,
    avatarUrl: makeAvatarPlaceholderDataUrl('昼', '#10b981'),
    dominantColor: '#10b981',
    styleMode: 'global',
    size: null,
    borderWidth: null,
    borderColorMode: null,
    customBorderColor: '#10b981',
    imageZoom: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    x: 258,
    y: 489,
  },
]

const DEMO_EDGES: ConnectionEdge[] = [
  { id: 'edge-d1', fromId: 'demo-1', toId: 'demo-2', relationId: 'rel-cp', arrowType: 'double' },
  { id: 'edge-d2', fromId: 'demo-3', toId: 'demo-1', relationId: 'rel-crush', arrowType: 'single' },
  { id: 'edge-d3', fromId: 'demo-4', toId: 'demo-2', relationId: 'rel-rival', arrowType: 'none' },
  { id: 'edge-d4', fromId: 'demo-5', toId: 'demo-3', relationId: 'rel-bestie', arrowType: 'double' },
]

function createBaseDocument(withDemo: boolean): ChartDocumentData {
  return {
    characters: withDemo ? structuredClone(DEMO_CHARACTERS) : [],
    relations: structuredClone(DEFAULT_RELATIONS),
    edges: withDemo ? structuredClone(DEMO_EDGES) : [],
    globalAvatar: {
      size: 128,
      borderWidth: 5,
      borderColorMode: 'auto-avatar',
      customBorderColor: '#3f3f46',
      showName: true,
      nameFontSize: 22,
      nameColor: '#18181b',
      nameBgColor: 'rgba(255,255,255,0.88)',
    },
    layout: {
      mode: 'circle',
      circleRadius: 360,
      circleStartAngle: -90,
      innerCount: 3,
      innerRadius: 190,
      outerRadius: 420,
      innerStartAngle: -90,
      outerStartAngle: -90,
      ...DEFAULT_GRID,
    },
    background: {
      type: 'solid',
      solidColor: '#ffffff',
      gradientStart: '#fdf2f8',
      gradientEnd: '#eef2ff',
      gradientAngle: 135,
      imageUrl: null,
      imageFit: 'cover',
      imageBlur: 0,
      overlayColor: '#ffffff',
      overlayOpacity: 0,
    },
    brand: {
      enabled: withDemo,
      logoUrl: null,
      logoSize: 56,
      ...DEFAULT_BRAND_OFFSETS,
      label: withDemo ? '角色关系连线表' : '',
      labelSize: 32,
      labelColor: '#18181b',
      position: 'top-left',
      customX: 56,
      customY: 56,
    },
    contentTexts: withDemo ? [{
      id: 'text-demo',
      text: '个人向CP理解图，欢迎导出空白模板连出你的版本！',
      fontSize: 20,
      color: '#52525b',
      bgColor: 'rgba(244,244,245,0.75)',
      align: 'left',
      scale: 1,
      position: 'bottom-left',
      customX: 56,
      customY: 1080,
    }] : [],
    legend: {
      enabled: withDemo,
      scale: 1,
      position: 'top-right',
      customX: 900,
      customY: 56,
      columns: 1,
      bgColor: 'rgba(255,255,255,0.88)',
      textColor: '#18181b',
    },
    contentImages: [],
    contentScale: 1,
    showEdgeLabels: true,
  }
}

const BLANK_TEMPLATE: ChartTemplate = {
  id: 'tpl-blank',
  name: '空白模板',
  isBuiltIn: true,
  updatedAt: 0,
  data: createBaseDocument(false),
}

const BUILTIN_TEMPLATES: ChartTemplate[] = [
  {
    id: 'tpl-demo',
    name: '示例模板',
    isBuiltIn: true,
    updatedAt: 1,
    data: createBaseDocument(true),
  },
  BLANK_TEMPLATE,
]

function loadStoredTemplates(): ChartTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY)
    if (!raw) return BUILTIN_TEMPLATES
    const parsed = JSON.parse(raw) as (Omit<ChartTemplate, 'data'> & {
      data: Omit<ChartDocumentData, 'characters' | 'contentTexts' | 'layout' | 'brand' | 'edges'> & {
        edges: (ConnectionEdge & { customColor?: string | null; customLabel?: string | null })[]
        layout: StoredLayout
        brand: Omit<WorkBrandConfig, keyof typeof DEFAULT_BRAND_OFFSETS> &
          Partial<typeof DEFAULT_BRAND_OFFSETS> & { scale?: number }
        characters: (Omit<CharacterNode, 'styleMode'> & { styleMode?: CharacterStyleMode })[]
        contentTexts?: ContentTextItem[]
        intro?: Omit<ContentTextItem, 'id'> & { enabled: boolean }
      }
    })[]
    if (!Array.isArray(parsed) || parsed.length === 0) return BUILTIN_TEMPLATES
    // Ensure built-in templates always exist
    const ids = new Set(parsed.map((t) => t.id))
    const merged = parsed.map((template): ChartTemplate => {
      const builtIn = BUILTIN_TEMPLATES.find((t) => t.id === template.id)
      if (builtIn) return builtIn
      const { intro, characters: storedCharacters, layout: storedLayout, brand: storedBrand, relations: storedRelations, edges: storedEdges, ...rest } = template.data
      const relations = [...storedRelations]
      const relationsById = new Map(storedRelations.map((relation) => [relation.id, relation]))
      const relationsByStyle = new Map(storedRelations.map((relation) => [JSON.stringify([relation.label, relation.color]), relation]))
      const edges = storedEdges.map(({ customColor, customLabel, ...edge }): ConnectionEdge => {
        const relation = relationsById.get(edge.relationId)
        const text = edge.text ?? customLabel ?? undefined
        if (!relation || !customColor || customColor === relation.color) return { ...edge, text }
        const label = relation.label
        const color = customColor
        const key = JSON.stringify([label, color])
        let matching = relationsByStyle.get(key)
        if (!matching) {
          matching = { id: `rel-legacy-${edge.id}`, label, color }
          relations.push(matching)
          relationsByStyle.set(key, matching)
        }
        return { ...edge, text, relationId: matching.id }
      })
      const { scale: brandScale = 1, ...brand } = storedBrand
      const characters = storedCharacters.map((c): CharacterNode => {
        if (c.styleMode) return { ...c, styleMode: c.styleMode }
        const individual = c.size !== null || c.borderWidth !== null || c.borderColorMode !== null
          || !c.showName || c.imageZoom !== 1 || c.imageOffsetX !== 0 || c.imageOffsetY !== 0
        if (!individual) return { ...c, styleMode: 'global' }
        const global = rest.globalAvatar
        return {
          ...c,
          styleMode: 'individual',
          size: c.size ?? global.size,
          borderWidth: c.borderWidth ?? global.borderWidth,
          borderColorMode: c.borderColorMode ?? global.borderColorMode,
          customBorderColor: c.borderColorMode ? c.customBorderColor : global.customBorderColor,
          showName: c.showName && global.showName,
        }
      })
      const data = {
        ...rest,
        characters,
        relations,
        edges,
        layout: migrateLayout(storedLayout, characters.length),
        brand: {
          ...DEFAULT_BRAND_OFFSETS,
          ...brand,
          logoSize: brand.logoSize * brandScale,
          labelSize: brand.labelSize * brandScale,
        },
      }
      if (data.contentTexts) return { ...template, data: { ...data, contentTexts: data.contentTexts } }
      if (!intro?.enabled) return { ...template, data: { ...data, contentTexts: [] } }
      const { text, fontSize, color, bgColor, align, scale, position, customX, customY } = intro
      return {
        ...template,
        data: {
          ...data,
          contentTexts: [{ id: 'text-legacy', text, fontSize, color, bgColor, align, scale, position, customX, customY }],
        },
      }
    })
    for (const bi of BUILTIN_TEMPLATES) {
      if (!ids.has(bi.id)) merged.push(bi)
    }
    return merged
  } catch {
    return BUILTIN_TEMPLATES
  }
}

function saveTemplatesToStorage(templates: ChartTemplate[]) {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates))
  } catch {
    // Ignore quota exceeded silently
  }
}

function extractDocumentFromState(s: ChartState): ChartDocumentData {
  return structuredClone({
    characters: s.characters,
    relations: s.relations,
    edges: s.edges,
    globalAvatar: s.globalAvatar,
    layout: s.layout,
    background: s.background,
    brand: s.brand,
    contentTexts: s.contentTexts,
    legend: s.legend,
    contentImages: s.contentImages,
    contentScale: s.contentScale,
    showEdgeLabels: s.showEdgeLabels,
  })
}

export interface ChartState extends ChartDocumentData {
  // Multi-template management
  templates: ChartTemplate[]
  activeTemplateId: string

  // UI selection & interaction state
  selectedCharacterId: string | null
  selectedEdgeId: string | null
  selectedContentImageId: string | null
  activeTool: InteractionTool
  activeRelationId: string
  activeArrowType: ArrowType
  connectSourceId: string | null
  swapSourceId: string | null

  // Export settings
  exportResolution: number
  includeSourceFooterWithArrows: boolean
  includeSourceFooterTemplate: boolean
  showTemplateTips: boolean

  // Template Actions
  switchTemplate: (id: string) => void
  saveAsNewTemplate: (name: string) => void
  overwriteActiveTemplate: () => void
  deleteTemplate: (id: string) => void

  // Actions - Characters
  addCharactersFromFiles: (files: File[]) => Promise<number>
  updateCharacter: (id: string, patch: Partial<CharacterNode>) => void
  setCharacterStyleMode: (id: string, mode: CharacterStyleMode) => void
  removeCharacter: (id: string) => void
  swapCharacters: (idA: string, idB: string) => void
  moveCharacterFree: (id: string, x: number, y: number) => void
  clearCharacters: () => void

  // Actions - Global Avatar & Layout
  updateGlobalAvatar: (patch: Partial<GlobalAvatarStyle>) => void
  updateLayout: (patch: Partial<Omit<LayoutConfig, 'mode' | 'lastPreset'>>) => void
  setPresetLayout: (preset: LayoutPreset) => void
  convertToFreeMode: () => void

  // Actions - Content (Background, Brand, Legend, Text, Images, Scale)
  updateBackground: (patch: Partial<BackgroundConfig>) => void
  updateBrand: (patch: Partial<WorkBrandConfig>) => void
  addContentText: () => string
  updateContentText: (id: string, patch: Partial<ContentTextItem>) => void
  removeContentText: (id: string) => void
  updateLegend: (patch: Partial<LegendConfig>) => void
  addContentImage: (file: File) => Promise<void>
  updateContentImage: (id: string, patch: Partial<ContentImageItem>) => void
  removeContentImage: (id: string) => void
  setContentScale: (scale: number) => void

  // Actions - Relations & Connections
  addRelation: (label: string, color: string) => void
  updateRelation: (id: string, patch: Partial<RelationType>) => void
  removeRelation: (id: string) => void
  addEdge: (fromId: string, toId: string, relationId?: string, arrowType?: ArrowType) => void
  updateEdge: (id: string, patch: Partial<ConnectionEdge>) => void
  removeEdge: (id: string) => void
  clearEdges: () => void

  // Actions - Interaction
  setSelectedCharacterId: (id: string | null) => void
  setSelectedEdgeId: (id: string | null) => void
  setSelectedContentImageId: (id: string | null) => void
  setActiveTool: (tool: InteractionTool) => void
  setActiveRelationId: (id: string) => void
  setActiveArrowType: (arrow: ArrowType) => void
  handleCharacterClick: (id: string) => void
  handleEdgeClick: (id: string) => void
  setExportResolution: (res: number) => void
  setIncludeSourceFooterWithArrows: (val: boolean) => void
  setIncludeSourceFooterTemplate: (val: boolean) => void
  setShowTemplateTips: (val: boolean) => void
  setShowEdgeLabels: (val: boolean) => void
}

const initialTemplates = loadStoredTemplates()
const storedActiveId = typeof localStorage !== 'undefined'
  ? localStorage.getItem(ACTIVE_TEMPLATE_STORAGE_KEY)
  : null
const initialActiveTpl =
  initialTemplates.find((t) => t.id === storedActiveId) ?? BLANK_TEMPLATE

export const useChartStore = create<ChartState>((set, get) => ({
  ...structuredClone(initialActiveTpl.data),

  templates: initialTemplates,
  activeTemplateId: initialActiveTpl.id,

  selectedCharacterId: null,
  selectedEdgeId: null,
  selectedContentImageId: null,
  activeTool: 'select',
  activeRelationId: initialActiveTpl.data.relations[0]?.id ?? DEFAULT_RELATIONS[0].id,
  activeArrowType: 'double',
  connectSourceId: null,
  swapSourceId: null,

  exportResolution: 2400,
  includeSourceFooterWithArrows: false,
  includeSourceFooterTemplate: false,
  showTemplateTips: true,

  switchTemplate: (id) => {
    const tpl = get().templates.find((t) => t.id === id)
    if (!tpl) return
    try {
      localStorage.setItem(ACTIVE_TEMPLATE_STORAGE_KEY, id)
    } catch {
      // ignore
    }
    const cloned = structuredClone(tpl.data)
    set({
      ...cloned,
      activeTemplateId: id,
      selectedCharacterId: null,
      selectedEdgeId: null,
      selectedContentImageId: null,
      connectSourceId: null,
      swapSourceId: null,
      activeRelationId: cloned.relations[0]?.id ?? '',
    })
  },

  saveAsNewTemplate: (name) => {
    const state = get()
    const newTpl: ChartTemplate = {
      id: uid('tpl'),
      name: name.trim() || `自定义模板 ${state.templates.length - 1}`,
      isBuiltIn: false,
      updatedAt: Date.now(),
      data: extractDocumentFromState(state),
    }
    const next = [newTpl, ...state.templates]
    saveTemplatesToStorage(next)
    try {
      localStorage.setItem(ACTIVE_TEMPLATE_STORAGE_KEY, newTpl.id)
    } catch {
      // ignore
    }
    set({ templates: next, activeTemplateId: newTpl.id })
  },

  overwriteActiveTemplate: () => {
    const state = get()
    const current = state.templates.find((t) => t.id === state.activeTemplateId)
    if (!current || current.isBuiltIn) return
    const next = state.templates.map((t) =>
      t.id === state.activeTemplateId
        ? { ...t, updatedAt: Date.now(), data: extractDocumentFromState(state) }
        : t
    )
    saveTemplatesToStorage(next)
    set({ templates: next })
  },

  deleteTemplate: (id) => {
    const state = get()
    const target = state.templates.find((t) => t.id === id)
    if (!target || target.isBuiltIn) return
    const next = state.templates.filter((t) => t.id !== id)
    saveTemplatesToStorage(next)
    if (state.activeTemplateId === id) {
      const fallback = next[0]
      set({ templates: next })
      if (fallback) get().switchTemplate(fallback.id)
    } else {
      set({ templates: next })
    }
  },

  addCharactersFromFiles: async (files) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'))
    if (imageFiles.length === 0) return 0

    const created: CharacterNode[] = []
    for (const file of imageFiles) {
      const dataUrl = await readFileAsDataUrl(file)
      const dominantColor = await extractDominantColor(dataUrl)
      created.push({
        id: uid('char'),
        name: stripFileExtension(file.name),
        showName: true,
        avatarUrl: dataUrl,
        dominantColor,
        styleMode: 'global',
        size: null,
        borderWidth: null,
        borderColorMode: null,
        customBorderColor: '#3f3f46',
        imageZoom: 1,
        imageOffsetX: 0,
        imageOffsetY: 0,
        x: CANVAS_WIDTH / 2 + (Math.random() - 0.5) * 200,
        y: CANVAS_HEIGHT / 2 + (Math.random() - 0.5) * 200,
      })
    }

    set((state) => ({
      characters: [...state.characters, ...created],
      selectedCharacterId: created[created.length - 1]?.id ?? state.selectedCharacterId,
      selectedEdgeId: null,
      selectedContentImageId: null,
    }))
    return created.length
  },

  updateCharacter: (id, patch) =>
    set((state) => ({
      characters: state.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })),

  setCharacterStyleMode: (id, styleMode) =>
    set((state) => ({
      characters: state.characters.map((c) => {
        if (c.id !== id || c.styleMode === styleMode) return c
        if (styleMode === 'global' || c.size !== null || c.borderWidth !== null || c.borderColorMode !== null) {
          return { ...c, styleMode }
        }
        const { size, borderWidth, borderColorMode, customBorderColor, showName } =
          resolveCharacterStyle(c, state.globalAvatar)
        return { ...c, styleMode, size, borderWidth, borderColorMode, customBorderColor, showName }
      }),
    })),

  removeCharacter: (id) =>
    set((state) => ({
      characters: state.characters.filter((c) => c.id !== id),
      edges: state.edges.filter((e) => e.fromId !== id && e.toId !== id),
      selectedCharacterId: state.selectedCharacterId === id ? null : state.selectedCharacterId,
      connectSourceId: state.connectSourceId === id ? null : state.connectSourceId,
      swapSourceId: state.swapSourceId === id ? null : state.swapSourceId,
    })),

  swapCharacters: (idA, idB) => {
    if (idA === idB) return
    set((state) => {
      const idxA = state.characters.findIndex((c) => c.id === idA)
      const idxB = state.characters.findIndex((c) => c.id === idB)
      if (idxA === -1 || idxB === -1) return state

      const next = [...state.characters]
      const a = next[idxA]
      const b = next[idxB]

      if (state.layout.mode === 'free') {
        next[idxA] = { ...a, x: b.x, y: b.y }
        next[idxB] = { ...b, x: a.x, y: a.y }
      } else {
        next[idxA] = b
        next[idxB] = a
      }
      return { characters: next, swapSourceId: null }
    })
  },

  moveCharacterFree: (id, x, y) =>
    set((state) => ({
      characters: state.characters.map((c) =>
        c.id === id
          ? {
              ...c,
              x: Math.max(60, Math.min(CANVAS_WIDTH - 60, Math.round(x))),
              y: Math.max(60, Math.min(CANVAS_HEIGHT - 60, Math.round(y))),
            }
          : c
      ),
    })),

  clearCharacters: () =>
    set({
      characters: [],
      edges: [],
      selectedCharacterId: null,
      selectedEdgeId: null,
      connectSourceId: null,
      swapSourceId: null,
    }),

  updateGlobalAvatar: (patch) =>
    set((state) => ({ globalAvatar: { ...state.globalAvatar, ...patch } })),

  updateLayout: (patch) =>
    set((state) => state.layout.mode === 'free' ? state : { layout: { ...state.layout, ...patch } }),

  setPresetLayout: (preset) =>
    set((state) => {
      const layout = { ...state.layout, mode: preset, lastPreset: preset }
      if (state.layout.mode !== 'free') return { layout }
      const positions = computeCharacterPositions(state.characters, layout)
      const characters = state.characters.map((c) => ({ ...c, ...positions[c.id] }))
      return { characters, layout }
    }),

  convertToFreeMode: () =>
    set((state) => {
      if (state.layout.mode === 'free') return state
      const positions = computeCharacterPositions(state.characters, state.layout)
      const characters = state.characters.map((c) => {
        const pos = positions[c.id]
        return pos ? { ...c, x: pos.x, y: pos.y } : c
      })
      return {
        characters,
        layout: { ...state.layout, mode: 'free', lastPreset: state.layout.mode },
      }
    }),

  updateBackground: (patch) =>
    set((state) => ({ background: { ...state.background, ...patch } })),

  updateBrand: (patch) =>
    set((state) => ({ brand: { ...state.brand, ...patch } })),

  addContentText: () => {
    const id = uid('text')
    set((state) => {
      const offset = (state.contentTexts.length % 10) * 32
      const item: ContentTextItem = {
        id,
        text: '新文本',
        fontSize: 20,
        color: '#52525b',
        bgColor: 'rgba(244,244,245,0.75)',
        align: 'left',
        scale: 1,
        position: 'custom',
        customX: 420 + offset,
        customY: 520 + offset,
      }
      return { contentTexts: [...state.contentTexts, item] }
    })
    return id
  },

  updateContentText: (id, patch) =>
    set((state) => ({
      contentTexts: state.contentTexts.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })),

  removeContentText: (id) =>
    set((state) => ({ contentTexts: state.contentTexts.filter((item) => item.id !== id) })),

  updateLegend: (patch) =>
    set((state) => ({ legend: { ...state.legend, ...patch } })),

  addContentImage: async (file) => {
    if (!file.type.startsWith('image/')) return
    const url = await readFileAsDataUrl(file)
    const item: ContentImageItem = {
      id: uid('cimg'),
      name: stripFileExtension(file.name),
      url,
      baseWidth: 220,
      scale: 1,
      opacity: 1,
      borderRadius: 12,
      position: 'bottom-right',
      customX: 900,
      customY: 900,
    }
    set((state) => ({
      contentImages: [...state.contentImages, item],
      selectedContentImageId: item.id,
      selectedCharacterId: null,
      selectedEdgeId: null,
    }))
  },

  updateContentImage: (id, patch) =>
    set((state) => ({
      contentImages: state.contentImages.map((img) => (img.id === id ? { ...img, ...patch } : img)),
    })),

  removeContentImage: (id) =>
    set((state) => ({
      contentImages: state.contentImages.filter((img) => img.id !== id),
      selectedContentImageId: state.selectedContentImageId === id ? null : state.selectedContentImageId,
    })),

  setContentScale: (scale) => set({ contentScale: Math.max(0.5, Math.min(1.8, scale)) }),

  addRelation: (label, color) => {
    const newRel: RelationType = {
      id: uid('rel'),
      label: label.trim() || '新关系',
      color,
    }
    set((state) => ({
      relations: [...state.relations, newRel],
      activeRelationId: newRel.id,
    }))
  },

  updateRelation: (id, patch) =>
    set((state) => ({
      relations: state.relations.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    })),

  removeRelation: (id) =>
    set((state) => {
      const remaining = state.relations.filter((r) => r.id !== id)
      return {
        relations: remaining,
        edges: state.edges.filter((e) => e.relationId !== id),
        activeRelationId:
          state.activeRelationId === id ? (remaining[0]?.id ?? '') : state.activeRelationId,
      }
    }),

  addEdge: (fromId, toId, relationId, arrowType) => {
    if (fromId === toId) return
    const state = get()
    const relId = relationId ?? state.activeRelationId
    if (!relId) return
    const edge: ConnectionEdge = {
      id: uid('edge'),
      fromId,
      toId,
      relationId: relId,
      arrowType: arrowType ?? state.activeArrowType,
      lineWidth: 4.5,
      lineStyle: 'solid',
    }
    set((s) => ({
      edges: [...s.edges, edge],
      selectedEdgeId: edge.id,
      selectedCharacterId: null,
      selectedContentImageId: null,
    }))
  },

  updateEdge: (id, patch) =>
    set((state) => ({
      edges: state.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    })),

  removeEdge: (id) =>
    set((state) => ({
      edges: state.edges.filter((e) => e.id !== id),
      selectedEdgeId: state.selectedEdgeId === id ? null : state.selectedEdgeId,
    })),

  clearEdges: () => set({ edges: [], selectedEdgeId: null }),

  setSelectedCharacterId: (id) =>
    set({ selectedCharacterId: id, selectedEdgeId: null, selectedContentImageId: null }),

  setSelectedEdgeId: (id) =>
    set({ selectedEdgeId: id, selectedCharacterId: null, selectedContentImageId: null }),

  setSelectedContentImageId: (id) =>
    set({ selectedContentImageId: id, selectedCharacterId: null, selectedEdgeId: null }),

  setActiveTool: (tool) =>
    set({
      activeTool: tool,
      connectSourceId: null,
      swapSourceId: null,
    }),

  setActiveRelationId: (id) => set({ activeRelationId: id }),
  setActiveArrowType: (arrow) => set({ activeArrowType: arrow }),

  handleCharacterClick: (id) => {
    const state = get()
    if (state.activeTool === 'connect') {
      if (!state.connectSourceId) {
        set({ connectSourceId: id, selectedCharacterId: id, selectedEdgeId: null })
      } else if (state.connectSourceId === id) {
        set({ connectSourceId: null })
      } else {
        state.addEdge(state.connectSourceId, id)
        set({ connectSourceId: null })
      }
      return
    }

    if (state.activeTool === 'swap') {
      if (!state.swapSourceId) {
        set({ swapSourceId: id, selectedCharacterId: id, selectedEdgeId: null })
      } else if (state.swapSourceId === id) {
        set({ swapSourceId: null })
      } else {
        state.swapCharacters(state.swapSourceId, id)
      }
      return
    }

    set({
      selectedCharacterId: id,
      selectedEdgeId: null,
      selectedContentImageId: null,
    })
  },

  handleEdgeClick: (id) => {
    set({
      selectedEdgeId: id,
      selectedCharacterId: null,
      selectedContentImageId: null,
    })
  },

  setExportResolution: (res) => set({ exportResolution: res }),
  setIncludeSourceFooterWithArrows: (val) => set({ includeSourceFooterWithArrows: val }),
  setIncludeSourceFooterTemplate: (val) => set({ includeSourceFooterTemplate: val }),
  setShowTemplateTips: (val) => set({ showTemplateTips: val }),
  setShowEdgeLabels: (val) => set({ showEdgeLabels: val }),
}))
