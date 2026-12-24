import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { toLocal } from '@engine/astro/time'
import { AppBar } from './components/AppBar'
import { Caption, CommandHelp } from './components/Assistant'
import { Boot } from './components/Boot'
import { Backdrop } from './components/Backdrop'
import { OrbitMenu } from './components/OrbitMenu'
import { RashiSprite } from './components/RashiIcon'
import { StatusBar } from './components/StatusBar'
import { TitleBar } from './components/TitleBar'
import { Button, ErrorNote, Loading } from './components/ui'
import { askForCommand, syncListening } from './lib/listen'
import { SCREEN_NAMES, useApp, type Route } from './lib/store'
import { chime, greeting, say, spokenNotice, useVoice, wakeSound, welcome } from './lib/voice'

const NAV: { id: Route; label: string; page: ComponentType }[] = [
  { id: 'dashboard', label: SCREEN_NAMES.dashboard, page: lazy(() => import('./pages/Dashboard')) },
  { id: 'generate', label: SCREEN_NAMES.generate, page: lazy(() => import('./pages/Generate')) },
  { id: 'matching', label: SCREEN_NAMES.matching, page: lazy(() => import('./pages/Matching')) },
  { id: 'lalkitab', label: SCREEN_NAMES.lalkitab, page: lazy(() => import('./pages/LalKitab')) },
  { id: 'vedic', label: SCREEN_NAMES.vedic, page: lazy(() => import('./pages/Vedic')) },
  { id: 'panchang', label: SCREEN_NAMES.panchang, page: lazy(() => import('./pages/Panchang')) },
  { id: 'rashifal', label: SCREEN_NAMES.rashifal, page: lazy(() => import('./pages/Rashifal')) },
  { id: 'dasha', label: SCREEN_NAMES.dasha, page: lazy(() => import('./pages/Dasha')) },
  { id: 'varshphal', label: SCREEN_NAMES.varshphal, page: lazy(() => import('./pages/Varshphal')) },
  { id: 'profiles', label: SCREEN_NAMES.profiles, page: lazy(() => import('./pages/Profiles')) },
  { id: 'reports', label: SCREEN_NAMES.reports, page: lazy(() => import('./pages/Reports')) },
  { id: 'settings', label: SCREEN_NAMES.settings, page: lazy(() => import('./pages/Settings')) },
  { id: 'ask', label: SCREEN_NAMES.ask, page: lazy(() => import('./pages/Ask')) },
]

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  override render() {
    return this.state.failed ? <ErrorNote text="This screen ran into a problem. Your saved data is safe." retry={() => this.setState({ failed: false })} /> : this.props.children
  }
}

function useTheme() {
  const theme = useApp((s) => s.settings.theme)
  const [isDark, setIsDark] = useState(true)
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { const now = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme; document.documentElement.dataset['theme'] = now; setIsDark(now === 'dark') }
    apply()
    dark.addEventListener('change', apply)
    return () => dark.removeEventListener('change', apply)
  }, [theme])
  return isDark
}

/** Greets once, names each screen as it opens and reads notices aloud. */
function useNarration(entered: boolean, welcomed: boolean) {
  const { route, editing, toasts, settings } = useApp()
  const label = route === 'generate' && editing ? `Edit ${editing.name}` : NAV.find((n) => n.id === route)!.label
  const seen = useRef<string | null>(null)
  const place = `${route}:${editing?.id ?? ''}`
  useEffect(() => {
    if (!entered || seen.current === place) return
    const first = seen.current === null
    seen.current = place
    useVoice.setState({ summary: label })
    if (first) say(`${welcomed ? greeting(toLocal(Date.now(), settings.place.timezone).hour) : welcome(settings.userName)}. Kundriva is ready.`, 'screen')
    else { void chime('tick'); say(label, 'screen') }
  }, [entered, welcomed, place, label, settings.place.timezone, settings.userName])
  const last = toasts.at(-1)
  const heard = useRef(0)
  useEffect(() => { if (last && last.id > heard.current) { heard.current = last.id; say(`${last.tone === 'error' ? 'Attention. ' : ''}${spokenNotice(last.text)}`) } }, [last])
}

/** Hands-free listening follows the setting; Ctrl+J asks for one command. */
function useCommands(entered: boolean) {
  const { profiles, settings: { listen } } = useApp()
  useEffect(() => { if (entered) void syncListening() }, [entered, listen, profiles])
  useEffect(() => {
    if (!entered || listen === 'off') return
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && !e.repeat && e.key.toLowerCase() === 'j') { e.preventDefault(); void askForCommand() } }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [entered, listen])
}

/** Page keys scroll the page also while a menu button outside it has the focus. */
function usePageKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const main = document.querySelector('main'), from = e.target as HTMLElement
      if (!main || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || main.contains(from) || from.closest('input, textarea, select, dialog, [role=menu], [role=listbox]')) return
      const top = { PageDown: main.scrollTop + main.clientHeight * 0.8, PageUp: main.scrollTop - main.clientHeight * 0.8, ArrowDown: main.scrollTop + 60, ArrowUp: main.scrollTop - 60, Home: 0, End: main.scrollHeight }[e.key]
      if (top === undefined) return
      e.preventDefault()
      main.scrollTo({ top, behavior: e.repeat ? 'instant' : 'smooth' })
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}

export function App() {
  const { route, editing, load, ready, toasts, dismiss, attempt } = useApp()
  const dark = useTheme()
  const sounds = useApp((s) => s.ready && s.settings.sounds)
  useEffect(() => { if (sounds) void wakeSound() }, [sounds])
  useEffect(() => { void attempt(load) }, [attempt, load])
  const compact = useApp((s) => s.settings.navCollapsed)
  const asking = useApp((s) => s.settings.ask)
  const startScreen = useApp((s) => s.settings.startScreen)
  const [started, setStarted] = useState(false)
  const entered = ready && (started || !startScreen)
  const [welcomed, setWelcomed] = useState(false)
  // Turning the start-up screen on in Settings applies from the next start.
  useEffect(() => { if (entered) setStarted(true) }, [entered])
  useNarration(entered, welcomed)
  useCommands(entered)
  usePageKeys()
  useEffect(() => { if (entered && useApp.getState().settings.followLocation) void useApp.getState().locate(true) }, [entered])
  const Page = NAV.find((n) => n.id === route)!.page
  return (
    <div className={`flex h-full flex-col ${entered ? 'scrim' : ''}`}>
      <RashiSprite />
      <Backdrop dark={dark} />
      <TitleBar />
      <div className="min-h-0 flex-1">{entered ? shell() : <Boot onDone={() => { setWelcomed(true); setStarted(true) }} />}</div>
    </div>
  )
  function shell() { return (
    <div className={`shell relative flex h-full flex-col ${compact ? 'shell-compact' : ''}`}>
      <AppBar screens={asking ? NAV : NAV.filter((n) => n.id !== 'ask')} />
      <OrbitMenu compact={compact} />
      <main className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-6xl px-3 pt-6">
        <Boundary key={`${route}:${editing?.id ?? ''}`}><Suspense fallback={<Loading screen label="Opening" />}><div className="screen-in"><Page /></div></Suspense></Boundary>
      </div></main>
      <StatusBar />
      <Caption />
      <CommandHelp />
      <div aria-live="polite" className="over-orbit beside-arc fixed z-10 w-96 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : undefined} className={`flex items-start justify-between gap-3 bevel border bg-panel p-3 text-sm shadow-lg ${t.tone === 'error' ? 'border-danger' : 'border-accent'}`}>
            <span className="min-w-0 break-words">{t.text}</span><Button variant="quiet" className="-m-1 px-1.5" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={15} aria-hidden /></Button>
          </div>
        ))}
      </div>
    </div>
  ) }
}
