import PocketBase, { type RecordModel } from 'pocketbase'

// Same origin: PocketBase serves the SPA in prod; Vite proxies /api in dev.
export const pb = new PocketBase('/')
pb.autoCancellation(false)

// A persisted record can outlive its token, including in an idle tab.
function clearExpiredSession() {
  if (pb.authStore.token && !pb.authStore.isValid) pb.authStore.clear()
}
clearExpiredSession()
window.addEventListener('focus', clearExpiredSession)
pb.beforeSend = (url, options) => {
  if (pb.authStore.token && !pb.authStore.isValid) {
    pb.authStore.clear()
    throw new Error('Session expired')
  }
  return { url, options }
}

export type Role = 'admin' | 'viewer' | 'user'
export type Lang = 'en' | 'he'
export type Status = 'draft' | 'pending' | 'approved' | 'attention' | 'started' | 'finished' | 'postponed' | 'cancelled'
export type ParticipantState = 'pending' | 'approved' | 'rejected'

export interface EmailPrefs {
  start_finish?: boolean
  changes?: boolean
  approve_only?: boolean
}

export interface User extends RecordModel {
  email: string
  name: string
  avatar?: string
  role: Role
  source?: 'local' | 'directory' | 'ad'
  department?: string
  title?: string
  language?: Lang | ''
  reminder_offsets: number[] | null
  email_prefs: EmailPrefs | null
  password_set: boolean
  disabled: boolean
  last_seen?: string
}

export interface AppSettings extends RecordModel {
  default_reminders: number[] | null
  default_language: Lang
  email_language: Lang
  app_url: string
  sender_name: string
  user_requests: boolean
}
export const SETTINGS_ID = 'app000000000000'

export interface Severity extends RecordModel {
  name_en: string
  name_he?: string
  color: string
  order: number
}
export interface Tag extends RecordModel { name: string; color?: string }
export interface Target extends RecordModel { name: string; kind?: 'service' | 'site' | 'system' }
export interface Group extends RecordModel {
  name: string
  members: string[]
  outlook_email?: string
  outlook_dn?: string
  synced_at?: string
  expand?: { members?: User[] }
}

export interface Participant extends RecordModel {
  downtime: string
  user: string
  kind: 'approve' | 'inform'
  group_name?: string
  state: ParticipantState | ''
  via?: 'email' | 'app' | 'manual' | ''
  recorded_by?: string
  reason?: string
  decided_at?: string
  last_emailed?: string
  expand?: { user?: User; recorded_by?: User }
}

/** An approver's emailed answer, waiting for an admin to say what it means. Admins only. */
export interface MailReply extends RecordModel {
  downtime: string
  participant: string
  from_email: string
  subject: string
  text: string
  outdated: boolean
  received_at: string
  handled: '' | 'approved' | 'rejected' | 'dismissed' | 'superseded'
}

export interface Affected extends RecordModel {
  downtime: string
  target: string
  severity: string
  note?: string
  expand?: { target?: Target; severity?: Severity }
}

export interface Downtime extends RecordModel {
  name: string
  purpose?: string
  meaning?: string
  rollback_minutes?: number
  contact?: string
  start: string
  end: string
  status: Status
  attention_reason?: 'declined' | 'unapproved' | ''
  override?: boolean
  creator: string
  reviewer?: string
  reviewed_by?: string
  reviewed_at?: string
  review_note?: string
  tags: string[]
  expand?: {
    creator?: User
    contact?: User
    reviewer?: User
    reviewed_by?: User
    tags?: Tag[]
    downtime_participants_via_downtime?: Participant[]
    downtime_affected_via_downtime?: Affected[]
  }
}

export interface Activity extends RecordModel {
  downtime: string
  actor?: string
  type: string
  subject?: string
  text?: string
  data?: Record<string, unknown> | null
  expand?: { actor?: User; subject?: User }
}

export const DOWNTIME_EXPAND =
  'creator,contact,reviewer,reviewed_by,tags,downtime_participants_via_downtime.user,downtime_participants_via_downtime.recorded_by,' +
  'downtime_affected_via_downtime.target,downtime_affected_via_downtime.severity'

export interface DirectoryPerson {
  name: string
  email: string
  department?: string
  title?: string
  userId?: string
  source: 'app' | 'directory'
}

export interface DirectoryGroup {
  name: string
  email: string
  dn: string
}

export const participants = (d: Downtime) => d.expand?.downtime_participants_via_downtime ?? []
export const affected = (d: Downtime) =>
  [...(d.expand?.downtime_affected_via_downtime ?? [])].sort(
    (a, b) => (b.expand?.severity?.order ?? 0) - (a.expand?.severity?.order ?? 0),
  )
/** The end time passed. Nothing can approve or start it any more; the server refuses too. */
export const windowEnded = (d: Downtime, now: number) => !!d.end && new Date(d.end).getTime() <= now
export const LIVE: readonly Status[] = ['pending', 'attention', 'approved']
export const isLive = (d: Downtime, now: number) => LIVE.includes(d.status) && !windowEnded(d, now)
export const approvers = (d: Downtime) => participants(d).filter((p) => p.kind === 'approve')
