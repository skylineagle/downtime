import { ClientResponseError } from 'pocketbase'

/** The most useful message from a PocketBase error, else the fallback. */
export function errorText(e: unknown, fallback: string) {
  if (e instanceof ClientResponseError) {
    const fields = Object.values(e.response?.data ?? {}) as { message?: string }[]
    return fields[0]?.message || e.response?.message || fallback
  }
  return fallback
}
