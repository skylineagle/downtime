export const TAU = Math.PI * 2

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount
export const progress = (value: number, start: number, end: number) => clamp((value - start) / (end - start))
export const between = (low: number, high: number) => low + Math.random() * (high - low)
export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]
export const approach = (value: number, target: number, rate: number, seconds: number) =>
  lerp(value, target, 1 - Math.exp(-rate * seconds))
export const easeIn = (amount: number) => amount ** 2
export const easeOut = (amount: number) => 1 - (1 - amount) ** 3
export const easeInOut = (amount: number) => (amount < 0.5 ? 4 * amount ** 3 : 1 - (-2 * amount + 2) ** 3 / 2)
export const overshoot = (amount: number) => 1 + 2.70158 * (amount - 1) ** 3 + 1.70158 * (amount - 1) ** 2

export function noiseAt(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}
