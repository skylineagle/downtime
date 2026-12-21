import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export type AddFilesButtonProps = { over: boolean; onClick: () => void; className: string }

export const AddFilesButton: FC<AddFilesButtonProps> = ({ over, onClick, className }) => {
  const { t } = useI18n()
  return (
    <button type="button" onClick={onClick} title={t('attach.drop')} className={cn(`grid justify-items-center border-[1.5px]
      border-dashed px-4 text-[0.9375rem] text-(--mute) [transition:background_0.15s,border-color_0.15s] hover:bg-(--soft)
      hover:text-(--ink)`, over ? 'border-(--acc) bg-(--acc-soft)' : 'border-(--line2)', className)}>
      + {t('attach.add')}
    </button>
  )
}
