import type { RecordModel } from 'pocketbase'
import type { User } from './pb'

export interface Attachment extends RecordModel {
  downtime: string
  file: string
  name: string
  size: number
  uploader?: string
  created: string
  expand?: { uploader?: User }
}

export type AttachmentFile = { key: string; name: string; size: number } & ({ saved: Attachment; added?: never } | { added: File; saved?: never })

export type FileKind = 'image' | 'pdf' | 'word' | 'slides' | 'sheet' | 'markdown' | 'text' | 'download'

const EXTENSIONS: Record<FileKind, readonly string[]> = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'svg'],
  pdf: ['pdf'],
  word: ['docx'],
  slides: ['pptx'],
  sheet: ['xlsx', 'xlsm', 'xls', 'csv', 'tsv'],
  markdown: ['md', 'markdown'],
  text: ['txt', 'json', 'ndjson', 'log', 'xml', 'yaml', 'yml', 'toml', 'ini', 'conf', 'cfg', 'properties', 'sql', 'sh', 'ps1', 'bat', 'py', 'js', 'ts', 'css', 'html', 'htm',
    'rst', 'tex', 'diff', 'patch', 'env', 'reg', 'cmd', 'vbs', 'psm1', 'jsx', 'tsx', 'scss', 'go', 'rs', 'java', 'cs', 'c', 'h', 'cpp', 'rb', 'php', 'tf', 'hcl'],
  download: ['doc', 'ppt'],
}

const KINDS = new Map(Object.entries(EXTENSIONS).flatMap(([kind, extensions]) => extensions.map((extension) => [extension, kind as FileKind] as const)))

export const ACCEPTED_FILES = [...KINDS.keys()].map((extension) => `.${extension}`).join(',')

export const extensionOf = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase()

export const fileKind = (name: string) => KINDS.get(extensionOf(name))

export function formatSize(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB']
  const step = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(bytes, 1)) / 10))
  const value = bytes / 1024 ** step
  return `${value < 10 && step > 1 ? value.toFixed(1) : Math.round(value)} ${units[step]}`
}

export const savedFile = (attachment: Attachment): AttachmentFile => ({ key: attachment.id, name: attachment.name, size: attachment.size, saved: attachment })

export function decodeText(buffer: ArrayBuffer) {
  const [first, second] = new Uint8Array(buffer.slice(0, 2))
  if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(buffer)
  if (first === 0xfe && second === 0xff) return new TextDecoder('utf-16be').decode(buffer)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1255').decode(buffer)
  }
}
