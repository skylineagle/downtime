import { createStore } from './store'

const STORAGE_KEY = 'downtime.sound'
const LOUDNESS = 0.32

function storedMute() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'off'
  } catch {
    return false
  }
}

export const soundPreference = createStore({ muted: storedMute() })

export function setMuted(muted: boolean) {
  soundPreference.set({ muted })
  try {
    localStorage.setItem(STORAGE_KEY, muted ? 'off' : 'on')
  } catch {
    return
  }
}

let shared: AudioContext | undefined
function audio() {
  shared ??= new AudioContext()
  if (shared.state === 'suspended') void shared.resume()
  return shared
}

interface Voice {
  delay?: number
  duration: number
  gain?: number
  pan?: number
  attack?: number
}

export interface Tone extends Voice {
  frequency: number
  slideTo?: number
  wave?: OscillatorType
}

export interface Noise extends Voice {
  filter?: BiquadFilterType
  frequency: number
  slideTo?: number
  sharpness?: number
}

export interface Hum {
  set: (gain: number, pan: number) => void
}

export class Soundboard {
  private output: GainNode | undefined
  private static: AudioBuffer | undefined
  private unsubscribe: (() => void) | undefined

  private master() {
    const context = audio()
    if (!this.output) {
      const compressor = new DynamicsCompressorNode(context, { threshold: -14, ratio: 6 })
      this.output = new GainNode(context, { gain: soundPreference.get().muted ? 0 : LOUDNESS })
      this.output.connect(compressor).connect(context.destination)
      this.unsubscribe = soundPreference.subscribe(() => this.applyPreference())
    }
    return { context, output: this.output }
  }

  private applyPreference() {
    this.output?.gain.setTargetAtTime(soundPreference.get().muted ? 0 : LOUDNESS, audio().currentTime, 0.02)
  }

  private voice(source: AudioScheduledSourceNode, tail: AudioNode, { delay = 0, duration, gain = 0.4, pan = 0, attack = 0.004 }: Voice) {
    const { context, output } = this.master()
    const start = context.currentTime + delay
    const envelope = new GainNode(context, { gain: 0 })
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(gain, start + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(duration, attack + 0.01))
    tail.connect(envelope).connect(new StereoPannerNode(context, { pan })).connect(output)
    source.start(start)
    source.stop(start + duration + 0.05)
  }

  tone({ frequency, slideTo, wave = 'sine', ...voice }: Tone) {
    const { context } = this.master()
    const start = context.currentTime + (voice.delay ?? 0)
    const oscillator = new OscillatorNode(context, { type: wave, frequency })
    oscillator.frequency.setValueAtTime(frequency, start)
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + voice.duration)
    this.voice(oscillator, oscillator, voice)
  }

  noise({ filter = 'lowpass', frequency, slideTo, sharpness = 0.8, ...voice }: Noise) {
    const { context } = this.master()
    const start = context.currentTime + (voice.delay ?? 0)
    const source = new AudioBufferSourceNode(context, { buffer: this.whiteNoise(context), loop: true })
    const shape = new BiquadFilterNode(context, { type: filter, frequency, Q: sharpness })
    shape.frequency.setValueAtTime(frequency, start)
    if (slideTo) shape.frequency.exponentialRampToValueAtTime(slideTo, start + voice.duration)
    source.connect(shape)
    this.voice(source, shape, voice)
  }

  chord(frequencies: number[], voice: Omit<Tone, 'frequency'>) {
    for (const frequency of frequencies) this.tone({ ...voice, frequency })
  }

  hum(frequency: number): Hum {
    const { context, output } = this.master()
    const gain = new GainNode(context, { gain: 0 })
    const pan = new StereoPannerNode(context)
    for (const multiple of [1, 2.01, 3.98]) {
      const oscillator = new OscillatorNode(context, { type: 'sawtooth', frequency: frequency * multiple })
      oscillator.connect(new GainNode(context, { gain: 0.3 / multiple })).connect(gain)
      oscillator.start()
    }
    gain.connect(pan).connect(output)
    return {
      set: (level, position) => {
        gain.gain.setTargetAtTime(level, context.currentTime, 0.06)
        pan.pan.setTargetAtTime(position, context.currentTime, 0.06)
      },
    }
  }

  dispose() {
    this.unsubscribe?.()
    this.output?.disconnect()
    this.output = undefined
  }

  private whiteNoise(context: AudioContext) {
    if (!this.static) {
      this.static = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
      const samples = this.static.getChannelData(0)
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
    }
    return this.static
  }
}
