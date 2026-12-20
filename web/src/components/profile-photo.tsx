import { useState, type FC } from 'react'
import { initials } from '@/lib/names'
import { pb, type User } from '@/lib/pb'

export type ProfilePhotoProps = {
  user: User | null
}

export const ProfilePhoto: FC<ProfilePhotoProps> = ({ user }) => {
  const [failedSource, setFailedSource] = useState('')
  const source = user?.avatar ? pb.files.getURL(user, user.avatar) : ''

  if (!source || source === failedSource) return initials(user?.name)

  return <img className="w-full min-h-0 aspect-square rounded-[50%] object-cover" src={source} alt="" onError={() => setFailedSource(source)} />
}
