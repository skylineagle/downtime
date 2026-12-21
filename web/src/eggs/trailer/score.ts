import type { Soundboard } from '../engine/soundboard'
import { MOMENTS } from './script'

function braam(sound: Soundboard, delay: number, frequency = 55, duration = 2.6) {
  for (const [multiple, gain] of [[1, 0.5], [1.007, 0.4], [1.5, 0.22], [2.01, 0.2], [3, 0.08]])
    sound.tone({ frequency: frequency * multiple, slideTo: frequency * multiple * 0.94, wave: 'sawtooth', gain, delay, duration, attack: 0.05 })
  sound.noise({ frequency: 700, slideTo: 60, delay, duration: duration * 0.7, gain: 0.4 })
  sound.tone({ frequency: 70, slideTo: 28, delay, duration: 1.1, gain: 0.8 })
}

function hit(sound: Soundboard, delay: number, gain = 0.7) {
  sound.tone({ frequency: 95, slideTo: 32, delay, duration: 0.6, gain })
  sound.noise({ frequency: 1500, slideTo: 100, delay, duration: 0.35, gain: gain * 0.5 })
}

function riser(sound: Soundboard, delay: number, duration: number) {
  sound.noise({ filter: 'bandpass', frequency: 240, slideTo: 5200, sharpness: 2, delay, duration, gain: 0.4, attack: duration * 0.92 })
  sound.tone({ frequency: 110, slideTo: 880, wave: 'sawtooth', delay, duration, gain: 0.12, attack: duration * 0.9 })
}

function pad(sound: Soundboard, delay: number, duration: number, notes: number[]) {
  sound.chord(notes, { delay, duration, gain: 0.11, attack: duration * 0.35, wave: 'triangle' })
}

export function playScore(sound: Soundboard, names: number) {
  const m = MOMENTS
  sound.tone({ frequency: 1046, delay: 0.3, duration: 0.5, gain: 0.08 })
  pad(sound, m.studio, 4.4, [131, 196, 262, 392])
  sound.tone({ frequency: 1568, delay: m.studio + 1.9, duration: 1.8, gain: 0.12 })
  sound.tone({ frequency: 2093, delay: m.studio + 2.05, duration: 1.6, gain: 0.08 })
  pad(sound, m.corridor, 4.6, [55, 110, 131, 165])
  pad(sound, m.system, 4.2, [55, 110, 139, 175])
  hit(sound, m.system)
  riser(sound, m.blackout - 2.2, 2.15)
  braam(sound, m.blackout)
  for (let row = 0; row < 7; row++) sound.noise({ frequency: 500, slideTo: 90, delay: m.blackout + 0.5 + row * 0.3, duration: 0.14, gain: 0.45, pan: row % 2 ? 0.5 : -0.5 })
  for (let tick = 0; tick < 9; tick++) sound.noise({ filter: 'bandpass', frequency: tick % 2 ? 2600 : 3300, sharpness: 9, delay: m.clock + 0.1 + tick * 0.5, duration: 0.05, gain: 0.7 })
  braam(sound, m.clock, 49, 1.8)
  braam(sound, m.admin, 58.3, 1.8)
  hit(sound, m.approvers)
  for (let index = 0; index < Math.max(names, 1); index++) hit(sound, m.approvers + 0.9 + index * 0.5, 0.55)
  pad(sound, m.rollback, 5, [58, 117, 139, 175])
  for (let tick = 0; tick < 20; tick++) sound.tone({ frequency: 880, wave: 'square', delay: m.rollback + tick * 0.24, duration: 0.04, gain: 0.05 + tick * 0.004 })
  riser(sound, m.rollback + 1.4, 3.7)
  hit(sound, m.button)
  for (const beat of [0.6, 0.85, 1.6, 1.85, 2.5, 2.72]) sound.tone({ frequency: 58, slideTo: 40, delay: m.button + beat, duration: 0.2, gain: 0.8 })
  sound.noise({ filter: 'highpass', frequency: 1800, delay: m.click, duration: 0.03, gain: 0.7 })
  braam(sound, m.title, 41.2, 4.2)
  hit(sound, m.title, 1)
  pad(sound, m.title + 1.6, 7, [82, 165, 196, 247, 330])
}
