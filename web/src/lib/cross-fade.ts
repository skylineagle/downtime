import { flushSync } from 'react-dom'

const ignoreSkipped = () => undefined

export function crossFade(change: () => void) {
  if (!document.startViewTransition) return change()
  const transition = document.startViewTransition(() => flushSync(change))
  transition.ready.catch(ignoreSkipped)
}
