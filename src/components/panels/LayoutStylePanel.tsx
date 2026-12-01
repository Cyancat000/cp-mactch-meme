import React, { useId, useRef, useState } from 'react'
import { LockOpen, Circle, Disc, Columns3, LayoutGrid, Users } from 'lucide-react'
import { Button, Label, PanelHeading, SectionCard, SliderField, Switch } from '@/components/ui/primitives'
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

  const [pendingMode, setPendingMode] = useState<LayoutPreset | 'free' | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dialogTitleId = useId()
  const dialogDescriptionId = useId()
  const isFree = layout.mode === 'free'
  const parameterPreset = layout.mode === 'free' ? (layout.lastPreset ?? 'circle') : layout.mode

  const confirmMode = (mode: LayoutPreset | 'free') => {
    setPendingMode(mode)
    dialogRef.current?.showModal()
  }

  return (
    <div className="space-y-3">
      {/* Layout Preset */}
      <SectionCard
        title="排版预设"
        icon={LayoutGrid}
        description={
          isFree
            ? '当前为自由编辑模式，可拖动角色，也可重新选择预设布局'
            : '选择自动排版方案，或转为自由编辑模式'
        }
      >
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'circle', label: '经典圆形', icon: Circle },
              { id: 'concentric', label: '同心双圈', icon: Disc },
              { id: 'columns', label: '多列布局', icon: Columns3 },
            ] as { id: LayoutPreset; label: string; icon: React.FC<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon
            const active = layout.mode === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => isFree ? confirmMode(item.id) : setPresetLayout(item.id)}
                aria-pressed={active}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <fieldset disabled={isFree} className="min-w-0 disabled:opacity-45" aria-label="预设布局参数">
          {/* Preset-specific distance / geometry sliders */}
          {parameterPreset === 'circle' && (
            <div className="motion-content space-y-2.5 pt-1">
              <SliderField
                label="圆环半径 / 距离"
                value={layout.circleRadius}
                min={160}
                max={1080}
                unit="px"
                onChange={(v) => updateLayout({ circleRadius: v })}
              />
              <p className="text-[11px] leading-relaxed text-zinc-500">
                角色较多时，可增大半径并调小「全局头像直径」。如果角色超出画布，可降低画布底部的「内容比例」。
              </p>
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

          {parameterPreset === 'concentric' && (
            <div className="motion-content space-y-2.5 pt-1">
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

          {parameterPreset === 'columns' && (
            <div className="motion-content space-y-2.5 pt-1">
              <SliderField
                label="列数"
                value={layout.gridColumns}
                min={2}
                max={10}
                onChange={(v) => updateLayout({ gridColumns: v })}
              />
              <SliderField
                label="列间距"
                value={layout.gridColumnGap}
                min={32}
                max={760}
                unit="px"
                onChange={(v) => updateLayout({ gridColumnGap: v })}
              />
              <SliderField
                label="行间距"
                value={layout.gridRowGap}
                min={32}
                max={760}
                unit="px"
                onChange={(v) => updateLayout({ gridRowGap: v })}
              />
              <div role="group" aria-label="排列方向" className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'column', label: '纵向优先' },
                  { id: 'row', label: '横向优先' },
                ] as const).map((direction) => (
                  <Button
                    key={direction.id}
                    type="button"
                    size="sm"
                    variant={layout.gridDirection === direction.id ? 'default' : 'outline'}
                    aria-pressed={layout.gridDirection === direction.id}
                    onClick={() => updateLayout({ gridDirection: direction.id })}
                  >
                    {direction.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </fieldset>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          disabled={isFree}
          onClick={() => confirmMode('free')}
        >
          <LockOpen className="h-3.5 w-3.5" />
          自由编辑模式
        </Button>

        <dialog
          ref={dialogRef}
          aria-labelledby={dialogTitleId}
          aria-describedby={dialogDescriptionId}
          className="motion-dialog fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/40"
        >
          <PanelHeading id={dialogTitleId} icon={pendingMode === 'free' ? LockOpen : LayoutGrid}>
            {pendingMode === 'free' ? '切换到自由编辑模式' : '切换到预设布局'}
          </PanelHeading>
          <p id={dialogDescriptionId} className="text-sm text-zinc-600">
            {pendingMode === 'free'
              ? '自由编辑模式下可自由移动，但是预设布局参数将不可用。'
              : '将舍弃自由编辑的内容并重新排版，确认修改为预设布局吗？'}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => dialogRef.current?.close()}>
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (pendingMode === 'free') convertToFreeMode()
                else if (pendingMode) setPresetLayout(pendingMode)
                dialogRef.current?.close()
              }}
            >
              确定
            </Button>
          </div>
        </dialog>
      </SectionCard>

      {/* Global Avatar Parameters */}
      <SectionCard title="全局头像统一参数" icon={Users} description="统一调整所有未单独覆盖的角色样式">
        <SliderField
          label="全局头像大小"
          value={globalAvatar.size}
          min={24}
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
