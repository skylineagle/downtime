import { expect, test } from './fixtures'
import { authHeaders, login } from './helpers'

const accountName = '123 - דנה לוי'
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpEwQAAAABJRU5ErkJggg==', 'base64')

test('profile shows clean initials and greeting, then the stored photo, and falls back when it fails', async ({ page }) => {
  await login(page, 'dlevi')
  const headers = await authHeaders(page)
  const id: string = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth')!).record.id)
  const update = async (multipart: Record<string, string | { name: string, mimeType: string, buffer: Buffer }>) => {
    const response = await page.request.patch(`/api/collections/users/records/${id}`, { headers, multipart })
    expect(response.ok()).toBe(true)
    const record = await response.json()
    await page.evaluate(updated => {
      const auth = JSON.parse(localStorage.getItem('pocketbase_auth')!)
      localStorage.setItem('pocketbase_auth', JSON.stringify({ ...auth, record: updated }))
    }, record)
    await page.reload()
  }
  const profile = page.locator('.shell-account button.avatar')

  try {
    await update({ name: accountName })
    await expect(profile).toHaveText('דל')
    await expect(profile).toHaveAccessibleName(accountName)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('דנה')
    await expect(page.getByRole('heading', { level: 1 })).not.toContainText('123')

    await update({ avatar: { name: 'photo.png', mimeType: 'image/png', buffer: pixel } })
    await expect(profile.locator('img')).toHaveJSProperty('naturalWidth', 1)

    await page.route('**/api/files/**', route => route.abort())
    await page.reload()
    await expect(profile).toHaveText('דל')
  } finally {
    await update({ name: 'Dana Levi', avatar: '' })
  }
})
