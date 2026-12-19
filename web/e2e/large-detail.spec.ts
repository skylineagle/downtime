import { test, expect } from './fixtures'
import { login } from './helpers'

// Synthetic API responses isolate layout behavior from directory and SMTP volume.
const id = 'stress123456789'
const purpose = ('Switch to the standby cluster and verify checkout. ' + 'DB-'.repeat(30) + '\n').repeat(80)
const participants = Array.from({ length: 270 }, (_, i) => ({
  id: 'person' + i, user: 'user' + i, kind: i < 120 ? 'approve' : 'inform',
  state: i === 119 ? 'rejected' : i % 3 ? 'pending' : 'approved',
  reason: i === 119 ? 'Pending maintenance sign-off' : '',
  group_name: i > 200 ? 'Customer operations' : '',
  expand: { user: { name: 'Operator ' + i, email: 'op' + i + '@example.com' } },
}))
const systems = Array.from({ length: 80 }, (_, i) => ({
  id: 'a' + i, target: 'target' + i, note: 'Switch to fallback',
  expand: { target: { name: i ? 'Billing gateway ' + i : 'B'.repeat(118) },
    severity: { name_en: 'Degraded', name_he: 'תקלה', order: 30 } },
}))
const data = {
  id, name: 'Payment network upgrade', purpose, status: 'pending',
  start: '2030-01-21 20:00:00.000Z', end: '2030-01-21 22:00:00.000Z',
  expand: { downtime_participants_via_downtime: participants, downtime_affected_via_downtime: systems },
}

test('large detail keeps decisions, full text and off-page people accessible', async ({ page }) => {
  await login(page)
  await page.route('**/api/collections/downtimes/records/' + id + '**', r => r.fulfill({ json: data }))
  await page.route('**/api/overlaps**', r => r.fulfill({ json: [] }))
  await page.goto('/downtimes/' + id)
  const header = page.locator('.prose-d')
  await expect(header.getByRole('button', { name: 'Read more' })).toBeVisible()
  await expect(page.getByText('Operator 119', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Approvals 40/120' })).toBeVisible()
  for (const [width, height] of [[1280, 800], [375, 812], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(await page.locator('article').evaluate(node => node.scrollHeight)).toBeLessThan(7000)
    await header.getByRole('button', { name: 'Read more' }).scrollIntoViewIfNeeded()
    await expect(header.getByRole('button', { name: 'Read more' })).toBeInViewport()
  }
  await header.getByRole('button', { name: 'Read more' }).click()
  expect(await header.evaluate(node => node.scrollHeight)).toBeGreaterThan(3000)
  await header.getByRole('button', { name: 'Show less' }).click()
  await expect(header.getByRole('button', { name: 'Read more' })).toHaveAttribute('aria-expanded', 'false')
  for (const s of await page.locator('.fold > summary').all()) await s.click()
  const services = page.getByRole('group', { name: 'Search services' })
  await services.getByRole('button', { name: 'Next page' }).click()
  await expect(services.getByRole('status')).toContainText('21–40 of 80')
  await services.getByRole('searchbox').fill('gateway 79')
  await expect(services.getByText('Billing gateway 79')).toBeVisible()
  const approvers = page.getByRole('group', { name: 'Search approvers' })
  await approvers.getByRole('searchbox').fill('op118@')
  await expect(approvers.getByText('Operator 118')).toBeVisible()
  await expect(approvers.getByRole('button', { name: 'Record answer' })).toBeVisible()
  const informed = page.getByRole('group', { name: 'Search people or groups' })
  await informed.getByRole('searchbox').fill('operator 1')
  await expect(informed.getByRole('status')).toContainText('1–24 of')
  await informed.getByRole('searchbox').fill('unknown')
  await expect(informed.getByText('No matches')).toBeVisible()
  // People from a group fold into one chip; searching a member finds the group.
  await informed.getByRole('searchbox').fill('op269@')
  await expect(informed.getByText('Customer operations', { exact: true })).toBeVisible()
})

test('a huge held downtime keeps what matters on screen; its approvers scroll inside their column', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(page)
  await page.route('**/api/collections/downtimes/records/' + id + '**', r => r.fulfill({ json: { ...data, status: 'attention', attention_reason: 'declined', rollback_minutes: 45, meaning: 'Payments stop. '.repeat(60) } }))
  await page.route('**/api/overlaps**', r => r.fulfill({ json: [] }))
  await page.goto('/downtimes/' + id)
  await expect(page.getByRole('heading', { name: 'Approvals 40/120' })).toBeVisible()
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width, height })
    const where = `${width}x${height}`
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBe(0)
    expect(await page.locator('.d-people').evaluate(el => el.getBoundingClientRect().bottom - innerHeight), where).toBeLessThanOrEqual(0)
    for (const name of [/^Purpose/, /^Approvals/, /Kept informed/])
      await expect(page.getByRole('heading', { name }), where).toBeInViewport({ ratio: 1 })
    for (const name of ['Go ahead anyway', 'Reschedule', 'Swap approver', 'Cancel downtime'])
      await expect(page.locator('.choice', { hasText: name }), where).toBeInViewport({ ratio: 1 })
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/huge-${width}.png` })
  }
  // The approvers scroll by keyboard, down to the last one on this page of the list.
  const list = page.getByRole('group', { name: /^Approvals/ })
  await list.focus()
  await page.keyboard.press('End')
  await expect(list.locator('.person').last()).toBeInViewport({ ratio: 0.9 })
  await expect(list).not.toHaveAttribute('data-more')
})

test('RTL approval with a long title, unbroken notes and many services keeps actions accessible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route('**/api/approve/stress', r => r.fulfill({ json: {
    language: 'he', kind: 'approve', state: 'pending', person: 'אריאל', by: 'Planning',
    downtime: { ...data, name: 'א'.repeat(180) },
    affected: systems.map(s => ({ target: s.expand.target.name, ...s.expand.severity, note: 'א'.repeat(500) })),
  } }))
  await page.goto('/approve/stress')
  const search = page.getByRole('searchbox', { name: 'חיפוש שירותים' })
  await expect(search).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await expect(page.locator('.sticky button')).toHaveCount(2)
  await expect(page.locator('.sticky button').last()).toBeInViewport({ ratio: 1 })
  await search.fill('gateway 79')
  await expect(page.getByText('Billing gateway 79')).toBeVisible()
})

test('a capped expansion loads the final recipient and conflicts after the first 50 services', async ({ page }) => {
  await login(page)
  const people = Array.from({ length: 1001 }, (_, i) => ({
    ...participants[1], id: 'p' + i, user: 'user' + i, expand: { user: { name: 'Reviewer ' + i } },
  }))
  const expand = { ...data.expand, downtime_participants_via_downtime: people.slice(0, 1000) }
  await page.route('**/api/collections/downtimes/records/' + id + '**', r => r.fulfill({ json: { ...data, expand } }))
  await page.route('**/api/collections/downtime_participants/records?**', r => {
    const params = new URL(r.request().url()).searchParams
    const page = Number(params.get('page'))
    const perPage = Number(params.get('perPage'))
    return r.fulfill({ json: { page, perPage, items: people.slice((page - 1) * perPage, page * perPage) } })
  })
  await page.route('**/api/overlaps**', r => {
    const ids = new URL(r.request().url()).searchParams.get('targets')!.split(',').slice(0, 50)
    return r.fulfill({ json: ids.includes('target79') ? [{
      id: 'other', start: data.start, end: data.end, target: 'target79', name: 'Late conflict',
    }] : [] })
  })
  await page.goto('/downtimes/' + id)
  await expect(page.getByText(/Billing gateway 79 is also in/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Approvals 0/1001' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search approvers' }).fill('Reviewer 1000')
  await expect(page.getByText('Reviewer 1000', { exact: true })).toBeVisible()
})
