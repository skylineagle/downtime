import type { Soundboard } from '../../engine/soundboard'

const note = (steps: number, base = 110) => base * 2 ** (steps / 12)

export function boom(sound: Soundboard, delay: number, gain = 0.8) {
  sound.tone({ frequency: 90, slideTo: 28, delay, duration: 1, gain })
  sound.noise({ frequency: 1300, slideTo: 70, delay, duration: 0.6, gain: gain * 0.5 })
}

export function brass(sound: Soundboard, delay: number, frequency = 55, duration = 2.4) {
  for (const [multiple, gain] of [[1, 0.5], [1.007, 0.4], [1.5, 0.22], [2.01, 0.2]])
    sound.tone({ frequency: frequency * multiple, slideTo: frequency * multiple * 0.95, wave: 'sawtooth', gain, delay, duration, attack: 0.05 })
  boom(sound, delay, 0.6)
}

export function riser(sound: Soundboard, delay: number, duration: number) {
  sound.noise({ filter: 'bandpass', frequency: 240, slideTo: 5200, sharpness: 2, delay, duration, gain: 0.4, attack: duration * 0.92 })
}

export function snap(sound: Soundboard, delay: number, pan = 0) {
  sound.noise({ filter: 'bandpass', frequency: 2300, sharpness: 5, delay, duration: 0.07, gain: 0.8, pan })
}

const WALK = [0, 3, 5, 6, 7, 6, 5, 3]
export function walkingBass(sound: Soundboard, delay: number, seconds: number, beat = 0.27) {
  for (let step = 0; step * beat < seconds; step++) {
    sound.tone({ frequency: note(WALK[step % WALK.length], 82), delay: delay + step * beat, duration: beat * 1.1, wave: 'triangle', gain: 0.5 })
    if (step % 2) snap(sound, delay + step * beat, step % 4 === 1 ? -0.4 : 0.4)
    sound.noise({ filter: 'highpass', frequency: 6500, delay: delay + step * beat, duration: 0.03, gain: 0.13 })
  }
}

export function stab(sound: Soundboard, delay: number, root = 0) {
  sound.chord([0, 3, 7, 10].map((step) => note(step + root, 220)), { delay, duration: 0.28, wave: 'sawtooth', gain: 0.1 })
}

export function drone(sound: Soundboard, delay: number, duration: number) {
  for (const frequency of [41, 43.5, 58]) sound.tone({ frequency, slideTo: frequency * 1.05, delay, duration, wave: 'sawtooth', gain: 0.16, attack: duration * 0.4 })
}

const LULLABY = [12, 15, 19, 18, 12, 15, 11, 12]
export function musicBox(sound: Soundboard, delay: number, notes = LULLABY.length, slower = 1) {
  for (let index = 0; index < notes; index++) sound.tone({ frequency: note(LULLABY[index % LULLABY.length], 440), delay: delay + index * 0.46 * slower, duration: 1.1, gain: 0.13 })
}

export function heartbeat(sound: Soundboard, delay: number, beats: number, gap: number) {
  for (let beat = 0; beat < beats; beat++) for (const [offset, gain] of [[0, 0.9], [0.17, 0.6]])
    sound.tone({ frequency: 56, slideTo: 36, delay: delay + beat * gap + offset, duration: 0.16, gain })
}

export function scream(sound: Soundboard, delay: number) {
  for (const frequency of [820, 871, 1240, 1310]) sound.tone({ frequency, slideTo: frequency * 0.7, delay, duration: 0.8, wave: 'sawtooth', gain: 0.24 })
  sound.noise({ filter: 'highpass', frequency: 1200, delay, duration: 0.7, gain: 0.6 })
}

const WHISTLE: readonly (readonly [number, number, number])[] = [[0, 12, 0.14], [0.16, 17, 0.14], [0.32, 12, 0.14], [0.48, 17, 0.14], [0.66, 12, 0.95], [1.9, 8, 0.32], [2.25, 10, 0.32], [2.6, 5, 1.1]]
export function whistle(sound: Soundboard, delay: number) {
  for (const [offset, step, duration] of WHISTLE) sound.tone({ frequency: note(step, 440), delay: delay + offset, duration, gain: 0.26, attack: 0.03 })
}

export function twang(sound: Soundboard, delay: number, step = 0) {
  sound.tone({ frequency: note(step, 165), slideTo: note(step - 0.4, 165), delay, duration: 0.9, wave: 'sawtooth', gain: 0.22 })
  sound.tone({ frequency: note(step + 12, 165), delay, duration: 0.5, wave: 'triangle', gain: 0.2 })
}

export function strings(sound: Soundboard, delay: number, duration: number, steps: readonly number[], gain = 0.09) {
  sound.chord(steps.map((step) => note(step, 110)), { delay, duration, wave: 'sawtooth', gain, attack: duration * 0.4 })
}

export function radio(sound: Soundboard, delay: number) {
  sound.tone({ frequency: 2525, delay, duration: 0.18, gain: 0.12 })
}

export function engine(sound: Soundboard, delay: number, duration: number) {
  sound.noise({ frequency: 260, slideTo: 90, delay, duration, gain: 1, attack: 0.3 })
  sound.noise({ frequency: 1200, slideTo: 300, delay, duration: duration * 0.7, gain: 0.35, attack: 0.2 })
}
