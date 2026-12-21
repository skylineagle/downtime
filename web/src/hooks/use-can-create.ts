import { isAdmin, useUser } from '@/lib/auth'
import { useAppSettings } from '@/lib/queries'

export function useCanCreate() {
  const user = useUser()
  const { data, isPending } = useAppSettings(!!user)
  const admin = isAdmin(user)
  return { canCreate: admin || (!!user && data?.user_requests !== false), checking: !admin && isPending }
}
