import React, { useState } from 'react'
import { Plus, Trash2, ArrowRight, ArrowLeftRight, Minus, Link2 } from 'lucide-react'
import { Button, Input, Label, SectionCard, Switch } from '@/components/ui/primitives'
import { useChartStore } from '@/store/useChartStore'
import type { ArrowType } from '@/types/chart'
import { cn } from '@/lib/utils'

const PRESET_COLORS = ['#e11d48', '#f97316', '#eab308', '#10b981', '#0ea5e9', '#6366f1', '#8b5cf6', '#ec4899']

export const RelationsPanel: React.FC = () => {
  const {
    characters,
    relations,
    edges,
    selectedEdgeId,
    activeRelationId,
    activeArrowType,
    activeTool,
    showEdgeLabels,
    legend,
    addRelation,
    updateRelation,
    removeRelation,
    setActiveRelationId,
    setActiveArrowType,
    setActiveTool,
    addEdge,
    removeEdge,
    clearEdges,
    setSelectedEdgeId,
    setShowEdgeLabels,
    updateLegend,
  } = useChartStore()

  const [newLabel, setNewLabel] = useState('')
  const [newColor, setNewColor] = useState(PRESET_COLORS[0])
  const [quickFromId, setQuickFromId] = useState('')
  const [quickToId, setQuickToId] = useState('')

  const charMap = new Map(characters.map((c) => [c.id, c]))
  const relMap = new Map(relations.map((r) => [r.id, r]))

  const handleAddRelation = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newLabel.trim()) return
    addRelation(newLabel, newColor)
    setNewLabel('')
  }

  return (
    <div className="space-y-3">
      {/* 1. Define Relation Labels & Colors */}
      <SectionCard
        title="1. 关系类型与图例"
        description="先添加颜色和对应关系标识，再选择角色进行计算连线"
      >
        <form onSubmit={handleAddRelation} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-zinc-200 p-0.5"
            />
            <Input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="输入关系标识，如：双箭头 / 宿敌"
            />
            <Button type="submit" size="sm" className="h-9 shrink-0">
              <Plus className="h-4 w-4" />
              <span>添加</span>
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewColor(c)}
                style={{ backgroundColor: c }}
                className={cn(
                  'h-5 w-5 rounded-full border-2 transition-transform',
                  newColor === c ? 'scale-110 border-zinc-900' : 'border-white shadow-xs'
                )}
              />
            ))}
          </div>
        </form>

        <div className="space-y-1.5 pt-1">
          {relations.map((rel) => {
            const active = rel.id === activeRelationId
            return (
              <div
                key={rel.id}
                onClick={() => setActiveRelationId(rel.id)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md border p-1.5 transition-colors',
                  active
                    ? 'border-zinc-900 bg-zinc-50'
                    : 'border-zinc-200 bg-white hover:bg-zinc-50'
                )}
              >
                <input
                  type="color"
                  value={rel.color}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateRelation(rel.id, { color: e.target.value })}
                  className="h-6 w-7 shrink-0 cursor-pointer rounded border-0 p-0"
                />
                <input
                  type="text"
                  value={rel.label}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateRelation(rel.id, { label: e.target.value })}
                  className="min-w-0 flex-1 bg-transparent text-xs font-medium text-zinc-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeRelation(rel.id)
                  }}
                  className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 pt-2">
          <span className="text-xs font-medium text-zinc-700">画布显示关系图例</span>
          <Switch
            checked={legend.enabled}
            onCheckedChange={(v) => updateLegend({ enabled: v })}
          />
        </div>
      </SectionCard>

      {/* 2. Calculated Connection Controls */}
      <SectionCard
        title="2. 计算连线"
        description="选择箭头模式后，可在画布点击两个角色，或下方直接选择配对"
      >
        <div className="space-y-1.5">
          <Label>默认新建箭头模式</Label>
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
                  onClick={() => setActiveArrowType(mode.id)}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-md border py-2 text-xs font-medium transition-colors',
                    activeArrowType === mode.id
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

        <Button
          type="button"
          size="sm"
          variant={activeTool === 'connect' ? 'default' : 'outline'}
          className="w-full"
          onClick={() => setActiveTool(activeTool === 'connect' ? 'select' : 'connect')}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>{activeTool === 'connect' ? '正在画布连线（点击退出）' : '在画布点击角色连线'}</span>
        </Button>

        <div className="space-y-2 border-t border-zinc-100 pt-2">
          <Label>快速配对连线</Label>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={quickFromId}
              onChange={(e) => setQuickFromId(e.target.value)}
              className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-xs"
            >
              <option value="">起点角色...</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || '未命名'}
                </option>
              ))}
            </select>
            <select
              value={quickToId}
              onChange={(e) => setQuickToId(e.target.value)}
              className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-xs"
            >
              <option value="">终点角色...</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || '未命名'}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="w-full"
            disabled={!quickFromId || !quickToId || quickFromId === quickToId || !activeRelationId}
            onClick={() => {
              addEdge(quickFromId, quickToId)
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>添加计算连线</span>
          </Button>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 pt-2">
          <span className="text-xs font-medium text-zinc-700">全局显示连线标签</span>
          <Switch checked={showEdgeLabels} onCheckedChange={setShowEdgeLabels} />
        </div>
      </SectionCard>

      {/* 3. Existing Edges List (click to edit in left panel) */}
      <SectionCard
        title={`已连接关系 (${edges.length})`}
        description="点击任意连线可在左侧单独修改箭头、线型、粗细与颜色"
      >
        {edges.length === 0 ? (
          <p className="py-2 text-center text-xs text-zinc-400">暂无连线</p>
        ) : (
          <div className="space-y-1.5">
            {edges.map((edge) => {
              const from = charMap.get(edge.fromId)
              const to = charMap.get(edge.toId)
              const rel = relMap.get(edge.relationId)
              if (!from || !to || !rel) return null
              const arrowSymbol =
                edge.arrowType === 'double' ? '↔' : edge.arrowType === 'single' ? '→' : '—'
              const color = edge.customColor || rel.color
              const label = edge.customLabel || rel.label

              return (
                <div
                  key={edge.id}
                  onClick={() => setSelectedEdgeId(edge.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors',
                    selectedEdgeId === edge.id
                      ? 'border-zinc-900 bg-zinc-50'
                      : 'border-zinc-200 hover:bg-zinc-50'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      style={{ backgroundColor: color }}
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <span className="truncate font-medium text-zinc-900">{from.name}</span>
                    <span className="text-zinc-400">{arrowSymbol}</span>
                    <span className="truncate font-medium text-zinc-900">{to.name}</span>
                    <span className="truncate text-[11px] text-zinc-500">({label})</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeEdge(edge.id)
                    }}
                    className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={clearEdges}
            >
              清空所有连线
            </Button>
          </div>
        )}
      </SectionCard>
    </div>
  )
}
