import { useCallback, type FC } from 'react'
import { useI18n } from '@/lib/i18n'
import type { EggId } from '../catalog'
import { PREVIEWS } from './preview-scenes'
import { runPreview } from './run-preview'

export interface EggTileProps {
  egg: EggId
  finders: number
  onOpen: () => void
}

export const EggTile: FC<EggTileProps> = ({ egg, finders, onOpen }) => {
  const { t, tn, lang } = useI18n()
  const attach = useCallback((canvas: HTMLCanvasElement | null) => (canvas ? runPreview(canvas, PREVIEWS[egg], lang) : undefined), [egg, lang])
  return (
    <button type="button" onClick={onOpen} data-tile={egg}
      className="group grid w-full text-start gap-3 active:[transform:scale(0.985)] [transition:transform_0.16s_var(--ease-enter)]">
      <span className="block aspect-[16/10] w-full overflow-hidden rounded-(--rl) border border-(--line2) group-hover:border-(--mute) [transition:border-color_0.15s]">
        <canvas ref={attach} className="block w-full h-full" aria-hidden="true" />
      </span>
      <span className="grid gap-0.5">
        <b className="font-[600] text-[1.0625rem] leading-[1.3]">{t(`egg.${egg}.name`)}</b>
        <span className="text-(--mute) text-[0.875rem]">{tn('egg.finders', finders)}</span>
      </span>
    </button>
  )
}
