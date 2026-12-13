import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:18090'
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  use: { baseURL, trace: 'retain-on-failure', actionTimeout: 10000, reducedMotion: 'reduce' },
  webServer: {
    command: 'bash e2e/start.sh',
    url: baseURL + '/api/health',
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
