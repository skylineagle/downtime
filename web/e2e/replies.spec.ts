import { test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login } from './helpers'

async function asked(admin: Page, name: string, email: string) {
  const headers = await authHeaders(admin)
  const start = new Date(Date.now() + 86400000)
  const d = await (await admin.request.post('/api/collections/downtimes/records', {
    headers, data: { name, start, end: new Date(start.getTime() + 3600000), status: 'pending' },
  })).json() as { id: string }
  const { users } = await (await admin.request.post('/api/directory/ensure-users', {
    headers, data: { people: [{ email, emailOnly: true }] },
  })).json() as { users: Record<string, string> }
  const p = await (await admin.request.post('/api/collections/downtime_participants/records', {
    headers, data: { downtime: d.id, user: users[email], kind: 'approve' },
  })).json() as { id: string }
  return { id: d.id, participant: p.id }
}
const reply = async (admin: Page, participant: string, text: string, from: string) =>
  expect((await admin.request.post('/api/e2e/reply', { headers: await authHeaders(admin), data: { participant, text, from } })).status()).toBe(204)
const state = async (admin: Page, id: string) =>
  (await (await admin.request.get('/api/collections/downtime_participants/records/' + id, { headers: await authHeaders(admin) })).json() as { state: string }).state

async function speak(page: Page, language: 'he' | '') {
  await page.evaluate(async (language) => {
    const a = JSON.parse(localStorage.getItem('pocketbase_auth')!)
    const r = await fetch(`/api/collections/users/records/${a.record.id}`, {
      method: 'PATCH', headers: { Authorization: a.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ language }),
    })
    if (!r.ok) throw new Error('language not saved')
    localStorage.setItem('pocketbase_auth', JSON.stringify({ ...a, record: { ...a.record, language } }))
  }, language)
}

test('an emailed answer becomes a card, and an admin records what it means', async ({ page }, info) => {
  const who = 'contact@vendor.example'
  await login(page)
  const { id, participant } = await asked(page, 'Vendor link upgrade', who)
  // The open page picks it up by itself.
  const long = 'Hi,\nWe are closing the month that night, so this will not work for us.\n' + 'Please talk to our shift lead first. '.repeat(20) + '\nLAST LINE'
  await reply(page, participant, long, 'boss@vendor.example')
  const card = await frontCard(page, 'replied by email')
  await expect(card).toContainText('Vendor link upgrade')
  await expect(card).toContainText('Sent from')
  // Long emails scroll to their end inside the card.
  const text = card.locator('.mail-text')
  expect(await text.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await text.evaluate(el => el.scrollTo(0, el.scrollHeight))
  await expect(card.getByText('LAST LINE')).toBeInViewport()
  await text.evaluate(el => el.scrollTo(0, 0))
  await page.screenshot({ path: info.outputPath('card-en.png') })

  await page.waitForTimeout(650) // a card that just came up ignores the rest of a double click
  await card.getByRole('button', { name: 'They decline', exact: true }).click()
  await expect.poll(() => state(page, participant)).toBe('rejected')
  await page.locator('.tst-action').filter({ hasText: 'Undo' }).last().click()
  await expect.poll(() => state(page, participant)).toBe('pending')
  await expect(card).toContainText('replied by email')

  // A second email joins the same card; putting it away answers nothing.
  await reply(page, participant, 'Any news?', who)
  await expect(card).toContainText('Any news?')
  await expect(card).not.toContainText('Sent from')
  await page.waitForTimeout(650)
  await card.getByRole('button', { name: 'Not an answer', exact: true }).click()
  await expect(page.locator('li.mail-card')).toHaveCount(0)
  expect(await state(page, participant)).toBe('pending')

  await reply(page, participant, 'מאשרים מצידנו, אפשר להתקדם. תודה', who)
  await frontCard(page, 'replied by email')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('card-phone.png'), fullPage: true })
  await page.waitForTimeout(650)
  await card.getByRole('button', { name: 'They approve', exact: true }).click()
  await expect.poll(() => state(page, participant)).toBe('approved')
  await page.goto('/downtimes/' + id)
  await expect(page.getByText(/recorded .*answer: Approved/).first()).toBeVisible()
  await expect(page.locator('.feed').getByText(/contact@vendor\.example.? replied by email/)).toBeVisible()
})

test('the card in Hebrew', async ({ page }, info) => {
  await login(page)
  const { participant } = await asked(page, 'שדרוג קו ספק', 'maya@vendor.example')
  await reply(page, participant, 'מאשרים מצידנו, אפשר להתקדם. תודה', 'maya@vendor.example')
  await speak(page, 'he')
  try {
    await page.reload()
    await frontCard(page, 'שדרוג קו ספק')
    await page.waitForTimeout(700)
    await page.screenshot({ path: info.outputPath('card-he.png') })
  } finally {
    await speak(page, '') // every test shares this admin
  }
})
