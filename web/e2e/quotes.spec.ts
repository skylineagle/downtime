import { writeFileSync } from 'node:fs'
import { test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login, mail } from './helpers'

const keep = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const keepMail = (name: string, html: string) => {
  if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${name}.html`, html)
}

test('a reason looks the same everywhere: a bar beside it, never quotation marks', async ({ page }) => {
  const why = 'The month-end close runs that night'
  const off = 'Vendor & team "unavailable"'
  await login(page)
  const headers = await authHeaders(page)
  const post = async (path: string, data: object) => {
    const r = await page.request.post(path, { headers, data })
    expect(r.ok(), await r.text()).toBe(true)
    return r.json()
  }
  const name = 'Quoted ' + Date.now()
  const email = `quoted-${Date.now()}@example.com`
  const start = Date.now() + 2 * 86400000
  const { users } = await post('/api/directory/ensure-users', { people: [{ email, name: 'Quinn Vendor', emailOnly: true }] })
  const { id } = await post('/api/collections/downtimes/records', { name, status: 'pending', start: new Date(start), end: new Date(start + 3600000) })
  await post('/api/collections/downtime_participants/records', { downtime: id, user: users[email], kind: 'approve' })

  // Declined from the link in the email.
  const link = (await mail(page, email, name)).html.match(/\/approve\/([A-Za-z0-9]+)/)![1]
  expect((await page.request.post('/api/approve/' + link, { data: { decision: 'rejected' } })).ok()).toBe(true)
  expect((await page.request.post(`/api/approve/${link}/reason`, { data: { reason: why } })).ok()).toBe(true)
  await page.goto('/approve/' + link)
  await expect(page.locator('.note .quote')).toHaveText(why)
  await keep(page, 'quote-approve')

  // To the admins.
  const told = (await mail(page, 'noa.peretz@corp.local', name)).html
  expect(told).toContain(why)
  expect(told).not.toMatch(/[“”]/)
  expect(told).toMatch(/border-(left|right):3px solid/)
  keepMail('quote-mail-declined', told)

  await page.goto('/')
  const card = await frontCard(page, name)
  await expect(card.locator('.quote')).toHaveText(why)
  await expect(card.locator('.need-m')).not.toContainText(why)
  await page.waitForTimeout(600) // the card has settled
  await keep(page, 'quote-home')

  // The reason for a cancellation, on the page and in the email.
  await post(`/api/downtimes/${id}/resolve`, { action: 'cancel', reason: off })
  await page.goto('/downtimes/' + id)
  await expect(page.locator('.note .quote')).toHaveText(off)
  await keep(page, 'quote-cancelled')
  const cancelled = (await mail(page, email, 'בוטלה: ' + name)).html
  expect(cancelled).toContain('Vendor &amp; team &quot;unavailable&quot;')
  expect(cancelled).toMatch(/border-right:3px solid/)
  keepMail('quote-mail-cancelled', cancelled)
})
