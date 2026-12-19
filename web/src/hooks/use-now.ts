import { useEffect, useState } from 'react'

/**
 * The current time, refreshed when one of these moments passes, so a page left
 * open doesn't keep offering something that is over. Empty dates are ignored.
 */
export function useNow(...moments: (string | undefined)[]) {
  const [now, setNow] = useState(Date.now)
  const next = Math.min(...moments.map((m) => (m ? new Date(m).getTime() : NaN)).filter((m) => m > now))
  useEffect(() => {
    if (!Number.isFinite(next)) return
    // Long waits are cut short: timers overflow past 24 days and drift while a laptop sleeps.
    const id = setTimeout(() => setNow(Date.now()), Math.min(Math.max(next - Date.now(), 0) + 50, 60_000))
    return () => clearTimeout(id)
  }, [next, now])
  return now
}
