import { cubicBezier } from 'motion'
import { useLayoutEffect, useRef, type RefObject } from 'react'

// Same clock and curve as the progress rail and dots in .wiz.
const duration = 260
const ease = cubicBezier(0.2, 0.8, 0.2, 1)
const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

interface StepFocus { step: number; kind: 'heading' | 'error' }

function snapshot(root: HTMLElement, focus: StepFocus) {
  const folds = Array.from(root.querySelectorAll<HTMLElement>('.wfold'), fold => {
    const content = fold.querySelector<HTMLElement>('.wfold-in')!
    const section = content.querySelector<HTMLElement>('.wstep')
    const body = section?.querySelector<HTMLElement>('.wswap')
    const box = fold.getBoundingClientRect()
    return {
      fold, content, section, body, mode: fold.dataset.mode, height: box.height,
      bodyTop: body ? body.getBoundingClientRect().top - box.top : 0,
      opacity: body && section ? Number(getComputedStyle(body).opacity) * Number(getComputedStyle(section).opacity) : 0,
    }
  })
  return { folds, focus, scroll: window.scrollY, height: root.getBoundingClientRect().height }
}

/** Capture in the step handler. Measure the committed layout before the browser paints it. */
export function useStepMotion(rootRef: RefObject<HTMLElement | null>) {
  const pending = useRef<ReturnType<typeof snapshot> | null>(null)
  const stop = useRef<(() => void) | undefined>(undefined)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!pending.current || !root) return
    const before = pending.current
    pending.current = null
    stop.current?.()
    stop.current = play(root, before, () => { stop.current = undefined })
  })
  useLayoutEffect(() => () => stop.current?.(), [])

  return (focus: StepFocus) => {
    if (rootRef.current) pending.current = snapshot(rootRef.current, focus)
  }
}

// Move only as far as needed to show the step between the header and the submit bar.
// For a tall step keep its heading visible. For validation, reveal the invalid control.
function scrollGoal(root: HTMLElement, target: HTMLElement, error: boolean, start: number) {
  const style = getComputedStyle(document.documentElement)
  const top = parseFloat(style.scrollPaddingTop) || 16
  const foot = root.querySelector<HTMLElement>('.formfoot')
  const bottom = innerHeight - (parseFloat(style.scrollPaddingBottom) || 0) - (foot?.offsetHeight ?? 0) - 16
  const box = target.getBoundingClientRect()
  const atTop = box.top + window.scrollY - top
  const atBottom = box.bottom + window.scrollY - bottom
  const goal = error && (start > atTop || start < atBottom)
    ? (atTop + atBottom) / 2
    : Math.min(atTop, Math.max(atBottom, start))
  return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, goal))
}

function play(root: HTMLElement, before: ReturnType<typeof snapshot>, onFinish: () => void) {
  const { focus, folds, scroll } = before
  const section = root.querySelector<HTMLElement>(`[data-step="${focus.step}"]`)!
  const invalid = focus.kind === 'error' && section.querySelector<HTMLElement>('[aria-invalid="true"]')
  const target = invalid || section
  const goal = scrollGoal(root, target, !!invalid, scroll)
  const changed = folds.filter(s => s.mode !== s.fold.dataset.mode)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const focusTarget = invalid || section.querySelector('h2')!
  focusTarget.focus({ preventScroll: true })
  if (reduce || !changed.length) {
    window.scrollTo({ top: goal, behavior: reduce ? 'instant' : 'smooth' })
    return
  }

  // Include any interrupted fold, even if its mode didn't change this time.
  const moving = folds.filter(s => changed.includes(s) || s.height !== s.content.getBoundingClientRect().height)
  const animations: Animation[] = []
  const layers: HTMLElement[] = []
  for (const { fold, content, body, section, mode, bodyTop, opacity } of changed) {
    // When a heading survives, swap only its body. React has already unmounted the
    // old node. Reuse it briefly out of flow, inert, without rendering a second form.
    const whole = !mode || !fold.dataset.mode
    const leaving = whole ? section : body
    if (leaving && !leaving.isConnected) {
      const layer = fold.querySelector<HTMLElement>('.wfold-ghost')!
      layer.style.top = `${whole ? 0 : bodyTop}px`
      layer.classList.toggle('is-view', mode === 'view')
      layer.append(leaving)
      layers.push(layer)
      animations.push(layer.animate([{ opacity }, { opacity: 0 }], { duration: 90, fill: 'forwards', easing }))
    }
    const arriving = content.querySelector(whole ? '.wstep' : '.wswap')
    if (arriving) {
      animations.push(arriving.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 180, delay: whole ? 60 : 40, fill: 'backwards', easing,
      }))
    }
  }

  // The final document can be shorter than the current scroll position, especially
  // when Back removes the sticky footer. Preserve the old extent until we land.
  root.style.minHeight = `${before.height}px`
  for (const { fold, height } of moving) {
    fold.dataset.moving = ''
    fold.style.height = `${height}px`
  }
  window.scrollTo({ top: scroll, behavior: 'instant' })

  let frame = 0
  let interrupted = false
  const releaseScroll = () => { interrupted = true }
  window.addEventListener('wheel', releaseScroll, { passive: true })
  window.addEventListener('touchstart', releaseScroll, { passive: true })
  const cleanup = () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('wheel', releaseScroll)
    window.removeEventListener('touchstart', releaseScroll)
    for (const animation of animations) animation.cancel()
    for (const layer of layers) layer.replaceChildren()
    for (const { fold } of moving) {
      fold.style.height = ''
      delete fold.dataset.moving
    }
    root.style.minHeight = ''
  }

  const start = performance.now()
  const step = (now: number) => {
    const progress = ease(Math.max(0, Math.min(1, (now - start) / duration)))
    // Read natural heights together: a long summary may gain a Read more link.
    const heights = moving.map(s => s.content.getBoundingClientRect().height)
    moving.forEach(({ fold, height }, i) => {
      fold.style.height = `${height + (heights[i] - height) * progress}px`
    })
    if (!interrupted && scroll !== goal) window.scrollTo({ top: scroll + (goal - scroll) * progress, behavior: 'instant' })
    if (now - start < duration) frame = requestAnimationFrame(step)
    else {
      cleanup()
      onFinish()
    }
  }
  frame = requestAnimationFrame(step)
  return cleanup
}
