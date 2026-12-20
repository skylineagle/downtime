import { useState } from 'react'

export function useNewest(latest?: string) {
  const [firstSeen, setFirstSeen] = useState(latest)
  if (firstSeen === undefined && latest !== undefined) setFirstSeen(latest)
  return (created: string) => firstSeen !== undefined && created > firstSeen
}
