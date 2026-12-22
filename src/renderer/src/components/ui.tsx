import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Button({ variant = 'secondary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'quiet' }) {
  const look = {
    primary: 'bg-accent text-accent-ink border-accent hover:opacity-90', secondary: 'bg-panel border-line hover:border-gold',
    danger: 'bg-panel text-accent border-accent hover:bg-accent-soft', quiet: 'border-transparent text-muted hover:text-ink hover:bg-accent-soft',
  }[variant]
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-md border px-3.5 py-1.5 text-sm font-medium transition disabled:opacity-50', look, className)} />
}

export function PageHeader({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl leading-tight">{title}</h1>{lead && <p className="mt-1 max-w-[65ch] text-muted">{lead}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cx('rounded-lg border border-line bg-panel p-5', className)}>
      {title && <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg">{title}</h2>{actions}</div>}
      {children}
    </section>
  )
}

const control = 'w-full rounded-md border border-line bg-panel px-3 py-1.5 text-ink placeholder:text-muted aria-invalid:border-accent'
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {children({ id, ...(error ? { 'aria-invalid': true as const } : {}), ...(note ? { 'aria-describedby': `${id}-n` } : {}) })}
      {note && <p id={`${id}-n`} className={cx('mt-1 text-sm', error ? 'text-accent' : 'text-muted')}>{note}</p>}
    </div>
  )
}
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) => <input {...p} className={cx(control, className)} />
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(control, className)} />

export function Table({ head, rows, numeric = [] }: { head: ReactNode[]; rows: { key: string; cells: ReactNode[] }[]; numeric?: number[] }) {
  const c = (i: number) => cx('py-2 pr-4 align-middle last:pr-0', numeric.includes(i) && 'text-right tabular-nums')
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-muted">{head.map((h, i) => <th key={i} scope="col" className={cx(c(i), 'font-medium')}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className="border-b border-line last:border-0">{r.cells.map((v, i) => <td key={i} className={c(i)}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export const Badge = ({ tone = 'plain', children }: { tone?: 'plain' | 'good' | 'warn'; children: ReactNode }) => (
  <span className={cx('inline-block rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', { plain: 'border border-line text-muted', good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn' }[tone])}>{children}</span>
)

export const Loading = ({ label = 'Calculating' }: { label?: string }) => <p role="status" className="py-10 text-center text-muted">{label}…</p>
export const ErrorNote = ({ text, retry }: { text: string; retry?: () => void }) => (
  <div role="alert" className="rounded-lg border border-accent bg-accent-soft p-4"><p>{text}</p>{retry && <Button className="mt-3" onClick={retry}>Try again</Button>}</div>
)
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center"><h2 className="text-xl">{title}</h2><p className="mx-auto mt-1 max-w-[50ch] text-muted">{text}</p>{children && <div className="mt-4 flex justify-center gap-2">{children}</div>}</div>
)

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="mb-5 flex flex-wrap gap-1 border-b border-line">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={cx('-mb-px border-b-2 px-3 py-2 text-sm font-medium', o.id === value ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink')}>{o.label}</button>
      ))}
    </div>
  )
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className="m-auto w-full max-w-md rounded-lg border border-line bg-panel p-6 text-ink backdrop:bg-black/50">
      <h2 className="mb-3 text-xl">{title}</h2>{children}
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
