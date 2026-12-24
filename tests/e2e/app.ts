import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, test as base, type ElectronApplication, type Locator, type Page } from '@playwright/test'

export interface Running { app: ElectronApplication; page: Page; dir: string; restart: () => Promise<Page>; stubDialogs: (path: string) => Promise<void> }

/** One application instance per spec file, with an isolated data folder. */
export const test = base.extend<object, { run: Running }>({
  run: [async ({}, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'kundriva-e2e-'))
    const env = { ...process.env, KUNDRIVA_DATA_DIR: join(dir, 'data'), KUNDRIVA_LOCATION: 'off' } as Record<string, string>
    const launch = async () => {
      const app = await _electron.launch({ args: ['--disable-speech-synthesis-api', '--mute-audio', '.'], env })
      const page = await app.firstWindow()
      page.setDefaultTimeout(10_000)
      // The loading screen opens the app by itself.
      await page.getByRole('navigation', { name: 'Main' }).waitFor({ timeout: 20_000 })
      // Captions would repeat text that the tests look for. The voice has its own test.
      const mute = page.getByRole('button', { name: 'Mute voice', exact: true })
      if (await mute.isVisible()) await mute.click()
      return { app, page }
    }
    const run: Running = {
      ...(await launch()), dir,
      restart: async () => { await run.app.close(); Object.assign(run, await launch()); return run.page },
      stubDialogs: (path) => run.app.evaluate(({ dialog }, p) => {
        dialog.showSaveDialog = (async () => ({ canceled: false, filePath: p })) as never
        dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p] })) as never
      }, path),
    }
    await use(run)
    await run.app.close()
    rmSync(dir, { recursive: true, force: true })
  }, { scope: 'worker' }],
})
export { expect } from '@playwright/test'

/** Types a place and takes the first suggestion. */
export async function pickPlace(scope: Locator, text: string) {
  await scope.getByLabel('Place', { exact: true }).fill(text)
  await scope.locator('[role=option]').first().click()
}

export async function addProfile(page: Page, p: { name: string; date: string; time: string; city: string; gender?: string }) {
  await page.getByRole('navigation').getByRole('button', { name: 'Generate Kundali' }).click()
  await page.getByLabel('Name', { exact: true }).fill(p.name)
  if (p.gender) await page.getByLabel('Gender').selectOption(p.gender)
  await page.getByLabel('Date of birth').fill(p.date)
  await page.getByLabel('Time of birth').fill(p.time)
  await pickPlace(page.locator('main'), p.city)
  await page.getByRole('button', { name: 'Save and generate' }).click()
  await page.getByRole('heading', { name: 'Vedic Astrology' }).waitFor()
}
export const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
