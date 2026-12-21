import type { FC } from 'react'
import { Icon } from '@/components/icons'
import { useI18n } from '@/lib/i18n'
import { openEgg } from '../stage/stage-store'

export const AllClear: FC = () => {
  const { t } = useI18n()
  return (
    <button type="button" onClick={() => openEgg('uptime')}
      className="group inline-flex items-center gap-2 border-0 bg-transparent p-0 font-[inherit] text-inherit cursor-default text-start">
      <span className="inline-flex [transition:transform_0.32s_var(--ease-enter)] [@media(hover:hover)]:group-hover:-translate-y-1 group-active:translate-y-0">
        <Icon name="approve" />
      </span>
      {t('x.allClear')}
    </button>
  )
}
