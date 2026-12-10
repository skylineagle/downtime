import { useAction } from '@/lib/queries'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, X } from 'lucide-react'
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
  downtime: { name: string; start: string; end: string; status: Status; description: string }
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
  const [changing, setChanging] = useState(false)
  const v = q.data

  const decide = async (decision: 'approved' | 'rejected') => {
    await run(decision, async () => {
      setView(await pb.send<ApprovalView>(`/api/approve/${token}`, { method: 'POST', body: { decision } }))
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
    <div className="grid min-h-svh place-items-center px-4 py-10">
      <div className="fixed end-4 top-4">
        <LanguageButton />
      </div>
      <div className="w-full max-w-lg">
        <Logo className="mb-6 justify-center" />
        <div className="rounded-3xl border bg-card p-7">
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
                    <div className="grid grid-cols-2 gap-3">
                      <Button variant="outline" size="lg" className="rounded-full" disabled={!!busy} onClick={() => decide('rejected')}>
                        {busy === 'rejected' ? <Loader2 className="animate-spin" /> : <X />} {t('act.decline')}
                      </Button>
                      <Button size="lg" className="rounded-full" disabled={!!busy} onClick={() => decide('approved')}>
                        {busy === 'approved' ? <Loader2 className="animate-spin" /> : <Check />} {t('act.approve')}
                      </Button>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">{t('ap.noLogin')}</p>
                </motion.div>
              ) : (
                <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-4 text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                    className={`mx-auto mb-3 grid size-14 place-items-center rounded-full text-2xl ${v.state === 'approved' ? 'bg-green-100 text-green-700 dark:bg-green-400/15 dark:text-green-300' : 'bg-stone-200 text-stone-700 dark:bg-stone-500/20 dark:text-stone-300'}`}
                  >
                    {v.state === 'approved' ? <Check /> : <X />}
                  </motion.div>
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
  const { lang } = useI18n()
  return (
    <div className="space-y-3 rounded-2xl bg-muted p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">{v.downtime.name}</p>
        <StatusBadge d={{ status: v.downtime.status, attention_reason: '' }} />
      </div>
      <p className="text-sm text-muted-foreground">{f.range(v.downtime.start, v.downtime.end, true)}</p>
      {v.affected.length > 0 && (
        <ul className="space-y-1.5 border-t pt-3 text-sm">
          {v.affected.map((a, i) => (
            <li key={i} className="flex justify-between gap-3">
              {a.target}
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: a.color || '#a8a29e' }} />
                {(lang === 'he' && a.severity_he) || a.severity_en || a.severity}
              </span>
            </li>
          ))}
        </ul>
      )}
      {v.downtime.description && <p className="border-t pt-3 text-sm whitespace-pre-wrap">{v.downtime.description}</p>}
    </div>
  )
}
