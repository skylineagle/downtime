import { useCallback, type FC } from 'react'
import { cueIntro } from './cue-styles'

export interface CountdownCueProps {
  minutes: number
  seconds: number
  intro?: string
}

const pad = (value: number) => String(Math.floor(value)).padStart(2, '0')
const clock = (left: number) => `${pad(left / 3600)}:${pad((left / 60) % 60)}:${pad(left % 60)}`

export const CountdownCue: FC<CountdownCueProps> = ({ minutes, seconds, intro }) => {
  const run = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const startedAt = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const amount = Math.min(1, (now - startedAt) / (seconds * 1000))
      element.textContent = clock(minutes * 60 * (1 - amount ** 1.6))
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [minutes, seconds])

  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-center px-[6vw] pb-[12vh]">
      <p ref={run} dir="ltr" className="num [font-weight:750] text-[clamp(3.25rem,13vw,10rem)] leading-[1] tracking-[-0.02em] text-[#f6f2ea] [animation:egg-slam_0.45s_var(--ease-enter)]">{clock(minutes * 60)}</p>
      <p className={`${cueIntro} [animation:egg-title_0.7s_var(--ease-enter)_0.5s_backwards]`}>{intro}</p>
    </div>
  )
}
