import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import type { EggId } from '../catalog'

export interface HiddenTileProps {
  egg: EggId
  finders: number
  order: number
}

export const HiddenTile: FC<HiddenTileProps> = ({ egg, finders, order }) => {
  const { t, tn } = useI18n()
  return (
    <div className="grid gap-3" data-hidden-tile={egg}>
      <div className="aspect-[16/10] grid place-items-center rounded-(--rl) bg-[#0c0c0e]" aria-hidden="true">
        <span className="flex gap-2 [animation:egg-blink_4.6s_ease-in-out_infinite]" style={{ animationDelay: `${order * -1.3}s` }}>
          <i className="w-2 h-5.5 rounded-[3px] bg-[#ecebe7]" /><i className="w-2 h-5.5 rounded-[3px] bg-[#e58a63]" />
        </span>
      </div>
      <div className="grid gap-0.5">
        <p className="text-pretty leading-[1.4]">{t(`egg.${egg}.hint`)}</p>
        <p className="text-(--mute) text-[0.875rem]">{finders ? tn('egg.finders', finders) : t('egg.finders_none')}</p>
      </div>
    </div>
  )
}
