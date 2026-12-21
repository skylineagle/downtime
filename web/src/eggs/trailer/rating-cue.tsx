import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'

export const RatingCue: FC = () => {
  const { t } = useI18n()
  return (
    <div className="absolute inset-0 grid place-items-center p-6 bg-[#7d2f16] [animation:dt-fade_0.4s_ease-out]">
      <div className="grid gap-[clamp(1.25rem,4vh,2.5rem)] justify-items-center text-center text-[#fbeee6] max-w-[46rem]">
        <p className="text-[clamp(1.0625rem,2.3vw,1.625rem)] leading-[1.45] font-[600] text-balance">{t('egg.trailer.preview')}</p>
        <div className="grid grid-cols-[auto_1fr] items-stretch border-2 border-[#fbeee6] text-start">
          <b className="grid place-items-center px-[clamp(1rem,3vw,2rem)] text-[clamp(3rem,9vw,5.5rem)] leading-[1.1] font-[800] [border-inline-end:2px_solid_#fbeee6]">R</b>
          <span className="grid content-center gap-1 px-[clamp(1rem,3vw,1.75rem)] py-3">
            <b className="text-[clamp(1.0625rem,2.4vw,1.625rem)] leading-[1.2]">{t('egg.trailer.ratingTitle')}</b>
            <span className="text-[clamp(0.875rem,1.7vw,1.125rem)]">{t('egg.trailer.ratingWhy')}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
