import { toast } from '@yusufceng1z/ding-react'
export type Milestone = 'plan' | 'review' | 'handoff'

// Only call after a successful write. A refreshed page never replays a milestone.
export function celebrate(kind: Milestone, title: string, detail?: string) {
  toast.success(title, {
    className: 'milestone-toast',
    description: detail,
    duration: 3200,
    id: `milestone-${kind}`,
  })
}
