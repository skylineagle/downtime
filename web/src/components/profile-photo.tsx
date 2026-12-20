import { useState, type FC } from 'react'
import { initials } from '@/lib/names'
import { pb, type User } from '@/lib/pb'

export type ProfilePhotoProps = {
  user: User | null
}

export const ProfilePhoto: FC<ProfilePhotoProps> = ({ user }) => {
  const [failedSource, setFailedSource] = useState('')
  const [loadedSource, setLoadedSource] = useState('')
  const source = user?.avatar ? pb.files.getURL(user, user.avatar) : ''

  if (!source || source === failedSource) return initials(user?.name)

  return <img className={`w-full min-h-0 aspect-square rounded-[50%] object-cover [transition:opacity_0.2s] ${source === loadedSource ? '' : 'opacity-0'}`} src={source} alt=""
    onLoad={() => setLoadedSource(source)} onError={() => setFailedSource(source)} />
}
