import { runScene } from '../engine/scene'
import { Intern } from './intern'
import type { InternWords } from './words'

let goHome: (() => void) | undefined

const inDialog = ({ target }: Event) => target instanceof Element && Boolean(target.closest('[role=dialog], [role=alertdialog]'))

function release(from: Element, words: InternWords) {
  const box = from.getBoundingClientRect()
  const canvas = document.createElement('canvas')
  canvas.dataset.egg = 'intern'
  canvas.ariaHidden = 'true'
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40'
  document.body.append(canvas)
  const intern = new Intern(box.left + box.width / 2, box.top, words)
  const stop = runScene(canvas, intern)
  const listeners = new AbortController()
  const { signal } = listeners
  let holding = false
  const point = (cursor: string) => { document.documentElement.style.cursor = cursor }
  window.addEventListener('pointerdown', (event) => {
    if (event.button || inDialog(event) || !intern.covers(event.clientX, event.clientY)) return
    event.preventDefault()
    event.stopPropagation()
    holding = true
    intern.grab(event.clientX, event.clientY)
  }, { signal, capture: true })
  window.addEventListener('pointermove', (event) => {
    intern.drag(event.clientX, event.clientY)
    point(holding ? 'grabbing' : !inDialog(event) && intern.covers(event.clientX, event.clientY) ? 'grab' : '')
  }, { signal })
  window.addEventListener('touchmove', (event) => { if (holding) event.preventDefault() }, { signal, passive: false })
  for (const kind of ['pointerup', 'pointercancel'] as const) window.addEventListener(kind, () => {
    holding = false
    intern.drop()
  }, { signal })
  return () => {
    stop()
    listeners.abort()
    intern.dispose()
    canvas.remove()
    point('')
  }
}

export function sendInternHome() {
  goHome?.()
  goHome = undefined
}

export function callIntern(from: Element, words: InternWords) {
  if (goHome) {
    sendInternHome()
    return false
  }
  goHome = release(from, words)
  return true
}
