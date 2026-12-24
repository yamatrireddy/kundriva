import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { Check } from 'lucide-react'

/** A floating panel held to `trigger`. It opens in the browser's top layer, so no panel or dialog can cut it off. */
export function Anchored({ open, onClose, trigger, children, className = '', align = 'start', ...panel }: {
  open: boolean; onClose: () => void; trigger: ReactNode; children: ReactNode; align?: 'start' | 'end'
} & HTMLAttributes<HTMLDivElement>) {
  const name = `--a${useId().replace(/\W/g, '')}`
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) close.current() }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('focusin', outside) }
  }, [open])
  return (
    <div ref={box} style={{ anchorName: name }}>
      {trigger}
      {open && <Floating {...panel} className={`pop ${align === 'end' ? 'pop-end' : ''} ${className}`} style={{ positionAnchor: name }}>{children}</Floating>}
    </div>
  )
}

function Floating(p: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { ref.current?.showPopover() }, [])
  return <div {...p} ref={ref} popover="manual" />
}

export type MenuEntry = 'divider' | { heading: string } | { label: string; icon?: ReactNode; detail?: string; checked?: boolean; danger?: boolean; onSelect: () => void }

/** Button with a drop-down menu, following the WAI-ARIA menu button pattern. */
export function MenuButton({ label, className, entries, children }: { label: string; className?: string; entries: MenuEntry[]; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])]
  useEffect(() => { if (open) items()[0]?.focus() }, [open])
  const shut = () => { setOpen(false); button.current?.focus() }
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } return }
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); all[to]?.focus() }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut() }
    else if (e.key === 'Tab') setOpen(false)
  }
  return (
    <div onKeyDown={onKeyDown}>
      <Anchored open={open} onClose={() => setOpen(false)} align="end" role="menu" aria-label={label} className="w-64 py-1.5"
        trigger={<button ref={button} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} className={className} onClick={() => setOpen(!open)}>{children}</button>}>
        <div ref={list} role="presentation">
          {entries.map((e, i) => e === 'divider' ? <hr key={i} className="my-1.5 border-line" /> : 'heading' in e ? <p key={i} className="px-3.5 pt-1 pb-1.5 font-display text-xs tracking-[0.12em] text-muted uppercase">{e.heading}</p> : (
            <button key={i} type="button" tabIndex={-1} role={e.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={e.checked} onClick={() => { shut(); e.onSelect() }} className={`pop-item ${e.danger ? 'text-danger' : ''}`}>
              <span aria-hidden className="grid size-4 shrink-0 place-content-center text-accent">{e.checked ? <Check size={15} /> : e.icon}</span>
              <span className="flex-1">{e.label}</span>{e.detail && <span className="text-xs text-muted">{e.detail}</span>}
            </button>
          ))}
        </div>
      </Anchored>
    </div>
  )
}
