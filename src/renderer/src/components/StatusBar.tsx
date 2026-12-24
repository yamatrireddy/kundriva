import { LocateFixed, MapPin, WifiOff } from 'lucide-react'
import { ayanamsaLabel } from '@engine/astro/ayanamsa'
import { useApp } from '../lib/store'

/** Line of text along the bottom with the settings every calculation depends on. */
export function StatusBar() {
  const { profiles, settings: s, locating, locate } = useApp()
  const Icon = s.followLocation ? LocateFixed : MapPin
  return (
    <footer className="flex h-7 shrink-0 items-center gap-5 overflow-hidden px-4 font-display text-xs whitespace-nowrap text-muted">
      <span className="flex items-center gap-1.5" title="Your data stays on this computer."><WifiOff size={12} aria-hidden className="text-accent" />Works offline</span>
      <span>{profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'}</span>
      <span aria-hidden className="status-ticks h-1.5 flex-1" />
      <span>Ayanamsa: {ayanamsaLabel(s.ayanamsa)}</span>
      <button type="button" disabled={locating} aria-busy={locating} onClick={() => void locate()} title="Use my current location" className="flex min-w-0 items-center gap-1.5 hover:text-accent">
        <Icon size={12} aria-hidden className={`shrink-0 text-accent ${locating ? 'animate-pulse' : ''}`} /><span className="truncate">{locating ? 'Finding your location…' : `Place: ${s.place.placeName}`}</span>
      </button>
    </footer>
  )
}
