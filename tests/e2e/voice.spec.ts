import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, nav, pickPlace, test } from './app'

const shots = process.env['KUNDRIVA_SHOTS']
interface Fake { spoken: string[]; finish: () => void }
const fake = (page: Page) => page.evaluate(() => (window as never as { fake: Fake }).fake.spoken)

test('the assistant speaks screens and results, and can be stopped and muted', async ({ run }) => {
  // A worker may have run another file before this one, so begin with a fresh window.
  const page = await run.restart()
  // A silent stand-in for the speech engine that finishes each line when told to.
  await page.evaluate(() => {
    const voice = { name: 'Test George', lang: 'en-GB', localService: true, default: true, voiceURI: 'x' }
    const f = { spoken: [] as string[], last: null as null | { onend: () => void }, finish() { this.last?.onend() } }
    Object.assign(window, {
      fake: f,
      SpeechSynthesisUtterance: class { text: string; constructor(t: string) { this.text = t } },
    })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [voice], cancel() {}, speak(u: { text: string; onend: () => void }) { f.spoken.push(u.text); f.last = u }, addEventListener() {} } })
  })
  const finish = () => page.evaluate(() => (window as never as { fake: Fake }).fake.finish())
  await page.getByRole('button', { name: 'Unmute voice' }).click()
  await nav(page, 'Settings')
  await expect(page.getByLabel('Voice', { exact: true })).toContainText('Test George')

  await nav(page, 'Generate Kundali')
  await expect.poll(() => fake(page)).toContain('Generate Kundali')
  await page.getByLabel('Name', { exact: true }).press('Control+Enter')
  await finish()
  await expect.poll(() => fake(page)).toContainEqual(expect.stringContaining('fields need attention. Enter a name'))
  if (shots) await page.screenshot({ path: join(shots, 'form-errors.png'), animations: 'disabled' })

  // Enter walks through the form.
  await page.getByLabel('Name', { exact: true }).fill('Kiran')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Relation')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Date of birth')).toBeFocused()
  await page.getByLabel('Date of birth').fill('1992-03-04')
  await page.getByLabel('Time of birth').fill('09:15')
  await pickPlace(page.locator('main'), 'Pune')
  await expect(page.getByRole('complementary', { name: 'Birth data progress' })).toContainText('6of 6')
  if (shots) await page.screenshot({ path: join(shots, 'form.png'), animations: 'disabled' })
  await page.getByLabel('Time zone').press('Control+Enter')
  await page.getByRole('heading', { name: 'Vedic Astrology' }).waitFor()
  await finish()
  await expect.poll(() => fake(page)).toContainEqual(expect.stringMatching(/^Kiran's Kundali is ready\. The rising sign is \w+, called \w+\./))
  if (shots) await page.screenshot({ path: join(shots, 'speaking.png'), animations: 'disabled' })

  await page.getByRole('button', { name: 'Stop speaking' }).click()
  await page.getByRole('button', { name: 'Repeat summary' }).click()
  expect((await fake(page)).filter((t) => t.startsWith("Kiran's"))).toHaveLength(2)
  await page.getByRole('button', { name: 'Mute voice', exact: true }).click()
  const count = (await fake(page)).length
  await nav(page, 'Dasha')
  await expect(page.getByText('Running now')).toBeVisible()
  expect(await fake(page)).toHaveLength(count)
})

test('the loading screen welcomes the user, opens the app by itself and can be skipped', async ({ run }) => {
  await nav(run.page, 'Settings')
  await run.page.getByLabel('Start-up screen').selectOption({ label: 'Skip' })
  await expect(run.page.getByLabel('Start-up screen')).toHaveValue('false')
  await run.page.reload()
  await expect(run.page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await nav(run.page, 'Settings')
  await run.page.getByLabel('Start-up screen').selectOption({ label: 'Show' })
  await expect(run.page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await run.page.reload()
  await expect(run.page.getByRole('progressbar', { name: 'Loading Kundriva' })).toBeVisible()
  await expect(run.page.getByRole('heading', { name: 'Welcome Yamatri' })).toBeVisible()
  await expect(run.page.getByText('Kundriva', { exact: true }).last()).toBeVisible()
  await expect(run.page.getByText('I am opening')).toHaveCount(0)
  await expect(run.page.getByRole('button', { name: 'Enter', exact: true })).toHaveCount(0)
  await expect(run.page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await nav(run.page, 'Settings')
  await run.page.getByLabel('Your name').fill('Asha')
  await run.page.getByLabel('Your name').blur()
  await run.page.waitForTimeout(300)
  await run.page.reload()
  await expect(run.page.getByRole('heading', { name: 'Welcome Asha' })).toBeVisible()
  await expect(run.page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})
