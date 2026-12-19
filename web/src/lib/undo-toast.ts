import { toast } from '@yusufceng1z/ding-react'

const UNDO_MS = 8000

export interface UndoToastOptions {
  label: string
  description?: string
  onUndo: () => void
}

export const undoToast = (title: string, { label, description, onUndo }: UndoToastOptions) =>
  toast.success(title, {
    description,
    duration: UNDO_MS,
    action: {
      label,
      onClick: () => {
        onUndo()
        return {}
      },
    },
  })
