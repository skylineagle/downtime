import type { Soundboard } from '../../engine/soundboard'

export interface View {
  width: number
  height: number
  time: number
  length: number
  calm: boolean
}

export interface Caption {
  intro?: string
  title?: string
  at?: 'center' | 'low' | 'top' | 'side'
  look?: 'plain' | 'huge' | 'quote' | 'poster'
  credits?: string
}

export interface Shot {
  seconds: number
  draw: (context: CanvasRenderingContext2D, view: View) => void
  caption?: Caption
  play?: (sound: Soundboard, at: number) => void
  shake?: number
}

export interface Cut {
  tint: string
  shots: Shot[]
}
