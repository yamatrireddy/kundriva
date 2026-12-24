import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu } from 'electron'
import { modelProcess } from './ai/process'
import { DatabaseHolder } from './db/database'
import { workerCalculator } from './calc/pool'
import { registerIpc } from './ipc'
import { renderPdf } from './pdf'
import { APP_ORIGIN, defaultSession, lockDown, lockNavigation, registerSchemes, serveRenderer } from './security/session'
import { BackupService } from './services/backup'
import { createHandlers } from './services/handlers'
import { currentPosition } from './services/location'
import { Repository } from './services/repository'

registerSchemes()
app.enableSandbox()
app.commandLine.appendSwitch('disable-background-networking')
// Windows voices work as they are; Linux ones come through speech-dispatcher when it is installed.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-speech-dispatcher')

// Lets tests and portable installs keep their data elsewhere.
const dataDir = process.env['KUNDRIVA_DATA_DIR']
if (dataDir) app.setPath('userData', dataDir)

const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
let window: BrowserWindow | null = null

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 900, minHeight: 620, show: false, backgroundColor: '#040a14', title: 'Kundriva',
    // A packaged Windows build takes the icon from its own program file.
    ...(app.isPackaged ? {} : { icon: join(app.getAppPath(), 'build/icon.png') }),
    frame: false, // The page draws its own title bar and window buttons.
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, webviewTag: false, spellcheck: false, devTools: !app.isPackaged,
    },
  })
  lockNavigation(win.webContents)
  // Without the standard menu these shortcuts would be missing while developing.
  if (devUrl) win.webContents.on('before-input-event', (_e, i) => {
    if (i.type !== 'keyDown') return
    if (i.key === 'F12') win.webContents.toggleDevTools()
    else if (i.key === 'F5') win.webContents.reload()
  })
  // Always opens filling the screen. The size above is used only after the window is restored.
  win.once('ready-to-show', () => { win.maximize(); win.show() })
  win.on('closed', () => (window = null))
  void win.loadURL(devUrl ?? `${APP_ORIGIN}/`)
  return win
}

function start(): void {
  const userData = app.getPath('userData')
  let holder: DatabaseHolder
  try {
    holder = new DatabaseHolder(join(userData, 'kundriva.db'))
  } catch (e) {
    dialog.showErrorBox('Kundriva cannot open its database', `${e instanceof Error ? e.message : e}\n\nFile: ${join(userData, 'kundriva.db')}\nNo data has been removed.`)
    app.exit(1)
    return
  }
  const backup = new BackupService(holder, join(userData, 'backups'))
  const calc = workerCalculator()
  const model = modelProcess()
  const handlers = createHandlers({
    holder, backup, calc: calc.run, model, renderPdf, version: app.getVersion(), placesFile: join(app.getAppPath(), 'resources/places.tsv.br'),
    position: () => currentPosition(),
    clearBrowserData: async () => {
      await defaultSession().clearStorageData()
      await defaultSession().clearCache()
    },
    window: {
      maximized: () => window?.isMaximized() ?? false,
      minimize: () => window?.minimize(),
      toggleMaximize: () => { if (window?.isMaximized()) window.unmaximize(); else window?.maximize() },
      close: () => window?.close(),
    },
    dialogs: {
      open: async (title, filters) => (await dialog.showOpenDialog(window!, { title, filters, properties: ['openFile'] })).filePaths[0] ?? null,
      save: async (title, defaultPath, filters) => (await dialog.showSaveDialog(window!, { title, defaultPath, filters })).filePath || null,
    },
  })

  const origin = devUrl ? new URL(devUrl).origin : APP_ORIGIN
  registerIpc(handlers, (e) => {
    const f = e.senderFrame
    return window !== null && e.sender === window.webContents && f !== null && f === window.webContents.mainFrame && (f.url === origin || f.url.startsWith(`${origin}/`))
  })

  lockDown(defaultSession(), devUrl, () => new Repository(holder).getSettings().listen !== 'off')
  serveRenderer(join(import.meta.dirname, '../renderer'))
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null)
  window = createWindow()

  window.webContents.once('did-finish-load', () => {
    const s = new Repository(holder).getSettings()
    if (s.autoBackup) backup.autoIfDue(s.autoBackupKeep).catch((e) => console.error('Automatic backup failed', e))
  })
  app.on('will-quit', () => {
    calc.stop()
    model.stop()
    holder.close()
  })
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  void app.whenReady().then(start)
}
