import type { FC } from 'react'
import { useAttachmentBlob } from '@/lib/attachment-queries'
import type { FileCoverProps } from './file-cover'
import { BlobImage } from './blob-image'
import { FileIcon } from './file-icon'

export const ImageCover: FC<FileCoverProps> = ({ file }) => {
  const { blob } = useAttachmentBlob(file, '0x160')
  return blob ? <BlobImage blob={blob} name={file.name} className="h-full w-full object-cover" /> : <FileIcon name={file.name} />
}
