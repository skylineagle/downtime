import { closePage, extraPage, test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login, setDuration } from './helpers'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const LIST = '**/api/collections/downtimes/records?*'
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })
}

async function create(page: Page, data: Record<string, unknown>, approver?: string) {
  const headers = await authHeaders(page)
  const post = async (url: string, body: unknown) => {
    const res = await page.request.post(url, { headers, data: body })
    expect(res.ok()).toBeTruthy()
    return res.json()
  }
  const { id } = await post('/api/collections/downtimes/records', { status: 'draft', ...data }) as { id: string }
  if (approver) {
    const { users } = await post('/api/directory/ensure-users', { people: [{ email: approver, emailOnly: true }] }) as { users: Record<string, string> }
    await post('/api/collections/downtime_participants/records', { downtime: id, user: users[approver], kind: 'approve' })
  }
  return id
}
const inMinutes = (n: number) => new Date(Date.now() + n * 60_000)

test('switching accounts never shows the previous account’s downtimes', async ({ page }) => {
  await login(page)
  const name = 'Only the admin sees this'
  await create(page, { name, start: inMinutes(600), end: inMinutes(660) })
  await page.goto('/')
  await button(page, 'All').or(page.getByRole('tab', { name: 'All' })).click()
  await expect(page.getByText(name)).toBeVisible()
  // Sign out inside the app, without a reload, then hold the next account's list back.
  await page.locator('.shell-bar').getByRole('button', { name: /Noa/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route(LIST, async route => { await held; await route.continue() })
  await page.locator('#login-user').fill('dlevi')
  await page.locator('#login-pass').fill('password')
  await button(page, 'Sign in').click()
  await expect(page).not.toHaveURL(/login/)
  await page.getByRole('link', { name: /Downtimes|Home/ }).first().click()
  await expect(page.getByRole('heading', { name: /Dana/ })).toBeVisible()
  await expect(page.locator('.stat b').first()).toHaveText('–')
  await expect(page.locator('.rows .row, li.need')).toHaveCount(0)
  await expect(page.getByText('Nothing needs you right now.')).toHaveCount(0)
  release()
  await expect(page.locator('.stat b').first()).not.toHaveText('–')
  await page.getByRole('tab', { name: 'All' }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

test('an open page starts over when another tab switches accounts', async ({ page }) => {
  await login(page)
  const name = 'Admin draft in an open tab'
  await create(page, { name, start: inMinutes(600), end: inMinutes(660) })
  await page.goto('/')
  await page.getByRole('tab', { name: 'Drafts' }).click()
  await expect(page.getByText(name)).toBeVisible()
  const other = await page.context().newPage()
  const res = await other.request.post('/api/auth/login', { data: { username: 'dlevi', password: 'password' } })
  const session = await res.json() as { token: string, record: unknown }
  await other.goto('/api/health')
  await other.evaluate(s => localStorage.setItem('pocketbase_auth', s), JSON.stringify(session))
  await expect(page.getByRole('heading', { name: /Dana/ })).toBeVisible()
  await page.getByRole('tab', { name: 'All' }).click()
  await expect(page.getByText(name)).toHaveCount(0)
  await other.close()
})

test('a failed load says so instead of "nothing needs you", and recovers', async ({ page }) => {
  await login(page)
  const id = await create(page, { name: 'Survives an outage', start: inMinutes(600), end: inMinutes(660) })
  const fail = (url: string) => page.route(url, route => route.fulfill({ status: 500, json: {} }))
  await fail('**/api/collections/*/records*')
  await fail('**/api/collections/*/records/*')
  await page.goto('/')
  await expect(page.getByText(/Couldn't load the schedule/)).toBeVisible()
  await expect(page.getByText('Nothing needs you right now.')).toHaveCount(0)
  await expect(page.getByText('Nothing coming up.')).toHaveCount(0)
  await expect(page.locator('.stat b').first()).toHaveText('–')
  await shot(page, 'load-failed')
  for (const path of ['/calendar', '/groups', '/users', '/downtimes/' + id]) {
    await page.goto(path)
    await expect(page.getByText(/Couldn't load this/)).toBeVisible()
    await expect(page.getByText(/Nothing planned|was deleted|No groups/)).toHaveCount(0)
  }
  await page.unrouteAll()
  await button(page, 'Try again').click()
  await expect(page.getByRole('heading', { name: 'Survives an outage' })).toBeVisible()
  // A later failure keeps what was loaded, and says how old it is.
  await page.goto('/')
  await expect(page.getByText('Nothing needs you right now.').or(page.locator('li.need').first())).toBeVisible()
  await fail(LIST)
  await create(page, { name: 'Triggers a refresh', start: inMinutes(600), end: inMinutes(660) })
  await expect(page.getByText(/Couldn't refresh\. This is from Today/)).toBeVisible()
  await expect(page.locator('.stat b').first()).not.toHaveText('–')
})

test('a missing start or duration is kept, explained, and blocks every way forward', async ({ page }) => {
  await login(page)
  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Typo in the time')
  await button(page, 'Next').click()
  const date = page.locator('#starts')
  const start = page.locator('#start-time')
  const duration = page.locator('#duration')
  const result = page.locator('.schedule-result')
  const error = page.locator('#time-error')
  const steps = page.getByRole('navigation', { name: 'Steps' })
  await start.clear()
  await expect(start).toHaveAttribute('aria-describedby', 'time-error')
  await expect(error).toHaveText('Enter a valid start date and time.')
  await shot(page, 'bad-time')
  await button(page, 'Next').click()
  await expect(start).toBeFocused()
  await steps.getByRole('button', { name: /^Who needs/ }).click()
  await expect(start).toBeVisible()
  // Going back and returning doesn't quietly restore the old time either.
  await steps.getByRole('button', { name: /^Details/ }).click()
  await button(page, 'Next').click()
  await expect(start).toHaveValue('')
  // Changing the day keeps the missing time on screen.
  const day = await page.evaluate(() => { const d = new Date(Date.now() + 5 * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  await date.fill(day)
  await expect(start).toHaveValue('')
  await start.fill('21:15')
  await expect(error).toHaveCount(0)
  await expect(date).toHaveValue(day)
  await expect(result).toContainText('23:15')
  // An empty date is an error too.
  await date.clear()
  await expect(error).toBeVisible()
  await expect(date).toHaveAttribute('aria-invalid', 'true')
  await date.fill(day)
  await setDuration(page, 'duration', 0)
  await expect(error).toHaveText('Choose a duration longer than zero.')
  await setDuration(page, 'duration', 60)
  await expect(error).toHaveCount(0)
  await button(page, 'Next').click()
  await steps.getByRole('button', { name: /^Who needs/ }).click()
  await button(page, 'Save as draft (no emails)').click()
  await expect(page).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  await expect(page.locator('.win')).toContainText(/21:15.*22:15/)

  // Same rules when editing, where Save is always on screen.
  const url = page.url()
  await page.goto(url + '/edit')
  await button(page, 'Edit Schedule').click()
  await expect(start).toHaveValue('21:15')
  await expect(duration).toHaveValue('1')
  await start.clear()
  await button(page, 'Save as draft (no emails)').click()
  await expect(error).toBeVisible()
  await expect(page).toHaveURL(url + '/edit')
})

test('an ended window can only be rescheduled or cancelled, and a late start asks first', async ({ page, browser }) => {
  await login(page)
  const tick = async () => expect((await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })).status()).toBe(204)
  const over = await create(page, { name: 'Window is over', status: 'pending', start: inMinutes(-120), end: inMinutes(-60) }, 'dana.levi@corp.local')
  const open = await create(page, { name: 'Window is open', status: 'pending', start: inMinutes(-10), end: inMinutes(50) }, 'dana.levi@corp.local')
  await tick()

  await page.goto('/downtimes/' + over)
  await expect(page.getByText('The window ended with 0 of 1 approvals. It never started.')).toBeVisible()
  await expect(page.locator('.choice')).toHaveCount(2)
  await expect(button(page, 'Record answer')).toHaveCount(0)
  await shot(page, 'ended')
  const dana = await extraPage(browser)
  await login(dana, 'dlevi')
  await frontCard(dana, 'Window is open')
  await expect(dana.locator('li.need').filter({ hasText: 'Window is over' })).toHaveCount(0)
  await dana.goto('/downtimes/' + over)
  await expect(dana.getByRole('heading', { name: 'Window is over' })).toBeVisible()
  await expect(button(dana, 'Approve')).toHaveCount(0)
  await closePage(dana)

  await page.goto('/downtimes/' + open)
  await page.locator('.choice', { hasText: 'Start anyway' }).click()
  await expect(page.getByRole('dialog')).toContainText(/Start now, \d+m before the window ends/)
  await shot(page, 'late-start')
  await button(page, 'Start now').click()
  await expect(page.getByText('An admin chose to go ahead without all the approvals.')).toBeVisible()
  await expect(page.locator('.tst-action').filter({ hasText: 'Undo' })).toHaveCount(0)
  await tick()
  await page.reload()
  await expect(page.getByText('In progress', { exact: true }).first()).toBeVisible()
})

test('a page left open retires its choices when the window ends', async ({ page }) => {
  await login(page)
  const id = await create(page, { name: 'Ends while open', status: 'pending', start: inMinutes(-10), end: inMinutes(50) }, 'dana.levi@corp.local')
  await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })
  await page.clock.install()
  await page.goto('/downtimes/' + id)
  await expect(page.locator('.choice', { hasText: 'Start anyway' })).toBeVisible()
  await page.clock.runFor(51 * 60_000)
  await expect(page.locator('.choice', { hasText: 'Start anyway' })).toHaveCount(0)
  await expect(page.getByText(/It never started/)).toBeVisible()
})

for (const lang of ['en', 'he'] as const) {
  test(`calendar shows work continuing into a day, by keyboard (${lang})`, async ({ page }) => {
    await login(page)
    // Wednesday evening to Saturday morning of the second week of next month.
    const [from, to, midnight] = await page.evaluate(() => {
      const d = new Date()
      d.setMonth(d.getMonth() + 1, 8)
      while (d.getDay() !== 3) d.setDate(d.getDate() + 1)
      const at = (days: number, h: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, 30).toISOString()
      return [at(0, 21), at(3, 5), new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3).toISOString()]
    })
    const long = `Long restore ${lang}`
    const short = `Ends at midnight ${lang}`
    await create(page, { name: long, start: from, end: to })
    await create(page, { name: short, start: from, end: midnight })
    await page.evaluate(l => localStorage.setItem('downtime.lang', l), lang)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/calendar')
    await page.locator('.mnav button').nth(1).click()
    const saturday = new Date(to).getDate()
    const day = page.locator('.fc-daygrid-day:not(.fc-day-disabled) button.dn').filter({ hasText: new RegExp(`^${saturday}$`) })
    await day.focus()
    await page.keyboard.press('Enter')
    await expect(day).toHaveAttribute('aria-pressed', 'true')
    const list = page.locator('.daylist')
    await expect(list.getByRole('link', { name: new RegExp('^' + long) })).toBeVisible()
    await expect(list).not.toContainText(short)
    await shot(page, 'calendar-' + lang)
    await page.locator('.calbar .seg button').nth(1).click()
    // Walk forward from this week to the right one.
    await page.locator('.mnav .btn').click()
    for (let i = 0; i < 9 && await page.getByRole('link', { name: new RegExp('^' + long) }).count() === 0; i++) await page.locator('.mnav button').nth(1).click()
    await expect(page.locator('.week').getByRole('link', { name: new RegExp('^' + long) })).toHaveCount(4)
    await shot(page, 'week-' + lang)
  })
}

test('home search stays at the top of a phone and replaces the queue with results', async ({ page }) => {
  await login(page)
  for (let i = 0; i < 4; i++) {
    await create(page, { name: `Queue item ${i}`, status: 'pending', start: inMinutes(-10), end: inMinutes(50) }, 'dana.levi@corp.local')
  }
  await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })
  await create(page, { name: 'Find me quickly', start: inMinutes(600), end: inMinutes(660) })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('li.need').first()).toBeVisible()
  const search = page.getByPlaceholder('Search name, system or tag')
  expect((await search.boundingBox())!.y).toBeLessThan(300)
  await shot(page, 'home-phone')
  await search.fill('find me')
  await expect(page.locator('li.need').first()).toBeHidden()
  const row = page.locator('.rows .row').filter({ hasText: 'Find me quickly' })
  expect((await row.boundingBox())!.y).toBeLessThan(844)
  await shot(page, 'home-phone-search')
  await search.fill('')
  await expect(page.locator('li.need').first()).toBeVisible()
})

test('calendar and controls keep readable contrast in dark mode', async ({ page }) => {
  await login(page)
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await page.goto('/calendar')
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  const ratio = await page.locator('.fc-day-today .dn').evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished))
    const lum = (css: string) => {
      const [r, g, b] = css.match(/[\d.]+/g)!.map(Number).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const s = getComputedStyle(el)
    const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x)
    return (a + 0.05) / (b + 0.05)
  })
  expect(ratio).toBeGreaterThan(4.5)
  await page.keyboard.press('Tab')
  await page.locator('.fc-day-today .dn').focus()
  expect(await page.locator('.fc-day-today .dn').evaluate(el => getComputedStyle(el).outlineWidth)).toBe('2px')
  await shot(page, 'dark-calendar')
})
