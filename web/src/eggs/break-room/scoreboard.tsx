import { useState, type FC } from 'react'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useI18n } from '@/lib/i18n'
import { GAMES, type GameId } from '../catalog'
import { Standings } from '../stage/standings'
import type { BoardKind } from '../stage/use-board'
import { FeatList } from './feat-list'

const SHOWN = 10
const KINDS: readonly BoardKind[] = ['best', 'today']

export const Scoreboard: FC = () => {
  const { t } = useI18n()
  const [game, setGame] = useState<GameId>('uptime')
  const [kind, setKind] = useState<BoardKind>('best')
  return (
    <section aria-labelledby="scoreboard-h">
      <h2 id="scoreboard-h" className="[font:var(--h2)]">{t('egg.scoreboard')}</h2>
      <div className="tabs relative flex gap-5 [border-bottom:1px_solid_var(--line)] overflow-x-auto [scrollbar-width:none] mt-2 mb-2" role="tablist" aria-label={t('egg.scoreboard')}>
        {GAMES.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={game === id} onClick={({ currentTarget }) => {
              setGame(id)
              currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
            }}
            className="py-2.5 mb-[-1px] whitespace-nowrap text-[0.9375rem] text-(--mute) hover:text-(--ink) [transition:color_0.15s] [border-bottom:2px_solid_transparent] aria-selected:text-(--ink) aria-selected:font-[500]">
            {t(`egg.${id}.name`)}
          </button>
        ))}
        <SlidingIndicator active={game} className="[border-bottom:2px_solid_var(--ink)]" />
      </div>
      <div className="flex gap-4 mt-3 mb-2" role="group" aria-label={t('egg.period')}>
        {KINDS.map((option) => (
          <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)}
            className="py-1 text-[0.9375rem] text-(--mute) hover:text-(--ink) aria-pressed:text-(--ink) aria-pressed:font-[650]">{t(`egg.period.${option}`)}</button>
        ))}
      </div>
      <div key={`${game}-${kind}`} className="-mx-2.5 [animation:dt-fade_0.18s_ease-out]"><Standings game={game} limit={SHOWN} kind={kind} /></div>
      <FeatList game={game} />
    </section>
  )
}
