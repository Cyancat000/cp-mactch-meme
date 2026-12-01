import React, { useEffect, useRef, useState } from 'react'
import {
  Users,
  LayoutGrid,
  GitBranch,
  Layers,
  Download,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react'
import { ChartCanvas } from '@/components/ChartCanvas'
import { EditorTutorial } from '@/components/EditorTutorial'
import { TUTORIAL_STEPS } from '@/lib/tutorialSteps'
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

const MOBILE_TABS = [{ id: 'inspector', label: '单项', icon: SlidersHorizontal } as const, ...RIGHT_TABS]

const TUTORIAL_SEEN_KEY = 'cp-mactch-meme:editor-tutorial-seen'

function initialTutorial(): 'welcome' | null {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) ? null : 'welcome'
  } catch {
    return 'welcome'
  }
}

export function App() {
  const [rightTab, setRightTab] = useState<RightTabId>('characters')
  const [mobileTab, setMobileTab] = useState<MobileTabId | null>(null)
  const [pasteToast, setPasteToast] = useState({ text: '', open: false })
  const pasteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(pasteTimer.current), [])
  const [tutorial, setTutorial] = useState<{ open: boolean; index: number | 'welcome' }>(() => {
    const initial = initialTutorial()
    return { open: initial !== null, index: initial ?? 0 }
  })
  const workspace = useRef<HTMLDivElement>(null)
  const tutorialOpen = tutorial.open
  const step = tutorialOpen && typeof tutorial.index === 'number' ? TUTORIAL_STEPS[tutorial.index] : undefined
  const tutorialTab = step && 'tab' in step ? step.tab : undefined
  const visibleRightTab = tutorialTab && tutorialTab !== 'inspector' ? tutorialTab : rightTab
  const visibleMobileTab = (tutorialOpen ? tutorialTab : mobileTab) ?? null
  // Keep the last panel mounted during its exit, but remove it from interaction immediately.
  const [lastMobileTab, setLastMobileTab] = useState<MobileTabId | null>(null)
  if (visibleMobileTab && visibleMobileTab !== lastMobileTab) setLastMobileTab(visibleMobileTab)
  const mobilePanel = visibleMobileTab ?? lastMobileTab
  const showTutorialStep = (index: number) => setTutorial({ open: true, index })

  const closeTutorial = () => {
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1')
    } catch {
      // The tutorial still works when storage is unavailable.
    }
    setTutorial((current) => ({ ...current, open: false }))
  }

  const addCharactersFromFiles = useChartStore((s) => s.addCharactersFromFiles)
  const selectedCharacterId = useChartStore((s) => s.selectedCharacterId)
  const selectedEdgeId = useChartStore((s) => s.selectedEdgeId)
  const selectedContentImageId = useChartStore((s) => s.selectedContentImageId)
  const selectedContentTextId = useChartStore((s) => s.selectedContentTextId)

  const hasSelection = Boolean(selectedCharacterId || selectedEdgeId || selectedContentImageId || selectedContentTextId)

  // Global Ctrl+V / Cmd+V clipboard image paste support
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (tutorialOpen) return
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
          clearTimeout(pasteTimer.current)
          setPasteToast({ text: `已从剪贴板导入 ${count} 张头像`, open: true })
          pasteTimer.current = setTimeout(() => setPasteToast((current) => ({ ...current, open: false })), 2600)
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [addCharactersFromFiles, tutorialOpen])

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
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-zinc-50 text-zinc-950 [--mobile-dock-height:calc(3rem+env(safe-area-inset-bottom,0px))] [--mobile-editor-max-height:min(50dvh,32rem)]">
      {/* On mobile only the dock takes up space; the settings panel floats over the canvas. */}
      <div ref={workspace} className="flex min-h-0 flex-1 flex-col pb-(--mobile-dock-height) lg:flex-row lg:pb-0">
        {/* Desktop Left Sidebar: Individual Element Inspector */}
        <aside data-tutorial="inspector" className="hidden min-h-0 w-[300px] shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 lg:flex xl:w-[320px]">
          <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-zinc-200 bg-white px-3">
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-600" />
            <span className="text-xs font-semibold text-zinc-900">单项修改</span>
            {hasSelection && (
              <span className="motion-content ml-auto rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
                已选中
              </span>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <LeftInspectorPanel />
          </div>
        </aside>

        {/* Center Canvas Stage */}
        <main className="min-h-0 min-w-0 flex-1 lg:border-r lg:border-zinc-200">
          <ChartCanvas onTutorial={() => showTutorialStep(0)} />
        </main>

        {/* Desktop Right Sidebar: Global Settings */}
        <aside className="hidden min-h-0 w-[340px] shrink-0 flex-col bg-zinc-50 lg:flex xl:w-[370px]">
          <nav data-tutorial="settings" className="grid shrink-0 grid-cols-5 border-b border-zinc-200 bg-white px-1.5 py-1.5">
            {RIGHT_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = visibleRightTab === tab.id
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
          <div key={visibleRightTab} className="motion-content min-h-0 flex-1 overflow-y-auto p-3">{renderRightPanel(visibleRightTab)}</div>
        </aside>

        {/* Mobile editor dock and collapsible overlay */}
        <aside className="fixed inset-x-0 bottom-0 z-30 h-(--mobile-dock-height) bg-white lg:hidden">
          <nav aria-label="编辑栏" data-tutorial="settings" className="grid h-12 grid-cols-6 gap-0.5 border-t border-zinc-200 p-0.5">
            {MOBILE_TABS.map(({ id, label, icon: Icon }) => {
              const isActive = visibleMobileTab === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-expanded={isActive}
                  aria-controls="mobile-editor-panel"
                  onClick={() => setMobileTab((current) => current === id ? null : id)}
                  className={cn(
                    'relative flex flex-col items-center justify-center gap-0.5 rounded-md text-[10px] font-medium transition-colors',
                    isActive
                      ? 'bg-zinc-900 text-white shadow-2xs'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  )}
                >
                  <span aria-hidden="true" className="dock-icon relative size-3.5">
                    <Icon className="size-3.5" />
                    <ChevronDown className="absolute inset-0 size-3.5" />
                  </span>
                  <span>{label}</span>
                  {id === 'inspector' && hasSelection && !isActive && (
                    <span className="motion-content absolute top-1 right-1.5 size-1.5 rounded-full bg-rose-500" />
                  )}
                </button>
              )
            })}
          </nav>

          <div
            id="mobile-editor-panel"
            data-open={Boolean(visibleMobileTab)}
            inert={!visibleMobileTab}
            data-tutorial={visibleMobileTab === 'inspector' ? 'inspector' : undefined}
            className="motion-disclosure motion-drawer absolute inset-x-0 bottom-full rounded-t-xl border-t border-zinc-200 bg-zinc-50 shadow-[0_-8px_24px_rgb(0_0_0/0.12)]"
          >
            <div key={mobilePanel} className="motion-content max-h-(--mobile-editor-max-height) overflow-y-auto overscroll-contain p-2.5">
              {mobilePanel === 'inspector' ? <LeftInspectorPanel /> : mobilePanel && renderRightPanel(mobilePanel)}
            </div>
          </div>
        </aside>
      </div>

      <EditorTutorial
        open={tutorialOpen}
        stepIndex={tutorial.index}
        workspace={workspace}
        onStart={() => showTutorialStep(0)}
        onClose={closeTutorial}
        onStep={showTutorialStep}
      />

      <div role="status" data-open={pasteToast.open} className="motion-disclosure motion-toast pointer-events-none fixed bottom-[calc(var(--mobile-dock-height)+0.5rem)] left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4">
        {pasteToast.text}
      </div>
    </div>
  )
}

export default App
