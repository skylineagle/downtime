import { toast } from '@yusufceng1z/ding-react'
import type { Milestone } from '@/components/milestone'

// Only call after a successful write. A refreshed page never replays a milestone.
export function celebrate(kind: Milestone, title: string, detail?: string) {
  toast.success(title, {
    className: 'milestone-toast',
    description: detail,
    duration: 3200,
    id: `milestone-${kind}`,
  })
}
