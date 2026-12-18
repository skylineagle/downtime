import type { ReactNode } from 'react'

/** One set of line icons (24px grid, drawn in the current colour). Always next to, or labelled with, words. */
const PATHS = {
  // actions
  approve: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  decline: <path d="m7 7 10 10M17 7 7 17" />,
  go: <path d="M8 5.5v13l10.5-6.5z" />,
  reschedule: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M10 15h5m-2-2 2 2-2 2" /></>,
  remind: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" />,
  swap: <path d="M4 8.5h14m-3.5-3.5L18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" />,
  cancel: <><circle cx="12" cy="12" r="8" /><path d="m6.5 6.5 11 11" /></>,
  edit: <path d="m4.5 19.5 1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5" />,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 5.5v-1h-11v11h1" /></>,
  send: <path d="M20 4 10.5 13.5M20 4l-6 16-3.5-6.5L4 10z" />,
  // facts
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  rollback: <path d="M4.5 9.5H15a4.5 4.5 0 0 1 0 9H9M8 5.5l-4 4 4 4" />,
  person: <><circle cx="12" cy="8" r="3.5" /><path d="M5 19.5c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5" /></>,
  group: <><circle cx="9" cy="8.5" r="3" /><path d="M3.5 18.500c.5-3 2.6-4.5 5.5-4.500s5 1.5 5.5 4.500M15.5 5.800a3 3 0 0 1 0 5.400M17 14.300c2 .5 3.2 1.9 3.5 4.2" /></>,
  tag: <><path d="M4 4.500h7l9 9-6.5 6.5-9-9z" /><circle cx="8" cy="8.5" r=".8" /></>,
  purpose: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" /></>,
  impact: <path d="M3.5 12.500h4l2.5-7 4 13 2.5-6h4" />,
  systems: <><rect x="4" y="4.5" width="16" height="6.5" rx="1.8" /><rect x="4" y="13" width="16" height="6.5" rx="1.8" /><path d="M7.5 7.800h.01M7.5 16.300h.01" /></>,
  mail: <path d="M5.5 5.500h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM3.5 8l8.5 5.800L20.5 8" />,
  mailOff: <path d="M9 5.500h9.500a2 2 0 0 1 2 2v9M17 18.500H5.500a2 2 0 0 1-2-2v-9c0-.6.3-1.1.7-1.500M20.5 8l-6 4.100M3.5 8l8.5 5.800M3 3l18 18" />,
  app: <><rect x="3.5" y="5" width="17" height="11.5" rx="2" /><path d="M9 20h6" /></>,
  comment: <path d="M6 5h12a2 2 0 0 1 2 2v7.500a2 2 0 0 1-2 2h-6.500L7 20v-3.500H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />,
  warn: <path d="M12 4.5 3.5 19h17zM12 10v4M12 16.500h.01" />,
  undo: <path d="M8.5 5 4.5 9l4 4M4.5 9h9a5.5 5.5 0 0 1 0 11H9" />,
  flag: <path d="M6 20V5h11l-2 4 2 4H6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg className={`ico ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
  )
}
