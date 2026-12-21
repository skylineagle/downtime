import { PptxViewer, RECOMMENDED_ZIP_LIMITS } from '@aiden0z/pptx-renderer'
import { useCallback, type FC } from 'react'
import { useRendered } from '@/lib/use-rendered'
import type { PreviewProps } from './preview-body'
import { RenderedPreview } from './rendered-preview'

const SlidesPreview: FC<PreviewProps> = ({ blob }) => {
  const rendered = useRendered(useCallback(async (element: HTMLDivElement, signal: AbortSignal) => {
    const viewer = await PptxViewer.open(await blob.arrayBuffer(), element, { zipLimits: RECOMMENDED_ZIP_LIMITS, pdfjs: false, signal })
    return () => viewer.destroy()
  }, [blob]))
  return <RenderedPreview {...rendered} className="p-4" />
}

export default SlidesPreview
