import { pb, type DirectoryGroup, type Group } from '@/lib/pb'

export const searchOutlookGroups = (query: string) =>
  pb.send<DirectoryGroup[]>('/api/directory/groups', { query: { q: query } })

/** Links the group behind an address and syncs its members. Null when the address isn't a group. */
export const linkOutlookGroup = (email: string) =>
  pb.send<Group | null>('/api/groups/link', { method: 'POST', body: { email } })
