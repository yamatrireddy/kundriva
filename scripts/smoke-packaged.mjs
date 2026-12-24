// Starts a packaged build with a throwaway data folder and checks the parts that only
// packaging can break: asar loading, the native SQLite binary, the worker and PDF output.
// With KUNDRIVA_AI_MODEL set to the path of the model file, it also asks the packaged model a question.
// Usage: node scripts/smoke-packaged.mjs <path to executable> [extra args]
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { listPackage } from '@electron/asar'
import { chromium } from '@playwright/test'
import Database from 'better-sqlite3'

const [exe, ...extra] = process.argv.slice(2)
const packed = listPackage(join(dirname(exe), 'resources/app.asar'), { isPack: false }).map((f) => f.replaceAll('\\', '/'))
const stray = packed.filter((f) => !/^\/(out|resources|node_modules|package\.json)(\/|$)/.test(f))
const natives = packed.filter((f) => f.endsWith('.node'))
if (stray.length || natives.filter((f) => !f.includes('/@node-llama-cpp/')).length !== 1 || !natives.some((f) => f.includes('/@node-llama-cpp/')) || natives.some((f) => /cuda|vulkan/.test(f))) {
  console.error('Unexpected files in the package:', stray.slice(0, 10), natives)
  process.exit(1)
}
const dir = mkdtempSync(join(tmpdir(), 'kundriva-smoke-'))
const port = 9300 + Math.floor(Math.random() * 500)
const child = spawn(exe, [`--remote-debugging-port=${port}`, '--disable-speech-synthesis-api', '--mute-audio', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('tests/fixtures/speech/open-panchang.wav')}`, ...extra], { env: { ...process.env, KUNDRIVA_DATA_DIR: dir }, stdio: 'inherit' })
let code = 1
try {
  let browser
  for (let i = 0; i < 60 && !browser; i++) {
    await new Promise((r) => setTimeout(r, 500))
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null)
  }
  if (!browser) throw new Error('The application did not start')
  const page = browser.contexts()[0].pages()[0]
  await page.getByRole('navigation', { name: 'Main' }).waitFor({ timeout: 40_000 })
  const result = await page.evaluate(async () => {
    const api = window.kundriva
    const ok = async (p) => { const r = await p; if (!r.ok) throw new Error(JSON.stringify(r.error)); return r.data }
    const p = await ok(api['profiles:create']({ name: 'Smoke', relation: 'self', gender: 'male', birthDate: '1947-08-15', birthTime: '00:00', placeName: 'New Delhi', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata', notes: '' }))
    const k = await ok(api['kundali:get']({ profileId: p.id }))
    const lk = await ok(api['lalkitab:get']({ profileId: p.id }))
    const place = (await ok(api['places:search']({ query: 'Poona' })))[0]
    const r = await ok(api['reports:generate']({ kind: 'kundali', profileId: p.id }))
    const i = await ok(api['app:info']())
    return { ascendant: k.raw.ascendant, remedies: lk.placements.length, place: place?.placeName, pdfBytes: r.size, version: i.version, online: await fetch('https://example.com', { mode: 'no-cors' }).then(() => true, () => false) }
  })
  console.log(result)
  if (Math.abs(result.ascendant - 37.73) > 0.05 || result.remedies !== 9 || result.place !== 'Pune, Maharashtra, India' || result.pdfBytes < 20_000 || result.online || !existsSync(join(dir, 'kundriva.db'))) throw new Error('Unexpected result')
  await page.getByRole('button', { name: 'Mute voice', exact: true }).click()
  await page.getByRole('button', { name: 'Give a command' }).click()
  await page.getByRole('heading', { name: 'Panchang', level: 1 }).waitFor({ timeout: 20_000 })
  console.log('Voice command understood.')
  const model = process.env.KUNDRIVA_AI_MODEL
  if (model) {
    // The file dialog cannot be driven from here, so the choice is written as the app would.
    const { size, mtimeMs } = statSync(model)
    const db = new Database(join(dir, 'kundriva.db'))
    db.prepare('INSERT INTO app_settings VALUES (?, ?)').run('aiModelFile', JSON.stringify({ path: model, size, mtimeMs }))
    db.close()
    const said = await page.evaluate(async () => {
      await window.kundriva['settings:update']({ ask: true })
      return [await window.kundriva['ai:understand']({ question: 'What is the tithi today?' }), await window.kundriva['ai:explain']({ question: 'What is the tithi today?', facts: ['Today is Purnima.'] })]
    })
    console.log(JSON.stringify(said))
    if (said[0].data?.topic !== 'tithi' || !said[1].data?.text.includes('Purnima')) throw new Error('The packaged model did not answer')
  }
  await browser.close()
  console.log('Packaged application works.')
  code = 0
} catch (e) {
  console.error(e)
} finally {
  if (child.exitCode === null) { const gone = new Promise((r) => child.once('exit', r)); child.kill(); await Promise.race([gone, new Promise((r) => setTimeout(r, 5000))]) }
  await new Promise((r) => setTimeout(r, 500))
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
process.exit(code)
