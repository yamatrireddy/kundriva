import { useEffect, useRef } from 'react'
import { call } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useApp } from '../lib/store'
import { chooseVoice, useVoice } from '../lib/voice'
import { Core } from './HudIcons'
import { ErrorNote } from './ui'

/** Start-up screen. Every line reports something that was actually checked. */
export function Boot({ onEnter }: { onEnter: () => void }) {
  const { ready, profiles, settings, toasts } = useApp()
  const problem = toasts.findLast((t) => t.tone === 'error')
  const voices = useVoice((s) => s.voices)
  const info = useQuery('boot', () => call('app:info'))
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (ready) button.current?.focus() }, [ready])
  const voice = chooseVoice(voices, settings.voiceName)
  const lines: [string, string][] = [
    ['Local database', ready ? `${profiles.length} ${profiles.length === 1 ? 'profile' : 'profiles'}` : 'opening'],
    ['Calculation engine', info.data ? `version ${info.data.engineVersion}` : info.error ? 'not responding' : 'checking'],
    ['Voice', !settings.voice ? 'muted' : voice ? voice.name.replace(/ - .*/, '') : 'captions only'],
    ['Internet', 'not used'],
  ]
  return (
    <main className="screen-in grid h-full place-content-center justify-items-center gap-7 p-6 text-center">
      <Core className="glow-core size-56 text-accent" active={!ready} />
      <h1 className="glow pl-[0.35em] text-4xl font-semibold tracking-[0.35em] text-accent uppercase">Kundriva</h1>
      <dl className="hud w-80 px-4 py-2 text-left text-sm">
        {lines.map(([k, v], i) => (
          <div key={k} className="boot-line flex justify-between gap-4 border-b border-line py-1.5 last:border-0" style={{ animationDelay: `${i * 0.12}s` }}><dt className="text-muted">{k}</dt><dd className="font-display">{v}</dd></div>
        ))}
      </dl>
      {problem && <div className="w-80 text-left"><ErrorNote text={problem.text} /></div>}
      <button ref={button} type="button" disabled={!ready} onClick={onEnter}
        className="glow-box bevel w-80 border border-accent bg-accent-soft py-2.5 font-display text-lg font-semibold tracking-[0.3em] text-accent uppercase transition hover:bg-accent hover:text-accent-ink disabled:opacity-50">Enter</button>
    </main>
  )
}
