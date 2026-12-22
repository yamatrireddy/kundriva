import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addProfile, expect, nav, test } from './app'

const shots = process.env['KUNDRIVA_SHOTS']

test('creates, lists and saves PDF reports', async ({ run }) => {
  const { page, dir } = run
  await addProfile(page, { name: 'India', date: '1947-08-15', time: '00:00', city: 'New Delhi', gender: 'male' })
  await addProfile(page, { name: 'Asha', date: '1990-05-17', time: '06:45', city: 'Pune, India' })
  await nav(page, 'Kundali Matching')
  await page.getByLabel('Groom', { exact: true }).selectOption({ label: 'India (1947-08-15)' })
  await page.getByLabel('Bride', { exact: true }).selectOption({ label: 'Asha (1990-05-17)' })
  await page.getByRole('button', { name: 'Match', exact: true }).click()
  await expect(page.getByText('Eight kootas')).toBeVisible()

  const pdf = join(dir, 'match.pdf')
  await run.stubDialogs(pdf)
  await page.getByRole('button', { name: 'Create PDF' }).click()
  await expect(page.getByText(`PDF saved to ${pdf}`)).toBeVisible()
  expect(readFileSync(pdf).subarray(0, 5).toString()).toBe('%PDF-')
  const kpdf = shots ? join(shots, 'kundali.pdf') : join(dir, 'k.pdf')
  await run.stubDialogs(kpdf)
  await nav(page, 'Vedic Astrology')
  await page.getByRole('button', { name: 'Create PDF' }).click()
  await expect(page.getByText(`PDF saved to ${kpdf}`)).toBeVisible()
  expect(readFileSync(kpdf).length).toBeGreaterThan(20_000)

  await nav(page, 'Reports')
  await expect(page.getByRole('row')).toHaveCount(3)
})
