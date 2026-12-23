import { lazy, Suspense, type FC } from 'react'
import type { StagedEgg } from '../catalog'
import { useStore } from '../engine/store'
import { useDiscover } from '../use-discover'
import { EggBoundary } from './egg-boundary'
import { closeEgg, stage } from './stage-store'

const EGG_SCREENS = {
  uptime: lazy(() => import('../uptime/uptime')),
  blackout: lazy(() => import('../blackout/blackout')),
  freeze: lazy(() => import('../freeze/freeze')),
  nines: lazy(() => import('../nines/nines')),
  rollback: lazy(() => import('../rollback/rollback')),
  board: lazy(() => import('../board/board')),
  trailer: lazy(() => import('../trailer/trailer')),
} satisfies Record<StagedEgg, unknown>

export const EggStage: FC = () => {
  const { egg, downtime } = useStore(stage)
  const discover = useDiscover()
  if (!egg) return null

  const finish = () => {
    closeEgg()
    void discover(egg)
  }
  const Screen = EGG_SCREENS[egg]
  return (
    <EggBoundary onFail={closeEgg}>
      <Suspense fallback={null}><Screen downtime={downtime} onClosed={finish} /></Suspense>
    </EggBoundary>
  )
}
