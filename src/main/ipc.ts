import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { CHANNELS } from '@shared/channels'
import { inputSchemas, type Result } from '@shared/contracts'
import { AppError } from './errors'
import type { Handlers } from './services/handlers'

/** Validates one request and turns every failure into a safe, typed error. */
export async function dispatch(handlers: Handlers, channel: keyof Handlers, input: unknown): Promise<Result<unknown>> {
  const parsed = inputSchemas[channel].safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: { code: 'VALIDATION', message: issue ? `${issue.path.join('.') || 'Input'}: ${issue.message}` : 'Invalid input' } }
  }
  try {
    return { ok: true, data: await (handlers[channel] as (i: unknown) => Promise<unknown>)(parsed.data) }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: { code: e.code, message: e.message } }
    console.error(`[${channel}]`, e)
    return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong on this computer. Your saved data was not changed by this step.' } }
  }
}

export function registerIpc(handlers: Handlers, isTrusted: (e: IpcMainInvokeEvent) => boolean): void {
  for (const channel of CHANNELS)
    ipcMain.handle(channel, (event, input: unknown) => {
      if (!isTrusted(event)) throw new Error('Rejected: untrusted sender')
      return dispatch(handlers, channel, input)
    })
}
