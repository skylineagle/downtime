import { toast } from '@yusufceng1z/ding-react'
import { useSyncExternalStore } from 'react'

const EXPAND_MS = 200

const listeners = new Set<() => void>()
let arriving = false
let seen = ''
let expanding: number | undefined

function setArriving(next: boolean) {
  if (next === arriving) return
  arriving = next
  listeners.forEach((listener) => listener())
}

function track() {
  const newest = toast.getState().toasts.at(-1)
  const current = newest ? [newest.id, newest.title, newest.phase].join('|') : ''
  if (current === seen) return
  seen = current
  window.clearTimeout(expanding)
  setArriving(newest?.phase === 'enter' || newest?.phase === 'open')
  if (newest?.phase === 'open') expanding = window.setTimeout(() => setArriving(false), EXPAND_MS)
}

toast.subscribe(track)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

const isArriving = () => arriving

export const useToastArriving = () => useSyncExternalStore(subscribe, isArriving)

export const toastArrived = () => new Promise<void>((resolve) => {
  if (!arriving) return resolve()
  const unsubscribe = subscribe(() => {
    unsubscribe()
    resolve()
  })
})
