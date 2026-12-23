import type { FC } from 'react'
import { LoadError, Skel } from '@/components/bits'
import { pageHeading } from '@/components/ui/control-styles'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import type { Lang } from '@/lib/pb'
import { EGGS, type EggId } from '../catalog'
import { throwConfetti } from '../confetti/confetti'
import { useFinds } from '../egg-queries'
import '../eggs.css'
import { callIntern } from '../intern/call-intern'
import { INTERN_WORDS } from '../intern/words'
import { openEgg } from '../stage/stage-store'
import { EggTile } from './egg-tile'
import { HiddenTile } from './hidden-tile'
import { Scoreboard } from './scoreboard'

function replay(egg: EggId, lang: Lang) {
  if (egg !== 'confetti' && egg !== 'intern') return openEgg(egg)
  const logo = document.querySelector('.shell-logo svg')
  if (!logo) return
  if (egg === 'intern') callIntern(logo, INTERN_WORDS[lang])
  else throwConfetti(logo)
}

export const BreakRoom: FC = () => {
  const { t, lang } = useI18n()
  const me = useUser()?.id
  const finds = useFinds()
  const { data = [], isPending } = finds
  const found = new Set(data.filter((find) => find.user === me).map((find) => find.egg))
  const findersOf = (egg: EggId) => data.filter((find) => find.egg === egg).length

  return (
    <div className="page home-two break-room">
      <header className={pageHeading}>
        <h1>{t('egg.breakRoom')}</h1>
        <p className="muted text-(--mute)">{found.size === EGGS.length ? t('egg.allFound') : t('egg.progress', { n: found.size, total: EGGS.length })}</p>
      </header>
      <LoadError q={finds} />
      <div className="grid grid-cols-1 gap-12 [@media(min-width:61.25em)]:grid-cols-[minmax(0,1fr)_clamp(20rem,30%,26rem)] [@media(min-width:61.25em)]:gap-14">
        <ul className="grid content-start gap-x-6 gap-y-8 grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))]">
          {isPending
            ? EGGS.map((egg) => <li key={egg}><Skel h={190} /></li>)
            : EGGS.map((egg, index) => (
              <li key={egg}>
                {found.has(egg)
                  ? <EggTile egg={egg} finders={findersOf(egg)} onOpen={() => replay(egg, lang)} />
                  : <HiddenTile egg={egg} finders={findersOf(egg)} order={index} />}
              </li>
            ))}
        </ul>
        <Scoreboard />
      </div>
    </div>
  )
}

export default BreakRoom
