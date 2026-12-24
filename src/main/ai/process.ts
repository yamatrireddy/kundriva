import { freemem } from 'node:os'
import { utilityProcess, type UtilityProcess } from 'electron'
import { understoodSchema } from '@shared/ai'
import { AppError } from '../errors'
import hostPath from './host?modulePath'
import type { FromHost, Job, ModelRunner, ToHost } from './protocol'

const IDLE = 5 * 60_000
const LIMIT = 2 * 60_000
/** Loading with less than this free would slow the whole computer down. */
const NEEDED = 3 * 2 ** 30

type Pending = { resolve: (text: string) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }

/** The model in a process of its own. It starts with the first question and is closed after five minutes without one. */
export function modelProcess(): ModelRunner {
  let child: UtilityProcess | null = null
  let idle: NodeJS.Timeout | undefined
  let nextId = 0
  const pending = new Map<number, Pending>()

  const settle = (id: number, f: (p: Pending) => void) => {
    const p = pending.get(id)
    if (!p) return
    pending.delete(id)
    clearTimeout(p.timer)
    f(p)
    if (pending.size === 0) { clearTimeout(idle); idle = setTimeout(stop, IDLE).unref() }
  }
  const failAll = (message: string) => { for (const id of [...pending.keys()]) settle(id, (p) => p.reject(new AppError('AI', message))) }
  const stop = () => {
    const c = child
    child = null
    failAll('The question was stopped.')
    clearTimeout(idle)
    c?.kill()
  }
  const start = () => {
    if (freemem() < NEEDED) throw new AppError('AI', 'There is not enough free memory for the model. It needs about 3 GB. Close some programs and try again.')
    const c = utilityProcess.fork(hostPath, [], { serviceName: 'Kundriva model', stdio: 'ignore' })
    c.on('message', (m: FromHost) => settle(m.id, (p) => {
      if ('value' in m) return p.resolve(m.value)
      console.error('[model]', m.error)
      p.reject(new AppError('AI', 'The model could not answer. Try again, or choose the model file again in Settings.'))
    }))
    c.on('exit', () => {
      if (child !== c) return
      child = null
      failAll('The model stopped unexpectedly. Your saved data is not affected. Try again.')
    })
    return c
  }
  const run = (job: Job) => new Promise<string>((resolve, reject) => {
    clearTimeout(idle)
    child ??= start()
    const id = nextId++
    const timer = setTimeout(() => { settle(id, (p) => p.reject(new AppError('AI', 'The model took too long and was closed. Try again.'))); stop() }, LIMIT)
    pending.set(id, { resolve, reject, timer })
    child.postMessage({ id, job } satisfies ToHost)
  })

  return {
    understand: async (model, question) => {
      const text = await run({ op: 'understand', model, question })
      try {
        return understoodSchema.parse(JSON.parse(text))
      } catch {
        throw new AppError('AI', 'The model did not understand this question. Please say it another way.')
      }
    },
    explain: async (model, question, facts) => (await run({ op: 'explain', model, question, facts })).trim(),
    cancel: () => {
      child?.postMessage({ cancel: true } satisfies ToHost)
      failAll('The question was stopped.')
    },
    stop,
  }
}
