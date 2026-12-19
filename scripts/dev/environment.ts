import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

export const root = path.resolve(import.meta.dirname, '../..')
export const stateFile = path.join(root, '.dev/environment.json')

const portNames = ['web', 'pocketbase', 'mailbox', 'smtp', 'replySmtp', 'replyImap'] as const
const firstPort = 20000
const blockSize = 10
const blockCount = 2000

export type Ports = Record<(typeof portNames)[number], number>

export type ServiceProcess = { pid: number; port: number }

export type Environment = {
  name: string
  supervisor: number
  ports: Ports
  urls: Record<string, string>
  aliases: string[]
  containers: string[]
  processes: ServiceProcess[]
}

export const output = (command: string, args: string[]) =>
  spawnSync(command, args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? ''

const digest = (text: string) => createHash('sha256').update(text).digest()

const toHostLabel = (text: string) => {
  const label = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return label.length <= 40 && label ? label : `${label.slice(0, 33)}-${digest(text).toString('hex').slice(0, 6)}`
}

export const environmentName = () => toHostLabel(output('git', ['branch', '--show-current']) || path.basename(root))

export const hostname = (environment: string, app: string) => (environment === 'main' ? app : `${environment}.${app}`)

const isFree = (port: number) =>
  new Promise<boolean>((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })

export const findPorts = async (): Promise<Ports> => {
  const preferredBlock = digest(root).readUInt32BE() % blockCount
  for (let attempt = 0; attempt < blockCount; attempt++) {
    const start = firstPort + ((preferredBlock + attempt) % blockCount) * blockSize
    const free = await Promise.all(portNames.map((_, index) => isFree(start + index)))
    if (free.every(Boolean)) {
      return Object.fromEntries(portNames.map((name, index) => [name, start + index])) as Ports
    }
  }
  throw new Error('No free block of dev ports')
}

export const readEnvironment = (): Environment | undefined =>
  existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, 'utf8')) as Environment) : undefined

const commandOf = (pid: number) => output('ps', ['-o', 'command=', '-p', String(pid)])

export const isRunning = (environment: Environment) => commandOf(environment.supervisor).includes('scripts/dev.ts')

export const ownsProcess = ({ pid, port }: ServiceProcess) => commandOf(pid).includes(String(port))
