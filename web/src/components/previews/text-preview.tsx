import { useMemo, type FC } from 'react'
import { decodeText, extensionOf } from '@/lib/attachments'
import { useI18n } from '@/lib/i18n'
import { useBuffer } from '@/lib/use-buffer'
import type { PreviewProps } from './preview-body'

const CHARACTERS = 300_000

function indentJson(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

const TextPreview: FC<PreviewProps> = ({ blob, name }) => {
  const { t } = useI18n()
  const buffer = useBuffer(blob)
  const text = useMemo(() => extensionOf(name) === 'json' ? indentJson(decodeText(buffer)) : decodeText(buffer), [buffer, name])
  return (
    <div className="absolute inset-0 overflow-auto bg-(--panel)">
      <pre className="m-0 whitespace-pre-wrap wrap-anywhere px-5 py-4 font-mono text-[0.8125rem] leading-[1.65]" dir="auto">{text.slice(0, CHARACTERS)}</pre>
      {text.length > CHARACTERS && <p className="px-5 pb-4 text-(--mute)">{t('attach.cut')}</p>}
    </div>
  )
}

export default TextPreview
