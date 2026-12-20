const NUMERIC_PREFIX = /^\s*\d+\s*[-–—]\s*/

const nameParts = (name: string) => (name.replace(NUMERIC_PREFIX, '').trim() || name.trim()).split(/\s+/).filter(Boolean)

export const firstName = (name = '') => nameParts(name)[0] ?? ''

export function initials(name = '') {
  const parts = nameParts(name)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}
