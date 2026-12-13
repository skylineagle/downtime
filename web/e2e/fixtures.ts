import { recordRoute } from './routes'
import { test as base, type Browser, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

export { expect, type Page } from '@playwright/test'

async function track(page: Page) {
  if (!process.env.E2E_COVERAGE) return page
  page.on('response', recordRoute)
  await page.exposeFunction('__saveCounters', (json: string) => {
    if (json) writeFileSync('.nyc_output/' + randomUUID() + '.json', json)
  })
  await page.addInitScript(() => {
    const target = window as Window & { __coverage__?: unknown, __saveCounters?: (data: string) => Promise<void> }
    window.addEventListener('beforeunload', () => {
      if (target.__coverage__) void target.__saveCounters?.(JSON.stringify(target.__coverage__))
    })
  })
  return page
}

export const test = base.extend({
  page: async ({ page }, runTest) => {
    await runTest(await track(page))
    await flush(page)
  },
})

export async function extraPage(browser: Browser) {
  return track(await browser.newPage())
}

export async function flush(page: Page) {
  if (!process.env.E2E_COVERAGE || page.isClosed()) return
  const json = await page.evaluate(() => JSON.stringify(Reflect.get(window, '__coverage__')))
  if (json) writeFileSync('.nyc_output/' + randomUUID() + '.json', json)
}

export async function closePage(page: Page) {
  await flush(page)
  await page.close()
}
export { track }
