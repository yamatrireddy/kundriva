import { useEffect, useRef, useState } from 'react'
import { AI_MODEL } from '@shared/ai'
import { Button, Empty, ErrorNote, Field, Input, Loading, PageHeader, Panel } from '../components/ui'
import { call } from '../lib/api'
import { factsFor, fixedReply, isFaithful } from '../lib/ask'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'
import { useAnnounce } from '../lib/voice'

const EXAMPLES = ['Is tomorrow good for starting work?', 'Can I sign a contract at 2 PM today?', 'What is the tithi today?', 'How is tomorrow for Leo?', 'What does my birth chart say?', 'Which Dasha is running now?']

interface Entry {
  id: number
  question: string
  step: 'understanding' | 'explaining' | 'done' | 'stopped'
  title?: string
  facts?: string[]
  /** In the model's words. */
  answer?: string
  /** In the app's own words. */
  reply?: string
  error?: string
}
let nextId = 0

/** Typed questions. The model finds out what is asked and words the answer; the facts come from the calculations. */
export default function Ask() {
  const { settings, go } = useApp()
  const status = useQuery(`ai:${settings.ask}`, () => call('ai:status'))
  const [text, setText] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const running = useRef<number | null>(null)
  const change = (id: number, patch: Partial<Entry>) => setEntries((all) => all.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  const last = entries[0]
  const busy = last?.step === 'understanding' || last?.step === 'explaining'
  useAnnounce(last?.step === 'done' ? (last.answer ?? last.reply ?? last.facts?.join(' ') ?? null) : null)
  const stop = () => {
    const id = running.current
    if (id === null) return
    running.current = null
    change(id, { step: 'stopped' })
    void call('ai:cancel').catch(() => {})
  }
  // Leaving the screen stops the model.
  useEffect(() => () => { if (running.current !== null) { running.current = null; void call('ai:cancel').catch(() => {}) } }, [])

  const ask = async (asked: string) => {
    const question = asked.trim()
    if (!question || running.current !== null) return
    const id = ++nextId
    const current = () => running.current === id
    running.current = id
    setText('')
    setEntries((all) => [{ id, question, step: 'understanding' as const }, ...all].slice(0, 20))
    try {
      const fixed = fixedReply(question)
      if (fixed) return change(id, { step: 'done', reply: fixed })
      const understood = await call('ai:understand', { question })
      if (!current()) return
      const r = await factsFor(question, understood)
      if (!current()) return
      if ('say' in r) return change(id, { step: 'done', reply: r.say })
      change(id, { step: 'explaining', ...r })
      const { text: answer } = await call('ai:explain', { question, facts: r.facts })
      if (current()) change(id, isFaithful(answer, r.facts, question) ? { step: 'done', answer } : { step: 'done' })
    } catch (e) {
      if (current()) { change(id, { step: 'done', error: e instanceof Error ? e.message : String(e) }); status.reload() }
    } finally {
      if (current()) running.current = null
    }
  }

  const header = <PageHeader title="Ask Kundriva" lead={`Trial. Ask in English. ${AI_MODEL.name} runs on this computer, and questions are never sent or saved.`} />
  if (status.error) return <>{header}<ErrorNote text={status.error} retry={status.reload} /></>
  if (!status.data) return <>{header}<Loading screen label="Opening" /></>
  if (!settings.ask || status.data.model !== 'ready') return <>{header}<Empty title={settings.ask ? 'Choose the model file' : 'Ask Kundriva is off'} text={settings.ask && status.data.model === 'missing' ? 'The model file was moved, changed or deleted. Please choose it again in Settings.' : 'Turn it on and choose the model file in Settings, under Ask Kundriva.'}><Button variant="primary" onClick={() => go('settings')}>Open Settings</Button></Empty></>
  return (
    <>
      {header}
      <Panel>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void ask(text) }}>
          <div className="flex-1"><Field label="Your question">{(p) => <Input {...p} autoFocus autoComplete="off" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />}</Field></div>
          {busy ? <Button className="py-2" onClick={stop}>Stop</Button> : <Button type="submit" variant="primary" className="py-2" disabled={!text.trim()}>Ask</Button>}
        </form>
        <ul aria-label="Examples" className="mt-4 flex flex-wrap gap-2">{EXAMPLES.map((x) => <li key={x}><Button variant="quiet" className="border-line! text-sm!" disabled={busy} onClick={() => void ask(x)}>{x}</Button></li>)}</ul>
      </Panel>
      <div className="mt-5 space-y-5" aria-live="polite">{entries.map((e) => <Answer key={e.id} entry={e} />)}</div>
    </>
  )
}

function Answer({ entry: e }: { entry: Entry }) {
  return (
    <article aria-label={e.question} className="hud p-5">
      <h2 className="mb-3 text-lg font-semibold">{e.question}</h2>
      <div className="space-y-4">
        {e.facts && <section><h3 className="hud-title mb-1">{e.title}</h3><p className="mb-1 text-sm text-muted">Calculated by Kundriva</p><ul className="max-w-[80ch] list-disc space-y-1 pl-5">{e.facts.map((f) => <li key={f}>{f}</li>)}</ul></section>}
        {e.answer && <section className="plain"><div><h3 className="hud-title mb-1">In simple words</h3><p className="max-w-[80ch]">{e.answer}</p><p className="mt-2 text-sm text-muted">Written by the AI model, which can be wrong. The calculated facts decide.</p></div></section>}
        {e.reply && <p className="max-w-[80ch]">{e.reply}</p>}
        {e.error && <ErrorNote text={e.error} />}
        {e.step === 'done' && e.facts && !e.answer && !e.error && <p className="text-sm text-muted">The model’s wording did not match the facts, so it is not shown.</p>}
        {e.step === 'understanding' && <Loading label="Reading your question" />}
        {e.step === 'explaining' && <Loading label="Putting it into words" />}
        {e.step === 'stopped' && <p className="text-sm text-muted">Stopped.</p>}
      </div>
    </article>
  )
}
