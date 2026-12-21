import { lerp } from './math'

export interface Palette {
  bg: string
  panel: string
  soft: string
  ink: string
  mute: string
  line: string
  accent: string
  accentSoft: string
  ok: string
}

export const dayPalette: Palette = {
  bg: '#fafaf8', panel: '#ffffff', soft: '#f1f0ec', ink: '#1b1b19', mute: '#6e6b64',
  line: '#d3d0c8', accent: '#b4441f', accentSoft: '#f8ebe5', ok: '#1f7a4d',
}

export const nightPalette: Palette = {
  bg: '#151514', panel: '#1d1d1b', soft: '#242422', ink: '#ecebe7', mute: '#9a978f',
  line: '#403e3a', accent: '#e58a63', accentSoft: '#33231c', ok: '#5fc28d',
}

export const isDark = () => document.documentElement.classList.contains('dark')
export const pagePalette = () => (isDark() ? nightPalette : dayPalette)

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
const toHex = (values: number[]) => '#' + values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')

export function mix(from: string, to: string, amount: number) {
  const target = channels(to)
  return toHex(channels(from).map((value, index) => lerp(value, target[index], amount)))
}

export const fade = (hex: string, alpha: number) => `rgba(${channels(hex).join(',')},${alpha})`

export function mixPalette(from: Palette, to: Palette, amount: number): Palette {
  if (amount <= 0) return from
  if (amount >= 1) return to
  const names = Object.keys(from) as (keyof Palette)[]
  return Object.fromEntries(names.map((name) => [name, mix(from[name], to[name], amount)])) as unknown as Palette
}
