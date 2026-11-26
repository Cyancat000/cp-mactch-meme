import React, { useRef } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { Button, Input, Label, SectionCard, SliderField, Switch, Textarea } from '@/components/ui/primitives'
import { readFileAsDataUrl } from '@/lib/color'
import { useChartStore } from '@/store/useChartStore'
import type { BackgroundType, CornerOrCustomPosition } from '@/types/chart'
import { cn } from '@/lib/utils'

const POSITIONS: { id: CornerOrCustomPosition; label: string }[] = [
  { id: 'top-left', label: '左上' },
  { id: 'top-center', label: '顶部居中' },
  { id: 'top-right', label: '右上' },
  { id: 'bottom-left', label: '左下' },
  { id: 'bottom-center', label: '底部居中' },
  { id: 'bottom-right', label: '右下' },
]

export const DecorPanel: React.FC = () => {
  const {
    background,
    brand,
    intro,
    legend,
    contentImages,
    selectedContentImageId,
    updateBackground,
    updateBrand,
    updateIntro,
    updateLegend,
    addContentImage,
    removeContentImage,
    setSelectedContentImageId,
  } = useChartStore()

  const bgInputRef = useRef<HTMLInputElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const contentImgInputRef = useRef<HTMLInputElement>(null)

  const handleUploadBg = async (file: File | undefined) => {
    if (!file) return
    const url = await readFileAsDataUrl(file)
    updateBackground({ type: 'image', imageUrl: url })
  }

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file) return
    const url = await readFileAsDataUrl(file)
    updateBrand({ enabled: true, logoUrl: url })
  }

  const handleUploadContentImages = async (files: FileList | null) => {
    if (!files) return
    for (const file of Array.from(files)) {
      await addContentImage(file)
    }
  }

  return (
    <div className="space-y-3">
      {/* Background (unaffected by independent scale / contentScale) */}
      <SectionCard title="背景设置" description="铺满整张画布的背景（不受内容缩放影响）">
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'solid', label: '纯色' },
              { id: 'gradient', label: '渐变' },
              { id: 'image', label: '图片' },
            ] as { id: BackgroundType; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => updateBackground({ type: t.id })}
              className={cn(
                'rounded-md border py-1.5 text-xs font-medium transition-colors',
                background.type === t.id
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {background.type === 'solid' && (
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={background.solidColor}
              onChange={(e) => updateBackground({ solidColor: e.target.value })}
              className="h-9 w-12 cursor-pointer rounded border border-zinc-200 p-0.5"
            />
            <Input
              value={background.solidColor}
              onChange={(e) => updateBackground({ solidColor: e.target.value })}
            />
          </div>
        )}

        {background.type === 'gradient' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={background.gradientStart}
                  onChange={(e) => updateBackground({ gradientStart: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-zinc-200 p-0.5"
                />
                <span className="text-xs text-zinc-600">起始色</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={background.gradientEnd}
                  onChange={(e) => updateBackground({ gradientEnd: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-zinc-200 p-0.5"
                />
                <span className="text-xs text-zinc-600">结束色</span>
              </div>
            </div>
            <SliderField
              label="渐变角度"
              value={background.gradientAngle}
              min={0}
              max={360}
              unit="°"
              onChange={(v) => updateBackground({ gradientAngle: v })}
            />
          </div>
        )}

        {background.type === 'image' && (
          <div className="space-y-2.5">
            <input
              ref={bgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleUploadBg(e.target.files?.[0])}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => bgInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{background.imageUrl ? '更换背景图' : '上传背景图'}</span>
              </Button>
              {background.imageUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => updateBackground({ imageUrl: null })}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <SliderField
              label="背景模糊"
              value={background.imageBlur}
              min={0}
              max={20}
              unit="px"
              onChange={(v) => updateBackground({ imageBlur: v })}
            />
            <SliderField
              label="遮罩淡化透明度"
              value={Math.round(background.overlayOpacity * 100)}
              min={0}
              max={85}
              unit="%"
              onChange={(v) => updateBackground({ overlayOpacity: v / 100 })}
            />
          </div>
        )}
      </SectionCard>

      {/* Content Images Upload (Requirement 4 & 5) */}
      <SectionCard
        title="内容插图 / 贴纸上传"
        description="上传作品立绘、水印、装饰图片，可独立缩放并受内容比例共同影响"
      >
        <input
          ref={contentImgInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleUploadContentImages(e.target.files)
            e.target.value = ''
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full"
          onClick={() => contentImgInputRef.current?.click()}
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>上传内容图片</span>
        </Button>

        {contentImages.length > 0 && (
          <div className="space-y-1.5">
            {contentImages.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedContentImageId(item.id)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-md border p-1.5 text-xs',
                  selectedContentImageId === item.id
                    ? 'border-zinc-900 bg-zinc-50'
                    : 'border-zinc-200 hover:bg-zinc-50'
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={item.url}
                    alt={item.name}
                    className="h-8 w-8 shrink-0 rounded object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-900">{item.name}</div>
                    <div className="text-[10px] text-zinc-500">
                      独立缩放 {Math.round(item.scale * 100)}% · 点击左侧可调
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeContentImage(item.id)
                  }}
                  className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Work Logo & Label with independent scale */}
      <SectionCard title="作品 Logo 与标题 Label">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-700">启用作品标识</span>
          <Switch checked={brand.enabled} onCheckedChange={(v) => updateBrand({ enabled: v })} />
        </div>
        {brand.enabled && (
          <div className="space-y-2.5">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleUploadLogo(e.target.files?.[0])}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => logoInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{brand.logoUrl ? '更换 Logo' : '上传作品 Logo'}</span>
              </Button>
              {brand.logoUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => updateBrand({ logoUrl: null })}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <Input
              value={brand.label}
              onChange={(e) => updateBrand({ label: e.target.value })}
              placeholder="输入作品标题 / Label"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateBrand({ position: p.id })}
                  className={cn(
                    'rounded-md border py-1 text-[11px] font-medium',
                    brand.position === p.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 text-zinc-600'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Label>文字颜色</Label>
              <input
                type="color"
                value={brand.labelColor}
                onChange={(e) => updateBrand({ labelColor: e.target.value })}
                className="h-7 w-9 cursor-pointer rounded border border-zinc-200 p-0.5"
              />
            </div>
            <SliderField
              label="标题字号"
              value={brand.labelSize}
              min={18}
              max={56}
              unit="px"
              onChange={(v) => updateBrand({ labelSize: v })}
            />
            <SliderField
              label="Logo与标题独立缩放"
              value={Math.round((brand.scale ?? 1) * 100)}
              min={50}
              max={200}
              unit="%"
              onChange={(v) => updateBrand({ scale: v / 100 })}
            />
          </div>
        )}
      </SectionCard>

      {/* Legend Position & Independent Scale */}
      <SectionCard title="关系图例设置">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-700">显示关系图例</span>
          <Switch checked={legend.enabled} onCheckedChange={(v) => updateLegend({ enabled: v })} />
        </div>
        {legend.enabled && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateLegend({ position: p.id })}
                  className={cn(
                    'rounded-md border py-1 text-[11px] font-medium',
                    legend.position === p.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 text-zinc-600'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <SliderField
              label="图例独立缩放"
              value={Math.round((legend.scale ?? 1) * 100)}
              min={50}
              max={200}
              unit="%"
              onChange={(v) => updateLegend({ scale: v / 100 })}
            />
          </div>
        )}
      </SectionCard>

      {/* Text Intro with Independent Scale */}
      <SectionCard title="文本介绍 / 备注">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-700">显示文本介绍</span>
          <Switch checked={intro.enabled} onCheckedChange={(v) => updateIntro({ enabled: v })} />
        </div>
        {intro.enabled && (
          <div className="space-y-2.5">
            <Textarea
              value={intro.text}
              onChange={(e) => updateIntro({ text: e.target.value })}
              placeholder="输入CP向说明、填表须知或作者寄语..."
            />
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateIntro({ position: p.id })}
                  className={cn(
                    'rounded-md border py-1 text-[11px] font-medium',
                    intro.position === p.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 text-zinc-600'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <SliderField
              label="介绍字号"
              value={intro.fontSize}
              min={14}
              max={32}
              unit="px"
              onChange={(v) => updateIntro({ fontSize: v })}
            />
            <SliderField
              label="文本框独立缩放"
              value={Math.round((intro.scale ?? 1) * 100)}
              min={50}
              max={200}
              unit="%"
              onChange={(v) => updateIntro({ scale: v / 100 })}
            />
          </div>
        )}
      </SectionCard>
    </div>
  )
}
