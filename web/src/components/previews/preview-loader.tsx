import type { FC } from 'react'
import { LogoMark } from '@/components/app-shell'
import { useI18n } from '@/lib/i18n'

export const PreviewLoader: FC = () => {
  const { t } = useI18n()
  return (
    <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-3.5">
      <span className="text-(--ink) [&_rect:not(:first-child)]:[animation:dt-breathe_1.2s_cubic-bezier(0.45,0,0.55,1)_infinite]
        [&_rect:not(:first-child)]:origin-center [&_rect:not(:first-child)]:[transform-box:fill-box]
        [&_rect:last-child]:[animation-delay:-0.6s]">
        <LogoMark size="4.5rem" />
      </span>
      <small>{t('attach.opening')}</small>
    </div>
  )
}
