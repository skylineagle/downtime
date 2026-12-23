import { prefersReducedMotion } from '@/lib/motion'
import { ledgeBoxes, type Ledge } from '../engine/ledges'
import { between, clamp, pick, TAU } from '../engine/math'
import { pagePalette, type Palette } from '../engine/palette'
import { runScene, type Scene } from '../engine/scene'
import { MascotPile } from './mascot-pile'
import { drawPiece, SHAPES, type PieceLook } from './piece'

interface Piece extends PieceLook {
  x: number
  y: number
  velocityX: number
  velocityY: number
  angle: number
  spin: number
  flipSpeed: number
  sway: number
  age: number
  ledge: boolean
  leavesAt: number
  passes: number
}

const PIECES_PER_BURST = 130
const CALM_PIECES = 40
const MOST_PIECES = 900
const FULL_CHARGE = 0.98
const PILED_MASCOTS = 14
const GRAVITY = 1150
const DRAG = 1.7
const FADE_SECONDS = 0.6
const CALM_SECONDS = 2.4
const BREEZE_REACH = 70

const colorsOf = (palette: Palette) => [palette.accent, palette.accent, palette.ink, palette.mute, palette.ok, '#d08b3e', '#4a6f8a']

class Confetti implements Scene {
  private pieces: Piece[] = []
  private ledges: Ledge[] = []
  private readonly pile = new MascotPile()
  private width = 0
  private height = 0
  private scrollY = window.scrollY
  private readonly calm = prefersReducedMotion()
  private readonly palette = pagePalette()
  private readonly finished: () => void

  constructor(finished: () => void) {
    this.finished = finished
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.ledges = this.findLedges()
  }

  burst(x: number, y: number, power: number) {
    this.ledges = this.findLedges()
    const colors = colorsOf(this.palette)
    const count = Math.min(Math.round((this.calm ? CALM_PIECES : PIECES_PER_BURST) * (1 + power * 2)), MOST_PIECES - this.pieces.length)
    if (power >= FULL_CHARGE && !this.calm) this.pile.drop(PILED_MASCOTS, this.width)
    const heading = x < this.width / 2 ? 0.72 : Math.PI - 0.72
    for (let index = 0; index < count; index++) {
      const direction = heading + between(-0.8, 0.7)
      const force = between(380, 2500) * clamp(this.width / 1200, 0.5, 1.4) * (1 + power * 0.5)
      this.pieces.push({
        shape: pick(SHAPES), size: between(12, 24) * (1 + power * 0.3), color: pick(colors),
        x: this.calm ? between(0, this.width) : x,
        y: this.calm ? between(0, this.height * 0.7) : y,
        velocityX: Math.cos(direction) * force,
        velocityY: Math.sin(direction) * force * 0.62 - between(60, 420),
        angle: between(0, TAU), spin: between(-6, 6), flip: between(0, TAU), flipSpeed: between(5, 14),
        sway: between(0, TAU), age: 0, ledge: false, leavesAt: between(4.2, 6.4), passes: Math.floor(between(0, 5)),
      })
    }
  }

  blow(event: PointerEvent) {
    if (this.calm) return
    this.pile.push(event)
    for (const piece of this.pieces) {
      if (Math.hypot(piece.x - event.clientX, piece.y - event.clientY) > BREEZE_REACH) continue
      piece.ledge = false
      piece.velocityX += clamp(event.movementX * 26, -700, 700)
      piece.velocityY += clamp(event.movementY * 20, -600, 300) - 120
      piece.flipSpeed = between(6, 14)
    }
  }

  update(seconds: number) {
    const scrolled = window.scrollY - this.scrollY
    this.scrollY = window.scrollY
    for (const ledge of this.ledges) ledge.y -= scrolled
    for (const piece of this.pieces) {
      piece.age += seconds
      if (this.calm) continue
      if (piece.ledge) this.rest(piece, scrolled)
      else this.fly(piece, seconds)
    }
    this.pile.update(seconds, this.ledges, this.width, this.height, scrolled)
    const lifetime = this.calm ? CALM_SECONDS : Infinity
    this.pieces = this.pieces.filter((piece) => piece.y < this.height + 60 && piece.age < lifetime)
    if (!this.pieces.length && this.pile.empty) this.finished()
  }

  draw(context: CanvasRenderingContext2D) {
    this.pile.draw(context, this.palette)
    for (const piece of this.pieces) {
      context.save()
      context.translate(piece.x, piece.y)
      context.rotate(piece.angle)
      if (this.calm) context.globalAlpha = clamp(Math.min(piece.age, CALM_SECONDS - piece.age) / FADE_SECONDS)
      else context.scale(1, piece.ledge ? 0.82 : Math.max(0.12, Math.abs(Math.cos(piece.flip))))
      drawPiece(context, this.palette, piece)
      context.restore()
    }
  }

  private rest(piece: Piece, scrolled: number) {
    piece.y -= scrolled
    if (piece.age < piece.leavesAt) return
    piece.ledge = false
    piece.velocityY = -between(40, 160)
    piece.velocityX = between(-90, 90)
  }

  private fly(piece: Piece, seconds: number) {
    const before = piece.y + piece.size * 0.4
    const slow = Math.exp(-DRAG * seconds)
    piece.velocityX *= slow
    piece.velocityY = piece.velocityY * slow + GRAVITY * seconds * (0.55 + 0.45 * Math.abs(Math.cos(piece.flip)))
    piece.x += (piece.velocityX + Math.sin(piece.age * 5 + piece.sway) * 46) * seconds
    piece.y += piece.velocityY * seconds
    piece.angle += piece.spin * seconds
    piece.flip += piece.flipSpeed * seconds
    if (piece.velocityY < 0 || piece.age > piece.leavesAt) return
    const after = piece.y + piece.size * 0.4
    const ledge = this.ledges.find(({ left, right, y }) => piece.x > left && piece.x < right && before <= y + 1 && after >= y)
    if (!ledge) return
    if (piece.passes > 0 && ledge.y < this.height - 1) {
      piece.passes--
      return
    }
    piece.y = ledge.y - piece.size * 0.36
    piece.ledge = true
    piece.velocityX = 0
    piece.velocityY = 0
    piece.angle = Math.round(piece.angle / Math.PI) * Math.PI + between(-0.22, 0.22)
    piece.flip = 0
  }

  private findLedges(): Ledge[] {
    const visible = ledgeBoxes().filter((box) => box.width > 40 && box.top > 40 && box.top < this.height)
    return [...visible.map(({ left, right, top }) => ({ left, right, y: top })), { left: 0, right: this.width, y: this.height - 1 }]
  }
}

let active: Confetti | undefined

function celebrateLogo(logo: Element) {
  if (prefersReducedMotion()) return
  logo.animate(
    [{ transform: 'none' }, { transform: 'scale(0.72, 0.6) rotate(-10deg)' }, { transform: 'scale(1.42) rotate(9deg)' }, { transform: 'scale(0.94) rotate(-3deg)' }, { transform: 'none' }],
    { duration: 620, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  )
}

export function throwConfetti(logo: Element, power = 0) {
  const box = logo.getBoundingClientRect()
  celebrateLogo(logo)
  if (!active) {
    const canvas = document.createElement('canvas')
    canvas.dataset.egg = 'confetti'
    canvas.ariaHidden = 'true'
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'
    document.body.append(canvas)
    const breeze = (event: PointerEvent) => active?.blow(event)
    const scene = new Confetti(() => {
      active = undefined
      stop()
      canvas.remove()
      window.removeEventListener('pointermove', breeze)
    })
    active = scene
    window.addEventListener('pointermove', breeze)
    const stop = runScene(canvas, scene)
  }
  active.burst(box.left + box.width / 2, box.top + box.height / 2, power)
}
