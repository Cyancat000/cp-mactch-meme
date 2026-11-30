import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/primitives'
import { TUTORIAL_STEPS } from '@/lib/tutorialSteps'

type Step = (typeof TUTORIAL_STEPS)[number]
type Bounds = { left: number; top: number; width: number; height: number }
type Placement = { hole: Bounds; tip: { left: number; top: number; maxHeight?: number } }

const MARGIN = 12
const GAP = 12
const PADDING = 4

function placeTip(rect: DOMRect, tip: HTMLElement, viewport: HTMLElement): Placement {
  const { clientWidth: width, clientHeight: height } = viewport
  const tipWidth = tip.getBoundingClientRect().width
  const tipHeight = Math.min(tip.scrollHeight + tip.offsetHeight - tip.clientHeight, height - 2 * MARGIN)
  const left = Math.max(0, rect.left - PADDING)
  const top = Math.max(0, rect.top - PADDING)
  const right = Math.min(width, rect.right + PADDING)
  const bottom = Math.min(height, rect.bottom + PADDING)
  const clamp = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN))
  const centeredX = clamp((left + right - tipWidth) / 2, width - tipWidth)
  const centeredY = clamp((top + bottom - tipHeight) / 2, height - tipHeight)
  const below = bottom + GAP
  const spaceBelow = height - MARGIN - below
  const spaceAbove = top - GAP - MARGIN
  const after = right + GAP
  const before = left - GAP - tipWidth
  const position = tipHeight <= spaceBelow ? { left: centeredX, top: below }
    : tipHeight <= spaceAbove ? { left: centeredX, top: top - GAP - tipHeight }
    : after + tipWidth <= width - MARGIN ? { left: after, top: centeredY }
    : before >= MARGIN ? { left: before, top: centeredY }
    : spaceBelow >= spaceAbove
      ? { left: centeredX, top: below, maxHeight: Math.max(0, spaceBelow) }
      : { left: centeredX, top: MARGIN, maxHeight: spaceAbove }
  return { hole: { left, top, width: right - left, height: bottom - top }, tip: position }
}

export function EditorTutorial({ stepIndex, workspace, onStart, onClose, onStep }: {
  stepIndex: number | 'welcome'
  workspace: RefObject<HTMLDivElement | null>
  onStart: () => void
  onClose: () => void
  onStep: (index: number) => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const tipRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const step: Step | undefined = stepIndex === 'welcome' ? undefined : TUTORIAL_STEPS[stepIndex]

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useLayoutEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [stepIndex])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const tip = tipRef.current
    const editor = workspace.current
    if (!step || !dialog || !tip || !editor) return
    tip.scrollTop = 0
    let frame = 0
    let anchor: HTMLElement | undefined
    const observer = new ResizeObserver(() => schedule())
    const update = (reveal = false) => {
      const next = Array.from(editor.querySelectorAll<HTMLElement>(`[data-tutorial="${step.target}"]`))
        .find((el) => el.getClientRects().length > 0)
      if (next !== anchor) {
        if (anchor) observer.unobserve(anchor)
        if (next) observer.observe(next)
        anchor = next
        reveal = true
      }
      if (anchor && reveal) anchor.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      setPlacement(anchor ? placeTip(anchor.getBoundingClientRect(), tip, dialog) : null)
    }
    let needsReveal = false
    const schedule = (reveal = false) => {
      needsReveal ||= reveal
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const shouldReveal = needsReveal
        needsReveal = false
        update(shouldReveal)
      })
    }
    const onResize = () => schedule(true)
    const onScroll = () => schedule()
    observer.observe(tip)
    update(true)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [step, workspace])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tutorial-title"
      aria-describedby="tutorial-tip"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-zinc-950 backdrop:bg-transparent"
    >
      {step && placement ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-lg ring-2 ring-white shadow-[0_0_0_200vmax_rgba(39,39,42,0.65)]"
          style={placement.hole}
        />
      ) : <div aria-hidden="true" className="absolute inset-0 bg-zinc-800/65" />}

      <section
        ref={tipRef}
        style={step && placement ? placement.tip : undefined}
        className={`absolute w-[calc(100%-24px)] max-w-sm max-h-[calc(100%-24px)] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-xl sm:p-5 [@media(max-height:420px)]:p-2.5 ${step && placement ? '' : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'}`}
      >
        <div className="mb-2 flex items-center justify-between gap-2 [@media(max-height:420px)]:mb-0">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
            <BookOpen aria-hidden="true" className="size-4" /> 使用教程
          </span>
          <Button type="button" size="icon" variant="ghost" className="[@media(max-height:420px)]:size-6" aria-label="关闭教程" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>
        <h2 id="tutorial-title" ref={titleRef} tabIndex={-1} className="text-base font-semibold outline-none">
          {step?.title ?? '是否需要简单了解使用方法？'}
        </h2>
        <p id="tutorial-tip" className="mt-1.5 text-sm leading-relaxed text-zinc-600">
          {step?.tip ?? `要不要来逛一圈？${TUTORIAL_STEPS.length} 步认识常用操作。想晚点再看，随时可以点「教程」。`}{' '}
          <span aria-hidden="true" className="inline-block whitespace-nowrap">{step?.face ?? '(´｡• ᵕ •｡)'}</span>
        </p>
        {stepIndex === 'welcome' ? (
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>暂不需要</Button>
            <Button type="button" size="sm" onClick={onStart}>开始教程</Button>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 [@media(max-height:420px)]:mt-2">
            <Button type="button" variant="outline" size="sm" disabled={stepIndex === 0} onClick={() => onStep(stepIndex - 1)}>
              <ChevronLeft aria-hidden="true" className="size-4" /> 上一步
            </Button>
            <span className="text-xs font-medium text-zinc-500 tabular-nums" aria-live="polite">{stepIndex + 1} / {TUTORIAL_STEPS.length}</span>
            {stepIndex === TUTORIAL_STEPS.length - 1 ? (
              <Button type="button" size="sm" onClick={onClose}>完成</Button>
            ) : (
              <Button type="button" size="sm" onClick={() => onStep(stepIndex + 1)}>
                下一步 <ChevronRight aria-hidden="true" className="size-4" />
              </Button>
            )}
          </div>
        )}
      </section>
    </dialog>
  )
}
