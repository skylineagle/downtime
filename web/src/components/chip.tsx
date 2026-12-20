import { motion, useIsPresent } from 'motion/react'
import type { FC, ReactNode, Ref } from 'react'
import { chipStyles } from '@/components/ui/control-styles'
import { easeEnter } from '@/lib/motion'

export interface ChipProps {
  ref?: Ref<HTMLLIElement>
  title?: string
  removeLabel: string
  onRemove: () => void
  children: ReactNode
}

const away = { opacity: 0, scale: 0.9 }

export const Chip: FC<ChipProps> = ({ ref, title, removeLabel, onRemove, children }) => {
  const leaving = !useIsPresent()
  return (
    <motion.li ref={ref} inert={leaving} aria-hidden={leaving || undefined} layout="position" className={chipStyles} title={title} initial={away} animate={{ opacity: 1, scale: 1 }}
      exit={{ ...away, transition: { duration: 0.14, ease: easeEnter } }} transition={{ duration: 0.22, ease: easeEnter }}>
      {children}
      <button type="button" className="x w-6 h-6 rounded-[50%] text-(--mute) grid place-items-center text-[1.0625rem] flex-none
        [transition:background_0.15s,color_0.15s,transform_0.12s_var(--ease-enter)] hover:bg-(--soft) hover:text-(--ink)
        active:[transform:scale(0.85)]" aria-label={removeLabel} onClick={onRemove}>×</button>
    </motion.li>
  )
}
