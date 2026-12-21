import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { setMuted, soundPreference } from '../engine/soundboard'
import { useStore } from '../engine/store'
import { hudButton } from './hud-styles'

export const SoundToggle: FC = () => {
  const { t } = useI18n()
  const { muted } = useStore(soundPreference)
  return (
    <button type="button" className={hudButton} aria-pressed={!muted} aria-label={t('egg.sound')}
      onClick={({ currentTarget }) => { setMuted(!muted); currentTarget.blur() }}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
        <path d={muted ? 'm16 9.5 5 5m0-5-5 5' : 'M15.5 9a4.2 4.2 0 0 1 0 6m2.7-8.7a8 8 0 0 1 0 11.4'} />
      </svg>
    </button>
  )
}
