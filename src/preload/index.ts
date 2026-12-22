import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS } from '../shared/channels'

// One fixed function per allowed operation. ipcRenderer itself is never exposed.
const api = Object.fromEntries(CHANNELS.map((c) => [c, (input?: unknown) => ipcRenderer.invoke(c, input)]))
contextBridge.exposeInMainWorld('kundriva', Object.freeze(api))
