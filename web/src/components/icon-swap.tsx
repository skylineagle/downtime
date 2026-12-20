import { AnimatePresence, motion } from 'motion/react'
import type { FC } from 'react'
import { Icon, type IconName } from '@/components/icons'
import { easeEnter } from '@/lib/motion'

export interface IconSwapProps {
  name: IconName
}

const away = { opacity: 0, scale: 0.5, filter: 'blur(2px)' }

export const IconSwap: FC<IconSwapProps> = ({ name }) => (
  <span className="relative inline-grid flex-none">
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span key={name} className="grid" initial={away} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        exit={{ ...away, transition: { duration: 0.14, ease: easeEnter } }} transition={{ duration: 0.24, ease: easeEnter }}>
        <Icon name={name} />
      </motion.span>
    </AnimatePresence>
  </span>
)
