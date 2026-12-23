import { prefersReducedMotion } from '@/lib/motion'
import type { Lang } from '@/lib/pb'
import { runScene, type Scene } from '../engine/scene'
import type { Preview } from './preview-scenes'

const STILL_SECONDS = 1.2
const FRAME = 1 / 60

function scaled(scene: Scene, virtualWidth: number): Scene {
  let ratio = 1
  const still = prefersReducedMotion()
  return {
    resize: (width, height) => {
      ratio = Math.max(width, 1) / virtualWidth
      scene.resize(virtualWidth, height / ratio)
      if (still) for (let time = 0; time < STILL_SECONDS; time += FRAME) scene.update(FRAME)
    },
    update: (seconds) => { if (!still) scene.update(seconds) },
    draw: (context) => {
      context.scale(ratio, ratio)
      scene.draw(context)
    },
  }
}

export const runPreview = (canvas: HTMLCanvasElement, { width, create }: Preview, lang: Lang) => runScene(canvas, scaled(create(lang), width))
