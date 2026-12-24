import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addProfile, expect, nav, test } from './app'

const shots = process.env['KUNDRIVA_SHOTS']

test('the status bar finds the current location', async ({ run }) => {
  const { app, page } = run
  await app.evaluate(() => { process.env['KUNDRIVA_LOCATION'] = '17.385,78.4867' })
  await page.getByTitle('Use my current location').click()
  await expect(page.getByTitle('Use my current location')).toContainText('Hyderabad')
  await app.evaluate(() => { process.env['KUNDRIVA_LOCATION'] = 'off' })
})

test('kundali details, their PDF and the calendars follow the language', async ({ run }) => {
  const { page, dir } = run
  const shot = async (name: string) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }) }
  await addProfile(page, { name: 'Ram', date: '1989-07-04', time: '22:20:10', city: 'Bhubaneswar', gender: 'male' })
  await addProfile(page, { name: 'Sita', date: '1987-09-10', time: '06:10:30', city: 'Bhubaneswar', gender: 'female' })
  for (const [lang, sign] of [['hi', 'कन्या'], ['te', 'కన్య']] as const) {
    await page.getByLabel('Language', { exact: true }).selectOption(lang)
    await expect(page.locator('main')).toContainText(sign)
    await shot(`vedic-${lang}`)
    const pdf = join(shots ?? dir, `kundali-${lang}.pdf`)
    await run.stubDialogs(pdf)
    await page.getByRole('button', { name: 'Create PDF' }).click()
    await expect(page.getByText(`PDF saved to ${pdf}`)).toBeVisible()
    expect(readFileSync(pdf).length).toBeGreaterThan(20_000)
  }
  await nav(page, 'Panchang')
  await page.getByRole('button', { name: 'Month', exact: true }).click()
  for (const c of ['telugu', 'hindu', 'national'] as const) {
    await page.getByLabel('Calendar', { exact: true }).selectOption(c)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.waitForTimeout(400)
    await shot(`month-${c}`)
  }
})

test('matching by birth details and by name offers the three methods', async ({ run }) => {
  const { page, dir } = run
  const shot = async (name: string) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }) }
  await nav(page, 'Kundali Matching')
  await page.getByLabel('Groom', { exact: true }).selectOption({ label: 'Ram (1989-07-04)' })
  await page.getByLabel('Bride', { exact: true }).selectOption({ label: 'Sita (1987-09-10)' })
  await page.getByRole('button', { name: 'Match', exact: true }).click()
  // The language is Telugu now, so the southern method is open first. The values are those of SoulMate's own sample.
  await expect(page.getByText('Ten poruthams')).toBeVisible()
  await expect(page.locator('main')).toContainText('55percent')
  await expect(page.getByText('Papasamya')).toBeVisible()
  await page.getByText('Ten poruthams').scrollIntoViewIfNeeded()
  await shot('porutham')
  await page.getByText('Dasa Sandhi', { exact: true }).scrollIntoViewIfNeeded()
  await shot('porutham-checks')
  await page.getByRole('button', { name: 'Kerala', exact: true }).click()
  await expect(page.locator('main')).toContainText('60percent')
  await page.getByRole('button', { name: 'Gun Milan (36 points)' }).click()
  await expect(page.getByText('the total is 25 of 36')).toBeVisible()
  const pdf = join(shots ?? dir, 'match.pdf')
  await run.stubDialogs(pdf)
  await page.getByRole('button', { name: 'Create PDF' }).click()
  await expect(page.getByText(`PDF saved to ${pdf}`)).toBeVisible()

  await page.getByRole('button', { name: 'By name' }).click()
  await page.getByLabel('Groom’s name').fill('రాము')
  await page.getByLabel('Bride’s name').fill('Lakshmi')
  await page.getByRole('button', { name: 'Match names' }).click()
  await expect(page.getByText('Ten poruthams')).toBeVisible()
  await shot('match-names')
})
