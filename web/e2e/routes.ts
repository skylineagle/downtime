import { appendFileSync, readFileSync, readdirSync } from 'node:fs'
import type { Response } from '@playwright/test'

// Use the app's route declarations so new endpoints appear as untested by default.
const routes: { method: string, path: string, pattern: RegExp }[] = []
for (const root of ['../server', '../server/pb_hooks']) {
  for (const file of readdirSync(root).filter(name => /\.(go|pb\.js)$/.test(name) && !name.endsWith('_test.go'))) {
    const source = readFileSync(root + '/' + file, 'utf8')
    for (const match of source.matchAll(/(?:routerAdd\("([A-Z]+)",\s*|\.([A-Z]+)\()"(\/api\/[^"]+)"/g)) {
      const path = match[3]
      // The SPA never calls the optional MCP transport. TestMCPTransport covers it.
      if (path === '/api/mcp') continue
      const pattern = new RegExp('^' + path.replace(/\{\w+\}/g, '[^/]+') + '$')
      routes.push({ method: match[1] || match[2], path, pattern })
    }
  }
}

export function recordRoute(response: Response) {
  const request = response.request()
  const path = new URL(response.url()).pathname
  const route = routes.find(r => r.method === request.method() && r.pattern.test(path))
  if (route && response.ok()) {
    // Only templates are persisted. Never store actual approval tokens or record IDs.
    appendFileSync('coverage/routes.txt', route.method + ' ' + route.path + '\n')
  }
}

export function routeSummary() {
  const hits = new Set(readFileSync('coverage/routes.txt', 'utf8').trim().split('\n'))
  const missed = routes.filter(r => !hits.has(r.method + ' ' + r.path))
  console.log('Custom browser API routes with a successful response: ' + (routes.length - missed.length) + '/' + routes.length)
  for (const r of missed) console.log('Missing', r.method, r.path)
  if (process.env.CI && (missed.length || !routes.length)) process.exitCode = 1
}
