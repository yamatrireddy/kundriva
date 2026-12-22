import type { Worker } from 'node:worker_threads'
import createWorker from './worker?nodeWorker'
import type { Calculator, TaskName } from './tasks'

type Pending = { resolve: (v: never) => void; reject: (e: Error) => void }

/** One lazily started worker thread. It is released after a minute without work. */
export function workerCalculator(): { run: Calculator; stop: () => void } {
  let worker: Worker | null = null
  let idle: NodeJS.Timeout | undefined
  let nextId = 0
  const pending = new Map<number, Pending>()

  const fail = (w: Worker, error: Error) => {
    if (worker !== w) return
    worker = null
    for (const p of pending.values()) p.reject(error)
    pending.clear()
  }
  const start = () => {
    const w = createWorker({})
    w.on('message', (m: { id: number; value?: never; error?: string }) => {
      const p = pending.get(m.id)
      pending.delete(m.id)
      if (m.error !== undefined) p?.reject(new Error(m.error))
      else p?.resolve(m.value as never)
      if (pending.size === 0) idle = setTimeout(stop, 60_000).unref()
    })
    w.on('error', (e) => fail(w, e instanceof Error ? e : new Error(String(e))))
    w.on('exit', () => fail(w, new Error('The calculation worker stopped.')))
    return w
  }
  const stop = () => {
    const w = worker
    worker = null
    void w?.terminate()
  }
  const run = ((name: TaskName, payload: unknown) =>
    new Promise((resolve, reject) => {
      clearTimeout(idle)
      worker ??= start()
      const id = nextId++
      pending.set(id, { resolve, reject })
      worker.postMessage({ id, name, payload })
    })) as Calculator
  return { run, stop }
}
