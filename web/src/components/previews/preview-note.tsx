import type { FC, ReactNode } from 'react'

export type PreviewNoteProps = { children: ReactNode }

export const PreviewNote: FC<PreviewNoteProps> = ({ children }) => (
  <p className="absolute inset-0 grid place-content-center p-6 text-center text-(--mute)">{children}</p>
)
