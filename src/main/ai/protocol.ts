import type { Understood } from '@shared/ai'

export type Job = { op: 'understand'; model: string; question: string } | { op: 'explain'; model: string; question: string; facts: string[] }
export type ToHost = { id: number; job: Job } | { cancel: true }
export type FromHost = { id: number; value: string } | { id: number; error: string }

/** Runs the local model. The app uses a separate process, and tests a stand-in. */
export interface ModelRunner {
  understand(model: string, question: string): Promise<Understood>
  explain(model: string, question: string, facts: string[]): Promise<string>
  cancel(): void
  /** Frees the memory. The next question starts it again. */
  stop(): void
}
