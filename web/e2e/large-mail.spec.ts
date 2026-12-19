import { randomUUID } from 'node:crypto'
import { closePage, extraPage, expect, test } from './fixtures'
import { authHeaders, login, mail, setAppPassword } from './helpers'

const records = (collection: string) => '/api/collections/' + collection + '/records'

test('large SMTP service lists fit both email layouts and preserve all services in the invite', async ({ page, browser, baseURL }) => {
  await login(page)
  const headers = await authHeaders(page)
  const suffix = randomUUID().slice(0, 8)
  const subject = 'Large service list ' + suffix
  const approver = { name: 'מאשר השבתה', email: 'large-approve-' + suffix + '@example.com' }
  const informed = { name: 'Informed recipient', email: 'large-inform-' + suffix + '@example.com' }
  const create = async (collection: string, data: object) => {
    const response = await page.request.post(records(collection), { headers, data })
    expect(response.ok(), await response.text()).toBe(true)
    return (await response.json() as { id: string }).id
  }

  const start = Date.now() + 30 * 24 * 60 * 60 * 1000
  const [recipients, severities, downtime] = await Promise.all([
    page.request.post('/api/directory/ensure-users', { headers, data: { people: [approver, informed] } }),
    page.request.get(records('severities'), {
      headers, params: { filter: 'name_en = "No impact" || name_en = "Full outage"' },
    }),
    create('downtimes', { name: subject, status: 'draft', start: new Date(start), end: new Date(start + 3_600_000) }),
  ])
  expect(recipients.ok(), await recipients.text()).toBe(true)
  expect(severities.ok(), await severities.text()).toBe(true)
  const { users } = await recipients.json() as { users: Record<string, string> }
  const { items } = await severities.json() as { items: { id: string; name_en: string }[] }
  const mild = items.find(row => row.name_en === 'No impact')!.id
  const critical = items.find(row => row.name_en === 'Full outage')!.id
  const updateLanguage = await page.request.patch(records('users') + '/' + users[informed.email], {
    headers, data: { language: 'en' },
  })
  expect(updateLanguage.ok(), await updateLanguage.text()).toBe(true)

  const preview = [
    'מ'.repeat(68) + '⚙️😀' + 'ש'.repeat(40) + suffix,
    'X'.repeat(110) + suffix,
    '<img src=x onerror=alert(1)> ' + suffix,
    'Core, primary; west ' + suffix,
    'Final critical service ' + suffix,
  ]
  const remaining = Array.from({ length: 31 }, (_, i) => 'Background service ' + i + ' ' + suffix)
  for (const [names, severity] of [[remaining, mild], [preview, critical]] as const) {
    await Promise.all(names.map(async name => {
      const target = await create('targets', { kind: 'service', name })
      await create('downtime_affected', { downtime, target, severity })
    }))
  }
  await create('downtime_participants', { downtime, user: users[approver.email], kind: 'approve' })
  await create('downtime_participants', { downtime, user: users[informed.email], kind: 'inform' })
  const published = await page.request.patch(records('downtimes') + '/' + downtime, { headers, data: { status: 'pending' } })
  expect(published.ok(), await published.text()).toBe(true)

  const [approval, information] = await Promise.all([
    mail(page, approver.email, subject),
    mail(page, informed.email, subject),
  ])
  const rendered = await browser.newPage()
  const origin = new URL(baseURL!).origin
  const details = origin + '/downtimes/' + downtime
  let approvalPath = ''
  try {
    for (const { message, recipient, lang, dir, more, all, severe, mildLabel } of [
      {
        message: approval, recipient: approver.email, lang: 'he', dir: 'rtl',
        more: '31 שירותים מושפעים נוספים', all: 'לכל השירותים המושפעים',
        severe: 'השבתה מלאה', mildLabel: 'ללא השפעה',
      },
      {
        message: information, recipient: informed.email, lang: 'en', dir: 'ltr',
        more: '31 more affected services', all: 'View all affected services',
        severe: 'Full outage', mildLabel: 'No impact',
      },
    ]) {
      expect(message.to).toEqual([recipient])
      await rendered.setContent(message.html)
      await expect(rendered.locator('html')).toHaveAttribute('lang', lang)
      await expect(rendered.locator('body')).toHaveCSS('direction', dir)
      await expect(rendered.locator('bdi')).toHaveCount(preview.length)
      expect((await rendered.locator('bdi').allTextContents()).sort()).toEqual([...preview].sort())
      // "N more affected services" and the link to all of them read as one line.
      const moreLine = rendered.locator('p').filter({ hasText: more })
      await expect(moreLine).toBeVisible()
      await expect(moreLine.getByRole('link', { name: all })).toBeVisible()
      await expect(rendered.locator('img, script')).toHaveCount(0)

      const fullList = rendered.getByRole('link', { name: all })
      const href = await fullList.getAttribute('href')
      const links = (await rendered.getByRole('link').evaluateAll(elements => elements.map(element => element.getAttribute('href'))))
        .filter(link => !link?.startsWith('mailto:'))
      await expect(rendered.locator('a[href^="mailto:"]')).toHaveCount(1)
      if (lang === 'he') {
        expect(href).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/approve\/[A-Za-z0-9]{40}$/)
        const approvalUrl = new URL(href!)
        expect(approvalUrl.origin).toBe(origin)
        approvalPath = approvalUrl.pathname
        await expect(rendered.getByRole('link', { name: 'צפייה ואישור' })).toHaveAttribute('href', href!)
        expect(links).toEqual([href, href, details])
      } else {
        expect(href).toBe(details)
        await expect(rendered.getByRole('link', { name: 'View downtime details' })).toHaveAttribute('href', details)
        expect(links).toEqual([details, details])
      }

      for (const width of [320, 900]) {
        await rendered.setViewportSize({ width, height: 900 })
        const bounds = await rendered.locator('table table').first().evaluate(card => {
          const box = card.getBoundingClientRect()
          return { left: box.left, right: box.right, width: box.width, scrollWidth: document.documentElement.scrollWidth }
        })
        expect(bounds.left).toBeGreaterThanOrEqual(16)
        expect(bounds.right).toBeLessThanOrEqual(width - 16)
        expect(bounds.width).toBe(Math.min(width - 32, 560))
        expect(bounds.scrollWidth).toBe(width)
        const longName = rendered.locator('bdi').filter({ hasText: preview[0] })
        expect(await longName.evaluate(node => node.getClientRects().length)).toBeGreaterThan(1)
      }

      expect(message.attachments).toHaveLength(1)
      const calendar = message.attachments[0]
      expect(calendar).toContain('\r\n ')
      for (const line of calendar.split('\r\n')) {
        expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75)
      }
      const location = calendar.replace(/\r\n[ \t]/g, '').split('\r\n').find(line => line.startsWith('LOCATION:'))
      const calendarText = (text: string) => text.replace(/[,;]/g, '\\$&')
      for (const name of preview) expect(location).toContain(calendarText(name + ' (' + severe + ')'))
      for (const name of remaining) expect(location).toContain(calendarText(name + ' (' + mildLabel + ')'))
    }
  } finally {
    await rendered.close()
  }

  const publicApproval = await page.request.get('/api' + approvalPath)
  expect(publicApproval.ok(), await publicApproval.text()).toBe(true)
  const { affected } = await publicApproval.json() as { affected: { target: string }[] }
  expect(affected.map(row => row.target).sort()).toEqual([...preview, ...remaining].sort())

  const guest = await extraPage(browser)
  try {
    await guest.goto(origin + approvalPath)
    await guest.getByRole('searchbox', { name: 'Search services' }).fill(remaining.at(-1)!)
    await expect(guest.getByText(remaining.at(-1)!, { exact: true })).toBeVisible()
    await guest.goto(details)
    await setAppPassword(page, informed.email, 'informed-pass-1')
    await guest.locator('#login-user').fill(informed.email)
    await guest.locator('#login-pass').fill('informed-pass-1')
    await guest.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(guest).toHaveURL(details)
    await expect(guest.getByRole('heading', { name: subject })).toBeVisible()
    await guest.getByRole('heading', { name: "What's affected" }).click()
    await guest.getByRole('searchbox', { name: 'Search services' }).fill(remaining.at(-1)!)
    await expect(guest.getByText(remaining.at(-1)!, { exact: true })).toBeVisible()
    await expect(guest.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0)
  } finally {
    await closePage(guest)
  }
})
