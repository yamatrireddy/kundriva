import { Volume2 } from 'lucide-react'
import { useApp } from '../lib/store'
import { say } from '../lib/voice'

/** The result in everyday words, the same text the voice reads. */
export function Plain({ text, className = '' }: { text: string | null; className?: string }) {
  const voice = useApp((s) => s.settings.voice)
  if (!text) return null
  return (
    <section aria-label="In simple words" className={`plain ${className}`}>
      <div className="min-w-0 flex-1"><h2 className="hud-title mb-1">In simple words</h2><p className="max-w-[80ch]">{text}</p></div>
      {voice && <button type="button" aria-label="Read aloud" title="Read aloud" onClick={() => say(text, 'screen')} className="grid size-9 shrink-0 place-content-center text-accent hover:bg-accent-soft"><Volume2 size={18} aria-hidden /></button>}
    </section>
  )
}
