import { Eye, Flag, Send, Sparkle } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

export type Milestone = 'plan' | 'review' | 'handoff'

export function MilestoneStamp({ kind, animate = true }: { kind: Milestone; animate?: boolean }) {
  const Icon = { plan: Send, review: Eye, handoff: Flag }[kind]
  const reduced = useReducedMotion()
  const play = animate && !reduced
  return (
    <motion.span
      aria-hidden="true"
      className="relative inline-grid size-12 shrink-0 place-items-center rounded-full border-2 border-dashed border-current bg-pink-50 text-pink-800 dark:bg-pink-950 dark:text-pink-300"
      initial={play ? { scale: 0.62, rotate: -28 } : false}
      animate={{ scale: 1, rotate: -8 }}
      transition={{ type: 'spring', stiffness: 340, damping: 15 }}
    >
      <Icon className="size-5" />
      {play && [-1, 1].map(side => (
        <motion.span key={side} className="absolute" initial={{ opacity: 0 }}
          animate={{ x: side * 29, y: -21, opacity: [0, 1, 0] }} transition={{ duration: 0.7 }}>
          <Sparkle className="size-3 fill-current" />
        </motion.span>
      ))}
    </motion.span>
  )
}
