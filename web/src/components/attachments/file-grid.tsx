import type { FC, ReactNode } from 'react'

export type FileGridProps = { children: ReactNode }

export const FileGrid: FC<FileGridProps> = ({ children }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">{children}</ul>
)
