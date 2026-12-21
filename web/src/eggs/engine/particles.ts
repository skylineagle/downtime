import { between, TAU } from './math'

export interface Particle {
  x: number
  y: number
  velocityX: number
  velocityY: number
  gravity: number
  size: number
  color: string
  life: number
  age: number
  angle: number
  spin: number
  shape: 'dot' | 'square' | 'bar'
}

export interface Burst {
  x: number
  y: number
  count: number
  colors: readonly string[]
  speed: number
  direction?: number
  spread?: number
  gravity?: number
  size?: number
  life?: number
  shape?: Particle['shape']
}

const MOST_PARTICLES = 500

export class Particles {
  private items: Particle[] = []

  burst({ x, y, count, colors, speed, direction = 0, spread = TAU, gravity = 900, size = 4, life = 0.8, shape = 'square' }: Burst) {
    for (let index = 0; index < count && this.items.length < MOST_PARTICLES; index++) {
      const heading = direction + between(-spread / 2, spread / 2)
      const force = speed * between(0.35, 1)
      this.items.push({
        x, y, gravity, shape,
        velocityX: Math.cos(heading) * force,
        velocityY: Math.sin(heading) * force,
        size: size * between(0.5, 1.3),
        color: colors[index % colors.length],
        life: life * between(0.6, 1.2),
        age: 0,
        angle: between(0, TAU),
        spin: between(-9, 9),
      })
    }
  }

  update(seconds: number) {
    for (const item of this.items) {
      item.age += seconds
      item.velocityY += item.gravity * seconds
      item.x += item.velocityX * seconds
      item.y += item.velocityY * seconds
      item.angle += item.spin * seconds
    }
    this.items = this.items.filter((item) => item.age < item.life)
  }

  shift(x: number, y: number) {
    for (const item of this.items) {
      item.x += x
      item.y += y
    }
  }

  clear() {
    this.items = []
  }

  draw(context: CanvasRenderingContext2D) {
    for (const item of this.items) {
      const left = 1 - item.age / item.life
      context.save()
      context.globalAlpha *= Math.min(1, left * 2)
      context.translate(item.x, item.y)
      context.rotate(item.angle)
      context.fillStyle = item.color
      const size = item.size * (0.4 + left * 0.6)
      if (item.shape === 'dot') {
        context.beginPath()
        context.arc(0, 0, size / 2, 0, TAU)
        context.fill()
      } else {
        const length = item.shape === 'bar' ? size * 2.6 : size
        context.fillRect(-size / 2, -length / 2, size, length)
      }
      context.restore()
    }
  }
}
