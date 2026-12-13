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
  await createDialog.getByRole('button', { name: 'Add', exact: true }).click()
  const peopleSearch = page.getByPlaceholder('Type a name or email…')
  await peopleSearch.fill('Dana')
  await page.getByRole('option', { name: /Dana Levi/ }).click()
  await expect(createDialog.getByTitle('dana.levi@corp.local')).toBeVisible()
  await peopleSearch.press('Escape')
  await createDialog.getByRole('button', { name: 'Save' }).click()

  const groupCard = page.locator('div.rounded-3xl.border.bg-card').filter({ hasText: groupName })
  await expect(groupCard).toContainText('Dana Levi')

  await groupCard.getByRole('button', { name: 'Edit' }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByPlaceholder('Type a name or email…').fill('Omer')
  await page.getByRole('option', { name: /Omer Katz/ }).click()
  await page.getByPlaceholder('Type a name or email…').press('Escape')
  await editDialog.getByRole('button', { name: 'Save' }).click()
  await expect(groupCard).toContainText('Omer Katz')

  page.once('dialog', dialog => dialog.accept())
  await groupCard.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(groupName, { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Link an Outlook group…' }).click()
  const linkDialog = page.getByRole('dialog')
  await linkDialog.getByPlaceholder('Search Outlook groups…').fill('Network')
  const networkTeam = linkDialog.getByRole('button').filter({ hasText: 'Network Team' })
  await expect(networkTeam).toBeVisible()
  await networkTeam.click()

  const importedGroup = page.locator('div.rounded-3xl.border.bg-card').filter({ hasText: 'Network Team' })
  await expect(importedGroup).toContainText('linked to Outlook')
  await expect(importedGroup).toContainText('2 people')

  const syncResponse = page.waitForResponse(response =>
    response.request().method() === 'POST' && /\/api\/groups\/[^/]+\/sync$/.test(response.url()),
  )
  await importedGroup.getByRole('button', { name: 'Sync now' }).click()
  expect((await syncResponse).ok()).toBe(true)

  await page.goto('/downtimes/new')
  await page.getByRole('button', { name: 'People', exact: true }).click()
  await page.getByRole('button', { name: 'Add person or group' }).first().click()
  await page.getByPlaceholder('Type a name or email…').fill('Network Team')
  await page.getByRole('option', { name: /Network Team/ }).click()
  const groupChip = page.getByRole('button', { name: /Network Team/ })
  await expect(groupChip).toBeVisible()
  await groupChip.click()
  await expect(page.getByTitle('dana.levi@corp.local')).toBeVisible()
  await expect(page.getByTitle('avi.friedman@corp.local')).toBeVisible()
})
