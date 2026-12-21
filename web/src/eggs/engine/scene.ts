const LONGEST_FRAME = 0.05
const SHARPEST_PIXEL_RATIO = 2

export interface Scene {
  resize: (width: number, height: number) => void
  update: (seconds: number) => void
  draw: (context: CanvasRenderingContext2D) => void
}

export function runScene(canvas: HTMLCanvasElement, scene: Scene) {
  const context = canvas.getContext('2d')
  if (!context) return () => undefined

  let ratio = 1
  const fit = () => {
    ratio = Math.min(window.devicePixelRatio || 1, SHARPEST_PIXEL_RATIO)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    scene.resize(canvas.clientWidth, canvas.clientHeight)
  }
  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(canvas)

  let running = true
  let previous = performance.now()
  let frame = requestAnimationFrame(function render(now) {
    const seconds = Math.min((now - previous) / 1000, LONGEST_FRAME)
    previous = now
    scene.update(Math.max(seconds, 0))
    if (!running) return
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    scene.draw(context)
    frame = requestAnimationFrame(render)
  })

  return () => {
    running = false
    cancelAnimationFrame(frame)
    observer.disconnect()
  }
}
