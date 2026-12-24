import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { call } from '../lib/api'
import { BODIES } from '../lib/cosmos'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'
import { chime, say, useVoice, welcome } from '../lib/voice'
import { ErrorNote } from './ui'

/** The list of voices arrives late, and never on a computer without any. */
const VOICE_WAIT_MS = 1200
const STEP_MS = 300
/** The inner orbits leave room for the name. */
const radius = (i: number) => 98 + i * 13

/** Loading screen. The grahas light up from the inside out as the parts of the app become ready, while the assistant says welcome. Then the app opens by itself. */
export function Boot({ onDone }: { onDone: () => void }) {
  const { ready, settings, toasts, attempt, load, dismiss } = useApp()
  const problem = ready ? undefined : toasts.findLast((t) => t.tone === 'error')
  const { voices, line } = useVoice()
  const info = useQuery('boot', () => call('app:info'))
  const [waited, setWaited] = useState(false)
  const [lit, setLit] = useState(0)
  const [greeted, setGreeted] = useState(false)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })
  useEffect(() => { const t = setTimeout(() => setWaited(true), VOICE_WAIT_MS); return () => clearTimeout(t) }, [])

  // Saved profiles, the calculations and a voice.
  const checks = [ready, !!(info.data || info.error), voices.length > 0 || waited]
  const passed = checks.filter(Boolean).length
  const target = Math.floor((passed / checks.length) * BODIES.length)
  useEffect(() => {
    if (lit >= target) return
    const t = setTimeout(() => setLit(lit + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [lit, target])

  const text = `${welcome(settings.userName)}.`
  const canGreet = passed === checks.length
  useEffect(() => {
    if (!canGreet || greeted) return
    setGreeted(true)
    void chime('start')
    say(text, 'screen')
  }, [canGreet, greeted, text])
  // The welcome is heard to its end before the page's own summary begins.
  const finished = greeted && lit === BODIES.length && line === null
  useEffect(() => {
    if (!finished) return
    const t = setTimeout(() => done.current(), 400)
    return () => clearTimeout(t)
  }, [finished])

  const percent = Math.round((lit / BODIES.length) * 100)
  return (
    <main className="screen-in grid h-full place-content-center justify-items-center gap-6 p-6 text-center">
      <div className="boot-dial">
        <svg viewBox="-200 -200 400 400" aria-hidden className="absolute inset-0 overflow-visible">
          <circle r="86" className="boot-ticks" />
          {BODIES.map((b, i) => (
            <g key={i} className="graha" data-lit={i < lit || undefined} style={{ '--glow-c': i % 3 === 2 ? 'var(--hot)' : 'var(--accent)', '--turn': `${6 + i * 1.6}s`, '--from': `${i * 137}deg` } as CSSProperties}>
              <circle r={radius(i)} className="graha-path" />
              <circle r={radius(i)} pathLength="100" className="graha-trail" />
              <g className="graha-turn"><circle cx={radius(i)} r={3 + b.size * 0.16} className="graha-body" />{b.look === 'ring' && <ellipse cx={radius(i)} rx="9.5" ry="3" className="graha-ring" />}</g>
            </g>
          ))}
        </svg>
        <p className="boot-name">Kundriva</p>
      </div>
      <div aria-live="polite" className="h-9">{ready && <h1 className="glow screen-in text-3xl leading-9 font-semibold tracking-[0.06em] text-ink">{welcome(settings.userName)}</h1>}</div>
      <div className="grid justify-items-center gap-3">
        <p className="pl-[0.4em] font-display text-base tracking-[0.4em] text-accent uppercase">Loading</p>
        <div role="progressbar" aria-label="Loading Kundriva" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="load-bar"><span className="load-fill" style={{ '--p': `${percent}%` } as CSSProperties} /></div>
      </div>
      {problem && <div className="w-80 text-left"><ErrorNote text={problem.text} retry={() => { dismiss(problem.id); void attempt(load) }} /></div>}
    </main>
  )
}
