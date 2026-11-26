import type { RelationType } from '@/types/chart'
import { cn } from '@/lib/utils'

export function RelationTagPicker({ relations, value, onChange }: {
  relations: RelationType[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div role="group" aria-label="关系标签" className="flex flex-wrap gap-1.5">
      {relations.map((relation) => (
        <button
          key={relation.id}
          type="button"
          aria-pressed={value === relation.id}
          onClick={() => onChange(relation.id)}
          className={cn(
            'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
            value === relation.id
              ? 'border-zinc-900 bg-zinc-900 text-white'
              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
          )}
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ backgroundColor: relation.color }} />
          <span className="truncate">{relation.label || '未命名标签'}</span>
        </button>
      ))}
      {relations.length === 0 && <p className="text-xs text-zinc-500">请先添加关系标签</p>}
    </div>
  )
}
