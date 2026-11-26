import React, { useState } from 'react'
import { BookmarkPlus, Save, Trash2, Check, FolderOpen } from 'lucide-react'
import { Button, Input } from '@/components/ui/primitives'
import { useChartStore } from '@/store/useChartStore'
import { cn } from '@/lib/utils'

export const TemplateBar: React.FC = () => {
  const {
    templates,
    activeTemplateId,
    switchTemplate,
    saveAsNewTemplate,
    overwriteActiveTemplate,
    deleteTemplate,
  } = useChartStore()

  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const activeTemplate = templates.find((t) => t.id === activeTemplateId)

  const showNotice = (msg: string) => {
    setSavedNotice(msg)
    setTimeout(() => setSavedNotice(null), 2000)
  }

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault()
    saveAsNewTemplate(newName)
    setNewName('')
    showNotice('已存为新模板')
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 shadow-2xs hover:bg-zinc-50"
        >
          <FolderOpen className="h-3.5 w-3.5 text-zinc-500" />
          <span className="max-w-[110px] truncate sm:max-w-[160px]">
            模板：{activeTemplate?.name ?? '未命名'}
          </span>
        </button>

        {!activeTemplate?.isBuiltIn && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 px-2 text-xs"
            onClick={() => {
              overwriteActiveTemplate()
              showNotice('已更新当前模板')
            }}
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">保存</span>
          </Button>
        )}

        {savedNotice && (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <Check className="h-3 w-3" />
            {savedNotice}
          </span>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-zinc-200 bg-white p-3 shadow-xl sm:w-80">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900">切换 / 保存模板</span>
              <span className="text-[11px] text-zinc-400">本地自动持久化</span>
            </div>

            {/* Template List */}
            <div className="mb-3 max-h-52 space-y-1 overflow-y-auto">
              {templates.map((tpl) => {
                const active = tpl.id === activeTemplateId
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      switchTemplate(tpl.id)
                      setOpen(false)
                    }}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors',
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium">{tpl.name}</span>
                      {tpl.isBuiltIn && (
                        <span
                          className={cn(
                            'rounded px-1 py-0.5 text-[10px]',
                            active ? 'bg-zinc-700 text-zinc-200' : 'bg-zinc-100 text-zinc-500'
                          )}
                        >
                          默认
                        </span>
                      )}
                    </div>
                    {!tpl.isBuiltIn && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteTemplate(tpl.id)
                        }}
                        className={cn(
                          'rounded p-1',
                          active
                            ? 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                            : 'text-zinc-400 hover:bg-red-50 hover:text-red-600'
                        )}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Save Current as New Template */}
            <form onSubmit={handleSaveNew} className="space-y-2 border-t border-zinc-100 pt-2.5">
              <div className="flex gap-1.5">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="输入新模板名称..."
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" className="h-8 shrink-0 text-xs">
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>另存</span>
                </Button>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  )
}
