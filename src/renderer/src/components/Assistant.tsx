import { RotateCcw } from 'lucide-react'
import { EXAMPLES } from '../lib/commands'
import { askForCommand, useListen } from '../lib/listen'
import { hush, say, useVoice } from '../lib/voice'
import { Dialog } from './ui'
import { useApp } from '../lib/store'
import { Core } from './HudIcons'

/** The middle of the menu. The core stops the voice, or listens for one command. */
export function Assistant() {
  const { line, summary } = useVoice()
  const { state, direct } = useListen()
  const { voice, listen } = useApp((s) => s.settings)
  const hearing = direct || state === 'starting'
  const repeat = () => say(summary, 'screen')
  const [title, label, act] = line ? ['Speaking', 'Stop speaking', hush] as const
    : hearing ? [state === 'starting' ? 'Starting' : 'Listening', 'Stop listening', () => void askForCommand()] as const
    : listen !== 'off' ? ['Standing by', 'Give a command', () => void askForCommand()] as const
    : [voice ? 'Standing by' : 'Voice muted', 'Repeat summary', repeat] as const
  return (
    <div className="orbit-core">
      <button type="button" disabled={act === repeat && (!voice || !summary)} aria-label={label} title={listen === 'off' ? label : `${label} (Ctrl+J)`} onClick={act}>
        <Core className="size-20" active={!!line || hearing} />
        <span className="orbit-label"><span className="block text-accent">{title}</span>{label}</span>
      </button>
      {act !== repeat && voice && summary && !line && !hearing && <button type="button" aria-label="Repeat summary" title="Repeat summary" onClick={repeat} className="hud-key orbit-moon"><RotateCcw size={14} aria-hidden /></button>}
    </div>
  )
}

/** Caption of the spoken line, or of the command being heard. Screen readers already have the text on the page. */
export function Caption() {
  const line = useVoice((s) => s.line)
  const { direct, heard } = useListen()
  const text = line ?? (direct ? heard || 'Listening. Say “help” for ideas.' : null)
  if (!text) return null
  return (
    <div aria-hidden className="pointer-events-none over-orbit fixed inset-x-0 z-10 flex justify-center px-6">
      <p className="hud hud-solid glow-box screen-in flex max-w-2xl items-center gap-4 px-5 py-3 text-ink">
        <span className="flex h-6 shrink-0 items-center gap-1">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`wave h-full w-[3px] ${line ? 'bg-accent' : 'bg-gold'}`} style={{ animationDelay: `${i * -0.17}s` }} />)}</span>{text}
      </p>
    </div>
  )
}

export function CommandHelp() {
  const { help } = useListen()
  if (!help) return null
  return (
    <Dialog title="What you can say" onClose={() => useListen.setState({ help: false })}>
      <dl className="space-y-1.5 text-sm">{EXAMPLES.map(([say, does]) => <div key={say} className="flex justify-between gap-4 border-b border-line pb-1.5"><dt className="font-medium">“{say}”</dt><dd className="text-right text-muted">{does}</dd></div>)}</dl>
      <p className="mt-4 text-sm text-muted">Some names cannot be recognised. Voice never saves, exports or deletes anything.</p>
    </Dialog>
  )
}
