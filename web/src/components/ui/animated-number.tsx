import { AnimatePresence, motion, type Variants } from 'motion/react'
import type { FC } from 'react'
import { useChangeDirection, type ChangeDirection } from '@/hooks/use-change-direction'
import { easeEnter } from '@/lib/motion'

export interface AnimatedNumberProps {
  value: number
  text?: string
}

const digits: Variants = {
  enter: (direction: ChangeDirection) => ({ y: `${direction * 0.5}em`, opacity: 0, filter: 'blur(2px)' }),
  rest: { y: 0, opacity: 1, filter: 'blur(0px)' },
  leave: (direction: ChangeDirection) => ({ y: `${direction * -0.5}em`, opacity: 0, filter: 'blur(2px)', transition: { duration: 0.14, ease: easeEnter } }),
}

export const AnimatedNumber: FC<AnimatedNumberProps> = ({ value, text = String(value) }) => {
  const direction = useChangeDirection(value)
  return (
    <span className="num relative inline-block">
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <motion.span key={value} className="inline-block" custom={direction} variants={digits} initial="enter" animate="rest" exit="leave"
          transition={{ duration: 0.22, ease: easeEnter }}>
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
