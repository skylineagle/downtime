import { closePage, extraPage, test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const act = (page: Page, name: string) => page.locator('.deck li[data-front]:not([inert])').getByRole('button', { name, exact: true })

/** Downtimes asking one person; they start far enough apart to keep this order. */
async function ask(admin: Page, names: string[], email: string, startMinutes = 2880) {
  const headers = await authHeaders(admin)
  const post = async (url: string, data: unknown) => {
    const res = await admin.request.post(url, { headers, data })
    expect(res.ok()).toBeTruthy()
    return res.json()
  }
  const { users } = await post('/api/directory/ensure-users', { people: [{ email, emailOnly: true }] }) as { users: Record<string, string> }
  const ids: string[] = []
  for (const [i, name] of names.entries()) {
    const start = Date.now() + (startMinutes + i * 5) * 60_000
    const { id } = await post('/api/collections/downtimes/records', {
      name, status: 'pending', start: new Date(start), end: new Date(start + 3_600_000),
      meaning: 'Mail is slow for up to an hour. Nothing is lost; messages arrive late.',
    }) as { id: string }
    const p = await post('/api/collections/downtime_participants/records', { downtime: id, user: users[email], kind: 'approve' }) as { id: string }
    ids.push(p.id)
  }
  return ids
}
const state = async (admin: Page, id: string) =>
  (await (await admin.request.get('/api/collections/downtime_participants/records/' + id, { headers: await authHeaders(admin) })).json() as { state: string }).state

test('the stack answers in one click, brings up the next card and survives a double click', async ({ page, browser }) => {
  await login(page)
  const ids = await ask(page, ['Deck one', 'Deck two', 'Deck three', 'Deck four'], 'dana.levi@corp.local')
  const dana = await extraPage(browser)
  await dana.emulateMedia({ reducedMotion: 'no-preference' })
  await login(dana, 'dlevi')
  await frontCard(dana, 'Deck one')
  await expect(dana.locator('li.need')).toHaveCount(3)
  const height = (await dana.locator('.deck').boundingBox())!.height

  // The words are in a tooltip, on hover and on keyboard focus.
  await act(dana, 'Approve').hover()
  await expect(dana.getByRole('tooltip')).toContainText('It can go ahead as planned.')
  await dana.waitForTimeout(500)
  await shot(dana, 'deck-tooltip')

  await act(dana, 'Approve').dblclick()
  await expect(dana.locator('.deck li[data-front]:not([inert])')).toContainText('Deck two')
  await expect.poll(() => state(page, ids[0])).toBe('approved')
  expect(await state(page, ids[1])).toBe('pending')
  expect((await dana.locator('.deck').boundingBox())!.height).toBeCloseTo(height, 1)
  expect(await dana.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  // Decline keeps the card for an optional reason, then moves on.
  await dana.waitForTimeout(650)
  await act(dana, 'Decline').click()
  const why = dana.getByRole('textbox', { name: /why/i })
  await expect(why).toBeFocused()
  await expect.poll(() => state(page, ids[1])).toBe('rejected')
  await shot(dana, 'deck-declined')
  await why.fill('Payroll runs that night')
  await why.press('Enter')
  await expect(dana.locator('.deck li[data-front]:not([inert])')).toContainText('Deck three')

  // Browsing wraps around and answers nothing.
  await frontCard(dana, 'Deck four')
  await dana.locator('.deck-nav').getByRole('button', { name: 'Previous' }).click()
  await expect(dana.locator('.deck li[data-front]:not([inert])')).toContainText('Deck three')
  expect(await state(page, ids[2])).toBe('pending')

  // By keyboard: the next card takes focus, so Tab reaches its buttons.
  await dana.waitForTimeout(650)
  await act(dana, 'Approve').focus()
  await dana.keyboard.press('Enter')
  await expect.poll(() => state(page, ids[2])).toBe('approved')
  await expect(dana.locator('.deck li[data-front]:not([inert])')).toBeFocused()

  // A refused answer puts the card back.
  await frontCard(dana, 'Deck four')
  await dana.route('**/decide', route => route.fulfill({ status: 400, json: { message: 'Not now.' } }))
  await dana.waitForTimeout(650)
  await act(dana, 'Approve').click()
  await expect(dana.getByText('Not now.').last()).toBeVisible()
  await expect(dana.locator('.deck li[data-front]:not([inert])')).toContainText('Deck four')
  await closePage(dana)
})

test('held downtimes offer their choices on the card', async ({ page }) => {
  await login(page)
  await ask(page, ['Held in the deck'], 'dana.levi@corp.local', -10)
  await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })
  await page.goto('/')
  const card = await frontCard(page, 'Held in the deck')
  await expect(card.locator('.act')).toHaveCount(4)
  await page.waitForTimeout(650)
  await act(page, 'Remind all waiting').click()
  await expect(page.getByText(/Sent 1 reminder/).last()).toBeVisible()
  await act(page, 'Start anyway').click()
  await expect(page.getByRole('dialog')).toContainText(/before the window ends/)
  await page.keyboard.press('Escape')
  await act(page, 'Cancel downtime').click()
  // Without emails the reason is optional.
  await expect(page.getByText(/stays in their calendars/)).toBeVisible()
  await shot(page, 'cancel-quiet')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel without emails' }).click()
  await expect(page.getByText('Downtime cancelled. No emails were sent.').last()).toBeVisible()
  await expect(page.locator('li.need').filter({ hasText: 'Held in the deck' })).toHaveCount(0)
})

test('approved downtimes have a green dot', async ({ page }) => {
  await login(page)
  const start = Date.now() + 864e5
  await page.request.post('/api/collections/downtimes/records', {
    headers: await authHeaders(page), data: { name: 'Green light', status: 'pending', start: new Date(start), end: new Date(start + 36e5) },
  })
  await page.goto('/')
  const dot = page.locator('.row').filter({ hasText: 'Green light' }).locator('.sdot')
  const [r, g, b] = (await dot.evaluate(el => getComputedStyle(el).backgroundColor)).match(/\d+/g)!.map(Number)
  expect(g).toBeGreaterThan(Math.max(r, b) + 20)
  // The planner's stepper shares the .st class name; its connecting line must not leak here.
  expect(await page.locator('.row .st').first().evaluate(el => getComputedStyle(el, '::after').content)).toBe('none')
})

for (const [lang, colorScheme] of [['en', 'light'], ['he', 'dark']] as const) {
  test(`touch screens print the button labels (${lang})`, async ({ page, browser }) => {
    await login(page)
    await ask(page, [`Touch held ${lang}`], 'dana.levi@corp.local', -10)
    await ask(page, [`Touch ask ${lang}`], 'noa.peretz@corp.local')
    await page.request.post('/api/e2e/tick', { headers: await authHeaders(page) })
    const auth = await page.evaluate(() => localStorage.getItem('pocketbase_auth')!)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme })
    const phone = await context.newPage()
    await phone.goto('/login')
    await phone.evaluate(([a, l, c]) => {
      localStorage.setItem('pocketbase_auth', a)
      localStorage.setItem('downtime.lang', l)
      document.documentElement.classList.toggle('dark', c === 'dark')
    }, [auth, lang, colorScheme])
    await phone.goto('/')
    if (colorScheme === 'dark') await phone.evaluate(() => document.documentElement.classList.add('dark'))
    const held = await frontCard(phone, `Touch held ${lang}`)
    await expect(held.locator('.act-l').first()).toBeVisible()
    await phone.waitForTimeout(600)
    await shot(phone, `deck-phone-held-${lang}`)
    await frontCard(phone, `Touch ask ${lang}`)
    await phone.waitForTimeout(600)
    await shot(phone, `deck-phone-ask-${lang}`)
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await phone.setViewportSize({ width: 1280, height: 800 })
    await frontCard(phone, `Touch held ${lang}`)
    await phone.waitForTimeout(600)
    await shot(phone, `deck-wide-held-${lang}`)
    await context.close()
  })
}

test('a handled card says how it ended, lifts off, and the next one moves up', async ({ page, browser }) => {
  await login(page)
  await ask(page, ['Lift one', 'Lift two', 'Lift three'], 'avi.friedman@corp.local')
  const p = await extraPage(browser)
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await login(p, 'afriedman')
  const front = p.locator('.deck li[data-front]:not([inert])')
  await frontCard(p, 'Lift one')
  const errors: string[] = []
  p.on('pageerror', e => errors.push(String(e)))
  // It shows for a fraction of a second, so watch every frame from before the click.
  const said = p.waitForFunction(() => document.querySelector('.need-done')?.textContent === 'Approved')
  await act(p, 'Approve').click()
  await said
  await expect(p.locator('.need-done')).toHaveCount(0)
  await expect(front).toContainText('Lift two')

  // Declined, then skipped at once: it must not come back while the list catches up.
  await p.waitForTimeout(650)
  await act(p, 'Decline').click()
  await p.getByRole('button', { name: 'Skip' }).click()
  await expect(front).toContainText('Lift three')
  await expect(p.locator('.need').filter({ hasText: 'Lift two' })).toHaveCount(0)

  // Browsing shows no outcome; the last card leaves the all-clear line behind.
  await p.waitForTimeout(650)
  await act(p, 'Approve').click()
  await expect(p.getByText('Nothing needs you right now.')).toBeVisible()
  await expect(p.locator('.need')).toHaveCount(0)
  await expect.poll(async () => (await p.locator('.deck-box').boundingBox())!.height).toBeLessThan(90)

  // Undo brings it back down.
  await p.locator('.tst-action').filter({ hasText: 'Undo' }).last().click()
  await expect(front).toContainText('Lift three')
  await expect(p.locator('.need-done')).toHaveCount(0)
  expect(errors).toEqual([])
  await closePage(p)
})

test('an answer shows progress on the pressed button while the others wait', async ({ page, browser }) => {
  await login(page)
  const [id] = await ask(page, ['Slow answer'], 'omer.katz@corp.local')
  const omer = await extraPage(browser)
  await login(omer, 'okatz')
  await frontCard(omer, 'Slow answer')
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await omer.route('**/api/participants/*/decide', async (route) => {
    await held
    await route.fallback()
  })
  await act(omer, 'Approve').click()
  await expect(act(omer, 'Approve')).toHaveAttribute('aria-busy', 'true')
  await expect(act(omer, 'Decline')).toHaveAttribute('aria-disabled', 'true')
  await expect(act(omer, 'Decline')).not.toHaveAttribute('aria-busy')
  release()
  await expect.poll(() => state(page, id)).toBe('approved')
  await expect(omer.locator('.need').filter({ hasText: 'Slow answer' })).toHaveCount(0)
  await closePage(omer)
})
