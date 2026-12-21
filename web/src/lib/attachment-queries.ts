import { useQuery } from '@tanstack/react-query'
import type { Attachment, AttachmentFile } from './attachments'
import { pb } from './pb'
import { useRealtime } from './queries'

export function useAttachments(downtimeId: string | undefined) {
  useRealtime(['downtime_attachments'], [['attachments', downtimeId ?? '']])
  return useQuery({
    queryKey: ['attachments', downtimeId ?? ''],
    enabled: !!downtimeId,
    queryFn: () => pb.collection('downtime_attachments').getFullList<Attachment>({
      filter: pb.filter('downtime = {:id}', { id: downtimeId }), sort: 'created,id', expand: 'uploader',
    }),
  })
}

async function fetchFile(attachment: Attachment, thumb?: string) {
  const token = await pb.files.getToken()
  const response = await fetch(pb.files.getURL(attachment, attachment.file, { token, thumb }))
  if (!response.ok) throw new Error(`Couldn't load ${attachment.name}: ${response.status}`)
  return response.blob()
}

export function useAttachmentBlob({ saved, added }: AttachmentFile, thumb?: string) {
  const query = useQuery({
    queryKey: ['attachment-file', saved?.id, thumb ?? ''],
    enabled: !!saved,
    staleTime: Infinity,
    gcTime: 60_000,
    queryFn: () => fetchFile(saved!, thumb),
  })
  return { blob: added ?? query.data, failed: query.isError }
}

export async function uploadAttachment(downtime: string, file: File, uploader: string) {
  return pb.collection('downtime_attachments').create<Attachment>({ downtime, file, name: file.name, size: file.size, uploader })
}
