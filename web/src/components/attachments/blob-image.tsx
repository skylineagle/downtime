import { useCallback, type FC } from 'react'

export type BlobImageProps = { blob: Blob; name: string; className?: string }

export const BlobImage: FC<BlobImageProps> = ({ blob, name, className }) => {
  const show = useCallback((image: HTMLImageElement) => {
    // An SVG only renders when the blob says it is one.
    const url = URL.createObjectURL(/\.svg$/i.test(name) ? new Blob([blob], { type: 'image/svg+xml' }) : blob)
    image.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob, name])
  return <img ref={show} alt={name} className={className} />
}
