import { expect, test, type Page } from './fixtures'
import { login } from './helpers'

test.use({ reducedMotion: 'no-preference' })

async function indicatorOffset(page: Page, container: string, selected: string) {
  return page.locator(container).evaluate((element, state) => {
    const indicator = element.querySelector('[data-slot=sliding-indicator]')!.getBoundingClientRect()
    const target = element.querySelector(state)!.getBoundingClientRect()
    return Math.max(Math.abs(indicator.x - target.x), Math.abs(indicator.width - target.width))
  }, selected)
}

test('slides the navigation pill under the current page in both reading directions', async ({ page }) => {
  await login(page)
  for (const language of ['en', 'he']) {
    await page.evaluate((value) => localStorage.setItem('downtime.lang', value), language)
    await page.goto('/')
    await expect.poll(() => indicatorOffset(page, '.switchboard', '[aria-current=page]')).toBeLessThan(1)
    const start = await page.locator('.switchboard [data-slot=sliding-indicator]').boundingBox()
    await page.locator('.switchboard a[href="/settings"]').click()
    await expect(page.locator('.switchboard a[href="/settings"]')).toHaveAttribute('aria-current', 'page')
    await expect.poll(() => indicatorOffset(page, '.switchboard', '[aria-current=page]')).toBeLessThan(1)
    const end = await page.locator('.switchboard [data-slot=sliding-indicator]').boundingBox()
    expect(end!.x > start!.x).toBe(language === 'en')
  }
})

test('keeps a busy button at its size and name until the answer arrives', async ({ page }) => {
  await page.goto('/login')
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/auth/login', async (route) => {
    await held
    await route.fallback()
  })
  await page.locator('#login-user').fill('nperetz')
  await page.locator('#login-pass').fill('wrong')
  const submit = page.getByRole('button', { name: 'Sign in', exact: true })
  const idle = await submit.boundingBox()
  await submit.click()
  await expect(submit).toHaveAttribute('aria-busy', 'true')
  await expect(submit).toBeDisabled()
  await expect.poll(async () => (await submit.boundingBox())?.width).toBe(idle!.width)
  release()
  await expect(submit).toBeEnabled()
  await expect(submit).not.toHaveAttribute('aria-busy')
  await expect(page.locator('p[role=alert]')).toHaveText('Wrong username or password.')
})

test('removes a leaving chip from the accessibility tree at once', async ({ page }) => {
  await login(page)
  await page.goto('/settings')
  const remove = page.locator('.chip .x')
  const before = await remove.count()
  await remove.first().click()
  await expect(page.locator('.chip:not([inert])')).toHaveCount(before - 1)
  await expect(page.locator('.chip')).toHaveCount(before - 1)
})

test('drops movement for people who ask for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(page)
  const properties = await page.locator('.switchboard [data-slot=sliding-indicator]').evaluate((element) => getComputedStyle(element).transitionProperty)
  expect(properties).not.toContain('transform')
  expect(properties).not.toContain('width')
})

test('people search shows progress until the directory answers', async ({ page }) => {
  await login(page)
  await page.goto('/groups')
  await page.getByRole('button', { name: 'Link an Outlook group…' }).click()
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/directory/**', async (route) => {
    await held
    await route.fallback()
  })
  const progress = page.locator('[data-slot=search-progress]')
  await expect(progress).not.toHaveAttribute('data-busy')
  await page.getByRole('dialog').getByRole('searchbox').fill('network')
  await expect(progress).toHaveAttribute('data-busy', 'true')
  release()
  await expect(progress).not.toHaveAttribute('data-busy')
})
