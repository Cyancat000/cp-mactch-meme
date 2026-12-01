import React, { useState } from 'react'
import { Download, FileImage, X, Info, SlidersHorizontal } from 'lucide-react'
import { Button, Input, Label, SectionCard } from '@/components/ui/primitives'
import { exportChartToPng } from '@/lib/exportImage'
import { useChartStore } from '@/store/useChartStore'
import { cn } from '@/lib/utils'

const PRESET_RESOLUTIONS = [
  { label: '1200 × 1200 (1x)', value: 1200 },
  { label: '1800 × 1800 (1.5x)', value: 1800 },
  { label: '2400 × 2400 (2x 推荐)', value: 2400 },
  { label: '3600 × 3600 (3x 超清)', value: 3600 },
]

export const ExportPanel: React.FC = () => {
  const state = useChartStore()
  const [exportingMode, setExportingMode] = useState<'arrows' | 'template' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleExport = async (showArrows: boolean) => {
    setError(null)
    setExportingMode(showArrows ? 'arrows' : 'template')
    try {
      const includeSourceFooter = showArrows
        ? state.includeSourceFooterWithArrows
        : state.includeSourceFooterTemplate

      const safeRes = Math.max(600, Math.min(4800, Number(state.exportResolution) || 2400))

      const blob = await exportChartToPng({
        characters: state.characters,
        relations: state.relations,
        edges: state.edges,
        globalAvatar: state.globalAvatar,
        layout: state.layout,
        background: state.background,
        brand: state.brand,
        contentTexts: state.contentTexts,
        legend: state.legend,
        contentImages: state.contentImages,
        contentScale: state.contentScale,
        showArrows,
        showEdgeLabels: state.showEdgeLabels,
        includeSourceFooter,
        exportResolution: safeRes,
      })

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = showArrows ? 'cp-relationship-chart.png' : 'cp-relationship-template.png'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败，请重试')
    } finally {
      setExportingMode(null)
    }
  }

  return (
    <div className="space-y-3">
      {/* Resolution Setting (Requirement 6) */}
      <SectionCard title="导出分辨率设置" icon={SlidersHorizontal} description="支持预设或自定义导出图片边长（px）">
        <div className="grid grid-cols-2 gap-1.5">
          {PRESET_RESOLUTIONS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => state.setExportResolution(preset.value)}
              className={cn(
                'rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                state.exportResolution === preset.value
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Label htmlFor="custom-res" className="shrink-0">
            自定义边长
          </Label>
          <Input
            id="custom-res"
            type="number"
            min={600}
            max={4800}
            step={100}
            value={state.exportResolution}
            onChange={(e) => state.setExportResolution(Number(e.target.value))}
          />
          <span className="shrink-0 text-xs text-zinc-500">px</span>
        </div>
      </SectionCard>

      {/* Dual Export Buttons without preview card */}
      <SectionCard title="导出高清图片" icon={Download} description="可选择带连线成品图或无连线空白模板">
        <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          <Button
            type="button"
            className="w-full"
            disabled={exportingMode !== null}
            onClick={() => void handleExport(true)}
          >
            <Download className="h-4 w-4" />
            <span>{exportingMode === 'arrows' ? '正在生成...' : '导出带箭头成品图'}</span>
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 select-none">
            <input
              type="checkbox"
              checked={state.includeSourceFooterWithArrows}
              onChange={(e) => state.setIncludeSourceFooterWithArrows(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
            />
            <span>携带本工具来源信息</span>
          </label>
        </div>

        <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          {state.showTemplateTips && (
            <div className="flex items-start justify-between gap-2 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-2 text-xs text-sky-900">
              <div className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                <span>可以导出模板自己画哦! ^ ^</span>
              </div>
              <button
                type="button"
                aria-label="关闭提示"
                onClick={() => state.setShowTemplateTips(false)}
                className="rounded p-0.5 text-sky-600 hover:bg-sky-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full scroll-m-3"
            disabled={exportingMode !== null}
            data-tutorial="export-template"
            onClick={() => void handleExport(false)}
          >
            <FileImage className="h-4 w-4" />
            <span>{exportingMode === 'template' ? '正在生成...' : '导出无箭头图片模板'}</span>
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 select-none">
            <input
              type="checkbox"
              checked={state.includeSourceFooterTemplate}
              onChange={(e) => state.setIncludeSourceFooterTemplate(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
            />
            <span>携带本工具来源信息</span>
          </label>
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      </SectionCard>
    </div>
  )
}
