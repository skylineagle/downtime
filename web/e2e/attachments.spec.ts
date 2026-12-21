import { expect, test } from './fixtures'
import { authHeaders, login, scheduleTomorrow } from './helpers'

const file = (name: string, content: string) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) })

test('attachments are added, previewed, downloaded, removed and kept private', async ({ page }) => {
  await login(page)
  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Downtime with files')
  await page.getByTestId('attachment-input').setInputFiles([
    file('hosts.csv', 'id,name\n007,core-sw-01\n'),
    file('נוהל.md', '# Rollback steps'),
    file('video.mp4', 'no'),
  ])
  await expect(page.getByText('Not added, the file type is not supported: video.mp4')).toBeVisible()
  await scheduleTomorrow(page)
  await page.getByRole('button', { name: /Who needs to know/ }).click()
  await page.getByRole('button', { name: 'Save as draft (no emails)' }).click()
  await expect(page).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  const url = page.url()

  const files = page.locator('.d-files')
  const dialog = page.getByRole('dialog')
  await expect(files.locator('li')).toHaveCount(2)
  await files.getByRole('button', { name: /hosts\.csv/ }).click()
  await expect(dialog.getByRole('cell', { name: '007' })).toBeVisible()
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download' }).click()
  expect((await download).suggestedFilename()).toBe('hosts.csv')
  await dialog.getByRole('button', { name: 'Next file' }).click()
  await expect(dialog.getByRole('heading', { name: 'Rollback steps' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  const listed = await (await page.request.get('/api/collections/downtime_attachments/records', { headers: await authHeaders(page) })).json()
  const [record] = listed.items
  expect((await page.request.get(`/api/files/downtime_attachments/${record.id}/${record.file}`)).status()).toBe(404)

  await page.goto(url + '/edit')
  await page.getByRole('button', { name: 'Edit Details' }).click()
  await page.getByRole('button', { name: 'Remove hosts.csv' }).click()
  await page.getByTestId('attachment-input').setInputFiles(file('fix.patch', '+ fixed'))
  const uploads = '**/api/collections/downtime_attachments/records'
  await page.route(uploads, (route) => route.request().method() === 'POST' ? route.abort() : route.continue())
  const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('downtime_attachments'))
  await page.getByRole('button', { name: 'Save as draft (no emails)' }).click()
  await failed
  await expect(page.getByRole('button', { name: 'Save as draft (no emails)' })).toBeEnabled()
  const kept = await (await page.request.get('/api/collections/downtime_attachments/records', { headers: await authHeaders(page) })).json()
  expect(kept.items.map((item: { name: string }) => item.name)).toContain('hosts.csv')
  await page.unroute(uploads)
  await page.getByRole('button', { name: 'Save as draft (no emails)' }).click()
  await expect(page).toHaveURL(url)
  await expect(files.locator('li')).toHaveCount(2)
  await expect(files).not.toContainText('hosts.csv')
})
