import { WifiOff } from 'lucide-react'
import { ayanamsaLabel } from '@engine/astro/ayanamsa'
import { useApp } from '../lib/store'

/** Line of text along the bottom with the settings every calculation depends on. */
export function StatusBar() {
  const { profiles, settings: s } = useApp()
  return (
    <footer className="flex h-7 shrink-0 items-center gap-5 overflow-hidden px-4 font-display text-xs whitespace-nowrap text-muted">
      <span className="flex items-center gap-1.5" title="Your data stays on this computer."><WifiOff size={12} aria-hidden className="text-accent" />Works offline</span>
      <span>{profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'}</span>
      <span aria-hidden className="status-ticks h-1.5 flex-1" />
      <span>Ayanamsa: {ayanamsaLabel(s.ayanamsa)}</span><span className="truncate">Place: {s.place.placeName}</span>
    </footer>
  )
}
