import { closePage, extraPage, test, expect, type Page } from './fixtures'
import { authHeaders, frontCard, login } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** An admin-planned downtime two days out with these approvers (directory usernames' emails). */
async function planned(admin: Page, name: string, approvers: string[]) {
  const headers = await authHeaders(admin)
  const start = new Date(Date.now() + 2 * 86400000)
  const d = await (await admin.request.post('/api/collections/downtimes/records', {
    headers, data: { name, start, end: new Date(start.getTime() + 3600000), status: 'pending' },
  })).json() as { id: string }
  const users = (await (await admin.request.post('/api/directory/ensure-users', {
    headers, data: { people: approvers.map(email => ({ email, emailOnly: true })) },
  })).json() as { users: Record<string, string> }).users
  const ids: string[] = []
  for (const email of approvers) {
    const p = await (await admin.request.post('/api/collections/downtime_participants/records', {
      headers, data: { downtime: d.id, user: users[email], kind: 'approve' },
    })).json() as { id: string }
    ids.push(p.id)
  }
  return { id: d.id, participants: ids }
}

const state = async (admin: Page, participant: string) =>
  (await (await admin.request.get('/api/collections/downtime_participants/records/' + participant,
    { headers: await authHeaders(admin) })).json() as { state: string }).state

test('approver undoes an answer from home and from the downtime page', async ({ page, browser }) => {
  await login(page)
  const { id, participants: [p] } = await planned(page, 'Undo from home', ['dana.levi@corp.local'])
  const dana = await extraPage(browser)
  await login(dana, 'dlevi')
  const card = await frontCard(dana, 'Undo from home')
  await card.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(dana.locator('li.need').filter({ hasText: 'Undo from home' })).toHaveCount(0)
  await expect.poll(() => state(page, p)).toBe('approved')
  // The toast's Undo goes to the server; the card asks again.
  await dana.locator('.tst-action').filter({ hasText: 'Undo' }).last().click()
  await expect(card).toContainText('Undo from home')
  await expect(card.getByRole('button', { name: 'Approve', exact: true })).toBeVisible()
  await expect.poll(() => state(page, p)).toBe('pending')

  // Decline, then the card's own Undo.
  await dana.waitForTimeout(450) // a card that just came up ignores the rest of a double click
  await card.getByRole('button', { name: 'Decline', exact: true }).click()
  await expect.poll(() => state(page, p)).toBe('rejected')
  await card.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll(() => state(page, p)).toBe('pending')

  // On the page: answer, undo from the toast, and "Change" still works.
  await dana.goto('/downtimes/' + id)
  await button(dana, 'Approve').click()
  await expect(dana.getByText(/You answered: Approved/)).toBeVisible()
  await dana.locator('.tst-action').filter({ hasText: 'Undo' }).last().click()
  await expect(button(dana, 'Approve')).toBeVisible()
  await dana.getByRole('button', { name: /Show more/ }).click()
  await expect(dana.getByText(/took back their answer/)).toHaveCount(3)
  await button(dana, 'Decline').click()
  await button(dana, 'Change').click()
  await button(dana, 'Approve').click()
  await expect(dana.getByText(/You answered: Approved/)).toBeVisible()
  await expect.poll(() => state(page, p)).toBe('approved')
  await closePage(dana)
})

test('admin undoes a recorded answer and going ahead anyway', async ({ page }) => {
  await login(page)
  const { id, participants: [p] } = await planned(page, 'Undo admin actions', ['dana.levi@corp.local'])
  await page.goto('/downtimes/' + id)
  await button(page, 'Record answer').first().click()
  await button(page, 'They declined').click()
  await expect(page.getByText(/An approver declined/)).toBeVisible()
  await button(page, 'Undo answer').click()
  await expect(page.getByText(/An approver declined/)).toHaveCount(0)
  await expect(page.getByText(/undid Dana Levi's recorded answer/)).toBeVisible()
  await expect.poll(() => state(page, p)).toBe('pending')

  await button(page, 'Record answer').first().click()
  await button(page, 'They declined').click()
  await page.getByRole('button', { name: /Go ahead anyway/ }).click()
  await expect(page.getByText(/An admin chose/)).toBeVisible()
  await page.locator('.tst-action').filter({ hasText: 'Undo' }).last().click()
  await expect(page.getByText(/An approver declined/)).toBeVisible()
  await expect(page.getByText(/took back going ahead anyway/)).toBeVisible()
})
