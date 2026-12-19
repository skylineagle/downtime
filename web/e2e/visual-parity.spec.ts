import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { authHeaders, login } from './helpers'

const baseline = process.env.BASELINE_DIST

// A partial repaint can reuse edge pixels from a previous viewport.
test.use({ launchOptions: { args: ['--disable-partial-raster'] } })

async function capture(page: Page, route: string, plannerStep: number) {
  await page.goto(route, { waitUntil: 'networkidle' })
  expect(new URL(page.url()).pathname).toBe(route)
  await expect(page.locator('#root')).not.toBeEmpty()
  if (plannerStep) {
    await page.locator('#name').fill('Core firewall upgrade')
    for (let step = 1; step <= plannerStep; step++) {
      await page.locator('.formfoot .wnext').click()
      await expect(page.locator(`.wstep.is-edit[data-step="${step}"]`)).toBeVisible()
      if (step === 2) {
        await page.locator('.sysrow button.field').click()
        await page.locator('.pop input').fill('Core switch')
        await page.getByRole('option').filter({ hasText: 'Core switch' }).first().click()
      }
    }
    await page.mouse.move(0, 0)
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    })
    await page.waitForLoadState('networkidle')
  }
  await page.evaluate(async () => {
    await document.fonts.ready
    const frame = () => new Promise(requestAnimationFrame)
    const root = document.documentElement
    root.style.visibility = 'hidden'
    await frame()
    await frame()
    root.style.visibility = ''
    await frame()
    await frame()
  })
  return page.screenshot({ fullPage: true, animations: 'disabled' })
}

test('match the previous production build pixel for pixel', async ({ page }, info) => {
  test.skip(!baseline, 'Set BASELINE_DIST to a previous Vite build to compare screenshots')
  test.setTimeout(360_000)
  const now = Date.now()
  await page.clock.setFixedTime(new Date(now))
  const data = {
    name: 'Storage controller swap', status: 'pending', rollback_minutes: 45,
    start: new Date(now + 10 * 86400000), end: new Date(now + 10 * 86400000 + 10800000),
    purpose: 'Replace the controller.', meaning: 'Read only.',
  }
  await page.route('**/api/approve/sample', r => r.fulfill({ json: {
    language: 'en', kind: 'approve', state: 'pending', person: 'Reviewer',
    by: 'Planning', downtime: data, affected: [],
  } }))

  // Both builds use the same test server, session and data.
  let previous = false
  await page.route('**/*', r => {
    if (!previous) return r.fallback()
    const file = new URL(r.request().url()).pathname
    if (r.request().resourceType() === 'document') return r.fulfill({ path: path.join(baseline!, 'index.html') })
    if (file.startsWith('/assets/')) return r.fulfill({ path: path.join(baseline!, file) })
    return r.fallback()
  })

  async function compare(name: string, route: string, plannerStep = 0) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const lang of ['en', 'he']) {
        await page.evaluate(l => {
          localStorage.setItem('downtime.lang', l)
          localStorage.setItem('downtime.theme', l === 'he' ? 'dark' : 'light')
        }, lang)
        previous = true
        const before = await capture(page, route, plannerStep)
        previous = false
        const after = await capture(page, route, plannerStep)
        if (!before.equals(after)) {
          const label = `${name}-${lang}-${width}`
          await info.attach(label + '-before', { body: before, contentType: 'image/png' })
          await info.attach(label + '-after', { body: after, contentType: 'image/png' })
          expect.soft(false, label + ' differs from the baseline').toBe(true)
        }
      }
    }
  }

  await page.goto('/login')
  await compare('login', '/login')
  await page.evaluate(() => localStorage.removeItem('downtime.lang'))
  await login(page)
  const res = await page.request.post('/api/collections/downtimes/records', { headers: await authHeaders(page), data })
  expect(res.ok()).toBeTruthy()
  const detail = '/downtimes/' + (await res.json()).id
  await compare('home', '/')
  await compare('calendar', '/calendar')
  await compare('planner', '/downtimes/new')
  await compare('schedule', '/downtimes/new', 1)
  await compare('systems', '/downtimes/new', 2)
  await compare('people', '/downtimes/new', 3)
  await compare('detail', detail)
  await compare('edit', detail + '/edit')
  await compare('approval', '/approve/sample')
  for (const name of ['users', 'groups', 'settings']) await compare(name, '/' + name)
})
