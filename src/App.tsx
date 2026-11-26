import React, { useEffect, useState } from 'react'
import {
  Users,
  LayoutGrid,
  GitBranch,
  Layers,
  Download,
  HeartHandshake,
  SlidersHorizontal,
} from 'lucide-react'
import { ChartCanvas } from '@/components/ChartCanvas'
import { TemplateBar } from '@/components/TemplateBar'
import { LeftInspectorPanel } from '@/components/panels/LeftInspectorPanel'
import { CharactersPanel } from '@/components/panels/CharactersPanel'
import { LayoutStylePanel } from '@/components/panels/LayoutStylePanel'
import { RelationsPanel } from '@/components/panels/RelationsPanel'
import { DecorPanel } from '@/components/panels/DecorPanel'
import { ExportPanel } from '@/components/panels/ExportPanel'
import { useChartStore } from '@/store/useChartStore'
import { cn } from '@/lib/utils'

type RightTabId = 'characters' | 'layout' | 'relations' | 'content' | 'export'
type MobileTabId = 'inspector' | RightTabId

const RIGHT_TABS: { id: RightTabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'characters', label: '角色', icon: Users },
  { id: 'layout', label: '排版', icon: LayoutGrid },
  { id: 'relations', label: '连线', icon: GitBranch },
  { id: 'content', label: '内容', icon: Layers },
  { id: 'export', label: '导出', icon: Download },
]

export function App() {
  const [rightTab, setRightTab] = useState<RightTabId>('characters')
  const [mobileTab, setMobileTab] = useState<MobileTabId>('characters')
  const [pasteToast, setPasteToast] = useState<string | null>(null)

  const addCharactersFromFiles = useChartStore((s) => s.addCharactersFromFiles)
  const selectedCharacterId = useChartStore((s) => s.selectedCharacterId)
  const selectedEdgeId = useChartStore((s) => s.selectedEdgeId)
  const selectedContentImageId = useChartStore((s) => s.selectedContentImageId)

  const hasSelection = Boolean(selectedCharacterId || selectedEdgeId || selectedContentImageId)

  // Global Ctrl+V / Cmd+V clipboard image paste support
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const files: File[] = []
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) files.push(f)
        }
      }
      if (files.length > 0) {
        e.preventDefault()
        const count = await addCharactersFromFiles(files)
        if (count > 0) {
          setPasteToast(`已从剪贴板导入 ${count} 张头像`)
          setTimeout(() => setPasteToast(null), 2600)
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [addCharactersFromFiles])

  const renderRightPanel = (tab: RightTabId) => {
    switch (tab) {
      case 'characters':
        return <CharactersPanel />
      case 'layout':
        return <LayoutStylePanel />
      case 'relations':
        return <RelationsPanel />
      case 'content':
        return <DecorPanel />
      case 'export':
        return <ExportPanel />
    }
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-zinc-50 text-zinc-950">
      {/* Top Header with Template Switcher */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-white">
            <HeartHandshake className="h-4 w-4" />
          </div>
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-zinc-950">
              CP连线制作器
            </h1>
            <span className="hidden text-xs text-zinc-400 md:inline">
              左侧修改单项样式 · 右侧调整全局设置
            </span>
          </div>
        </div>

        <TemplateBar />
      </header>

      {/* Main Responsive Workspace:
          Desktop (lg+): 3 columns [Left Individual Inspector] | [Center Canvas] | [Right Global Panels]
          Mobile (375px - md): Stacked [Top Canvas] + [Bottom Tabbed Panels including 单项 tab]
      */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Desktop Left Sidebar: Individual Element Inspector */}
        <aside className="hidden min-h-0 w-[300px] shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 lg:flex xl:w-[320px]">
          <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-zinc-200 bg-white px-3">
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-600" />
            <span className="text-xs font-semibold text-zinc-900">单项修改</span>
            {hasSelection && (
              <span className="ml-auto rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
                已选中
              </span>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <LeftInspectorPanel />
          </div>
        </aside>

        {/* Center Canvas Stage */}
        <main className="h-[44dvh] shrink-0 border-b border-zinc-200 lg:h-full lg:min-w-0 lg:flex-1 lg:border-r lg:border-b-0">
          <ChartCanvas />
        </main>

        {/* Desktop Right Sidebar: Global Settings */}
        <aside className="hidden min-h-0 w-[340px] shrink-0 flex-col bg-zinc-50 lg:flex xl:w-[370px]">
          <nav className="grid shrink-0 grid-cols-5 border-b border-zinc-200 bg-white px-1.5 py-1.5">
            {RIGHT_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = rightTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[11px] font-medium transition-colors',
                    isActive
                      ? 'bg-zinc-900 text-white shadow-2xs'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{tab.label}</span>
                </button>
              )
            })}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">{renderRightPanel(rightTab)}</div>
        </aside>

        {/* Mobile Bottom Panel (375px - <lg) */}
        <aside className="flex min-h-0 flex-1 flex-col bg-zinc-50 lg:hidden">
          <nav className="grid shrink-0 grid-cols-6 border-b border-zinc-200 bg-white px-1 py-1">
            <button
              type="button"
              onClick={() => setMobileTab('inspector')}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition-colors',
                mobileTab === 'inspector'
                  ? 'bg-zinc-900 text-white shadow-2xs'
                  : 'text-zinc-600 hover:bg-zinc-100'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>单项</span>
              {hasSelection && mobileTab !== 'inspector' && (
                <span className="absolute top-1 right-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
              )}
            </button>
            {RIGHT_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = mobileTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition-colors',
                    isActive
                      ? 'bg-zinc-900 text-white shadow-2xs'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{tab.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
            {mobileTab === 'inspector' ? <LeftInspectorPanel /> : renderRightPanel(mobileTab)}
          </div>
        </aside>
      </div>

      {/* Paste Toast */}
      {pasteToast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {pasteToast}
        </div>
      )}
    </div>
  )
}

export default App
