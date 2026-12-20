import { AnimatePresence, motion } from 'motion/react'
import type { FC, ReactNode } from 'react'
import { easeEnter } from '@/lib/motion'

export interface ChipListProps {
  trailing?: ReactNode
  children: ReactNode
}

export const ChipList: FC<ChipListProps> = ({ trailing, children }) => (
  <ul className="chips relative flex flex-wrap gap-1.5 items-center">
    <AnimatePresence initial={false} mode="popLayout">{children}</AnimatePresence>
    {trailing && <motion.li layout="position" transition={{ duration: 0.22, ease: easeEnter }}>{trailing}</motion.li>}
  </ul>
)
