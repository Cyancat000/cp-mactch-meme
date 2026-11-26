import React, { useState } from 'react'
import { LockOpen, Circle, Disc, Square, AlertTriangle } from 'lucide-react'
import { Button, Label, SectionCard, SliderField, Switch } from '@/components/ui/primitives'
import { useChartStore } from '@/store/useChartStore'
import type { BorderColorMode, LayoutPreset } from '@/types/chart'
import { cn } from '@/lib/utils'

export const LayoutStylePanel: React.FC = () => {
  const {
    characters,
    layout,
    globalAvatar,
    setPresetLayout,
    updateLayout,
    convertToFreeMode,
    updateGlobalAvatar,
  } = useChartStore()

  const [confirmingFree, setConfirmingFree] = useState(false)
  const isFree = layout.mode === 'free'

  return (
    <div className="space-y-3">
      {/* Layout Preset */}
      <SectionCard
        title="排版预设"
        description={
          isFree
            ? '当前已锁定为自由编辑模式，可在画布直接拖拽每个角色'
            : '选择自动排版方案，或转为自由编辑模式'
        }
      >
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'circle', label: '经典圆形', icon: Circle },
              { id: 'concentric', label: '同心双圈', icon: Disc },
              { id: 'square', label: '方形排版', icon: Square },
            ] as { id: LayoutPreset; label: string; icon: React.FC<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon
            const active = layout.mode === item.id
            return (
              <button
                key={item.id}
                type="button"
                disabled={isFree}
                onClick={() => setPresetLayout(item.id)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50',
                  isFree && 'cursor-not-allowed opacity-45'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        {/* Preset-specific distance / geometry sliders */}
        {layout.mode === 'circle' && (
          <div className="space-y-2.5 pt-1">
            <SliderField
              label="圆环半径 / 距离"
              value={layout.circleRadius}
              min={160}
              max={480}
              unit="px"
              onChange={(v) => updateLayout({ circleRadius: v })}
            />
            <SliderField
              label="起始角度"
              value={layout.circleStartAngle}
              min={-180}
              max={180}
              unit="°"
              onChange={(v) => updateLayout({ circleStartAngle: v })}
            />
          </div>
        )}

        {layout.mode === 'concentric' && (
          <div className="space-y-2.5 pt-1">
            <SliderField
              label="内圈角色数"
              value={Math.min(layout.innerCount, Math.max(1, characters.length))}
              min={1}
              max={Math.max(1, characters.length)}
              onChange={(v) => updateLayout({ innerCount: v })}
            />
            <SliderField
              label="内圈半径"
              value={layout.innerRadius}
              min={90}
              max={320}
              unit="px"
              onChange={(v) => updateLayout({ innerRadius: v })}
            />
            <SliderField
              label="外圈半径"
              value={layout.outerRadius}
              min={240}
              max={500}
              unit="px"
              onChange={(v) => updateLayout({ outerRadius: v })}
            />
            <SliderField
              label="外圈旋转角度"
              value={layout.outerStartAngle}
              min={-180}
              max={180}
              unit="°"
              onChange={(v) => updateLayout({ outerStartAngle: v })}
            />
          </div>
        )}

        {layout.mode === 'square' && (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'perimeter', label: '矩形四边环绕' },
                  { id: 'grid', label: '规则矩阵网格' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => updateLayout({ squareVariant: v.id })}
                  className={cn(
                    'rounded-md border px-2 py-1.5 text-xs font-medium',
                    layout.squareVariant === v.id
                      ? 'border-zinc-900 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-200 text-zinc-600'
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <SliderField
              label="横向跨度"
              value={layout.squareSpreadX}
              min={180}
              max={480}
              unit="px"
              onChange={(v) => updateLayout({ squareSpreadX: v })}
            />
            <SliderField
              label="纵向跨度"
              value={layout.squareSpreadY}
              min={180}
              max={480}
              unit="px"
              onChange={(v) => updateLayout({ squareSpreadY: v })}
            />
            {layout.squareVariant === 'grid' && (
              <SliderField
                label="每行列数"
                value={layout.gridColumns}
                min={2}
                max={6}
                onChange={(v) => updateLayout({ gridColumns: v })}
              />
            )}
          </div>
        )}

        {/* Irreversible Free Mode Switch */}
        {!isFree ? (
          !confirmingFree ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
              onClick={() => setConfirmingFree(true)}
            >
              <LockOpen className="h-3.5 w-3.5" />
              <span>转为自由编辑模式（不可逆）</span>
            </Button>
          ) : (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5">
              <div className="flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  确认转为自由模式？转换后将保留当前坐标并允许自由拖拽头像，但无法切回自动预设排版。
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    convertToFreeMode()
                    setConfirmingFree(false)
                  }}
                >
                  确认转换
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setConfirmingFree(false)}
                >
                  取消
                </Button>
              </div>
            </div>
          )
        ) : (
          <div className="rounded-md bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-700">
            已开启自由编辑模式：切换到「选择/拖拽」工具即可任意拖动头像。
          </div>
        )}
      </SectionCard>

      {/* Global Avatar Parameters */}
      <SectionCard title="全局头像统一参数" description="统一调整所有未单独覆盖的角色样式">
        <SliderField
          label="全局头像大小"
          value={globalAvatar.size}
          min={64}
          max={220}
          unit="px"
          onChange={(v) => updateGlobalAvatar({ size: v })}
        />
        <SliderField
          label="全局边框粗细"
          value={globalAvatar.borderWidth}
          min={0}
          max={16}
          unit="px"
          onChange={(v) => updateGlobalAvatar({ borderWidth: v })}
        />

        <div className="space-y-1.5">
          <Label>全局边框取色</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'dark-gray', label: '经典深灰' },
                { id: 'auto-avatar', label: '头像取色' },
                { id: 'custom', label: '统一自定义' },
              ] as { id: BorderColorMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateGlobalAvatar({ borderColorMode: opt.id })}
                className={cn(
                  'rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                  globalAvatar.borderColorMode === opt.id
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {globalAvatar.borderColorMode === 'custom' && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="color"
                value={globalAvatar.customBorderColor}
                onChange={(e) => updateGlobalAvatar({ customBorderColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-zinc-200 p-0.5"
              />
              <span className="font-mono text-xs text-zinc-500">
                {globalAvatar.customBorderColor}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 pt-2">
          <span className="text-xs font-medium text-zinc-700">显示角色名字</span>
          <Switch
            checked={globalAvatar.showName}
            onCheckedChange={(v) => updateGlobalAvatar({ showName: v })}
          />
        </div>
        {globalAvatar.showName && (
          <SliderField
            label="名字字号"
            value={globalAvatar.nameFontSize}
            min={14}
            max={34}
            unit="px"
            onChange={(v) => updateGlobalAvatar({ nameFontSize: v })}
          />
        )}
      </SectionCard>
    </div>
  )
}
