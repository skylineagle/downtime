import { expect, type Page } from '@playwright/test'

export async function login(page: Page, username = 'nperetz') {
  await page.goto('/login')
  await page.locator('#login-user').fill(username)
  await page.locator('#login-pass').fill('password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  // Directory invitees without a local password land on onboarding.
  await expect(page).toHaveURL(url => url.pathname === '/' || url.pathname === '/settings' && url.searchParams.has('welcome'))
  if (new URL(page.url()).pathname === '/settings') await page.goto('/')
}

/** Test-only hook: give an account an app password (people outside the directory). */
export async function setAppPassword(admin: Page, email: string, password: string) {
  const res = await admin.request.post('/api/e2e/password', { headers: await authHeaders(admin), data: { email, password } })
  expect(res.status()).toBe(204)
}

/** Sign in through the one form, with a username or email. */
export async function signIn(page: Page, username: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-user').fill(username)
  await page.locator('#login-pass').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

export async function mail(page: Page, address: string, subject = '') {
  type Message = { from?: { name: string, address: string }, to: string[], subject: string, html: string, text: string, attachments: string[] }
  let match: Message | undefined
  await expect.poll(async () => {
    const messages: Message[] = await (await page.request.get('http://127.0.0.1:18025')).json()
    match = messages.reverse().find(m => m.to.includes(address) && m.subject.includes(subject))
    return !!match
  }).toBe(true)
  return match!
}

export async function authHeaders(page: Page) {
  return { Authorization: await page.evaluate(() => JSON.parse(localStorage.getItem('pocketbase_auth')!).token) }
}

/** The "Needs you" card for a downtime, stepped to the front of the stack. */
export async function frontCard(page: Page, name: string) {
  const card = page.locator('.deck li[data-front]:not([inert])')
  await expect(card).toBeVisible()
  for (let i = 0; i < 60 && !(await card.innerText()).includes(name); i++)
    await page.locator('.deck-nav').getByRole('button').last().click()
  await expect(card).toContainText(name)
  return card
}

export async function setDuration(page: Page, id: 'duration' | 'rollback', minutes: number) {
  await page.locator(`#${id}`).selectOption(String(Math.floor(minutes / 60)))
  await page.locator(`#${id}-minutes`).selectOption(String(minutes % 60))
}
