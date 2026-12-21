import { lazy, Suspense, type FC } from 'react'
import { fileKind, type FileKind } from '@/lib/attachments'
import { useI18n } from '@/lib/i18n'
import { PreviewBoundary } from './preview-boundary'
import { PreviewNote } from './preview-note'
import { PreviewSpinner } from './preview-spinner'

export type PreviewProps = { blob: Blob; name: string }

const PREVIEWS: Record<Exclude<FileKind, 'download'>, FC<PreviewProps>> = {
  image: lazy(() => import('./image-preview')),
  pdf: lazy(() => import('./pdf-preview')),
  word: lazy(() => import('./word-preview')),
  slides: lazy(() => import('./slides-preview')),
  sheet: lazy(() => import('./sheet-preview')),
  markdown: lazy(() => import('./markdown-preview')),
  text: lazy(() => import('./text-preview')),
}

export type PreviewBodyProps = { name: string; blob?: Blob; failed: boolean }

export const PreviewBody: FC<PreviewBodyProps> = ({ name, blob, failed }) => {
  const { t } = useI18n()
  const kind = fileKind(name) ?? 'download'
  if (failed) return <PreviewNote>{t('attach.failed')}</PreviewNote>
  if (kind === 'download') return <PreviewNote>{t('attach.noPreview')}</PreviewNote>
  if (!blob) return <PreviewSpinner />
  const Preview = PREVIEWS[kind]
  return (
    <PreviewBoundary fallback={<PreviewNote>{t('attach.failed')}</PreviewNote>}>
      <Suspense fallback={<PreviewSpinner />}><Preview blob={blob} name={name} /></Suspense>
    </PreviewBoundary>
  )
}
