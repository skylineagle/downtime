import { expect, test } from './fixtures'

test('sign-in adapts to a small phone, Hebrew and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.locator('img[src="/twilight.svg"]')).toHaveJSProperty('complete', true)
  await expect.poll(() => page.locator('img[src="/twilight.svg"]').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  for (const [tab, input] of [['Work account', '#ad-user'], ['Email code', '#otp-email'], ['App password', '#pw-email']]) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    await expect(page.locator(input)).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('tabpanel').getByRole('button')).toBeInViewport({ ratio: 1 })
  }
  await page.getByRole('button', { name: 'עברית' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('tab', { name: 'סיסמת האתר' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#pw-email')).toHaveAttribute('dir', 'ltr')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('email sign-in is the default when Windows authentication is unavailable', async ({ page }) => {
  await page.route('**/api/auth/methods-extra', route => route.fulfill({ json: { ad: false } }))
  await page.goto('/login')
  await expect(page.getByRole('tab', { name: 'Email code' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Work account' })).toHaveCount(0)
  await expect(page.locator('#otp-email')).toBeVisible()
  await page.getByRole('tab', { name: 'App password' }).click()
  await expect(page.locator('#pw-pass')).toBeVisible()
})
