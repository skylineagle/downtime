import { test, expect, type Page } from './fixtures'
import { ask, authHeaders, login, pickDay, typeAnswer } from './helpers'

const url = (c: string) => `/api/collections/${c}/records`
const columns = (page: Page) => page.locator('.d-story, .d-people').evaluateAll(els =>
  new Set(els.map(e => Math.round(e.getBoundingClientRect().left))).size)

test('the downtime page shows everything, in as many columns as the screen has room for', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(page)
  const headers = await authHeaders(page)
  const add = async (c: string, data: object) => {
    const r = await page.request.post(url(c), { headers, data })
    expect(r.ok(), await r.text()).toBe(true)
    return (await r.json()).id as string
  }
  const start = Date.now() + 9 * 86400000
  const downtime = await add('downtimes', {
    name: 'Storage controller swap', status: 'pending', start: new Date(start), end: new Date(start + 3 * 3600000), rollback_minutes: 45,
    purpose: 'Replace the failing controller in rack 4.', meaning: 'File shares are read-only for about an hour.',
  })
  const severity = (await (await page.request.get(url('severities'), { headers })).json()).items[0].id
  for (const name of ['File shares', 'Backup jobs'])
    await add('downtime_affected', { downtime, severity, target: await add('targets', { name }), note: `${name} note` })
  const guests = ['Fit Adams', 'Fit Baker', 'Fit Cohen', 'Fit Dagan', 'Fit Evans', 'Fit Frank'].map(name => ({ name, email: name.replace(' ', '.').toLowerCase() + '@example.com' }))
  const made = await page.request.post('/api/directory/ensure-users', { headers, data: { people: guests } })
  const ids = (await made.json()).users as Record<string, string>
  const users = guests.map(g => ({ name: g.name, id: ids[g.email] }))
  for (const [i, u] of users.entries())
    await add('downtime_participants', { downtime, user: u.id, kind: i < 3 ? 'approve' : 'inform', ...(i < 3 ? { state: 'pending' } : {}) })

  await page.goto('/downtimes/' + downtime)
  const people = page.locator('.d-people')
  for (const [width, height, cols, whole] of [
    [2560, 1440, 2, true], [1920, 1080, 2, true], [1440, 900, 2, true], [1280, 800, 2, true], [1024, 768, 2, true], [768, 1024, 1, false], [390, 844, 1, false], [320, 568, 1, false],
  ] as const) {
    await page.setViewportSize({ width, height })
    const where = `${width}x${height}`
    expect(await columns(page), where).toBe(cols)
    const over = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])
    expect(over[0], where).toBeLessThanOrEqual(0)
    // Contact first, then name, dates, status, purpose, approvals. Side by side, the approvals start level with the contact.
    const tops = await page.locator('.d-contact, .d-title, .d-when, .big-st, .prose-d, .d-people').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))
    if (cols === 2) expect(Math.abs(tops.pop()! - tops[0]), where).toBeLessThanOrEqual(2)
    expect(tops, where).toEqual([...tops].sort((a, b) => a - b))
    if (whole) await expect(page.getByRole('heading', { name: /^Activity/ }), where).toBeInViewport({ ratio: 1 })
    for (const text of ['Replace the failing controller in rack 4.', 'File shares are read-only for about an hour.'])
      await expect(page.locator('.d-story').getByText(text)).toBeVisible()
    // Folded, the affected systems are still named; opened, each shows its note.
    const systems = page.locator('.d-sys')
    for (const name of ['File shares', 'Backup jobs']) await expect(systems.locator('summary').getByText(name)).toBeVisible()
    await expect(systems.getByText('File shares note')).toBeHidden()
    for (const s of await page.locator('.fold > summary').all()) await s.click()
    for (const note of ['File shares note', 'Backup jobs note']) await expect(systems.getByText(note)).toBeVisible()
    for (const c of ['when', 'contact']) await expect(page.locator('.d-' + c)).toBeVisible()
    for (const u of users) await expect(people.getByText(u.name, { exact: true })).toBeVisible()
    await expect(page.locator('.win')).toContainText(/\d\d:\d\d.*3h.*45m rollback.*\d\d:\d\d/)
    await expect(page.locator('.ap-bar i')).toHaveCount(3)
    // The first row's buttons stick out above its text; the scrolling list must not cut them.
    if (cols === 2) expect(await people.locator('.scroller').evaluate(el =>
      el.getBoundingClientRect().top - el.querySelector('.p-act')!.getBoundingClientRect().top), where).toBeLessThanOrEqual(0)
    await expect(page.locator('.feed li').first()).toBeVisible()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/detail-${width}.png` })
    for (const s of await page.locator('.fold > summary').all()) await s.click()
  }
  // Sizes follow the reader's text size, and grow on screens above 1920x1080.
  const size = () => page.locator('.d-title').evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  await page.setViewportSize({ width: 1440, height: 900 })
  const normal = await size()
  await page.setViewportSize({ width: 2560, height: 1440 })
  expect(await size()).toBeGreaterThan(normal * 1.15)
})

test('sheets animate out and reopen empty; reduced motion keeps only the fade', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = Date.now() + 9 * 86400000
  const r = await page.request.post(url('downtimes'), { headers, data: { name: 'Sheet exit', status: 'pending', start: new Date(start), end: new Date(start + 3600000) } })
  await page.goto('/downtimes/' + (await r.json()).id)
  const openCancel = async () => {
    await page.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: /Cancel downtime/ }).click()
  }
  for (const [reducedMotion, name] of [['no-preference', 'dt-pop-out'], ['reduce', 'dt-pop-out']] as const) {
    await page.emulateMedia({ reducedMotion })
    await openCancel()
    const reason = page.locator('#cx-reason')
    await expect(reason).toHaveValue('')
    await reason.fill('Typed and dropped')
    await page.locator('.sheet').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
    const ran = page.evaluate(() => new Promise<string[]>(done => document.addEventListener('animationstart', e => {
      if ((e.target as Element).matches('.sheet')) {
        const frames = (e.target as Element).getAnimations()[0].effect as KeyframeEffect
        done([e.animationName, String(frames.getKeyframes().some(k => k.transform && k.transform !== 'none'))])
      }
    })))
    await page.keyboard.press('Escape')
    expect(await ran).toEqual([name, String(reducedMotion !== 'reduce')])
    await expect(page.locator('.sheet')).toHaveCount(0)
  }
})

test('a postponed downtime shows no date at all, on its page or in the list', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = Date.now() + 5 * 86400000
  const created = await page.request.post(url('downtimes'), { headers, data: { name: 'Waits for a date', status: 'pending', start: new Date(start), end: new Date(start + 3600000) } })
  const { id } = await created.json()
  // Imported records can keep their old times; those no longer mean anything.
  expect((await page.request.patch(url('downtimes') + '/' + id, { headers, data: { status: 'postponed' } })).ok()).toBe(true)
  await page.goto('/downtimes/' + id)
  await expect(page.locator('.d-when')).toContainText('No date yet')
  await expect(page.locator('.win')).toHaveCount(0)
  await expect(page.locator('.d-head')).not.toContainText(/\d\d:\d\d/)
  // The empty calendar page itself opens the form for a new date.
  await page.locator('.no-date .cal-page').click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Start date/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/')
  const row = page.getByRole('link', { name: /Waits for a date/ }).first()
  await expect(row).toContainText('Date to be decided')
  await expect(row).not.toContainText(/\d\d:\d\d/)
})

test('a new date keeps the length until the end is changed too', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = new Date(Date.now() + 5 * 86400000)
  start.setHours(20, 0, 0, 0)
  const created = await page.request.post(url('downtimes'), { headers, data: { name: 'Longer than planned', status: 'pending', start, end: new Date(start.getTime() + 3600000) } })
  const { id } = await created.json()
  await page.goto('/downtimes/' + id)
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Reschedule' }).click()
  const sheet = page.getByRole('dialog')
  const from = sheet.locator('#schedule-time')
  const to = sheet.locator('#schedule-endTime')
  const save = sheet.getByRole('button', { name: 'Save & email everyone' })
  const stored = async () => (await page.request.get(url('downtimes') + '/' + id, { headers })).json()
  await expect(sheet.locator('#schedule-question')).toHaveCount(0)
  await expect(sheet.locator('.rollback')).toHaveCount(0)
  await typeAnswer(page, 'time', '21:30')
  await expect(to).toContainText('22:30')
  await expect(sheet.locator('#schedule-length')).toContainText('1h')
  await expect(sheet).not.toContainText('(was 1h)')
  await typeAnswer(page, 'endTime', '21:00')
  const refusal = sheet.getByRole('alert')
  await expect(refusal).toHaveText('Enter a time after the start, like 23:15.')
  await save.click()
  await expect(refusal).toBeVisible()
  await expect(to).toContainText('22:30')
  await typeAnswer(page, 'endTime', '23:45')
  await expect(sheet).toContainText('(was 1h)')

  // A typed answer is shown as a time before anything can be sent.
  const before = await stored()
  await ask(page, 'time')
  await sheet.locator('#schedule-typed').fill('22:00')
  await save.click()
  await expect(from).toContainText('22:00')
  await expect(to).toContainText('00:15')
  await expect(sheet.locator('#schedule-question')).toHaveCount(0)
  expect((await stored()).start).toBe(before.start)

  const day = new Date(start)
  day.setDate(day.getDate() + 7)
  await pickDay(page, 'endDay', [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-'))
  await save.click()
  await expect(refusal).toHaveText('Choose the time it ends.')
  expect((await stored()).start).toBe(before.start)
  await typeAnswer(page, 'endTime', '23:45')
  await save.click()
  await expect(sheet).toHaveCount(0)
  const saved = await stored()
  expect(new Date(saved.start).getHours()).toBe(22)
  expect(Date.parse(saved.end) - Date.parse(saved.start)).toBe(105 * 60000)
})

test('the comment button sits inside its field and works once something is typed', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = Date.now() + 5 * 86400000
  const { id } = await (await page.request.post(url('downtimes'), { headers, data: { name: 'Say something', status: 'pending', start: new Date(start), end: new Date(start + 3600000) } })).json()
  await page.goto('/downtimes/' + id)
  const field = page.locator('.comment input')
  const post = page.locator('.comment').getByRole('button', { name: 'Post', exact: true })
  await expect(post).toBeVisible()
  await expect(post).toBeDisabled()
  const [outer, inner] = [(await field.boundingBox())!, (await post.boundingBox())!]
  expect(inner.x).toBeGreaterThan(outer.x)
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width)
  await field.fill('   ')
  await expect(post).toBeDisabled()
  await field.fill('Vendor confirmed')
  await post.click()
  await expect(field).toHaveValue('')
  await expect(page.locator('.feed')).toContainText('Vendor confirmed')
})

test('a decline stands out by its words, with the reason as a quote and every way on one click away', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = Date.now() + 5 * 86400000
  const people = await (await page.request.get(url('users') + '?perPage=2', { headers })).json()
  const made = await (await page.request.post(url('downtimes'), { headers, data: { name: 'Held back', status: 'draft', start: new Date(start), end: new Date(start + 3600000) } })).json()
  const held = {
    ...made, status: 'attention', attention_reason: 'declined',
    expand: { downtime_participants_via_downtime: people.items.slice(0, 1).map((u: { id: string }) => ({
      id: 'declinedperson1', downtime: made.id, user: u.id, kind: 'approve', state: 'rejected', via: 'app', reason: 'Month-end close', expand: { user: { ...u, name: 'Dana Levi' } },
    })) },
  }
  await page.route('**/api/collections/downtimes/records/' + made.id + '**', (r) => r.fulfill({ json: held }))
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/downtimes/' + made.id)
    const block = page.locator('.attn')
    await expect(block.getByRole('heading')).toHaveText(/Dana Levi.* declined$/)
    await expect(block.locator('.quote')).toHaveText('Month-end close')
    await expect(block.getByRole('button')).toHaveText(['Reschedule', 'Go ahead anyway', 'Swap approver', 'Cancel downtime'])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
  await page.locator('.attn').getByRole('button', { name: 'Swap approver' }).click()
  await expect(page.getByRole('dialog')).toContainText('Swap an approver')
})
