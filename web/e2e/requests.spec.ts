import { closePage, extraPage, test, expect, type Page } from './fixtures'
import { ask, authHeaders, fillSchedule, frontCard, login, mail } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const steps = (page: Page) => page.getByRole('list', { name: 'Steps before the downtime' }).locator('> li')
const shot = async (page: Page, name: string) => {
  if (!process.env.REQUEST_SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${process.env.REQUEST_SHOTS}/${name}.png`, fullPage: true })
}

async function formStep(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: new RegExp('^' + name) }).click()
}

async function writeRequest(page: Page, name: string, approver?: string, attachment?: string) {
  await link(page, 'Request a downtime').first().click()
  await expect(page.getByRole('heading', { name: 'Request a downtime' })).toBeVisible()
  await page.locator('#name').fill(name)
  await page.locator('#purpose').fill('Move the busiest volumes to the new aggregate')
  await expect(button(page, 'Change')).toHaveCount(0)
  if (attachment) await page.getByTestId('attachment-input').setInputFiles({ name: attachment, mimeType: 'text/plain', buffer: Buffer.from('volumes') })
  await formStep(page, 'Schedule')
  await fillSchedule(page)
  await formStep(page, "What's affected")
  await page.locator('.sysrow button.field').first().click()
  await page.getByPlaceholder('Search or type a new one…').fill(`System of ${name}`)
  await page.getByRole('option').filter({ hasText: `System of ${name}` }).first().click()
  await formStep(page, 'Who needs to know')
  if (!approver) return
  const input = page.getByPlaceholder('Type a name or email…').first()
  await input.fill(approver)
  await page.locator('.pplist button').filter({ hasText: approver }).first().click()
  await expect(input).toHaveValue('')
}

async function chooseReviewer(page: Page, name: string) {
  const picker = page.getByLabel('Which admin should review it?')
  const label = await picker.locator('option').filter({ hasText: name }).textContent()
  await picker.selectOption({ label: label! })
}

test('a requester sends a downtime for review, fixes it and an admin publishes it', async ({ page, browser }) => {
  await login(page)
  const dana = await extraPage(browser)
  await login(dana, 'dlevi')
  await writeRequest(dana, 'NetApp aggregate move', 'Avi Friedman', 'volumes.txt')
  await chooseReviewer(dana, 'Noa Peretz')
  await expect(dana.getByText('Only Noa is emailed now. The other person hears about it once Noa publishes.')).toBeVisible()
  await shot(dana, 'form')
  await button(dana, 'Send for review').click()
  await expect(dana).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  const url = dana.url()

  await expect(dana.locator('.big-st')).toHaveText('In review')
  await expect(steps(dana).nth(0)).toContainText('Noa Peretz is checking it. You get an email either way.')
  await expect(steps(dana).nth(1)).toContainText('They are asked once Noa publishes.')
  await expect(steps(dana).nth(1)).toContainText('Not asked yet')
  await expect(button(dana, 'Publish & send emails')).toHaveCount(0)
  await shot(dana, 'requester-review')
  await dana.goto(url + '/edit')
  await expect(dana).toHaveURL(url)

  const request = await mail(page, 'noa.peretz@corp.local', 'בקשה לפרסום מאת Dana Levi: NetApp aggregate move')
  expect(request.html).toContain(new URL(url).pathname)
  expect(request.html).not.toContain('/approve/')

  await page.goto('/')
  await page.getByRole('tab', { name: /^Requests/ }).click()
  await expect(page.locator('.rows li').filter({ hasText: 'NetApp aggregate move' })).toContainText('Requested by Dana')
  await expect(page.locator('.rows li').filter({ hasText: 'NetApp aggregate move' })).toContainText('Waiting for you')
  const card = await frontCard(page, 'NetApp aggregate move')
  await expect(card).toContainText('Dana asks you to publish')
  await expect(card).toContainText('1 person to approve, 0 kept informed.')
  await shot(page, 'home')
  await card.getByRole('link', { name: 'Review request' }).click()
  await expect(steps(page).nth(0)).toContainText('Dana asked you to check this and publish it. Nobody else has been emailed yet.')
  await expect(page.getByText('Requested this · Contact')).toBeVisible()
  await expect(button(page, 'Approve')).toHaveCount(0)
  await expect(page.locator('.d-files li')).toContainText('volumes.txt')
  await shot(page, 'admin-review')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await shot(page, 'admin-review-phone')
  await page.setViewportSize({ width: 1280, height: 720 })

  await button(page, 'Send back').click()
  const sheet = page.getByRole('dialog', { name: 'Send back to Dana?' })
  await expect(sheet.getByRole('button', { name: 'Send back' })).toBeDisabled()
  await sheet.getByLabel('What should change?').fill('Can you move it to Wednesday night?')
  await shot(page, 'send-back')
  await sheet.getByRole('button', { name: 'Send back' }).click()
  await expect(steps(page).nth(0)).toContainText('Sent back by Noa')
  expect((await mail(page, 'dana.levi@corp.local', 'הוחזרה: NetApp aggregate move')).html).toContain('Can you move it to Wednesday night?')

  await dana.goto('/')
  const returned = await frontCard(dana, 'NetApp aggregate move')
  await expect(returned).toContainText('Noa sent this back')
  await shot(dana, 'requester-home')
  await dana.goto(url)
  await expect(steps(dana).nth(0)).toContainText('Can you move it to Wednesday night?')
  await shot(dana, 'requester-sent-back')
  await link(dana, 'Edit request').click()
  await expect(dana.getByLabel('Which admin should review it?')).toHaveValue(/.+/)
  await shot(dana, 'form-overview')
  await button(dana, 'Send for review').click()
  await expect(dana.locator('.big-st')).toHaveText('In review')
  await button(dana, 'Take back to edit').click()
  await expect(dana.locator('.big-st')).toHaveText('Draft')
  await link(dana, 'Edit request').click()
  await chooseReviewer(dana, 'Noa Peretz')
  await button(dana, 'Send for review').click()
  await expect(dana.locator('.big-st')).toHaveText('In review')

  await page.goto(url)
  await button(page, 'Publish & send emails').click()
  await expect(steps(page).nth(0)).toContainText('Published by Noa')
  await expect(steps(page).nth(1)).toContainText('0/1')
  await expect(page.locator('.big-st')).toContainText('Waiting for approval')
  await shot(page, 'published')
  expect((await mail(page, 'avi.friedman@corp.local', 'NetApp aggregate move')).html).toContain('/approve/')
  await mail(page, 'dana.levi@corp.local', 'פורסמה: NetApp aggregate move')

  await dana.goto(url)
  await expect(steps(dana).nth(0)).toContainText('Published by Noa')
  await expect(link(dana, 'Edit request')).toHaveCount(0)
  const headers = await authHeaders(dana)
  const stored = await (await dana.request.get('/api/collections/downtime_attachments/records?filter=name="volumes.txt"', { headers })).json() as { items: { id: string }[] }
  expect((await dana.request.delete(`/api/collections/downtime_attachments/records/${stored.items[0].id}`, { headers })).status()).toBe(404)
  await dana.getByPlaceholder('Add a comment…').fill('Thank you')
  await button(dana, 'Post').click()
  await expect(dana.locator('.feed')).toContainText('Thank you')
  await closePage(dana)
})

test('a viewer keeps a draft private to staff and must pick an admin', async ({ page, browser }) => {
  await login(page)
  const headers = await authHeaders(page)
  const added = await page.request.post('/api/directory/ensure-users', { headers, data: { people: [{ email: 'maya.cohen@corp.local', emailOnly: true }] } })
  const { users } = await added.json() as { users: Record<string, string> }
  const record = '/api/collections/users/records/' + users['maya.cohen@corp.local']
  const other = await page.request.post('/api/directory/ensure-users', { headers, data: { people: [{ email: 'yossi.mizrahi@corp.local', emailOnly: true }] } })
  const yossi = '/api/collections/users/records/' + (await other.json() as { users: Record<string, string> }).users['yossi.mizrahi@corp.local']
  const maya = await extraPage(browser)
  try {
    await page.request.patch(record, { headers, data: { role: 'viewer' } })
    await page.request.patch(yossi, { headers, data: { role: 'admin' } })
    await login(maya, 'mcohen')
    await writeRequest(maya, 'Badge reader update')
    await button(maya, 'Send for review').click()
    await expect(maya.getByText('Choose an admin to review it.')).toBeVisible()
    await button(maya, 'Save as draft').click()
    await expect(maya.getByText('This is a draft. Edit it to send it for review.')).toBeVisible()
    await maya.goto('/')
    await maya.getByRole('tab', { name: 'Drafts' }).click()
    await maya.getByRole('link', { name: /^Badge reader update/ }).click()
    await button(maya, 'Delete').click()
    await maya.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(maya).toHaveURL('/')
  } finally {
    await page.request.patch(record, { headers, data: { role: 'user' } })
    await page.request.patch(yossi, { headers, data: { role: 'user' } })
    await closePage(maya)
  }
})

test('a request cannot start in the past', async ({ page }) => {
  await login(page, 'dlevi')
  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Too late')
  await formStep(page, 'Schedule')
  const question = page.locator('#schedule-question')
  await button(page, 'Today').click()
  await question.getByRole('button', { name: '00:00', exact: true }).click()
  await question.getByRole('button', { name: /^30m/ }).click()
  await button(page, 'Next').click()
  await expect(page.getByText('Pick a start time that has not passed.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Schedule' })).toBeVisible()
  await ask(page, 'day')
  await button(page, 'Tomorrow').click()
  await expect(page.getByText('Pick a start time that has not passed.')).toHaveCount(0)
  await button(page, 'Next').click()
  await expect(page.locator('.sysrow')).toBeVisible()
})

test('an admin turns requests off and on for everyone else', async ({ page, browser }) => {
  await login(page)
  const dana = await extraPage(browser)
  const save = async (allowed: boolean) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: 'App defaults' }).click()
    const defaults = page.locator('form').filter({ has: page.getByRole('heading', { name: /App defaults/ }) })
    await defaults.getByLabel('Let users request downtimes').setChecked(allowed)
    if (!allowed) await shot(page, 'settings')
    await defaults.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible()
  }
  try {
    await login(dana, 'dlevi')
    await expect(link(dana, 'Request a downtime').first()).toBeVisible()
    await save(false)
    await expect(link(dana, 'Request a downtime')).toHaveCount(0)
    await expect(link(page, 'Plan a downtime').first()).toBeVisible()
    await dana.goto('/downtimes/new')
    await expect(dana).toHaveURL('/')
    await dana.goto('/settings')
    await expect(dana.getByLabel('Let users request downtimes')).toHaveCount(0)
  } finally {
    await save(true)
    await expect(link(dana, 'Request a downtime').first()).toBeVisible()
    await closePage(dana)
  }
})
