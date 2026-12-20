import { AnimatePresence } from 'motion/react'
import { Fragment, type FC, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { Av, Quote } from '@/components/bits'
import { IconSwap } from '@/components/icon-swap'
import { Icon } from '@/components/icons'
import { Collapse } from '@/components/ui/collapse'
import { MiniAct } from '@/components/mini-act'
import { personRow, textButton } from '@/components/ui/control-styles'
import { useNow } from '@/hooks/use-now'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { isLive, type Downtime, type Participant } from '@/lib/pb'
import { resend, undoDecision, useAction } from '@/lib/queries'

export interface PersonRowProps {
  p: Participant
  d: Downtime
  onRecord?: (p: Participant) => void
  asking?: boolean
  onChange?: () => void
  children?: ReactNode
}

const askingRow = `[&>.av]:[box-shadow:0_0_0_2px_var(--bg),_0_0_0_4px_var(--acc)] [.detail_&>.pst]:text-(--acc)`

export const PersonRow: FC<PersonRowProps> = ({ p, d, onRecord, asking = false, onChange, children }) => {
  const user = useUser()
  const admin = isAdmin(user)
  const { t, tn } = useI18n()
  const f = useFormat()
  const { run, busy } = useAction()
  const qc = useQueryClient()
  const u = p.expand?.user
  const state = p.state || 'pending'
  const now = useNow(d.end)
  const live = isLive(d, now)
  let line: ReactNode[] = []
  if (state !== 'pending') {
    const via = p.via === 'manual' ? t('pvia.manual', { name: `\u2068${p.expand?.recorded_by?.name ?? ''}\u2069` }) : p.via ? t(`pvia.${p.via}` as MessageKey) : ''
    const mark = p.via === 'manual' ? null : p.via === 'email' ? 'mail' : p.via === 'app' ? 'app' : null
    const at = p.decided_at && f.relative(p.decided_at)
    line = mark ? [<span key="via" className="p-via [.detail_&_.ico]:inline-block [.detail_&_.ico]:w-[0.9375rem] [.detail_&_.ico]:h-[0.9375rem]
      [.detail_&_.ico]:[vertical-align:-0.15625rem] [.detail_&_.ico]:me-[0.3125rem]" title={via}><Icon name={mark} /><span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{via} </span>{at}</span>] : [via, at]
  } else if (d.status !== 'draft') {
    line = [p.last_emailed ? t('p.emailed', { rel: f.relative(p.last_emailed) }) : t('x.notEmailed')]
  } else {
    line = [t('x.notEmailed')]
  }
  if (!u?.last_seen && state === 'pending') line.push(<span className="warn text-(--acc) [.detail_.feed_&]:[color:inherit] [.detail_.feed_&_.ico]:text-(--acc)">{t('p.neverSignedIn')}</span>)
  line = [<span key="state" className="p-st [.detail_.ps-row-rejected_&]:text-(--danger)">{t(`pstate.${state}` as MessageKey)}</span>, ...line.filter(Boolean)]
  if (onChange) line.push(<button type="button" className={textButton} onClick={onChange}>{t('detail.changeAnswer')}</button>)
  if (asking) line = [<span key="asking" className="text-(--acc) font-[600]">{t('detail.waitingForYou')}</span>]
  const canAct = admin && live && state === 'pending' && p.user !== user?.id
  const canUndo = admin && live && state !== 'pending' && p.via === 'manual'
  const undoRecorded = async () => {
    if (await run('undo', () => undoDecision(p.id), t('x.undone'))) {
      qc.invalidateQueries({ queryKey: ['downtimes'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
    }
  }
  const again = () => run('again', async () => {
    const r = await resend(d.id, [p.id])
    toast.success(tn('act.remindSent', r.sent))
    qc.invalidateQueries({ queryKey: ['downtimes'] })
  })
  return (
    <li className={`${personRow} [&>.av]:[transition:box-shadow_0.2s] ps-row-${state} ${asking ? askingRow : ''}`}>
      <Av name={u?.name} />
      <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere">
        <b><bdi>{u?.name || u?.email}</bdi>{p.user === user?.id && <> <small>({t('common.you')})</small></>}</b>
        <small>{line.map((x, i) => <Fragment key={i}><span className="inline-block max-w-full">{x}{i < line.length - 1 && ' ·'}</span>{' '}</Fragment>)}</small>
        {!asking && state === 'rejected' && p.reason && <Quote>{p.reason}</Quote>}
      </span>
      {(canAct || canUndo) && (
        <span className="p-acts flex gap-3 [.detail_&]:[grid-column:2_/_-1] [.detail_&]:[grid-row:4] [.detail_&]:flex
          [.detail_&]:flex-wrap [.detail_&]:gap-1.5 [.detail_&]:mt-1.5
          [@media(min-width:47.5em)_and_(hover:hover)]:[.detail_&]:[grid-column:3]
          [@media(min-width:47.5em)_and_(hover:hover)]:[.detail_&]:[grid-row:1]
          [@media(min-width:47.5em)_and_(hover:hover)]:[.detail_&]:flex-nowrap
          [@media(min-width:47.5em)_and_(hover:hover)]:[.detail_&]:[margin:-0.25rem_0]">
          {canAct && <MiniAct icon="edit" label={t('act.record')} onClick={() => onRecord?.(p)} />}
          {canAct && <MiniAct icon="mail" label={t('act.sendAgain')} busy={busy === 'again'} disabled={!!busy} onClick={again} />}
          {canUndo && <MiniAct icon="undo" label={t('x.undoRecorded')} busy={busy === 'undo'} disabled={!!busy} onClick={undoRecorded} />}
        </span>
      )}
      <span className={`pst [.wsum_.person>&]:[grid-area:st] [.wsum_.person>&]:text-[0.84375rem] text-[0.875rem] text-(--mute)
        font-[500] whitespace-nowrap [&.ps-approved]:text-(--ink) [&.ps-approved::before]:content-['✓_']
        [&.ps-rejected]:text-(--danger) [.detail_&]:[grid-column:4] [.detail_&]:[grid-row:1] [.detail_&]:inline-flex
        [.detail_&::before]:[content:none] ps-${asking ? 'pending' : state}`}><IconSwap name={asking ? 'clock' : state === 'approved' ? 'approve' : state === 'rejected' ? 'decline' : 'clock'} /></span>
      <AnimatePresence initial={false}>
        {children && <Collapse key={asking ? 'asking' : 'reason'} className="[grid-column:1_/_-1]"><div className="pt-3">{children}</div></Collapse>}
      </AnimatePresence>
    </li>
  )
}
