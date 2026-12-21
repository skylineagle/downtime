import { useState, type FC } from 'react'
import { Sheet } from '@/components/bits'
import { Icon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { buttonRow, fieldGroup } from '@/components/ui/control-styles'
import { Textarea } from '@/components/ui/input'
import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import type { Downtime } from '@/lib/pb'
import { sendBackRequest, useAction } from '@/lib/queries'

export type SendBackSheetProps = {
  d: Downtime
  open: boolean
  onClose: () => void
}

export const SendBackSheet: FC<SendBackSheetProps> = ({ d, open, onClose }) => {
  const { t } = useI18n()
  const { run, pending } = useAction()
  const refresh = useRefreshDowntimes()
  const [note, setNote] = useState('')
  const name = firstName(d.expand?.creator?.name)
  const submit = async () => {
    if (!(await run('send-back', () => sendBackRequest(d.id, note.trim()), t('req.sentBackDone', { name })))) return
    refresh()
    onClose()
  }
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={t('req.sendBackTitle', { name })}>
      <p className="text-(--mute)">{t('req.sendBackText', { name })}</p>
      <label className={fieldGroup}>
        <span>{t('req.note')}</span>
        <Textarea rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('req.notePh')} />
      </label>
      <div className={buttonRow}>
        <Button type="button" variant="default" busy={pending} disabled={!note.trim()} onClick={() => void submit()}><Icon name="rollback" />{t('req.sendBack')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}
