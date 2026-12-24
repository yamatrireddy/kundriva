import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addProfile, nav } from './app'

// The real engine hears recorded phrases through Chromium's stand-in microphone. No sound is played.
const shots = process.env['KUNDRIVA_SHOTS']
let app: ElectronApplication, page: Page
const dir = mkdtempSync(join(tmpdir(), 'kundriva-listen-'))
const speak = (name: string) => copyFileSync(`tests/fixtures/speech/${name}.wav`, join(dir, 'mic.wav'))
const heading = (name: string) => expect(page.getByRole('heading', { name, level: 1 })).toBeVisible({ timeout: 12_000 })
const micOn = (kind: 'audio' | 'video') => page.evaluate(async (k) => navigator.mediaDevices.getUserMedia({ [k]: true }).then((s) => { s.getTracks().forEach((t) => t.stop()); return 'allowed' }, (e: DOMException) => e.name), kind)

test.beforeAll(async () => {
  speak('open-panchang')
  app = await _electron.launch({
    args: ['--disable-speech-synthesis-api', '--mute-audio', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${join(dir, 'mic.wav')}`, '.'],
    env: { ...process.env, KUNDRIVA_DATA_DIR: join(dir, 'data') } as Record<string, string>,
  })
  page = await app.firstWindow()
  page.setDefaultTimeout(10_000)
  await page.getByRole('navigation', { name: 'Main' }).waitFor({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Mute voice', exact: true }).click()
})
test.afterAll(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }) })

test('one command after the button, then the microphone is off', async () => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await addProfile(page, { name: 'Asha', date: '1990-05-17', time: '06:45', city: 'Pune, India' })
  await nav(page, 'Settings')
  await page.getByRole('button', { name: 'Give a command' }).click()
  await expect(page.getByText('Listening', { exact: true })).toBeVisible()
  if (shots) await page.screenshot({ path: join(shots, 'listening.png'), animations: 'disabled' })
  await heading('Panchang')
  await expect(page.getByRole('button', { name: 'Give a command' })).toBeVisible()

  speak('open-asha')
  await page.keyboard.press('Control+j')
  await heading('Vedic Astrology')

  speak('dark-mode')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await page.getByRole('button', { name: 'Give a command' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 12_000 })

  speak('ask-tithi-tomorrow')
  await page.getByRole('button', { name: 'Give a command' }).click()
  await expect(page.getByText(/^Tomorrow starts on the .*(lunar|moon) day/)).toBeVisible({ timeout: 12_000 })
  expect(errors).toEqual([])
  // Nothing about the model or the sound is kept.
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0)
})

test('hands-free needs the wake word', async () => {
  await nav(page, 'Settings')
  speak('conversation')
  await page.getByLabel('Voice commands').selectOption('wake')
  await page.waitForTimeout(9000)
  await heading('Settings')
  await page.getByLabel('Voice commands').selectOption('button')
  speak('jarvis-show-dasha')
  await page.getByLabel('Voice commands').selectOption('wake')
  await heading('Vimshottari Dasha')
})

test('the microphone is refused when commands are off, and the camera always', async () => {
  await nav(page, 'Settings')
  await page.getByLabel('Voice commands').selectOption('button')
  await expect(page.getByLabel('Voice commands')).toHaveValue('button')
  expect(await micOn('audio')).toBe('allowed')
  expect(await micOn('video')).toBe('NotAllowedError')
  await page.getByLabel('Voice commands').selectOption('off')
  await expect(page.getByRole('button', { name: 'Give a command' })).toHaveCount(0)
  expect(await micOn('audio')).toBe('NotAllowedError')
  const csp = await page.evaluate(async () => (await fetch('/speech/engine.js')).headers.get('content-security-policy'))
  expect(csp).toContain("'wasm-unsafe-eval'")
  expect(csp).not.toContain("'unsafe-eval'")
})
