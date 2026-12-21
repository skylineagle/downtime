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

/** Open one of the schedule's questions, unless it is already being asked. */
export async function ask(page: Page, question: 'day' | 'time' | 'length' | 'endDay' | 'endTime') {
  const blank = page.locator(`#schedule-${question}`)
  if (await blank.getAttribute('aria-expanded') !== 'true') await blank.click()
  await expect(blank).toHaveAttribute('aria-expanded', 'true')
}

export async function typeAnswer(page: Page, question: 'time' | 'length' | 'endTime', text: string) {
  await ask(page, question)
  await page.locator('#schedule-typed').fill(text)
  await page.locator('#schedule-typed').press('Enter')
}

export async function setDuration(page: Page, id: 'duration' | 'rollback', minutes: number) {
  if (id === 'duration') return typeAnswer(page, 'length', `${minutes}m`)
  await page.locator('#rollback').click()
  const popover = page.locator('[data-slot="popover-content"][data-state="open"]')
  await popover.getByRole('textbox').fill(`${minutes}m`)
  await page.keyboard.press('Enter')
  await expect(popover).toHaveCount(0)
}

/** Pick a day (yyyy-MM-dd), moving forward month by month. */
export async function pickDay(page: Page, question: 'day' | 'endDay', day: string) {
  await ask(page, question)
  const panel = page.locator('#schedule-question')
  const target = panel.locator(`[data-date="${day}"]`)
  for (let i = 0; i < 24 && !(await target.count()); i++) await panel.getByRole('button', { name: 'Next month' }).click()
  await target.click()
}

/** From the open Schedule step: tomorrow, 20:00 to 22:00. */
export async function fillSchedule(page: Page) {
  await page.locator('#schedule-question').getByRole('button', { name: 'Tomorrow', exact: true }).click()
  await page.locator('#schedule-question').getByRole('button', { name: '20:00', exact: true }).click()
  await page.locator('#schedule-question').getByRole('button', { name: /^2h/ }).click()
  await expect(page.locator('.rollback')).toBeVisible()
}

/** Fill the schedule of a new downtime and return to the details. */
export async function scheduleTomorrow(page: Page) {
  const steps = page.getByRole('navigation', { name: 'Steps' })
  await steps.getByRole('button', { name: /^Schedule/ }).click()
  await fillSchedule(page)
  await steps.getByRole('button', { name: /^Details/ }).click()
}
