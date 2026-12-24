import { useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { Anchored } from './Popover'
import { Input } from './ui'

export interface Option { key: string; label: string; detail?: string }

/** Text box with a list of suggestions, following the WAI-ARIA combobox pattern. */
export function Combobox({ text, onText, options, onPick, onCancel, empty, busy, className, inputRef, ...input }: {
  text: string; onText: (t: string) => void; options: Option[]; onPick: (index: number) => void
  /** Escape was pressed. */
  onCancel?: () => void
  /** Shown while the list is open without options. */
  empty?: ReactNode
  /** Results are on their way: Enter waits for them. */
  busy?: boolean
  className?: string; inputRef?: Ref<HTMLInputElement>
  id?: string; placeholder?: string; 'aria-label'?: string; 'aria-invalid'?: true; 'aria-describedby'?: string
}) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const at = Math.min(active, options.length - 1)
  const shown = open && options.length > 0
  const pick = (i: number) => { setOpen(false); onPick(i) }
  const move = (i: number) => { setActive(i); list.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); onCancel?.() }
    else if (e.key === 'Enter' && open && busy) e.preventDefault()
    else if (e.key === 'Enter' && shown && !e.ctrlKey && !e.metaKey) { e.preventDefault(); pick(at) }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length) {
      e.preventDefault()
      if (!open) setOpen(true)
      else move((at + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
    }
  }
  return (
    <Anchored open={open && (shown || !!empty)} onClose={() => setOpen(false)} className="max-h-72 overflow-y-auto" onMouseDown={(e) => e.preventDefault() /* Keeps focus in the text box, so a click is not lost to the blur handler. */}
      trigger={<Input {...input} ref={inputRef} className={className} value={text} autoComplete="off" role="combobox" aria-expanded={shown} aria-autocomplete="list" aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown ? `${listId}-${at}` : undefined} onKeyDown={onKeyDown} onBlur={() => setOpen(false)} onChange={(e) => { setActive(0); setOpen(true); onText(e.target.value) }} />}>
      {shown ? (
        <ul ref={list} id={listId} role="listbox" aria-label={input['aria-label'] ?? 'Suggestions'} className="py-1">
          {options.map((o, i) => (
            <li key={o.key} id={`${listId}-${i}`} role="option" aria-selected={i === at} onClick={() => pick(i)} onMouseMove={() => i !== at && setActive(i)} className="pop-item block! leading-snug">
              <span className="block font-medium">{o.label}</span>{o.detail && <span className="block text-sm text-muted">{o.detail}</span>}
            </li>
          ))}
        </ul>
      ) : <div className="px-3 py-2 text-sm text-muted" role="status">{empty}</div>}
    </Anchored>
  )
}
