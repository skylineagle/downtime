import { useCallback, useState, type FC } from 'react'
import { Button } from '@/components/ui/button'
import { useFormat, useI18n } from '@/lib/i18n'
import { isLive, type Downtime } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { runScene } from '../engine/scene'
import { useStore } from '../engine/store'
import { CloseButton } from '../stage/close-button'
import { SoundToggle } from '../stage/sound-toggle'
import { StageShell } from '../stage/stage-shell'
import { writeScript } from './script'
import { TrailerCue } from './trailer-cue'
import { TrailerScene } from './trailer-scene'

export interface TrailerProps {
  downtime?: Downtime
  onClosed: () => void
}

const nextUp = (downtimes: Downtime[]) =>
  downtimes.filter((downtime) => isLive(downtime, Date.now())).sort((a, b) => a.start.localeCompare(b.start)).at(0)

export const Trailer: FC<TrailerProps> = ({ downtime, onClosed }) => {
  const { t } = useI18n()
  const format = useFormat()
  const { data = [] } = useDowntimes()
  const [open, setOpen] = useState(true)
  const star = downtime ?? nextUp(data) ?? data.at(0)
  const script = writeScript(star, t, format)
  const [scene] = useState(() => new TrailerScene())
  const { playing, cue, closing } = useStore(scene.status)
  const current = playing ? script.cues[cue] : undefined

  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return
    const stop = runScene(canvas, scene)
    return () => {
      stop()
      scene.dispose()
    }
  }, [scene])

  return (
    <StageShell name="trailer" title={t('egg.trailer.name')} open={open} onOpenChange={setOpen} onClosed={onClosed} className="dark bg-[#08080b] [animation:dt-fade_0.5s_ease-out]">
      <canvas ref={attach} className="absolute inset-0 w-full h-full" aria-hidden="true" />
      {current && <div key={cue} className="absolute inset-0" data-cue={current.kind} aria-live="polite"><TrailerCue cue={current} poster={script.poster} /></div>}
      {playing && ['top-0 origin-top', 'bottom-0 origin-bottom'].map((edge) => (
        <span key={edge} className={`absolute inset-x-0 h-[clamp(1.5rem,9vh,6rem)] bg-black [animation:egg-bars_1s_var(--ease-enter)] ${edge}`} aria-hidden="true" />
      ))}
      <div className="absolute inset-x-0 top-0 flex justify-end gap-2 p-4 pt-[calc(1rem+env(safe-area-inset-top))]"><SoundToggle /><CloseButton onClose={() => setOpen(false)} /></div>
      {!playing && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-5 text-center px-[7vw]">
          <p className="text-(--mute) text-[1.125rem]">{t('egg.trailer.nowShowing')}</p>
          <p className="[font:750_clamp(2rem,5.5vw,4rem)/1.08_var(--sans)] tracking-[-0.015em] text-balance wrap-anywhere"><bdi>{script.poster.title}</bdi></p>
          <Button variant="default" className="min-h-12 px-6 mt-2 text-[1.0625rem]" autoFocus onClick={() => scene.play(script)}>{t('egg.trailer.roll')}</Button>
        </div>
      )}
      {closing && (
        <div className="absolute inset-x-0 bottom-[clamp(2.25rem,11vh,7rem)] flex justify-center gap-2 [animation:dt-fade_0.6s_ease-out]">
          <Button onClick={() => scene.play(script)}>{t('egg.trailer.again')}</Button>
          <Button onClick={() => setOpen(false)}>{t('egg.close')}</Button>
        </div>
      )}
    </StageShell>
  )
}

export default Trailer
