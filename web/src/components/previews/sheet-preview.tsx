import { useMemo, useState, type FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { useBuffer } from '@/lib/use-buffer'
import { parseWorkbook } from '@/lib/workbook'
import type { PreviewProps } from './preview-body'
import { SheetTable } from './sheet-table'

const SheetPreview: FC<PreviewProps> = ({ blob, name }) => {
  const { t } = useI18n()
  const buffer = useBuffer(blob)
  const sheets = useMemo(() => parseWorkbook(buffer, name), [buffer, name])
  const [selected, setSelected] = useState(0)
  const sheet = sheets[selected]
  return (
    <div className="absolute inset-0 flex flex-col bg-(--panel)">
      <div className="min-h-0 flex-1 overflow-auto"><SheetTable key={sheet.name} rows={sheet.rows} /></div>
      {sheet.cut && <p className="border-t border-(--line) px-4 py-1.5 text-[0.875rem] text-(--mute)">{t('attach.cut')}</p>}
      {sheets.length > 1 && (
        <div className="flex gap-0.5 overflow-x-auto border-t border-(--line) p-1.5">
          {sheets.map((entry, index) => (
            <button key={entry.name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}
              className="whitespace-nowrap rounded-[0.375rem] px-3 py-1 text-[0.875rem] aria-pressed:bg-(--ink) aria-pressed:text-(--bg)">
              {entry.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default SheetPreview
