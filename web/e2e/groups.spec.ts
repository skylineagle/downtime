import { expect, test } from './fixtures'
import { login } from './helpers'

test('admin can create, edit, delete, and import groups with their members', async ({ page }) => {
  await login(page)
  await page.goto('/groups')
  await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()

  const groupName = `E2E crew ${Date.now()}`
  await page.getByRole('button', { name: 'New group' }).click()
  const createDialog = page.getByRole('dialog')
  await createDialog.getByLabel('Group name').fill(groupName)
  await createDialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: groupName })).toBeVisible()

  const addMembers = async (query: string, name: string) => {
    await page.getByRole('button', { name: '+ Add', exact: true }).click()
    const search = page.getByRole('dialog').getByPlaceholder('Type a name or email…')
    await search.fill(query)
    await page.getByRole('dialog').getByRole('button').filter({ hasText: name }).first().click()
    await search.press('Escape')
    await expect(page.locator('.people')).toContainText(name)
  }
  await addMembers('Dana', 'Dana Levi')
  await addMembers('Omer', 'Omer Katz')

  await page.getByRole('link', { name: 'Groups' }).first().click()
  const groupRow = page.locator('.rows li').filter({ hasText: groupName })
  await expect(groupRow).toContainText('Dana Levi')
  await expect(groupRow).toContainText('Omer Katz')

  await groupRow.getByRole('link').click()
  await page.getByRole('button', { name: 'Delete group' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).toHaveURL(/\/groups$/)
  await expect(page.getByText(groupName, { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Link an Outlook group…' }).click()
  const linkDialog = page.getByRole('dialog')
  await linkDialog.getByPlaceholder('Search Outlook groups…').fill('Network')
  const networkTeam = linkDialog.getByRole('button').filter({ hasText: 'Network Team' })
  await expect(networkTeam).toBeVisible()
  await networkTeam.click()

  await expect(page.getByRole('heading', { name: 'Network Team' })).toBeVisible()
  await expect(page.getByText(/linked to Outlook/)).toBeVisible()
  await expect(page.getByRole('heading', { name: /Members/ })).toContainText('2')

  const syncResponse = page.waitForResponse(response =>
    response.request().method() === 'POST' && /\/api\/groups\/[^/]+\/sync$/.test(response.url()),
  )
  await page.getByRole('button', { name: 'Sync now' }).click()
  expect((await syncResponse).ok()).toBe(true)

  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Group picker check')
  // The stepper checks the steps on the way, then opens the people step.
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('button', { name: /^Who needs to know/ }).click()
  await page.getByRole('button', { name: '+ Add person or group' }).first().click()
  await page.getByPlaceholder('Type a name or email…').fill('Network Team')
  await page.getByRole('dialog').getByRole('button').filter({ hasText: 'Network Team' }).first().click()
  await page.keyboard.press('Escape')
  const groupChip = page.locator('.chip').filter({ hasText: 'Network Team' })
  await expect(groupChip).toContainText('Network Team · 2')
  await expect(groupChip).toHaveAttribute('title', /Dana Levi/)
  await expect(groupChip).toHaveAttribute('title', /Avi Friedman/)
})
