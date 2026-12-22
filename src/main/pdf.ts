import { randomUUID } from 'node:crypto'
import { BrowserWindow, session } from 'electron'
import { lockNavigation } from './security/session'

/** Prints report HTML with Chromium in a hidden, script-free, offline window. */
export async function renderPdf(html: string): Promise<Buffer> {
  const ses = session.fromPartition(`report-${randomUUID()}`, { cache: false }) // in memory only
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !d.url.startsWith('app://report/') }))
  ses.protocol.handle('app', () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }))
  const win = new BrowserWindow({ show: false, webPreferences: { session: ses, javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } })
  lockNavigation(win.webContents)
  try {
    await win.loadURL('app://report/')
    return await win.webContents.printToPDF({
      pageSize: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;font-size:7pt;color:#6b6074;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    })
  } finally {
    win.destroy()
  }
}
