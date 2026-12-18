import { useSyncExternalStore } from 'react'
import { pb, type User } from './pb'

const subscribe = (cb: () => void) => pb.authStore.onChange(cb)
// LocalAuthStore.record re-parses localStorage on every read, so cache it per
// token+record change, otherwise useSyncExternalStore sees a new object each time.
let cacheKey: string | null = null
let cached: User | null = null
const snapshot = () => {
  const rec = pb.authStore.record as User | null
  const key = pb.authStore.token + '|' + (rec ? JSON.stringify(rec) : '')
  if (key !== cacheKey) {
    cacheKey = key
    cached = rec
  }
  return cached
}

export function useUser(): User | null {
  return useSyncExternalStore(subscribe, snapshot) as User | null
}

export const isAdmin = (u: User | null) => u?.role === 'admin'
/** Admins and viewers see every downtime. */
export const seesAll = (u: User | null) => u?.role === 'admin' || u?.role === 'viewer'

/** One sign-in: the server tries the directory (AD) first, then the app password. */
export async function login(username: string, password: string) {
  const res = await pb.send<{ token: string; record: User }>('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  })
  pb.authStore.save(res.token, res.record)
}

export async function setPassword(password: string) {
  const res = await pb.send<{ token: string; record: User }>('/api/me/password', {
    method: 'POST',
    body: { password },
  })
  pb.authStore.save(res.token, res.record)
}

/** Save changes to the signed-in user and keep the auth store in sync. */
export async function updateMe(data: Partial<User>) {
  const me = pb.authStore.record as User
  const rec = await pb.collection('users').update<User>(me.id, data)
  pb.authStore.save(pb.authStore.token, rec)
  return rec
}

/** Runs when someone else signs in, or the user signs out; not when their own profile or token changes. */
export function onAccountChange(cb: () => void) {
  let current = pb.authStore.record?.id
  pb.authStore.onChange((_token, record) => {
    if (record?.id === current) return
    current = record?.id
    cb()
  })
}

export const logout = () => pb.authStore.clear()
