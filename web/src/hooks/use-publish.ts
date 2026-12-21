import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { celebrate } from '@/lib/celebrate'
import { useI18n } from '@/lib/i18n'
import { pb, type Downtime } from '@/lib/pb'
import { useAction } from '@/lib/queries'

export function usePublish(d: Downtime) {
  const { t } = useI18n()
  const { run, pending } = useAction()
  const refresh = useRefreshDowntimes()
  const publish = async () => {
    if (!(await run('publish', () => pb.collection('downtimes').update(d.id, { status: 'pending' })))) return
    celebrate('plan', t('stamp.plan'), d.name)
    refresh()
  }
  return { publish, publishing: pending }
}
