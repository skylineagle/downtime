import { closePage, extraPage, test, expect } from './fixtures'
import { login } from './helpers'

test('home puts "Needs you" beside the list, also when nothing is waiting, and above it on narrow screens', async ({ page, browser }) => {
  await login(page)
  const p = await extraPage(browser)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.route('**/api/collections/downtimes/records?**', r => r.fulfill({ json: { page: 1, perPage: 500, totalItems: 0, totalPages: 0, items: [] } }))
  await login(p, 'dlevi')
  const needs = p.getByRole('region', { name: /Needs you/ })
  await expect(needs.getByText('Nothing needs you right now.')).toBeVisible()
  const boxes = async () => ({ n: (await needs.boundingBox())!, l: (await p.locator('.list-body').boundingBox())!, s: (await p.locator('.home-search').boundingBox())! })
  for (const width of [1920, 1440, 1280, 1024]) {
    await p.setViewportSize({ width, height: 900 })
    const { n, l, s } = await boxes()
    expect(n.x, String(width)).toBeGreaterThan(l.x + l.width)
    expect(n.y, String(width)).toBeLessThan(s.y)
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (process.env.SHOTS && width === 1440) await p.screenshot({ path: `${process.env.SHOTS}/home-none.png` })
  }
  // Beside the list, searching leaves it alone.
  await p.getByPlaceholder('Search name, system or tag').fill('zzz')
  await expect(needs).toBeVisible()
  await p.getByPlaceholder('Search name, system or tag').fill('')
  for (const width of [768, 390]) {
    await p.setViewportSize({ width, height: 844 })
    const { n, l } = await boxes()
    expect(n.y + n.height, String(width)).toBeLessThanOrEqual(l.y)
  }
  await closePage(p)
})
