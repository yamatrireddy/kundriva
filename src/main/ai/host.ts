// Runs in its own process, so that a fault in the model cannot close the app.
import { cpus } from 'node:os'
import { getLlama, Gemma4ChatWrapper, LlamaChatSession, type LlamaContextSequence, type LlamaGrammar } from 'node-llama-cpp'
import { ASK_TOPICS } from '@shared/ai'
import type { FromHost, Job, ToHost } from './protocol'

const UNDERSTAND = `You sort questions for a Vedic astrology app. Reply only with JSON.
topic:
- good_time: good or bad times of a day, Rahu Kaal, whether to start, buy or sign something on a day or at a time
- tithi: lunar day
- nakshatra: the star of the day
- sun_moon: sunrise, sunset, moonrise or moonset
- date: weekday or date
- rashifal: daily horoscope, or how a day will be, for a sign or person
- dasha: planetary period running now
- matching: marriage match of two people
- birth_chart: what a person's birth chart, rising sign, Moon sign or birth star is
- refuse: predictions of death, illness, pregnancy, court cases, elections, lotteries, or which investments to buy
- other: anything else`

const EXPLAIN = `You are the assistant of a Vedic astrology app. Answer the question in English, in two to four short, simple sentences.
Use only the facts given. Copy every time, date, name and number exactly. Never add a fact, planet, time or prediction. If the facts do not hold the answer, say that you do not have it. Speak of tradition, not certainty. No lists, no headings.`

async function open(modelPath: string) {
  // Only the binaries that came with the app are used. Nothing is built or downloaded.
  const llama = await getLlama({ gpu: false, build: 'never', skipDownload: true, progressLogs: false, logLevel: 'error' as never })
  const model = await llama.loadModel({ modelPath })
  // One sequence for each kind of request, so that its fixed instructions are read only once.
  const context = await model.createContext({ contextSize: 2048, sequences: 2, threads: Math.min(6, Math.max(2, Math.floor(cpus().length / 2))) })
  const grammar = await llama.createGrammarForJsonSchema({
    type: 'object',
    properties: { topic: { enum: [...ASK_TOPICS] } },
  })
  return { sequences: { understand: context.getSequence(), explain: context.getSequence() }, grammar: grammar as unknown as LlamaGrammar }
}

let opened: { path: string; engine: ReturnType<typeof open> } | null = null
let abort: AbortController | null = null

async function prompt(sequence: LlamaContextSequence, systemPrompt: string, text: string, signal: AbortSignal, maxTokens: number, grammar?: LlamaGrammar): Promise<string> {
  const session = new LlamaChatSession({ contextSequence: sequence, chatWrapper: new Gemma4ChatWrapper({ reasoning: false }), systemPrompt, autoDisposeSequence: false })
  try {
    return await session.prompt(text, { ...(grammar ? { grammar } : {}), temperature: 0, maxTokens, budgets: { thoughtTokens: 0 }, signal })
  } finally {
    session.dispose({ disposeSequence: false })
  }
}

async function run(job: Job, signal: AbortSignal): Promise<string> {
  if (opened?.path !== job.model) opened = { path: job.model, engine: open(job.model) }
  const { sequences, grammar } = await opened.engine
  signal.throwIfAborted()
  return job.op === 'understand'
    ? prompt(sequences.understand, UNDERSTAND, job.question, signal, 40, grammar)
    : prompt(sequences.explain, EXPLAIN, `Facts:\n${job.facts.join('\n')}\n\nQuestion: ${job.question}`, signal, 300)
}

/** Requests are answered one after the other. */
let queue = Promise.resolve()
process.parentPort.on('message', ({ data }: { data: ToHost }) => {
  if ('cancel' in data) return abort?.abort()
  queue = queue.then(async () => {
    const reply = (m: FromHost) => process.parentPort.postMessage(m)
    abort = new AbortController()
    try {
      reply({ id: data.id, value: await run(data.job, abort.signal) })
    } catch (e) {
      reply({ id: data.id, error: e instanceof Error ? e.message : String(e) })
    }
  })
})
