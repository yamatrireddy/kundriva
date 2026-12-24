import { createHash } from 'node:crypto'
import { createReadStream, statSync } from 'node:fs'
import { z } from 'zod'
import { AI_MODEL } from '@shared/ai'
import { AppError } from '../errors'
import type { Repository } from '../services/repository'
import type { ModelRunner } from './protocol'

const KEY = 'aiModelFile'
const savedSchema = z.strictObject({ path: z.string(), size: z.number(), mtimeMs: z.number() })
export type ModelSpec = { name: string; file: string; size: number; sha256: string }

const stat = (path: string) => statSync(path, { throwIfNoEntry: false })
async function sha256(path: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const part of createReadStream(path, { highWaterMark: 2 ** 22 })) hash.update(part as Buffer)
  return hash.digest('hex')
}

/** Guards the way to the model: it must be switched on, and its file must be the tested one, unchanged. */
export class Assistant {
  constructor(private readonly repo: Repository, private readonly runner: ModelRunner, private readonly spec: ModelSpec = AI_MODEL) {}

  private saved() {
    const r = savedSchema.safeParse(this.repo.getInternal(KEY))
    return r.success ? r.data : null
  }
  /** The renderer learns the state of the file, never where it is. */
  status(): { model: 'none' | 'missing' | 'ready' } {
    const s = this.saved()
    if (!s) return { model: 'none' }
    const now = stat(s.path)
    return { model: now?.size === s.size && now.mtimeMs === s.mtimeMs ? 'ready' : 'missing' }
  }
  async choose(path: string): Promise<void> {
    const f = stat(path)
    if (!f?.isFile() || f.size !== this.spec.size || (await sha256(path)) !== this.spec.sha256)
      throw new AppError('AI', `This is not the ${this.spec.name} file that was tested with Kundriva, or its download is incomplete. Please choose ${this.spec.file}.`)
    this.runner.stop()
    this.repo.setInternal(KEY, { path, size: f.size, mtimeMs: f.mtimeMs })
  }
  private ready(): string {
    if (!this.repo.getSettings().ask) throw new AppError('AI', 'Ask Kundriva is off. You can turn it on in Settings.')
    const { model } = this.status()
    if (model !== 'ready') throw new AppError('AI', model === 'none' ? 'Choose the model file in Settings first.' : 'The model file was moved, changed or deleted. Please choose it again in Settings.')
    return this.saved()!.path
  }
  understand = async (question: string) => this.runner.understand(this.ready(), question)
  explain = async (question: string, facts: string[]) => this.runner.explain(this.ready(), question, facts)
  cancel = () => this.runner.cancel()
  stop = () => this.runner.stop()
}
