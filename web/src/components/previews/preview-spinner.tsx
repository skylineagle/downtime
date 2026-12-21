import type { FC } from 'react'
import { Spinner } from '@/components/ui/spinner'

export const PreviewSpinner: FC = () => <div className="absolute inset-0 grid place-items-center text-(--mute)"><Spinner /></div>
