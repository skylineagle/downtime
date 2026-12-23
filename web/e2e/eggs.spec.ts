import { closePage, expect, extraPage, test, type Page } from './fixtures'
import { authHeaders, login } from './helpers'
import { ROOMS } from '../src/eggs/rollback/rooms'
import { playRoom } from './rollback-rooms'

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

const egg = (page: Page, name: string) => page.locator(`[role=dialog][data-egg=${name}]`)
const openMenu = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

async function leave(page: Page, name: string) {
  await expect(egg(page, name)).toBeVisible()
  await egg(page, name).getByRole('button', { name: 'Close', exact: true }).first().click()
  await expect(egg(page, name)).toHaveCount(0)
}

test('pressing the logo twice throws confetti and opens the break room', async ({ page }) => {
  await login(page, 'mcohen')
  await openMenu(page, 'Maya Cohen')
  await expect(page.getByRole('menuitem', { name: 'Break room' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.locator('.shell-brand').click()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.locator('.shell-brand').dblclick()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(1)
  await expect(page.getByText('Secret 1 of 9 found', { exact: true })).toBeVisible()
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(0)

  await openMenu(page, 'Maya Cohen')
  await page.getByRole('menuitem', { name: 'Break room' }).click()
  await expect(page).toHaveURL('/break-room')
  await expect(page.locator('[data-tile]')).toHaveCount(1)
  await expect(page.locator('[data-hidden-tile]')).toHaveCount(8)
  await page.reload()
  await expect(page.locator('[data-tile=confetti]')).toBeVisible()
})

test('a run from the empty "Needs you" lands on the shared scoreboard', async ({ page, browser }) => {
  await page.route('**/api/collections/downtimes/records**', (route) => route.fulfill({ json: { page: 1, perPage: 500, totalItems: 0, totalPages: 0, items: [] } }))
  await login(page, 'mcohen')
  await page.getByRole('button', { name: 'Nothing needs you right now.' }).click()
  await egg(page, 'uptime').getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByTestId('final-score')).toBeVisible({ timeout: 40_000 })
  const score = await page.getByTestId('final-score').innerText()
  await expect(page.getByTestId('standings').locator('[data-me]')).toContainText(score)
  await leave(page, 'uptime')

  const omer = await extraPage(browser)
  await login(omer, 'okatz')
  await omer.goto('/break-room')
  await expect(omer.getByTestId('standings')).toContainText('Maya Cohen')
  await expect(omer.getByTestId('standings')).toContainText(score)
  await closePage(omer)
})

test('playing with the lights blows a fuse', async ({ page }) => {
  await login(page, 'mcohen')
  for (const mode of ['Dark mode', 'Light mode', 'Dark mode', 'Light mode']) {
    await openMenu(page, 'Maya Cohen')
    await page.getByRole('menuitem', { name: mode }).click()
  }
  await expect(egg(page, 'blackout')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(egg(page, 'blackout')).toHaveCount(0)
})

test('the code and the search both lead to five nines', async ({ page }) => {
  await login(page, 'mcohen')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const key of CODE) await page.keyboard.press(key)
  await leave(page, 'nines')

  const search = page.getByRole('searchbox')
  await search.fill('payroll')
  await search.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await search.fill('Five nines')
  await search.press('Enter')
  await egg(page, 'nines').getByRole('button', { name: 'Play', exact: true }).click()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('final-score')).toHaveText('0', { timeout: 15_000 })
  await leave(page, 'nines')
})

test('pressing Today over and over breaks the calendar', async ({ page }) => {
  await login(page, 'mcohen')
  await page.goto('/calendar')
  await page.getByRole('button', { name: 'Today', exact: true }).click({ clickCount: 5 })
  await leave(page, 'freeze')
  await expect(page).toHaveURL('/calendar')
})

const HOUR = 36e5
const TICK_MS = 1000 / 60
const LATE_RELEASE = 4
const REWIND_MS = 800
const CLEARED_MS = 1450
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }

interface Plan {
  name: string
  hour: number
  hours: number
  approver?: string
  systems?: number
  rollback?: number
}

async function add<Row extends { id: string }>(page: Page, collection: string, data: object) {
  const response = await page.request.post(`/api/collections/${collection}/records`, { headers: await authHeaders(page), data })
  expect(response.status()).toBe(200)
  return await response.json() as Row
}

async function plan(page: Page, { name, hour, hours, approver, systems = 0, rollback = 0 }: Plan) {
  const start = new Date()
  start.setDate(start.getDate() + 60)
  start.setHours(hour, 0, 0, 0)
  const downtime = await add(page, 'downtimes', { name, status: 'pending', start, end: new Date(start.getTime() + hours * HOUR), rollback_minutes: rollback })
  const headers = await authHeaders(page)
  let approval = ''
  if (approver) {
    const response = await page.request.post('/api/directory/ensure-users', { headers, data: { people: [{ email: approver }] } })
    const { users } = await response.json() as { users: Record<string, string> }
    approval = (await add(page, 'downtime_participants', { downtime: downtime.id, user: users[approver], kind: 'approve' })).id
  }
  if (systems) {
    const { items } = await (await page.request.get('/api/collections/severities/records', { headers })).json() as { items: { id: string }[] }
    for (let index = 0; index < systems; index++) {
      const target = await add(page, 'targets', { name: `${name} ${index}` })
      await add(page, 'downtime_affected', { downtime: downtime.id, target: target.id, severity: items[0].id })
    }
  }
  return { path: '/downtimes/' + downtime.id, approval, remove: () => page.request.delete('/api/collections/downtimes/records/' + downtime.id, { headers }) }
}

async function decide(page: Page, approval: string, decision: 'approved' | 'rejected') {
  const response = await page.request.post(`/api/participants/${approval}/decide`, { headers: await authHeaders(page), data: { decision } })
  expect(response.ok()).toBe(true)
}

test('holding a status plays that downtime\'s trailer', async ({ page }) => {
  await login(page)
  const downtime = await plan(page, { name: 'Trailer night', hour: 10, hours: 2 })
  await page.goto(downtime.path)
  const status = page.locator('.big-st')
  await status.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await status.click({ delay: 1200 })
  await expect(egg(page, 'trailer')).toContainText('Trailer night')
  await expect(egg(page, 'trailer')).not.toContainText('Now showing:')
  await egg(page, 'trailer').getByRole('button', { name: 'Roll the trailer' }).click()
  await expect(egg(page, 'trailer')).toContainText('Rollback may be required')
  await leave(page, 'trailer')
  await downtime.remove()
})

test('the downtime decides what kind of film it gets', async ({ page, browser }) => {
  await login(page)
  const dana = await extraPage(browser)
  await login(dana, 'dlevi')
  const duel = await plan(page, { name: 'Duel', hour: 2, hours: 1, systems: 5, approver: 'dana.levi@corp.local' })
  await decide(dana, duel.approval, 'rejected')
  await closePage(dana)
  const films = [
    { downtime: duel, kind: 'A western', opening: 'This town had one change window.' },
    { downtime: await plan(page, { name: 'Night shift', hour: 2, hours: 1, systems: 5 }), kind: 'A horror film', opening: 'Everyone else had gone home.' },
    { downtime: await plan(page, { name: 'Launch day', hour: 10, hours: 1, systems: 5 }), kind: 'A space epic', opening: 'Every generation gets one maintenance window.' },
    { downtime: await plan(page, { name: 'Quick job', hour: 10, hours: 1 }), kind: 'A heist', opening: 'The plan was simple.' },
  ]
  for (const { downtime, kind, opening } of films) {
    await page.goto(downtime.path)
    await page.locator('.big-st').click({ delay: 1200 })
    await expect(egg(page, 'trailer')).toContainText(`Now showing: ${kind}`)
    await egg(page, 'trailer').getByRole('button', { name: 'Roll the trailer' }).click()
    await expect(egg(page, 'trailer')).toContainText(opening)
    await leave(page, 'trailer')
    await downtime.remove()
  }
})

test('every rollback room has a way out', () => {
  for (const { id } of ROOMS) {
    const { runs, ghosts, par } = playRoom(id)
    expect(runs.at(-1)?.outcome, id).toBe('exit')
    expect(ghosts, id).toBe(par)
  }
})

test('holding the rollback time opens the rooms, and playing well earns a feat', async ({ page }) => {
  await page.clock.install()
  await login(page)
  const downtime = await plan(page, { name: 'Way back', hour: 10, hours: 2, rollback: 30 })
  await page.goto(downtime.path)
  await page.locator('.win-back').click({ delay: 1200 })
  await egg(page, 'rollback').getByRole('button', { name: 'Play', exact: true }).click()
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000))
  for (const { id } of ROOMS.slice(0, 3)) {
    for (const [index, { strokes }] of playRoom(id).runs.entries()) {
      if (index) {
        await page.keyboard.press('Space')
        await page.clock.runFor(REWIND_MS)
      }
      for (const { way, held, rest } of strokes) {
        if (way) {
          await page.keyboard.down(KEYS[way])
          await page.clock.runFor((held + LATE_RELEASE) * TICK_MS)
          await page.keyboard.up(KEYS[way])
        }
        await page.clock.runFor(rest * TICK_MS)
      }
    }
    await page.clock.runFor(CLEARED_MS)
  }
  await page.clock.resume()
  await expect(page.getByText('Feat earned', { exact: true })).toBeVisible()
  await leave(page, 'rollback')
  await page.goto('/break-room')
  await page.getByRole('tab', { name: 'Rollback' }).click()
  await expect(page.getByTestId('feats').locator('[data-earned]')).toContainText('Three rooms in a row without a wasted rollback')
  await downtime.remove()
})

test('pressing your own answer five times seats you on the change board', async ({ page, browser }) => {
  await login(page)
  const downtime = await plan(page, { name: 'Board meeting', hour: 10, hours: 2, approver: 'maya.cohen@corp.local' })
  const maya = await extraPage(browser)
  await login(maya, 'mcohen')
  await decide(maya, downtime.approval, 'approved')
  await maya.goto(downtime.path)
  const answer = maya.locator('ul.select-none .pst').first()
  await answer.click({ clickCount: 4 })
  await expect(maya.getByRole('dialog')).toHaveCount(0)
  await answer.click()
  await egg(maya, 'board').getByRole('button', { name: 'Play', exact: true }).click()
  await expect(async () => {
    await maya.keyboard.press('ArrowLeft')
    await expect(maya.getByTestId('final-score')).toBeVisible({ timeout: 400 })
  }).toPass({ timeout: 45_000 })
  await leave(maya, 'board')
  await closePage(maya)
  await downtime.remove()
})

test('the intern stays until you search for them again', async ({ page }) => {
  await login(page)
  const intern = page.locator('canvas[data-egg=intern]')
  const search = page.getByRole('searchbox')
  await search.fill('Intern')
  await search.press('Enter')
  await expect(intern).toHaveCount(1)
  await page.getByRole('link', { name: 'Calendar', exact: true }).first().click()
  await expect(page).toHaveURL(/calendar/)
  await expect(intern).toHaveCount(1)
  await page.getByRole('link', { name: 'Downtimes', exact: true }).first().click()
  await search.fill('intern')
  await search.press('Enter')
  await expect(intern).toHaveCount(0)
})

test('holding the logo throws confetti without leaving the page', async ({ page }) => {
  await login(page)
  await page.goto('/calendar')
  await page.locator('.shell-brand').click({ delay: 1200 })
  await expect(page.locator('canvas[data-egg=confetti]')).toHaveCount(1)
  await expect(page).toHaveURL(/calendar/)
})

test('the daily run is one try with a board of its own', async ({ page }) => {
  await page.route('**/api/collections/downtimes/records**', (route) => route.fulfill({ json: { page: 1, perPage: 500, totalItems: 0, totalPages: 0, items: [] } }))
  await login(page, 'dlevi')
  const start = () => page.getByRole('button', { name: 'Nothing needs you right now.' }).click()
  await start()
  await egg(page, 'uptime').getByRole('button', { name: "Play today's run" }).click()
  await expect(page.getByTestId('final-score')).toBeVisible({ timeout: 40_000 })
  const score = await page.getByTestId('final-score').innerText()
  await expect(egg(page, 'uptime').getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByTestId('standings').locator('[data-me]')).toContainText(score)
  await leave(page, 'uptime')

  await start()
  await expect(egg(page, 'uptime')).toContainText(`Today's run: ${score}`)
  await expect(egg(page, 'uptime').getByRole('button', { name: "Play today's run" })).toHaveCount(0)
  await leave(page, 'uptime')

  await page.goto('/break-room')
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(page.getByTestId('standings').locator('li')).toHaveCount(1)
  await expect(page.getByTestId('standings')).toContainText(score)
})

test('the break room fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await login(page)
  await page.goto('/break-room')
  const tile = page.locator('[data-tile], [data-hidden-tile]').first()
  await expect(tile).toBeVisible()
  const box = await tile.boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
})
