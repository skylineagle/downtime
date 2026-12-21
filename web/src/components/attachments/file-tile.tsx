import type { FC } from 'react'
import { iconButton } from '@/components/ui/control-styles'
import { extensionOf, formatSize, type AttachmentFile } from '@/lib/attachments'
import { useI18n } from '@/lib/i18n'
import { FileCover } from './file-cover'

export type FileTileProps = { file: AttachmentFile; onOpen?: () => void; onRemove?: () => void }

export const FileTile: FC<FileTileProps> = ({ file, onOpen, onRemove }) => {
  const { t } = useI18n()
  const content = (
    <>
      <FileCover file={file} />
      <span className="block px-2.5 py-1.5 text-start">
        <span className="block truncate text-[0.9375rem] font-[600]" dir="auto">{file.name}</span>
        <small className="block uppercase" dir="ltr">{extensionOf(file.name)} · {formatSize(file.size)}</small>
      </span>
    </>
  )
  return (
    <li className="relative min-w-0 overflow-hidden rounded-(--rl) border border-(--line) bg-(--panel)
      [transition:border-color_0.15s,transform_0.12s_var(--ease-enter)] has-[>button.open:hover]:border-(--line2)
      has-[>button.open:active]:[transform:scale(0.98)]" title={file.name}>
      {onOpen ? <button type="button" className="open block w-full" onClick={onOpen}>{content}</button> : content}
      {onRemove && (
        <button type="button" className={`${iconButton} absolute end-1.5 top-1.5 border border-(--line) bg-(--panel)`}
          aria-label={`${t('common.remove')} ${file.name}`} onClick={onRemove}>×</button>
      )}
    </li>
  )
}
