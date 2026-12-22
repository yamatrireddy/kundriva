import type { ErrorCode } from '@shared/contracts'

/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message)
    this.name = 'AppError'
  }
}
export const notFound = (what: string) => new AppError('NOT_FOUND', `${what} was not found. It may have been deleted.`)
