import { useState, type FC } from 'react'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useI18n } from '@/lib/i18n'
import { GAMES, type GameId } from '../catalog'
import { Standings } from '../stage/standings'

const SHOWN = 10

export const Scoreboard: FC = () => {
  const { t } = useI18n()
  const [game, setGame] = useState<GameId>('uptime')
  return (
    <section aria-labelledby="scoreboard-h">
      <h2 id="scoreboard-h" className="[font:var(--h2)]">{t('egg.scoreboard')}</h2>
      <div className="tabs relative flex gap-5 [border-bottom:1px_solid_var(--line)] overflow-x-auto [scrollbar-width:none] mt-2 mb-2" role="tablist" aria-label={t('egg.scoreboard')}>
        {GAMES.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={game === id} onClick={() => setGame(id)}
            className="py-2.5 mb-[-1px] whitespace-nowrap text-[0.9375rem] text-(--mute) hover:text-(--ink) [transition:color_0.15s] [border-bottom:2px_solid_transparent] aria-selected:text-(--ink) aria-selected:font-[500]">
            {t(`egg.${id}.name`)}
          </button>
        ))}
        <SlidingIndicator active={game} className="[border-bottom:2px_solid_var(--ink)]" />
      </div>
      <div key={game} className="-mx-2.5 [animation:dt-fade_0.18s_ease-out]"><Standings game={game} limit={SHOWN} /></div>
    </section>
  )
}
