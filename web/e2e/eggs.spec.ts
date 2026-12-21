import { closePage, expect, extraPage, test, type Page } from './fixtures'
import { authHeaders, login } from './helpers'

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

const egg = (page: Page, name: string) => page.locator(`[role=dialog][data-egg=${name}]`)
const openMenu = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

async function leave(page: Page, name: string) {
  await expect(egg(page, name)).toBeVisible()
  await egg(page, name).getByRole('button', { name: 'Close', exact: true }).first().click()
  await expect(egg(page, name)).toHaveCount(0)
}

test('pressing the logo twice throws confetti and opens the break room', async ({ page }) => {
  await login(page, 'mcohen')
  await openMenu(page, 'Maya Cohen')
  await expect(page.getByRole('menuitem', { name: 'Break room' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.locator('.shell-brand').click()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.locator('.shell-brand').dblclick()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(1)
  await expect(page.getByText('Secret 1 of 6 found', { exact: true })).toBeVisible()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(0)

  await openMenu(page, 'Maya Cohen')
  await page.getByRole('menuitem', { name: 'Break room' }).click()
  await expect(page).toHaveURL('/break-room')
  await expect(page.locator('[data-tile]')).toHaveCount(1)
  await expect(page.locator('[data-hidden-tile]')).toHaveCount(5)
  await page.reload()
  await expect(page.locator('[data-tile=confetti]')).toBeVisible()
})

test('a run from the empty "Needs you" lands on the shared scoreboard', async ({ page, browser }) => {
  await page.route('**/api/collections/downtimes/records**', (route) => route.fulfill({ json: { page: 1, perPage: 500, totalItems: 0, totalPages: 0, items: [] } }))
  await login(page, 'mcohen')
  await page.getByRole('button', { name: 'Nothing needs you right now.' }).click()
  await egg(page, 'uptime').getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByTestId('final-score')).toBeVisible({ timeout: 40_000 })
  const score = await page.getByTestId('final-score').innerText()
  await expect(page.getByTestId('standings').locator('[data-me]')).toContainText(score)
  await leave(page, 'uptime')

  const omer = await extraPage(browser)
  await login(omer, 'okatz')
  await omer.goto('/break-room')
  await expect(omer.getByTestId('standings')).toContainText('Maya Cohen')
  await expect(omer.getByTestId('standings')).toContainText(score)
  await closePage(omer)
})

test('playing with the lights blows a fuse', async ({ page }) => {
  await login(page, 'mcohen')
  for (const mode of ['Dark mode', 'Light mode', 'Dark mode', 'Light mode']) {
    await openMenu(page, 'Maya Cohen')
    await page.getByRole('menuitem', { name: mode }).click()
  }
  await expect(egg(page, 'blackout')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(egg(page, 'blackout')).toHaveCount(0)
})

test('the code and the search both lead to five nines', async ({ page }) => {
  await login(page, 'mcohen')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const key of CODE) await page.keyboard.press(key)
  await leave(page, 'nines')

  const search = page.getByRole('searchbox')
  await search.fill('payroll')
  await search.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await search.fill('Five nines')
  await search.press('Enter')
  await egg(page, 'nines').getByRole('button', { name: 'Play', exact: true }).click()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('final-score')).toHaveText('0', { timeout: 15_000 })
  await leave(page, 'nines')
})

test('pressing Today over and over breaks the calendar', async ({ page }) => {
  await login(page, 'mcohen')
  await page.goto('/calendar')
  await page.getByRole('button', { name: 'Today', exact: true }).click({ clickCount: 5 })
  await leave(page, 'freeze')
  await expect(page).toHaveURL('/calendar')
})

test('holding a status plays that downtime\'s trailer', async ({ page }) => {
  await login(page)
  const start = Date.now() + 60 * 864e5
  const made = await page.request.post('/api/collections/downtimes/records', {
    headers: await authHeaders(page), data: { name: 'Trailer night', status: 'pending', start: new Date(start), end: new Date(start + 36e5) },
  })
  const { id } = await made.json() as { id: string }
  await page.goto('/downtimes/' + id)
  const status = page.locator('.big-st')
  await status.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await status.click({ delay: 1200 })
  await expect(egg(page, 'trailer')).toContainText('Trailer night')
  await egg(page, 'trailer').getByRole('button', { name: 'Roll the trailer' }).click()
  await expect(egg(page, 'trailer')).toContainText('Rollback may be required')
  await leave(page, 'trailer')
  await page.request.delete('/api/collections/downtimes/records/' + id, { headers: await authHeaders(page) })
})
