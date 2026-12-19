import { toast, Toaster } from '@yusufceng1z/ding-react'
import { useI18n } from '@/lib/i18n'

const labels = {
  en: { region: 'Notifications', dismiss: 'Dismiss notification' },
  he: { region: 'התראות', dismiss: 'סגירת התראה' },
}

toast.configure({ held: 'replace' })

export function AppToaster() {
  const { lang } = useI18n()
  return <Toaster position="top-center" labels={labels[lang]} />
}
