import { Minus, Plus } from 'lucide-react'
import { WindowControls } from './TitleBar'
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Button({ variant = 'secondary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'quiet' }) {
  const look = {
    primary: 'glow-box bg-accent text-accent-ink border-accent hover:brightness-110', secondary: 'bg-panel/80 border-accent/45 hover:border-accent hover:bg-accent-soft hover:text-accent',
    danger: 'bg-panel text-danger border-danger hover:bg-danger-soft', quiet: 'border-transparent text-muted hover:text-ink hover:bg-accent-soft',
  }[variant]
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 bevel border px-3.5 py-1.5 font-display text-[15px] font-medium tracking-[0.03em] transition disabled:opacity-50', look, className)} />
}

export function PageHeader({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="glow text-3xl leading-tight font-semibold tracking-[0.06em] uppercase">{title}</h1>{lead && <p className="mt-1 max-w-[65ch] text-muted">{lead}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cx('hud p-5', className)}>
      {title && <div className="hud-head"><h2 className="hud-title">{title}</h2><span aria-hidden className="hud-ticks" />{actions}</div>}
      {children}
    </section>
  )
}

export const control = 'hud-control w-full px-3 py-2 text-ink placeholder:text-muted'
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="hud-label">{label}</label>
      {children({ id, ...(error ? { 'aria-invalid': true as const } : {}), ...(note ? { 'aria-describedby': `${id}-n` } : {}) })}
      {note && <p id={`${id}-n`} className={cx('mt-1 text-sm', error ? 'text-danger' : 'text-muted')}>{note}</p>}
    </div>
  )
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) => <input {...p} className={cx(control, className)} />
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(control, 'hud-select', className)} />

/** Whole number with buttons to go down and up. */
export function Stepper({ value, onChange, min, max, ...p }: { value: number; onChange: (n: number) => void; min: number; max: number; id?: string }) {
  const set = (n: number) => onChange(Math.max(min, Math.min(max, Math.trunc(n || 0))))
  const side = 'hud-step grid w-10 shrink-0 place-content-center text-accent'
  return (
    <div className="flex">
      <button type="button" aria-label="One less" disabled={value <= min} className={side} onClick={() => set(value - 1)}><Minus size={15} aria-hidden /></button>
      <Input {...p} type="number" min={min} max={max} value={value} onChange={(e) => set(Number(e.target.value))} className="border-x-0! text-center tabular-nums" />
      <button type="button" aria-label="One more" disabled={value >= max} className={side} onClick={() => set(value + 1)}><Plus size={15} aria-hidden /></button>
    </div>
  )
}

export function Table({ head, rows, numeric = [] }: { head: ReactNode[]; rows: { key: string; cells: ReactNode[] }[]; numeric?: number[] }) {
  const c = (i: number) => cx('px-3 py-2 align-middle', numeric.includes(i) && 'text-right tabular-nums')
  return (
    <div className="table-wrap overflow-x-auto">
      <table className="hud-table w-full text-sm">
        <thead><tr className="text-left">{head.map((h, i) => <th key={i} scope="col" className={cx(c(i), 'font-display text-xs font-medium tracking-[0.08em] text-accent uppercase')}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className="transition-colors hover:bg-accent-soft/50 border-b border-line last:border-0">{r.cells.map((v, i) => <td key={i} className={c(i)}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export const Badge = ({ tone = 'plain', children }: { tone?: 'plain' | 'good' | 'warn'; children: ReactNode }) => (
  <span className={cx('inline-block rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', { plain: 'border border-line text-muted', good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn' }[tone])}>{children}</span>
)

/** The bar of the loading screen, small. Its cells fill again and again, as the end is not known. `screen` puts it in the middle of the page area, otherwise it is in the middle of its panel. */
export const Loading = ({ label = 'Calculating', screen }: { label?: string; screen?: boolean }) => (
  <div role="status" className={cx('loader', screen && 'loader-screen')}><p className="pl-[0.2em] font-display text-sm tracking-[0.2em] text-accent uppercase">{label}…</p><div aria-hidden className="load-bar"><span className="load-fill" /></div></div>
)
export const ErrorNote = ({ text, retry }: { text: string; retry?: () => void }) => (
  <div role="alert" className="rounded-lg border border-danger bg-danger-soft p-4"><p>{text}</p>{retry && <Button className="mt-3" onClick={retry}>Try again</Button>}</div>
)
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="border border-dashed border-line bg-panel/80 px-6 py-12 text-center"><h2 className="text-xl">{title}</h2><p className="mx-auto mt-1 max-w-[50ch] text-muted">{text}</p>{children && <div className="mt-4 flex justify-center gap-2">{children}</div>}</div>
)

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="mb-5 flex flex-wrap gap-1 border-b border-accent/40">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={cx('hud-tab', o.id === value && 'hud-tab-on')}>{o.label}</button>
      ))}
    </div>
  )
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className="m-auto w-full max-w-md bevel-lg border border-accent bg-panel p-6 text-ink glow-box backdrop:bg-black/65">
      <div className="hud-head"><h2 className="hud-title">{title}</h2><span aria-hidden className="hud-ticks" /></div>{children}
      <WindowControls className="fixed top-0 right-0 text-rail-ink" />
    </dialog>
  )
}

export function ConfirmDialog({ title, text, action, onConfirm, onClose, typed }: { title: string; text: string; action: string; onConfirm: () => void; onClose: () => void; typed?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!typed || ref.current?.value === typed) { onConfirm(); onClose() } else ref.current?.focus() }}>
        <p>{text}</p>
        {typed && <div className="mt-4"><Field label={`Type ${typed} to confirm`}>{(p) => <input {...p} ref={ref} autoComplete="off" className={control} />}</Field></div>}
        <div className="mt-5 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="danger">{action}</Button></div>
      </form>
    </Dialog>
  )
}
