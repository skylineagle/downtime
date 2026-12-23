import { drawMascot, type MascotLook } from './mascot'
import { TAU } from './math'

export type Costume = 'none' | 'burglar' | 'cowboy' | 'bandit' | 'astronaut' | 'headset' | 'tie' | 'cap'

export interface ActorLook extends MascotLook {
  costume?: Costume
  cloth?: string
}

const LEGS = 0.24
const TALL = 0.88
const STANDING = -Math.PI / 2

type Wardrobe = (context: CanvasRenderingContext2D, size: number, cloth: string, ink: string) => void

const hat = (brim: number, crown: number, tall: number): Wardrobe => (context, size, cloth, ink) => {
  context.fillStyle = cloth
  context.strokeStyle = ink
  context.lineWidth = size * 0.05
  context.beginPath()
  context.moveTo(-size * crown, -size * TALL)
  context.quadraticCurveTo(-size * crown * 0.9, -size * (TALL + tall), -size * 0.12, -size * (TALL + tall * 0.94))
  context.quadraticCurveTo(0, -size * (TALL + tall * 0.72), size * 0.12, -size * (TALL + tall * 0.94))
  context.quadraticCurveTo(size * crown * 0.9, -size * (TALL + tall), size * crown, -size * TALL)
  context.closePath()
  context.fill()
  context.stroke()
  context.beginPath()
  context.moveTo(-size * brim, -size * (TALL + 0.1))
  context.quadraticCurveTo(0, -size * (TALL - 0.12), size * brim, -size * (TALL + 0.1))
  context.quadraticCurveTo(0, -size * (TALL + 0.06), -size * brim, -size * (TALL + 0.1))
  context.fill()
  context.stroke()
}

const WARDROBE: Record<Costume, Wardrobe | undefined> = {
  none: undefined,
  cowboy: hat(0.82, 0.36, 0.42),
  bandit: (context, size, cloth, ink) => {
    hat(0.76, 0.34, 0.36)(context, size, ink, ink)
    context.fillStyle = cloth
    context.beginPath()
    context.moveTo(-size * 0.5, -size * 0.26)
    context.lineTo(size * 0.5, -size * 0.26)
    context.lineTo(size * 0.42, -size * 0.02)
    context.lineTo(0, size * 0.12)
    context.lineTo(-size * 0.42, -size * 0.02)
    context.closePath()
    context.fill()
  },
  burglar: (context, size, cloth, ink) => {
    context.fillStyle = cloth
    context.beginPath()
    context.roundRect(-size * 0.55, -size * 1.02, size * 1.1, size * 0.27, [size * 0.2, size * 0.2, 0, 0])
    context.fill()
    context.fillStyle = ink
    context.fillRect(-size * 0.57, -size * 0.79, size * 1.14, size * 0.075)
  },
  astronaut: (context, size, cloth) => {
    context.strokeStyle = cloth
    context.lineWidth = size * 0.07
    context.fillStyle = 'rgba(190,220,255,0.14)'
    context.beginPath()
    context.arc(0, -size * 0.46, size * 0.84, 0, TAU)
    context.fill()
    context.stroke()
    context.strokeStyle = 'rgba(255,255,255,0.75)'
    context.beginPath()
    context.arc(0, -size * 0.46, size * 0.7, -2.6, -1.9)
    context.stroke()
  },
  headset: (context, size, cloth, ink) => {
    context.strokeStyle = cloth
    context.lineWidth = size * 0.08
    context.beginPath()
    context.arc(0, -size * 0.55, size * 0.62, Math.PI * 1.08, Math.PI * 1.92)
    context.stroke()
    context.fillStyle = ink
    context.beginPath()
    context.roundRect(-size * 0.7, -size * 0.62, size * 0.2, size * 0.34, size * 0.08)
    context.roundRect(size * 0.5, -size * 0.62, size * 0.2, size * 0.34, size * 0.08)
    context.fill()
  },
  tie: (context, size, cloth) => {
    context.fillStyle = cloth
    context.beginPath()
    context.moveTo(-size * 0.07, -size * 0.14)
    context.lineTo(size * 0.07, -size * 0.14)
    context.lineTo(size * 0.11, size * 0.14)
    context.lineTo(0, size * 0.24)
    context.lineTo(-size * 0.11, size * 0.14)
    context.closePath()
    context.fill()
  },
  cap: (context, size, cloth) => {
    context.fillStyle = cloth
    context.beginPath()
    context.arc(0, -size * 0.84, size * 0.4, Math.PI, 0)
    context.roundRect(-size * 0.1, -size * 0.9, size * 0.76, size * 0.09, size * 0.04)
    context.fill()
  },
}

export function drawActor(context: CanvasRenderingContext2D, look: ActorLook) {
  drawMascot(context, { ...look, stride: look.stride || STANDING })
  const { x, y, size, lean = 0, stretchX = 1, stretchY = 1, legs = true, costume = 'none', cloth = look.accent, ink } = look
  const dress = WARDROBE[costume]
  if (!dress) return
  context.save()
  context.translate(x, y - (legs ? size * LEGS : 0))
  context.rotate(lean)
  context.scale(stretchX, stretchY)
  context.lineJoin = 'round'
  dress(context, size, cloth, ink)
  context.restore()
}
