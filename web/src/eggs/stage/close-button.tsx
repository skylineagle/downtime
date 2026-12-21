import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { hudButton } from './hud-styles'

export interface CloseButtonProps {
  onClose: () => void
}

export const CloseButton: FC<CloseButtonProps> = ({ onClose }) => {
  const { t } = useI18n()
  return (
    <button type="button" className={hudButton} aria-label={t('egg.close')} onClick={onClose}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
    </button>
  )
}
