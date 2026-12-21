import { useState, type FC } from 'react'
import { LoadError } from '@/components/bits'
import { useAttachments } from '@/lib/attachment-queries'
import { savedFile } from '@/lib/attachments'
import { useI18n } from '@/lib/i18n'
import { AttachmentPreview } from './attachment-preview'
import { FileGrid } from './file-grid'
import { FileTile } from './file-tile'

export type AttachmentListProps = { downtimeId: string }

export const AttachmentList: FC<AttachmentListProps> = ({ downtimeId }) => {
  const { t } = useI18n()
  const query = useAttachments(downtimeId)
  const [openId, setOpenId] = useState<string | null>(null)
  const files = (query.data ?? []).map(savedFile)
  const open = files.findIndex((file) => file.key === openId)
  if (!files.length) return <LoadError q={query} />
  return (
    <section className="d-files" aria-labelledby="files-title">
      <h2 id="files-title" className="[font:600_0.9375rem/1.4_var(--sans)] mb-3">
        {t('attach.title')} <span className="ms-1 font-[500] tabular-nums text-(--mute)">{files.length}</span>
      </h2>
      <LoadError q={query} />
      <FileGrid>{files.map((file) => <FileTile key={file.key} file={file} onOpen={() => setOpenId(file.key)} />)}</FileGrid>
      <AttachmentPreview files={files} index={open} onSelect={(index) => setOpenId(files[index]?.key ?? null)} />
    </section>
  )
}
