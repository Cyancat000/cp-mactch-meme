import React from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'ghost'
    size?: 'default' | 'sm' | 'icon'
  }
> = ({ className, variant = 'default', size = 'default', ...props }) => {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 disabled:pointer-events-none disabled:opacity-50',
        variant === 'default' && 'bg-zinc-900 text-zinc-50 hover:bg-zinc-800 shadow-xs',
        variant === 'secondary' && 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200',
        variant === 'outline' && 'border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-900',
        variant === 'destructive' && 'bg-red-600 text-white hover:bg-red-700 shadow-xs',
        variant === 'ghost' && 'hover:bg-zinc-100 text-zinc-700',
        size === 'default' && 'h-9 px-3.5 py-2',
        size === 'sm' && 'h-8 px-2.5 text-xs',
        size === 'icon' && 'h-8 w-8',
        className
      )}
      {...props}
    />
  )
}

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className,
  ...props
}) => (
  <input
    className={cn(
      'flex h-9 w-full rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm shadow-2xs transition-colors placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  />
)

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className,
  ...props
}) => (
  <textarea
    className={cn(
      'flex min-h-[72px] w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm shadow-2xs placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  />
)

export const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({
  className,
  ...props
}) => (
  <label
    className={cn('text-xs font-medium leading-none text-zinc-700', className)}
    {...props}
  />
)

export const Switch: React.FC<{
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  id?: string
}> = ({ checked, onCheckedChange, id }) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950',
      checked ? 'bg-zinc-900' : 'bg-zinc-200'
    )}
  >
    <span
      className={cn(
        'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
        checked ? 'translate-x-4' : 'translate-x-0'
      )}
    />
  </button>
)

export const SliderField: React.FC<{
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (val: number) => void
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-zinc-700">{label}</span>
      <span className="font-mono text-zinc-500 tabular-nums">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-zinc-900"
    />
  </div>
)

export const PanelHeading: React.FC<{
  icon: LucideIcon
  children: React.ReactNode
  id?: string
}> = ({ icon: Icon, children, id }) => (
  <h3 id={id} className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
    <Icon aria-hidden="true" className="size-4 shrink-0 text-zinc-600" />
    <span>{children}</span>
  </h3>
)

export const SectionCard: React.FC<{
  title: string
  icon: LucideIcon
  description?: string
  children: React.ReactNode
  className?: string
}> = ({ title, icon, description, children, className }) => (
  <div className={cn('rounded-lg border border-zinc-200 bg-white p-3.5 shadow-2xs', className)}>
    <div className="mb-3">
      <PanelHeading icon={icon}>{title}</PanelHeading>
      {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
    </div>
    <div className="space-y-3">{children}</div>
  </div>
)
