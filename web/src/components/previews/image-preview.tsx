import type { FC } from 'react'
import { BlobImage } from '@/components/attachments/blob-image'
import type { PreviewProps } from './preview-body'

const ImagePreview: FC<PreviewProps> = ({ blob, name }) => (
  <div className="absolute inset-0 grid place-items-center overflow-auto p-4">
    <BlobImage blob={blob} name={name} className="max-h-full min-h-0 max-w-full object-contain" />
  </div>
)

export default ImagePreview
