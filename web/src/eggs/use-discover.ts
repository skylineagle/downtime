import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useNavigate } from 'react-router'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { EGGS, type EggId } from './catalog'
import { recordFind } from './egg-queries'

const TOAST_MS = 7000

export function useDiscover() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const user = useUser()
  const { t } = useI18n()

  return async (egg: EggId) => {
    if (!user) return
    const found = await recordFind(client, egg, user.id).catch(() => undefined)
    if (!found) return
    toast.success(t('egg.found', { n: found, total: EGGS.length }), {
      description: t(`egg.${egg}.name`),
      duration: TOAST_MS,
      action: { label: t('egg.breakRoom'), onClick: () => { navigate('/break-room'); return {} } },
    })
  }
}
