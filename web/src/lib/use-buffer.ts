import { use } from 'react'

const buffers = new WeakMap<Blob, Promise<ArrayBuffer>>()

/** A blob's bytes. Suspends until read; a failure reaches the error boundary. */
export function useBuffer(blob: Blob) {
  let buffer = buffers.get(blob)
  if (!buffer) buffers.set(blob, (buffer = blob.arrayBuffer()))
  return use(buffer)
}
