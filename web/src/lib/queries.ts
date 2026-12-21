import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { errorText } from './errors'
import { useI18n } from './i18n'
import { useEffect } from 'react'
import {
  DOWNTIME_EXPAND, pb, SETTINGS_ID,
  type Activity, type Affected, type AppSettings, type Downtime, type Group, type MailReply, type Participant, type Severity, type Tag, type Target, type User,
} from './pb'

/** Refetch whenever these collections change (PocketBase realtime). */
export function useRealtime(collections: string[], keys: string[][]) {
  const qc = useQueryClient()
  const sig = collections.join(',') + '|' + JSON.stringify(keys)
  useEffect(() => {
    const unsubs = collections.map((c) =>
      pb.collection(c).subscribe('*', () => keys.forEach((k) => qc.invalidateQueries({ queryKey: k }))),
    )
    return () => {
      unsubs.forEach((u) => u.then((fn) => fn()).catch(() => {}))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, sig])
}

const DT_COLS = ['downtimes', 'downtime_participants', 'downtime_affected']

// PocketBase limits each reverse expansion to 1,000 records. At the limit,
// request the complete collection in pages, including the nested profiles.
async function completeWindow(d: Downtime) {
  const expand = d.expand
  if (!expand) return d
  const filter = pb.filter('downtime = {:id}', { id: d.id })
  if ((expand.downtime_participants_via_downtime?.length ?? 0) >= 1000) {
    expand.downtime_participants_via_downtime = await pb.collection('downtime_participants')
      .getFullList<Participant>({ filter, sort: 'id', expand: 'user,recorded_by' })
  }
  if ((expand.downtime_affected_via_downtime?.length ?? 0) >= 1000) {
    expand.downtime_affected_via_downtime = await pb.collection('downtime_affected')
      .getFullList<Affected>({ filter, sort: 'id', expand: 'target,severity' })
  }
  return d
}

export function useDowntimes() {
  useRealtime(DT_COLS, [['downtimes']])
  return useQuery({
    queryKey: ['downtimes', 'list'],
    queryFn: async () => {
      const records = await pb.collection('downtimes').getFullList<Downtime>({ sort: '-start', expand: DOWNTIME_EXPAND })
      return Promise.all(records.map(completeWindow))
    },
  })
}

export function useDowntime(id: string | undefined) {
  useRealtime(DT_COLS, [['downtimes']])
  return useQuery({
    queryKey: ['downtimes', id],
    enabled: !!id,
    queryFn: () => pb.collection('downtimes').getOne<Downtime>(id!, { expand: DOWNTIME_EXPAND }).then(completeWindow),
  })
}

/** Emailed answers nobody has read yet, oldest first. */
export function useMailReplies(enabled: boolean) {
  useRealtime(enabled ? ['mail_replies'] : [], [['mail_replies']])
  return useQuery({
    queryKey: ['mail_replies'],
    enabled,
    queryFn: () => pb.collection('mail_replies').getFullList<MailReply>({ filter: "handled = ''", sort: 'created' }),
  })
}

export function useActivity(downtimeId: string | undefined) {
  useRealtime(['activity'], [['activity', downtimeId ?? '']])
  return useQuery({
    queryKey: ['activity', downtimeId ?? ''],
    enabled: !!downtimeId,
    queryFn: () =>
      pb.collection('activity').getFullList<Activity>({
        filter: pb.filter('downtime = {:d}', { d: downtimeId }),
        sort: '-created',
        expand: 'actor,subject',
      }),
  })
}

export const useSeverities = () =>
  useQuery({
    queryKey: ['severities'],
    staleTime: 60_000,
    queryFn: () => pb.collection('severities').getFullList<Severity>({ sort: '-order' }),
  })

export const useTargets = () =>
  useQuery({ queryKey: ['targets'], queryFn: () => pb.collection('targets').getFullList<Target>({ sort: 'name' }) })

export const useTags = () =>
  useQuery({ queryKey: ['tags'], queryFn: () => pb.collection('tags').getFullList<Tag>({ sort: 'name' }) })

export function useGroups() {
  useRealtime(['groups'], [['groups']])
  return useQuery({
    queryKey: ['groups'],
    queryFn: () => pb.collection('groups').getFullList<Group>({ sort: 'name', expand: 'members' }),
  })
}

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: ['users'],
    enabled,
    queryFn: () => pb.collection('users').getFullList<User>({ sort: 'name' }),
  })
}

export function useAppSettings(enabled = true) {
  useRealtime(enabled ? ['app_settings'] : [], [['app_settings']])
  return useQuery({
    queryKey: ['app_settings'],
    enabled,
    staleTime: 60_000,
    queryFn: () => pb.collection('app_settings').getOne<AppSettings>(SETTINGS_ID),
  })
}

/* ------------------------------------------------------------------ actions */

export const decide = (participantId: string, decision: 'approved' | 'rejected') =>
  pb.send(`/api/participants/${participantId}/decide`, { method: 'POST', body: { decision } })

/** Take back an answer (your own, or one an admin recorded). It is pending again. */
export const undoDecision = (participantId: string) =>
  pb.send(`/api/participants/${participantId}/undo`, { method: 'POST' })

export const addReason = (participantId: string, reason: string) =>
  pb.send(`/api/participants/${participantId}/reason`, { method: 'POST', body: { reason } })

export const recordAnswer = (participantId: string, decision: 'approved' | 'rejected', how: string, note: string) =>
  pb.send(`/api/participants/${participantId}/record`, { method: 'POST', body: { decision, how, note } })

/** Say what an emailed reply means; 'reopen' takes that back. */
export const handleReply = (replyId: string, action: 'approved' | 'rejected' | 'dismissed' | 'reopen') =>
  pb.send(`/api/replies/${replyId}/handle`, { method: 'POST', body: { action } })

export const resend = (downtimeId: string, participantIds?: string[]) =>
  pb.send<{ sent: number }>(`/api/downtimes/${downtimeId}/resend`, { method: 'POST', body: { participantIds } })

export const reschedule = (downtimeId: string, body: { start?: string; end?: string; tbd?: boolean; reason?: string }) =>
  pb.send(`/api/downtimes/${downtimeId}/reschedule`, { method: 'POST', body })

export const resolve = (downtimeId: string, action: 'proceed' | 'undo_proceed') =>
  pb.send(`/api/downtimes/${downtimeId}/resolve`, { method: 'POST', body: { action } })

/** notify: false cancels without emailing anyone; their calendar entry then stays. */
export const cancelDowntime = (downtimeId: string, reason: string, notify: boolean) =>
  pb.send(`/api/downtimes/${downtimeId}/resolve`, { method: 'POST', body: { action: 'cancel', reason, notify } })

export const requestReview = (downtimeId: string, reviewer: string) =>
  pb.send(`/api/downtimes/${downtimeId}/request-review`, { method: 'POST', body: { reviewer } })

export const takeBackRequest = (downtimeId: string) =>
  pb.send(`/api/downtimes/${downtimeId}/take-back`, { method: 'POST' })

export const sendBackRequest = (downtimeId: string, note: string) =>
  pb.send(`/api/downtimes/${downtimeId}/send-back`, { method: 'POST', body: { note } })

export interface Overlap {
  id: string
  name: string
  start: string
  end: string
  status: string
  target: string
}

export async function fetchOverlaps(targets: string[], start: string, end: string, exclude = '') {
  // The overlap endpoint accepts at most 50 target IDs per request.
  const ids = [...new Set(targets)]
  const rows: Overlap[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const query = { targets: ids.slice(i, i + 50).join(','), start, end, exclude }
    rows.push(...await pb.send<Overlap[]>('/api/overlaps', { query }))
  }
  return rows.sort((a, b) => a.start.localeCompare(b.start))
}

export type PlannedWindow = Pick<Downtime, 'id' | 'name' | 'start' | 'end'>

/** Downtimes still planned to run at some point between two moments. */
export const usePlannedWindows = (from: Date, to: Date) =>
  useQuery({
    queryKey: ['downtimes', 'planned', from.toISOString(), to.toISOString()],
    queryFn: () => pb.collection('downtimes').getFullList<PlannedWindow>({
      filter: pb.filter(
        "start < {:to} && end > {:from} && status != 'cancelled' && status != 'draft' && status != 'finished' && status != 'postponed'",
        { from, to },
      ),
      sort: 'start',
      fields: 'id,name,start,end',
    }),
  })

export interface GroupSuggestion {
  groupId: string
  name: string
  kind: 'approve' | 'inform'
  uses: number
}

export const fetchGroupSuggestions = (targets: string[]) =>
  pb.send<GroupSuggestion[]>('/api/suggest/groups', { query: { targets: targets.join(',') } })

/**
 * Every write goes through here: a React Query mutation with a pending key
 * (to know *which* button is busy), error toast, optional success toast and
 * cache invalidation. `run(key, fn)` resolves to true on success.
 */
export function useAction(opts: { invalidate?: string[][] } = {}) {
  const qc = useQueryClient()
  const { t } = useI18n()
  const m = useMutation({
    mutationFn: ({ fn }: { key: string; fn: () => Promise<unknown> }) => fn(),
    onSuccess: () => {
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }))
    },
  })
  const run = async (key: string, fn: () => Promise<unknown>, message?: string | { loading: string; success: string }) => {
    const error = (e: unknown) => errorText(e, t('common.error'))
    try {
      if (message && typeof message === 'object') {
        await toast.promise(() => m.mutateAsync({ key, fn }), { ...message, error })
      } else {
        await m.mutateAsync({ key, fn })
        if (message) toast.success(message)
      }
      return true
    } catch (e) {
      if (typeof message !== 'object') toast.error(error(e))
      return false
    }
  }
  return { run, busy: m.isPending ? m.variables?.key ?? null : null, pending: m.isPending }
}
