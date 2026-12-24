import { useEffect, useRef, useState } from 'react'
import { CircleHelp, FileText, LogOut, MessageCircleQuestion, Moon, Plus, Settings2, SlidersHorizontal, Sun, Users } from 'lucide-react'
import { call } from '../lib/api'
import { useListen } from '../lib/listen'
import { SCREEN_NAMES, useApp, type Route } from '../lib/store'
import { hush, refreshVoices } from '../lib/voice'
import { Combobox } from './Combobox'
import { LabelsGlyph, VoiceIcon } from './HudIcons'
import { MenuButton } from './Popover'

const icon = 'hud-key'

/** Where you are, quick search over people and screens, and actions available everywhere. Separate controls over the scene, with no bar behind them. */
export function AppBar({ screens }: { screens: { id: Route; label: string }[] }) {
  const { route, profiles, settings, saveSettings, go, attempt } = useApp()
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
  const labels = settings.navCollapsed ? 'Show labels' : 'Hide labels'
  const voice = settings.voice ? 'Mute voice' : 'Unmute voice'
  return (
    <header className="grid h-14 shrink-0 grid-cols-[1fr_minmax(0,28rem)_1fr] items-center gap-4 px-4">
      <p className="flex items-center gap-2.5 font-display text-sm whitespace-nowrap tracking-[0.12em] text-accent uppercase"><span aria-hidden className="h-4 w-[3px] bg-hot" />{SCREEN_NAMES[route]}<span aria-hidden className="hud-ticks hidden max-w-24 lg:block" /></p>
      <div className="search-slot text-sm">
        <Combobox inputRef={input} aria-label="Search people and screens" placeholder="Search people and screens (Ctrl+K)" text={text} onText={setText} options={hits}
          onPick={(i) => { setText(''); input.current?.blur(); hits[i]!.open() }} onCancel={() => setText('')} empty={q ? 'No person or screen matches.' : null} />
      </div>
      <div className="flex items-center justify-end gap-2">
      {settings.ask && <button type="button" className={icon} aria-label={SCREEN_NAMES.ask} title={SCREEN_NAMES.ask} aria-current={route === 'ask' ? 'page' : undefined} onClick={() => go('ask')}><MessageCircleQuestion size={18} aria-hidden /></button>}
      <button type="button" className={icon} aria-label={labels} title={labels} onClick={() => void saveSettings({ navCollapsed: !settings.navCollapsed })}><svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><LabelsGlyph off={settings.navCollapsed} /></svg></button>
      <button type="button" className={icon} aria-label={voice} title={voice} onClick={() => { hush(); refreshVoices(); void saveSettings({ voice: !settings.voice }) }}><VoiceIcon on={settings.voice} /></button>
      <button type="button" className={icon} aria-label={dark ? 'Use light theme' : 'Use dark theme'} title={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => void saveSettings({ theme: dark ? 'light' : 'dark' })}>{dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}</button>
      <button type="button" onClick={() => go('generate')} className="inline-flex items-center gap-1.5 glow-box bevel bg-accent px-3.5 py-1.5 font-display text-[15px] font-medium tracking-[0.03em] whitespace-nowrap text-accent-ink hover:brightness-110"><Plus size={16} aria-hidden />New Kundali</button>
      <MenuButton label="System menu" className={icon} entries={[
        { label: SCREEN_NAMES.profiles, icon: <Users size={15} />, onSelect: () => go('profiles') }, { label: SCREEN_NAMES.reports, icon: <FileText size={15} />, onSelect: () => go('reports') }, { label: SCREEN_NAMES.settings, icon: <Settings2 size={15} />, onSelect: () => go('settings') },
        'divider', { heading: 'Theme' },
        ...([['dark', 'Deep space'], ['light', 'Light'], ['system', 'Match the system']] as const).map(([theme, label]) => ({ label, checked: settings.theme === theme, onSelect: () => void saveSettings({ theme }) })),
        'divider',
        { label: 'What you can say', icon: <CircleHelp size={15} />, onSelect: () => useListen.setState({ help: true }) },
        { label: 'Exit Kundriva', icon: <LogOut size={15} />, detail: 'Alt+F4', danger: true, onSelect: () => void attempt(() => call('window:control', { action: 'close' })) },
      ]}><SlidersHorizontal size={18} aria-hidden /></MenuButton>
      </div>
    </header>
  )
}
