import { useMemo, type FC } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { decodeText } from '@/lib/attachments'
import { useBuffer } from '@/lib/use-buffer'
import type { PreviewProps } from './preview-body'

const MarkdownPreview: FC<PreviewProps> = ({ blob }) => {
  const buffer = useBuffer(blob)
  const content = useMemo(() => decodeText(buffer), [buffer])
  return (
    <div className="absolute inset-0 overflow-auto bg-(--panel)">
      <article dir="auto" className="mx-auto max-w-[40rem] px-5 py-6 wrap-anywhere [&_a]:underline [&_h1]:mb-3 [&_h1]:text-[1.5rem]
        [&_h1]:font-[650] [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-[1.25rem] [&_h2]:font-[650] [&_h3]:mt-4 [&_h3]:font-[650]
        [&_p]:my-2.5 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5 [&_code]:font-mono [&_code]:text-[0.875em]
        [&_pre]:overflow-auto [&_pre]:rounded-(--r) [&_pre]:bg-(--soft) [&_pre]:p-3 [&_table]:my-3 [&_table]:border-collapse
        [&_td]:border [&_td]:px-2.5 [&_td]:py-1 [&_th]:border [&_th]:px-2.5 [&_th]:py-1 [&_blockquote]:border-s-2
        [&_blockquote]:ps-3 [&_blockquote]:text-(--mute)">
        {/* Images would be fetched from wherever the file says. */}
        <Markdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}
          components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{content}</Markdown>
      </article>
    </div>
  )
}

export default MarkdownPreview
