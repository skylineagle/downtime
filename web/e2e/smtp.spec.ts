import { expect, test } from './fixtures'
import { authHeaders, login, mail } from './helpers'

const endpoint = '/api/settings/smtp-test'
const adminEmail = 'noa.peretz@corp.local'

test('sends an SMTP test from Settings only to the signed-in admin', async ({ page }) => {
  await login(page)
  await page.goto('/settings?tab=smtp')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'SMTP test' }) })
  await expect(card.getByText(adminEmail)).toBeVisible()
  await page.route(endpoint, route => route.continue({
    postData: { to: 'other@corp.local' },
  }))

  await card.getByRole('button', { name: 'Send test email' }).click()
  await expect(card.getByRole('status')).toHaveText('The SMTP server accepted the test email. Check your inbox.')
  const message = await mail(page, adminEmail, 'בדיקת SMTP של Downtime')
  expect(message.to).toEqual([adminEmail])
  expect(message.from).toMatchObject({ name: 'Downtime', address: 'support@example.com' })
  expect(message.text).toContain('שרת ה-SMTP המוגדר')
  expect(message.html).toContain('dir="rtl"')
})

test('rejects unauthenticated and non-admin SMTP tests', async ({ page }) => {
  expect((await page.request.post(endpoint)).status()).toBe(401)
  await login(page, 'okatz')
  await page.goto('/settings?tab=smtp')
  await expect(page.getByRole('heading', { name: 'SMTP test' })).toHaveCount(0)
  expect((await page.request.post(endpoint, { headers: await authHeaders(page) })).status()).toBe(403)
})

test('reports disabled SMTP and relay failures with safe retry guidance', async ({ page }) => {
  await login(page)
  await page.goto('/settings?tab=smtp')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'SMTP test' }) })
  const send = card.getByRole('button', { name: 'Send test email' })

  await page.route(endpoint, route => route.fulfill({ status: 503, json: { code: 'smtp_disabled' } }), { times: 1 })
  await send.click()
  await expect(card.getByRole('status')).toHaveText(/SMTP is disabled.*Mail settings/)

  await page.route(endpoint, route => route.fulfill({ status: 502, json: { code: 'smtp_failed' } }), { times: 1 })
  await send.click()
  await expect(card.getByRole('status')).toHaveText(/Could not send the test email.*try again/)
  await expect(send).toBeEnabled()
})
