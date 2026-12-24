import { join } from 'node:path'
import { addProfile, expect, nav, test } from './app'

const shots = process.env['KUNDRIVA_SHOTS']

test('every screen works from birth details to matching', async ({ run }) => {
  const { page } = run
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = async (n: string) => { if (shots) await page.screenshot({ path: join(shots, `${n}.png`), animations: 'disabled' }) }

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await nav(page, 'Generate Kundali')
  await page.getByRole('button', { name: 'Save and generate' }).click()
  await expect(page.getByText('Enter a name')).toBeVisible()

  await addProfile(page, { name: 'India', date: '1947-08-15', time: '00:00', city: 'New Delhi', gender: 'male' })
  await expect(page.getByText(/^Vrishabha 0\d°/)).toBeVisible()
  await expect(page.getByText('Pushya, pada 1')).toBeVisible()
  await shot('vedic')
  for (const [tab, text] of [['Planets and bhavas', 'Graha positions'], ['Divisional charts', 'Navamsha (D9), for marriage and dharma'], ['Sade Sati', 'Saturn over the natal Moon'], ['Analysis', 'Kaal Sarp Dosha']] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click()
    await expect(page.getByText(text).first()).toBeVisible()
  }
  await shot('analysis')

  await addProfile(page, { name: 'Asha', date: '1990-05-17', time: '06:45', city: 'Pune, India' })
  await nav(page, 'Lal Kitab')
  await expect(page.getByText('Planets and remedies')).toBeVisible()
  await shot('lalkitab')

  await nav(page, 'Dasha')
  await page.locator('main button[aria-expanded=false]').first().click()
  await expect(page.locator('main button[aria-expanded]')).toHaveCount(18)
  await shot('dasha')

  await nav(page, 'Varshphal')
  await expect(page.getByText('Mudda Dasha')).toBeVisible()
  await shot('varshphal')
  await page.getByRole('button', { name: 'Lal Kitab', exact: true }).last().click()
  await expect(page.getByText(/Lal Kitab annual chart, running year/)).toBeVisible()

  await nav(page, 'Panchang')
  await page.getByLabel('Date', { exact: true }).fill('2024-11-01')
  await expect(page.getByText('Amavasya', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'In simple words' })).toContainText('the new moon day, called Amavasya')
  await shot('panchang')
  await page.getByRole('button', { name: 'Month', exact: true }).click()
  await expect(page.getByRole('button', { name: /^15\s*Purnima|^15/ })).toBeVisible()
  await shot('month')

  await nav(page, 'Kundali Matching')
  await page.getByLabel('Groom', { exact: true }).selectOption({ label: 'India (1947-08-15)' })
  await page.getByLabel('Bride', { exact: true }).selectOption({ label: 'Asha (1990-05-17)' })
  await page.getByRole('button', { name: 'Match', exact: true }).click()
  await expect(page.getByText('Eight kootas')).toBeVisible()
  await shot('matching')

  await nav(page, 'Dashboard')
  await expect(page.getByText('Recent profiles')).toBeVisible()
  await expect(page.getByRole('img', { name: /^The sky now\. Rising \w+ \d+°\. Surya \w+ \d+°, Chandra / })).toBeVisible()
  await shot('dashboard')
  await nav(page, 'Settings')
  await page.getByLabel('Theme', { exact: true }).selectOption('light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await shot('settings-light')
  await page.getByLabel('Chart style').selectOption('south')
  await nav(page, 'Vedic Astrology')
  await expect(page.getByText('Rashi chart (D1)')).toBeVisible()
  await shot('vedic-south-light')
  await nav(page, 'Dashboard')
  await expect(page.getByRole('img', { name: /^The sky now/ })).toBeVisible()
  await shot('dashboard-light')
  expect(errors).toEqual([])
})
