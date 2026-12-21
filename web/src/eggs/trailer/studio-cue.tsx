import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'

export const StudioCue: FC = () => {
  const { t } = useI18n()
  return (
    <p className="absolute inset-x-0 top-[66%] text-center text-[clamp(1.25rem,3.4vw,2.5rem)] font-[650] tracking-[0.12em] rtl:tracking-normal text-[#ecebe7]
      [animation:egg-title_1.2s_var(--ease-enter)_1.9s_backwards]">{t('egg.trailer.studio')}</p>
  )
}
