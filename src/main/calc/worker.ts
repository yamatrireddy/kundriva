import { parentPort } from 'node:worker_threads'
import { runTask, type TaskName } from './tasks'

parentPort!.on('message', ({ id, name, payload }: { id: number; name: TaskName; payload: unknown }) => {
  try {
    parentPort!.postMessage({ id, value: runTask(name, payload) })
  } catch (e) {
    parentPort!.postMessage({ id, error: e instanceof Error ? e.message : String(e) })
  }
})
