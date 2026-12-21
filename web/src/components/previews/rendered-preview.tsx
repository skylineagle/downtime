import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import type { useRendered } from '@/lib/use-rendered'
import { PreviewNote } from './preview-note'
import { PreviewSpinner } from './preview-spinner'

export type RenderedPreviewProps = ReturnType<typeof useRendered> & { className?: string }

export const RenderedPreview: FC<RenderedPreviewProps> = ({ ref, state, className }) => {
  const { t } = useI18n()
  return (
    <>
      <div className={`absolute inset-0 overflow-auto ${className ?? ''}`}><div ref={ref} dir="ltr" /></div>
      {state === 'loading' && <PreviewSpinner />}
      {state === 'failed' && <PreviewNote>{t('attach.failed')}</PreviewNote>}
    </>
  )
}
