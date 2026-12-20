import { motion, useIsPresent, useReducedMotion } from 'motion/react'
import type { FC, ReactNode } from 'react'
import { easeEnter } from '@/lib/motion'

export interface CollapseProps {
  className?: string
  children: ReactNode
}

export const Collapse: FC<CollapseProps> = ({ className, children }) => {
  const present = useIsPresent()
  const closed = { height: useReducedMotion() ? 'auto' : 0, opacity: 0 }
  return (
    <motion.div inert={!present} aria-hidden={!present || undefined} className={className} style={{ overflow: 'clip', overflowClipMargin: '0.25rem' }}
      initial={closed} animate={{ height: 'auto', opacity: 1 }} exit={{ ...closed, transition: { duration: 0.16, ease: easeEnter } }}
      transition={{ duration: 0.24, ease: easeEnter }}>
      {children}
    </motion.div>
  )
}
