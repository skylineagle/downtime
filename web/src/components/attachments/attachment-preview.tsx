import { Dialog } from 'radix-ui'
import type { FC } from 'react'
import { PreviewContent } from './preview-content'
import type { AttachmentFile } from '@/lib/attachments'

export type AttachmentPreviewProps = {
  files: AttachmentFile[]
  index: number
  onSelect: (index: number) => void
}

export const AttachmentPreview: FC<AttachmentPreviewProps> = ({ files, index, onSelect }) => {
  const file = files[index]
  const step = (by: number) => onSelect((index + by + files.length) % files.length)
  return (
    <Dialog.Root open={!!file} onOpenChange={(open) => !open && onSelect(-1)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[40] [background:rgba(10,10,8,0.6)] [animation:dt-fade_0.2s_ease-out]
          data-[state=closed]:[animation:dt-fade-out_var(--t-out)_ease-out_forwards]" />
        <Dialog.Content aria-describedby={undefined} onKeyDown={(event) => {
          const forward = document.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
          const back = document.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
          if (event.key === forward) step(1)
          if (event.key === back) step(-1)
        }} className="fixed inset-x-0 bottom-0 z-[41] m-auto flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-[1rem]
          bg-(--panel) text-(--ink) outline-none [animation:dt-up_var(--t-sheet)_var(--ease-drawer)]
          data-[state=closed]:[animation:dt-down_0.2s_var(--ease-drawer)_forwards]
          [@media(min-width:43.75em)]:top-0 [@media(min-width:43.75em)]:h-[min(46rem,90dvh)]
          [@media(min-width:43.75em)]:w-[min(60rem,calc(100%-2.5rem))] [@media(min-width:43.75em)]:rounded-[0.75rem]
          [@media(min-width:43.75em)]:[animation:dt-pop_0.2s_var(--ease-enter)]
          [@media(min-width:43.75em)]:data-[state=closed]:[animation:dt-pop-out_var(--t-out)_var(--ease-enter)_forwards]">
          {file && <PreviewContent file={file} position={index + 1} total={files.length} onStep={step} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
