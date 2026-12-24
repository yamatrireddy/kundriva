import type { ReactNode } from 'react'
import type { Route } from '../lib/store'

const dim = { opacity: 0.5 }
const GLYPHS: Record<Route, ReactNode> = {
  dashboard: <><circle cx="12" cy="12" r="10" strokeDasharray="15.7 5.2" style={dim} /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M12 6V2M6.8 15l-3.5 2M17.2 15l3.5 2" /></>,
  generate: <><path d="M3 3h18v18H3z" style={dim} /><path d="M12 3l9 9-9 9-9-9z" /><path d="M12 8.5v7M8.5 12h7" strokeWidth="2" /></>,
  matching: <><circle cx="8.5" cy="12" r="6.5" /><circle cx="15.5" cy="12" r="6.5" /><path d="M12 6.5a6.5 6.5 0 0 1 0 11 6.5 6.5 0 0 1 0-11z" fill="currentColor" style={dim} /></>,
  lalkitab: <><path d="M12 7C9.5 5 6 4.7 2.5 5.5v13c3.5-.8 7-.5 9.5 1.5 2.5-2 6-2.3 9.5-1.5v-13C18 4.7 14.5 5 12 7zM12 7v13" /><path d="M5.5 9.5l3.5.6M5.5 13l3.5.6M18.5 9.5l-3.5.6M18.5 13l-3.5.6" style={dim} /></>,
  vedic: <><circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity=".25" /><ellipse cx="12" cy="12" rx="10.5" ry="4" transform="rotate(-28 12 12)" /><circle cx="20.3" cy="6.2" r="1.6" fill="currentColor" /><path d="M4 4l1.5 1.5M19 19l1.5 1.5" style={dim} /></>,
  panchang: <><circle cx="12" cy="12" r="5" /><path d="M12 7a5 5 0 0 1 0 10z" fill="currentColor" /><path d="M12 1.5V4M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" style={dim} /></>,
  dasha: <><path d="M4 2.5h16M4 21.5h16" /><path d="M6 2.5c0 5 6 6 6 9.5s-6 4.5-6 9.5M18 2.5c0 5-6 6-6 9.5s6 4.5 6 9.5" /><path d="M8.5 21.5c.5-2.5 3.5-3 3.5-5 0 2 3 2.5 3.5 5z" fill="currentColor" style={dim} /></>,
  varshphal: <><path d="M20.5 12a8.5 8.5 0 1 1-2.7-6.2" /><path d="M18.5 1.8v4.4h-4.4" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 6.5v1M12 16.5v1M6.5 12h1M16.5 12h1" style={dim} /></>,
  profiles: <><path d="M2 7V2h5M17 2h5v5M22 17v5h-5M7 22H2v-5" style={dim} /><circle cx="12" cy="9" r="3.5" /><path d="M5.5 19c.6-3.5 3-5 6.5-5s5.9 1.5 6.5 5" /></>,
  reports: <><path d="M4.5 2h10.5l4.5 4.5V22h-15z" /><path d="M15 2v4.5h4.5" style={dim} /><path d="M8.5 18v-3M12 18v-7M15.5 18v-5" strokeWidth="2" /></>,
  settings: <><path d="M12 1.5l9 5.2v10.6l-9 5.2-9-5.2V6.7z" /><circle cx="12" cy="12" r="3.5" /><path d="M12 1.5v7M3 17.3l6-3.5M21 17.3l-6-3.5" style={dim} /></>,
}

/** Glass hexagon that holds a menu icon. The open screen gets a lit frame inside a turning ring. */
export const Hex = ({ active, children }: { active: boolean; children: ReactNode }) => (
  <span aria-hidden className="hex">
    {active && <svg viewBox="0 0 60 60" className="spin-slow absolute -inset-2"><circle cx="30" cy="30" r="28.5" strokeWidth="1.5" strokeDasharray="22 7.8" /></svg>}
    <svg viewBox="0 0 40 40" className="absolute inset-0" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      <path d="M20 1.5l16 9.2v18.6l-16 9.2-16-9.2V10.7z" strokeWidth="1" className="hex-frame" />
      <g transform="translate(10.4 10.4) scale(.8)">{children}</g>
    </svg>
  </span>
)
/** Menu icons drawn for Kundriva. */
export const NavIcon = ({ id, active }: { id: Route; active: boolean }) => <Hex active={active}>{GLYPHS[id]}</Hex>
export const LabelsGlyph = ({ off }: { off: boolean }) => <><path d="M12 3l5 3v5.5l-5 3-5-3V6z" /><path d="M5 20h14" strokeWidth="2.2" style={off ? dim : undefined} />{off && <path d="M4 22L20 4" />}</>

export const VoiceIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 10v4M7.5 6.5v11M12 3v18M16.5 6.5v11M21 10v4" opacity={on ? 1 : 0.4} />{!on && <path d="M3 21L21 3" />}
  </svg>
)

/** The assistant's core: three turning rings that quicken while it speaks. */
export function Core({ className = '', active = false }: { className?: string; active?: boolean }) {
  return (
    <span aria-hidden className={`relative inline-block ${className}`}>
      <svg viewBox="0 0 200 200" className={`absolute inset-0 fill-none stroke-current ${active ? 'spin-fast' : 'spin-slow'}`}>
        <circle cx="100" cy="100" r="96" strokeWidth="2" strokeDasharray="3 12" opacity=".7" /><circle cx="100" cy="100" r="86" strokeWidth="6" strokeDasharray="120 60" opacity=".8" />
      </svg>
      <svg viewBox="0 0 200 200" className={`absolute inset-0 fill-none stroke-current ${active ? 'spin-fast-back' : 'spin-back'}`}>
        <circle cx="100" cy="100" r="72" strokeWidth="12" strokeDasharray="33 12.24" opacity=".45" /><circle cx="100" cy="100" r="56" strokeWidth="2" />
      </svg>
      <svg viewBox="0 0 200 200" className={`absolute inset-0 fill-none stroke-current ${active ? 'pulse' : ''}`}>
        <circle cx="100" cy="100" r="42" strokeWidth="3" strokeDasharray="60 28" /><circle cx="100" cy="100" r="25" className="fill-current" opacity=".85" />
      </svg>
    </span>
  )
}
