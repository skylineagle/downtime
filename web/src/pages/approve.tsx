import { DetailList, ExpandableText } from '@/components/detail-content'
import { MilestoneStamp } from '@/components/milestone'
import { useAction } from '@/lib/queries'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, Mail, Undo2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { LanguageButton, Logo } from '@/components/app-shell'
import { StatusBadge } from '@/components/bits'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { I18nProvider, storedLang, useFormat, useI18n } from '@/lib/i18n'
import { pb, type Lang, type Status } from '@/lib/pb'

interface ApprovalView {
  state: 'pending' | 'approved' | 'rejected' | ''
  kind: 'approve' | 'inform'
  reason: string
  person: string
  by: string
  language: Lang
  downtime: {
    name: string; start: string; end: string; status: Status; purpose: string; meaning: string
    rollback_minutes: number; contact: { name: string; email: string } | null
  }
  affected: { target: string; severity: string; severity_en: string; severity_he: string; color: string; note: string }[]
}

/** Public page behind the emailed link. Shown in the approver's language. */
export default function ApprovePage() {
  const { token = '' } = useParams()
  const q = useQuery({
    queryKey: ['approve', token],
    retry: false,
    queryFn: () => pb.send<ApprovalView>(`/api/approve/${token}`, {}),
  })
  return (
    <I18nProvider lang={storedLang() ? null : q.data?.language}>
      <ApproveInner token={token} q={q} />
    </I18nProvider>
  )
}

function ApproveInner({ token, q }: { token: string; q: ReturnType<typeof useQuery<ApprovalView>> }) {
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const setView = (v: ApprovalView) => qc.setQueryData(['approve', token], v)
  const { run, busy } = useAction()
  const [reason, setReason] = useState('')
  const [reasonSaved, setReasonSaved] = useState(false)
  const [reviewedHere, setReviewedHere] = useState(false)
  const [changing, setChanging] = useState(false)
  const v = q.data

  const decide = async (decision: 'approved' | 'rejected') => {
    await run(decision, async () => {
      setView(await pb.send<ApprovalView>(`/api/approve/${token}`, { method: 'POST', body: { decision } }))
      setReviewedHere(true)
      setChanging(false)
      setReasonSaved(false)
    })
  }
  const sendReason = async () => {
    await run('reason', async () => {
      setView(await pb.send<ApprovalView>(`/api/approve/${token}/reason`, { method: 'POST', body: { reason } }))
      setReasonSaved(true)
    })
  }

  const closed = v && ['finished', 'cancelled'].includes(v.downtime.status)
  const answered = v && v.state !== 'pending' && !changing

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-lg flex-col justify-center gap-4 px-4 py-4 wrap-anywhere">
      <div className="flex items-center justify-between">
        <Logo />
        <LanguageButton />
      </div>
      <div className="w-full">
        <div className="rounded-3xl border bg-card p-4 sm:p-7">
          {q.isLoading && <Skeleton className="h-64 rounded-2xl" />}
          {q.isError && <p className="py-8 text-center text-muted-foreground">{t('ap.invalid')}</p>}
          {v && (
            <AnimatePresence mode="wait" initial={false}>
              {!answered || closed || v.kind === 'inform' ? (
                <motion.div key="ask" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-5">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('ap.hi', { name: v.person.split(' ')[0] })}</p>
                    <h1 className="mt-1 text-xl font-bold">{t('ap.question')}</h1>
                    {v.by && <p className="mt-1 text-sm text-muted-foreground">{t('ap.askedBy', { name: v.by })}</p>}
                  </div>
                  <Summary v={v} />
                  {closed ? (
                    <p className="text-sm text-muted-foreground">{t('ap.closed', { status: f.status(v.downtime.status) })}</p>
                  ) : v.kind === 'inform' ? (
                    <p className="text-sm text-muted-foreground">{t('ap.informOnly')}</p>
                  ) : (
                    <div className="sticky bottom-0 z-10 grid grid-cols-2 gap-2 bg-card py-2">
                      <Button variant="outline" size="lg" className="rounded-full" disabled={!!busy} onClick={() => decide('rejected')}>
                        {busy === 'rejected' ? <Loader2 className="animate-spin" /> : <X />} {t('act.decline')}
                      </Button>
                      <Button variant="outline" size="lg" className="rounded-full" disabled={!!busy} onClick={() => decide('approved')}>
                        {busy === 'approved' ? <Loader2 className="animate-spin" /> : <Check />} {t('act.approve')}
                      </Button>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">{t('ap.noLogin')}</p>
                </motion.div>
              ) : (
                <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-4 text-center">
                  <div className="mb-4"><MilestoneStamp kind="review" animate={reviewedHere} /></div>
                  <h1 className="text-xl font-bold">{t(v.state === 'approved' ? 'ap.thanks' : 'ap.declined')}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">{t(v.state === 'approved' ? 'ap.thanksText' : 'ap.declinedText')}</p>
                  {v.state === 'rejected' && (
                    <div className="mt-5 space-y-2 text-start">
                      {reasonSaved || v.reason ? (
                        <p className="rounded-2xl bg-muted p-3 text-sm">
                          {t('ap.reasonSaved')} {v.reason && <span className="text-muted-foreground">“{v.reason}”</span>}
                        </p>
                      ) : (
                        <>
                          <label className="text-sm font-semibold">
                            {t('ap.reasonLabel')} <span className="font-normal text-muted-foreground">{t('ap.reasonHint')}</span>
                          </label>
                          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('ap.reasonPh')} />
                          <Button variant="outline" className="w-full" disabled={busy === 'reason' || !reason.trim()} onClick={sendReason}>
                            {busy === 'reason' && <Loader2 className="animate-spin" />} {t('ap.reasonSend')}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                  <button className="mt-5 text-sm underline" onClick={() => setChanging(true)}>
                    {t('ap.changeMind')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          <Link to="/login" className="underline">
            {t('login.signIn')}
          </Link>{' '}
          · {t('ap.signIn')}
        </p>
      </div>
    </div>
  )
}

function Summary({ v }: { v: ApprovalView }) {
  const f = useFormat()
  const { lang, t } = useI18n()
  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold">{v.downtime.name}</p>
        <StatusBadge d={{ status: v.downtime.status, attention_reason: '' }} />
      </div>
      <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
        <span>{f.range(v.downtime.start, v.downtime.end, true)}</span>
        {v.downtime.rollback_minutes > 0 && (
          <span className="inline-flex items-center gap-1.5"><Undo2 className="size-3.5" />{t('detail.rollback', { len: f.duration(v.downtime.rollback_minutes) })}</span>
        )}
      </p>
      {v.affected.length > 0 && (
        <DetailList items={v.affected} size={3} label={t('detail.servicesSearch')}
          searchText={a => [a.target, a.severity_en, a.severity_he, a.note].join(' ')}>
          {visible => <ul className="space-y-1.5 border-t pt-3 text-sm">
          {visible.map((a, i) => (
            <li key={i} className="flex justify-between gap-3">
              <div className="min-w-0">
                <bdi>{a.target}</bdi>
                {a.note && <ExpandableText key={a.target} text={a.note} className="text-xs text-muted-foreground" />}
              </div>
              <span className="flex max-w-[45%] shrink-0 items-center gap-1.5 self-start text-xs text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: a.color || '#a8a29e' }} />
                {(lang === 'he' && a.severity_he) || a.severity_en || a.severity}
              </span>
            </li>
          ))}
          </ul>}
        </DetailList>
      )}
      {(['purpose', 'meaning'] as const).map((k) => v.downtime[k] && (
        <div key={k} className="border-t pt-3 text-sm">
          <p className="mb-1 text-xs font-bold text-muted-foreground">{t(k === 'purpose' ? 'detail.purpose' : 'detail.meaning')}</p>
          <ExpandableText text={v.downtime[k]} />
        </div>
      ))}
      {v.downtime.contact && (
        <p className="flex flex-wrap items-center gap-x-2 border-t pt-3 text-sm">
          <span className="text-muted-foreground">{t('detail.contact')}</span>
          <span className="font-medium">{v.downtime.contact.name}</span>
          <a href={`mailto:${v.downtime.contact.email}`} dir="ltr" className="inline-flex items-center gap-1 text-accent-foreground hover:underline">
            <Mail className="size-3.5" /> {v.downtime.contact.email}
          </a>
        </p>
      )}
    </div>
  )
}
