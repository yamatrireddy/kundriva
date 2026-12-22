import { CHANNELS } from '../../src/shared/channels'
import { expect, test } from './app'

test('renderer is isolated and can only call the allowed operations', async ({ run: { page, app } }) => {
  const seen = await page.evaluate(() => ({
    require: typeof (window as never as Record<string, unknown>)['require'], process: typeof (window as never as Record<string, unknown>)['process'],
    api: Object.keys((window as never as { kundriva: object }).kundriva), frozen: Object.isFrozen((window as never as { kundriva: object }).kundriva),
  }))
  expect(seen.require).toBe('undefined')
  expect(seen.process).toBe('undefined')
  expect(seen.frozen).toBe(true)
  expect(seen.api.sort()).toEqual([...CHANNELS].sort())
  const prefs = await app.evaluate(({ BrowserWindow }) => (BrowserWindow.getAllWindows()[0]!.webContents as never as { getLastWebPreferences(): Record<string, unknown> }).getLastWebPreferences())
  expect(prefs).toMatchObject({ contextIsolation: true, nodeIntegration: false, sandbox: true })
})

test('nothing can reach the network, navigate away or open windows', async ({ run: { page, app } }) => {
  const net = await page.evaluate(async () => {
    const tryFetch = (u: string) => fetch(u, { mode: 'no-cors' }).then(() => 'reached', () => 'blocked')
    return { fetch: await tryFetch('https://example.com/'), open: window.open('https://example.com/') === null }
  })
  expect(net).toEqual({ fetch: 'blocked', open: true })
  // Even without the content security policy, the session itself refuses.
  const main = await app.evaluate(async ({ session }) => session.defaultSession.fetch('https://example.com/').then(() => 'reached', () => 'blocked'))
  expect(main).toBe('blocked')
  await page.evaluate(() => { location.href = 'https://example.com/' })
  await page.waitForTimeout(300)
  expect(page.url()).toMatch(/^app:\/\/kundriva\//)
  const csp = await page.evaluate(async () => (await fetch('/index.html')).headers.get('content-security-policy'))
  expect(csp).toContain("script-src 'self'")
})

test('invalid IPC input is rejected with a safe message', async ({ run: { page } }) => {
  const r = await page.evaluate(() => (window as never as { kundriva: Record<string, (i: unknown) => Promise<unknown>> }).kundriva['profiles:get']!({ id: '../../etc' }))
  expect(r).toMatchObject({ ok: false, error: { code: 'VALIDATION' } })
})
