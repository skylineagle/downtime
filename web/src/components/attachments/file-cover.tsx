import type { FC } from 'react'
import { fileKind, type AttachmentFile } from '@/lib/attachments'
import { FileIcon } from './file-icon'
import { ImageCover } from './image-cover'

export type FileCoverProps = { file: AttachmentFile }

export const FileCover: FC<FileCoverProps> = ({ file }) => (
  <span className="grid h-21 place-items-center overflow-hidden bg-(--soft)">
    {fileKind(file.name) === 'image' ? <ImageCover file={file} /> : <FileIcon name={file.name} />}
  </span>
)
