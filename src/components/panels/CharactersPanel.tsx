import React, { useRef, useState } from 'react'
import { ClipboardPaste, ImagePlus, Trash2 } from 'lucide-react'
import { Button, SectionCard } from '@/components/ui/primitives'
import { useChartStore } from '@/store/useChartStore'
import { cn } from '@/lib/utils'

export const CharactersPanel: React.FC = () => {
  const {
    characters,
    selectedCharacterId,
    globalAvatar,
    addCharactersFromFiles,
    setSelectedCharacterId,
    clearCharacters,
  } = useChartStore()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)

  const handleFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList) return
    const files = Array.from(fileList)
    const count = await addCharactersFromFiles(files)
    if (count > 0) {
      setPasteFeedback(`已导入 ${count} 张圆形头像`)
      setTimeout(() => setPasteFeedback(null), 2400)
    }
  }

  const handleClipboardRead = async () => {
    try {
      if (!navigator.clipboard?.read) {
        setPasteFeedback('请直接按 Ctrl+V / ⌘+V 粘贴图片')
        setTimeout(() => setPasteFeedback(null), 2600)
        return
      }
      const items = await navigator.clipboard.read()
      const files: File[] = []
      for (const item of items) {
        for (const type of item.types) {
          if (type.startsWith('image/')) {
            const blob = await item.getType(type)
            const ext = type.split('/')[1] || 'png'
            files.push(new File([blob], `剪贴板角色.${ext}`, { type }))
          }
        }
      }
      if (files.length === 0) {
        setPasteFeedback('剪贴板里没有检测到图片')
        setTimeout(() => setPasteFeedback(null), 2400)
      } else {
        await handleFiles(files)
      }
    } catch {
      setPasteFeedback('浏览器未授权剪贴板读取，可直接 Ctrl+V 粘贴')
      setTimeout(() => setPasteFeedback(null), 2600)
    }
  }

  return (
    <div className="space-y-3">
      {/* Batch Import */}
      <SectionCard
        title="批量导入头像"
        description="支持多选图片、拖拽上传，或全局 Ctrl+V 剪贴板直接粘贴"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingOver(true)
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDraggingOver(false)
            void handleFiles(e.dataTransfer.files)
          }}
          className={cn(
            'flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-3 text-center transition-colors',
            isDraggingOver ? 'border-zinc-900 bg-zinc-100' : 'border-zinc-200 bg-zinc-50/70'
          )}
        >
          <div className="flex w-full flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              <span>选择多张图片</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => void handleClipboardRead()}
            >
              <ClipboardPaste className="h-4 w-4" />
              <span>剪贴板导入</span>
            </Button>
          </div>
          {pasteFeedback && (
            <p className="mt-2 text-xs font-medium text-emerald-600">{pasteFeedback}</p>
          )}
        </div>
      </SectionCard>

      {/* Character Roster with Clear button inside */}
      <div className="rounded-lg border border-zinc-200 bg-white p-3.5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              角色列表 ({characters.length})
            </h3>
            <p className="mt-0.5 text-[11px] text-zinc-500">点击角色可在左侧单独编辑样式</p>
          </div>
          {characters.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearCharacters}
              className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>清空</span>
            </Button>
          )}
        </div>

        {characters.length === 0 ? (
          <p className="py-4 text-center text-xs text-zinc-400">暂无角色，请先导入头像</p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {characters.map((c) => {
              const isSelected = c.id === selectedCharacterId
              const borderColor =
                (c.borderColorMode ?? globalAvatar.borderColorMode) === 'auto-avatar'
                  ? c.dominantColor
                  : (c.borderColorMode ?? globalAvatar.borderColorMode) === 'custom'
                    ? c.borderColorMode
                      ? c.customBorderColor
                      : globalAvatar.customBorderColor
                    : '#3f3f46'

              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCharacterId(c.id)}
                  className={cn(
                    'group flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-all',
                    isSelected
                      ? 'border-zinc-900 bg-zinc-100 shadow-2xs'
                      : 'border-transparent hover:border-zinc-200 hover:bg-zinc-50'
                  )}
                >
                  <div
                    style={{ borderColor, borderWidth: 3 }}
                    className="h-11 w-11 overflow-hidden rounded-full bg-zinc-100"
                  >
                    <img src={c.avatarUrl} alt={c.name} className="h-full w-full object-cover" />
                  </div>
                  <span className="w-full truncate text-center text-[11px] font-medium text-zinc-700">
                    {c.name || '未命名'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
