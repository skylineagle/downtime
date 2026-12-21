import { randomUUID } from 'node:crypto'
import { closePage, extraPage, test, expect, type Page } from './fixtures'
import { authHeaders, fillSchedule, login, mail, scheduleTomorrow, setDuration } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const records = (collection: string) => '/api/collections/' + collection + '/records'
type Headers = Awaited<ReturnType<typeof authHeaders>>

async function createRecord(page: Page, headers: Headers, collection: string, data: object) {
  const response = await page.request.post(records(collection), { headers, data })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json() as { id: string }).id
}

async function seedPeople(page: Page, headers: Headers, people: { email: string; name: string; department?: string }[]) {
  const response = await page.request.post('/api/directory/ensure-users', { headers, data: { people } })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json() as { users: Record<string, string> }).users
}

async function seedTarget(page: Page, headers: Headers, name: string) {
  const target = await createRecord(page, headers, 'targets', { name })
  const response = await page.request.get(records('severities'), {
    headers, params: { filter: 'name_en = "No impact"', perPage: 1 },
  })
  expect(response.ok(), await response.text()).toBe(true)
  const { items } = await response.json() as { items: { id: string }[] }
  return { target, severity: items[0].id }
}

test('user directory combines case-insensitive department search, role filtering and name sorting', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const department = 'Ops-' + randomUUID()
  const alpha = { name: 'Alba North', email: 'alba-' + randomUUID() + '@example.com', department }
  const zeta = { name: 'Zora South', email: 'zora-' + randomUUID() + '@example.com', department }
  const users = await seedPeople(page, headers, [alpha, zeta])
  const update = await page.request.patch(records('users') + '/' + users[zeta.email], { headers, data: { role: 'viewer' } })
  expect(update.ok(), await update.text()).toBe(true)
  await page.goto('/users')

  const search = page.getByPlaceholder('Search people')
  const rows = page.getByRole('row').filter({ hasText: department })
  await search.fill('  ' + department.toUpperCase() + '  ')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText(alpha.name)
  const personHeader = page.getByRole('columnheader', { name: 'Person', exact: true })
  await expect(personHeader).toHaveAttribute('aria-sort', 'ascending')
  await personHeader.getByRole('button').click()
  await expect(personHeader).toHaveAttribute('aria-sort', 'descending')
  await expect(rows.first()).toContainText(zeta.name)

  const roleFilter = page.getByLabel('All roles', { exact: true })
  await roleFilter.selectOption({ label: 'Viewer' })
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(zeta.email)
  await search.fill(alpha.email.toUpperCase())
  await expect(page.getByText('No one found.', { exact: true })).toBeVisible()
  await roleFilter.selectOption({ label: 'All roles' })
  await expect(rows.first()).toContainText(alpha.email)
})

test('user directory changes page size and pages through results', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const prefix = 'Grid ' + randomUUID()
  const people = Array.from({ length: 11 }, (_, i) => ({
    name: prefix + ' ' + String(i + 1).padStart(2, '0'),
    email: 'grid-' + randomUUID() + '@example.com',
  }))
  await seedPeople(page, headers, people)
  await page.goto('/users')
  await page.getByPlaceholder('Search people').fill(prefix)
  const rows = page.getByRole('row').filter({ hasText: prefix })
  await expect(rows).toHaveCount(11)

  await page.getByLabel('Rows per page').selectOption('10')
  await expect(page.getByText('1–10 of 11', { exact: true })).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(button(page, 'Previous page')).toBeDisabled()
  await button(page, 'Next page').click()
  await expect(page.getByText('11–11 of 11', { exact: true })).toBeVisible()
  await expect(button(page, 'Next page')).toBeDisabled()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(people[10].email)
  await button(page, 'Previous page').click()
  await expect(rows.first()).toContainText(people[0].email)
})

test('calendar navigates weeks, stacks conflicting windows and marks drafts', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const suffix = randomUUID().slice(0, 8)
  const system = 'Calendar system ' + suffix
  const impact = await seedTarget(page, headers, system)
  const start = await page.evaluate(() => {
    const nextWeek = new Date()
    nextWeek.setDate(nextWeek.getDate() + 7)
    nextWeek.setHours(10, 0, 0, 0)
    return nextWeek.getTime()
  })
  const seedWindow = async (label: string, offset: number, status: string) => {
    const name = label + ' ' + suffix
    const downtime = await createRecord(page, headers, 'downtimes', {
      name, status, start: new Date(start + offset), end: new Date(start + offset + 3_600_000),
    })
    await createRecord(page, headers, 'downtime_affected', { downtime, ...impact })
    return { name, downtime }
  }
  const first = await seedWindow('First calendar window', 0, 'approved')
  const second = await seedWindow('Overlapping calendar window', 1_800_000, 'approved')
  const draft = await seedWindow('Draft calendar window', 0, 'draft')
  const conflict = page.getByText(system + ': “' + first.name + '” and “' + second.name + '”', { exact: true })
  const link = (name: string) => page.getByRole('link', { name: new RegExp('^' + name + ', ') })
  await page.goto('/calendar')
  await button(page, 'Week').click()
  const week = page.getByText(/^Week of /)
  const currentLabel = await week.innerText()
  await expect(link(first.name)).toHaveCount(0)

  await button(page, 'Next week').click()
  await expect(link(first.name)).toBeVisible()
  await expect(link(second.name)).toBeVisible()
  await expect(conflict).toBeVisible()
  await expect(link(draft.name)).toHaveClass(/st-draft/)
  const firstBox = await link(first.name).boundingBox()
  const secondBox = await link(second.name).boundingBox()
  expect(secondBox!.y).toBeGreaterThan(firstBox!.y)

  await button(page, 'Previous week').click()
  await expect(week).toHaveText(currentLabel)
  await expect(conflict).toHaveCount(0)
  await expect(link(first.name)).toHaveCount(0)
  await button(page, 'Next week').click()
  await expect(conflict).toBeVisible()
  await button(page, 'Today').click()
  await expect(week).toHaveText(currentLabel)
  await button(page, 'Next week').click()
  await link(first.name).click()
  await expect(page).toHaveURL('/downtimes/' + first.downtime)
})

test('planner suggests the historical group for the chosen system and adds its members', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const suffix = randomUUID().slice(0, 8)
  const system = 'Group suggestion system ' + suffix
  const groupName = 'Release reviewers ' + suffix
  const person = { name: 'Release Reviewer', email: 'reviewer-' + suffix + '@example.com' }
  const users = await seedPeople(page, headers, [person])
  await createRecord(page, headers, 'groups', { name: groupName, members: [users[person.email]] })
  const impact = await seedTarget(page, headers, system)
  const downtime = await createRecord(page, headers, 'downtimes', {
    name: 'Historical release ' + suffix, status: 'finished',
    start: new Date(Date.now() - 7_200_000), end: new Date(Date.now() - 3_600_000),
  })
  await createRecord(page, headers, 'downtime_affected', { downtime, ...impact })
  await createRecord(page, headers, 'downtime_participants', {
    downtime, user: users[person.email], kind: 'approve', group_name: groupName,
  })

  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Future release ' + suffix)
  await button(page, 'Next').click()
  await fillSchedule(page)
  await button(page, 'Next').click()
  await page.locator('.sysrow button.field').first().click()
  await page.getByPlaceholder('Search or type a new one…').fill(system)
  await page.getByRole('option', { name: system, exact: true }).click()
  await button(page, 'Next').click()
  const suggestion = page.locator('.sugg').filter({ hasText: 'Usually on ' + system + ':' })
  await expect(suggestion).toBeVisible()
  await suggestion.getByRole('button', { name: '+ Approve' }).click()
  await expect(page.getByTitle(person.name)).toContainText(groupName + ' · 1')
  await expect(page.getByText(/1 to approve \(0 new to the app\), 0 kept informed/)).toBeVisible()
  await expect(suggestion).toHaveCount(0)
  await button(page, 'Save as draft (no emails)').click()
  await expect(page).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  await expect(page.getByText(person.name, { exact: true })).toBeVisible()
})

test('sending without a name focuses the invalid name field', async ({ page }) => {
  await login(page)
  await page.goto('/downtimes/new')
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('   ')
  await button(page, 'Next').click()
  await expect(page.getByText('Give it a name.', { exact: true }).first()).toBeVisible()
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await name.fill('Corrected schedule ' + randomUUID().slice(0, 8))
  await expect(name).not.toHaveAttribute('aria-invalid', 'true')
})

test('email approver adds a decline reason that remains visible to the approver and admin', async ({ page, browser }) => {
  await login(page)
  const suffix = randomUUID().slice(0, 8)
  const name = 'Explained decline ' + suffix
  const email = 'decline-' + suffix + '@example.com'
  await page.goto('/downtimes/new')
  await page.locator('#name').fill(name)
  await button(page, 'Next').click()
  await fillSchedule(page)
  await button(page, 'Next').click()
  await page.locator('.sysrow button.field').first().click()
  await page.getByPlaceholder('Search or type a new one…').fill('Billing')
  await page.getByRole('option').filter({ hasText: 'Billing' }).first().click()
  await button(page, 'Next').click()
  await page.getByPlaceholder('Type a name or email…').first().fill(email)
  await page.getByRole('button', { name: 'Add by email: ' + email }).click()
  await page.keyboard.press('Escape')
  await button(page, 'Plan downtime & send emails').click()
  await expect(page).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  const invite = await mail(page, email, 'נדרש אישור: ' + name)
  const link = invite.html.match(/\/approve\/[a-zA-Z0-9]+/)?.[0]
  if (!link) throw new Error('Missing approval link in email')

  const guest = await extraPage(browser)
  try {
    await guest.goto(link)
    await button(guest, 'Decline').click()
    await expect(guest.getByRole('heading', { name: 'Got it, you declined.' })).toBeVisible()
    await expect(button(guest, 'Add reason')).toBeDisabled()
    const reason = 'Billing closes during this window.'
    await guest.getByPlaceholder('e.g. Month-end billing run that night').fill(reason)
    await button(guest, 'Add reason').click()
    await expect(guest.getByText(/Reason added\. Thank you\./)).toContainText(reason)
    await guest.reload()
    await expect(guest.getByText(/Reason added\. Thank you\./)).toContainText(reason)
    await page.reload()
    await expect(page.getByRole('heading', { name: / declined$/ })).toBeVisible()
    await expect(page.getByText(reason, { exact: true }).first()).toBeVisible()
  } finally {
    await closePage(guest)
  }
})

test('downtime details hide empty sections and keep long participant names readable on mobile', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const start = Date.now() + 10 * 86400000
  const downtime = await createRecord(page, headers, 'downtimes', {
    name: 'Gateway upgrade', status: 'draft', start: new Date(start), end: new Date(start + 7200000),
  })
  await page.goto('/downtimes/' + downtime)
  await expect(page.getByRole('heading', { name: 'Activity' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Details|What's affected|Approvals|Kept informed/ })).toHaveCount(0)
  await expect(page.getByText('No details added.')).toHaveCount(0)

  const purpose = 'Switch traffic to the standby gateway. Verify checkout before switching back.'
  const meaning = 'Checkout is read-only for about ten minutes.'
  const update = await page.request.patch(records('downtimes') + '/' + downtime, { headers, data: { purpose, meaning, rollback_minutes: 30 } })
  expect(update.ok()).toBe(true)
  const impact = await seedTarget(page, headers, 'Checkout API')
  await createRecord(page, headers, 'downtime_affected', { downtime, ...impact, note: 'Read-only during failover' })
  const email = 'regional-service-delivery-coordinator@example.com'
  const people = await seedPeople(page, headers, [{ name: email, email }])
  await createRecord(page, headers, 'downtime_participants', { downtime, user: people[email], kind: 'approve', state: 'pending' })
  await page.reload()
  await expect(page.getByText(purpose)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Purpose' })).toBeVisible()
  await expect(page.getByText(meaning)).toBeVisible()
  await expect(page.locator('.win-back')).toContainText('30m rollback')
  await page.getByRole('heading', { name: "What's affected" }).click()
  await expect(page.getByText('Read-only during failover')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Approvals/ })).toContainText('0/1')
  await expect(page.getByRole('heading', { name: 'Kept informed' })).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 568 })
  const recipient = page.getByText(email, { exact: true })
  await expect(recipient).toBeVisible()
  await expect.poll(() => recipient.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('a saved English preference overrides the Hebrew mail default for that recipient only', async ({ page }) => {
  await login(page)
  const headers = await authHeaders(page)
  const email = 'english-' + randomUUID() + '@example.com'
  const users = await seedPeople(page, headers, [{ name: 'English recipient', email }])
  const update = await page.request.patch(records('users') + '/' + users[email], { headers, data: { language: 'en' } })
  expect(update.ok()).toBe(true)
  const start = Date.now() + 12 * 86400000
  const downtime = await createRecord(page, headers, 'downtimes', {
    name: 'Mail preference', status: 'draft', start: new Date(start), end: new Date(start + 3600000),
  })
  await createRecord(page, headers, 'downtime_participants', { downtime, user: users[email], kind: 'approve' })
  await page.goto('/downtimes/' + downtime)
  await button(page, 'Publish & send emails').click()
  const message = await mail(page, email, 'Approval needed: Mail preference')
  expect(message.html).toContain('<html lang="en" dir="ltr">')
  expect(message.html).toContain('/approve/')
})

test('changing Schedule refreshes overlap warnings while the systems are out of view', async ({ page }) => {
  await login(page)
  const system = 'Schedule check ' + randomUUID().slice(0, 8)
  const { target } = await seedTarget(page, await authHeaders(page), system)
  await page.route('**/api/overlaps**', route => {
    const params = new URL(route.request().url()).searchParams
    const start = params.get('start')!
    const end = params.get('end')!
    const conflict = Date.parse(end) - Date.parse(start) > 3600_000
    return route.fulfill({ json: conflict ? [{ id: 'existing', target, start, end, name: 'Existing maintenance' }] : [] })
  })
  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Shorter window')
  await scheduleTomorrow(page)
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: /^What's affected/ }).click()
  await page.locator('.sysrow button.field').first().click()
  await page.getByPlaceholder('Search or type a new one…').fill(system)
  await page.getByRole('option', { name: system, exact: true }).click()
  await button(page, 'Next').click()
  const warning = page.locator('.formfoot .ovl').filter({ hasText: 'Existing maintenance' })
  await expect(warning).toHaveCount(1)
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: /^Schedule/ }).click()
  await setDuration(page, 'duration', 30)
  await expect(warning).toHaveCount(0)
  await setDuration(page, 'duration', 480)
  await expect(warning).toHaveCount(1)
})
