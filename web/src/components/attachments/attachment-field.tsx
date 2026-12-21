import { useRef, useState, type DragEvent, type FC } from 'react'
import { FieldError } from '@/components/ui/field-error'
import { fieldGroup } from '@/components/ui/control-styles'
import { ACCEPTED_FILES, fileKind, type AttachmentFile } from '@/lib/attachments'
import { useI18n } from '@/lib/i18n'
import { AddFilesButton } from './add-files-button'
import { FileGrid } from './file-grid'
import { FileTile } from './file-tile'

export type AttachmentFieldProps = {
  files: AttachmentFile[]
  onAdd: (files: File[]) => void
  onRemove: (file: AttachmentFile) => void
}

export const AttachmentField: FC<AttachmentFieldProps> = ({ files, onAdd, onRemove }) => {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [rejected, setRejected] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const take = (picked: File[]) => {
    setRejected(picked.filter((file) => !fileKind(file.name)).map((file) => file.name))
    onAdd(picked.filter((file) => fileKind(file.name)))
  }
  const browse = () => input.current?.click()
  const drag = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setOver(true)
  }
  return (
    <div className={`${fieldGroup} mb-0! ${files.length ? '' : 'flex-row! flex-wrap items-center gap-x-3!'}`} onDragOver={drag} onDragLeave={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
    }} onDrop={(event) => {
      event.preventDefault()
      setOver(false)
      take([...event.dataTransfer.files])
    }}>
      <span id="attachments-label">{t('attach.title')} <small>{t('common.optional')}</small></span>
      {files.length ? (
        <div role="group" aria-labelledby="attachments-label">
          <FileGrid>
            {files.map((file) => <FileTile key={file.key} file={file} onRemove={() => onRemove(file)} />)}
            <li className="grid">
              <AddFilesButton over={over} onClick={browse} className="content-center rounded-(--rl) py-3" />
            </li>
          </FileGrid>
        </div>
      ) : <AddFilesButton over={over} onClick={browse} className="rounded-(--pill) py-1" />}
      <input ref={input} type="file" multiple hidden accept={ACCEPTED_FILES} data-testid="attachment-input" onChange={(event) => {
        take([...(event.target.files ?? [])])
        event.target.value = ''
      }} />
      {rejected.length > 0 && <FieldError>{t('attach.rejected', { names: rejected.join(', ') })}</FieldError>}
    </div>
  )
}
