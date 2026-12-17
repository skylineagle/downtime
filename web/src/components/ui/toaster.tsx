import { Toaster } from '@yusufceng1z/ding-react'
import { useI18n } from '@/lib/i18n'

const labels = {
  en: { region: 'Notifications', dismiss: 'Dismiss notification' },
  he: { region: 'התראות', dismiss: 'סגירת התראה' },
}

export function AppToaster() {
  const { lang, dir } = useI18n()
  return <Toaster position={dir === "rtl" ? "bottom-right" : "bottom-left"} labels={labels[lang]} />
}
