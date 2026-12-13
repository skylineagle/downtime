import { celebrate } from '@/lib/celebrate'
import { useAction } from '@/lib/queries'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { toast } from '@yusufceng1z/ding-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'
import type { Participant } from '@/lib/pb'
import { addReason, decide } from '@/lib/queries'

/**
 * Approve / decline for the signed-in approver. A decline is saved (and the admins
 * told) right away; the optional reason box appears afterwards.
 */
export function MyDecision({ p, compact }: { p: Participant; compact?: boolean }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const [state, setState] = useState(p.state || 'pending')
  const [editing, setEditing] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonSent, setReasonSent] = useState(!!p.reason)

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }

  const go = async (decision: 'approved' | 'rejected') => {
    await run(decision, async () => {
      await decide(p.id, decision)
      setState(decision)
      setEditing(false)
      setReasonSent(false)
      celebrate('review', t('stamp.review'), decision === 'approved' ? t('act.approved') : t('act.declined'))
      refresh()
    })
  }

  const sendReason = async () => {
    if (!reason.trim()) return
    await run('reason', async () => {
      await addReason(p.id, reason.trim())
      setReasonSent(true)
      toast.success(t('ap.reasonSaved'))
      refresh()
    })
  }

  const answered = state !== 'pending' && !editing
  return (
    <AnimatePresence mode="wait" initial={false}>
      {!answered ? (
        <motion.div key="ask" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-full" size={compact ? 'sm' : 'default'} disabled={!!busy} onClick={() => go('rejected')}>
            {busy === 'rejected' ? <Loader2 className="animate-spin" /> : <X />} {t('act.decline')}
          </Button>
          <Button variant="outline" className="rounded-full" size={compact ? 'sm' : 'default'} disabled={!!busy} onClick={() => go('approved')}>
            {busy === 'approved' ? <Loader2 className="animate-spin" /> : <Check />} {t('act.approve')}
          </Button>
        </motion.div>
      ) : (
        <motion.div key="done" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="w-full space-y-2">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {state === 'approved' ? <Check className="size-4 text-success" /> : <X className="size-4 text-destructive" />}
            {t('detail.yourDecision', { answer: t(state === 'approved' ? 'pstate.approved' : 'pstate.rejected') })}
            <button className="text-xs font-normal text-muted-foreground underline" onClick={() => setEditing(true)}>
              {t('detail.changeAnswer')}
            </button>
          </p>
          {state === 'rejected' && !reasonSent && (
            <div className="flex gap-2">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('detail.reasonPh')} />
              <Button variant="outline" onClick={sendReason} disabled={busy === 'reason' || !reason.trim()}>
                {busy === 'reason' && <Loader2 className="animate-spin" />} {t('detail.addReason')}
              </Button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
