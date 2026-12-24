import { useEffect, useState } from 'react'
import { call } from '../lib/api'
import { useApp } from '../lib/store'

const act = (action: 'minimize' | 'toggleMaximize' | 'close') => void useApp.getState().attempt(() => call('window:control', { action }))

function useMaximized() {
  const [max, setMax] = useState(false)
  useEffect(() => {
    let live = true
    // Maximizing and restoring both resize the page, so no message from the main process is needed.
    const read = () => void call('window:state').then((s) => live && setMax(s.maximized), () => {})
    read()
    addEventListener('resize', read)
    return () => { live = false; removeEventListener('resize', read) }
  }, [])
  return max
}

/** Window buttons drawn for Kundriva. A modal dialog blocks the page around it, so each dialog shows its own set. */
export function WindowControls({ className = '' }: { className?: string }) {
  const max = useMaximized()
  const size = max ? 'Restore window' : 'Maximize window'
  const svg = (d: React.ReactNode) => <svg viewBox="0 0 20 20" aria-hidden className="size-[18px] fill-none stroke-current" strokeWidth="1.5" strokeLinejoin="bevel">{d}</svg>
  return (
    <div className={`no-drag flex h-9 items-stretch ${className}`}>
      <button type="button" className="win-button" aria-label="Minimize window" title="Minimize" onClick={() => act('minimize')}>{svg(<><path d="M3 13h14" strokeWidth="2" /><path d="M3 13l2.5-3M17 13l-2.5-3" opacity=".55" /></>)}</button>
      <button type="button" className="win-button" aria-label={size} title={max ? 'Restore' : 'Maximize'} onClick={() => act('toggleMaximize')}>
        {svg(max ? <><path d="M3.5 9.5l2-2h7v7l-2 2h-7z" /><path d="M8 5l1.5-1.5h7v7L15 12" opacity=".6" /></> : <><path d="M3.5 8V6L6 3.5h2M12 3.5h4.5V8M16.5 12v2L14 16.5h-2M8 16.5H3.5V12" strokeWidth="1.8" /><path d="M8 10h4M10 8v4" opacity=".55" /></>)}
      </button>
      <button type="button" className="win-button win-close" aria-label="Close window" title="Close" onClick={() => act('close')}>{svg(<><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" strokeWidth="1.8" /><path d="M10 1.5l8.5 8.5-8.5 8.5L1.5 10z" opacity=".5" /></>)}</button>
    </div>
  )
}

/** Replaces the system title bar, with nothing behind it but the scene. Its empty parts drag the window, and a double click maximizes it. */
export function TitleBar() {
  return (
    <div className="drag relative flex h-9 shrink-0 items-center justify-between text-ink">
      <div className="flex items-center gap-2.5 pl-3.5">
        <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-accent" strokeWidth="1.5"><circle cx="12" cy="12" r="6.5" strokeDasharray="8 2.2" /><circle cx="12" cy="12" r="2.6" className="fill-accent" /><ellipse cx="12" cy="12" rx="10.5" ry="4" transform="rotate(-28 12 12)" className="stroke-hot" /><circle cx="20" cy="6.6" r="1.8" className="fill-hot stroke-hot" /></svg>
        <p className="glow font-display text-[15px] font-semibold tracking-[0.28em] text-accent uppercase">Kundriva</p>
      </div>
      <svg viewBox="0 0 360 36" aria-hidden className="pointer-events-none absolute left-1/2 hidden h-9 w-90 -translate-x-1/2 fill-none stroke-accent md:block">
        <path d="M0 .5h50l16 14h228l16-14h50" opacity=".55" /><path d="M96 22h168" strokeWidth="5" strokeDasharray="2 6" opacity=".45" /><path d="M160 22h40" strokeWidth="5" strokeDasharray="2 6" /><path d="M74 14.5h26M260 14.5h26" className="stroke-hot" strokeWidth="2" />
      </svg>
      <WindowControls />
    </div>
  )
}
