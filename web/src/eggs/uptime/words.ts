import type { Lang } from '@/lib/pb'

export interface UptimeWords {
  incident: string
  closed: (minutes: number) => string
  passed: (name: string) => string
}

export const UPTIME_WORDS: Record<Lang, UptimeWords> = {
  en: { incident: 'Major incident', closed: (minutes) => `Incident closed. +${minutes}`, passed: (name) => `Past ${name}!` },
  he: { incident: 'תקלה חמורה', closed: (minutes) => `התקלה נסגרה. ${minutes}+`, passed: (name) => `עקפת את ${name}!` },
}
