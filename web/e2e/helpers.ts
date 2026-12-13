import { expect, type Page } from '@playwright/test'

export async function login(page: Page, username = 'nperetz') {
  await page.goto('/login')
  await page.locator('#ad-user').fill(username)
  await page.locator('#ad-pass').fill('password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  // Directory invitees without a local password land on onboarding.
  await expect(page).toHaveURL(url => url.pathname === '/' || url.pathname === '/settings' && url.searchParams.has('welcome'))
  if (new URL(page.url()).pathname === '/settings') await page.goto('/')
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
