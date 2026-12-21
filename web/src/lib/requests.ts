import { isAdmin } from './auth'
import type { Downtime, User } from './pb'

export type ReviewState = Pick<Downtime, 'status' | 'reviewer' | 'reviewed_by'>

export const isReviewing = (d: ReviewState) => d.status === 'draft' && !!d.reviewer
export const isSentBack = (d: ReviewState) => d.status === 'draft' && !d.reviewer && !!d.reviewed_by
export const isRequest = (d: ReviewState) => !!d.reviewer || !!d.reviewed_by

export const isRequester = (d: Downtime, user: User | null) => !!user && d.creator === user.id
export const canEdit = (d: Downtime, user: User | null) =>
  isAdmin(user) || (isRequester(d, user) && d.status === 'draft' && !d.reviewer)
