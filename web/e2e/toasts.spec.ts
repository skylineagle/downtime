import { test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login } from './helpers'

interface Frame { toasts: string[]; phases: string[]; settled: boolean; front: string; leaving: boolean }
declare global { interface Window { frames: Frame[] } }

const sample = (page: Page) => page.evaluate(() => {
  window.frames = []
  const read = () => {
    const toasts = [...document.querySelectorAll<HTMLElement>('.tst')]
    window.frames.push({
      toasts: toasts.map(toast => toast.querySelector('.tst-copy:not(.tst-ghost) .tst-title')?.textContent ?? ''),
      phases: toasts.map(toast => toast.dataset.phase ?? ''),
      settled: toasts.some(toast => toast.hasAttribute('data-settled')),
      front: document.querySelector('.deck li[data-front]:not([inert])')?.textContent ?? '',
      leaving: !!document.querySelector('.need-done'),
    })
    requestAnimationFrame(read)
  }
  read()
})
const frames = (page: Page) => page.evaluate(() => window.frames)
const mostToasts = (all: Frame[]) => Math.max(...all.map(frame => frame.toasts.length))

async function ask(page: Page, name: string, email: string, startMinutes: number) {
  const headers = await authHeaders(page)
  const post = async (url: string, data: object) => (await page.request.post(url, { headers, data })).json()
  const { users } = await post('/api/directory/ensure-users', { people: [{ email, emailOnly: true }] }) as { users: Record<string, string> }
  const start = Date.now() + startMinutes * 60_000
  const { id } = await post('/api/collections/downtimes/records', {
    name, status: 'pending', start: new Date(start), end: new Date(start + 3_600_000),
  }) as { id: string }
  await post('/api/collections/downtime_participants/records', { downtime: id, user: users[email], kind: 'approve' })
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await login(page)
})

test('one toast at a time, and an answered card waits for its toast', async ({ page }) => {
  const run = Date.now()
  const names = [`Toast one ${run}`, `Toast two ${run}`]
  for (const name of names) await ask(page, name, 'noa.peretz@corp.local', 2880)
  await page.goto('/')
  await sample(page)
  for (const name of names) {
    const card = await frontCard(page, name)
    await page.waitForTimeout(650)
    await card.getByRole('button', { name: 'Approve', exact: true }).click()
    await expect(page.locator('li.need').filter({ hasText: name })).toHaveCount(0)
  }
  await page.locator('.tst-action').filter({ hasText: 'Undo' }).click()
  await expect(page.locator('.tst-copy:not(.tst-ghost) .tst-title')).toContainText('Undone')
  await expect(page.locator('.deck li[data-front]:not([inert])')).toContainText(names[1])

  const all = await frames(page)
  expect(mostToasts(all)).toBe(1)
  const firstLeaving = all.find(frame => frame.leaving)!
  expect(firstLeaving.phases).toEqual(['open'])
  expect(firstLeaving.settled).toBe(true)
})

test('an undo toast closes by itself after eight seconds', async ({ page }) => {
  const name = `Toast timer ${Date.now()}`
  await ask(page, name, 'noa.peretz@corp.local', 2880)
  await page.goto('/')
  const card = await frontCard(page, name)
  await page.waitForTimeout(650)
  await card.getByRole('button', { name: 'Approve', exact: true }).click()
  const undo = page.locator('.tst[data-phase=open] .tst-action').filter({ hasText: 'Undo' })
  await expect(undo).toBeVisible()
  await page.waitForTimeout(6500)
  await expect(undo).toBeVisible()
  await expect(page.locator('.tst')).toHaveCount(0)
})

test('a cancelled downtime leaves the deck after its toast arrived', async ({ page }) => {
  const name = `Toast cancel ${Date.now()}`
  await ask(page, name, 'dana.levi@corp.local', -10)
  await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })
  await page.goto('/')
  const card = await frontCard(page, name)
  await page.waitForTimeout(650)
  await card.getByRole('button', { name: 'Cancel downtime', exact: true }).click()
  await sample(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel without emails' }).click()
  await expect(page.locator('li.need').filter({ hasText: name })).toHaveCount(0)
  const firstLeaving = (await frames(page)).find(frame => frame.leaving)!
  expect(firstLeaving.phases).toEqual(['open'])
  expect(firstLeaving.settled).toBe(true)
})

test('a slow save turns into the published toast', async ({ page }) => {
  const name = `Toast publish ${Date.now()}`
  await ask(page, name, 'dana.levi@corp.local', 2880)
  const headers = await authHeaders(page)
  const { items } = await (await page.request.get(`/api/collections/downtimes/records?perPage=1&filter=(name="${name}")`, { headers })).json() as { items: { id: string }[] }
  await page.request.patch('/api/collections/downtimes/records/' + items[0].id, { headers, data: { status: 'draft' } })
  await page.goto(`/downtimes/${items[0].id}/edit`)
  await page.route('**/api/collections/downtimes/records/**', async route => {
    if (route.request().method() === 'PATCH') await new Promise(resolve => setTimeout(resolve, 700))
    await route.continue()
  })
  await sample(page)
  await page.locator('button[data-send]').click()
  await expect(page.locator('.tst-copy:not(.tst-ghost) .tst-title')).toHaveText('Plan published')
  await expect(page.locator('.tst')).toHaveCount(0)
  const all = await frames(page)
  expect(all.some(frame => frame.toasts[0]?.startsWith('Saving downtime'))).toBe(true)
  expect(mostToasts(all)).toBe(1)
})
