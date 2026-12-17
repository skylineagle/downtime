import { pb } from './pb'
import { decide } from './queries'

/**
 * An approve/decline from the home list waits a few seconds before it is sent,
 * so "Undo" can take it back without a server round trip. Leaving the page or
 * closing the tab sends whatever is still waiting.
 */
type Decision = 'approved' | 'rejected'
const waiting = new Map<string, { decision: Decision; timer: number; done: (ok: boolean) => void }>()
export const UNDO_MS = 5000

export function deferDecision(participantId: string, decision: Decision, onSent: (ok: boolean) => void) {
  cancelDecision(participantId)
  const timer = window.setTimeout(() => void flushDecision(participantId), UNDO_MS)
  waiting.set(participantId, { decision, timer, done: onSent })
}

export function cancelDecision(participantId: string) {
  const w = waiting.get(participantId)
  if (!w) return false
  window.clearTimeout(w.timer)
  waiting.delete(participantId)
  return true
}

export async function flushDecision(participantId: string) {
  const w = waiting.get(participantId)
  if (!w) return true
  window.clearTimeout(w.timer)
  waiting.delete(participantId)
  try {
    await decide(participantId, w.decision)
    w.done(true)
    return true
  } catch {
    w.done(false)
    return false
  }
}

export function flushAll() {
  return Promise.all([...waiting.keys()].map(flushDecision))
}

// The tab is going away: send with keepalive so the request survives the unload.
window.addEventListener('pagehide', () => {
  for (const [id, w] of waiting) {
    window.clearTimeout(w.timer)
    fetch(pb.buildURL(`/api/participants/${id}/decide`), {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: pb.authStore.token },
      body: JSON.stringify({ decision: w.decision }),
    }).catch(() => {})
  }
  waiting.clear()
})
