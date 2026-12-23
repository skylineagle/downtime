import type { FC } from 'react'
import { Icon } from '@/components/icons'
import { ProfilePhoto } from '@/components/profile-photo'
import { avatarStyles } from '@/components/ui/control-styles'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { featsOf, type GameId } from '../catalog'
import { useFeats } from '../egg-queries'

export interface FeatListProps {
  game: GameId
}

const SHOWN = 4

export const FeatList: FC<FeatListProps> = ({ game }) => {
  const { t, tn } = useI18n()
  const me = useUser()?.id
  const { data } = useFeats()
  if (!data) return null

  return (
    <section aria-labelledby="feats-h" className="mt-7">
      <h3 id="feats-h" className="font-[650] text-[1.0625rem]">{t('egg.feats')}</h3>
      <ul className="grid mt-1.5" data-testid="feats">
        {featsOf(game).map((feat) => {
          const earners = data.filter((row) => row.feat === feat)
          const mine = earners.some((row) => row.user === me)
          return (
            <li key={feat} data-earned={mine || undefined} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2 text-(--mute) data-earned:text-(--ink)">
              <span className="text-center text-(--ok) [&_.ico]:inline-block">{mine ? <Icon name="approve" /> : <span className="inline-block w-2.5 h-2.5 rounded-full border border-(--mute)" />}</span>
              <span className={mine ? 'font-[500]' : ''}>{t(`egg.feat.${feat}`)}</span>
              <span className="flex items-center -space-x-2 rtl:space-x-reverse" role="img" aria-label={tn('egg.earned', earners.length)} title={tn('egg.earned', earners.length)}>
                {earners.slice(0, SHOWN).map((row) => <span key={row.id} className={avatarStyles}><ProfilePhoto user={row.expand?.user ?? null} /></span>)}
                {earners.length > SHOWN && <span className="num ps-3 text-[0.875rem]">+{earners.length - SHOWN}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
