import { useCallback, useState } from 'react'

type Render = (element: HTMLDivElement, signal: AbortSignal) => Promise<(() => void) | void>

/** For viewers that draw into the DOM themselves: a ref to draw into, and how it went. */
export function useRendered(render: Render) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const ref = useCallback((element: HTMLDivElement) => {
    const controller = new AbortController()
    let dispose: (() => void) | void
    render(element, controller.signal).then((cleanup) => {
      if (controller.signal.aborted) return cleanup?.()
      dispose = cleanup
      setState('ready')
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      console.error(error)
      setState('failed')
    })
    return () => {
      controller.abort()
      dispose?.()
      element.replaceChildren()
    }
  }, [render])
  return { ref, state }
}
