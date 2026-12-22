import type { Channel } from '@shared/channels'
import type { ErrorCode, Inputs, Result } from '@shared/contracts'
import type { Outputs } from '../../../main/services/handlers'

declare global {
  interface Window {
    kundriva: { readonly [C in Channel]: (input?: Inputs[C]) => Promise<Result<Outputs[C]>> }
  }
}

export class ApiError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message)
  }
}

type Args<C extends Channel> = Inputs[C] extends undefined ? [] : [input: Inputs[C]]

export async function call<C extends Channel>(channel: C, ...args: Args<C>): Promise<Outputs[C]> {
  const r = await window.kundriva[channel](args[0])
  if (!r.ok) throw new ApiError(r.error.code, r.error.message)
  return r.data
}
export type { Outputs }
