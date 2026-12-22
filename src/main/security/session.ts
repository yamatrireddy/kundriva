import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { net, protocol, session, type Session, type WebContents } from 'electron'

export const APP_ORIGIN = 'app://kundriva'
const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ')

/** Must run before the app is ready. */
export const registerSchemes = () =>
  protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

/** Resolve a request path inside `root`, or null when it escapes. */
export function resolveAsset(root: string, pathname: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const file = normalize(join(root, decoded === '/' ? 'index.html' : decoded))
  return file.startsWith(root + sep) ? file : null
}

export function serveRenderer(root: string): void {
  protocol.handle('app', async (req) => {
    const url = new URL(req.url)
    const file = url.host === 'kundriva' ? resolveAsset(root, url.pathname) : null
    if (!file) return new Response('Not found', { status: 404 })
    const res = await net.fetch(pathToFileURL(file).href)
    const headers = new Headers(res.headers)
    headers.set('Content-Security-Policy', CSP)
    headers.set('X-Content-Type-Options', 'nosniff')
    return new Response(res.body, { status: res.status, headers })
  })
}

/** Cancels every request that would leave this computer, and denies all web permissions. */
export function lockDown(s: Session, devOrigin?: string): void {
  const allowed = (url: string) => {
    const u = new URL(url)
    if (['app:', 'file:', 'data:', 'blob:', 'devtools:', 'about:'].includes(u.protocol)) return true
    return devOrigin !== undefined && u.host === new URL(devOrigin).host
  }
  s.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !allowed(d.url) }))
  s.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  s.setPermissionCheckHandler(() => false)
  s.setDevicePermissionHandler(() => false)
  s.setSpellCheckerEnabled(false) // dictionaries would be downloaded
  s.on('will-download', (e) => e.preventDefault())
}

export function lockNavigation(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (e) => e.preventDefault())
  contents.on('will-attach-webview', (e) => e.preventDefault())
}

export const defaultSession = () => session.defaultSession
