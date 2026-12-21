const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']

export function listenForCode(onEntered: () => void) {
  let typed: string[] = []
  const listen = (event: KeyboardEvent) => {
    typed = [...typed, event.code].slice(-CODE.length)
    if (typed.join() !== CODE.join()) return
    typed = []
    onEntered()
  }
  window.addEventListener('keydown', listen)
  return () => window.removeEventListener('keydown', listen)
}
