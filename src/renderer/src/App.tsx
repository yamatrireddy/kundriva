import { Component, lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { BookOpen, CalendarDays, FileText, HeartHandshake, Hourglass, LayoutDashboard, Orbit, Plus, RotateCw, Settings as Cog, Users, X } from 'lucide-react'
import { AppBar } from './components/AppBar'
import { Button, ErrorNote, Loading } from './components/ui'
import { useApp, type Route } from './lib/store'

const NAV: { id: Route; label: string; icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>; page: ComponentType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, page: lazy(() => import('./pages/Dashboard')) },
  { id: 'generate', label: 'Generate Kundali', icon: Plus, page: lazy(() => import('./pages/Generate')) },
  { id: 'matching', label: 'Kundali Matching', icon: HeartHandshake, page: lazy(() => import('./pages/Matching')) },
  { id: 'lalkitab', label: 'Lal Kitab', icon: BookOpen, page: lazy(() => import('./pages/LalKitab')) },
  { id: 'vedic', label: 'Vedic Astrology', icon: Orbit, page: lazy(() => import('./pages/Vedic')) },
  { id: 'panchang', label: 'Panchang', icon: CalendarDays, page: lazy(() => import('./pages/Panchang')) },
  { id: 'dasha', label: 'Dasha', icon: Hourglass, page: lazy(() => import('./pages/Dasha')) },
  { id: 'varshphal', label: 'Varshphal', icon: RotateCw, page: lazy(() => import('./pages/Varshphal')) },
  { id: 'profiles', label: 'Saved Profiles', icon: Users, page: lazy(() => import('./pages/Profiles')) },
  { id: 'reports', label: 'Reports', icon: FileText, page: lazy(() => import('./pages/Reports')) },
  { id: 'settings', label: 'Settings', icon: Cog, page: lazy(() => import('./pages/Settings')) },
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
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset['theme'] = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme }
    apply()
    dark.addEventListener('change', apply)
    return () => dark.removeEventListener('change', apply)
  }, [theme])
}

export function App() {
  const { route, editing, go, load, ready, toasts, dismiss, attempt } = useApp()
  useTheme()
  useEffect(() => { void attempt(load) }, [attempt, load])
  const slim = useApp((s) => s.settings.navCollapsed)
  const Page = NAV.find((n) => n.id === route)!.page
  return (
    <div className={`grid h-full grid-rows-[auto_minmax(0,1fr)] ${slim ? 'grid-cols-[60px_minmax(0,1fr)]' : 'grid-cols-[218px_minmax(0,1fr)]'}`}>
      <AppBar screens={NAV} />
      <nav aria-label="Main" className={`overflow-y-auto bg-rail py-4 text-rail-ink ${slim ? 'px-2' : 'px-3'}`}>
        <ul className="space-y-0.5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button type="button" aria-current={route === id ? 'page' : undefined} aria-label={slim ? label : undefined} title={slim ? label : undefined} onClick={() => go(id)}
                className={`flex w-full items-center gap-3 rounded-md py-2 text-left text-sm transition ${slim ? 'justify-center' : 'px-3'} ${route === id ? 'bg-white/10 font-semibold text-rail-active' : 'hover:bg-white/5'}`}>
                <Icon size={17} aria-hidden />{!slim && label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <main className="overflow-y-auto"><div className="mx-auto max-w-6xl px-8 py-8">
        {ready ? <Boundary key={`${route}:${editing?.id ?? ''}`}><Suspense fallback={<Loading label="Opening" />}><Page /></Suspense></Boundary> : <Loading label="Opening your data" />}
      </div></main>
      <div aria-live="polite" className="fixed right-5 bottom-5 z-10 w-96 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : undefined} className={`flex items-start justify-between gap-3 rounded-lg border bg-panel p-3 text-sm shadow-lg ${t.tone === 'error' ? 'border-accent' : 'border-line'}`}>
            <span className="min-w-0 break-words">{t.text}</span><Button variant="quiet" className="-m-1 px-1.5" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={15} aria-hidden /></Button>
          </div>
        ))}
      </div>
    </div>
  )
}
