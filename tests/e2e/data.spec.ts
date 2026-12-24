import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addProfile, expect, nav, test } from './app'

test('data survives a restart, and an encrypted backup restores it', async ({ run }) => {
  let { page } = run
  await addProfile(page, { name: 'Meera', date: '1985-01-20', time: '14:05', city: 'Chennai, India' })
  page = await run.restart()
  await nav(page, 'Saved Profiles')
  await expect(page.getByRole('cell', { name: 'Meera', exact: true })).toBeVisible()
  await expect.poll(() => existsSync(join(run.dir, 'data', 'backups'))).toBe(true) // automatic backup

  const file = join(run.dir, 'backup.kundriva')
  await run.stubDialogs(file)
  await nav(page, 'Settings')
  await page.getByRole('button', { name: 'Back up now' }).click()
  await page.getByLabel('Passphrase (optional)').fill('monsoon-river')
  await page.getByLabel('Repeat passphrase').fill('monsoon-river')
  await page.getByRole('button', { name: 'Choose location' }).click()
  await expect(page.getByText(/Encrypted backup saved/)).toBeVisible()
  expect(readFileSync(file).includes('Meera')).toBe(false)

  await nav(page, 'Saved Profiles')
  await page.getByRole('button', { name: 'Delete Meera' }).click()
  await page.getByRole('button', { name: 'Delete profile' }).click()
  await expect(page.getByText('No profiles yet')).toBeVisible()

  await nav(page, 'Settings')
  await page.getByRole('button', { name: 'Restore from backup' }).click()
  await page.getByRole('button', { name: 'Choose backup file' }).click()
  await expect(page.getByText('This backup is encrypted. Enter its passphrase.')).toBeVisible()
  await page.getByLabel(/Passphrase, if/).fill('monsoon-river')
  await page.getByRole('button', { name: 'Choose backup file' }).click()
  await expect(page.getByText(/Backup restored/)).toBeVisible()
  await nav(page, 'Saved Profiles')
  await expect(page.getByRole('cell', { name: 'Meera', exact: true })).toBeVisible()
})

test('deleting all data needs the typed confirmation', async ({ run: { page, dir } }) => {
  await nav(page, 'Settings')
  await page.getByRole('button', { name: 'Delete all data' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.locator('[aria-live]').getByText('All local data was deleted.')).toBeVisible()
  await nav(page, 'Saved Profiles')
  await expect(page.getByText('No profiles yet')).toBeVisible()
  expect(readFileSync(join(dir, 'data', 'kundriva.db')).includes('Meera')).toBe(false)
})
