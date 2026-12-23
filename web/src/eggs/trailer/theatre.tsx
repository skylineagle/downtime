import { useCallback, useState, type FC } from 'react'
import { Button } from '@/components/ui/button'
import { useFormat, useI18n } from '@/lib/i18n'
import type { Downtime } from '@/lib/pb'
import { runScene } from '../engine/scene'
import { useStore } from '../engine/store'
import { CloseButton } from '../stage/close-button'
import { SoundToggle } from '../stage/sound-toggle'
import { StageShell } from '../stage/stage-shell'
import { chooseFeature } from './choose-feature'

export interface TheatreProps {
  downtime?: Downtime
  onClosed: () => void
}

export const Theatre: FC<TheatreProps> = ({ downtime, onClosed }) => {
  const i18n = useI18n()
  const { t } = i18n
  const format = useFormat()
  const [open, setOpen] = useState(true)
  const [feature] = useState(() => chooseFeature(downtime, i18n, format))
  const { film, title, genre } = feature
  const { playing, cue, closing } = useStore(film.status)
  const caption = playing && feature.caption(cue)

  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return
    const stop = runScene(canvas, film)
    return () => {
      stop()
      film.dispose()
    }
  }, [film])

  return (
    <StageShell name="trailer" title={t('egg.trailer.name')} open={open} onOpenChange={setOpen} onClosed={onClosed} className="dark bg-[#08080b] [animation:dt-fade_0.5s_ease-out]">
      <canvas ref={attach} className="absolute inset-0 w-full h-full" aria-hidden="true" />
      {caption && <div key={cue} className="absolute inset-0" data-cue={feature.kindOf(cue)} aria-live="polite">{caption}</div>}
      {playing && ['top-0 origin-top', 'bottom-0 origin-bottom'].map((edge) => (
        <span key={edge} className={`absolute inset-x-0 h-[clamp(1.5rem,9vh,6rem)] bg-black [animation:egg-bars_1s_var(--ease-enter)] ${edge}`} aria-hidden="true" />
      ))}
      <div className="absolute inset-x-0 top-0 flex justify-end gap-2 p-4 pt-[calc(1rem+env(safe-area-inset-top))]"><SoundToggle /><CloseButton onClose={() => setOpen(false)} /></div>
      {!playing && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-5 text-center px-[7vw]">
          <p className="text-(--mute) text-[1.125rem]">{t('egg.trailer.nowShowing')}{genre && `: ${genre}`}</p>
          <p className="[font:750_clamp(2rem,5.5vw,4rem)/1.08_var(--sans)] tracking-[-0.015em] text-balance wrap-anywhere"><bdi>{title}</bdi></p>
          <Button variant="default" className="min-h-12 px-6 mt-2 text-[1.0625rem]" autoFocus onClick={() => film.play()}>{t('egg.trailer.roll')}</Button>
        </div>
      )}
      {closing && (
        <div className="absolute inset-x-0 bottom-[clamp(2.25rem,11vh,7rem)] flex justify-center gap-2 [animation:dt-fade_0.6s_ease-out]">
          <Button onClick={() => film.play()}>{t('egg.trailer.again')}</Button>
          <Button onClick={() => setOpen(false)}>{t('egg.close')}</Button>
        </div>
      )}
    </StageShell>
  )
}
