import type { FC } from 'react'
import { extensionOf, fileKind, type FileKind } from '@/lib/attachments'

const COLORS: Partial<Record<FileKind, string>> = {
  image: 'text-[#8b4fc4]', pdf: 'text-(--danger)', word: 'text-[#2b6cd4]', slides: 'text-[#c4541c]', sheet: 'text-[#1f8a50]',
}

export type FileIconProps = { name: string }

export const FileIcon: FC<FileIconProps> = ({ name }) => (
  <span aria-hidden="true" className={`grid h-9 w-7.5 flex-none place-items-end justify-center rounded-[0.3125rem] border
    border-(--line2) bg-(--panel) pb-1 text-[0.5625rem] font-[800] uppercase ${COLORS[fileKind(name) ?? 'text'] ?? 'text-(--mute)'}`}>
    {extensionOf(name).slice(0, 4)}
  </span>
)
