import { track, flush, expect, test, type Page } from './fixtures'
import { login } from './helpers'

function settingsCard(page: Page, heading: string | RegExp) {
  return page.locator('section').filter({ has: page.getByRole('heading', { name: heading }) })
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

async function expectAdminRoutesBlocked(page: Page) {
  await expect(page.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Groups', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Plan a downtime' })).toHaveCount(0)
  for (const path of ['/users', '/groups', '/downtimes/new']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/$/)
  }
}

test('saves custom reminders and email preferences, then restores default times', async ({ page }) => {
  await login(page, 'ymizrahi')
  await page.goto('/settings')
  const reminders = settingsCard(page, 'Remind me before a downtime starts')
  const defaults = reminders.getByText('You are using the default times.', { exact: false })
  const save = reminders.getByRole('button', { name: 'Save reminders' })
  const approveOnly = reminders.getByText('Only remind me about downtimes I need to approve').locator('..').getByRole('switch')

  async function saveReminders() {
    const [response] = await Promise.all([
      page.waitForResponse((response) =>
        response.request().method() === 'PATCH' && response.url().includes('/api/collections/users/records/'),
      ),
      save.click(),
    ])
    expect(response.ok()).toBe(true)
    await expect(page.locator('.tst[data-type=success] .tst-title').filter({ hasText: 'Saved' })).toBeVisible()
    return response.json()
  }

  await expect(defaults).toBeVisible()
  await expect(save).toBeDisabled()
  await expect(approveOnly).toHaveAttribute('aria-checked', 'false')

  await reminders.getByPlaceholder('45').fill('45')
  await reminders.getByRole('combobox').click()
  await page.getByRole('option', { name: 'minutes' }).click()
  await reminders.getByRole('button', { name: 'Add custom' }).click()
  await approveOnly.click()
  expect(await saveReminders()).toMatchObject({
    reminder_offsets: expect.arrayContaining([45]),
    email_prefs: { approve_only: true },
  })

  await page.reload()
  await expect(reminders.getByRole('button', { name: '45 min', exact: true })).toBeVisible()
  await expect(approveOnly).toHaveAttribute('aria-checked', 'true')
  await expect(defaults).toHaveCount(0)

  await reminders.getByRole('button', { name: 'No reminders' }).click()
  expect(await saveReminders()).toMatchObject({ reminder_offsets: [] })
  await page.reload()
  await expect(reminders.getByRole('button', { name: 'Use default times' })).toBeVisible()
  await expect(reminders.getByRole('button', { name: 'No reminders' })).toHaveCount(0)

  await reminders.getByRole('button', { name: 'Use default times' }).click()
  await approveOnly.click()
  expect(await saveReminders()).toMatchObject({
    reminder_offsets: null,
    email_prefs: { approve_only: false },
  })
  await page.reload()
  await expect(defaults).toBeVisible()
  await expect(approveOnly).toHaveAttribute('aria-checked', 'false')
})

test('applies the account language and document direction after reload', async ({ page }) => {
  await login(page, 'ymizrahi')
  await page.goto('/settings')

  const savedLanguage = page.waitForResponse((response) =>
    response.request().method() === 'PATCH' && response.url().includes('/api/collections/users/records/'),
  )
  await settingsCard(page, 'Language').getByRole('button', { name: 'עברית' }).click()
  expect(await (await savedLanguage).json()).toMatchObject({ language: 'he' })
  await expect(page.getByRole('heading', { name: 'הגדרות', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

  // Remove the browser preference so the account setting is the source on reload.
  await page.evaluate(() => localStorage.removeItem('downtime.lang'))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'הגדרות', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'he')

  await settingsCard(page, 'שפה').getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
})

test('validates a local password and uses it to sign back in', async ({ page }) => {
  await login(page, 'afriedman')
  await page.goto('/settings')
  const password = 'e2e-local-password-2026'
  const first = page.getByLabel('New password')
  const repeat = page.getByLabel('Repeat')
  const save = settingsCard(page, /Set a password|Change password/).getByRole('button', { name: 'Save' })

  await first.fill('short')
  await save.click()
  await expect(page.locator('.tst[data-type=warning] .tst-title').filter({ hasText: 'At least 8 characters.' })).toBeVisible()
  await first.fill(password)
  await repeat.fill('a-different-password')
  await save.click()
  await expect(page.locator('.tst[data-type=warning] .tst-title').filter({ hasText: "The passwords don't match." })).toBeVisible()
  await repeat.fill(password)
  await save.click()
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible()
  await expect(first).toHaveValue('')

  await signOut(page)
  await page.getByRole('tab', { name: 'App password', exact: true }).click()
  const passwordForm = page.getByRole('tabpanel', { name: 'App password', exact: true })
  await passwordForm.getByLabel('Work email').fill('avi.friedman@corp.local')
  await passwordForm.getByLabel('Password', { exact: true }).fill(password)
  await passwordForm.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByText('avi.friedman@corp.local', { exact: true })).toBeVisible()
})

test('saves app defaults across reloads', async ({ page }) => {
  await login(page)
  await page.goto('/settings')
  const defaults = settingsCard(page, /App defaults/)
  const sender = defaults.getByLabel('Email sender name')
  const address = defaults.getByLabel('App address (used in email links)')
  await expect(sender).toBeVisible()
  const emailLanguage = defaults.getByRole('combobox', { name: 'Default email language' })
  await expect(emailLanguage).toHaveText('עברית')
  const originalSender = await sender.inputValue()
  const originalAddress = await address.inputValue()
  const changedSender = 'Downtime E2E sender'
  const changedAddress = 'https://downtime-e2e.example.test'

  async function saveDefaults() {
    const saved = page.waitForResponse((response) =>
      response.request().method() === 'PATCH' && response.url().includes('/api/collections/app_settings/records/'),
    )
    await defaults.getByRole('button', { name: 'Save', exact: true }).click()
    expect((await saved).ok()).toBe(true)
  }

  try {
    await emailLanguage.click()
    await page.getByRole('option', { name: 'English' }).click()
    await sender.fill(changedSender)
    await address.fill(changedAddress)
    await saveDefaults()
    await page.reload()
    await expect(sender).toHaveValue(changedSender)
    await expect(address).toHaveValue(changedAddress)
    await expect(emailLanguage).toHaveText('English')
  } finally {
    await emailLanguage.click()
    await page.getByRole('option', { name: 'עברית' }).click()
    await sender.fill(originalSender)
    await address.fill(originalAddress)
    await saveDefaults()
  }
})

test('creates, renames and deletes a severity level', async ({ page }) => {
  await login(page)
  await page.goto('/settings')
  const severity = settingsCard(page, /Severity levels/)
  await severity.getByRole('button', { name: 'Add level' }).click()
  await severity.locator('[name="name_en"]').fill('New level')
  await severity.locator('[name="name_he"]').fill('חדש')
  await severity.getByRole('button', { name: 'Save', exact: true }).click()
  const newLevel = severity.locator('input[value="New level"]')
  await expect(severity.locator('input[value="חדש"]')).toBeVisible()
  const englishName = 'E2E test severity'
  const hebrewName = 'בדיקת חומרה'
  const renamedLevel = severity.locator(`input[value="${englishName}"]`)
  const row = renamedLevel.locator('..')
  await newLevel.fill(englishName)
  await newLevel.press('Tab')
  await expect(renamedLevel).toBeVisible()
  const hebrewInput = row.locator('input[dir="rtl"]')
  await hebrewInput.fill(hebrewName)
  await hebrewInput.press('Tab')
  await expect(row.locator(`input[value="${hebrewName}"]`)).toBeVisible()

  await page.reload()
  await expect(row.locator(`input[value="${hebrewName}"]`)).toBeVisible()
  await row.getByRole('button', { name: 'Delete' }).click()
  await expect(renamedLevel).toHaveCount(0)
  await page.reload()
  await expect(severity.getByRole('button', { name: 'Add level' })).toBeVisible()
  await expect(renamedLevel).toHaveCount(0)
})

test('manages roles and account activation from the user directory', async ({ page, browser, baseURL }) => {
  const account = await browser.newContext({ baseURL })
  try {
    const user = await track(await account.newPage())
    await login(user, 'mcohen')
    await signOut(user)
    await login(page)
    await page.goto('/users')

    const search = page.getByPlaceholder('Search people')
    await search.fill('noa.peretz@corp.local')
    const self = page.getByRole('row').filter({ hasText: 'noa.peretz@corp.local' })
    await expect(self.getByRole('combobox')).toBeDisabled()
    await expect(self.getByRole('button', { name: 'More' })).toHaveCount(0)

    await search.fill('maya.cohen@corp.local')
    const row = page.getByRole('row').filter({ hasText: 'maya.cohen@corp.local' })
    const role = row.getByRole('combobox')
    await expect(role).toHaveText('User')
    await role.click()
    await page.getByRole('option', { name: 'Viewer' }).click()
    await expect(role).toHaveText('Viewer')

    const roleFilter = page.getByRole('combobox').filter({ hasText: 'All roles' })
    await roleFilter.click()
    await page.getByRole('option', { name: 'Viewer' }).click()
    await expect(row).toBeVisible()

    await row.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Deactivate' }).click()
    await expect(row.getByText('Deactivated', { exact: true })).toBeVisible()

    await user.getByLabel('Username').fill('mcohen')
    await user.getByLabel('Windows password').fill('password')
    await user.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(user.locator('.tst[data-type=error] .tst-title').filter({ hasText: 'This account is disabled.' })).toBeVisible()
    await expect(user).toHaveURL(/\/login$/)

    await row.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Activate' }).click()
    await expect(row.getByText('Deactivated', { exact: true })).toHaveCount(0)
    await login(user, 'mcohen')
    await expect(user.getByText('Viewer · read only')).toBeVisible()
    await expectAdminRoutesBlocked(user)
    await user.goto('/settings')
    await expect(user.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
    await expect(user.getByRole('heading', { name: /App defaults|Severity levels/ })).toHaveCount(0)

    await role.click()
    await page.getByRole('option', { name: 'User', exact: true }).click()
    await expect(row).toHaveCount(0)
    await page.getByRole('combobox').filter({ hasText: 'Viewer' }).click()
    await page.getByRole('option', { name: 'All roles' }).click()
    await expect(role).toHaveText('User')
  } finally {
    for (const page of account.pages()) await flush(page)
    await account.close()
  }
})

test('requires authentication and keeps admin routes out of a regular account', async ({ page }) => {
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login$/)
  await login(page, 'okatz')

  await expectAdminRoutesBlocked(page)

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Remind me before a downtime starts' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /App defaults|Severity levels/ })).toHaveCount(0)
})

test('expired sessions return to login before loading protected settings', async ({ page }) => {
  await login(page)
  await page.evaluate(() => {
    const auth = JSON.parse(localStorage.getItem('pocketbase_auth')!)
    auth.token = 'header.' + btoa(JSON.stringify({ exp: 1 })) + '.signature'
    localStorage.setItem('pocketbase_auth', JSON.stringify(auth))
  })
  const requests: string[] = []
  page.on('request', request => {
    if (request.url().includes('/api/collections/app_settings/')) requests.push(request.url())
  })
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login$/)
  expect(requests).toEqual([])
})
