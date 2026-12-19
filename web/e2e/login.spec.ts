import { expect, test } from './fixtures'
import { authHeaders, login, setAppPassword, signIn } from './helpers'

test('sign-in adapts to a small phone, Hebrew and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.getByRole('tab')).toHaveCount(0)
  for (const input of ['#login-user', '#login-pass']) await expect(page.locator(input)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'עברית' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByLabel('שם משתמש או מייל')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByLabel('סיסמה')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('one form signs in directory people and app accounts, with one generic error', async ({ page, browser }) => {
  // Seed an external account with an app password through an admin.
  await login(page)
  const res = await page.request.post('/api/directory/ensure-users', {
    headers: await authHeaders(page),
    data: { people: [{ email: 'contractor@example.com', emailOnly: true }] },
  })
  expect(res.ok()).toBe(true)
  await setAppPassword(page, 'contractor@example.com', 'contractor-pass-1')

  const guest = await browser.newPage()
  for (const [user, pass] of [['contractor@example.com', 'wrong-one'], ['nobody@example.com', 'password'], ['dlevi', 'nope']]) {
    await signIn(guest, user, pass)
    await expect(guest.locator('p.err')).toHaveText('Wrong username or password.')
    await expect(guest).toHaveURL('/login')
  }
  await signIn(guest, 'Contractor@Example.com', 'contractor-pass-1')
  await expect(guest).toHaveURL('/')
  expect(await guest.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth')!).record.email)).toBe('contractor@example.com')
  await guest.close()
})
