import { useEffect, useRef, useState } from 'react'
import { Moon, PanelLeft, Plus, Sun, WifiOff } from 'lucide-react'
import { useApp, type Route } from '../lib/store'
import { Combobox } from './Combobox'

const icon = 'inline-flex size-9 items-center justify-center rounded-md hover:bg-white/10'

/** Brand, quick search over people and screens, and actions available everywhere. */
export function AppBar({ screens }: { screens: { id: Route; label: string }[] }) {
  const { profiles, settings, saveSettings, go } = useApp()
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); input.current?.focus(); input.current?.select() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const q = text.trim().toLowerCase()
  const hits = !q ? [] : [
    ...profiles.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6).map((p) => ({ key: p.id, label: p.name, detail: `${p.birthDate}, ${p.placeName}`, open: () => go('vedic', p.id) })),
    ...screens.filter((s) => s.label.toLowerCase().includes(q)).map((s) => ({ key: s.id, label: s.label, detail: 'Screen', open: () => go(s.id) })),
  ]
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  const menu = settings.navCollapsed ? 'Expand menu' : 'Collapse menu'
  return (
    <header className="col-span-2 flex h-14 items-center gap-3 border-b border-white/10 bg-rail px-3 text-rail-ink">
      <button type="button" className={icon} aria-label={menu} title={menu} aria-expanded={!settings.navCollapsed} onClick={() => void saveSettings({ navCollapsed: !settings.navCollapsed })}><PanelLeft size={18} aria-hidden /></button>
      <p className="font-display text-2xl text-rail-active">Kundriva</p>
      <div className="mx-auto w-full max-w-md text-sm">
        <Combobox inputRef={input} aria-label="Search people and screens" placeholder="Search people and screens (Ctrl+K)" text={text} onText={setText} options={hits}
          onPick={(i) => { setText(''); input.current?.blur(); hits[i]!.open() }} onCancel={() => setText('')} empty={q ? 'No person or screen matches.' : null}
          className="border-white/20! bg-white/10! text-rail-ink! placeholder:text-rail-ink/80!" />
      </div>
      <p className="hidden items-center gap-1.5 text-xs whitespace-nowrap lg:flex" title="Your data stays on this computer."><WifiOff size={14} aria-hidden />Works offline</p>
      <button type="button" className={icon} aria-label={dark ? 'Use light theme' : 'Use dark theme'} title={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => void saveSettings({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}</button>
      <button type="button" onClick={() => go('generate')} className="inline-flex items-center gap-1.5 rounded-md bg-rail-active px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap text-[#2b1a35] hover:opacity-90"><Plus size={16} aria-hidden />New Kundali</button>
    </header>
  )
}
