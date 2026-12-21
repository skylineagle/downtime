import { useFormat, useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'

export function useScoreText() {
  const { lang } = useI18n()
  const format = useFormat()
  return (game: GameId, score: number) => {
    if (game === 'uptime') return format.duration(score) || format.duration(1)
    if (game === 'nines') return `${score}U`
    return score.toLocaleString(lang)
  }
}
