import { renderAsync } from 'docx-preview'
import { useCallback, type FC } from 'react'
import { useRendered } from '@/lib/use-rendered'
import type { PreviewProps } from './preview-body'
import { RenderedPreview } from './rendered-preview'

/** The library copies link targets from the document as they are, scripts included. */
function neutralizeLinks(element: HTMLElement) {
  for (const link of element.querySelectorAll('a[href]')) {
    if (!/^(https?:|mailto:|#)/i.test(link.getAttribute('href') ?? '')) link.removeAttribute('href')
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  }
}

const WordPreview: FC<PreviewProps> = ({ blob }) => {
  const rendered = useRendered(useCallback(async (element: HTMLDivElement) => {
    // Nothing is clickable or focusable until the links are safe.
    element.style.visibility = 'hidden'
    await renderAsync(blob, element, undefined, { renderAltChunks: false, ignoreWidth: window.innerWidth < 700, useBase64URL: true })
    neutralizeLinks(element)
    element.style.visibility = ''
  }, [blob]))
  return <RenderedPreview {...rendered} className="[&_.docx-wrapper]:bg-transparent! [&_.docx]:text-[#000] max-[43.75em]:[&_.docx-wrapper]:p-2! max-[43.75em]:[&_section.docx]:p-5!" />
}

export default WordPreview
