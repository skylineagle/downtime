export const START_SPEED = 330
export const CRUISE_SPEED = 780
export const TOP_SPEED = 1080
export const WARM_UP = 6.2
export const CREEP = 1.3
export const MINUTES_PER_SECOND = 12

const WARM_SECONDS = (CRUISE_SPEED - START_SPEED) / WARM_UP
const WARM_DISTANCE = ((START_SPEED + CRUISE_SPEED) / 2) * WARM_SECONDS

const secondsToCover = (distance: number, speed: number, gain: number) => (Math.sqrt(speed ** 2 + 2 * gain * distance) - speed) / gain

export function paceAt(distance: number) {
  const warming = secondsToCover(distance, START_SPEED, WARM_UP)
  if (warming < WARM_SECONDS) return { speed: START_SPEED + WARM_UP * warming, minutes: warming * MINUTES_PER_SECOND }
  const creeping = secondsToCover(distance - WARM_DISTANCE, CRUISE_SPEED, CREEP)
  return { speed: Math.min(TOP_SPEED, CRUISE_SPEED + CREEP * creeping), minutes: (WARM_SECONDS + creeping) * MINUTES_PER_SECOND }
}
