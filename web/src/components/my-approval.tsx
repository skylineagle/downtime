import { useState, type FC, type FormEvent, type MouseEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Icon } from '@/components/icons'
import { PersonRow } from '@/components/person-row'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { openEgg } from '@/eggs/stage/stage-store'
import { usePresses } from '@/eggs/triggers/use-presses'
import { useNow } from '@/hooks/use-now'
import { useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { isLive, type Downtime, type Participant } from '@/lib/pb'
import { addReason, decide, undoDecision, useAction } from '@/lib/queries'
import { undoToast } from '@/lib/undo-toast'

export interface MyApprovalProps {
  p: Participant
  d: Downtime
}

export const MyApproval: FC<MyApprovalProps> = ({ p, d }) => {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { run, busy } = useAction()
  const [changing, setChanging] = useState(false)
  const [reason, setReason] = useState('')
  const [justDeclined, setJustDeclined] = useState(false)
  const open = isLive(d, useNow(d.end))
  const pending = !p.state || p.state === 'pending'
  const asking = open && (pending || changing)
  const needsReason = open && p.state === 'rejected' && !p.reason
  const pressAnswer = usePresses({ count: 5, within: 3000, onReached: () => openEgg('board') })
  const planner = firstName(d.expand?.creator?.name)

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['downtimes'] })
    queryClient.invalidateQueries({ queryKey: ['activity'] })
  }
  const undo = async () => {
    if (await run('undo', () => undoDecision(p.id), t('x.undone'))) refresh()
  }
  const answer = async (decision: 'approved' | 'rejected') => {
    if (!(await run(decision, () => decide(p.id, decision)))) return
    setChanging(false)
    setJustDeclined(decision === 'rejected')
    refresh()
    undoToast(t(decision === 'approved' ? 'act.approved' : 'act.declined'), { label: t('x.undo'), onUndo: () => void undo() })
  }
  const sendReason = async (event: FormEvent) => {
    event.preventDefault()
    if (!reason.trim()) return
    if (await run('reason', () => addReason(p.id, reason.trim()), t('ap.reasonSaved'))) refresh()
  }

  const poke = ({ target }: MouseEvent<HTMLElement>) => {
    const onControl = target instanceof Element && target.closest('button, a, input')
    if (!pending && !asking && !onControl) pressAnswer()
  }

  return (
    <ul onClick={poke} className={`${pending || asking ? '' : 'select-none '}[transition:padding_0.24s_var(--ease-enter),margin_0.24s_var(--ease-enter),border-color_0.2s] border-b ${asking ? 'pb-4 mb-4 border-(--line2)' : 'mb-[calc(0.875rem-1px)] border-transparent'}`}>
      <PersonRow p={p} d={d} asking={asking} onChange={open && !pending ? () => setChanging(true) : undefined}>
        {asking ? (
          <div role="group" aria-label={t('detail.canGoAhead')} className="flex flex-wrap gap-2 [@media(min-width:47.5em)]:max-w-96">
            <Button type="button" variant="default" className="flex-1" busy={busy === 'approved'} disabled={!!busy} onClick={() => answer('approved')}><Icon name="approve" />{t('act.approve')}</Button>
            <Button type="button" className="flex-1" busy={busy === 'rejected'} disabled={!!busy} onClick={() => answer('rejected')}><Icon name="decline" />{t('act.decline')}</Button>
            {changing && <Button type="button" variant="ghost" onClick={() => setChanging(false)}>{t('common.cancel')}</Button>}
          </div>
        ) : needsReason && (
          <form className="flex gap-2 max-w-130 [&_input]:min-w-0 [&_input]:flex-1 [&_input]:h-9.5 [&_input]:min-h-9.5" onSubmit={sendReason}>
            <Input autoFocus={justDeclined} value={reason} onChange={(event) => setReason(event.target.value)}
              placeholder={t('x.whyPh', { name: planner })} aria-label={t('ap.reasonLabel')} />
            <Button busy={busy === 'reason'} disabled={!reason.trim()}>{t('ap.reasonSend')}</Button>
          </form>
        )}
      </PersonRow>
    </ul>
  )
}
