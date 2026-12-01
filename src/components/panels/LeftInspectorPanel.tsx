import React from 'react'
import {
  Trash2,
  User,
  ArrowRight,
  ArrowLeftRight,
  Minus,
  Image as ImageIcon,
  SlidersHorizontal,
  Link2,
  Type,
} from 'lucide-react'
import { Button, Input, Label, SectionCard, SliderField, Switch, Textarea } from '@/components/ui/primitives'
import { RelationTagPicker } from '@/components/ui/RelationTagPicker'
import { useChartStore } from '@/store/useChartStore'
import type { ArrowType, BorderColorMode, ContentBorderStyle, CornerOrCustomPosition, EdgeLineStyle } from '@/types/chart'
import { EDGE_TEXT_MAX_POSITION, EDGE_TEXT_MIN_POSITION } from '@/lib/edgeText'
import { resolveCharacterStyle } from '@/lib/characterStyle'
import { DEFAULT_TEXT_CORNER_RADIUS, resolveContentBorder, splitTextBackground, textBackgroundWithOpacity } from '@/lib/contentStyle'
import { cn } from '@/lib/utils'

const POSITIONS: { id: CornerOrCustomPosition; label: string }[] = [
  { id: 'top-left', label: '左上' },
  { id: 'top-center', label: '顶部' },
  { id: 'top-right', label: '右上' },
  { id: 'bottom-left', label: '左下' },
  { id: 'bottom-center', label: '底部' },
  { id: 'bottom-right', label: '右下' },
]

export const LeftInspectorPanel: React.FC = () => {
  const {
    characters,
    relations,
    edges,
    contentTexts,
    contentImages,
    globalAvatar,
    selectedCharacterId,
    selectedEdgeId,
    selectedContentImageId,
    selectedContentTextId,
    updateCharacter,
    setCharacterStyleMode,
    removeCharacter,
    updateEdge,
    removeEdge,
    updateContentImage,
    updateContentText,
  } = useChartStore()

  const selectedChar = characters.find((c) => c.id === selectedCharacterId) ?? null
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null
  const selectedImage = contentImages.find((i) => i.id === selectedContentImageId) ?? null
  const selectedText = contentTexts.find((item) => item.id === selectedContentTextId) ?? null

  if (!selectedChar && !selectedEdge && !selectedImage && !selectedText) {
    return (
      <div key={'empty'} className="motion-content space-y-3">
        <SectionCard
          title="单项样式修改"
          icon={SlidersHorizontal}
          description="在这里修改选中元素的内容或样式"
        >
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-200 bg-zinc-50/70 px-4 py-8 text-center">
            <SlidersHorizontal className="mb-2 h-6 w-6 text-zinc-400" />
            <p className="text-xs font-medium text-zinc-700">未选中任何元素</p>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              在画布上选中<strong>角色头像</strong>、<strong>连线</strong>、<strong>自由文本</strong>或<strong>内容图片</strong>，即可在此处修改。
            </p>
          </div>
        </SectionCard>
      </div>
    )
  }

  // 1. Character individual editor
  if (selectedChar) {
    const followsGlobal = selectedChar.styleMode === 'global'
    const style = resolveCharacterStyle(selectedChar, globalAvatar)
    return (
      <div key={selectedChar.id} className="motion-content space-y-3">
        <SectionCard
          title="单角色样式修改"
          icon={User}
          description={selectedChar.name || '未命名角色'}
        >
          <div className="flex items-center gap-2.5 rounded-md bg-zinc-50 p-2">
            <img
              src={selectedChar.avatarUrl}
              alt={selectedChar.name}
              className="h-10 w-10 rounded-full object-cover ring-1 ring-zinc-200"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-xs font-semibold text-zinc-900">
                <User className="h-3.5 w-3.5 text-zinc-500" />
                <span className="truncate">{selectedChar.name || '未命名'}</span>
              </div>
              <div className="text-[11px] text-zinc-500">主色：{selectedChar.dominantColor}</div>
            </div>
          </div>

          <div role="group" aria-label="角色样式模式" className="grid grid-cols-2 gap-1.5">
            {([
              { id: 'global', label: '跟随全局' },
              { id: 'individual', label: '单独设置' },
            ] as const).map((mode) => (
              <Button
                key={mode.id}
                type="button"
                size="sm"
                variant={selectedChar.styleMode === mode.id ? 'default' : 'outline'}
                aria-pressed={selectedChar.styleMode === mode.id}
                onClick={() => setCharacterStyleMode(selectedChar.id, mode.id)}
              >
                {mode.label}
              </Button>
            ))}
          </div>

          <fieldset disabled={followsGlobal} className="min-w-0 space-y-2.5 disabled:opacity-50">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="left-char-name">角色名称</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500">显示名字</span>
                  <Switch
                    checked={style.showName}
                    onCheckedChange={(v) => updateCharacter(selectedChar.id, { showName: v })}
                  />
                </div>
              </div>
              <Input
                id="left-char-name"
                value={selectedChar.name}
                onChange={(e) => updateCharacter(selectedChar.id, { name: e.target.value })}
                placeholder="输入角色名字"
              />
            </div>

            <div className="space-y-1.5">
              <Label>独立边框取色</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'dark-gray', label: '深灰' },
                    { id: 'auto-avatar', label: '头像取色' },
                    { id: 'custom', label: '自定义' },
                  ] as { id: BorderColorMode; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCharacter(selectedChar.id, { borderColorMode: opt.id })}
                    className={cn(
                      'rounded-md border px-1.5 py-1.5 text-[11px] font-medium transition-colors',
                      style.borderColorMode === opt.id
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {style.borderColorMode === 'custom' && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={style.customBorderColor}
                    onChange={(e) =>
                      updateCharacter(selectedChar.id, { customBorderColor: e.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-zinc-200 p-0.5"
                  />
                  <span className="font-mono text-xs text-zinc-500">
                    {style.customBorderColor}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-zinc-100 pt-2">
              <Label>独立尺寸</Label>
              <SliderField
                label="头像直径"
                value={style.size}
                min={24}
                max={240}
                unit="px"
                onChange={(v) => updateCharacter(selectedChar.id, { size: v })}
              />
              <SliderField
                label="边框粗细"
                value={style.borderWidth}
                min={0}
                max={16}
                unit="px"
                onChange={(v) => updateCharacter(selectedChar.id, { borderWidth: v })}
              />
            </div>

            <div className="space-y-2.5 border-t border-zinc-100 pt-2">
              <SliderField
                label="头像内缩放"
                value={style.imageZoom}
                min={1}
                max={2.5}
                step={0.05}
                unit="x"
                onChange={(v) => updateCharacter(selectedChar.id, { imageZoom: v })}
              />
              <SliderField
                label="水平偏移"
                value={style.imageOffsetX}
                min={-80}
                max={80}
                unit="px"
                onChange={(v) => updateCharacter(selectedChar.id, { imageOffsetX: v })}
              />
              <SliderField
                label="垂直偏移"
                value={style.imageOffsetY}
                min={-80}
                max={80}
                unit="px"
                onChange={(v) => updateCharacter(selectedChar.id, { imageOffsetY: v })}
              />
            </div>
          </fieldset>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={() => removeCharacter(selectedChar.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>删除此角色</span>
          </Button>
        </SectionCard>
      </div>
    )
  }

  // 2. Edge / Arrow individual editor
  if (selectedEdge) {
    const fromChar = characters.find((c) => c.id === selectedEdge.fromId)
    const toChar = characters.find((c) => c.id === selectedEdge.toId)

    return (
      <div key={selectedEdge.id} className="motion-content space-y-3">
        <SectionCard
          title="单条连线样式修改"
          icon={Link2}
          description={`${fromChar?.name || '角色A'} → ${toChar?.name || '角色B'}`}
        >
          <div className="space-y-1.5">
            <Label>连线颜色 · 图例</Label>
            <RelationTagPicker
              relations={relations}
              value={selectedEdge.relationId}
              onChange={(relationId) => updateEdge(selectedEdge.id, { relationId })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>箭头方向</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'none', label: '无箭头', icon: Minus },
                  { id: 'single', label: '单箭头', icon: ArrowRight },
                  { id: 'double', label: '双箭头', icon: ArrowLeftRight },
                ] as { id: ArrowType; label: string; icon: React.FC<{ className?: string }> }[]
              ).map((mode) => {
                const Icon = mode.icon
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateEdge(selectedEdge.id, { arrowType: mode.id })}
                    className={cn(
                      'flex items-center justify-center gap-1 rounded-md border py-1.5 text-xs font-medium',
                      selectedEdge.arrowType === mode.id
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{mode.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>线条样式</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'solid', label: '实线' },
                  { id: 'dashed', label: '虚线' },
                  { id: 'dotted', label: '点线' },
                ] as { id: EdgeLineStyle; label: string }[]
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => updateEdge(selectedEdge.id, { lineStyle: st.id })}
                  className={cn(
                    'rounded-md border py-1.5 text-xs font-medium',
                    (selectedEdge.lineStyle ?? 'solid') === st.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  )}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <SliderField
            label="线条粗细"
            value={selectedEdge.lineWidth ?? 4.5}
            min={2}
            max={12}
            step={0.5}
            unit="px"
            onChange={(v) => updateEdge(selectedEdge.id, { lineWidth: v })}
          />

          <SliderField
            label="弯曲弧度偏移"
            value={selectedEdge.curveOffset ?? 0}
            min={-220}
            max={220}
            unit="px"
            onChange={(v) => updateEdge(selectedEdge.id, { curveOffset: v })}
          />

          <div className="space-y-2.5 border-t border-zinc-100 pt-2">
            <Label>连线文字</Label>
            <Input
              aria-label="连线文字"
              value={selectedEdge.text ?? ''}
              onChange={(e) => updateEdge(selectedEdge.id, { text: e.target.value })}
              placeholder="输入自定义文字（留空不显示）"
            />
            <div role="group" aria-label="连线文字模式" className="grid grid-cols-2 gap-1.5">
              {([
                { id: 'box', label: '圆角文本框' },
                { id: 'aligned', label: '沿线文字' },
              ] as const).map((mode) => {
                const active = (selectedEdge.textMode ?? 'box') === mode.id
                return (
                  <Button
                    key={mode.id}
                    type="button"
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    aria-pressed={active}
                    onClick={() => updateEdge(selectedEdge.id, { textMode: mode.id })}
                  >
                    {mode.label}
                  </Button>
                )
              })}
            </div>
            {selectedEdge.textMode === 'aligned' && (
              <div role="group" aria-label="沿线文字方向" className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'above', label: '线条上方' },
                  { id: 'below', label: '线条下方' },
                ] as const).map((side) => {
                  const active = (selectedEdge.textSide ?? 'above') === side.id
                  return (
                    <Button
                      key={side.id}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      aria-pressed={active}
                      onClick={() => updateEdge(selectedEdge.id, { textSide: side.id })}
                    >
                      {side.label}
                    </Button>
                  )
                })}
              </div>
            )}
            <SliderField
              label="文字位置"
              value={Math.round((selectedEdge.textPosition ?? 0.5) * 100)}
              min={EDGE_TEXT_MIN_POSITION * 100}
              max={EDGE_TEXT_MAX_POSITION * 100}
              unit="%"
              onChange={(v) => updateEdge(selectedEdge.id, { textPosition: v / 100 })}
            />
            <p className="text-[11px] text-zinc-500">圆角文本框也可以在画布上沿连线拖动。</p>
          </div>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={() => removeEdge(selectedEdge.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>删除此连线</span>
          </Button>
        </SectionCard>
      </div>
    )
  }

  if (selectedText) {
    const { color, opacity } = splitTextBackground(selectedText.bgColor)
    const setTextBackground = (nextColor: string, nextOpacity: number) => {
      updateContentText(selectedText.id, { bgColor: textBackgroundWithOpacity(nextColor, nextOpacity) })
    }
    return (
      <SectionCard key={selectedText.id} className="motion-content" title="自由文本修改" icon={Type} description="可在画布上拖动文本框，按 Enter 手动换行。">
        <Textarea
          key={selectedText.id}
          aria-label="文本内容"
          wrap="off"
          value={selectedText.text}
          onChange={(e) => updateContentText(selectedText.id, { text: e.target.value })}
          placeholder="输入说明或备注…"
        />
        <ColorField
          label="文字颜色"
          value={selectedText.color}
          onChange={(value) => updateContentText(selectedText.id, { color: value })}
        />
        <div role="group" aria-label="文字对齐" className="grid grid-cols-3 gap-1.5">
          {([['left', '左对齐'], ['center', '居中'], ['right', '右对齐']] as const).map(([align, label]) => (
            <Button
              key={align}
              type="button"
              size="sm"
              variant={selectedText.align === align ? 'default' : 'outline'}
              aria-pressed={selectedText.align === align}
              onClick={() => updateContentText(selectedText.id, { align })}
            >
              {label}
            </Button>
          ))}
        </div>
        <SliderField
          label="字号"
          value={selectedText.fontSize}
          min={14}
          max={32}
          unit="px"
          onChange={(v) => updateContentText(selectedText.id, { fontSize: v })}
        />
        <SliderField
          label="文本框独立缩放"
          value={Math.round((selectedText.scale ?? 1) * 100)}
          min={50}
          max={200}
          unit="%"
          onChange={(v) => updateContentText(selectedText.id, { scale: v / 100 })}
        />
        <ColorOpacityFields
          label="文字背景"
          color={color}
          opacity={opacity}
          onColorChange={(value) => setTextBackground(value, opacity)}
          onOpacityChange={(value) => setTextBackground(color, value)}
        />
        <SliderField
          label="文本框圆角"
          value={selectedText.borderRadius ?? DEFAULT_TEXT_CORNER_RADIUS}
          min={0}
          max={60}
          unit="px"
          onChange={(value) => updateContentText(selectedText.id, { borderRadius: value })}
        />
        <ContentBorderFields
          label="文本框边框"
          item={selectedText}
          maxWidth={12}
          onChange={(patch) => updateContentText(selectedText.id, patch)}
        />
      </SectionCard>
    )
  }

  if (selectedImage) {
    return (
      <div key={selectedImage.id} className="motion-content space-y-3">
        <SectionCard title="单张内容图片修改" icon={ImageIcon} description="可直接在画布上拖动图片，也可使用下方位置预设。">
          <div className="flex items-center gap-2 rounded-md bg-zinc-50 p-2">
            <ImageIcon className="h-4 w-4 text-zinc-500" />
            <span className="truncate text-xs font-medium text-zinc-800">{selectedImage.name}</span>
          </div>

          <SliderField
            label="独立缩放"
            value={Math.round(selectedImage.scale * 100)}
            min={30}
            max={250}
            unit="%"
            onChange={(v) => updateContentImage(selectedImage.id, { scale: v / 100 })}
          />
          <SliderField
            label="不透明度"
            value={Math.round(selectedImage.opacity * 100)}
            min={10}
            max={100}
            unit="%"
            onChange={(v) => updateContentImage(selectedImage.id, { opacity: v / 100 })}
          />
          <SliderField
            label="圆角"
            value={selectedImage.borderRadius}
            min={0}
            max={60}
            unit="px"
            onChange={(v) => updateContentImage(selectedImage.id, { borderRadius: v })}
          />
          <ContentBorderFields
            label="图片边框"
            item={selectedImage}
            maxWidth={32}
            onChange={(patch) => updateContentImage(selectedImage.id, patch)}
          />

          <div className="space-y-1.5">
            <Label>{selectedImage.position === 'custom' ? '位置：自由摆放' : '位置预设'}</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {POSITIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateContentImage(selectedImage.id, { position: p.id })}
                  className={cn(
                    'rounded-md border py-1 text-[11px] font-medium',
                    selectedImage.position === p.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 text-zinc-600'
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

        </SectionCard>
      </div>
    )
  }

  return null
}

function ContentBorderFields({ label, item, maxWidth, onChange }: {
  label: string
  item: ContentBorderStyle
  maxWidth: number
  onChange: (patch: ContentBorderStyle) => void
}) {
  const border = resolveContentBorder(item)
  const visibleOnFirstEdit = item.borderOpacity ?? 1
  return (
    <ColorOpacityFields
      label={label}
      color={border.color}
      opacity={border.opacity}
      onColorChange={(value) => onChange({ borderColor: value, borderOpacity: visibleOnFirstEdit })}
      onOpacityChange={(value) => onChange({ borderOpacity: value })}
    >
      <SliderField
        label={`${label}粗细`}
        value={border.width}
        min={0}
        max={maxWidth}
        unit="px"
        onChange={(value) => onChange({ borderWidth: value, borderOpacity: visibleOnFirstEdit })}
      />
    </ColorOpacityFields>
  )
}

function ColorField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Label className="flex items-center justify-between gap-2">
      {label}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-9 cursor-pointer rounded border border-zinc-200 p-0.5"
      />
    </Label>
  )
}

function ColorOpacityFields({ label, color, opacity, onColorChange, onOpacityChange, children }: {
  label: string
  color: string
  opacity: number
  onColorChange: (color: string) => void
  onOpacityChange: (opacity: number) => void
  children?: React.ReactNode
}) {
  return (
    <div className="space-y-2 border-t border-zinc-100 pt-2">
      {children}
      <ColorField label={`${label}颜色`} value={color} onChange={onColorChange} />
      <SliderField
        label={`${label}不透明度`}
        value={Math.round(opacity * 100)}
        min={0}
        max={100}
        unit="%"
        onChange={(value) => onOpacityChange(value / 100)}
      />
    </div>
  )
}
