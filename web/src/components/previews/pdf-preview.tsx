import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { useCallback, type FC } from 'react'
import { useRendered } from '@/lib/use-rendered'
import type { PreviewProps } from './preview-body'
import { RenderedPreview } from './rendered-preview'

GlobalWorkerOptions.workerSrc = workerUrl

// Every page is a canvas held in memory; past this the file is for downloading.
const PAGES = 50

const PdfPreview: FC<PreviewProps> = ({ blob }) => {
  const rendered = useRendered(useCallback(async (element: HTMLDivElement, signal: AbortSignal) => {
    const task = getDocument({ data: await blob.arrayBuffer() })
    const pdf = await task.promise
    const width = Math.min(element.clientWidth, 800)
    const draw = async (from: number, to: number) => {
      for (let number = from; number <= to && !signal.aborted; number++) {
        const page = await pdf.getPage(number)
        const scale = width / page.getViewport({ scale: 1 }).width
        const viewport = page.getViewport({ scale: scale * window.devicePixelRatio })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        canvas.style.width = `${width}px`
        canvas.className = 'mx-auto mb-4 bg-white'
        element.append(canvas)
        await page.render({ canvas, viewport }).promise
      }
    }
    await draw(1, 1)
    draw(2, Math.min(pdf.numPages, PAGES)).catch((error: unknown) => {
      if (!signal.aborted) console.error(error)
    })
    return () => void task.destroy()
  }, [blob]))
  return <RenderedPreview {...rendered} className="p-4" />
}

export default PdfPreview
