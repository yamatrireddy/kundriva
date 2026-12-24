import { join } from 'node:path'
import { expect, nav, test } from './app'

const shots = process.env['KUNDRIVA_SHOTS']

test('the window has its own title bar and no system menu', async ({ run: { page, app } }) => {
  const win = () => app.evaluate(({ BrowserWindow, Menu }) => { const w = BrowserWindow.getAllWindows()[0]!; return { max: w.isMaximized(), min: w.isMinimized(), menu: Menu.getApplicationMenu() !== null, frame: w.getSize()[1]! - w.getContentSize()[1]! } })
  if (process.platform !== 'darwin') expect((await win()).menu).toBe(false)
  // It opens filling the screen.
  await expect.poll(async () => (await win()).max).toBe(true)
  await page.getByRole('button', { name: 'Restore window' }).click()
  await expect.poll(async () => (await win()).max).toBe(false)
  // Windows adds a hidden overhang to a maximized window, so the frame is measured now.
  expect((await win()).frame).toBe(0)
  await page.getByRole('button', { name: 'Maximize window' }).click()
  await expect.poll(async () => (await win()).max).toBe(true)
  if (shots) await page.screenshot({ path: join(shots, 'maximized.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Restore window' }).click()
  await expect.poll(async () => (await win()).max).toBe(false)
  await expect(page.getByRole('button', { name: 'Maximize window' })).toBeVisible()
  await page.getByRole('button', { name: 'Minimize window' }).click()
  await expect.poll(async () => (await win()).min).toBe(true)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.restore())
  await expect.poll(async () => (await win()).min).toBe(false)
})

test('the menu stands left and right of the page and the header has no bar', async ({ run: { page, app } }) => {
  const menu = page.getByRole('navigation', { name: 'Main' })
  const names = ['Dashboard', 'Generate Kundali', 'Vedic Astrology', 'Lal Kitab', 'Kundali Matching', 'Panchang', 'Rashifal', 'Dasha', 'Varshphal', 'Saved Profiles', 'Reports', 'Settings']
  const gaps = () => menu.evaluate((n) => { const b = [...n.querySelectorAll('button')].map((x) => x.getBoundingClientRect()); return Math.min(...b.map((r) => Math.min(r.left, r.top, innerWidth - r.right, innerHeight - r.bottom))) })
  for (const name of names) {
    await nav(page, name)
    await expect(menu.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'page')
    // The last thing on a page can be scrolled clear of the menu.
    expect(await page.locator('main').evaluate((m) => { m.scrollTop = m.scrollHeight; const end = m.firstElementChild!.getBoundingClientRect().bottom; m.scrollTop = 0; return end <= document.querySelector('.orbit-core')!.getBoundingClientRect().top }), name).toBe(true)
  }
  expect(await gaps()).toBeGreaterThan(8)
  // Neither arc covers the page, also in the smallest window.
  for (const size of [[900, 620], [1240, 820]] as const) {
    await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setSize(w, h), size)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(size[0])
    await page.waitForTimeout(700)
    const clear = await menu.evaluate((n) => {
      const text = document.querySelector('main')!.firstElementChild!.getBoundingClientRect()
      const [left, right] = [...n.querySelectorAll('ul')].map((u) => [...u.querySelectorAll('button')].map((b) => b.getBoundingClientRect()))
      const apart = (r: DOMRect[]) => r.every((b, i) => !i || b.top >= r[i - 1]!.bottom - 1)
      return { left: left!.every((b) => b.right <= text.left + 12), right: right!.every((b) => b.left >= text.right - 12), apart: apart(left!) && apart(right!), wide: [...left!, ...right!].every((b) => b.width > b.height * 2.5), inside: [...left!, ...right!].every((b) => b.top >= 0 && b.bottom <= innerHeight) }
    })
    expect(clear).toEqual({ left: true, right: true, apart: true, wide: true, inside: true })
  }
  const bar = await page.getByRole('banner').evaluate((h) => { const all = [h, document.querySelector('.drag')!]; return all.map((e) => `${getComputedStyle(e).backgroundColor} ${getComputedStyle(e).borderBottomWidth}`) })
  expect(bar).toEqual(['rgba(0, 0, 0, 0) 0px', 'rgba(0, 0, 0, 0) 0px'])
})

test('the page scrolls without a visible scrollbar', async ({ run: { page } }) => {
  await nav(page, 'Settings')
  const main = page.locator('main')
  const top = () => main.evaluate((m) => m.scrollTop)
  expect(await main.evaluate((m) => (m as HTMLElement).offsetWidth - m.clientWidth)).toBe(0)
  await page.keyboard.press('PageDown')
  await expect.poll(top).toBeGreaterThan(100)
  await page.keyboard.press('Home')
  await expect.poll(top).toBe(0)
  await main.hover({ position: { x: 400, y: 200 } })
  await page.mouse.wheel(0, 300)
  await expect.poll(top).toBeGreaterThan(100)
})

test('menus drop down and work from the keyboard', async ({ run: { page } }) => {
  await nav(page, 'Dashboard')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Generate Kundali' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Generate Kundali', level: 1 })).toBeVisible()

  const system = page.getByRole('button', { name: 'System menu' })
  await system.click()
  await expect(page.getByRole('menuitem', { name: 'Saved Profiles' })).toBeFocused()
  if (shots) await page.screenshot({ path: join(shots, 'system-menu.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(system).toBeFocused()
  await system.click()
  await system.click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await system.click()
  await page.getByRole('menuitem', { name: 'What you can say' }).click()
  // The window can still be controlled while a dialog blocks the page.
  await page.getByRole('dialog').getByRole('button', { name: 'Maximize window' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Restore window' }).click()
  if (shots) await page.screenshot({ path: join(shots, 'dialog.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('calendar, clock and drop-downs fill the form', async ({ run: { page } }) => {
  await nav(page, 'Generate Kundali')
  const date = page.getByLabel('Date of birth')
  const calendar = page.getByRole('dialog', { name: 'Calendar' })
  await page.getByRole('button', { name: 'Open calendar' }).click()
  if (shots) await page.screenshot({ path: join(shots, 'calendar-years.png'), animations: 'disabled' })
  await calendar.getByRole('button', { name: 'Earlier' }).click()
  await calendar.getByRole('button', { name: 'Earlier' }).click()
  await calendar.getByRole('button', { name: '1992' }).click()
  await calendar.getByRole('button', { name: 'March' }).click()
  await calendar.getByRole('button', { name: '4 March 1992', exact: true }).click()
  await expect(date).toHaveValue('1992-03-04')
  await expect(date).toBeFocused()
  await date.press('ArrowDown')
  await expect(calendar.getByRole('button', { name: '4 March 1992', exact: true })).toBeFocused()
  if (shots) await page.screenshot({ path: join(shots, 'calendar.png'), animations: 'disabled' })
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(date).toHaveValue('1992-02-26')
  await date.fill('1992/3/4')
  await date.press('Enter')
  await expect(date).toHaveValue('1992-03-04')

  const time = page.getByLabel('Time of birth')
  await expect(time).toBeFocused()
  await time.fill('6:45 pm')
  await time.press('Tab')
  await expect(time).toHaveValue('18:45')
  await page.getByRole('button', { name: 'Open clock' }).click()
  const clock = page.getByRole('dialog', { name: 'Clock' })
  await clock.getByRole('listbox', { name: 'Hour' }).getByRole('option', { name: '09' }).click()
  await clock.getByRole('listbox', { name: 'Minute' }).press('ArrowDown')
  if (shots) await page.screenshot({ path: join(shots, 'clock.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(clock).toHaveCount(0)
  await expect(time).toHaveValue('09:46')

  const relation = page.getByLabel('Relation')
  await relation.click()
  if (shots) await page.screenshot({ path: join(shots, 'dropdown.png'), animations: 'disabled' })
  await page.getByRole('option', { name: 'sibling' }).click()
  await expect(relation).toHaveValue('sibling')

  const zone = page.getByLabel('Time zone')
  await zone.fill('new york')
  await page.getByRole('option', { name: 'America/New_York' }).click()
  await expect(zone).toHaveValue('America/New_York')
})

test('the close button ends the application', async ({ run }) => {
  const closed = run.app.waitForEvent('close')
  await run.page.getByRole('button', { name: 'Close window' }).click()
  await closed
  // Leaves a running window for the files that follow.
  await run.restart()
})

test('the background moves, and stands still when motion is reduced', async ({ run: { page } }) => {
  const picture = () => page.locator('.scene canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL())
  const moves = async () => { const a = await picture(); await page.waitForTimeout(400); return a !== (await picture()) }
  expect(await moves()).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(moves).toBe(false)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(moves).toBe(true)
  // The light theme keeps only the drawn wheels.
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('.scene canvas')).toHaveCount(0)
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.locator('.scene canvas')).toHaveCount(1)
})
