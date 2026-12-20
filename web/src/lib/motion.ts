export const easeEnter = [0.23, 1, 0.32, 1] as const

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
