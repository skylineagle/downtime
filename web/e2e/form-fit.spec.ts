import { test, expect, type Page } from './fixtures'
import { fillSchedule, login } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/form-${name}.png` })
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** The page itself never scrolls, and every button in the bottom row is fully on screen. */
async function fits(page: Page, where: string) {
  const m = await page.evaluate(() => {
    const body = document.querySelector('.wbody')!
    return {
      page: document.documentElement.scrollHeight - innerHeight,
      wide: document.documentElement.scrollWidth - innerWidth,
      step: body.scrollHeight - body.clientHeight,
      buttons: [...document.querySelectorAll('.formfoot .btn')].filter(b => b.checkVisibility()).every(b => {
        const r = b.getBoundingClientRect()
        return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
      }),
    }
  })
  expect({ where, page: m.page <= 0, wide: m.wide <= 0, buttons: m.buttons }).toEqual({ where, page: true, wide: true, buttons: true })
  return m.step
}

// [width, height, every step also fits without scrolling inside itself]
const SIZES: [number, number, boolean][] = [
  [1920, 1080, true], [1440, 900, true], [1366, 768, true], [1280, 640, true],
  [1024, 768, true], [768, 1024, true], [390, 844, true], [320, 568, false],
]

test('every planner step and its buttons fit the screen', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(page)
  await page.goto('/downtimes/new')
  await page.locator('#name').fill('Core firewall upgrade')
  const steps = page.getByRole('navigation', { name: 'Steps' }).getByRole('button')
  const tight: string[] = []
  // Stacked on wide screens, one row of equal bars on phones.
  const spots = () => page.locator('.st-dot').evaluateAll(els => els.map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y)] }))
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(new Set((await spots()).map(p => p[0])).size).toBe(1)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(new Set((await spots()).map(p => p[1])).size).toBe(1)
  const check = async (s: number) => {
    for (const [width, height, whole] of SIZES) {
      await page.setViewportSize({ width, height })
      const where = `step ${s + 1} at ${width}x${height}`
      const over = await fits(page, where)
      if (whole && over > 0) tight.push(`${where}: ${over}px`)
      if ([1440, 1280, 390, 320].includes(width)) await shot(page, `${s + 1}-${width}`)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  }
  await check(0)
  await button(page, 'Next').click()
  const calendarCells = page.locator('#schedule-question .grid > *')
  while (await calendarCells.count() <= 7 + 5 * 7) await button(page, 'Next month').click()
  await check(1)
  await fillSchedule(page)
  await check(1)
  await button(page, 'Next').click()
  await page.locator('.sysrow button.field').click()
  await page.getByPlaceholder('Search or type a new one…').fill('Core switch')
  await page.getByRole('option').filter({ hasText: 'Core switch' }).first().click()
  await check(2)
  await button(page, 'Next').click()
  await expect(steps.nth(3)).toHaveAttribute('aria-current', 'step')
  await check(3)
  expect(tight).toEqual([])

  // Many systems scroll inside the step; the new one comes into view and the buttons stay.
  await steps.nth(2).click()
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /^\+ Add/ }).click()
    await page.keyboard.press('Escape')
  }
  await expect(page.locator('.sysrow').last()).toBeInViewport({ ratio: 0.9 })
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await fits(page, `six systems at ${width}x${height}`)
  }
  await shot(page, 'many-320')
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot(page, 'many-1440')

  await steps.nth(3).click()
  await button(page, 'Save as draft (no emails)').click()
  await expect(page).toHaveURL(/\/downtimes\/[a-z0-9]{15}$/)
  await button(page, 'Edit').click()
  await expect(page.locator('.woverview .wstep')).toHaveCount(4)
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await fits(page, `overview at ${width}x${height}`)
    // Too long for the screen, it scrolls; its steps never slide over each other.
    const gaps = await page.locator('.woverview .wstep').evaluateAll(els => els.slice(1).map((e, i) => e.getBoundingClientRect().top - Math.max(...[...els[i].querySelectorAll('*')].map(c => c.getBoundingClientRect().bottom))))
    expect(Math.min(...gaps), `overview at ${width}x${height}`).toBeGreaterThanOrEqual(0)
    if (width === 1440 || width === 390) await shot(page, `overview-${width}`)
  }
  await page.evaluate(() => localStorage.setItem('downtime.lang', 'he'))
  await page.reload()
  await page.locator('.st button').nth(1).click()
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await fits(page, `Hebrew at ${width}`)
    await shot(page, `he-${width}`)
  }
})
