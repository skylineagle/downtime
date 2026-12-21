import { Dialog } from 'radix-ui'
import type { FC } from 'react'
import { PreviewBody } from '@/components/previews/preview-body'
import { Button } from '@/components/ui/button'
import { iconButton } from '@/components/ui/control-styles'
import { useAttachmentBlob } from '@/lib/attachment-queries'
import { formatSize, type AttachmentFile } from '@/lib/attachments'
import { saveBlob } from '@/lib/save-blob'
import { useI18n } from '@/lib/i18n'
import { FileIcon } from './file-icon'

export type PreviewContentProps = {
  file: AttachmentFile
  position: number
  total: number
  onStep: (by: number) => void
}

export const PreviewContent: FC<PreviewContentProps> = ({ file, position, total, onStep }) => {
  const { t } = useI18n()
  const { blob, failed } = useAttachmentBlob(file)
  const uploader = file.saved?.expand?.uploader?.name
  return (
    <>
      <header className="flex items-center gap-3 border-b border-(--line) px-4 py-3">
        <FileIcon name={file.name} />
        <div className="min-w-0 flex-1">
          <Dialog.Title className="truncate font-[600]" dir="auto">{file.name}</Dialog.Title>
          <small className="block truncate">{formatSize(file.size)}{uploader && ` · ${t('attach.addedBy', { name: uploader })}`}</small>
        </div>
        <Button variant="default" disabled={!blob} onClick={() => blob && saveBlob(blob, file.name)}>{t('attach.download')}</Button>
        <Dialog.Close className={iconButton} aria-label={t('attach.close')}>×</Dialog.Close>
      </header>
      <div className="relative min-h-0 flex-1 bg-(--soft)">
        <PreviewBody key={file.key} name={file.name} blob={blob} failed={failed} />
      </div>
      {total > 1 && (
        <footer className="flex items-center justify-center gap-3 border-t border-(--line) p-2">
          <button type="button" className={iconButton} aria-label={t('attach.previous')} onClick={() => onStep(-1)}>
            <span className="[[dir=rtl]_&]:[transform:scaleX(-1)]">‹</span>
          </button>
          <small className="tabular-nums" dir="ltr">{position} / {total}</small>
          <button type="button" className={iconButton} aria-label={t('attach.next')} onClick={() => onStep(1)}>
            <span className="[[dir=rtl]_&]:[transform:scaleX(-1)]">›</span>
          </button>
        </footer>
      )}
    </>
  )
}
